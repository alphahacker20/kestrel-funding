import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { format_money } from "@/lib/format";
import { add_size_action, delete_size_action, update_program_action, update_size_action } from "../../actions";

export const dynamic = "force-dynamic";

export default async function AdminProgramEditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [program, addons] = await Promise.all([
    prisma.program.findUnique({
      where: { id },
      include: { sizes: { orderBy: [{ currency: "asc" }, { sortOrder: "asc" }] }, addons: true },
    }),
    prisma.addon.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);
  if (!program) notFound();

  const eligible = new Set(program.addons.map((a) => a.addonId));
  let pretty_rules = program.rulesJson;
  try {
    pretty_rules = JSON.stringify(JSON.parse(program.rulesJson), null, 2);
  } catch {
    /* leave raw */
  }

  return (
    <>
      <div className="admin-topbar">
        <div>
          <div className="breadcrumb" style={{ marginBottom: 8 }}>
            <a href="/admin/programs">Programs</a> <span>/</span> <span>{program.name}</span>
          </div>
          <h1>{program.name}</h1>
          <p className="small muted">
            slug <span className="mono">{program.slug}</span> · {program.sizes.length} sizes · {program.addons.length} add-ons
          </p>
        </div>
        <a href={`/programs/${program.slug}`} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm">
          View on site ↗
        </a>
      </div>

      <form action={update_program_action} className="admin-card mb-24">
        <input type="hidden" name="programId" value={program.id} />
        <h2 className="h3" style={{ marginBottom: 14 }}>
          Program details
        </h2>
        <div className="form-grid-3">
          <div className="field">
            <label>Name</label>
            <input name="name" className="input" defaultValue={program.name} required />
          </div>
          <div className="field">
            <label>Alias (optional)</label>
            <input name="alias" className="input" defaultValue={program.alias ?? ""} />
          </div>
          <div className="field">
            <label>Sort order</label>
            <input name="sortOrder" className="input mono" type="number" defaultValue={program.sortOrder} />
          </div>
        </div>
        <div className="field mt-12">
          <label>Description</label>
          <textarea name="description" className="textarea" style={{ minHeight: 70 }} defaultValue={program.description} />
        </div>
        <div className="flex wrap gap-24 items-center mt-12">
          <label className="flex items-center gap-8 small">
            <input type="checkbox" name="isActive" defaultChecked={program.isActive} /> Active (visible on site)
          </label>
        </div>

        <div className="divider" />
        <div className="label" style={{ marginBottom: 8 }}>
          Add-on eligibility
        </div>
        <div className="flex wrap gap-12">
          {addons.map((a) => (
            <label key={a.id} className="flex items-center gap-8 small" style={{ padding: "6px 10px", border: "1px solid var(--border-subtle)", borderRadius: 8 }}>
              <input type="checkbox" name="addonIds" value={a.id} defaultChecked={eligible.has(a.id)} /> {a.name}
            </label>
          ))}
        </div>

        <div className="divider" />
        <div className="field">
          <label>Rules JSON (typed ProgramRules — validated on save)</label>
          <textarea name="rulesJson" className="textarea mono" style={{ minHeight: 360, fontSize: 12.5 }} defaultValue={pretty_rules} spellCheck={false} />
        </div>
        <div className="flex gap-12 items-center mt-16">
          <button type="submit" className="btn btn-lime">
            Save program
          </button>
          <span className="tiny muted">Invalid JSON is ignored and the previous rules are kept.</span>
        </div>
      </form>

      <div className="admin-card mb-24">
        <h2 className="h3" style={{ marginBottom: 14 }}>
          Account sizes & pricing
        </h2>
        <div style={{ overflowX: "auto" }}>
          <table className="admin-table">
            <thead>
              <tr>
                <th>Label</th>
                <th>Currency</th>
                <th>Raw size</th>
                <th>Price</th>
                <th>Activation</th>
                <th>Sort</th>
                <th>Active</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {program.sizes.map((s) => (
                <tr key={s.id}>
                  <td>
                    <form id={`size-${s.id}`} action={update_size_action} className="inline-form">
                      <input type="hidden" name="sizeId" value={s.id} />
                      <input name="label" className="input input-sm" defaultValue={s.label} style={{ width: 92 }} />
                    </form>
                  </td>
                  <td>
                    <span className="badge">{s.currency}</span>
                  </td>
                  <td className="mono small">{s.size.toLocaleString("en-US")}</td>
                  <td>
                    <input form={`size-${s.id}`} name="price" className="input input-sm mono" defaultValue={(s.price / 100).toFixed(2)} style={{ width: 96 }} />
                    <div className="tiny muted">{format_money(s.price, s.currency)}</div>
                  </td>
                  <td>
                    <input form={`size-${s.id}`} name="activationPrice" className="input input-sm mono" defaultValue={s.activationPrice != null ? (s.activationPrice / 100).toFixed(2) : ""} placeholder="—" style={{ width: 86 }} />
                  </td>
                  <td>
                    <input form={`size-${s.id}`} name="sortOrder" className="input input-sm mono" type="number" defaultValue={s.sortOrder} style={{ width: 64 }} />
                  </td>
                  <td>
                    <input form={`size-${s.id}`} type="checkbox" name="isActive" defaultChecked={s.isActive} />
                  </td>
                  <td>
                    <div className="row-actions">
                      <button form={`size-${s.id}`} type="submit" className="btn btn-lime btn-sm">
                        Save
                      </button>
                      <form action={delete_size_action}>
                        <input type="hidden" name="sizeId" value={s.id} />
                        <button type="submit" className="btn btn-danger btn-sm">
                          {s.isActive ? "Remove" : "Inactive"}
                        </button>
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
              {program.sizes.length === 0 && (
                <tr>
                  <td colSpan={8} className="muted">
                    No sizes yet — add one below.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <form action={add_size_action} className="admin-card">
        <input type="hidden" name="programId" value={program.id} />
        <h2 className="h3" style={{ marginBottom: 14 }}>
          Add a new size
        </h2>
        <div className="form-grid-3" style={{ gridTemplateColumns: "repeat(6, 1fr)" }}>
          <div className="field">
            <label>Label</label>
            <input name="label" className="input input-sm" placeholder="$15k" />
          </div>
          <div className="field">
            <label>Raw size (account units)</label>
            <input name="size" className="input input-sm mono" type="number" placeholder="15000" required />
          </div>
          <div className="field">
            <label>Currency</label>
            <select name="currency" className="select input-sm" defaultValue="USD">
              <option value="USD">USD</option>
              <option value="ZAR">ZAR</option>
            </select>
          </div>
          <div className="field">
            <label>Price (account currency)</label>
            <input name="price" className="input input-sm mono" placeholder="199.00" required />
          </div>
          <div className="field">
            <label>Activation (optional)</label>
            <input name="activationPrice" className="input input-sm mono" placeholder="—" />
          </div>
          <div className="field">
            <label>Sort</label>
            <input name="sortOrder" className="input input-sm mono" type="number" defaultValue={99} />
          </div>
        </div>
        <div className="mt-16">
          <button type="submit" className="btn btn-lime">
            Add size
          </button>
          <span className="tiny muted" style={{ marginLeft: 12 }}>
            For ZAR sizes enter the raw account size (e.g. 80000 for R80,000) and price in rand (e.g. 2500.00).
          </span>
        </div>
      </form>
    </>
  );
}
