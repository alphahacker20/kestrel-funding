import { prisma } from "@/lib/db";
import { format_usd, format_datetime } from "@/lib/format";

export const dynamic = "force-dynamic";

const STATUSES = ["awaiting_payment", "payment_submitted", "paid", "rejected", "expired"];
const PAGE_SIZE = 25;

function badge(status: string): string {
  if (status === "paid") return "badge-success";
  if (status === "rejected") return "badge-danger";
  if (status === "payment_submitted") return "badge-blue";
  if (status === "awaiting_payment") return "badge-warning";
  return "badge";
}

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const status = sp.status && STATUSES.includes(sp.status) ? sp.status : "";
  const q = (sp.q ?? "").trim();
  const page = Math.max(1, Number(sp.page) || 1);

  const where = {
    ...(status ? { status } : {}),
    ...(q
      ? {
          OR: [
            { code: { contains: q.toUpperCase() } },
            { email: { contains: q } },
            { txHash: { contains: q } },
          ],
        }
      : {}),
  };

  const [orders, total] = await Promise.all([
    prisma.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: { program: true, accountSize: true },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.order.count({ where }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  function href_with(overrides: Record<string, string | number | undefined>): string {
    const p = new URLSearchParams();
    const merged: Record<string, string | number | undefined> = { status, q, page, ...overrides };
    for (const [k, v] of Object.entries(merged)) {
      if (v !== undefined && v !== "" && !(k === "page" && Number(v) === 1)) p.set(k, String(v));
    }
    const qs = p.toString();
    return `/admin/orders${qs ? `?${qs}` : ""}`;
  }

  return (
    <>
      <div className="admin-topbar">
        <div>
          <h1>Orders</h1>
          <p className="small muted">
            {total} order{total === 1 ? "" : "s"}
            {status ? ` · ${status.replace("_", " ")}` : ""}
            {q ? ` · matching “${q}”` : ""}
          </p>
        </div>
        <a href={`/api/admin/orders/export${status ? `?status=${status}` : ""}`} className="btn btn-ghost btn-sm">
          Export CSV
        </a>
      </div>

      <div className="filter-bar">
        <a href={href_with({ status: "", page: 1 })} className={`chip${!status ? " chip-lime" : ""}`}>
          All
        </a>
        {STATUSES.map((s) => (
          <a key={s} href={href_with({ status: s, page: 1 })} className={`chip${status === s ? " chip-lime" : ""}`}>
            {s.replace("_", " ")}
          </a>
        ))}
      </div>

      <form method="get" action="/admin/orders" className="filter-bar">
        {status && <input type="hidden" name="status" value={status} />}
        <input name="q" defaultValue={q} className="input input-sm" placeholder="Search code, email or tx hash" style={{ width: 280 }} />
        <button type="submit" className="btn btn-ghost btn-sm">
          Search
        </button>
        {q && (
          <a href={href_with({ q: "", page: 1 })} className="btn-link small">
            Clear
          </a>
        )}
      </form>

      <div className="admin-card" style={{ padding: 0, overflowX: "auto" }}>
        <table className="admin-table">
          <thead>
            <tr>
              <th>Order</th>
              <th>Customer</th>
              <th>Program / size</th>
              <th>Platform</th>
              <th>Promo</th>
              <th className="num">Total</th>
              <th>Status</th>
              <th>TX</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id}>
                <td>
                  <a href={`/admin/orders/${o.id}`} className="order-code lime">
                    {o.code}
                  </a>
                  <div className="tiny muted">{format_datetime(o.createdAt)}</div>
                </td>
                <td className="small">{o.email}</td>
                <td className="small">
                  {o.program.name}
                  <div className="tiny muted">
                    {o.accountSize?.label ?? "—"} × {o.quantity}
                  </div>
                </td>
                <td className="small">
                  {o.platform}
                  <div className="tiny muted">{o.accountType === "raw" ? "RAW" : "Commission Free"}</div>
                </td>
                <td className="mono small">{o.promoCode ?? "—"}</td>
                <td className="num">{format_usd(o.total)}</td>
                <td>
                  <span className={`badge ${badge(o.status)}`}>{o.status.replace("_", " ")}</span>
                </td>
                <td className="mono tiny" style={{ maxWidth: 120, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {o.txHash ?? "—"}
                </td>
                <td>
                  <a href={`/admin/orders/${o.id}`} className="btn btn-ghost btn-sm">
                    Open
                  </a>
                </td>
              </tr>
            ))}
            {orders.length === 0 && (
              <tr>
                <td colSpan={9} className="muted">
                  No orders match these filters.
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
          <a href={href_with({ page: page - 1 })} className="btn btn-ghost btn-sm">
            ← Previous
          </a>
        )}
        {page < pages && (
          <a href={href_with({ page: page + 1 })} className="btn btn-ghost btn-sm">
            Next →
          </a>
        )}
      </div>
    </>
  );
}
