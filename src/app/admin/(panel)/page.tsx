import { prisma } from "@/lib/db";
import { format_usd, format_datetime, time_ago } from "@/lib/format";
import { confirm_order_action, reject_order_action } from "./actions";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const start_of_day = new Date();
  start_of_day.setUTCHours(0, 0, 0, 0);

  const [
    awaiting_verify,
    paid_orders,
    paid_today,
    orders_today,
    users_count,
    active_accounts,
    pending_payouts,
    commission_pending,
    affiliate_payouts_requested,
    pending_refunds,
    verified_orders,
    logs,
    recent_orders,
  ] = await Promise.all([
    prisma.order.findMany({
      where: { status: "payment_submitted" },
      orderBy: { updatedAt: "asc" },
      include: { program: true, accountSize: true, user: { select: { email: true, name: true } } },
      take: 8,
    }),
    prisma.order.aggregate({ where: { status: "paid" }, _sum: { total: true }, _count: true }),
    prisma.order.aggregate({ where: { status: "paid", paidAt: { gte: start_of_day } }, _sum: { total: true }, _count: true }),
    prisma.order.count({ where: { createdAt: { gte: start_of_day } } }),
    prisma.user.count(),
    prisma.tradingAccount.count({ where: { status: "active" } }),
    prisma.payout.aggregate({ where: { status: { in: ["requested", "approved"] } }, _sum: { amount: true }, _count: true }),
    prisma.commission.aggregate({ where: { status: "pending" }, _sum: { amount: true } }),
    prisma.affiliatePayout.findMany({ where: { status: "requested" }, include: { affiliate: { include: { user: { select: { email: true } } } } }, orderBy: { requestedAt: "asc" }, take: 5 }),
    prisma.cryptoRefund.count({ where: { status: "pending" } }),
    prisma.order.count({ where: { status: { in: ["paid", "payment_submitted", "awaiting_payment", "rejected", "expired"] } } }),
    prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 12, include: { actor: { select: { email: true } } } }),
    prisma.order.findMany({ orderBy: { createdAt: "desc" }, take: 8, include: { program: true, accountSize: true } }),
  ]);
  void verified_orders;

  return (
    <>
      <div className="admin-topbar">
        <div>
          <h1>Control room</h1>
          <p className="small muted">Payments, accounts, payouts and content at a glance.</p>
        </div>
        <div className="flex gap-8 wrap">
          <a href="/admin/orders?status=payment_submitted" className="btn btn-lime btn-sm">
            Verify payments ({awaiting_verify.length})
          </a>
          <a href="/api/admin/orders/export" className="btn btn-ghost btn-sm">
            Export orders CSV
          </a>
        </div>
      </div>

      <div className="stat-grid">
        <div className="stat-card">
          <div className="k">Paid revenue (all time)</div>
          <div className="v lime">{format_usd(paid_orders._sum.total ?? 0)}</div>
          <div className="s">{paid_orders._count} paid orders · {format_usd(paid_today._sum.total ?? 0)} today</div>
        </div>
        <div className="stat-card">
          <div className="k">Orders today</div>
          <div className="v">{orders_today}</div>
          <div className="s">Awaiting payment: {await prisma.order.count({ where: { status: "awaiting_payment" } })}</div>
        </div>
        <div className="stat-card">
          <div className="k">Users / active accounts</div>
          <div className="v">
            {users_count} <span style={{ opacity: 0.45 }}>/</span> {active_accounts}
          </div>
          <div className="s">Total registered traders and live accounts</div>
        </div>
        <div className="stat-card">
          <div className="k">Payouts awaiting action</div>
          <div className="v">{format_usd(pending_payouts._sum.amount ?? 0)}</div>
          <div className="s">{pending_payouts._count} trader requests · {affiliate_payouts_requested.length} affiliate requests</div>
        </div>
      </div>

      <section className="admin-section">
        <h2 className="h3" style={{ marginBottom: 12 }}>
          Payments submitted — verify on-chain
        </h2>
        {awaiting_verify.length === 0 ? (
          <div className="empty-state" style={{ padding: "26px 18px" }}>
            No transactions are waiting for verification.
          </div>
        ) : (
          <div className="admin-card" style={{ padding: 0, overflowX: "auto" }}>
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Customer</th>
                  <th>Item</th>
                  <th className="num">Total</th>
                  <th>TX hash</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {awaiting_verify.map((o) => (
                  <tr key={o.id}>
                    <td>
                      <a href={`/admin/orders/${o.id}`} className="order-code lime">
                        {o.code}
                      </a>
                      <div className="tiny muted">{format_datetime(o.createdAt)}</div>
                    </td>
                    <td>{o.email}</td>
                    <td>
                      {o.program.name}
                      <div className="tiny muted">
                        {o.accountSize?.label} × {o.quantity} · {o.platform}
                      </div>
                    </td>
                    <td className="num">{format_usd(o.total)}</td>
                    <td>
                      <div className="mono tiny" style={{ maxWidth: 220, wordBreak: "break-all" }}>
                        {o.txHash}
                      </div>
                    </td>
                    <td>
                      <div className="row-actions">
                        <form action={confirm_order_action}>
                          <input type="hidden" name="orderId" value={o.id} />
                          <button type="submit" className="btn btn-lime btn-sm">
                            Confirm payment
                          </button>
                        </form>
                        <form action={reject_order_action} className="inline-form">
                          <input type="hidden" name="orderId" value={o.id} />
                          <input name="note" className="input input-sm" placeholder="Reason" style={{ width: 140 }} />
                          <button type="submit" className="btn btn-danger btn-sm">
                            Reject
                          </button>
                        </form>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="detail-grid" style={{ gridTemplateColumns: "minmax(0, 1.1fr) minmax(0, 0.9fr)" }}>
        <section className="admin-section">
          <h2 className="h3" style={{ marginBottom: 12 }}>
            Latest orders
          </h2>
          <div className="admin-card" style={{ padding: 0, overflowX: "auto" }}>
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Customer</th>
                  <th>Program</th>
                  <th>Status</th>
                  <th className="num">Total</th>
                </tr>
              </thead>
              <tbody>
                {recent_orders.map((o) => (
                  <tr key={o.id}>
                    <td>
                      <a href={`/admin/orders/${o.id}`} className="order-code">
                        {o.code}
                      </a>
                      <div className="tiny muted">{time_ago(o.createdAt)}</div>
                    </td>
                    <td className="small">{o.email}</td>
                    <td className="small">
                      {o.program.name}
                      <div className="tiny muted">{o.accountSize?.label}</div>
                    </td>
                    <td>
                      <span
                        className={`badge ${o.status === "paid" ? "badge-success" : o.status === "rejected" ? "badge-danger" : o.status === "payment_submitted" ? "badge-blue" : "badge-warning"}`}
                      >
                        {o.status.replace("_", " ")}
                      </span>
                    </td>
                    <td className="num">{format_usd(o.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex gap-8 wrap mt-12">
            <a href="/admin/payouts" className="btn btn-ghost btn-sm">
              Trader payouts ({pending_payouts._count})
            </a>
            <a href="/admin/crypto-refunds" className="btn btn-ghost btn-sm">
              Crypto refunds pending ({pending_refunds})
            </a>
            <a href="/admin/affiliates/payouts" className="btn btn-ghost btn-sm">
              Affiliate payouts ({affiliate_payouts_requested.length})
            </a>
          </div>
        </section>

        <section className="admin-section">
          <h2 className="h3" style={{ marginBottom: 12 }}>
            Audit log
          </h2>
          <div className="admin-card" style={{ maxHeight: 520, overflowY: "auto" }}>
            {logs.length === 0 ? (
              <p className="small muted">No audit entries yet.</p>
            ) : (
              <div className="event-list">
                {logs.map((l) => (
                  <div key={l.id} className="event-item">
                    <span className="event-dot" />
                    <div>
                      <div className="event-text">
                        <span className="mono small" style={{ color: "var(--accent-lime)" }}>
                          {l.action}
                        </span>{" "}
                        <span className="muted">· {l.entity}</span>
                        {l.actor?.email && <span className="muted"> · {l.actor.email}</span>}
                      </div>
                      <div className="event-time">{format_datetime(l.createdAt)}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </>
  );
}
