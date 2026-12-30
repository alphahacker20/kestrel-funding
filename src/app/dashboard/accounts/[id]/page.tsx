import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { require_user } from "@/lib/auth";
import { get_settings } from "@/lib/settings";
import { evaluate_trading_account } from "@/lib/trading";
import { describeRules } from "@/lib/rules/describe";
import { format_money, format_datetime } from "@/lib/format";
import { CredentialsReveal } from "@/components/CredentialsReveal";
import { EquityChart, type EquityPoint } from "@/components/EquityChart";
import { PayoutForm } from "@/components/PayoutForm";
import { IconArrowRight, IconCheck, IconShield, IconTrend } from "@/components/Icons";

export const metadata: Metadata = {
  title: "Account detail",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

function parse_meta(raw: string | null): Record<string, unknown> {
  if (!raw) return {};
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export default async function AccountDetailPage({ params }: Props) {
  const { id } = await params;
  const user = await require_user();
  const account = await prisma.tradingAccount.findUnique({
    where: { id },
    include: {
      program: true,
      events: { orderBy: { createdAt: "desc" } },
      payouts: { orderBy: { requestedAt: "desc" } },
    },
  });
  if (!account || account.userId !== user.id) notFound();

  const settings = await get_settings();
  const ev = evaluate_trading_account(account);
  if (!ev) notFound();
  const { rules, evaluation: e } = ev;
  const currency = account.currency;
  const pnl = account.currentBalance - account.startingBalance;
  const pnl_pct = account.startingBalance > 0 ? (pnl / account.startingBalance) * 100 : 0;
  const is_funded = account.phase === "funded";

  const rows = describeRules(rules);

  // Chart: equity events ascending + current point
  const eq_events = account.events.filter((x) => x.type === "equity").sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  const points: EquityPoint[] = eq_events.map((evt, i) => {
    const meta = parse_meta(evt.metadata);
    const equity = typeof meta.equity === "number" ? meta.equity : account.startingBalance;
    const balance = typeof meta.balance === "number" ? meta.balance : equity;
    return {
      label: typeof meta.day === "number" ? `Day ${meta.day}` : `T${i + 1}`,
      equity: equity / 100,
      balance: balance / 100,
      start: account.startingBalance / 100,
    };
  });
  if (points.length > 0) {
    points.push({ label: "Now", equity: account.equity / 100, balance: account.currentBalance / 100, start: account.startingBalance / 100 });
  }

  const profit = Math.max(0, account.currentBalance - account.startingBalance);
  const split_pct = rules.profitSplitTiers?.[0]?.splitPct ?? rules.profitSplitPct;
  const max_payout = Math.floor((profit * split_pct) / 100);
  const min_payout = e.minPayoutCents ?? (evaluation_min_fallback(rules.minPayoutProfitPct, account.startingBalance) ?? 0);
  const eligible = is_funded ? e.payoutEligible && max_payout > 0 && !e.breach : e.passed && !e.breach;
  const reason = is_funded ? e.payoutReason : e.passed ? "Target reached — claim your pass to advance." : e.payoutReason;

  const pnl_color = pnl >= 0 ? "var(--accent-lime)" : "var(--danger)";
  const dd_limit = rules.maxDrawdownPct != null ? e.maxLossLimitCents : 0;
  const dd_used = Math.min(dd_limit, e.maxLossUsedCents);
  const dd_pct = dd_limit > 0 ? Math.min(100, (dd_used / dd_limit) * 100) : 0;
  const daily_pct = e.dailyLossLimitCents && e.dailyLossLimitCents > 0 ? Math.min(100, (e.dailyLossUsedCents / e.dailyLossLimitCents) * 100) : 0;

  return (
    <>
      <div className="breadcrumb" style={{ marginBottom: 14 }}>
        <a href="/dashboard">Dashboard</a> <span>/</span> <span>{account.program.name}</span>
      </div>

      <div className="panel" style={{ marginBottom: 18 }}>
        <div className="flex wrap justify-between items-start gap-16">
          <div>
            <div className="flex wrap gap-8 items-center" style={{ marginBottom: 8 }}>
              <span className={`badge ${account.status === "active" ? "badge-success" : account.status === "breached" ? "badge-danger" : account.status === "passed" ? "badge-blue" : "badge-warning"}`}>{account.status}</span>
              <span className="badge">{account.phase}</span>
              <span className="badge badge-lime">{account.accountSizeLabel}</span>
              <span className="badge badge-blue">{account.platform}</span>
            </div>
            <h2 className="h2" style={{ fontSize: 30 }}>
              {account.program.name}
            </h2>
            <p className="small muted mt-8">
              Opened {format_datetime(account.createdAt)} · {account.accountType === "raw" ? "RAW Spreads" : "Commission Free"} ·
              login <span className="mono" style={{ color: "var(--text-secondary)" }}>{account.login}</span>
            </p>
          </div>
          <div style={{ textAlign: "right" }}>
            <div className="label">Equity</div>
            <div className="mono" style={{ fontSize: 30, fontWeight: 700, letterSpacing: "-0.03em" }}>
              {format_money(account.equity, currency)}
            </div>
            <div className="mono small" style={{ color: pnl_color }}>
              {pnl >= 0 ? "+" : ""}
              {format_money(pnl, currency)} ({pnl_pct >= 0 ? "+" : ""}
              {pnl_pct.toFixed(2)}%)
            </div>
          </div>
        </div>
        {account.breachReason && (
          <div className="status-banner danger mt-16">
            <IconShield size={18} />
            <div>
              <strong>Account breached.</strong> {account.breachReason}
            </div>
          </div>
        )}
      </div>

      <div className="stat-grid">
        <div className="stat-card">
          <div className="k">Balance</div>
          <div className="v">{format_money(account.currentBalance, currency)}</div>
          <div className="s">Starting {format_money(account.startingBalance, currency)}</div>
        </div>
        <div className="stat-card">
          <div className="k">Equity</div>
          <div className="v">{format_money(account.equity, currency)}</div>
          <div className="s">Floating {format_money(account.equity - account.currentBalance, currency)}</div>
        </div>
        <div className="stat-card">
          <div className="k">Highest balance</div>
          <div className="v">{format_money(account.highestBalance, currency)}</div>
          <div className="s">Used for trailing drawdown</div>
        </div>
        <div className="stat-card">
          <div className="k">Trading days</div>
          <div className="v">{account.tradingDays}</div>
          <div className="s">
            {rules.minTradingDays ? `Minimum ${rules.minTradingDays}` : "No minimum days"}
          </div>
        </div>
      </div>

      <div className="detail-grid" style={{ gridTemplateColumns: "minmax(0, 1fr) 380px", marginTop: 18 }}>
        <div style={{ display: "grid", gap: 18 }}>
          {/* Rule meters */}
          <div className="panel">
            <div className="panel-title">
              <IconTrend size={18} style={{ color: "var(--accent-lime)" }} /> Rule dashboard
            </div>
            <div style={{ display: "grid", gap: 14 }}>
              {!is_funded && e.profitTargetCents != null && (
                <div className="meter">
                  <div className="meter-head">
                    <span>Profit target ({rules.family === "two_phase" && account.phase === "phase2" ? rules.profitTargetPhase2Pct : rules.profitTargetPct}%)</span>
                    <strong>
                      {format_money(Math.max(0, e.profitTargetRemainingCents ?? 0), currency)} remaining
                    </strong>
                  </div>
                  <div className="meter-track">
                    <div className="meter-fill" style={{ width: `${Math.min(100, e.profitTargetProgressPct)}%` }} />
                  </div>
                </div>
              )}
              {rules.maxDrawdownPct != null && (
                <div className="meter">
                  <div className="meter-head">
                    <span>
                      Max drawdown — {e.drawdownMode.replace("_", " ")} {e.effectiveMaxDrawdownPct}%
                      {e.drawdownMode === "smart" && account.highestBalance >= account.startingBalance * 1.05 ? " (reduced)" : ""}
                    </span>
                    <strong>
                      {format_money(e.maxLossRemainingCents, currency)} of {format_money(dd_limit, currency)} left
                    </strong>
                  </div>
                  <div className="meter-track">
                    <div className={`meter-fill ${dd_pct > 70 ? "danger" : dd_pct > 40 ? "warning" : "blue"}`} style={{ width: `${dd_pct}%` }} />
                  </div>
                </div>
              )}
              {e.dailyLossLimitCents != null && (
                <div className="meter">
                  <div className="meter-head">
                    <span>Daily loss limit — {rules.dailyDrawdownPct}% (balance based)</span>
                    <strong>
                      {format_money(e.dailyLossRemainingCents ?? 0, currency)} of {format_money(e.dailyLossLimitCents, currency)} left
                    </strong>
                  </div>
                  <div className="meter-track">
                    <div className={`meter-fill ${daily_pct > 70 ? "danger" : daily_pct > 40 ? "warning" : "blue"}`} style={{ width: `${daily_pct}%` }} />
                  </div>
                </div>
              )}
              <div className="meter">
                <div className="meter-head">
                  <span>{is_funded ? "Payout" : "Evaluation status"}</span>
                  <strong className="lime">{is_funded ? (e.payoutEligible ? "Eligible" : "Not yet") : e.passed ? "Passed — claim" : "In progress"}</strong>
                </div>
                <div className="meter-track">
                  <div className="meter-fill" style={{ width: is_funded ? (e.payoutEligible ? 100 : 35) : e.passed ? 100 : Math.min(100, e.profitTargetProgressPct) }} />
                </div>
                <p className="tiny muted">{e.payoutReason}</p>
              </div>
              {e.bestDayConsistencyPct != null && rules.bestDayLimitPct != null && (
                <div className="meter">
                  <div className="meter-head">
                    <span>Best day share of total profit (limit {rules.bestDayLimitPct}%)</span>
                    <strong>{e.bestDayConsistencyPct.toFixed(1)}%</strong>
                  </div>
                  <div className="meter-track">
                    <div className={`meter-fill ${e.bestDayConsistencyPct > rules.bestDayLimitPct ? "danger" : "blue"}`} style={{ width: `${Math.min(100, e.bestDayConsistencyPct)}%` }} />
                  </div>
                </div>
              )}
              {e.nextPayoutDate && (
                <p className="small muted">
                  Next payout window: <strong style={{ color: "var(--text-secondary)" }}>{e.nextPayoutDate}</strong>
                </p>
              )}
            </div>
          </div>

          {/* Equity chart */}
          <div className="panel">
            <div className="panel-title">Equity curve</div>
            {points.length > 1 ? (
              <EquityChart points={points} currency={currency} />
            ) : (
              <div className="empty-state" style={{ padding: "30px 16px" }}>
                Equity snapshots appear here once your account starts trading.
              </div>
            )}
          </div>

          {/* Rules */}
          <div className="panel">
            <div className="panel-title">Program rules snapshot</div>
            <div className="table-wrap" style={{ border: 0 }}>
              <table className="table rules-table">
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.label}>
                      <td>{r.label}</td>
                      <td>{r.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Events */}
          <div className="panel">
            <div className="panel-title">Account events</div>
            <div className="event-list">
              {account.events.filter((x) => x.type !== "equity").map((x) => (
                <div key={x.id} className={`event-item type-${x.type}`}>
                  <span className="event-dot" />
                  <div>
                    <div className="event-text">{x.message}</div>
                    <div className="event-time">{format_datetime(x.createdAt)}</div>
                  </div>
                </div>
              ))}
              {account.events.filter((x) => x.type !== "equity").length === 0 && <p className="small muted">No events yet.</p>}
            </div>
          </div>
        </div>

        {/* Right column */}
        <div style={{ display: "grid", gap: 16, alignContent: "start" }}>
          <div className="panel">
            <div className="panel-title">Trading credentials</div>
            <CredentialsReveal accountId={account.id} login={account.login} server={account.server} platform={account.platform} />
            <p className="tiny muted mt-12">
              Simulated account. Do not use these credentials on any live broker. Password is stored encrypted (AES-256-GCM).
            </p>
          </div>

          <div className="panel">
            <div className="panel-title">{is_funded ? "Request a payout" : "Evaluation"}</div>
            <PayoutForm
              accountId={account.id}
              eligible={eligible}
              reason={reason}
              minCents={is_funded ? min_payout : 0}
              maxCents={Math.max(0, max_payout)}
              defaultWallet={settings.refund_wallet_address}
              eligibleLabel={is_funded ? "Payout unlocked." : "Evaluation passed."}
              actionLabel={is_funded ? "Payout" : "Pass"}
            />
            {is_funded && (
              <p className="tiny muted mt-12">
                Split on payouts: {split_pct}% to you. Payouts are reviewed and sent in USDT TRC20. Profits are calculated from
                closed balance ({format_money(profit, currency)} available).
              </p>
            )}
          </div>

          <div className="panel">
            <div className="panel-title">Payout history</div>
            {account.payouts.length === 0 ? (
              <p className="small muted">No payouts requested on this account yet.</p>
            ) : (
              <div style={{ display: "grid", gap: 8 }}>
                {account.payouts.map((p) => (
                  <div key={p.id} className="flex justify-between items-center gap-8" style={{ fontSize: 13 }}>
                    <div>
                      <div className="mono">{format_money(p.amount, "USD")}</div>
                      <div className="tiny muted">{format_datetime(p.requestedAt)}</div>
                    </div>
                    <span className={`badge ${p.status === "paid" ? "badge-success" : p.status === "rejected" ? "badge-danger" : "badge-warning"}`}>{p.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <a href="/dashboard" className="btn btn-ghost btn-block">
            ← Back to dashboard
          </a>
          <a href="/contact" className="btn btn-ghost btn-block">
            <IconCheck size={14} /> Contact support <IconArrowRight size={14} />
          </a>
        </div>
      </div>
    </>
  );
}

function evaluation_min_fallback(pct: number | null | undefined, starting_balance: number): number | null {
  if (pct == null) return null;
  return Math.round((starting_balance * pct) / 100);
}
