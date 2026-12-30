import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { require_user } from "@/lib/auth";
import { format_money, format_usd, format_usd_compact, format_datetime, format_date } from "@/lib/format";
import { evaluate_trading_account, total_usd_equity } from "@/lib/trading";
import { TrackView } from "@/components/TrackView";
import { IconArrowRight, IconGift, IconShield, IconTrend, IconWallet } from "@/components/Icons";

export const metadata: Metadata = {
  title: "Trader Dashboard",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

const STATUS_BADGE: Record<string, string> = {
  active: "badge-success",
  provisioning: "badge-warning",
  passed: "badge-blue",
  breached: "badge-danger",
  closed: "badge",
};

const ORDER_BADGE: Record<string, string> = {
  paid: "badge-success",
  awaiting_payment: "badge-warning",
  payment_submitted: "badge-blue",
  rejected: "badge-danger",
  expired: "badge",
};

function pct(n: number): string {
  return `${n.toFixed(1)}%`;
}

export default async function DashboardPage() {
  const user = await require_user();
  const [accounts, orders, plus_points, payouts, affiliate] = await Promise.all([
    prisma.tradingAccount.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      include: {
        program: true,
        events: { orderBy: { createdAt: "desc" }, take: 5 },
        payouts: { orderBy: { requestedAt: "desc" }, take: 5 },
      },
    }),
    prisma.order.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      include: { program: true, accountSize: true },
      take: 8,
    }),
    prisma.plusPointLedger.aggregate({ where: { userId: user.id }, _sum: { points: true } }),
    prisma.payout.findMany({ where: { userId: user.id }, orderBy: { requestedAt: "desc" }, take: 6, include: { account: true } }),
    prisma.affiliate.findUnique({ where: { userId: user.id } }),
  ]);

  const active_accounts = accounts.filter((a) => a.status === "active" || a.status === "passed");
  const usd_equity = total_usd_equity(accounts);
  const zar_equity = accounts
    .filter((a) => a.currency === "ZAR" && a.status === "active")
    .reduce((s, a) => s + a.equity, 0);
  const paid_payouts = payouts.filter((p) => p.status === "paid").reduce((s, p) => s + p.amount, 0);
  const points_total = plus_points._sum.points ?? 0;

  const recent_events = accounts
    .flatMap((a) => a.events.map((e) => ({ ...e, program: a.program.name, size: a.accountSizeLabel, accountId: a.id })))
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, 7);

  return (
    <>
      <TrackView event="dashboard_view" />
      <div className="stat-grid">
        <div className="stat-card">
          <div className="k">Active accounts</div>
          <div className="v lime">{active_accounts.length}</div>
          <div className="s">{accounts.length} total provisioned</div>
        </div>
        <div className="stat-card">
          <div className="k">USD equity</div>
          <div className="v">{format_usd_compact(usd_equity)}</div>
          <div className="s">
            {zar_equity > 0 ? `+ ${format_money(zar_equity, "ZAR")} on ZAR accounts` : "Simulated funds"}
          </div>
        </div>
        <div className="stat-card">
          <div className="k">Paid out</div>
          <div className="v">{format_usd(paid_payouts)}</div>
          <div className="s">USDT TRC20 · lifetime</div>
        </div>
        <div className="stat-card">
          <div className="k">PlusPoints</div>
          <div className="v">{format_usd(points_total)}</div>
          <div className="s">10% back on every order</div>
        </div>
      </div>

      {/* Accounts */}
      <section className="admin-section">
        <div className="flex justify-between items-center gap-12 wrap" style={{ marginBottom: 12 }}>
          <h2 className="h3">Your accounts</h2>
          <a href="/pricing" className="btn btn-lime btn-sm">
            Buy another challenge <IconArrowRight size={14} />
          </a>
        </div>

        {accounts.length === 0 ? (
          <div className="empty-state">
            <h3>No accounts yet</h3>
            <p style={{ maxWidth: 460, margin: "0 auto 18px" }}>
              Your paid orders will appear here with live rule meters, credentials and payout controls. If you just created an
              order, finish payment from the checkout page.
            </p>
            <a href="/#buy_challenge" className="btn btn-lime">
              Build your first account <IconArrowRight size={15} />
            </a>
          </div>
        ) : (
          <div className="account-grid">
            {accounts.map((a) => {
              const ev = evaluate_trading_account(a);
              const pnl = a.currentBalance - a.startingBalance;
              const pnl_pct = a.startingBalance > 0 ? (pnl / a.startingBalance) * 100 : 0;
              const e = ev?.evaluation;
              const rules = ev?.rules;
              const currency = a.currency;
              const dd_used_pct =
                e && rules && rules.maxDrawdownPct
                  ? Math.min(100, Math.max(0, ((e.effectiveMaxDrawdownPct > 0 ? a.startingBalance * (e.effectiveMaxDrawdownPct / 100) : 0) - e.maxLossRemainingCents) / Math.max(1, a.startingBalance * (e.effectiveMaxDrawdownPct / 100)) * 100))
                  : 0;
              const target_pct = e ? Math.min(100, e.profitTargetProgressPct) : 0;
              const daily_pct =
                e && e.dailyLossLimitCents && e.dailyLossLimitCents > 0
                  ? Math.min(100, (e.dailyLossUsedCents / e.dailyLossLimitCents) * 100)
                  : 0;
              return (
                <div className="account-card" key={a.id}>
                  <div className="account-head">
                    <div>
                      <div className="account-name">{a.program.name}</div>
                      <div className="account-sub">
                        {a.accountSizeLabel} · {a.platform} · {a.phase}
                      </div>
                    </div>
                    <span className={`badge ${STATUS_BADGE[a.status] ?? "badge"}`}>{a.status}</span>
                  </div>

                  <div className="account-balance">
                    <div>
                      <div className="tiny muted">Balance</div>
                      <div className="bal">{format_money(a.currentBalance, currency)}</div>
                    </div>
                    <div className={`pnl ${pnl >= 0 ? "lime" : "danger"}`} style={{ color: pnl >= 0 ? undefined : "var(--danger)" }}>
                      {pnl >= 0 ? "+" : ""}
                      {format_money(pnl, currency)} ({pnl_pct >= 0 ? "+" : ""}
                      {pct(pnl_pct)})
                    </div>
                  </div>

                  {e && rules && (
                    <div style={{ display: "grid", gap: 10 }}>
                      <div className="meter">
                        <div className="meter-head">
                          <span>
                            {a.phase === "funded" ? "Payout eligibility" : "Profit target"}
                          </span>
                          <strong>
                            {a.phase === "funded"
                              ? e.payoutEligible
                                ? "Eligible"
                                : "Not yet"
                              : e.profitTargetCents != null
                                ? `${format_money(e.profitTargetRemainingCents ?? 0, currency)} to go`
                                : "None"}
                          </strong>
                        </div>
                        <div className="meter-track">
                          <div className="meter-fill" style={{ width: `${a.phase === "funded" ? (e.payoutEligible ? 100 : 40) : target_pct}%` }} />
                        </div>
                      </div>
                      {rules.maxDrawdownPct != null && (
                        <div className="meter">
                          <div className="meter-head">
                            <span>Max drawdown ({e.effectiveMaxDrawdownPct}% {e.drawdownMode.replace("_", " ")})</span>
                            <strong>
                              {format_money(e.maxLossRemainingCents, currency)} left
                            </strong>
                          </div>
                          <div className="meter-track">
                            <div className={`meter-fill ${dd_used_pct > 70 ? "danger" : dd_used_pct > 40 ? "warning" : "blue"}`} style={{ width: `${dd_used_pct}%` }} />
                          </div>
                        </div>
                      )}
                      {e.dailyLossLimitCents != null && (
                        <div className="meter">
                          <div className="meter-head">
                            <span>Daily loss</span>
                            <strong>
                              {format_money(e.dailyLossRemainingCents ?? 0, currency)} left of {format_money(e.dailyLossLimitCents, currency)}
                            </strong>
                          </div>
                          <div className="meter-track">
                            <div className={`meter-fill ${daily_pct > 70 ? "danger" : daily_pct > 40 ? "warning" : "blue"}`} style={{ width: `${daily_pct}%` }} />
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="account-foot">
                    <span>
                      Login <span className="mono" style={{ color: "var(--text-secondary)" }}>{a.login}</span>
                    </span>
                    <a href={`/dashboard/accounts/${a.id}`} className="btn btn-ghost btn-sm">
                      Open account <IconArrowRight size={13} />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <div className="detail-grid" style={{ gridTemplateColumns: "minmax(0, 1.2fr) minmax(0, 0.8fr)" }}>
        {/* Orders */}
        <section className="admin-section">
          <h2 className="h3" style={{ marginBottom: 12 }}>
            Orders
          </h2>
          {orders.length === 0 ? (
            <div className="empty-state">No orders yet.</div>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Program</th>
                    <th>Status</th>
                    <th className="num">Total</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {orders.map((o) => (
                    <tr key={o.id}>
                      <td>
                        <span className="order-code">{o.code}</span>
                        <div className="tiny muted">{format_date(o.createdAt)}</div>
                      </td>
                      <td>
                        {o.program.name}
                        <div className="tiny muted">
                          {o.accountSize?.label} · {o.quantity}×
                        </div>
                      </td>
                      <td>
                        <span className={`badge ${ORDER_BADGE[o.status] ?? "badge"}`}>{o.status.replace("_", " ")}</span>
                      </td>
                      <td className="num">{format_usd(o.total)}</td>
                      <td>
                        {o.status === "awaiting_payment" || o.status === "payment_submitted" || o.status === "expired" ? (
                          <a href={`/checkout/${o.code}`} className="btn btn-ghost btn-sm">
                            {o.status === "awaiting_payment" ? "Pay" : "View"}
                          </a>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <h2 className="h3" style={{ margin: "26px 0 12px" }}>
            Payout history
          </h2>
          {payouts.length === 0 ? (
            <div className="empty-state" style={{ padding: "28px 20px" }}>
              No payout requests yet. Payouts are sent in USDT TRC20 after approval.
            </div>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Account</th>
                    <th>Status</th>
                    <th className="num">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {payouts.map((p) => (
                    <tr key={p.id}>
                      <td>{format_datetime(p.requestedAt)}</td>
                      <td>
                        {p.account.accountSizeLabel} <span className="tiny muted">· {p.account.platform}</span>
                      </td>
                      <td>
                        <span className={`badge ${p.status === "paid" ? "badge-success" : p.status === "rejected" ? "badge-danger" : "badge-warning"}`}>{p.status}</span>
                      </td>
                      <td className="num">{format_usd(p.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Right column */}
        <div>
          <section className="admin-section">
            <h2 className="h3" style={{ marginBottom: 12 }}>
              Recent activity
            </h2>
            <div className="panel">
              {recent_events.length === 0 ? (
                <p className="small muted">No account activity yet.</p>
              ) : (
                <div className="event-list">
                  {recent_events.map((e) => (
                    <div key={e.id} className={`event-item type-${e.type}`}>
                      <span className="event-dot" />
                      <div>
                        <div className="event-text">{e.message}</div>
                        <div className="event-time">
                          {e.program} {e.size} · {format_datetime(e.createdAt)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {affiliate ? (
            <section className="admin-section">
              <h2 className="h3" style={{ marginBottom: 12 }}>
                Affiliate program
              </h2>
              <div className="panel">
                <div className="summary-head">
                  <div>
                    <div className="summary-program">Code {affiliate.code}</div>
                    <div className="summary-sub">{affiliate.approved ? "Approved partner" : "Pending approval"}</div>
                  </div>
                  <span className={`badge ${affiliate.approved ? "badge-success" : "badge-warning"}`}>
                    {affiliate.approved ? "Active" : "Pending"}
                  </span>
                </div>
                <p className="small muted mt-8">
                  {}Refer up to 7-day cookies. First purchase {affiliate.commissionRate / 100}% · lifetime {affiliate.lifetimeRate / 100}%.
                </p>
                <a href="/affiliates/dashboard" className="btn btn-lime btn-block mt-16">
                  Affiliate dashboard <IconArrowRight size={15} />
                </a>
              </div>
            </section>
          ) : (
            <section className="admin-section">
              <div className="panel">
                <h3 className="h3 flex items-center gap-8">
                  <IconGift size={18} style={{ color: "var(--accent-lime)" }} /> Earn with your audience
                </h3>
                <p className="small muted mt-8">
                  Up to 20% first-purchase and 10% lifetime commission. 7-day referral cookie, USDT payouts on the 7th and 22nd.
                </p>
                <a href="/affiliates#apply" className="btn btn-ghost btn-block mt-16">
                  Apply to become an affiliate
                </a>
              </div>
            </section>
          )}

          <div className="panel">
            <h3 className="h3 flex items-center gap-8">
              <IconShield size={18} style={{ color: "var(--accent-lime)" }} /> Reminder
            </h3>
            <p className="small muted mt-8">
              Every account is simulated with fictitious funds. Trade within the rules shown on your account page — drawdown
              breaches are detected by the rules engine and reviewed by our risk desk.
            </p>
            <div className="flex gap-8 wrap mt-12">
              <a href="/trading-rules" className="btn btn-ghost btn-sm">
                <IconTrend size={14} /> Trading rules
              </a>
              <a href="/contact" className="btn btn-ghost btn-sm">
                <IconWallet size={14} /> Support
              </a>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
