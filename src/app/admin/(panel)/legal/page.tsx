import { prisma } from "@/lib/db";
import { format_datetime } from "@/lib/format";
import { save_content_action } from "../actions";

export const dynamic = "force-dynamic";

export default async function AdminLegalPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const sp = await searchParams;
  const pages = await prisma.contentPage.findMany({
    where: { type: { in: ["legal", "page"] } },
    orderBy: [{ sortOrder: "asc" }, { title: "asc" }],
  });
  const selected = sp.id ? pages.find((p) => p.id === sp.id) : pages[0];

  return (
    <>
      <div className="admin-topbar">
        <div>
          <h1>Legal pages</h1>
          <p className="small muted">
            {pages.length} legal &amp; policy pages. These render at <span className="mono">/&lt;slug&gt;</span> with the legal
            sidebar (including the trading rules page).
          </p>
        </div>
        <a href="/terms-and-conditions" className="btn btn-ghost btn-sm" target="_blank" rel="noopener noreferrer">
          View legal centre ↗
        </a>
      </div>

      <div className="detail-grid" style={{ gridTemplateColumns: "minmax(0, 0.7fr) minmax(0, 1.3fr)" }}>
        <div className="admin-card" style={{ padding: 0, overflowX: "auto" }}>
          <table className="admin-table">
            <thead>
              <tr>
                <th>Page</th>
                <th>Type</th>
                <th>Published</th>
              </tr>
            </thead>
            <tbody>
              {pages.map((p) => (
                <tr key={p.id} style={selected?.id === p.id ? { background: "rgba(212,255,0,0.06)" } : undefined}>
                  <td>
                    <a href={`/admin/legal?id=${p.id}`} style={{ fontWeight: 600 }}>
                      {p.title}
                    </a>
                    <div className="mono tiny muted">/{p.slug}</div>
                  </td>
                  <td>
                    <span className="badge">{p.type}</span>
                  </td>
                  <td>
                    <span className={`badge ${p.published ? "badge-success" : "badge"}`}>{p.published ? "yes" : "no"}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {selected ? (
          <form action={save_content_action} className="admin-card">
            <input type="hidden" name="contentId" value={selected.id} />
            <div className="flex justify-between items-center gap-12 wrap" style={{ marginBottom: 12 }}>
              <h2 className="h3">Edit: {selected.title}</h2>
              <span className="tiny muted">updated {format_datetime(selected.updatedAt)}</span>
            </div>
            <div className="form-stack">
              <div className="form-grid">
                <div className="field">
                  <label>Title</label>
                  <input name="title" className="input" defaultValue={selected.title} required />
                </div>
                <div className="field">
                  <label>Slug</label>
                  <input name="slug" className="input mono" defaultValue={selected.slug} required />
                </div>
              </div>
              <div className="form-grid">
                <div className="field">
                  <label>Type</label>
                  <select name="type" className="select" defaultValue={selected.type}>
                    <option value="legal">legal</option>
                    <option value="page">page</option>
                  </select>
                </div>
                <div className="field">
                  <label>Sort order</label>
                  <input name="sortOrder" type="number" className="input mono" defaultValue={selected.sortOrder} />
                </div>
              </div>
              <div className="field">
                <label>Body (markdown: ##, ###, -, **bold**)</label>
                <textarea name="body" className="textarea mono" style={{ minHeight: 460, fontSize: 12.5 }} defaultValue={selected.body} />
              </div>
              <div className="flex gap-16 items-center wrap">
                <label className="flex items-center gap-8 small">
                  <input type="checkbox" name="published" defaultChecked={selected.published} /> Published
                </label>
                <button type="submit" className="btn btn-lime">
                  Save page
                </button>
                <a href={`/${selected.slug}`} className="btn btn-ghost btn-sm" target="_blank" rel="noopener noreferrer">
                  Preview ↗
                </a>
              </div>
            </div>
          </form>
        ) : (
          <div className="admin-card">
            <p className="small muted">No page selected.</p>
          </div>
        )}
      </div>
    </>
  );
}
