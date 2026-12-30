import { prisma } from "@/lib/db";
import { parse_rules } from "@/lib/catalog";
import { format_usd } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function AdminProgramsPage() {
  const programs = await prisma.program.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: {
      sizes: true,
      addons: true,
      _count: { select: { orders: true, accounts: true } },
    },
  });

  return (
    <>
      <div className="admin-topbar">
        <div>
          <h1>Programs</h1>
          <p className="small muted">{programs.length} programs · edit pricing, rules JSON and add-on eligibility per program.</p>
        </div>
        <a href="/admin/sizes" className="btn btn-ghost btn-sm">
          All account sizes
        </a>
      </div>

      <div className="admin-card" style={{ padding: 0, overflowX: "auto" }}>
        <table className="admin-table">
          <thead>
            <tr>
              <th>Program</th>
              <th>Slug</th>
              <th>Family</th>
              <th className="num">Sizes</th>
              <th className="num">From</th>
              <th className="num">Add-ons</th>
              <th className="num">Orders</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {programs.map((p) => {
              const rules = parse_rules(p.rulesJson);
              const usd = p.sizes.filter((s) => s.isActive && s.currency === "USD").sort((a, b) => a.price - b.price);
              const first = usd[0];
              return (
                <tr key={p.id}>
                  <td>
                    <strong>{p.name}</strong>
                    {p.alias && <div className="tiny muted">{p.alias}</div>}
                  </td>
                  <td className="mono small">{p.slug}</td>
                  <td>
                    <span className="badge">{rules?.family ?? "invalid"}</span>
                  </td>
                  <td className="num">{p.sizes.filter((s) => s.isActive).length}</td>
                  <td className="num">{first ? format_usd(first.price) : "—"}</td>
                  <td className="num">{p.addons.length}</td>
                  <td className="num">
                    {p._count.orders}
                    <div className="tiny muted">{p._count.accounts} accounts</div>
                  </td>
                  <td>
                    <span className={`badge ${p.isActive ? "badge-success" : "badge-danger"}`}>{p.isActive ? "Active" : "Hidden"}</span>
                  </td>
                  <td>
                    <a href={`/admin/programs/${p.id}`} className="btn btn-ghost btn-sm">
                      Edit
                    </a>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
