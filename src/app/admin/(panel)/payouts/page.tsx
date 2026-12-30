import { prisma } from "@/lib/db";
import { format_usd, format_datetime } from "@/lib/format";
import { update_payout_action } from "../actions";

export const dynamic = "force-dynamic";

const STATUSES = ["requested", "approved", "paid", "rejected"];

function badge(status: string): string {
  if (status === "paid") return "badge-success";
  if (status === "rejected") return "badge-danger";
  if (status === "approved") return "badge-blue";
  return "badge-warning";
}

export default async function AdminPayoutsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const sp = await searchParams;
  const status = sp.status && STATUSES.includes(sp.status) ? sp.status : "";

  const payouts = await prisma.payout.findMany({
    where: status ? { status } : undefined,
    orderBy: { requestedAt: "desc" },
    include: {
      user: { select: { email: true } },
      account: { select: { id: true, login: true, accountSizeLabel: true, currency: true, program: { select: { name: true } } } },
    },
    take: 300,
  });

  const totals = await prisma.payout.groupBy({ by: ["status"], _sum: { amount: true }, _count: true });
  const sum_of = (s: string) => totals.find((t) => t.status === s)?._sum.amount ?? 0;
  const count_of = (s: string) => totals.find((t) => t.status === s)?._count ?? 0;

  return (
    <>
      <div className="admin-topbar">
        <div>
          <h1>Trader payouts</h1>
          <p className="small muted">
            {count_of("requested")} requested ({format_usd(sum_of("requested"))}) · {count_of("approved")} approved (
            {format_usd(sum_of("approved"))}) · {format_usd(sum_of("paid"))} paid to date. Marking paid debits the account balance.
          </p>
        </div>
      </div>

      <div className="filter-bar">
        <a href="/admin/payouts" className={`chip${!status ? " chip-lime" : ""}`}>
          All
        </a>
        {STATUSES.map((s) => (
          <a key={s} href={`/admin/payouts?status=${s}`} className={`chip${status === s ? " chip-lime" : ""}`}>
            {s} ({count_of(s)})
          </a>
        ))}
      </div>

      <div className="admin-card" style={{ padding: 0, overflowX: "auto" }}>
        <table className="admin-table">
          <thead>
            <tr>
              <th>Requested</th>
              <th>Trader</th>
              <th>Account</th>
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
                <td className="small">{p.user.email}</td>
                <td className="small">
                  {p.account.program.name}
                  <div className="tiny muted">
                    {p.account.accountSizeLabel} ·{" "}
                    <a href={`/admin/accounts/${p.account.id}`} className="btn-link">
                      {p.account.login}
                    </a>
                  </div>
                </td>
                <td className="num" style={{ fontWeight: 600 }}>
                  {format_usd(p.amount)}
                </td>
                <td>
                  <div className="mono tiny" style={{ maxWidth: 170, wordBreak: "break-all" }}>
                    {p.walletAddress ?? "—"}
                  </div>
                </td>
                <td>
                  <span className={`badge ${badge(p.status)}`}>{p.status}</span>
                  {p.txHash && (
                    <div className="tiny muted mono" style={{ maxWidth: 120, overflow: "hidden", textOverflow: "ellipsis" }}>
                      {p.txHash}
                    </div>
                  )}
                  {p.processedAt && <div className="tiny muted">{format_datetime(p.processedAt)}</div>}
                </td>
                <td style={{ minWidth: 260 }}>
                  {p.status !== "paid" && p.status !== "rejected" && (
                    <div className="form-stack" style={{ gap: 8 }}>
                      {p.status === "requested" && (
                        <form action={update_payout_action}>
                          <input type="hidden" name="payoutId" value={p.id} />
                          <input type="hidden" name="status" value="approved" />
                          <button type="submit" className="btn btn-ghost btn-sm">
                            Approve
                          </button>
                        </form>
                      )}
                      <form action={update_payout_action} className="inline-form">
                        <input type="hidden" name="payoutId" value={p.id} />
                        <input type="hidden" name="status" value="paid" />
                        <input name="txHash" className="input input-sm mono" placeholder="USDT tx hash" style={{ width: 170 }} />
                        <button type="submit" className="btn btn-lime btn-sm">
                          Mark paid
                        </button>
                      </form>
                      <form action={update_payout_action} className="inline-form">
                        <input type="hidden" name="payoutId" value={p.id} />
                        <input type="hidden" name="status" value="rejected" />
                        <input name="notes" className="input input-sm" placeholder="Rejection note" style={{ width: 150 }} />
                        <button type="submit" className="btn btn-danger btn-sm">
                          Reject
                        </button>
                      </form>
                    </div>
                  )}
                  {(p.status === "paid" || p.status === "rejected") && (
                    <span className="tiny muted">{p.notes ?? "—"}</span>
                  )}
                </td>
              </tr>
            ))}
            {payouts.length === 0 && (
              <tr>
                <td colSpan={7} className="muted">
                  No payouts in this view.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
