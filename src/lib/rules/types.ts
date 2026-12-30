export type DrawdownMode = "static" | "trailing" | "eod_trailing" | "smart";
export type PayoutMode = "on_demand" | "fixed_cycle";
export type ProgramFamily = "instant" | "one_phase" | "two_phase" | "pnpl";

export interface MaxLotTable {
  fx: number | null;
  commoditiesMetals: number | null;
  indices: number | null;
  crypto: number | null;
}

export interface LeverageTable {
  fx: string;
  metals: string;
  commodities: string;
  indices: string;
  crypto: string;
  swing?: string;
}

export interface ScalingRule {
  everyPctProfit: number;
  maxBalanceUsd: number;
  cadenceDays?: number | null;
  note?: string;
}

export interface ProfitSplitTier {
  fromDay: number;
  splitPct: number;
}

export interface ProgramRules {
  family: ProgramFamily;
  /** Nominal program type label, e.g. "Instant Funding PRO" */
  programType: string;
  profitTargetPct: number | null;
  profitTargetPhase2Pct?: number | null;
  dailyDrawdownPct: number | null;
  maxDrawdownPct: number | null;
  drawdownMode: DrawdownMode;
  smartDrawdownAfterProfitPct?: number | null;
  smartDrawdownReducedPct?: number | null;
  profitSplitPct: number;
  profitSplitMaxPct?: number | null;
  profitSplitTiers?: ProfitSplitTier[];
  payoutMode: PayoutMode;
  payoutCycleDays?: number | null;
  firstPayoutDays?: number | null;
  minPayoutProfitPct?: number | null;
  minPayoutUsdCents?: number | null;
  minTradingDays?: number | null;
  bestDayLimitPct?: number | null;
  consistencyPct?: number | null;
  riskPerTradeIdeaPct?: number | null;
  /** null = no lot caps */
  maxLot: MaxLotTable | null;
  leverage: LeverageTable;
  weekendHolding: "allowed" | "addon" | "not_allowed";
  newsTrading: "allowed" | "addon" | "restricted";
  activationWindowDays?: number | null;
  accountCapUsd?: number | null;
  minNetProfitPct?: number | null;
  maxFloatingLossPct?: number | null;
  platforms: string[];
  scaling?: ScalingRule | null;
  activationFees?: Record<string, number> | null;
  prohibited: string[];
  bestFor: string[];
  features: string[];
  payoutSummary: string;
  scalingSummary?: string;
  leverageNotes?: string;
  accountClosesHours?: number | null;
}

export type AssetClass = "fx" | "commoditiesMetals" | "indices" | "crypto";

export interface AccountSnapshot {
  startingBalance: number; // cents
  currentBalance: number;
  equity: number;
  highestBalance: number;
  tradingDays: number;
  closedPnl: number;
  dailyStartBalance?: number;
  consistency?: { totalProfit: number; bestDayProfit: number } | null;
  phase?: "funded" | "challenge" | "phase1" | "phase2" | string;
  daysSinceFirstTrade?: number | null;
  daysSinceLastPayout?: number | null;
  daysSinceScaling?: number | null;
  now?: string;
}

export interface RulesEvaluation {
  drawdownMode: DrawdownMode;
  effectiveMaxDrawdownPct: number;
  profitTargetCents: number | null;
  profitTargetRemainingCents: number | null;
  profitTargetProgressPct: number;
  dailyLossLimitCents: number | null;
  dailyLossUsedCents: number;
  dailyLossRemainingCents: number | null;
  maxLossLimitCents: number;
  maxLossUsedCents: number;
  maxLossRemainingCents: number;
  breach: boolean;
  breachReasons: string[];
  passed: boolean;
  payoutEligible: boolean;
  payoutReason: string;
  nextPayoutDate: string | null;
  minPayoutCents: number | null;
  bestDayConsistencyPct: number | null;
  scalingEligible: boolean;
  scalingReason: string;
}

export interface TradeIdeaCheck {
  ok: boolean;
  violations: string[];
}
