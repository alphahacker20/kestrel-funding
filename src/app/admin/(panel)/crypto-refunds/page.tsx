import { prisma } from "@/lib/db";
import { format_usd, format_datetime } from "@/lib/format";
import { update_refund_action } from "../actions";

export const dynamic = "force-dynamic";

export default async function AdminCryptoRefundsPage() {
  const refunds = await prisma.cryptoRefund.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      order: { select: { id: true, code: true, email: true, status: true } },
      user: { select: { email: true } },
    },
    take: 300,
  });
  const pending = refunds.filter((r) => r.status === "pending").reduce((s, r) => s + r.amountUsdt, 0);
  const sent = refunds.filter((r) => r.status === "sent").reduce((s, r) => s + r.amountUsdt, 0);

  return (
    <>
      <div className="admin-topbar">
        <div>
          <h1>Crypto refunds</h1>
          <p className="small muted">
            {refunds.filter((r) => r.status === "pending").length} pending ({format_usd(pending)}) · {format_usd(sent)} sent. All
            refunds are paid in USDT TRC20 to the address recorded on the refund request.
          </p>
        </div>
      </div>

      <div className="admin-card mb-24">
        <p className="small muted">
          Create a refund from a paid order: open the order under{" "}
          <a href="/admin/orders" className="btn-link">
            Orders
          </a>{" "}
          and use the <strong>Crypto refund</strong> panel. Refunds recorded here are ledger entries — sending USDT is done from
          your treasury wallet.
        </p>
      </div>

      <div className="admin-card" style={{ padding: 0, overflowX: "auto" }}>
        <table className="admin-table">
          <thead>
            <tr>
              <th>Created</th>
              <th>Order</th>
              <th>Trader</th>
              <th className="num">Amount</th>
              <th>Refund wallet</th>
              <th>Status / TX</th>
              <th>Process</th>
            </tr>
          </thead>
          <tbody>
            {refunds.map((r) => (
              <tr key={r.id}>
                <td className="small">{format_datetime(r.createdAt)}</td>
                <td>
                  <a href={`/admin/orders/${r.order.id}`} className="order-code lime">
                    {r.order.code}
                  </a>
                  <div className="tiny muted">{r.order.status}</div>
                </td>
                <td className="small">{r.user.email}</td>
                <td className="num" style={{ fontWeight: 600 }}>
                  {format_usd(r.amountUsdt)}
                  {r.amountUsd !== r.amountUsdt && <div className="tiny muted">USD {format_usd(r.amountUsd)}</div>}
                </td>
                <td>
                  <div className="mono tiny" style={{ maxWidth: 190, wordBreak: "break-all" }}>
                    {r.walletAddress}
                  </div>
                  {r.notes && <div className="tiny muted">{r.notes}</div>}
                </td>
                <td>
                  <span className={`badge ${r.status === "sent" ? "badge-success" : r.status === "rejected" ? "badge-danger" : "badge-warning"}`}>{r.status}</span>
                  {r.txHash && (
                    <div className="mono tiny" style={{ maxWidth: 140, wordBreak: "break-all" }}>
                      {r.txHash}
                    </div>
                  )}
                  {r.processedAt && <div className="tiny muted">{format_datetime(r.processedAt)}</div>}
                </td>
                <td style={{ minWidth: 250 }}>
                  <div className="form-stack" style={{ gap: 8 }}>
                    <form action={update_refund_action} className="inline-form">
                      <input type="hidden" name="refundId" value={r.id} />
                      <input type="hidden" name="status" value="sent" />
                      <input name="txHash" className="input input-sm mono" defaultValue={r.txHash ?? ""} placeholder="Return tx hash" style={{ width: 160 }} />
                      <button type="submit" className="btn btn-lime btn-sm">
                        {r.status === "sent" ? "Update" : "Mark sent"}
                      </button>
                    </form>
                    {r.status !== "rejected" && (
                      <form action={update_refund_action} className="inline-form">
                        <input type="hidden" name="refundId" value={r.id} />
                        <input type="hidden" name="status" value="rejected" />
                        <input name="notes" className="input input-sm" placeholder="Reason" style={{ width: 150 }} />
                        <button type="submit" className="btn btn-danger btn-sm">
                          Reject
                        </button>
                      </form>
                    )}
                    {r.status === "rejected" && (
                      <form action={update_refund_action}>
                        <input type="hidden" name="refundId" value={r.id} />
                        <input type="hidden" name="status" value="pending" />
                        <button type="submit" className="btn btn-ghost btn-sm">
                          Reopen
                        </button>
                      </form>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {refunds.length === 0 && (
              <tr>
                <td colSpan={7} className="muted">
                  No refunds recorded yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
