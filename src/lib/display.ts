import type { ProgramRules } from "./rules/types";
import { format_money } from "./format";

export function target_label(r: ProgramRules): string {
  if (r.family === "two_phase") return `${r.profitTargetPct}% → ${r.profitTargetPhase2Pct}%`;
  if (r.profitTargetPct != null && r.profitTargetPct > 0) return `${r.profitTargetPct}%`;
  if (r.minNetProfitPct) return `None (${r.minNetProfitPct}% payout min)`;
  return "None";
}

export function dd_label(r: ProgramRules): string {
  if (r.maxDrawdownPct == null) return "None";
  if (r.drawdownMode === "smart") {
    return `Smart ${r.maxDrawdownPct}% → ${r.smartDrawdownReducedPct ?? 5}%`;
  }
  const mode =
    r.drawdownMode === "static" ? "Static" : r.drawdownMode === "eod_trailing" ? "EOD trailing" : "Trailing";
  return `${r.maxDrawdownPct}% ${mode}`;
}

export function daily_label(r: ProgramRules): string {
  return r.dailyDrawdownPct == null ? "No daily drawdown" : `${r.dailyDrawdownPct}% daily drawdown`;
}

export function split_label(r: ProgramRules): string {
  if (r.profitSplitTiers && r.profitSplitTiers.length > 0) {
    return `Up to ${Math.max(...r.profitSplitTiers.map((t) => t.splitPct))}%`;
  }
  const max = r.profitSplitMaxPct && r.profitSplitMaxPct > r.profitSplitPct ? r.profitSplitMaxPct : r.profitSplitPct;
  return `${r.profitSplitPct}%${max > r.profitSplitPct ? `–${max}%` : ""}`;
}

export function type_badge(r: ProgramRules): string {
  if (r.family === "instant") return "Instant Funding";
  if (r.family === "two_phase") return "Two-Phase";
  if (r.family === "pnpl") return "Pay Later";
  if (r.profitTargetPct != null) return "One-Phase";
  return "Evaluation";
}

/** Cheapest USD price shown on program cards (falls back to the first size in its currency). */
export function from_price(sizes: { price: number; currency: string; isActive?: boolean }[]): string {
  const active = sizes.filter((s) => s.isActive !== false);
  if (active.length === 0) return "—";
  const cheapest = [...active].sort((a, b) => a.price - b.price)[0];
  return format_money(cheapest.price, cheapest.currency);
}
