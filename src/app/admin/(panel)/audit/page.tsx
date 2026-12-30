import { prisma } from "@/lib/db";
import { format_datetime } from "@/lib/format";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 100;

export default async function AdminAuditPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const page = Math.max(1, Number(sp.page) || 1);
  const where = q
    ? {
        OR: [{ action: { contains: q } }, { entity: { contains: q } }, { entityId: { contains: q } }],
      }
    : undefined;

  const [logs, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: { actor: { select: { email: true } } },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.auditLog.count({ where }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <>
      <div className="admin-topbar">
        <div>
          <h1>Audit log</h1>
          <p className="small muted">
            {total} entries. Every admin action, payment confirmation, account override and contact message is recorded.
          </p>
        </div>
      </div>

      <form method="get" action="/admin/audit" className="filter-bar">
        <input name="q" defaultValue={q} className="input input-sm" placeholder="Filter by action, entity or id" style={{ width: 300 }} />
        <button type="submit" className="btn btn-ghost btn-sm">
          Filter
        </button>
        {q && (
          <a href="/admin/audit" className="btn-link small">
            Clear
          </a>
        )}
      </form>

      <div className="admin-card" style={{ padding: 0, overflowX: "auto" }}>
        <table className="admin-table">
          <thead>
            <tr>
              <th>When (UTC)</th>
              <th>Action</th>
              <th>Entity</th>
              <th>Actor</th>
              <th>Metadata</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="small nowrap">{format_datetime(l.createdAt)}</td>
                <td>
                  <span className="mono small" style={{ color: "var(--accent-lime)" }}>
                    {l.action}
                  </span>
                </td>
                <td className="small">
                  {l.entity}
                  {l.entityId && <div className="tiny muted mono">{l.entityId.slice(0, 14)}</div>}
                </td>
                <td className="small">{l.actor?.email ?? <span className="muted">system</span>}</td>
                <td>
                  {l.metadata ? (
                    <div className="tiny muted mono" style={{ maxWidth: 420, wordBreak: "break-word" }}>
                      {l.metadata}
                    </div>
                  ) : (
                    <span className="muted">—</span>
                  )}
                </td>
              </tr>
            ))}
            {logs.length === 0 && (
              <tr>
                <td colSpan={5} className="muted">
                  No audit entries.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="pagination">
        <span>
          Page {page} of {pages}
        </span>
        {page > 1 && (
          <a href={`/admin/audit?${new URLSearchParams({ ...(q ? { q } : {}), page: String(page - 1) }).toString()}`} className="btn btn-ghost btn-sm">
            ← Previous
          </a>
        )}
        {page < pages && (
          <a href={`/admin/audit?${new URLSearchParams({ ...(q ? { q } : {}), page: String(page + 1) }).toString()}`} className="btn btn-ghost btn-sm">
            Next →
          </a>
        )}
      </div>
    </>
  );
}
