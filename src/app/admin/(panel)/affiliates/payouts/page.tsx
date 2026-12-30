import { prisma } from "@/lib/db";
import { format_usd, format_datetime } from "@/lib/format";
import { update_affiliate_payout_action } from "../../actions";

export const dynamic = "force-dynamic";

export default async function AdminAffiliatePayoutsPage() {
  const payouts = await prisma.affiliatePayout.findMany({
    orderBy: { requestedAt: "desc" },
    include: { affiliate: { include: { user: { select: { email: true, name: true } } } } },
    take: 300,
  });
  const requested_amount = payouts.filter((p) => p.status === "requested").reduce((s, p) => s + p.amount, 0);
  const paid_amount = payouts.filter((p) => p.status === "paid").reduce((s, p) => s + p.amount, 0);

  return (
    <>
      <div className="admin-topbar">
        <div>
          <h1>Affiliate payouts</h1>
          <p className="small muted">
            {payouts.filter((p) => p.status === "requested").length} requested ({format_usd(requested_amount)}) ·{" "}
            {format_usd(paid_amount)} paid. Payout runs on the 7th and 22nd (UTC); requests are USDT TRC20 only.
          </p>
        </div>
        <a href="/admin/affiliates" className="btn btn-ghost btn-sm">
          ← All affiliates
        </a>
      </div>

      <div className="admin-card" style={{ padding: 0, overflowX: "auto" }}>
        <table className="admin-table">
          <thead>
            <tr>
              <th>Requested</th>
              <th>Partner</th>
              <th className="num">Amount</th>
              <th>Wallet (TRC20)</th>
              <th>Status</th>
              <th>Process</th>
            </tr>
          </thead>
          <tbody>
            {payouts.map((p) => (
              <tr key={p.id}>
                <td className="small">
                  {format_datetime(p.requestedAt)}
                  <div className="tiny muted mono">{p.id.slice(-8)}</div>
                </td>
                <td className="small">
                  <div style={{ fontWeight: 600 }}>{p.affiliate.user.name ?? "—"}</div>
                  <div className="muted">{p.affiliate.user.email}</div>
                  <div className="mono tiny lime">{p.affiliate.code}</div>
                </td>
                <td className="num" style={{ fontWeight: 600 }}>
                  {format_usd(p.amount)}
                </td>
                <td>
                  <div className="mono tiny" style={{ maxWidth: 190, wordBreak: "break-all" }}>
                    {p.walletAddress}
                  </div>
                </td>
                <td>
                  <span className={`badge ${p.status === "paid" ? "badge-success" : p.status === "rejected" ? "badge-danger" : "badge-warning"}`}>{p.status}</span>
                  {p.txHash && (
                    <div className="tiny muted mono" style={{ maxWidth: 120, overflow: "hidden", textOverflow: "ellipsis" }}>
                      {p.txHash}
                    </div>
                  )}
                  {p.processedAt && <div className="tiny muted">{format_datetime(p.processedAt)}</div>}
                </td>
                <td style={{ minWidth: 250 }}>
                  {(p.status === "requested" || p.status === "paid") && (
                    <div className="form-stack" style={{ gap: 8 }}>
                      {p.status === "requested" && (
                        <>
                          <form action={update_affiliate_payout_action} className="inline-form">
                            <input type="hidden" name="payoutId" value={p.id} />
                            <input type="hidden" name="status" value="paid" />
                            <input name="txHash" className="input input-sm mono" placeholder="USDT tx hash" style={{ width: 170 }} />
                            <button type="submit" className="btn btn-lime btn-sm">
                              Mark paid
                            </button>
                          </form>
                          <form action={update_affiliate_payout_action} className="inline-form">
                            <input type="hidden" name="payoutId" value={p.id} />
                            <input type="hidden" name="status" value="rejected" />
                            <input name="notes" className="input input-sm" placeholder="Rejection note" style={{ width: 150 }} />
                            <button type="submit" className="btn btn-danger btn-sm">
                              Reject
                            </button>
                          </form>
                        </>
                      )}
                    </div>
                  )}
                  {p.status === "paid" && p.txHash && (
                    <form action={update_affiliate_payout_action} className="inline-form mt-8">
                      <input type="hidden" name="payoutId" value={p.id} />
                      <input type="hidden" name="status" value="paid" />
                      <input name="txHash" className="input input-sm mono" defaultValue={p.txHash} style={{ width: 170 }} />
                      <button type="submit" className="btn btn-ghost btn-sm">
                        Update TX
                      </button>
                    </form>
                  )}
                  {p.status === "rejected" && <span className="tiny muted">{p.notes ?? "—"}</span>}
                </td>
              </tr>
            ))}
            {payouts.length === 0 && (
              <tr>
                <td colSpan={6} className="muted">
                  No affiliate payout requests yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
