import { prisma } from "@/lib/db";
import { delete_faq_action, save_faq_action } from "../actions";

export const dynamic = "force-dynamic";

const CATEGORIES = ["general", "payouts", "rules", "platforms", "buying", "account", "affiliate"];

export default async function AdminFaqPage() {
  const items = await prisma.faqItem.findMany({ orderBy: [{ category: "asc" }, { sortOrder: "asc" }, { id: "asc" }] });

  return (
    <>
      <div className="admin-topbar">
        <div>
          <h1>FAQ</h1>
          <p className="small muted">
            {items.length} questions across {new Set(items.map((i) => i.category)).size} categories. Shown on the home page accordion
            (first items) and the help centre category pages.
          </p>
        </div>
        <a href="/help" className="btn btn-ghost btn-sm" target="_blank" rel="noopener noreferrer">
          View help centre ↗
        </a>
      </div>

      {CATEGORIES.map((cat) => {
        const rows = items.filter((i) => i.category === cat);
        return (
          <section className="admin-section" key={cat}>
            <h2 className="h3" style={{ fontSize: 18, marginBottom: 8 }}>
              {cat} <span className="tiny muted">({rows.length})</span>
            </h2>
            <div style={{ display: "grid", gap: 10 }}>
              {rows.map((f) => (
                <details key={f.id} className="admin-card">
                  <summary style={{ cursor: "pointer", display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                    <span>
                      <strong>{f.question}</strong>
                    </span>
                    <span className="small muted">
                      sort {f.sortOrder} ·{" "}
                      <span className={`badge ${f.published ? "badge-success" : "badge"}`}>{f.published ? "published" : "hidden"}</span>
                    </span>
                  </summary>
                  <form action={save_faq_action} className="form-stack mt-16">
                    <input type="hidden" name="faqId" value={f.id} />
                    <div className="field">
                      <label>Question</label>
                      <input name="question" className="input" defaultValue={f.question} required />
                    </div>
                    <div className="field">
                      <label>Answer</label>
                      <textarea name="answer" className="textarea" style={{ minHeight: 90 }} defaultValue={f.answer} required />
                    </div>
                    <div className="flex flex-wrap gap-12 items-end wrap">
                      <div className="field">
                        <label>Category</label>
                        <select name="category" className="select input-sm" defaultValue={f.category}>
                          {CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="field">
                        <label>Sort</label>
                        <input name="sortOrder" type="number" className="input input-sm mono" defaultValue={f.sortOrder} style={{ width: 80 }} />
                      </div>
                      <label className="flex items-center gap-8 small">
                        <input type="checkbox" name="published" defaultChecked={f.published} /> Published
                      </label>
                      <button type="submit" className="btn btn-lime btn-sm">
                        Save
                      </button>
                    </div>
                  </form>
                  <form action={delete_faq_action} className="mt-12">
                    <input type="hidden" name="faqId" value={f.id} />
                    <button type="submit" className="btn btn-danger btn-sm">
                      Delete question
                    </button>
                  </form>
                </details>
              ))}
              {rows.length === 0 && <p className="small muted">No questions in this category.</p>}
            </div>
          </section>
        );
      })}

      <form action={save_faq_action} className="admin-card">
        <h2 className="h3" style={{ marginBottom: 12 }}>
          New FAQ item
        </h2>
        <div className="form-stack">
          <div className="field">
            <label>Question</label>
            <input name="question" className="input" placeholder="How fast are accounts provisioned?" required />
          </div>
          <div className="field">
            <label>Answer</label>
            <textarea name="answer" className="textarea" style={{ minHeight: 90 }} required />
          </div>
          <div className="flex flex-wrap gap-12 items-end wrap">
            <div className="field">
              <label>Category</label>
              <select name="category" className="select input-sm" defaultValue="general">
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Sort</label>
              <input name="sortOrder" type="number" className="input input-sm mono" defaultValue={99} style={{ width: 80 }} />
            </div>
            <label className="flex items-center gap-8 small">
              <input type="checkbox" name="published" defaultChecked /> Published
            </label>
            <button type="submit" className="btn btn-lime">
              Add question
            </button>
          </div>
        </div>
      </form>
    </>
  );
}
