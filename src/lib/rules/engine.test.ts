import { describe, expect, it } from "vitest";
import { evaluateAccount, evaluateTradeIdea } from "./engine";
import type { AccountSnapshot, ProgramRules } from "./types";

const baseRules: ProgramRules = {
  family: "instant",
  programType: "Instant Funding PRO",
  profitTargetPct: null,
  dailyDrawdownPct: null,
  maxDrawdownPct: 10,
  drawdownMode: "smart",
  smartDrawdownAfterProfitPct: 5,
  smartDrawdownReducedPct: 5,
  profitSplitPct: 80,
  payoutMode: "on_demand",
  firstPayoutDays: 14,
  minPayoutProfitPct: 1.5,
  minPayoutUsdCents: 2500,
  bestDayLimitPct: null,
  riskPerTradeIdeaPct: 3,
  maxLot: { fx: 15, commoditiesMetals: 10, indices: 10, crypto: 2 },
  leverage: { fx: "1:100", metals: "1:20", commodities: "1:20", indices: "1:20", crypto: "1:2" },
  weekendHolding: "addon",
  newsTrading: "restricted",
  platforms: ["MT5", "Match-Trader", "cTrader"],
  scaling: { everyPctProfit: 10, maxBalanceUsd: 1_280_000, cadenceDays: 90 },
  prohibited: [],
  bestFor: [],
  features: [],
  payoutSummary: "First payout after 14 days, then every 7 days",
};

const D = 100; // $1 in cents
const S = 10_000 * D; // $10,000 starting balance

function snap(over: Partial<AccountSnapshot> = {}): AccountSnapshot {
  return {
    startingBalance: S,
    currentBalance: S,
    equity: S,
    highestBalance: S,
    tradingDays: 10,
    closedPnl: 0,
    phase: "funded",
    daysSinceFirstTrade: 20,
    daysSinceLastPayout: null,
    daysSinceScaling: null,
    now: "2026-01-15T12:00:00.000Z",
    ...over,
  };
}

describe("profit target", () => {
  const evalRules: ProgramRules = {
    ...baseRules,
    family: "one_phase",
    profitTargetPct: 10,
    dailyDrawdownPct: 3,
    maxDrawdownPct: 8,
    drawdownMode: "static",
    minTradingDays: 3,
    bestDayLimitPct: 40,
    firstPayoutDays: null,
    minPayoutProfitPct: null,
    minPayoutUsdCents: null,
    scaling: { everyPctProfit: 10, maxBalanceUsd: 200_000, cadenceDays: 90 },
  };

  it("reports remaining target and progress in phase 1", () => {
    const r = evaluateAccount(evalRules, snap({ phase: "phase1", currentBalance: S + S * 0.04, equity: S + S * 0.04, highestBalance: S + S * 0.04 }));
    expect(r.profitTargetCents).toBe(S * 0.1);
    expect(r.profitTargetRemainingCents).toBe(S * 0.06);
    expect(r.profitTargetProgressPct).toBeCloseTo(40);
    expect(r.passed).toBe(false);
    expect(r.payoutEligible).toBe(false);
  });

  it("passes when target is reached and min trading days are met", () => {
    const r = evaluateAccount(evalRules, snap({ phase: "phase1", currentBalance: S + S * 0.1, equity: S + S * 0.1, tradingDays: 3 }));
    expect(r.passed).toBe(true);
    expect(r.breach).toBe(false);
  });

  it("does not pass before minimum trading days", () => {
    const r = evaluateAccount(evalRules, snap({ phase: "phase1", currentBalance: S + S * 0.1, equity: S + S * 0.1, tradingDays: 2 }));
    expect(r.passed).toBe(false);
  });

  it("phase 2 uses the phase-2 target", () => {
    const two: ProgramRules = { ...evalRules, family: "two_phase", profitTargetPct: 8, profitTargetPhase2Pct: 5 };
    const r = evaluateAccount(two, snap({ phase: "phase2", currentBalance: S + S * 0.05, equity: S + S * 0.05, tradingDays: 3 }));
    expect(r.profitTargetCents).toBe(S * 0.05);
    expect(r.passed).toBe(true);
  });

  it("funded phase ignores the evaluation target", () => {
    const r = evaluateAccount(evalRules, snap({ phase: "funded", currentBalance: S + S * 0.01, equity: S + S * 0.01, daysSinceFirstTrade: 30 }));
    expect(r.profitTargetCents).toBeNull();
    expect(r.payoutEligible).toBe(true);
  });
});

describe("static drawdown", () => {
  const rules: ProgramRules = { ...baseRules, maxDrawdownPct: 6, drawdownMode: "static", dailyDrawdownPct: 4 };

  it("allows the account to grow without moving the floor", () => {
    const r = evaluateAccount(rules, snap({ currentBalance: S + 0.2 * S, equity: S + 0.2 * S, highestBalance: S + 0.2 * S }));
    expect(r.maxLossRemainingCents).toBe(S + 0.2 * S - S * 0.94);
    expect(r.breach).toBe(false);
  });

  it("breaches when equity touches the floor", () => {
    const r = evaluateAccount(rules, snap({ equity: S * 0.94 }));
    expect(r.breach).toBe(true);
    expect(r.maxLossRemainingCents).toBe(0);
  });
});

describe("daily drawdown", () => {
  const rules: ProgramRules = { ...baseRules, dailyDrawdownPct: 4, maxDrawdownPct: 6, drawdownMode: "static" };

  it("tracks intraday loss against the daily start balance", () => {
    const r = evaluateAccount(rules, snap({ dailyStartBalance: S, equity: S * 0.98 }));
    expect(r.dailyLossLimitCents).toBe(S * 0.04);
    expect(r.dailyLossUsedCents).toBe(S * 0.02);
    expect(r.dailyLossRemainingCents).toBe(S * 0.02);
    expect(r.breach).toBe(false);
  });

  it("breaches on the daily limit even when the max-loss floor is far away", () => {
    const r = evaluateAccount(rules, snap({ dailyStartBalance: S * 1.1, equity: S * 1.1 * 0.96 }));
    expect(r.breach).toBe(true);
    expect(r.breachReasons.join(" ")).toMatch(/Daily drawdown/);
  });
});

describe("trailing drawdown", () => {
  const rules: ProgramRules = { ...baseRules, maxDrawdownPct: 4, drawdownMode: "eod_trailing", dailyDrawdownPct: null };

  it("trails the highest balance", () => {
    const r = evaluateAccount(rules, snap({ currentBalance: S * 1.1, equity: S * 1.1, highestBalance: S * 1.1 }));
    expect(r.maxLossLimitCents).toBe(S * 1.1 * 0.04);
    expect(r.breach).toBe(false);
  });

  it("breaches when equity falls 4% below the peak", () => {
    const r = evaluateAccount(rules, snap({ currentBalance: S * 1.1, equity: S * 1.056, highestBalance: S * 1.1 }));
    expect(r.breach).toBe(true);
  });
});

describe("smart drawdown", () => {
  it("starts as 10% static", () => {
    const r = evaluateAccount(baseRules, snap({ equity: S * 0.91 }));
    // 9% down: still inside the 10% static buffer
    expect(r.effectiveMaxDrawdownPct).toBe(10);
    expect(r.breach).toBe(false);
    expect(r.maxLossRemainingCents).toBe(S * 0.01);
  });

  it("breaches below the 10% static floor", () => {
    const r = evaluateAccount(baseRules, snap({ equity: S * 0.9 }));
    expect(r.breach).toBe(true);
  });

  it("tightens to a 5% trailing floor capped at break-even once +5% profit is reached", () => {
    // peak +6% → floor = max(start, 1.06*0.95=1.007) = 1.007S
    const r = evaluateAccount(baseRules, snap({ currentBalance: S * 1.06, equity: S * 1.06, highestBalance: S * 1.06 }));
    expect(r.effectiveMaxDrawdownPct).toBe(5);
    expect(r.maxLossRemainingCents).toBe(53_000);
    const breached = evaluateAccount(baseRules, snap({ currentBalance: S * 1.0, equity: S * 0.99, highestBalance: S * 1.06 }));
    expect(breached.breach).toBe(true);
  });

  it("keeps the floor at break-even right after the +5% trigger", () => {
    const r = evaluateAccount(baseRules, snap({ currentBalance: S * 1.05, equity: S * 1.05, highestBalance: S * 1.05 }));
    expect(r.maxLossRemainingCents).toBe(S * 0.05);
    expect(r.breach).toBe(false);
  });
});

describe("payout eligibility", () => {
  it("blocks the first payout before 14 days", () => {
    const r = evaluateAccount(baseRules, snap({ currentBalance: S * 1.03, equity: S * 1.03, closedPnl: S * 0.03, daysSinceFirstTrade: 10 }));
    expect(r.payoutEligible).toBe(false);
    expect(r.payoutReason).toMatch(/first payout/i);
    expect(r.nextPayoutDate).toBe("2026-01-19T12:00:00.000Z");
  });

  it("requires the minimum payout profit", () => {
    const r = evaluateAccount(baseRules, snap({ currentBalance: S * 1.005, equity: S * 1.005, closedPnl: S * 0.005 }));
    expect(r.payoutEligible).toBe(false);
    expect(r.payoutReason).toMatch(/closed profit/i);
    expect(r.minPayoutCents).toBe(S * 0.015);
  });

  it("pays on demand after the first-payout window when profit clears the minimum", () => {
    const r = evaluateAccount(baseRules, snap({ currentBalance: S * 1.03, equity: S * 1.03, closedPnl: S * 0.03, daysSinceFirstTrade: 14 }));
    expect(r.payoutEligible).toBe(true);
    expect(r.nextPayoutDate).toBe("2026-01-15T12:00:00.000Z");
  });

  it("enforces the fixed cycle after a payout", () => {
    const lite: ProgramRules = {
      ...baseRules,
      payoutMode: "fixed_cycle",
      payoutCycleDays: 7,
      firstPayoutDays: 14,
      minPayoutProfitPct: null,
      minPayoutUsdCents: null,
    };
    const r = evaluateAccount(lite, snap({ currentBalance: S * 1.03, equity: S * 1.03, daysSinceFirstTrade: 30, daysSinceLastPayout: 2 }));
    expect(r.payoutEligible).toBe(false);
    expect(r.payoutReason).toMatch(/Fixed 7-day/);
    expect(r.nextPayoutDate).toBe("2026-01-20T12:00:00.000Z");
    const ok = evaluateAccount(lite, snap({ currentBalance: S * 1.03, equity: S * 1.03, daysSinceFirstTrade: 30, daysSinceLastPayout: 7 }));
    expect(ok.payoutEligible).toBe(true);
  });

  it("enforces the best-day consistency rule at payout", () => {
    const r = evaluateAccount({ ...baseRules, bestDayLimitPct: 30 }, {
      ...snap({ currentBalance: S * 1.03, equity: S * 1.03, closedPnl: S * 0.03 }),
      consistency: { totalProfit: S * 0.03, bestDayProfit: S * 0.015 }, // 50% of profit
    });
    expect(r.payoutEligible).toBe(false);
    expect(r.payoutReason).toMatch(/Best-day rule/);
  });

  it("PNPL funded account: 3% min payout, 20% best day", () => {
    const pnpl: ProgramRules = {
      ...baseRules,
      family: "pnpl",
      profitTargetPct: 2,
      dailyDrawdownPct: 3,
      maxDrawdownPct: 6,
      drawdownMode: "trailing",
      bestDayLimitPct: 20,
      payoutMode: "fixed_cycle",
      payoutCycleDays: 7,
      minPayoutProfitPct: 3,
      minPayoutUsdCents: null,
      firstPayoutDays: null,
    };
    const r = evaluateAccount(pnpl, {
      ...snap({ currentBalance: S * 1.04, equity: S * 1.04, daysSinceLastPayout: 8 }),
      consistency: { totalProfit: S * 0.04, bestDayProfit: S * 0.008 },
    });
    expect(r.payoutEligible).toBe(true);
  });

  it("blocks payouts on a breached account", () => {
    const r = evaluateAccount(baseRules, snap({ currentBalance: S * 1.2, equity: S * 0.89, highestBalance: S * 1.2 }));
    expect(r.payoutEligible).toBe(false);
  });
});

describe("scaling", () => {
  it("is eligible at 10% profit on PF", () => {
    const r = evaluateAccount(baseRules, snap({ currentBalance: S * 1.11, equity: S * 1.11, highestBalance: S * 1.11 }));
    expect(r.scalingEligible).toBe(true);
  });
  it("waits for the 90-day cadence after a previous scaling", () => {
    const r = evaluateAccount(baseRules, snap({ currentBalance: S * 1.11, equity: S * 1.11, daysSinceScaling: 30 }));
    expect(r.scalingEligible).toBe(false);
    expect(r.scalingReason).toMatch(/Next scaling/);
  });
});

describe("trade idea validation", () => {
  it("flags lots above the per-asset-class cap", () => {
    const r = evaluateTradeIdea(baseRules, { lots: 16, assetClass: "fx" });
    expect(r.ok).toBe(false);
    expect(r.violations[0]).toMatch(/16 lots/);
  });
  it("allows a trade inside caps and risk limit", () => {
    const r = evaluateTradeIdea(baseRules, { lots: 5, assetClass: "fx", riskPct: 2 });
    expect(r.ok).toBe(true);
  });
  it("flags risk above the per-trade-idea guideline", () => {
    const r = evaluateTradeIdea(baseRules, { lots: 1, assetClass: "crypto", riskPct: 4 });
    expect(r.ok).toBe(false);
    expect(r.violations[0]).toMatch(/risks 4%/);
  });
  it("no cap when maxLot is null", () => {
    const r = evaluateTradeIdea({ ...baseRules, maxLot: null }, { lots: 999, assetClass: "fx" });
    expect(r.ok).toBe(true);
  });
});


