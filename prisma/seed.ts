import { PrismaClient } from "@prisma/client";
import { hash_password, encrypt_secret } from "../src/lib/crypto";
import type { ProgramRules } from "../src/lib/rules/types";

const prisma = new PrismaClient();

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Rules helpers
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const STD_LEVERAGE = {
  fx: "1:100",
  metals: "1:20",
  commodities: "1:20",
  indices: "1:20",
  crypto: "1:2",
  swing: "FX 1:30 Â· Metals 1:8 Â· Commodities 1:10 Â· Indices 1:10 Â· Crypto 1:1",
};

const MICRO_LEVERAGE = {
  fx: "1:50",
  metals: "1:10",
  commodities: "1:10",
  indices: "1:10",
  crypto: "1:2",
  swing: "FX 1:30 Â· Metals 1:8 Â· Commodities 1:10 Â· Indices 1:10 Â· Crypto 1:1",
};

const CRYPTO_LEVERAGE = {
  fx: "1:50",
  metals: "1:10",
  commodities: "1:10",
  indices: "1:10",
  crypto: "1:2",
  swing: "FX 1:30 Â· Metals 1:8 Â· Commodities 1:10 Â· Indices 1:10 Â· Crypto 1:1",
};

const PROHIBITED = [
  "Latency arbitrage, quote stuffing, or exploiting server or price-feed delays.",
  "Copying or mirroring trades between accounts you own or control to game the rules.",
  "Putting the same trade idea across several accounts above the risk-per-idea limit.",
  "Gambling-style all-in positions taken with the intent of breaching a drawdown limit.",
  "Third-party or algorithmic account management without written approval from the risk desk.",
];

const ALL_PLATFORMS = ["MT5", "Match-Trader", "cTrader"];
const CRYPTO_PLATFORMS = ["MT5", "cTrader", "Match-Trader"];

function rules(over: Partial<ProgramRules> & Pick<ProgramRules, "family" | "programType">): ProgramRules {
  return {
    profitTargetPct: null,
    dailyDrawdownPct: null,
    maxDrawdownPct: null,
    drawdownMode: "static",
    profitSplitPct: 80,
    payoutMode: "on_demand",
    minTradingDays: null,
    bestDayLimitPct: null,
    riskPerTradeIdeaPct: null,
    maxLot: { fx: 10, commoditiesMetals: 5, indices: 5, crypto: 2 },
    leverage: STD_LEVERAGE,
    weekendHolding: "addon",
    newsTrading: "restricted",
    platforms: ALL_PLATFORMS,
    prohibited: PROHIBITED,
    bestFor: [],
    features: [],
    payoutSummary: "On-demand payouts",
    ...over,
  };
}

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Program catalog â€” names, aliases, rules and prices match the reference
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

interface SeedSize {
  size: number;
  price: number; // major units (USD or ZAR)
  currency?: string;
  activation?: number; // major units, USD
}

interface SeedProgram {
  slug: string;
  name: string;
  alias?: string;
  type: string;
  description: string;
  sortOrder: number;
  rules: ProgramRules;
  sizes: SeedSize[];
}

const usdSizes = (pairs: [number, number][]): SeedSize[] => pairs.map(([size, price]) => ({ size, price }));

const CATALOG: SeedProgram[] = [
  {
    slug: "instant-funding-pro",
    name: "Instant Funding PRO",
    alias: "formerly Instant Funding Smart",
    type: "instant",
    sortOrder: 1,
    description:
      "The flagship. Straight to a funded account with no evaluation, no daily drawdown and no consistency rule. Smart Drawdown starts at 10% and tightens to 5% once you are 5% in profit.",
    rules: rules({
      family: "instant",
      programType: "Instant Funding PRO",
      maxDrawdownPct: 10,
      drawdownMode: "smart",
      smartDrawdownAfterProfitPct: 5,
      smartDrawdownReducedPct: 5,
      profitSplitPct: 80,
      profitSplitMaxPct: 90,
      payoutMode: "on_demand",
      firstPayoutDays: 14,
      payoutCycleDays: 7,
      minPayoutProfitPct: 1.5,
      minPayoutUsdCents: 2500,
      riskPerTradeIdeaPct: 3,
      maxLot: { fx: 15, commoditiesMetals: 10, indices: 10, crypto: 2 },
      scaling: { everyPctProfit: 10, maxBalanceUsd: 1_280_000, cadenceDays: 90 },
      scalingSummary:
        "Balance doubles at 10% profit up to $1.28M, then +25% every 90 days at 10% profit (max double).",
      payoutSummary:
        "First payout 14 days after the first trade, then every 7 days after a new trade. On-demand: minimum 1.5% of starting balance or $25, whichever is larger.",
      bestFor: ["Traders who want funded capital today", "Swing and news traders who add Swing", "Anyone who dislikes evaluation phases"],
      features: [
        "No profit target, no evaluation",
        "No daily drawdown and no consistency rule",
        "Smart Drawdown 10% â†’ 5% after 5% profit",
        "Up to 90% profit split with add-on",
        "Scaling to $1.28M",
      ],
    }),
    sizes: usdSizes([
      [625, 44],
      [1250, 84],
      [2500, 129],
      [5000, 239],
      [10000, 459],
      [20000, 899],
      [40000, 1849],
      [80000, 3699],
      [120000, 5499],
    ]),
  },
  {
    slug: "instant-funding-lite",
    name: "Instant Funding Lite",
    alias: "formerly Instant Funding GO",
    type: "instant",
    sortOrder: 2,
    description:
      "A lighter-priced instant account. No consistency rule, a 4% daily drawdown, Smart Drawdown 10% â†’ 5% after 5% profit, and payouts on a fixed 7-day cycle after the first 14 days.",
    rules: rules({
      family: "instant",
      programType: "Instant Funding Lite",
      dailyDrawdownPct: 4,
      maxDrawdownPct: 10,
      drawdownMode: "smart",
      smartDrawdownAfterProfitPct: 5,
      smartDrawdownReducedPct: 5,
      profitSplitPct: 80,
      profitSplitMaxPct: 90,
      payoutMode: "fixed_cycle",
      firstPayoutDays: 14,
      payoutCycleDays: 7,
      bestDayLimitPct: 15,
      riskPerTradeIdeaPct: 2,
      maxLot: { fx: 10, commoditiesMetals: 5, indices: 5, crypto: 1 },
      scaling: { everyPctProfit: 10, maxBalanceUsd: 1_280_000, cadenceDays: 90 },
      scalingSummary: "Balance doubles at 10% profit up to $1.28M.",
      payoutSummary:
        "First payout 14 days after the first trade, then every 7 days on a fixed cycle. Best day 15% of total profit at payout.",
      bestFor: ["First-time funded traders", "Traders who want a lower entry price", "Disciplined intraday traders"],
      features: [
        "No profit target, no evaluation",
        "No consistency rule",
        "Smart Drawdown 10% â†’ 5% after 5% profit",
        "Fixed 14-day payout cycle, then every 7 days",
        "Scaling to $1.28M",
      ],
    }),
    sizes: usdSizes([
      [1250, 67],
      [2500, 103],
      [5000, 191],
      [10000, 367],
    ]),
  },
  {
    slug: "instant-funding-clarity",
    name: "Instant Funding Clarity",
    alias: "formerly Instant Funding Clear",
    type: "instant",
    sortOrder: 3,
    description:
      "The same instant funding engine with a plainer rulebook: no target, no consistency rule, a static 8% maximum drawdown and no lot caps.",
    rules: rules({
      family: "instant",
      programType: "Instant Funding Clarity",
      dailyDrawdownPct: 4,
      maxDrawdownPct: 8,
      drawdownMode: "static",
      profitSplitPct: 80,
      profitSplitMaxPct: 90,
      payoutMode: "fixed_cycle",
      firstPayoutDays: 14,
      payoutCycleDays: 7,
      riskPerTradeIdeaPct: 3,
      maxLot: null,
      scaling: { everyPctProfit: 10, maxBalanceUsd: 1_280_000, cadenceDays: 90 },
      scalingSummary: "Balance doubles at 10% profit up to $1.28M.",
      payoutSummary: "First payout 14 days after the first trade, then every 7 days.",
      bestFor: ["Traders who prefer a static drawdown", "High-volume traders â€” no lot caps", "Anyone who wants simple maths"],
      features: [
        "No profit target, no evaluation",
        "No lot caps",
        "Static 8% maximum drawdown",
        "Fixed 14-day then 7-day payout cycle",
        "Up to 90% split with add-on",
      ],
    }),
    sizes: usdSizes([
      [2500, 159],
      [5000, 279],
      [10000, 499],
      [25000, 1099],
      [50000, 1999],
      [100000, 3599],
    ]),
  },
  {
    slug: "if-micro-lite",
    name: "IF Micro Lite",
    alias: "formerly IF Micro GO",
    type: "instant_micro",
    sortOrder: 4,
    description:
      "A small, low-cost instant account with Smart Drawdown, 4% daily drawdown, a static 6% maximum loss and fixed-cycle payouts.",
    rules: rules({
      family: "instant",
      programType: "IF Micro Lite",
      dailyDrawdownPct: 4,
      maxDrawdownPct: 6,
      drawdownMode: "static",
      profitSplitPct: 80,
      profitSplitMaxPct: 90,
      payoutMode: "fixed_cycle",
      firstPayoutDays: 14,
      payoutCycleDays: 7,
      bestDayLimitPct: 15,
      riskPerTradeIdeaPct: 2,
      maxLot: { fx: 2, commoditiesMetals: 1, indices: 1, crypto: 0.5 },
      leverage: MICRO_LEVERAGE,
      payoutSummary: "First payout 14 days after the first trade, then every 7 days on a fixed cycle.",
      bestFor: ["Small starting balances", "Traders testing the instant model", "Low-risk position sizing"],
      features: [
        "No profit target",
        "4% daily drawdown",
        "6% static maximum drawdown",
        "Fixed 14-day then 7-day payout cycle",
        "Up to 90% split with add-on",
      ],
    }),
    sizes: usdSizes([
      [5000, 59],
      [10000, 99],
      [25000, 193],
      [50000, 341],
    ]),
  },
  {
    slug: "if-micro-pro",
    name: "IF Micro PRO",
    alias: "formerly IF Micro Smart",
    type: "instant_micro",
    sortOrder: 5,
    description:
      "Straight to the funded stage on a static 6% drawdown. On-demand payouts once you are 5% in profit and your best day is under 15% of total profit.",
    rules: rules({
      family: "instant",
      programType: "IF Micro PRO",
      dailyDrawdownPct: 4,
      maxDrawdownPct: 6,
      drawdownMode: "static",
      profitSplitPct: 80,
      profitSplitMaxPct: 90,
      payoutMode: "on_demand",
      minPayoutProfitPct: 5,
      bestDayLimitPct: 15,
      riskPerTradeIdeaPct: 2,
      maxLot: { fx: 3, commoditiesMetals: 2, indices: 2, crypto: 1 },
      leverage: MICRO_LEVERAGE,
      payoutSummary: "On-demand payouts, minimum profit 5% of starting balance. Best day 15% of total profit.",
      bestFor: ["Traders who want on-demand payouts", "Static-drawdown fans", "Small accounts with bigger targets"],
      features: [
        "No profit target, straight to funded",
        "Static 6% maximum drawdown",
        "On-demand payouts from 5% profit",
        "Best-day rule 15% at payout",
        "Up to 90% split with add-on",
      ],
    }),
    sizes: usdSizes([
      [10000, 109],
      [25000, 234],
      [50000, 439],
      [100000, 813],
    ]),
  },
  {
    slug: "if-micro-clarity",
    name: "IF Micro Clarity",
    alias: "formerly IF Micro Clear",
    type: "instant_micro",
    sortOrder: 6,
    description:
      "Micro clarity: an instant micro account with a 20% best-day rule, on-demand payouts from 3% profit and a static 6% maximum drawdown.",
    rules: rules({
      family: "instant",
      programType: "IF Micro Clarity",
      dailyDrawdownPct: 4,
      maxDrawdownPct: 6,
      drawdownMode: "static",
      profitSplitPct: 80,
      profitSplitMaxPct: 90,
      payoutMode: "on_demand",
      minPayoutProfitPct: 3,
      bestDayLimitPct: 20,
      riskPerTradeIdeaPct: 2,
      maxLot: { fx: 3, commoditiesMetals: 2, indices: 2, crypto: 1 },
      leverage: MICRO_LEVERAGE,
      payoutSummary: "On-demand payouts from 3% profit. Best day 20% of total profit.",
      bestFor: ["Traders who want a 20% best-day allowance", "Frequent micro withdrawals", "Simple static rules"],
      features: [
        "No profit target",
        "On-demand payouts from 3% profit",
        "20% best-day rule",
        "Static 6% maximum drawdown",
        "Up to 90% split with add-on",
      ],
    }),
    sizes: usdSizes([
      [5000, 69],
      [10000, 119],
      [25000, 259],
      [50000, 459],
      [100000, 849],
    ]),
  },
  {
    slug: "if-micro-crypto",
    name: "IF Micro Crypto",
    alias: "formerly IF Micro Crypto GO",
    type: "instant_micro_crypto",
    sortOrder: 7,
    description:
      "A micro instant account built around crypto CFD trading: 1:2 crypto leverage, 15% best-day rule, 6% static drawdown and on-demand payouts.",
    rules: rules({
      family: "instant",
      programType: "IF Micro Crypto",
      dailyDrawdownPct: 4,
      maxDrawdownPct: 6,
      drawdownMode: "static",
      profitSplitPct: 80,
      profitSplitMaxPct: 90,
      payoutMode: "on_demand",
      minPayoutProfitPct: 3,
      bestDayLimitPct: 15,
      riskPerTradeIdeaPct: 2,
      maxLot: { fx: 2, commoditiesMetals: 1, indices: 1, crypto: 1 },
      leverage: CRYPTO_LEVERAGE,
      platforms: CRYPTO_PLATFORMS,
      payoutSummary: "On-demand payouts from 3% profit. Best day 15% of total profit.",
      bestFor: ["Crypto CFD traders", "Small crypto accounts", "24/7 market traders"],
      features: [
        "No profit target",
        "Crypto-focused lot limits",
        "15% best-day rule",
        "Static 6% maximum drawdown",
        "On-demand payouts",
      ],
    }),
    sizes: usdSizes([
      [5000, 89],
      [10000, 149],
      [25000, 329],
      [50000, 599],
    ]),
  },
  {
    slug: "one-phase-pro",
    name: "One-Phase PRO",
    alias: "formerly One-Phase Smart",
    type: "one_phase",
    sortOrder: 8,
    description:
      "A single evaluation phase with a 10% target, 3% daily drawdown and 8% static maximum loss. Pay history, scaling and a 90% split are available as add-ons.",
    rules: rules({
      family: "one_phase",
      programType: "One-Phase PRO",
      profitTargetPct: 10,
      dailyDrawdownPct: 3,
      maxDrawdownPct: 8,
      drawdownMode: "static",
      profitSplitPct: 80,
      profitSplitMaxPct: 90,
      payoutMode: "on_demand",
      minPayoutProfitPct: 1.5,
      minPayoutUsdCents: 2500,
      minTradingDays: 3,
      bestDayLimitPct: 40,
      riskPerTradeIdeaPct: 3,
      maxLot: { fx: 15, commoditiesMetals: 10, indices: 10, crypto: 2 },
      scaling: { everyPctProfit: 10, maxBalanceUsd: 400_000, cadenceDays: 90 },
      scalingSummary: "+25% every 90 days at 10% profit, up to double the account size.",
      payoutSummary: "On-demand after passing: minimum 1.5% of starting balance or $25, whichever is larger.",
      bestFor: ["Traders who want a single evaluation", "Larger account sizes up to $200k", "Traders who scale steadily"],
      features: [
        "Single evaluation phase",
        "10% target (lower it by 2% with add-on)",
        "3% daily / 8% static maximum drawdown",
        "Minimum 3 trading days (removable)",
        "On-demand payouts after passing",
      ],
    }),
    sizes: usdSizes([
      [625, 49],
      [1250, 89],
      [2000, 119],
      [2500, 139],
      [5000, 249],
      [10000, 449],
      [20000, 839],
      [25000, 989],
      [40000, 1499],
      [50000, 1799],
      [80000, 2699],
      [100000, 3199],
      [120000, 3699],
      [200000, 5499],
    ]),
  },
  {
    slug: "one-phase-lite",
    name: "One-Phase Lite",
    alias: "formerly One-Phase GO",
    type: "one_phase",
    sortOrder: 9,
    description:
      "A single-phase evaluation with a 7% target, no consistency rule and no minimum trading days. 4% daily and 7% static maximum drawdown.",
    rules: rules({
      family: "one_phase",
      programType: "One-Phase Lite",
      profitTargetPct: 7,
      dailyDrawdownPct: 4,
      maxDrawdownPct: 7,
      drawdownMode: "static",
      profitSplitPct: 80,
      profitSplitMaxPct: 90,
      payoutMode: "on_demand",
      minPayoutProfitPct: 1.5,
      minPayoutUsdCents: 2500,
      riskPerTradeIdeaPct: 3,
      maxLot: { fx: 10, commoditiesMetals: 5, indices: 5, crypto: 2 },
      payoutSummary: "On-demand payouts after passing, minimum 1.5% of starting balance or $25.",
      bestFor: ["Traders who want the lowest pass bar", "Impatient evaluators â€” no minimum days", "No consistency rule"],
      features: [
        "Single phase, 7% target",
        "No consistency rule",
        "No minimum trading days",
        "4% daily / 7% static maximum drawdown",
        "On-demand payouts",
      ],
    }),
    sizes: usdSizes([
      [2500, 109],
      [5000, 189],
      [10000, 329],
      [25000, 749],
      [50000, 1399],
      [100000, 2499],
    ]),
  },
  {
    slug: "one-phase-clarity",
    name: "One-Phase Clarity",
    alias: "formerly One-Phase Clear",
    type: "one_phase",
    sortOrder: 10,
    description:
      "One phase, clearer rules and no lot caps. 8% target, 4% daily drawdown, 8% static maximum loss, best-day 40% at payout.",
    rules: rules({
      family: "one_phase",
      programType: "One-Phase Clarity",
      profitTargetPct: 8,
      dailyDrawdownPct: 4,
      maxDrawdownPct: 8,
      drawdownMode: "static",
      profitSplitPct: 80,
      profitSplitMaxPct: 90,
      payoutMode: "on_demand",
      minPayoutProfitPct: 1.5,
      minPayoutUsdCents: 2500,
      minTradingDays: 3,
      bestDayLimitPct: 40,
      riskPerTradeIdeaPct: 3,
      maxLot: null,
      payoutSummary: "On-demand payouts after passing, minimum 1.5% of starting balance or $25.",
      bestFor: ["Traders who want no lot caps", "Clean single-phase rulebook", "Medium-to-large accounts"],
      features: [
        "Single phase, 8% target",
        "No lot caps",
        "3 minimum trading days",
        "8% static maximum drawdown",
        "Best-day 40% at payout",
      ],
    }),
    sizes: usdSizes([
      [5000, 269],
      [10000, 499],
      [25000, 1149],
      [50000, 2099],
      [100000, 3799],
    ]),
  },
  {
    slug: "one-phase-crypto",
    name: "One-Phase Crypto",
    alias: "formerly One-Phase Crypto GO",
    type: "one_phase_crypto",
    sortOrder: 11,
    description:
      "A crypto-first one-step evaluation: 10% target, 3% daily drawdown, 8% static maximum drawdown and 2% risk per trade idea.",
    rules: rules({
      family: "one_phase",
      programType: "One-Phase Crypto",
      profitTargetPct: 10,
      dailyDrawdownPct: 3,
      maxDrawdownPct: 8,
      drawdownMode: "static",
      profitSplitPct: 80,
      profitSplitMaxPct: 90,
      payoutMode: "on_demand",
      minPayoutProfitPct: 2,
      minPayoutUsdCents: 2500,
      minTradingDays: 3,
      bestDayLimitPct: 40,
      riskPerTradeIdeaPct: 2.5,
      maxLot: { fx: 5, commoditiesMetals: 2, indices: 2, crypto: 5 },
      leverage: CRYPTO_LEVERAGE,
      platforms: CRYPTO_PLATFORMS,
      payoutSummary: "On-demand payouts after passing, minimum 2% of starting balance or $25.",
      bestFor: ["Crypto CFD specialists", "Traders who want reachable crypto lot limits", "One-step evaluation fans"],
      features: [
        "One step, 10% target",
        "Crypto lot limit up to 5 lots",
        "3% daily / 8% static maximum drawdown",
        "3 minimum trading days",
        "On-demand payouts",
      ],
    }),
    sizes: usdSizes([
      [5000, 129],
      [10000, 229],
      [25000, 529],
      [50000, 949],
      [100000, 1699],
    ]),
  },
  {
    slug: "two-phase",
    name: "Two-Phase",
    alias: "formerly Two-Phase Classic",
    type: "two_phase",
    sortOrder: 12,
    description:
      "The classic two-step evaluation: 8% in phase one, 5% in phase two, 5% daily drawdown, 10% static maximum drawdown (12% with add-on) and a combined account cap of $1M.",
    rules: rules({
      family: "two_phase",
      programType: "Two-Phase",
      profitTargetPct: 8,
      profitTargetPhase2Pct: 5,
      dailyDrawdownPct: 5,
      maxDrawdownPct: 10,
      drawdownMode: "static",
      profitSplitPct: 80,
      profitSplitMaxPct: 90,
      payoutMode: "on_demand",
      minPayoutProfitPct: 1.5,
      minPayoutUsdCents: 2500,
      minTradingDays: 3,
      bestDayLimitPct: 40,
      riskPerTradeIdeaPct: 2.5,
      maxLot: { fx: 10, commoditiesMetals: 5, indices: 5, crypto: 2 },
      scaling: { everyPctProfit: 10, maxBalanceUsd: 1_000_000, cadenceDays: 90 },
      scalingSummary: "+25% every 90 days at 10% profit, up to double the account size. Combined account cap $1M.",
      accountCapUsd: 1_000_000,
      payoutSummary: "On-demand payouts after passing, minimum 1.5% of starting balance or $25.",
      bestFor: ["Traders who like a two-step structure", "Accounts up to $300k", "Risk-managed swing traders"],
      features: [
        "8% phase 1 â†’ 5% phase 2",
        "5% daily / 10% static maximum drawdown",
        "12% static with add-on",
        "3 minimum trading days",
        "Combined cap of $1,000,000",
      ],
    }),
    sizes: usdSizes([
      [625, 39],
      [1250, 69],
      [2000, 99],
      [2500, 109],
      [5000, 199],
      [10000, 359],
      [20000, 649],
      [25000, 789],
      [40000, 1199],
      [50000, 1449],
      [80000, 2199],
      [100000, 2599],
      [120000, 2999],
      [200000, 4499],
      [300000, 5999],
    ]),
  },
  {
    slug: "two-phase-micro",
    name: "Two-Phase Micro",
    alias: "formerly Two-Phase Micro GO",
    type: "two_phase_micro",
    sortOrder: 13,
    description:
      "A two-step evaluation for smaller accounts: 8% then 4% target, 4% daily drawdown, 10% static maximum loss, best-day 15% and payouts as often as every 5 days.",
    rules: rules({
      family: "two_phase",
      programType: "Two-Phase Micro",
      profitTargetPct: 8,
      profitTargetPhase2Pct: 4,
      dailyDrawdownPct: 4,
      maxDrawdownPct: 10,
      drawdownMode: "static",
      profitSplitPct: 80,
      profitSplitMaxPct: 95,
      profitSplitTiers: [
        { fromDay: 0, splitPct: 80 },
        { fromDay: 14, splitPct: 90 },
        { fromDay: 28, splitPct: 95 },
      ],
      payoutMode: "fixed_cycle",
      payoutCycleDays: 5,
      minPayoutProfitPct: 2,
      minPayoutUsdCents: 2500,
      minTradingDays: 3,
      bestDayLimitPct: 15,
      riskPerTradeIdeaPct: 2,
      maxLot: { fx: 3, commoditiesMetals: 2, indices: 2, crypto: 1 },
      leverage: MICRO_LEVERAGE,
      accountCapUsd: 1_000_000,
      payoutSummary: "Payouts as often as every 5 days after passing. Minimum 2% of starting balance or $25.",
      bestFor: ["Small accounts with a two-step path", "Traders who want fast payout cycles", "Tiered split up to 95%"],
      features: [
        "8% phase 1 â†’ 4% phase 2",
        "Payouts every 5 days",
        "Tiered split up to 95%",
        "Best-day rule 15%",
        "Combined cap of $1,000,000",
      ],
    }),
    sizes: usdSizes([
      [5000, 55],
      [10000, 95],
      [25000, 199],
      [50000, 359],
      [100000, 639],
      [200000, 1099],
    ]),
  },
  {
    slug: "two-phase-zar",
    name: "Two-Phase ZAR",
    alias: "formerly Two-Phase ZA",
    type: "two_phase_zar",
    sortOrder: 14,
    description:
      "Two-phase evaluation sized and priced in South African Rand. MetaTrader 5 only, from R80,000 to R3,200,000.",
    rules: rules({
      family: "two_phase",
      programType: "Two-Phase ZAR",
      profitTargetPct: 8,
      profitTargetPhase2Pct: 5,
      dailyDrawdownPct: 5,
      maxDrawdownPct: 10,
      drawdownMode: "static",
      profitSplitPct: 80,
      profitSplitMaxPct: 90,
      payoutMode: "on_demand",
      minPayoutProfitPct: 1.5,
      minPayoutUsdCents: 2500,
      minTradingDays: 3,
      bestDayLimitPct: 40,
      riskPerTradeIdeaPct: 2.5,
      maxLot: { fx: 5, commoditiesMetals: 3, indices: 3, crypto: 1 },
      leverage: {
        fx: "1:50",
        metals: "1:10",
        commodities: "1:10",
        indices: "1:10",
        crypto: "1:2",
        swing: "FX 1:30 Â· Metals 1:8 Â· Commodities 1:10 Â· Indices 1:10 Â· Crypto 1:1",
      },
      platforms: ["MT5"],
      accountCapUsd: 1_000_000,
      payoutSummary: "On-demand payouts after passing, minimum 1.5% of starting balance or $25.",
      bestFor: ["South African traders", "ZAR-denominated accounts", "MetaTrader 5 users"],
      features: [
        "ZAR account sizes from R80,000 to R3.2M",
        "MetaTrader 5 only",
        "8% phase 1 â†’ 5% phase 2",
        "5% daily / 10% static maximum drawdown",
        "Priced in Rand",
      ],
    }),
    sizes: [
      { size: 80000, price: 1299, currency: "ZAR" },
      { size: 160000, price: 2199, currency: "ZAR" },
      { size: 400000, price: 4499, currency: "ZAR" },
      { size: 800000, price: 7999, currency: "ZAR" },
      { size: 1600000, price: 13999, currency: "ZAR" },
      { size: 3200000, price: 24999, currency: "ZAR" },
    ],
  },
  {
    slug: "if-starter",
    name: "IF Starter",
    alias: "formerly IF1",
    type: "instant",
    sortOrder: 15,
    description:
      "A 24-hour instant account. No target, 2% daily drawdown, 4% static maximum drawdown and a flat 90% split. The account closes 24 hours after your first trade; one payout request is available after the window.",
    rules: rules({
      family: "instant",
      programType: "IF Starter (formerly IF1)",
      dailyDrawdownPct: 2,
      maxDrawdownPct: 4,
      drawdownMode: "static",
      profitSplitPct: 90,
      payoutMode: "on_demand",
      firstPayoutDays: 1,
      minPayoutProfitPct: 2,
      minNetProfitPct: 2,
      bestDayLimitPct: 15,
      riskPerTradeIdeaPct: 3,
      maxLot: { fx: 5, commoditiesMetals: 3, indices: 3, crypto: 1 },
      leverage: {
        fx: "1:30",
        metals: "1:10",
        commodities: "1:10",
        indices: "1:10",
        crypto: "1:1",
      },
      weekendHolding: "not_allowed",
      accountClosesHours: 24,
      payoutSummary: "One payout request after the 24-hour window. Minimum 2% net profit; best trade â‰¤ 15% of total profit.",
      bestFor: ["Fast 24-hour challenges", "Traders who want a 90% split", "Short-burst trading"],
      features: [
        "24-hour instant account",
        "No profit target (2% minimum to request a payout)",
        "2% daily / 4% static maximum drawdown",
        "90% profit split",
        "Account closes 24 hours after the first trade",
      ],
    }),
    sizes: usdSizes([
      [2500, 35],
      [5000, 55],
      [10000, 95],
      [25000, 189],
      [50000, 329],
      [100000, 579],
    ]),
  },
  {
    slug: "if-evolve",
    name: "IF Evolve",
    alias: "formerly Evolve",
    type: "one_phase",
    sortOrder: 16,
    description:
      "A 1-step, futures-style funded account: 6% target, no daily drawdown, 4% EOD trailing maximum drawdown, 40% consistency, and a split that climbs from 60% to 95% by day 28.",
    rules: rules({
      family: "one_phase",
      programType: "IF Evolve (1-step futures-style)",
      profitTargetPct: 6,
      dailyDrawdownPct: null,
      maxDrawdownPct: 4,
      drawdownMode: "eod_trailing",
      profitSplitPct: 60,
      profitSplitMaxPct: 95,
      profitSplitTiers: [
        { fromDay: 5, splitPct: 60 },
        { fromDay: 14, splitPct: 80 },
        { fromDay: 28, splitPct: 95 },
      ],
      payoutMode: "fixed_cycle",
      payoutCycleDays: 5,
      minPayoutProfitPct: 2,
      minTradingDays: 3,
      bestDayLimitPct: 40,
      riskPerTradeIdeaPct: 2,
      maxLot: { fx: 5, commoditiesMetals: 2, indices: 3, crypto: 1 },
      leverage: {
        fx: "1:50",
        metals: "1:10",
        commodities: "1:10",
        indices: "1:10",
        crypto: "1:1",
        swing: "FX 1:10 Â· Metals 1:5 Â· Commodities 1:5 Â· Indices 1:5 Â· Crypto 1:1",
      },
      scaling: { everyPctProfit: 10, maxBalanceUsd: 200_000, cadenceDays: 90 },
      scalingSummary: "+25% every 90 days at 10% profit, up to double the account size.",
      payoutSummary: "Payouts every 5 days. Split rises 60% (days 5â€“13) â†’ 80% (days 14â€“27) â†’ 95% (day 28+).",
      bestFor: ["Futures-style traders", "Traders who dislike daily drawdown rules", "Long-term holders chasing the 95% split"],
      features: [
        "1-step evaluation, 6% target",
        "No daily drawdown",
        "4% EOD trailing maximum drawdown",
        "Payouts every 5 days",
        "Split 60% â†’ 80% â†’ 95%",
      ],
    }),
    sizes: usdSizes([
      [10000, 49],
      [25000, 69],
      [50000, 99],
    ]),
  },
  {
    slug: "pass-now-pay-later",
    name: "Pass Now Pay Later",
    alias: "PNPL",
    type: "pnpl",
    sortOrder: 17,
    description:
      "Start for $4. Prove your skills on a 2% target with a 6% static maximum loss, then pay the remaining activation fee within 29 days to unlock a funded account.",
    rules: rules({
      family: "pnpl",
      programType: "Pass Now Pay Later",
      profitTargetPct: 2,
      dailyDrawdownPct: 3,
      maxDrawdownPct: 6,
      drawdownMode: "trailing",
      profitSplitPct: 80,
      payoutMode: "fixed_cycle",
      payoutCycleDays: 7,
      minPayoutProfitPct: 3,
      minTradingDays: null,
      bestDayLimitPct: 20,
      riskPerTradeIdeaPct: 2,
      maxLot: { fx: 10, commoditiesMetals: 5, indices: 5, crypto: 2 },
      weekendHolding: "addon",
      newsTrading: "addon",
      activationWindowDays: 29,
      maxFloatingLossPct: 1.5,
      payoutSummary: "Every 7 days after activation, minimum 3% profit. 20% consistency at payout.",
      bestFor: ["Traders with $4 to start", "Traders who want to prove skill before paying full price", "Pay-after-you-pass flexibility"],
      features: [
        "$4 entry to start the challenge",
        "2% target, 6% static maximum loss, no daily loss limit",
        "Funded: 3% daily / 6% trailing maximum drawdown",
        "Pay the activation fee within 29 days of passing",
        "80% split, payouts every 7 days",
      ],
      activationFees: {
        "5000": 18900,
        "10000": 29900,
        "25000": 54900,
        "50000": 89900,
        "100000": 149900,
        "200000": 249900,
      },
    }),
    sizes: [
      { size: 5000, price: 4, activation: 189 },
      { size: 10000, price: 4, activation: 299 },
      { size: 25000, price: 4, activation: 549 },
      { size: 50000, price: 4, activation: 899 },
      { size: 100000, price: 4, activation: 1499 },
      { size: 200000, price: 4, activation: 2499 },
    ],
  },
];

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Add-ons
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const ADDONS: {
  name: string;
  description: string;
  price: number;
  sortOrder: number;
  programs: string[] | "all";
  exclude?: string[];
}[] = [
  {
    name: "90% Profit Split",
    description: "Add 10% to your profit split on every eligible payout.",
    price: 14900,
    sortOrder: 1,
    programs: "all",
    exclude: ["if-evolve", "if-starter", "two-phase-micro"],
  },
  {
    name: "Extra Drawdown +2%",
    description: "Add 2% to your maximum drawdown limit (10% â†’ 12% on Two-Phase).",
    price: 9900,
    sortOrder: 2,
    programs: [
      "instant-funding-clarity",
      "if-micro-lite",
      "if-micro-pro",
      "if-micro-clarity",
      "if-micro-crypto",
      "one-phase-pro",
      "one-phase-clarity",
      "one-phase-crypto",
      "two-phase",
      "two-phase-micro",
      "two-phase-zar",
    ],
  },
  {
    name: "Lower Target âˆ’2%",
    description: "Reduce your evaluation profit target by 2 percentage points.",
    price: 7900,
    sortOrder: 3,
    programs: [
      "one-phase-pro",
      "one-phase-lite",
      "one-phase-clarity",
      "one-phase-crypto",
      "two-phase",
      "two-phase-micro",
      "two-phase-zar",
      "if-evolve",
    ],
  },
  {
    name: "No Minimum Trading Days",
    description: "Remove the minimum trading-days requirement on evaluation accounts.",
    price: 4900,
    sortOrder: 4,
    programs: [
      "one-phase-pro",
      "one-phase-clarity",
      "one-phase-crypto",
      "two-phase",
      "two-phase-micro",
      "two-phase-zar",
      "if-evolve",
    ],
  },
  {
    name: "Swing Add-on",
    description: "Allow major news trading and weekend holding. Leverage switches to the Swing table.",
    price: 8900,
    sortOrder: 5,
    programs: "all",
    exclude: ["if-starter", "pass-now-pay-later"],
  },
  {
    name: "Weekend Holding",
    description: "Hold positions over the weekend. News trading stays restricted.",
    price: 3900,
    sortOrder: 6,
    programs: "all",
    exclude: ["if-starter"],
  },
];

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Promotions
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const ALL_EXCEPT_EVOLVE_PNPL = ["if-evolve", "pass-now-pay-later"];

const PROMOTIONS: {
  code: string;
  type: "percent" | "fixed" | "free_addon";
  value: number;
  excluded?: string[];
  appliesTo?: string[];
  minSpend?: number;
  maxUses?: number | null;
  perUserLimit?: number;
  active: boolean;
  label?: string;
  sortOrder: number;
}[] = [
  {
    code: "IF30",
    type: "percent",
    value: 30,
    excluded: ALL_EXCEPT_EVOLVE_PNPL,
    active: true,
    label: "30% OFF PRO & LITE",
    sortOrder: 1,
  },
  {
    code: "IF35",
    type: "percent",
    value: 35,
    excluded: ALL_EXCEPT_EVOLVE_PNPL,
    active: true,
    label: "35% OFF â€” static DD & no consistency",
    sortOrder: 2,
  },
  {
    code: "STAR35",
    type: "percent",
    value: 35,
    active: true,
    label: "Star launch 35%",
    sortOrder: 3,
  },
  {
    code: "STAR30",
    type: "percent",
    value: 30,
    active: true,
    label: "Star launch 30%",
    sortOrder: 4,
  },
  {
    code: "STAR20",
    type: "percent",
    value: 20,
    active: true,
    label: "Star launch 20%",
    sortOrder: 5,
  },
  {
    code: "BFNEW",
    type: "percent",
    value: 25,
    excluded: ["pass-now-pay-later"],
    active: false,
    label: "Black Friday â€” new accounts 25%",
    sortOrder: 6,
  },
  {
    code: "BFBOOST",
    type: "percent",
    value: 35,
    appliesTo: ["one-phase-pro", "one-phase-clarity", "one-phase-crypto"],
    active: false,
    label: "Black Friday â€” One-Phase boost 35%",
    sortOrder: 7,
  },
  {
    code: "BF2090",
    type: "percent",
    value: 20,
    appliesTo: ["instant-funding-pro", "instant-funding-lite"],
    active: false,
    label: "Black Friday â€” flagship 20%",
    sortOrder: 8,
  },
  {
    code: "BF1",
    type: "fixed",
    value: 100,
    active: false,
    label: "Black Friday â€” $1 off",
    sortOrder: 9,
  },
  {
    code: "SAVE25",
    type: "fixed",
    value: 2500,
    minSpend: 15000,
    active: true,
    label: "$25 off orders over $150",
    sortOrder: 10,
  },
];

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Site settings
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const SETTINGS: Record<string, string> = {
  brand_name: "Kestrel Funding",
  legal_entity_name: "Kestrel Funding Ltd",
  company_number: "14892031",
  registered_country: "England and Wales",
  support_email: "support@kestrelfunding.com",
  telegram_username: "@KestrelFundingSupport",
  telegram_link: "https://t.me/KestrelFundingSupport",
  demo_banner_text:
    "All accounts are simulated/demo accounts with fictitious funds. No real capital is traded or at risk. Kestrel Funding is a simulated trading platform for educational and evaluation purposes only.",
  default_currency: "USD",
  usdt_trc20_wallet: "TK9rF3vQm2Xs8LpV7cNwYhD6bZaQeJ4uRt",
  refund_wallet_address: "TK9rF3vQm2Xs8LpV7cNwYhD6bZaQeJ4uRt",
  promo_bar_1:
    "30% OFF PRO & LITE â€” Use code IF30 â€” No minimum spend. Not valid on Evolve",
  promo_bar_2:
    "35% Off â€” Choose static drawdown with IF Micro Pro or One-Phase Pro, or trade without a consistency rule on flagship Instant Funding Pro and Lite accounts. Save 35% with code IF35 â€” Excludes Evolve and Activation Accounts. Terms apply.",
  seasonal_banner_text: "Black Friday: 35% off One-Phase with code BFBOOST â€” limited time.",
  seasonal_banner_active: "0",
  zar_per_usd: "18.5",
  affiliate_first_rate_bps: "2000",
  affiliate_lifetime_rate_bps: "1000",
  affiliate_pluspoints_bonus: "500",
  affiliate_min_withdrawal_cents: "10000",
  affiliate_discount_code: "PARTNER10",
  order_expiry_minutes: "30",
  support_hours: "24/5 â€” Monday to Friday, 24 hours (UTC)",
};

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// FAQ
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const FAQS: { category: string; question: string; answer: string }[] = [
  {
    category: "general",
    question: "What is Instant Funding?",
    answer:
      "Instant Funding is a simulated funded-account program. Instead of passing a multi-week evaluation you buy an account that starts in the funded stage immediately, trade virtual funds on MT5, cTrader or Match-Trader, and request a payout from simulated profits once you meet the program's payout conditions. Every account is demo capital with fictitious funds â€” no real money is traded.",
  },
  {
    category: "payouts",
    question: "How do payouts work?",
    answer:
      "Profits are paid in USDT on the TRC20 network. Standard programs pay on demand after any first-payout window (usually 14 days), with a minimum of 1.5% of starting balance or $25, whichever is larger. Some programs run on a fixed cycle instead â€” Lite accounts receive their first payout 14 days after the first trade and every 7 days after that. Request from your dashboard and attach a TRC20 wallet address; payouts are processed manually after review.",
  },
  {
    category: "rules",
    question: "What is Smart Drawdown?",
    answer:
      "Smart Drawdown is used on Instant Funding PRO and Instant Funding Lite. You begin with a 10% static maximum drawdown measured from your starting balance. Once your account shows 5% profit, the limit tightens to a 5% trailing drawdown that follows your peak equity, but it never drops below your starting balance. In practice: room to trade early, a locked-in break-even floor once you are up 5%.",
  },
  {
    category: "rules",
    question: "What is the consistency / best-day rule?",
    answer:
      "At payout time, some programs cap how much of your total profit can come from a single best trading day â€” for example 15% on Instant Funding Lite, 20% on Pass Now Pay Later, or 40% on One-Phase PRO. If your best day is 60% of your total profit and the limit is 40%, the payout request is declined until your other days catch up. Instant Funding PRO has no consistency rule at all.",
  },
  {
    category: "rules",
    question: "Can I hold trades over the weekend?",
    answer:
      "It depends on the program. PRO, Lite, Clarity and the micro/one-phase/two-phase programs require the Swing add-on to hold over the weekend or trade major news. IF Starter does not allow weekend holding. Pass Now Pay Later allows weekend holding only with the Swing add-on, and news trading also requires that add-on.",
  },
  {
    category: "platforms",
    question: "What platforms do you support?",
    answer:
      "MetaTrader 5 (MT5), cTrader and Match-Trader. MT5 is the only platform offered for ZAR-denominated Two-Phase accounts. Each program page lists platform notes, and the platform list is also shown in the buy challenge widget before you pay.",
  },
  {
    category: "general",
    question: "What is Pass Now Pay Later?",
    answer:
      "Pass Now Pay Later lets you start a challenge for a $4 entry fee. You get a 2% profit target and a 6% static maximum loss with no daily loss limit and no time limit. Once you pass, you have 29 days to pay the remaining activation fee for your chosen account size, which unlocks the funded account: 3% daily drawdown, 6% trailing equity maximum drawdown, 80% split and payouts every 7 days after a 3% minimum profit.",
  },
  {
    category: "general",
    question: "Is Instant Funding legit?",
    answer:
      "Instant Funding-style programs are legitimate way to trade a simulated account, provided the firm is honest about what the account is. Kestrel Funding accounts are simulated/demo accounts with fictitious funds, and we say so on the site, in checkout, on the dashboard and in every legal document. We do not pretend you are trading real capital. Payouts are made from simulated profits under the published rules, in USDT TRC20, and the rules are enforced by the same engine on every account.",
  },
  {
    category: "payouts",
    question: "What is the minimum payout?",
    answer:
      "On on-demand programs the minimum request is the larger of 1.5% of your starting balance or $25 â€” for a $10,000 account that is $150. IF Micro PRO requires at least 5% profit; IF Micro Clarity and Crypto need 3%; IF Starter needs 2% net profit. Fixed-cycle programs like Instant Funding Lite pay out whatever profit is available at the cycle date.",
  },
  {
    category: "rules",
    question: "Can I trade news events?",
    answer:
      "On most programs, major news trading is restricted to a four-minute window either side of the release unless you hold the Swing add-on. The Swing add-on allows major news trading and weekend holding, and it also switches your leverage to the Swing leverage table (FX 1:30, metals 1:8, commodities 1:10, indices 1:10, crypto 1:1).",
  },
  {
    category: "rules",
    question: "What is the maximum lot rule?",
    answer:
      "Each program has a maximum lot size per asset class: FX, commodities/metals, indices and crypto. For example Instant Funding PRO allows up to 15 FX lots, 10 commodity/metal lots, 10 index lots and 2 crypto lots, while Clarity programs have no lot caps at all. The full table is on every program page and in the trader agreement.",
  },
  {
    category: "rules",
    question: "What is risk per trade idea?",
    answer:
      "Risk per trade idea is the maximum risk you may put behind a single trading idea, expressed as a percentage of starting balance. It is 3% on Instant Funding PRO and One-Phase PRO, 2% on Lite accounts and micros, and 2.5% on Two-Phase. It is measured across all your accounts: the same idea taken on three accounts counts as one position for this limit.",
  },
  {
    category: "buying",
    question: "How do I pay for a challenge?",
    answer:
      "Checkout is USDT TRC20 only. Choose your program, size, platform, account type, add-ons and quantity in the buy challenge configurator, apply a promo code if you have one, then click Pay with USDT TRC20. You will see a TRC20 wallet address, a QR code, the exact USDT amount and an order code. Send the exact amount, paste the transaction hash, and an admin verifies it on-chain before your account is provisioned.",
  },
  {
    category: "account",
    question: "Can I reset or re-enter a challenge?",
    answer:
      "If an evaluation or instant account breaches a drawdown limit it is closed and a new purchase is required â€” you can buy the same configuration again at the current quantity discount or promo price. Expired unpaid orders are never reused; the checkout page offers a fresh order with a new 30-minute window.",
  },
  {
    category: "affiliate",
    question: "How does the affiliate program work?",
    answer:
      "Apply through the affiliates page, wait for approval, and share your referral link. Attribution lasts 7 days through a cookie. You earn a configurable first-purchase commission (default 20%) and a lifetime rate (default 10%) on every later order from referred traders. Commissions become available after 7 days and can be withdrawn in USDT TRC20 once you have at least $100. Withdrawals are processed on the 7th and 22nd of each month.",
  },
  {
    category: "buying",
    question: "Do promo codes stack with quantity discounts or each other?",
    answer:
      "The quantity discount is applied to the per-account price first (from 35% off for one account up to 50% off for ten). A promo code then applies to the post-quantity base for eligible programs. Only one promo code can be used per order, and add-ons are never discounted. PlusPoints are earned at 10% of the final total on every paid order.",
  },
];

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Legal + content pages (original copy, same intent and headings as reference)
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const DISCLAIMER =
  "All accounts are simulated/demo accounts with fictitious funds. No real capital is traded or at risk. Kestrel Funding is a simulated trading platform for educational and evaluation purposes only.";

const LEGAL_PAGES: { slug: string; title: string; body: string }[] = [
  {
    slug: "terms-and-conditions",
    title: "Terms & Conditions",
    body: `These Terms & Conditions govern your use of the Kestrel Funding website and any simulated trading account we provide. By purchasing an account or using the site you agree to them.

## 1. Who we are
Kestrel Funding is operated by Kestrel Funding Ltd, registered in England and Wales (company number 14892031). You can reach us at support@kestrelfunding.com or through our Telegram support.

## 2. What you are buying
Every product on this site is a simulated trading account. ${DISCLAIMER} No order, payout or "profit" is a return on real invested capital.

## 3. Eligibility
You must be at least 18 years old and permitted to use simulated trading services in your country of residence. You may hold one standard progression path per strategy; duplicate accounts used to circumvent lot, risk or account-cap limits are a breach.

## 4. Accounts, fees and activation
Instant funding accounts are delivered after payment confirmation. Evaluation accounts progress from phase one (and phase two where applicable) to a funded account once the profit target and any minimum trading day requirement are met. Pass Now Pay Later accounts require the remaining activation fee within 29 days of passing; after that the pending activation may be cancelled.

## 5. Payouts
Payouts are made in USDT TRC20 only, after manual review of the request and the applicable rules. Minimums, cycles, consistency and best-day limits are published on each program page and enforced by our rules engine. Payouts are paid from simulated profits and are not guaranteed income.

## 6. Prohibited conduct
Latency arbitrage, quote stuffing, price manipulation, unauthorized account sharing, third-party account management, and trading methods that exploit the simulation environment are prohibited. A breached account is closed and the fee is not refunded.

## 7. Refunds
Refund terms are set out in the Refund Policy. Because digital accounts are delivered immediately after payment confirmation, refunds are considered case by case and, where granted, paid manually in USDT TRC20 to the wallet you specify.

## 8. Changes
We may update programs, prices, promotions and these terms. Material changes are published here and apply from the date of publication. Continued use after publication is acceptance.

## 9. Liability
Our total liability for any claim relating to a simulated account is limited to the fee you paid for that account. We are not liable for indirect or consequential losses.

## 10. Contact
Questions about these terms: support@kestrelfunding.com.`,
  },
  {
    slug: "trader-agreement",
    title: "Trader Agreement",
    body: `This Trader Agreement is the contract between you (the trader) and Kestrel Funding Ltd for simulated trading accounts.

## 1. The simulated account
${DISCLAIMER} Your account is a virtual ledger. Balances, equity, profit and payouts are bookkeeping entries in that ledger, not real brokerage funds.

## 2. Trading rules
Each program page publishes its rules: profit target, daily drawdown, maximum drawdown and mode (static, trailing or Smart Drawdown), minimum trading days, best-day consistency, risk per trade idea, maximum lots per asset class, leverage, weekend and news restrictions, and payout cycle. Those rule values form part of this agreement. Where a program page and a widget conflict, the program page and the rules engine prevail.

## 3. Rule breaches
Our rules engine evaluates your account continuously. If equity reaches the maximum loss floor or a daily loss limit, the account is breached and closed. Breaches are recorded in your dashboard with a reason. Automated breach decisions are final except where the risk desk corrects a clear data error.

## 4. Payouts
Payout requests are made from the dashboard with a TRC20 wallet address. Requests are checked against payout eligibility (minimum profit, cycle, best-day limit) before approval. Payouts are normally processed after manual verification. We never ask for card details, bank details or wallet seed phrases.

## 5. Charging and activation
Fees are one-time per account unless stated otherwise (Pass Now Pay Later has a $4 entry fee plus a separate activation fee). Add-ons are charged per account. Quantity discounts and promo codes are deducted as shown at checkout.

## 6. Account security
You are responsible for keeping your platform credentials confidential. Login credentials are encrypted at rest and can be revealed only from your dashboard. Notify us immediately of suspected unauthorized access.

## 7. Scaling and account caps
Scaling follows the schedule published on each program page. Combined account caps apply per trader.

## 8. Termination
We may suspend accounts and withhold payouts where fraud, payment abuse (including chargebacks or reversed crypto transactions) or rule circumvention is identified.

## 9. Governing law
This agreement is governed by the laws of England and Wales.`,
  },
  {
    slug: "refund-policy",
    title: "Refund Policy",
    body: `This Refund Policy explains how refunds work at Kestrel Funding.

## 1. Payment method
We accept USDT on the TRC20 network only. Refunds are also paid in USDT TRC20 and only to a wallet address you provide. We cannot refund by card, bank transfer, PayPal or any other method because we do not accept them.

## 2. When a refund may be granted
- You paid an order and no account has been provisioned yet, and you request cancellation before verification is completed.
- A duplicate payment was made for the same order.
- An overpayment occurred because you sent more USDT than the amount shown.
- An order expired unpaid â€” in which case no funds were received and no refund is needed.

## 3. When a refund is not granted
- An account that was provisioned and then breached a drawdown rule or was closed for prohibited conduct.
- A delivered account where the trading rules were simply not met.
- Add-ons attached to a delivered account.
- A promo code that was valid at the time of purchase and later expired.

## 4. Manual processing
Refunds are processed manually by our admin team. Once approved, we record the refund in our system with the amount, the destination TRC20 wallet and the transaction hash. Blockchain confirmations are outside our control.

## 5. Overpayments
If you send more USDT than required we may credit the excess to your PlusPoints balance or refund it to your TRC20 address after verification. Underpayments are never auto-provisioned; an admin will contact you with options.

## 6. How to request a refund
Email support@kestrelfunding.com with your order code (ORD-XXXXXX), the transaction hash and the TRC20 wallet address for the refund. You can also reach us through Telegram support.`,
  },
  {
    slug: "risk-disclosure",
    title: "Risk Disclosure",
    body: `## Simulated accounts
${DISCLAIMER} Simulated trading results do not reflect the performance or risks of real-money trading, and no statement of simulated profits should be understood as a promise of future results.

## 1. Trading risk
Trading FX, commodities, metals, indices and crypto CFDs involves substantial risk of loss. Leverage magnifies both gains and losses. Prices can move rapidly around news events and market opens.

## 2. Rules risk
Simulated accounts are subject to strict rules: daily drawdown, maximum drawdown (static, trailing or Smart Drawdown), best-day consistency, lot caps and risk-per-trade-idea limits. Breaching any rule closes the account, and the purchase fee is not returned.

## 3. Payout risk
Payouts depend on meeting profitability and timing conditions, including minimum profit, payout cycles and consistency checks. Payouts are made from simulated profits only. They are not guaranteed and can be delayed for manual review.

## 4. Crypto payment risk
USDT TRC20 transfers are irreversible. Sending to an incorrect address, sending on the wrong network (for example ERC20 or BEP20) or sending the wrong amount may result in the loss of funds. Always copy the address and network from our checkout page and verify the first and last characters before sending.

## 5. Technology risk
Platform outages, connectivity problems and slippage may affect virtual trading performance. Accounts are simulated; no real orders reach a live market.

## 6. No advice
Nothing on this site is financial, investment, tax or legal advice. Past simulated performance is not indicative of future results.`,
  },
  {
    slug: "privacy-policy",
    title: "Privacy Policy",
    body: `Kestrel Funding Ltd respects your privacy. This policy explains what we collect and why.

## 1. Data we collect
- Account data: email address, display name, login tokens and account preferences.
- Order data: order code, program, size, add-ons, totals, wallet address shown at checkout, transaction hash you submit.
- Trading account data: platform credentials (encrypted at rest), balances, equity, events and payout requests.
- Referral data: affiliate code, clicks and attribution cookie (7 days), plus UTM parameters captured on landing.
- Technical analytics events such as view_pricing and begin_checkout, used to improve the product.

## 2. How we use it
To deliver and administer simulated accounts, verify USDT TRC20 payments manually, process payouts and refunds, run the affiliate program, prevent fraud, and send transactional emails such as magic sign-in links and account notifications.

## 3. Cookies
We use strictly necessary cookies for authentication and short-lived cookies for promo/affiliate attribution. We do not sell personal data.

## 4. Sharing
We share data only with service providers who help us host the site or deliver email, and with authorities where required by law.

## 5. Retention
We retain order and payout records for as long as needed for accounting, fraud prevention and legal obligations.

## 6. Your rights
You may request access, correction or deletion of your personal data by emailing support@kestrelfunding.com. You can also request a copy of the data we hold about you.

## 7. Contact
Kestrel Funding Ltd, registered in England and Wales, company number 14892031.`,
  },
  {
    slug: "trading-rules",
    title: "Trading Rules",
    body: `These Trading Rules apply to every simulated account. Program pages set the exact values; this page explains how they are enforced.

## Drawdown types
**Static** â€” the maximum loss floor is fixed at a percentage below your starting balance and never moves. **Trailing equity** â€” the floor trails the highest equity reached, so profits locked in raise your floor. **EOD trailing** â€” same as trailing, measured on end-of-day balance. **Smart Drawdown** â€” starts static at 10%; once your account reaches +5% profit, the limit becomes a 5% trailing drawdown floored at your starting balance.

## Daily drawdown
Measured from the day's starting balance or equity snapshot. A breach of the daily limit closes the account immediately, even if the overall maximum loss limit is still far away.

## Profit targets
Evaluation accounts require the published target (for example 8% then 5% on Two-Phase). Instant funding accounts have no target; some micro programs require a minimum profit before a payout can be requested.

## Consistency / best-day rule
Where published, your single best trading day may not exceed the stated percentage of total profit at payout time.

## Risk per trade idea and maximum lots
Risk per trade idea is a percentage of starting balance, aggregated across all your accounts for the same idea. Maximum lot tables per asset class (FX, commodities/metals, indices, crypto) are shown on each program page. Some programs have no lot caps.

## Weekend and news trading
Restrictions are listed on each program page. The Swing add-on removes the major-news restriction and allows weekend holding, and switches leverage to the Swing table.

## Prohibited practices
Latency arbitrage, exploitation of price-feed errors, copying trades between accounts to circumvent limits, hedging across accounts in ways that risk more than the trade-idea limit, and third-party account management without approval.

## Payout rules
Minimum payout thresholds, payout cycles and consistency limits are enforced by the rules engine. Payout requests are reviewed manually and paid in USDT TRC20 only.

${DISCLAIMER}`,
  },
];

const BLOG_POSTS: { slug: string; title: string; body: string }[] = [
  {
    slug: "smart-drawdown-explained",
    title: "Smart Drawdown, explained in one sitting",
    body: `Smart Drawdown is the rule that makes Instant Funding PRO and Lite different from every static account you have traded before.

## What it does
You start with 10% room below your starting balance. Nothing moves until you are 5% in profit. At that point the drawdown tightens to 5% and trails your peak equity â€” but the floor never drops below your starting balance.

## Why it matters for your first payout
On a $10,000 account the initial buffer is $1,000. At $10,500 of equity the floor locks at break-even, so every subsequent closed trade is protected. That is why the 14-day first payout window rewards patient traders: once you are past +5%, the account is effectively playing with house money.

## How to trade it
Size positions so a stop-out on your average day stays inside the 10% buffer before you reach the trigger. After the trigger, treat your peak minus 5% as the new stop line for your whole account, not for one trade.

${DISCLAIMER}`,
  },
  {
    slug: "pass-now-pay-later-playbook",
    title: "A $4 playbook for Pass Now Pay Later",
    body: `Pass Now Pay Later asks for $4 to start and a 2% target before the rest of the fee is due. Here is how the maths falls out on the $50,000 size.

## The challenge stage
You need $1,000 of simulated profit with a $3,000 static maximum loss. There is no daily loss limit and no time limit, and the minimum trading days are none â€” so a clean two-day push is allowed if your best day stays under the 20% consistency level at payout.

## The funded stage
After paying the activation fee within 29 days you trade a funded account with a 3% daily drawdown, a 6% trailing equity maximum drawdown, 80% split and payouts every 7 days once you are 3% in profit. The floating-loss limit is 1.5% of the account.

## The trap to avoid
The funded stage trails equity, not balance. A single open trade at -1.5% is the hard stop â€” the 6% trailing floor is for closed risk.

${DISCLAIMER}`,
  },
  {
    slug: "two-phase-vs-one-phase",
    title: "Two-Phase vs One-Phase: which evaluation fits you?",
    body: `The choice comes down to two numbers: the target you must hit and the buffer you get while hitting it.

## One-Phase PRO
One phase, 10% target, 3% daily drawdown, 8% static maximum loss, three minimum trading days and a 40% best-day limit at payout. Faster to pass if you can find 10% without ever losing more than 3% in a day.

## Two-Phase
8% then 5%, a wider 5% daily and 10% static buffer (12% with the add-on), and the same 40% best-day limit. You need more total profit, but each phase is more forgiving. Accounts go up to $300,000 with a $1,000,000 combined cap.

## Rule of thumb
If your edge is momentum-heavy and you rarely take large intraday heat, One-Phase PRO gets you funded faster. If you trade swing positions with wider stops, the wider buffer of Two-Phase is usually the cheaper path.

${DISCLAIMER}`,
  },
];

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Live users feed â€” 96 seeded entries across 38 countries
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const COUNTRIES: { country: string; code: string; names: string[] }[] = [
  { country: "United States", code: "US", names: ["John D.", "Marcus T.", "Emily R.", "Tyler B.", "Ava W.", "Jordan K."] },
  { country: "United Kingdom", code: "GB", names: ["Oliver H.", "Sarah M.", "James P.", "Chloe W.", "Harry G."] },
  { country: "Germany", code: "DE", names: ["Michael K.", "Lena S.", "Jonas W.", "Felix B.", "Anna R."] },
  { country: "France", code: "FR", names: ["Lucas M.", "Camille D.", "ThÃ©o L.", "Manon G."] },
  { country: "South Africa", code: "ZA", names: ["Thabo N.", "Lerato M.", "Sipho K.", "Naledi D."] },
  { country: "Nigeria", code: "NG", names: ["Chinedu O.", "Aisha B.", "Tunde A.", "Ngozi E."] },
  { country: "India", code: "IN", names: ["Arjun S.", "Priya N.", "Rohan M.", "Ananya V."] },
  { country: "Philippines", code: "PH", names: ["Miguel R.", "Andrea C.", "Paolo D."] },
  { country: "Brazil", code: "BR", names: ["Rafael S.", "Beatriz A.", "Gustavo L."] },
  { country: "Mexico", code: "MX", names: ["Diego H.", "Valeria R.", "Santiago M."] },
  { country: "Canada", code: "CA", names: ["Liam F.", "Emma T.", "Noah C."] },
  { country: "Australia", code: "AU", names: ["Jack W.", "Mia H.", "Ethan L."] },
  { country: "United Arab Emirates", code: "AE", names: ["Omar A.", "Fatima R.", "Khalid M."] },
  { country: "Japan", code: "JP", names: ["Haruto S.", "Yui T.", "Ren K."] },
  { country: "South Korea", code: "KR", names: ["Min-jun P.", "Seo-yeon K.", "Ji-hoon L."] },
  { country: "Indonesia", code: "ID", names: ["Budi S.", "Siti R.", "Agus W."] },
  { country: "Malaysia", code: "MY", names: ["Aiman H.", "Nurul S.", "Daniel T."] },
  { country: "Thailand", code: "TH", names: ["Somchai P.", "Ploy K.", "Niran C."] },
  { country: "Vietnam", code: "VN", names: ["Minh N.", "Linh T.", "Hung D."] },
  { country: "Poland", code: "PL", names: ["Jakub K.", "Zofia N.", "Piotr W."] },
  { country: "Spain", code: "ES", names: ["Pablo G.", "LucÃ­a M.", "Ãlvaro F."] },
  { country: "Italy", code: "IT", names: ["Marco R.", "Giulia B.", "Luca V."] },
  { country: "Netherlands", code: "NL", names: ["Daan V.", "Sanne D.", "Bram J."] },
  { country: "Sweden", code: "SE", names: ["Erik L.", "Elsa A.", "Oscar H."] },
  { country: "Norway", code: "NO", names: ["Magnus B.", "Ingrid S.", "Henrik N."] },
  { country: "Denmark", code: "DK", names: ["Mikkel J.", "Freja H.", "Anders K."] },
  { country: "Finland", code: "FI", names: ["Mikko V.", "Aino L.", "Eero K."] },
  { country: "Ireland", code: "IE", names: ["Sean B.", "Aoife M.", "Cian D."] },
  { country: "New Zealand", code: "NZ", names: ["Oliver R.", "Charlotte P.", "Finn M."] },
  { country: "Singapore", code: "SG", names: ["Wei J.", "Hui L.", "Jason T."] },
  { country: "Hong Kong", code: "HK", names: ["Ka Ho C.", "Sze W.", "Terrence L."] },
  { country: "Turkey", code: "TR", names: ["Mehmet Y.", "Zeynep K.", "Emre D."] },
  { country: "Saudi Arabia", code: "SA", names: ["Abdullah S.", "Noura M.", "Faisal A."] },
  { country: "Egypt", code: "EG", names: ["Youssef H.", "Salma K.", "Omar T."] },
  { country: "Kenya", code: "KE", names: ["Brian O.", "Wanjiru M.", "Kevin K."] },
  { country: "Ghana", code: "GH", names: ["Kwame A.", "Akosua O.", "Kofi M."] },
  { country: "Pakistan", code: "PK", names: ["Hamza R.", "Ayesha K.", "Bilal A."] },
  { country: "Bangladesh", code: "BD", names: ["Tanvir H.", "Nusrat J.", "Rafi A."] },
  { country: "Sri Lanka", code: "LK", names: ["Kasun P.", "Nimali S.", "Dilan R."] },
  { country: "Nepal", code: "NP", names: ["Bishal T.", "Sneha G.", "Prakash A."] },
];

const EVENT_CYCLE: { type: string; weight: number }[] = [
  ...Array.from({ length: 14 }, () => ({ type: "purchase", weight: 55 })),
  ...Array.from({ length: 6 }, () => ({ type: "payout_received", weight: 25 })),
  ...Array.from({ length: 3 }, () => ({ type: "challenge_passed", weight: 12 })),
  ...Array.from({ length: 2 }, () => ({ type: "payout_requested", weight: 8 })),
];

const PAYOUT_SIZES_CENTS = [
  18500, 32000, 42500, 54000, 67500, 89000, 112000, 146000, 189000, 234000, 278000, 315000, 410000,
  512000, 69000,
];

function label_for(size: number, currency = "USD"): string {
  if (currency === "ZAR") return `R${size.toLocaleString("en-US")}`;
  if (size >= 1_000_000) return `$${size / 1_000_000}M`;
  if (size >= 1_000) return `$${size / 1_000}k`;
  return `$${size}`;
}

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Seed
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export async function main(): Promise<void> {
  console.log("â€¢ clearing database");
  await prisma.$transaction([
    prisma.auditLog.deleteMany(),
    prisma.accountEvent.deleteMany(),
    prisma.payout.deleteMany(),
    prisma.commission.deleteMany(),
    prisma.affiliatePayout.deleteMany(),
    prisma.affiliate.deleteMany(),
    prisma.referral.deleteMany(),
    prisma.tradingAccount.deleteMany(),
    prisma.plusPointLedger.deleteMany(),
    prisma.cryptoRefund.deleteMany(),
    prisma.order.deleteMany(),
    prisma.liveFeedSeed.deleteMany(),
    prisma.liveFeedSetting.deleteMany(),
    prisma.programAddon.deleteMany(),
    prisma.accountSize.deleteMany(),
    prisma.addon.deleteMany(),
    prisma.program.deleteMany(),
    prisma.promotion.deleteMany(),
    prisma.magicToken.deleteMany(),
    prisma.user.deleteMany(),
    prisma.contentPage.deleteMany(),
    prisma.faqItem.deleteMany(),
    prisma.siteSetting.deleteMany(),
  ]);

  console.log("â€¢ settings");
  for (const [key, value] of Object.entries(SETTINGS)) {
    await prisma.siteSetting.create({ data: { key, value } });
  }

  console.log("â€¢ programs & sizes");
  const program_ids: Record<string, string> = {};
  const size_ids: Record<string, string[]> = {};
  for (const p of CATALOG) {
    const rulesJson = JSON.stringify(p.rules);
    const created = await prisma.program.create({
      data: {
        slug: p.slug,
        name: p.name,
        alias: p.alias ?? null,
        type: p.type,
        description: p.description,
        sortOrder: p.sortOrder,
        rulesJson,
      },
    });
    program_ids[p.slug] = created.id;
    size_ids[p.slug] = [];
    let i = 0;
    for (const s of p.sizes) {
      const currency = s.currency ?? "USD";
      const row = await prisma.accountSize.create({
        data: {
          programId: created.id,
          label: label_for(s.size, currency),
          size: s.size,
          currency,
          price: Math.round(s.price * 100),
          activationPrice: s.activation != null ? Math.round(s.activation * 100) : null,
          sortOrder: i++,
        },
      });
      size_ids[p.slug].push(row.id);
    }
  }

  console.log("â€¢ add-ons");
  for (const a of ADDONS) {
    const addon = await prisma.addon.create({
      data: {
        name: a.name,
        description: a.description,
        price: a.price,
        currency: "USD",
        sortOrder: a.sortOrder,
      },
    });
    for (const p of CATALOG) {
      const eligible =
        a.programs === "all"
          ? !(a.exclude ?? []).includes(p.slug)
          : a.programs.includes(p.slug);
      if (eligible) {
        await prisma.programAddon.create({ data: { programId: program_ids[p.slug], addonId: addon.id } });
      }
    }
  }

  console.log("â€¢ promotions");
  for (const promo of PROMOTIONS) {
    await prisma.promotion.create({
      data: {
        code: promo.code,
        type: promo.type,
        value: promo.value,
        appliesToProgramIds: promo.appliesTo ? JSON.stringify(promo.appliesTo.map((s) => program_ids[s]).filter(Boolean)) : null,
        excludedProgramIds: promo.excluded ? JSON.stringify(promo.excluded.map((s) => program_ids[s]).filter(Boolean)) : null,
        minSpend: promo.minSpend ?? 0,
        maxUses: promo.maxUses ?? null,
        perUserLimit: promo.perUserLimit ?? 1,
        active: promo.active,
        label: promo.label ?? null,
        sortOrder: promo.sortOrder,
      },
    });
  }

  console.log("â€¢ faq & content");
  let faqOrder = 0;
  for (const f of FAQS) {
    await prisma.faqItem.create({ data: { ...f, sortOrder: faqOrder++ } });
  }
  let pageOrder = 0;
  for (const l of LEGAL_PAGES) {
    await prisma.contentPage.create({
      data: { slug: l.slug, title: l.title, body: l.body, type: l.slug === "trading-rules" ? "page" : "legal", sortOrder: pageOrder++ },
    });
  }
  for (const b of BLOG_POSTS) {
    await prisma.contentPage.create({
      data: { slug: b.slug, title: b.title, body: b.body, type: "blog", sortOrder: pageOrder++ },
    });
  }

  console.log("â€¢ live feed");
  await prisma.liveFeedSetting.create({
    data: { id: 1, enabled: true, rotationMinSeconds: 3, rotationMaxSeconds: 8, maxVisibleEntries: 1 },
  });
  const feedPrograms = CATALOG.filter((p) => p.slug !== "two-phase-zar" && p.slug !== "pass-now-pay-later");
  for (let i = 0; i < 96; i++) {
    const c = COUNTRIES[i % COUNTRIES.length];
    const name = c.names[Math.floor(i / COUNTRIES.length) % c.names.length];
    const [first, ...rest] = name.split(" ");
    const lastInitial = (rest.join(" ") || "A.").replace(".", "");
    const ev = EVENT_CYCLE[i % EVENT_CYCLE.length];
    const prog = feedPrograms[(i * 7 + 3) % feedPrograms.length];
    const sizeIdx = (i * 5 + 1) % prog.sizes.length;
    const size = prog.sizes[sizeIdx];
    const isPayout = ev.type === "payout_received" || ev.type === "payout_requested";
    await prisma.liveFeedSeed.create({
      data: {
        firstName: first,
        lastInitial,
        country: c.country,
        countryCode: c.code,
        programId: program_ids[prog.slug],
        accountSizeId: isPayout ? null : size_ids[prog.slug][sizeIdx] ?? null,
        eventType: ev.type,
        payoutAmountUsd: isPayout ? PAYOUT_SIZES_CENTS[(i * 11) % PAYOUT_SIZES_CENTS.length] : null,
        weight: ev.weight,
        sortOrder: i,
      },
    });
  }

  console.log("â€¢ users (admin, demo trader, demo affiliate)");
  const adminEmail = process.env.ADMIN_EMAIL || "admin@kestrelfunding.com";
  const adminPassword = process.env.ADMIN_PASSWORD || "KestrelAdmin!2026";
  const adminTotp = process.env.ADMIN_TOTP_SECRET || "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP";
  await prisma.user.create({
    data: {
      email: adminEmail,
      name: "Risk Desk Admin",
      role: "admin",
      emailVerified: true,
      passwordHash: hash_password(adminPassword),
      totpSecret: adminTotp,
    },
  });

  const demoUser = await prisma.user.create({
    data: { email: "demo@kestrelfunding.com", name: "Alex Morgan", role: "trader", emailVerified: true },
  });

  // Demo funded account: Instant Funding PRO $80k, 8% in profit, 20 days in
  const proSize = await prisma.accountSize.findFirstOrThrow({
    where: { programId: program_ids["instant-funding-pro"], size: 80000 },
  });
  const demoOrder = await prisma.order.create({
    data: {
      code: "ORD-DEMO01",
      userId: demoUser.id,
      email: demoUser.email,
      programId: program_ids["instant-funding-pro"],
      accountSizeId: proSize.id,
      platform: "MT5",
      accountType: "commission_free",
      quantity: 1,
      addonIds: "[]",
      subtotal: 369900,
      quantityDiscount: 129465,
      promoDiscount: 0,
      addonTotal: 0,
      plusPoints: 24044,
      total: 240435,
      status: "paid",
      walletAddress: SETTINGS.usdt_trc20_wallet,
      amountDueUsdt: 240435,
      txHash: "8f3c1d9b2a6e4f7081c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d1e2f3a4",
      paidAt: new Date(Date.now() - 22 * 86_400_000),
      expiresAt: new Date(Date.now() - 22 * 86_400_000 + 30 * 60_000),
    },
  });
  const now = Date.now();
  const demoAccount = await prisma.tradingAccount.create({
    data: {
      userId: demoUser.id,
      orderId: demoOrder.id,
      programId: program_ids["instant-funding-pro"],
      accountSizeLabel: "$80k",
      accountSize: 8_000_000,
      currency: "USD",
      platform: "MT5",
      accountType: "commission_free",
      login: "KF804217",
      passwordEncrypted: encrypt_secret("Kst!8xQ2mZ"),
      server: "Kestrel-Sim-MT5-01",
      phase: "funded",
      status: "active",
      startingBalance: 8_000_000,
      currentBalance: 8_640_000,
      equity: 8_655_000,
      highestBalance: 8_690_000,
      tradingDays: 11,
      closedPnl: 640_000,
      bestDayProfit: 168_000,
      rulesSnapshot: JSON.stringify(CATALOG[0].rules),
      firstTradeAt: new Date(now - 21 * 86_400_000),
      createdAt: new Date(now - 22 * 86_400_000),
    },
  });
  await prisma.accountEvent.create({
    data: { accountId: demoAccount.id, type: "created", message: "Account provisioned and activated â€” Instant Funding PRO $80,000 on MT5.", createdAt: new Date(now - 22 * 86_400_000) },
  });
  // Equity curve events
  const curve = [8_000_000, 8_012_000, 8_045_000, 8_021_000, 8_118_000, 8_190_000, 8_164_000, 8_271_000, 8_342_000, 8_405_000, 8_388_000, 8_470_000, 8_521_000, 8_590_000, 8_572_000, 8_640_000, 8_655_000];
  for (let i = 0; i < curve.length; i++) {
    await prisma.accountEvent.create({
      data: {
        accountId: demoAccount.id,
        type: "equity",
        message: `Equity snapshot $${(curve[i] / 100).toLocaleString("en-US")}`,
        metadata: JSON.stringify({ day: i + 1, equity: curve[i], balance: curve[i] >= 8_600_000 ? 8_640_000 : curve[i], pnl: curve[i] - 8_000_000 }),
        createdAt: new Date(now - (22 - i * 1.2) * 86_400_000),
      },
    });
  }
  await prisma.accountEvent.create({
    data: { accountId: demoAccount.id, type: "note", message: "11 trading days logged. Daily loss rule: not applicable on this program. Payout eligibility: on-demand, first payout unlocked.", createdAt: new Date(now - 1 * 86_400_000) },
  });
  await prisma.plusPointLedger.create({
    data: { userId: demoUser.id, orderId: demoOrder.id, points: 24044, reason: "10% PlusPoints on order ORD-DEMO01" },
  });

  const partnerUser = await prisma.user.create({
    data: { email: "partner@kestrelfunding.com", name: "Jordan Reyes", role: "trader", emailVerified: true },
  });
  await prisma.affiliate.create({
    data: { userId: partnerUser.id, code: "JORDAN10", tier: 2, commissionRate: 2500, lifetimeRate: 1500, approved: true, clicks: 128 },
  });

  console.log("âœ“ seed complete");
  console.log(`  admin: ${adminEmail} / ${adminPassword}`);
  console.log(`  demo trader: demo@kestrelfunding.com (magic link)`);
  console.log(`  demo affiliate: partner@kestrelfunding.com (magic link)`);
}


// Auto-run only when executed directly (`tsx prisma/seed.ts`); importing `main` from the setup route does not seed on import.
const invoked_directly = process.argv[1] ? /(^|[\\/])seed\.[cm]?[jt]s$/.test(process.argv[1]) : false;
if (invoked_directly) {
  main()
    .catch((e) => {
      console.error(e);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
