import { prisma } from "@/lib/db";
import { format_datetime } from "@/lib/format";
import { delete_content_action, save_content_action } from "../actions";

export const dynamic = "force-dynamic";

export default async function AdminContentPage() {
  const pages = await prisma.contentPage.findMany({
    orderBy: [{ type: "asc" }, { sortOrder: "asc" }, { title: "asc" }],
  });
  const blogs = pages.filter((p) => p.type === "blog");
  const others = pages.filter((p) => p.type !== "blog");

  return (
    <>
      <div className="admin-topbar">
        <div>
          <h1>Content &amp; blog</h1>
          <p className="small muted">
            {blogs.length} blog posts · {others.length} pages. Bodies support simple markdown: <span className="mono">## heading</span>,{" "}
            <span className="mono">### heading</span>, <span className="mono">- list item</span>, <span className="mono">**bold**</span>,
            and blank-line paragraphs.
          </p>
        </div>
        <a href="/blog" className="btn btn-ghost btn-sm" target="_blank" rel="noopener noreferrer">
          View blog ↗
        </a>
      </div>

      <h2 className="h3" style={{ marginBottom: 10, fontSize: 19 }}>
        Blog posts
      </h2>
      {blogs.map((p) => (
        <details key={p.id} className="admin-card mb-16">
          <summary style={{ cursor: "pointer", display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
            <span>
              <strong>{p.title}</strong> <span className="mono tiny muted">/{p.slug}</span>
            </span>
            <span className="small muted">
              updated {format_datetime(p.updatedAt)} ·{" "}
              <span className={`badge ${p.published ? "badge-success" : "badge"}`}>{p.published ? "published" : "draft"}</span>
            </span>
          </summary>
          <form action={save_content_action} className="form-stack mt-16">
            <input type="hidden" name="contentId" value={p.id} />
            <input type="hidden" name="type" value="blog" />
            <div className="form-grid">
              <div className="field">
                <label>Title</label>
                <input name="title" className="input" defaultValue={p.title} required />
              </div>
              <div className="field">
                <label>Slug</label>
                <input name="slug" className="input mono" defaultValue={p.slug} required />
              </div>
            </div>
            <div className="field">
              <label>Body</label>
              <textarea name="body" className="textarea mono" style={{ minHeight: 280, fontSize: 12.5 }} defaultValue={p.body} />
            </div>
            <div className="flex wrap gap-16 items-center">
              <div className="field">
                <label>Sort order</label>
                <input name="sortOrder" type="number" className="input input-sm mono" defaultValue={p.sortOrder} style={{ width: 90 }} />
              </div>
              <label className="flex items-center gap-8 small">
                <input type="checkbox" name="published" defaultChecked={p.published} /> Published
              </label>
              <button type="submit" className="btn btn-lime btn-sm">
                Save post
              </button>
            </div>
          </form>
          <form action={delete_content_action} className="mt-12">
            <input type="hidden" name="contentId" value={p.id} />
            <button type="submit" className="btn btn-danger btn-sm">
              Delete post
            </button>
          </form>
        </details>
      ))}

      <h2 className="h3" style={{ margin: "26px 0 10px", fontSize: 19 }}>
        New blog post
      </h2>
      <form action={save_content_action} className="admin-card mb-24">
        <input type="hidden" name="type" value="blog" />
        <div className="form-stack">
          <div className="form-grid">
            <div className="field">
              <label>Title</label>
              <input name="title" className="input" placeholder="Article title" required />
            </div>
            <div className="field">
              <label>Slug (optional — derived from title if blank)</label>
              <input name="slug" className="input mono" placeholder="my-article-slug" />
            </div>
          </div>
          <div className="field">
            <label>Body</label>
            <textarea name="body" className="textarea mono" style={{ minHeight: 220, fontSize: 12.5 }} placeholder={"## Section\nText paragraph.\n\n- bullet\n- bullet"} required />
          </div>
          <div className="flex wrap gap-16 items-center">
            <div className="field">
              <label>Sort order</label>
              <input name="sortOrder" type="number" className="input input-sm mono" defaultValue={50} style={{ width: 90 }} />
            </div>
            <label className="flex items-center gap-8 small">
              <input type="checkbox" name="published" defaultChecked /> Published
            </label>
            <button type="submit" className="btn btn-lime">
              Create post
            </button>
          </div>
        </div>
      </form>

      <h2 className="h3" style={{ marginBottom: 10, fontSize: 19 }}>
        Other pages
      </h2>
      <div className="admin-card" style={{ padding: 0, overflowX: "auto" }}>
        <table className="admin-table">
          <thead>
            <tr>
              <th>Title</th>
              <th>Slug</th>
              <th>Type</th>
              <th>Published</th>
              <th>Updated</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {others.map((p) => (
              <tr key={p.id}>
                <td>
                  <strong>{p.title}</strong>
                </td>
                <td className="mono small">/{p.slug}</td>
                <td>
                  <span className="badge">{p.type}</span>
                </td>
                <td>
                  <span className={`badge ${p.published ? "badge-success" : "badge"}`}>{p.published ? "yes" : "no"}</span>
                </td>
                <td className="small">{format_datetime(p.updatedAt)}</td>
                <td>
                  <a href={`/admin/legal?id=${p.id}`} className="btn btn-ghost btn-sm">
                    Edit
                  </a>
                </td>
              </tr>
            ))}
            {others.length === 0 && (
              <tr>
                <td colSpan={6} className="muted">
                  No pages.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
