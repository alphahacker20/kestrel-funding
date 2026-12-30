import { prisma } from "@/lib/db";
import { format_money, format_date } from "@/lib/format";

export const dynamic = "force-dynamic";

const STATUSES = ["provisioning", "active", "passed", "breached", "closed"];

function badge(status: string): string {
  if (status === "active") return "badge-success";
  if (status === "breached") return "badge-danger";
  if (status === "passed") return "badge-blue";
  if (status === "provisioning") return "badge-warning";
  return "badge";
}

export default async function AdminAccountsPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  const sp = await searchParams;
  const status = sp.status && STATUSES.includes(sp.status) ? sp.status : "";
  const q = (sp.q ?? "").trim();

  const accounts = await prisma.tradingAccount.findMany({
    where: {
      ...(status ? { status } : {}),
      ...(q
        ? {
            OR: [
              { login: { contains: q.toUpperCase() } },
              { user: { email: { contains: q } } },
              { accountSizeLabel: { contains: q } },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: "desc" },
    include: {
      user: { select: { email: true, name: true } },
      program: { select: { name: true } },
      _count: { select: { events: true, payouts: true } },
    },
    take: 300,
  });

  return (
    <>
      <div className="admin-topbar">
        <div>
          <h1>Trading accounts</h1>
          <p className="small muted">
            {accounts.length} account{accounts.length === 1 ? "" : "s"}
            {status ? ` · ${status}` : ""}. Balances are simulated; use the account page for manual desk overrides.
          </p>
        </div>
      </div>

      <div className="filter-bar">
        <a href={`/admin/accounts${q ? `?q=${encodeURIComponent(q)}` : ""}`} className={`chip${!status ? " chip-lime" : ""}`}>
          All
        </a>
        {STATUSES.map((s) => (
          <a
            key={s}
            href={`/admin/accounts?status=${s}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
            className={`chip${status === s ? " chip-lime" : ""}`}
          >
            {s}
          </a>
        ))}
      </div>
      <form method="get" action="/admin/accounts" className="filter-bar">
        {status && <input type="hidden" name="status" value={status} />}
        <input name="q" defaultValue={q} className="input input-sm" placeholder="Search login, email or size" style={{ width: 280 }} />
        <button type="submit" className="btn btn-ghost btn-sm">
          Search
        </button>
      </form>

      <div className="admin-card" style={{ padding: 0, overflowX: "auto" }}>
        <table className="admin-table">
          <thead>
            <tr>
              <th>Login</th>
              <th>Trader</th>
              <th>Program / size</th>
              <th>Platform</th>
              <th>Phase</th>
              <th className="num">Balance</th>
              <th className="num">Equity</th>
              <th>Status</th>
              <th>Opened</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {accounts.map((a) => (
              <tr key={a.id}>
                <td className="mono" style={{ fontWeight: 600 }}>
                  {a.login}
                </td>
                <td className="small">{a.user.email}</td>
                <td className="small">
                  {a.program.name}
                  <div className="tiny muted">{a.accountSizeLabel}</div>
                </td>
                <td className="small">
                  {a.platform}
                  <div className="tiny muted">{a.accountType === "raw" ? "RAW" : "Commission Free"}</div>
                </td>
                <td className="small">{a.phase}</td>
                <td className="num">{format_money(a.currentBalance, a.currency)}</td>
                <td className="num">{format_money(a.equity, a.currency)}</td>
                <td>
                  <span className={`badge ${badge(a.status)}`}>{a.status}</span>
                </td>
                <td className="small">{format_date(a.createdAt)}</td>
                <td>
                  <a href={`/admin/accounts/${a.id}`} className="btn btn-ghost btn-sm">
                    Manage
                  </a>
                </td>
              </tr>
            ))}
            {accounts.length === 0 && (
              <tr>
                <td colSpan={10} className="muted">
                  No accounts match.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
