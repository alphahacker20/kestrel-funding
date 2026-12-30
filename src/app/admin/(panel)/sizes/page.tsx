import { prisma } from "@/lib/db";
import { format_money } from "@/lib/format";
import { delete_size_action, update_size_action } from "../actions";

export const dynamic = "force-dynamic";

export default async function AdminSizesPage() {
  const [programs, sizes] = await Promise.all([
    prisma.program.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true, slug: true } }),
    prisma.accountSize.findMany({
      orderBy: [{ programId: "asc" }, { currency: "asc" }, { sortOrder: "asc" }, { size: "asc" }],
      include: { program: { select: { name: true, slug: true } }, _count: { select: { orders: true } } },
    }),
  ]);

  const active_count = sizes.filter((s) => s.isActive).length;

  return (
    <>
      <div className="admin-topbar">
        <div>
          <h1>Account sizes</h1>
          <p className="small muted">
            {sizes.length} sizes across {programs.length} programs · {active_count} active. Prices are entered in the account
            currency (ZAR sizes are converted to USD at the live <span className="mono">zar_per_usd</span> setting at checkout).
          </p>
        </div>
        <a href="/admin/programs" className="btn btn-ghost btn-sm">
          Programs
        </a>
      </div>

      {programs.map((p) => {
        const rows = sizes.filter((s) => s.programId === p.id);
        return (
          <section className="admin-section" key={p.id}>
            <div className="flex justify-between items-center gap-12 wrap" style={{ marginBottom: 8 }}>
              <h2 className="h3" style={{ fontSize: 18 }}>
                {p.name} <span className="mono tiny muted">/{p.slug}</span>
              </h2>
              <a href={`/admin/programs/${p.id}`} className="btn-link small">
                Edit program &amp; add sizes →
              </a>
            </div>
            <div className="admin-card" style={{ padding: 0, overflowX: "auto" }}>
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Label</th>
                    <th>Currency</th>
                    <th className="num">Raw size</th>
                    <th>Price</th>
                    <th>Activation</th>
                    <th className="num">Sort</th>
                    <th>Active</th>
                    <th className="num">Orders</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((s) => (
                    <tr key={s.id}>
                      <td>
                        <form id={`sz-${s.id}`} action={update_size_action}>
                          <input type="hidden" name="sizeId" value={s.id} />
                          <input name="label" className="input input-sm" defaultValue={s.label} style={{ width: 88 }} aria-label="Label" />
                        </form>
                      </td>
                      <td>
                        <span className={`badge ${s.currency === "ZAR" ? "badge-blue" : ""}`}>{s.currency}</span>
                      </td>
                      <td className="num">{s.size.toLocaleString("en-US")}</td>
                      <td>
                        <div className="flex items-center gap-8">
                          <input
                            form={`sz-${s.id}`}
                            name="price"
                            className="input input-sm mono"
                            defaultValue={(s.price / 100).toFixed(2)}
                            style={{ width: 92 }}
                            aria-label="Price"
                          />
                          <span className="tiny muted nowrap">{format_money(s.price, s.currency)}</span>
                        </div>
                      </td>
                      <td>
                        <input
                          form={`sz-${s.id}`}
                          name="activationPrice"
                          className="input input-sm mono"
                          defaultValue={s.activationPrice != null ? (s.activationPrice / 100).toFixed(2) : ""}
                          placeholder="—"
                          style={{ width: 80 }}
                          aria-label="Activation price"
                        />
                      </td>
                      <td className="num">
                        <input
                          form={`sz-${s.id}`}
                          name="sortOrder"
                          type="number"
                          className="input input-sm mono"
                          defaultValue={s.sortOrder}
                          style={{ width: 62 }}
                          aria-label="Sort order"
                        />
                      </td>
                      <td>
                        <input form={`sz-${s.id}`} type="checkbox" name="isActive" defaultChecked={s.isActive} aria-label="Active" />
                      </td>
                      <td className="num">{s._count.orders}</td>
                      <td>
                        <div className="row-actions">
                          <button form={`sz-${s.id}`} type="submit" className="btn btn-lime btn-sm">
                            Save
                          </button>
                          <form action={delete_size_action}>
                            <input type="hidden" name="sizeId" value={s.id} />
                            <button type="submit" className="btn btn-danger btn-sm">
                              {s._count.orders > 0 ? "Disable" : "Delete"}
                            </button>
                          </form>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {rows.length === 0 && (
                    <tr>
                      <td colSpan={9} className="muted">
                        No sizes for this program yet.{" "}
                        <a href={`/admin/programs/${p.id}`} className="btn-link">
                          Add one
                        </a>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}
    </>
  );
}
