import { prisma } from "@/lib/db";
import { format_usd, format_date } from "@/lib/format";
import { update_affiliate_action } from "../actions";

export const dynamic = "force-dynamic";

export default async function AdminAffiliatesPage() {
  const affiliates = await prisma.affiliate.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      user: { select: { email: true, name: true } },
      referrals: { select: { id: true } },
      commissions: { select: { amount: true, claimedCents: true, status: true, availableAt: true } },
      payouts: { select: { amount: true, status: true } },
    },
  });
  const now = Date.now();

  return (
    <>
      <div className="admin-topbar">
        <div>
          <h1>Affiliates</h1>
          <p className="small muted">
            {affiliates.length} partner{affiliates.length === 1 ? "" : "s"} · {affiliates.filter((a) => a.approved).length} approved.
            Rates are entered as percents of the order subtotal (20 = 20%).
          </p>
        </div>
        <a href="/admin/affiliates/payouts" className="btn btn-ghost btn-sm">
          Affiliate payouts
        </a>
      </div>

      <div className="admin-card" style={{ padding: 0, overflowX: "auto" }}>
        <table className="admin-table">
          <thead>
            <tr>
              <th>Partner</th>
              <th>Code</th>
              <th className="num">Clicks</th>
              <th className="num">Referrals</th>
              <th className="num">Available</th>
              <th className="num">Pending</th>
              <th className="num">Paid</th>
              <th>Wallet</th>
              <th>Rates &amp; status</th>
            </tr>
          </thead>
          <tbody>
            {affiliates.map((a) => {
              const open = (c: { amount: number; claimedCents: number }) => Math.max(0, c.amount - c.claimedCents);
              const avail = a.commissions
                .filter((c) => (c.status === "pending" || c.status === "available") && c.availableAt.getTime() <= now)
                .reduce((s, c) => s + open(c), 0);
              const pending = a.commissions
                .filter((c) => (c.status === "pending" || c.status === "available") && c.availableAt.getTime() > now)
                .reduce((s, c) => s + open(c), 0);
              const paid = a.payouts.filter((p) => p.status === "paid").reduce((s, p) => s + p.amount, 0);
              return (
                <tr key={a.id}>
                  <td className="small">
                    <div style={{ fontWeight: 600 }}>{a.user.name ?? "—"}</div>
                    <div className="muted">{a.user.email}</div>
                    <div className="tiny muted">Joined {format_date(a.createdAt)}</div>
                  </td>
                  <td className="mono" style={{ fontWeight: 600 }}>
                    {a.code}
                  </td>
                  <td className="num">{a.clicks}</td>
                  <td className="num">{a.referrals.length}</td>
                  <td className="num lime">{format_usd(avail)}</td>
                  <td className="num">{format_usd(pending)}</td>
                  <td className="num">{format_usd(paid)}</td>
                  <td>
                    <div className="mono tiny" style={{ maxWidth: 150, wordBreak: "break-all" }}>
                      {a.walletAddress ?? "—"}
                    </div>
                  </td>
                  <td>
                    <form action={update_affiliate_action} className="form-stack" style={{ gap: 8, minWidth: 250 }}>
                      <input type="hidden" name="affiliateId" value={a.id} />
                      <div className="flex gap-8 wrap items-center">
                        <label className="tiny muted">Tier</label>
                        <input name="tier" type="number" className="input input-sm mono" defaultValue={a.tier} style={{ width: 54 }} />
                        <label className="tiny muted">First %</label>
                        <input name="commissionRatePct" className="input input-sm mono" defaultValue={(a.commissionRate / 100).toFixed(2).replace(/\.00$/, "")} style={{ width: 64 }} />
                        <label className="tiny muted">Lifetime %</label>
                        <input name="lifetimeRatePct" className="input input-sm mono" defaultValue={(a.lifetimeRate / 100).toFixed(2).replace(/\.00$/, "")} style={{ width: 64 }} />
                      </div>
                      <div className="flex gap-8 items-center wrap">
                        <label className="flex items-center gap-8 small">
                          <input type="checkbox" name="approved" defaultChecked={a.approved} /> Approved
                        </label>
                        <button type="submit" className="btn btn-lime btn-sm">
                          Save
                        </button>
                        <span className={`badge ${a.approved ? "badge-success" : "badge-warning"}`}>{a.approved ? "approved" : "pending"}</span>
                      </div>
                    </form>
                  </td>
                </tr>
              );
            })}
            {affiliates.length === 0 && (
              <tr>
                <td colSpan={9} className="muted">
                  No affiliates yet. Applications arrive from <span className="mono">/affiliates</span>.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
