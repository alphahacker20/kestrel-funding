import { prisma } from "@/lib/db";
import { format_usd, format_date } from "@/lib/format";
import { set_user_role_action } from "../actions";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const users = await prisma.user.findMany({
    where: q
      ? {
          OR: [{ email: { contains: q } }, { name: { contains: q } }],
        }
      : undefined,
    orderBy: { createdAt: "desc" },
    include: {
      _count: { select: { orders: true, accounts: true, payouts: true } },
      affiliate: { select: { code: true, approved: true, clicks: true } },
      orders: { where: { status: "paid" }, select: { total: true } },
    },
    take: 200,
  });

  return (
    <>
      <div className="admin-topbar">
        <div>
          <h1>Users</h1>
          <p className="small muted">
            {users.length} user{users.length === 1 ? "" : "s"}
            {q ? ` matching “${q}”` : ""}. Impersonation swaps your trader session cookie only — your admin session stays intact.
          </p>
        </div>
      </div>

      <form method="get" action="/admin/users" className="filter-bar">
        <input name="q" defaultValue={q} className="input input-sm" placeholder="Search email or name" style={{ width: 280 }} />
        <button type="submit" className="btn btn-ghost btn-sm">
          Search
        </button>
        {q && (
          <a href="/admin/users" className="btn-link small">
            Clear
          </a>
        )}
      </form>

      <div className="admin-card" style={{ padding: 0, overflowX: "auto" }}>
        <table className="admin-table">
          <thead>
            <tr>
              <th>User</th>
              <th>Role</th>
              <th>Joined</th>
              <th className="num">Orders</th>
              <th className="num">Paid revenue</th>
              <th className="num">Accounts</th>
              <th>Affiliate</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => {
              const paid = u.orders.reduce((s, o) => s + o.total, 0);
              return (
                <tr key={u.id}>
                  <td>
                    <div style={{ fontWeight: 600 }}>{u.name ?? "—"}</div>
                    <div className="small muted">{u.email}</div>
                    <div className="tiny muted">
                      {u.emailVerified ? "verified" : "unverified"} · {u.id.slice(-8)}
                    </div>
                  </td>
                  <td>
                    <span className={`badge ${u.role === "admin" ? "badge-lime" : ""}`}>{u.role}</span>
                  </td>
                  <td className="small">{format_date(u.createdAt)}</td>
                  <td className="num">
                    {u._count.orders}
                    <div className="tiny muted">{u._count.payouts} payouts</div>
                  </td>
                  <td className="num">{format_usd(paid)}</td>
                  <td className="num">{u._count.accounts}</td>
                  <td className="small">
                    {u.affiliate ? (
                      <>
                        <span className="mono">{u.affiliate.code}</span>
                        <div>
                          <span className={`badge ${u.affiliate.approved ? "badge-success" : "badge-warning"}`}>
                            {u.affiliate.approved ? "approved" : "pending"}
                          </span>{" "}
                          <span className="tiny muted">{u.affiliate.clicks} clicks</span>
                        </div>
                      </>
                    ) : (
                      <span className="muted">—</span>
                    )}
                  </td>
                  <td>
                    <div className="row-actions">
                      <form method="post" action="/api/admin/impersonate">
                        <input type="hidden" name="userId" value={u.id} />
                        <button type="submit" className="btn btn-ghost btn-sm">
                          Log in as
                        </button>
                      </form>
                      {u.role !== "admin" ? (
                        <form action={set_user_role_action}>
                          <input type="hidden" name="userId" value={u.id} />
                          <input type="hidden" name="role" value="admin" />
                          <button type="submit" className="btn btn-ghost btn-sm">
                            Make admin
                          </button>
                        </form>
                      ) : (
                        <form action={set_user_role_action}>
                          <input type="hidden" name="userId" value={u.id} />
                          <input type="hidden" name="role" value="trader" />
                          <button type="submit" className="btn btn-ghost btn-sm">
                            Demote
                          </button>
                        </form>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
            {users.length === 0 && (
              <tr>
                <td colSpan={8} className="muted">
                  No users found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
