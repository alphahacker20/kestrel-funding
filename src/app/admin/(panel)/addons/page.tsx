import { prisma } from "@/lib/db";
import { format_usd } from "@/lib/format";
import { delete_addon_action, save_addon_action } from "../actions";

export const dynamic = "force-dynamic";

export default async function AdminAddonsPage() {
  const addons = await prisma.addon.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { programs: { include: { program: { select: { name: true } } } } },
  });

  return (
    <>
      <div className="admin-topbar">
        <div>
          <h1>Add-ons</h1>
          <p className="small muted">
            {addons.length} add-ons · {addons.filter((a) => a.isActive).length} active. Add-ons are multiplied by order quantity
            and attached to programs from each program&apos;s edit page.
          </p>
        </div>
      </div>

      <div className="admin-card mb-24" style={{ padding: 0, overflowX: "auto" }}>
        <table className="admin-table">
          <thead>
            <tr>
              <th>Name &amp; description</th>
              <th>Price (USD)</th>
              <th className="num">Sort</th>
              <th>Active</th>
              <th>Available on</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {addons.map((a) => (
              <tr key={a.id}>
                <td style={{ minWidth: 280 }}>
                  <form id={`ad-${a.id}`} action={save_addon_action} className="form-stack" style={{ gap: 6 }}>
                    <input type="hidden" name="addonId" value={a.id} />
                    <input name="name" className="input input-sm" defaultValue={a.name} aria-label="Add-on name" required />
                    <textarea name="description" className="textarea" style={{ minHeight: 54, fontSize: 12.5 }} defaultValue={a.description} aria-label="Description" />
                  </form>
                </td>
                <td>
                  <input
                    form={`ad-${a.id}`}
                    name="price"
                    className="input input-sm mono"
                    defaultValue={(a.price / 100).toFixed(2)}
                    style={{ width: 86 }}
                    aria-label="Price"
                  />
                  <div className="tiny muted">{format_usd(a.price)}</div>
                </td>
                <td className="num">
                  <input
                    form={`ad-${a.id}`}
                    name="sortOrder"
                    type="number"
                    className="input input-sm mono"
                    defaultValue={a.sortOrder}
                    style={{ width: 62 }}
                    aria-label="Sort"
                  />
                </td>
                <td>
                  <input form={`ad-${a.id}`} type="checkbox" name="isActive" defaultChecked={a.isActive} aria-label="Active" />
                </td>
                <td className="small muted" style={{ maxWidth: 260 }}>
                  {a.programs.length ? a.programs.map((p) => p.program.name).join(", ") : "No programs yet"}
                </td>
                <td>
                  <div className="row-actions">
                    <button form={`ad-${a.id}`} type="submit" className="btn btn-lime btn-sm">
                      Save
                    </button>
                    <form action={delete_addon_action}>
                      <input type="hidden" name="addonId" value={a.id} />
                      <button type="submit" className="btn btn-danger btn-sm">
                        Disable
                      </button>
                    </form>
                  </div>
                </td>
              </tr>
            ))}
            {addons.length === 0 && (
              <tr>
                <td colSpan={6} className="muted">
                  No add-ons yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <form action={save_addon_action} className="admin-card">
        <h2 className="h3" style={{ marginBottom: 14 }}>
          New add-on
        </h2>
        <div className="form-grid-3">
          <div className="field">
            <label>Name</label>
            <input name="name" className="input" placeholder="e.g. EA Robot Bundle" required />
          </div>
          <div className="field">
            <label>Price (USD)</label>
            <input name="price" className="input mono" placeholder="49.00" required />
          </div>
          <div className="field">
            <label>Sort order</label>
            <input name="sortOrder" type="number" className="input mono" defaultValue={50} />
          </div>
        </div>
        <div className="field mt-12">
          <label>Description</label>
          <textarea name="description" className="textarea" style={{ minHeight: 70 }} placeholder="Shown on the program page and in the purchase widget." />
        </div>
        <label className="flex items-center gap-8 small mt-12">
          <input type="checkbox" name="isActive" defaultChecked /> Active immediately
        </label>
        <div className="mt-16">
          <button type="submit" className="btn btn-lime">
            Create add-on
          </button>
        </div>
      </form>
    </>
  );
}
