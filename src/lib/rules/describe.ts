import type { ProgramRules } from "./types";

function usd(cents: number): string {
  return `$${(cents / 100).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
}

const MODE_LABEL: Record<string, string> = {
  static: "Static",
  trailing: "Trailing equity",
  eod_trailing: "EOD trailing",
  smart: "Smart Drawdown",
};

export interface RuleRow {
  label: string;
  value: string;
}

/** Human-readable rule rows derived from the typed rules — single source of truth. */
export function describeRules(r: ProgramRules): RuleRow[] {
  const rows: RuleRow[] = [];
  rows.push({ label: "Program type", value: r.programType });

  if (r.family === "two_phase") {
    rows.push({
      label: "Profit target",
      value: `${r.profitTargetPct ?? "—"}% phase 1 → ${r.profitTargetPhase2Pct ?? "—"}% phase 2`,
    });
  } else if (r.profitTargetPct != null && r.profitTargetPct > 0) {
    rows.push({ label: "Profit target", value: `${r.profitTargetPct}%` });
  } else {
    rows.push({
      label: "Profit target",
      value: r.minNetProfitPct
        ? `None (minimum ${r.minNetProfitPct}% net profit to request payout)`
        : "None",
    });
  }

  rows.push({
    label: "Daily drawdown",
    value: r.dailyDrawdownPct == null ? "None" : `${r.dailyDrawdownPct}% balance based`,
  });

  let dd = r.maxDrawdownPct == null ? "None" : `${r.maxDrawdownPct}% ${MODE_LABEL[r.drawdownMode]}`;
  if (r.drawdownMode === "smart" && r.maxDrawdownPct != null) {
    dd = `Smart Drawdown ${r.maxDrawdownPct}% → ${r.smartDrawdownReducedPct ?? 5}% after ${r.smartDrawdownAfterProfitPct ?? 5}% profit`;
  }
  rows.push({ label: "Maximum drawdown", value: dd });

  if (r.maxFloatingLossPct != null) {
    rows.push({ label: "Account drawdown (floating loss)", value: `${r.maxFloatingLossPct}%` });
  }

  let split = `${r.profitSplitPct}%`;
  if (r.profitSplitTiers && r.profitSplitTiers.length > 0) {
    split = r.profitSplitTiers.map((t) => `${t.splitPct}% from day ${t.fromDay}`).join(" → ");
  } else if (r.profitSplitMaxPct && r.profitSplitMaxPct > r.profitSplitPct) {
    split = `${r.profitSplitPct}% (${r.profitSplitMaxPct}% with add-on)`;
  }
  rows.push({ label: "Profit split", value: split });

  rows.push({ label: "Payout schedule", value: r.payoutSummary });
  rows.push({
    label: "Minimum payout",
    value:
      r.minPayoutProfitPct != null
        ? `${r.minPayoutProfitPct}% of starting balance${r.minPayoutUsdCents != null ? ` or ${usd(r.minPayoutUsdCents)}, whichever is larger` : ""}`
        : r.minPayoutUsdCents != null
          ? usd(r.minPayoutUsdCents)
          : "No minimum profit requirement",
  });
  rows.push({
    label: "Minimum trading days",
    value: r.minTradingDays == null || r.minTradingDays === 0 ? "None" : String(r.minTradingDays),
  });
  rows.push({
    label: "Consistency / best-day rule",
    value: r.bestDayLimitPct != null ? `Best day ≤ ${r.bestDayLimitPct}% of total profit` : "None",
  });
  if (r.riskPerTradeIdeaPct != null) {
    rows.push({ label: "Risk per trade idea", value: `Up to ${r.riskPerTradeIdeaPct}% of starting balance` });
  }
  rows.push({
    label: "Weekend holding",
    value:
      r.weekendHolding === "allowed"
        ? "Allowed"
        : r.weekendHolding === "addon"
          ? "Swing add-on required"
          : "Not allowed",
  });
  rows.push({
    label: "News trading",
    value:
      r.newsTrading === "allowed"
        ? "Allowed"
        : r.newsTrading === "addon"
          ? "Swing add-on required"
          : "Restricted 4 minutes either side",
  });
  if (r.accountCapUsd != null) {
    rows.push({ label: "Account cap", value: `Up to $${(r.accountCapUsd / 1_000_000).toFixed(0)}M combined` });
  }
  if (r.activationWindowDays != null) {
    rows.push({
      label: "Activation window",
      value: `${r.activationWindowDays} days after passing`,
    });
  }
  if (r.accountClosesHours != null) {
    rows.push({ label: "Account duration", value: `Closes ${r.accountClosesHours} hours after first trade` });
  }
  if (r.scalingSummary) {
    rows.push({ label: "Scaling", value: r.scalingSummary });
  }
  return rows;
}

export const ASSET_CLASS_LABEL: Record<string, string> = {
  fx: "FX",
  commoditiesMetals: "Commodities / Metals",
  indices: "Indices",
  crypto: "Crypto",
};
