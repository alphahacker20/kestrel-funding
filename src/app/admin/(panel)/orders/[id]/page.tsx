import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { get_settings } from "@/lib/settings";
import { format_usd, format_datetime } from "@/lib/format";
import { confirm_order_action, create_refund_action, reject_order_action } from "../../actions";

export const dynamic = "force-dynamic";

function parse_ids(raw: string): string[] {
  try {
    const v = JSON.parse(raw) as unknown;
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export default async function AdminOrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      program: true,
      accountSize: true,
      user: true,
      accounts: true,
      refunds: true,
      commissions: { include: { affiliate: { include: { user: true } } } },
    },
  });
  if (!order) notFound();

  const settings = await get_settings();
  const addon_ids = parse_ids(order.addonIds);
  const addons = addon_ids.length ? await prisma.addon.findMany({ where: { id: { in: addon_ids } } }) : [];
  let utm: Record<string, string> | null = null;
  if (order.utmJson) {
    try {
      utm = JSON.parse(order.utmJson) as Record<string, string>;
    } catch {
      utm = null;
    }
  }
  const can_confirm = order.status !== "paid" && order.status !== "rejected" && Boolean(order.txHash);

  return (
    <>
      <div className="admin-topbar">
        <div>
          <div className="breadcrumb" style={{ marginBottom: 8 }}>
            <a href="/admin/orders">Orders</a> <span>/</span> <span>{order.code}</span>
          </div>
          <h1>
            <span className="order-code">{order.code}</span>
          </h1>
          <p className="small muted">
            Created {format_datetime(order.createdAt)} · expires {format_datetime(order.expiresAt)}
          </p>
        </div>
        <span
          className={`badge ${order.status === "paid" ? "badge-success" : order.status === "rejected" ? "badge-danger" : order.status === "payment_submitted" ? "badge-blue" : "badge-warning"}`}
          style={{ fontSize: 13, padding: "8px 14px" }}
        >
          {order.status.replace("_", " ")}
        </span>
      </div>

      <div className="detail-grid" style={{ gridTemplateColumns: "minmax(0, 1.15fr) minmax(0, 0.85fr)" }}>
        <div style={{ display: "grid", gap: 18 }}>
          <div className="admin-card">
            <h2 className="h3" style={{ marginBottom: 12 }}>
              Payment
            </h2>
            <dl className="kv">
              <dt>Customer</dt>
              <dd>
                {order.email}{" "}
                <a href={`/admin/users?q=${encodeURIComponent(order.email)}`} className="btn-link small">
                  (user)
                </a>
              </dd>
              <dt>Program</dt>
              <dd>
                {order.program.name} — {order.accountSize?.label ?? "—"} ({order.accountSize?.currency ?? "—"})
              </dd>
              <dt>Quantity</dt>
              <dd>{order.quantity}×</dd>
              <dt>Platform / type</dt>
              <dd>
                {order.platform} · {order.accountType === "raw" ? "RAW Spreads" : "Commission Free"}
              </dd>
              <dt>Add-ons</dt>
              <dd>{addons.length ? addons.map((a) => `${a.name} (${format_usd(a.price)})`).join(", ") : "—"}</dd>
              <dt>Promo code</dt>
              <dd>{order.promoCode ?? "—"}</dd>
              <dt>Base subtotal</dt>
              <dd className="mono">{format_usd(order.subtotal)}</dd>
              <dt>Quantity discount</dt>
              <dd className="mono">− {format_usd(order.quantityDiscount)}</dd>
              <dt>Promo discount</dt>
              <dd className="mono">− {format_usd(order.promoDiscount)}</dd>
              <dt>Add-ons total</dt>
              <dd className="mono">+ {format_usd(order.addonTotal)}</dd>
              <dt>PlusPoints credited</dt>
              <dd className="mono">{format_usd(order.plusPoints)}</dd>
              <dt>Total due</dt>
              <dd className="mono lime" style={{ fontWeight: 700, fontSize: 16 }}>
                {format_usd(order.total)} → {(order.amountDueUsdt / 100).toFixed(2)} USDT
              </dd>
              <dt>Payment method</dt>
              <dd>USDT TRC20 only · {order.paymentProvider}</dd>
              <dt>Wallet</dt>
              <dd className="mono small" style={{ wordBreak: "break-all" }}>
                {order.walletAddress}
              </dd>
              <dt>TX hash</dt>
              <dd className="mono small" style={{ wordBreak: "break-all" }}>
                {order.txHash ?? "— not submitted —"}
              </dd>
              {order.txHash && (
                <>
                  <dt>On-chain check</dt>
                  <dd>
                    <a href={`https://tronscan.org/#/transaction/${order.txHash}`} target="_blank" rel="noopener noreferrer" className="btn-link small">
                      Open in Tronscan ↗
                    </a>
                  </dd>
                </>
              )}
              <dt>Paid at</dt>
              <dd>{order.paidAt ? format_datetime(order.paidAt) : "—"}</dd>
              {order.adminNote && (
                <>
                  <dt>Admin note</dt>
                  <dd>{order.adminNote}</dd>
                </>
              )}
              {utm && (
                <>
                  <dt>UTM</dt>
                  <dd className="small">
                    {Object.entries(utm)
                      .map(([k, v]) => `${k}=${v}`)
                      .join(" · ")}
                  </dd>
                </>
              )}
            </dl>
          </div>

          {order.accounts.length > 0 && (
            <div className="admin-card">
              <h2 className="h3" style={{ marginBottom: 12 }}>
                Provisioned accounts
              </h2>
              <div className="admin-card" style={{ padding: 0, overflowX: "auto" }}>
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Login</th>
                      <th>Size</th>
                      <th>Platform</th>
                      <th>Phase / status</th>
                      <th className="num">Balance</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {order.accounts.map((a) => (
                      <tr key={a.id}>
                        <td className="mono">{a.login}</td>
                        <td>{a.accountSizeLabel}</td>
                        <td>{a.platform}</td>
                        <td>
                          {a.phase} · <span className="badge">{a.status}</span>
                        </td>
                        <td className="num">{format_usd(a.currentBalance)}</td>
                        <td>
                          <a href={`/admin/accounts/${a.id}`} className="btn btn-ghost btn-sm">
                            Manage
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {order.commissions.length > 0 && (
            <div className="admin-card">
              <h2 className="h3" style={{ marginBottom: 12 }}>
                Affiliate commissions
              </h2>
              {order.commissions.map((c) => (
                <div className="rule-line" key={c.id}>
                  <span className="k">
                    {c.affiliate.user.email} ({c.affiliate.code}) · {c.kind}
                  </span>
                  <span className="v">
                    {format_usd(c.amount)} · {c.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div style={{ display: "grid", gap: 16, alignContent: "start" }}>
          {can_confirm && (
            <div className="admin-card" style={{ borderColor: "var(--border-lime)" }}>
              <h2 className="h3" style={{ marginBottom: 10 }}>
                Confirm payment
              </h2>
              <p className="small muted" style={{ marginBottom: 12 }}>
                Verify the transaction in Tronscan matches the exact amount and wallet. Confirming provisions the trading
                account, emails credentials, credits PlusPoints and creates any affiliate commission.
              </p>
              <form action={confirm_order_action}>
                <input type="hidden" name="orderId" value={order.id} />
                <button type="submit" className="btn btn-lime btn-block">
                  Confirm payment & provision account
                </button>
              </form>
            </div>
          )}

          {order.status !== "paid" && order.status !== "rejected" && (
            <div className="admin-card">
              <h2 className="h3" style={{ marginBottom: 10 }}>
                Reject payment
              </h2>
              <form action={reject_order_action} className="form-stack">
                <input type="hidden" name="orderId" value={order.id} />
                <textarea name="note" className="textarea" style={{ minHeight: 80 }} placeholder="Reason emailed to the customer (e.g. no matching USDT TRC20 transfer found for this TX hash)." />
                <button type="submit" className="btn btn-danger">
                  Reject order
                </button>
              </form>
            </div>
          )}

          {(order.status === "paid" || order.status === "rejected" || order.refunds.length > 0) && (
            <div className="admin-card">
              <h2 className="h3" style={{ marginBottom: 10 }}>
                Crypto refund
              </h2>
              {order.refunds.length > 0 && (
                <div style={{ marginBottom: 12 }}>
                  {order.refunds.map((r) => (
                    <div className="rule-line" key={r.id}>
                      <span className="k">
                        {format_usd(r.amountUsdt)} → <span className="mono">{r.walletAddress.slice(0, 10)}…</span>
                        <div className="tiny muted">{format_datetime(r.createdAt)}</div>
                      </span>
                      <span className={`badge ${r.status === "sent" ? "badge-success" : r.status === "rejected" ? "badge-danger" : "badge-warning"}`}>{r.status}</span>
                    </div>
                  ))}
                </div>
              )}
              <form action={create_refund_action} className="form-stack">
                <input type="hidden" name="orderId" value={order.id} />
                <div className="field">
                  <label>Amount (USD)</label>
                  <input name="amountUsd" className="input input-sm mono" defaultValue={(order.total / 100).toFixed(2)} />
                </div>
                <div className="field">
                  <label>Refund wallet (USDT TRC20)</label>
                  <input name="walletAddress" className="input input-sm mono" defaultValue={settings.refund_wallet_address} />
                </div>
                <div className="field">
                  <label>Return TX hash (optional)</label>
                  <input name="txHash" className="input input-sm mono" placeholder="Fill when sent" />
                </div>
                <div className="field">
                  <label>Notes</label>
                  <input name="notes" className="input input-sm" placeholder="Why this refund is issued" />
                </div>
                <button type="submit" className="btn btn-ghost">
                  Record refund request
                </button>
              </form>
            </div>
          )}

          <a href="/admin/orders" className="btn btn-ghost btn-block">
            ← Back to orders
          </a>
        </div>
      </div>
    </>
  );
}
