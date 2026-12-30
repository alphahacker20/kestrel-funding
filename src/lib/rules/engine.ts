import type {
  AccountSnapshot,
  AssetClass,
  ProgramRules,
  RulesEvaluation,
  TradeIdeaCheck,
} from "./types";

const DAY_MS = 86_400_000;

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

function pctOf(amount: number, pct: number): number {
  return Math.round((amount * pct) / 100);
}

function usd(cents: number): string {
  return `$${(cents / 100).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
}

/** True when the current phase is a challenge / evaluation phase. */
export function isEvaluationPhase(rules: ProgramRules, phase: string): boolean {
  if (rules.family === "instant") return false;
  return phase === "challenge" || phase === "phase1" || phase === "phase2";
}

export function effectiveProfitTargetPct(rules: ProgramRules, phase: string): number | null {
  if (!isEvaluationPhase(rules, phase)) return null;
  if (phase === "phase2") {
    return rules.profitTargetPhase2Pct ?? rules.profitTargetPct ?? null;
  }
  return rules.profitTargetPct ?? null;
}

/**
 * Pure rules engine. Every drawdown, target and payout decision in the app is
 * derived here — UI components only render the returned numbers.
 */
export function evaluateAccount(rules: ProgramRules, snap: AccountSnapshot): RulesEvaluation {
  const now = snap.now ? new Date(snap.now) : new Date();
  const phase = snap.phase ?? "funded";
  const start = snap.startingBalance;
  const equity = snap.equity;
  const balance = snap.currentBalance;
  const breachReasons: string[] = [];

  // ── Max drawdown ────────────────────────────────────────────────────────
  // Pass Now Pay Later: the challenge stage is static with no daily rule,
  // the funded stage trails equity with a 3% daily rule.
  const isPnplChallenge = rules.family === "pnpl" && phase === "challenge";
  const mode = isPnplChallenge ? "static" : rules.drawdownMode;
  let effectivePct = rules.maxDrawdownPct ?? 0;
  let floor = start;
  let reference = start;

  if (rules.maxDrawdownPct == null) {
    // No max drawdown rule (not used by any seeded program, supported for completeness)
    reference = equity;
    floor = 0;
    effectivePct = 0;
  } else if (mode === "static") {
    reference = start;
    floor = start - pctOf(start, effectivePct);
  } else if (mode === "trailing" || mode === "eod_trailing") {
    reference = Math.max(snap.highestBalance, start, equity);
    floor = reference - pctOf(reference, effectivePct);
  } else {
    // smart: 10% static → 5% trailing off the peak once +5% profit is reached, floored at break-even
    const trigger = rules.smartDrawdownAfterProfitPct ?? 5;
    const reduced = rules.smartDrawdownReducedPct ?? 5;
    const peak = Math.max(snap.highestBalance, equity, start);
    if (peak >= start + pctOf(start, trigger)) {
      effectivePct = reduced;
      reference = peak;
      floor = Math.max(start, peak - pctOf(peak, reduced));
    } else {
      reference = start;
      floor = start - pctOf(start, effectivePct);
    }
  }

  const maxLossLimitCents = Math.max(0, reference - floor);
  const maxLossUsedCents = Math.max(0, reference - equity);
  const maxLossRemainingCents = Math.max(0, equity - floor);
  if (rules.maxDrawdownPct != null && equity <= floor) {
    breachReasons.push(
      `${mode === "static" ? "Static" : "Maximum"} drawdown breached: equity ${usd(equity)} at/below the floor of ${usd(floor)}.`,
    );
  }

  // ── Daily drawdown ──────────────────────────────────────────────────────
  let dailyLossLimitCents: number | null = null;
  let dailyLossUsedCents = 0;
  let dailyLossRemainingCents: number | null = null;
  if (rules.dailyDrawdownPct != null && !isPnplChallenge) {
    const dayStart = snap.dailyStartBalance ?? start;
    dailyLossLimitCents = pctOf(dayStart, rules.dailyDrawdownPct);
    dailyLossUsedCents = Math.max(0, dayStart - equity);
    dailyLossRemainingCents = Math.max(0, dailyLossLimitCents - dailyLossUsedCents);
    if (dailyLossUsedCents >= dailyLossLimitCents) {
      breachReasons.push(
        `Daily drawdown breached: loss ${usd(dailyLossUsedCents)} on the day exceeds the ${usd(dailyLossLimitCents)} limit.`,
      );
    }
  }

  const breach = breachReasons.length > 0;
  const closedProfit = balance - start;

  // ── Profit target ───────────────────────────────────────────────────────
  const targetPct = effectiveProfitTargetPct(rules, phase);
  let profitTargetCents: number | null = null;
  let profitTargetRemainingCents: number | null = null;
  let profitTargetProgressPct = 100;
  let targetMet = true;

  if (targetPct != null && targetPct > 0) {
    profitTargetCents = pctOf(start, targetPct);
    profitTargetRemainingCents = Math.max(0, profitTargetCents - closedProfit);
    profitTargetProgressPct = clamp((closedProfit / profitTargetCents) * 100, 0, 100);
    targetMet = closedProfit >= profitTargetCents;
  } else {
    profitTargetProgressPct = closedProfit > 0 ? 100 : 0;
  }

  // ── Min trading days ────────────────────────────────────────────────────
  const minDays = rules.minTradingDays ?? 0;
  const daysMet = (snap.tradingDays ?? 0) >= minDays;

  // ── Pass / funded state ─────────────────────────────────────────────────
  let passed: boolean;
  if (isEvaluationPhase(rules, phase)) {
    passed = !breach && targetMet && daysMet && rules.family !== "pnpl" ? true : false;
    if (rules.family === "pnpl") passed = !breach && targetMet;
  } else {
    passed = !breach;
  }

  // ── Payout eligibility ──────────────────────────────────────────────────
  let minPayoutCents: number | null = null;
  if (rules.minPayoutProfitPct != null || rules.minPayoutUsdCents != null) {
    const byPct = rules.minPayoutProfitPct != null ? pctOf(start, rules.minPayoutProfitPct) : 0;
    minPayoutCents = Math.max(byPct, rules.minPayoutUsdCents ?? 0);
  }

  let payoutEligible = false;
  let payoutReason = "";
  let nextPayoutDate: string | null = null;

  const addDays = (d: number) => new Date(now.getTime() + Math.max(0, d) * DAY_MS).toISOString();

  if (breach) {
    payoutReason = "Account has breached its drawdown rules.";
  } else if (isEvaluationPhase(rules, phase)) {
    payoutReason = "Payouts unlock after you pass the evaluation and your funded account is issued.";
  } else if (closedProfit <= 0) {
    payoutReason = "No closed profit available for a payout yet.";
  } else {
    // Profit threshold
    if (minPayoutCents != null && closedProfit < minPayoutCents) {
      payoutReason = `Needs at least ${usd(minPayoutCents)} in closed profit (currently ${usd(closedProfit)}).`;
    }
    // Best-day consistency at payout time
    let bestDayOk = true;
    let bestDayActual: number | null = null;
    if (rules.bestDayLimitPct != null && snap.consistency && snap.consistency.totalProfit > 0) {
      bestDayActual = (snap.consistency.bestDayProfit / snap.consistency.totalProfit) * 100;
      if (bestDayActual > rules.bestDayLimitPct + 1e-9) {
        bestDayOk = false;
        if (!payoutReason) {
          payoutReason = `Best-day rule: your best day is ${bestDayActual.toFixed(1)}% of total profit, above the ${rules.bestDayLimitPct}% limit.`;
        }
      }
    }
    // Timing gates
    if (!payoutReason) {
      const firstDays = rules.firstPayoutDays ?? 0;
      const sinceFirst = snap.daysSinceFirstTrade;
      if (firstDays > 0 && (sinceFirst == null || sinceFirst < firstDays)) {
        const wait = sinceFirst == null ? firstDays : firstDays - sinceFirst;
        payoutReason =
          sinceFirst == null
            ? `First payout unlocks ${firstDays} days after your first trade.`
            : `Next payout available in ${wait} day${wait === 1 ? "" : "s"} (first payout is ${firstDays} days after your first trade).`;
        nextPayoutDate = addDays(wait);
      } else if (rules.payoutMode === "fixed_cycle") {
        const cycle = rules.payoutCycleDays ?? firstDays;
        const sinceLast = snap.daysSinceLastPayout;
        if (sinceLast != null && cycle > 0 && sinceLast < cycle) {
          const wait = cycle - sinceLast;
          payoutReason = `Fixed ${cycle}-day payout cycle: next payout available in ${wait} day${wait === 1 ? "" : "s"}.`;
          nextPayoutDate = addDays(wait);
        }
      }
    }
    if (!payoutReason && minPayoutCents == null && !rules.bestDayLimitPct) {
      // always eligible when profit exists
    }
    if (!payoutReason) {
      payoutEligible = true;
      payoutReason = "Eligible to request a payout.";
      nextPayoutDate = now.toISOString();
    }
    void bestDayActual;
  }

  // Actual consistency figure regardless of eligibility
  let bestDayConsistencyPct: number | null = null;
  if (snap.consistency && snap.consistency.totalProfit > 0) {
    bestDayConsistencyPct = (snap.consistency.bestDayProfit / snap.consistency.totalProfit) * 100;
  }

  // ── Scaling ─────────────────────────────────────────────────────────────
  let scalingEligible = false;
  let scalingReason = "Scaling is not part of this program.";
  const sc = rules.scaling;
  if (sc && !breach && !isEvaluationPhase(rules, phase)) {
    const profitPct = start > 0 ? (closedProfit / start) * 100 : 0;
    const cadence = sc.cadenceDays ?? null;
    const sinceScale = snap.daysSinceScaling;
    if (profitPct < sc.everyPctProfit) {
      scalingReason = `Reach ${sc.everyPctProfit}% profit to unlock the next scaling step.`;
    } else if (cadence != null && sinceScale != null && sinceScale < cadence) {
      const wait = cadence - sinceScale;
      scalingReason = `Next scaling step available in ${wait} day${wait === 1 ? "" : "s"}.`;
    } else {
      scalingEligible = true;
      scalingReason = `Eligible for scaling up to ${usd(sc.maxBalanceUsd * 100)}.`;
    }
  }

  return {
    drawdownMode: mode,
    effectiveMaxDrawdownPct: effectivePct,
    profitTargetCents,
    profitTargetRemainingCents,
    profitTargetProgressPct,
    dailyLossLimitCents,
    dailyLossUsedCents,
    dailyLossRemainingCents,
    maxLossLimitCents,
    maxLossUsedCents,
    maxLossRemainingCents,
    breach,
    breachReasons,
    passed,
    payoutEligible,
    payoutReason,
    nextPayoutDate,
    minPayoutCents,
    bestDayConsistencyPct,
    scalingEligible,
    scalingReason,
  };
}

/** Validate a trade idea against max-lot limits and risk-per-trade-idea. */
export function evaluateTradeIdea(
  rules: ProgramRules,
  idea: { lots: number; assetClass: AssetClass; riskPct?: number },
): TradeIdeaCheck {
  const violations: string[] = [];
  if (rules.maxLot) {
    const cap = rules.maxLot[idea.assetClass];
    if (cap != null && idea.lots > cap + 1e-9) {
      violations.push(`${idea.lots} lots exceeds the ${cap}-lot cap for this asset class.`);
    }
  }
  if (idea.riskPct != null && rules.riskPerTradeIdeaPct != null && idea.riskPct > rules.riskPerTradeIdeaPct + 1e-9) {
    violations.push(`Trade idea risks ${idea.riskPct}% — above the ${rules.riskPerTradeIdeaPct}% guideline.`);
  }
  return { ok: violations.length === 0, violations };
}
