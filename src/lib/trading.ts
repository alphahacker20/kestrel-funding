import type { AccountEvent, Payout, Program, TradingAccount } from "@prisma/client";
import { parse_rules } from "./catalog";
import { evaluateAccount } from "./rules/engine";
import type { AccountSnapshot, ProgramRules, RulesEvaluation } from "./rules/types";

export type AccountWithProgram = TradingAccount & {
  program: Program;
  payouts?: Payout[];
  events?: AccountEvent[];
};

export function rules_for_account(account: Pick<TradingAccount, "rulesSnapshot" | "programId">): ProgramRules | null {
  return parse_rules(account.rulesSnapshot);
}

const DAY_MS = 86_400_000;

export function build_snapshot(account: TradingAccount): AccountSnapshot {
  const now = Date.now();
  const daysSinceFirstTrade = account.firstTradeAt
    ? Math.max(0, Math.floor((now - account.firstTradeAt.getTime()) / DAY_MS))
    : null;
  const daysSinceLastPayout = account.lastPayoutAt
    ? Math.max(0, Math.floor((now - account.lastPayoutAt.getTime()) / DAY_MS))
    : null;
  return {
    startingBalance: account.startingBalance,
    currentBalance: account.currentBalance,
    equity: account.equity,
    highestBalance: account.highestBalance,
    tradingDays: account.tradingDays,
    closedPnl: account.closedPnl,
    dailyStartBalance: account.currentBalance,
    consistency: { totalProfit: Math.max(0, account.closedPnl), bestDayProfit: account.bestDayProfit },
    phase: account.phase,
    daysSinceFirstTrade,
    daysSinceLastPayout,
    now: new Date(now).toISOString(),
  };
}

export interface AccountEvaluation {
  rules: ProgramRules;
  evaluation: RulesEvaluation;
  snapshot: AccountSnapshot;
}

export function evaluate_trading_account(account: TradingAccount): AccountEvaluation | null {
  const rules = rules_for_account(account);
  if (!rules) return null;
  const snapshot = build_snapshot(account);
  return { rules, evaluation: evaluateAccount(rules, snapshot), snapshot };
}

/** Sum only USD accounts so mixed ZAR/USD balances never get added together. */
export function total_usd_equity(accounts: TradingAccount[]): number {
  return accounts.filter((a) => a.currency === "USD" && (a.status === "active" || a.status === "passed")).reduce((s, a) => s + a.equity, 0);
}
