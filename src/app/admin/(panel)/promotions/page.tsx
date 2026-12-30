import { prisma } from "@/lib/db";
import { format_usd } from "@/lib/format";
import { delete_promotion_action, save_promotion_action, toggle_promotion_action } from "../actions";

export const dynamic = "force-dynamic";

function to_local_input(d: Date | null): string {
  if (!d) return "";
  return d.toISOString().slice(0, 16);
}

function parse_ids(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw) as unknown;
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export default async function AdminPromotionsPage() {
  const [promos, programs, addons] = await Promise.all([
    prisma.promotion.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }] }),
    prisma.program.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, name: true, slug: true } }),
    prisma.addon.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
  ]);
  const slug_by_id = new Map(programs.map((p) => [p.id, p.slug]));
  const addon_by_id = new Map(addons.map((a) => [a.id, a.name]));
  const now = Date.now();

  function value_label(p: (typeof promos)[number]): string {
    if (p.type === "percent") return `${p.value}% off`;
    if (p.type === "fixed") return `${format_usd(p.value)} off`;
    return `Free ${p.addonId ? (addon_by_id.get(p.addonId) ?? "add-on") : "add-on"}`;
  }
  function state_label(p: (typeof promos)[number]): { text: string; cls: string } {
    if (!p.active) return { text: "Inactive", cls: "badge" };
    if (p.endsAt && p.endsAt.getTime() < now) return { text: "Expired", cls: "badge-danger" };
    if (p.startsAt && p.startsAt.getTime() > now) return { text: "Scheduled", cls: "badge-blue" };
    if (p.maxUses != null && p.usedCount >= p.maxUses) return { text: "Used up", cls: "badge-warning" };
    return { text: "Live", cls: "badge-success" };
  }

  return (
    <>
      <div className="admin-topbar">
        <div>
          <h1>Promotions</h1>
          <p className="small muted">
            {promos.length} promo codes. Type <span className="mono">percent</span>, <span className="mono">fixed</span> or{" "}
            <span className="mono">free_addon</span>. Percent values are whole numbers (30 = 30%).
          </p>
        </div>
      </div>

      {promos.map((p) => {
        const state = state_label(p);
        const applies = parse_ids(p.appliesToProgramIds).map((id) => slug_by_id.get(id)).filter(Boolean) as string[];
        const excluded = parse_ids(p.excludedProgramIds).map((id) => slug_by_id.get(id)).filter(Boolean) as string[];
        return (
          <details key={p.id} className="admin-card mb-24" style={{ padding: 0 }}>
            <summary
              style={{
                display: "flex",
                gap: 12,
                alignItems: "center",
                justifyContent: "space-between",
                padding: "14px 18px",
                cursor: "pointer",
                flexWrap: "wrap",
              }}
            >
              <div className="flex items-center gap-12 wrap">
                <span className="order-code lime" style={{ fontSize: 16 }}>
                  {p.code}
                </span>
                <span className="badge">{value_label(p)}</span>
                <span className={`badge ${state.cls}`}>{state.text}</span>
                {p.label && <span className="small muted">{p.label}</span>}
              </div>
              <div className="flex items-center gap-12 small muted wrap">
                <span>
                  Used {p.usedCount}
                  {p.maxUses != null ? ` / ${p.maxUses}` : ""}
                </span>
                {p.minSpend > 0 && <span>Min {format_usd(p.minSpend)}</span>}
                {p.endsAt && <span>Ends {p.endsAt.toISOString().slice(0, 10)}</span>}
                <span>Edit ▾</span>
              </div>
            </summary>
            <div style={{ borderTop: "1px solid var(--border-subtle)", padding: 18 }}>
              <form action={save_promotion_action} className="form-stack">
                <input type="hidden" name="promoId" value={p.id} />
                <div className="form-grid-3">
                  <div className="field">
                    <label>Code</label>
                    <input name="code" className="input mono" defaultValue={p.code} required />
                  </div>
                  <div className="field">
                    <label>Type</label>
                    <select name="type" className="select" defaultValue={p.type}>
                      <option value="percent">percent</option>
                      <option value="fixed">fixed (USD)</option>
                      <option value="free_addon">free_addon</option>
                    </select>
                  </div>
                  <div className="field">
                    <label>Value (% or USD; 0 for free_addon)</label>
                    <input name="value" className="input mono" defaultValue={p.type === "fixed" ? (p.value / 100).toFixed(2) : p.value} />
                  </div>
                </div>
                <div className="form-grid-3">
                  <div className="field">
                    <label>Free add-on (for free_addon)</label>
                    <select name="addonId" className="select" defaultValue={p.addonId ?? ""}>
                      <option value="">— none —</option>
                      {addons.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label>Label (internal / banner note)</label>
                    <input name="label" className="input" defaultValue={p.label ?? ""} />
                  </div>
                  <div className="field">
                    <label>Sort order</label>
                    <input name="sortOrder" type="number" className="input mono" defaultValue={p.sortOrder} />
                  </div>
                </div>
                <div className="form-grid-3">
                  <div className="field">
                    <label>Applies to program slugs (comma separated, blank = all)</label>
                    <input name="appliesToSlugs" className="input mono" defaultValue={applies.join(", ")} placeholder="instant-funding-pro, instant-funding-lite" />
                  </div>
                  <div className="field">
                    <label>Excluded program slugs</label>
                    <input name="excludedSlugs" className="input mono" defaultValue={excluded.join(", ")} placeholder="if-evolve" />
                  </div>
                  <div className="field">
                    <label>Min spend (USD)</label>
                    <input name="minSpend" className="input mono" defaultValue={(p.minSpend / 100).toFixed(2)} />
                  </div>
                </div>
                <div className="form-grid-3">
                  <div className="field">
                    <label>Max uses (blank = unlimited)</label>
                    <input name="maxUses" type="number" className="input mono" defaultValue={p.maxUses ?? ""} />
                  </div>
                  <div className="field">
                    <label>Per-user limit</label>
                    <input name="perUserLimit" type="number" className="input mono" defaultValue={p.perUserLimit} />
                  </div>
                  <div className="field">
                    <label>Used count (read-only)</label>
                    <input className="input mono" value={p.usedCount} readOnly disabled />
                  </div>
                </div>
                <div className="form-grid">
                  <div className="field">
                    <label>Starts at (UTC)</label>
                    <input name="startsAt" type="datetime-local" className="input mono" defaultValue={to_local_input(p.startsAt)} />
                  </div>
                  <div className="field">
                    <label>Ends at (UTC)</label>
                    <input name="endsAt" type="datetime-local" className="input mono" defaultValue={to_local_input(p.endsAt)} />
                  </div>
                </div>
                <div className="flex wrap gap-16 items-center">
                  <label className="flex items-center gap-8 small">
                    <input type="checkbox" name="active" defaultChecked={p.active} /> Active
                  </label>
                  <button type="submit" className="btn btn-lime btn-sm">
                    Save promotion
                  </button>
                </div>
              </form>
              <div className="flex gap-8 mt-12 wrap">
                <form action={toggle_promotion_action}>
                  <input type="hidden" name="promoId" value={p.id} />
                  <button type="submit" className="btn btn-ghost btn-sm">
                    {p.active ? "Deactivate" : "Activate"}
                  </button>
                </form>
                <form action={delete_promotion_action}>
                  <input type="hidden" name="promoId" value={p.id} />
                  <button type="submit" className="btn btn-danger btn-sm">
                    Delete permanently
                  </button>
                </form>
              </div>
              <p className="tiny muted mt-12">
                Program slugs: <span className="mono">{programs.map((x) => x.slug).join(", ")}</span>
              </p>
            </div>
          </details>
        );
      })}

      <form action={save_promotion_action} className="admin-card">
        <h2 className="h3" style={{ marginBottom: 14 }}>
          New promotion
        </h2>
        <div className="form-stack">
          <div className="form-grid-3">
            <div className="field">
              <label>Code</label>
              <input name="code" className="input mono" placeholder="SPRING25" required />
            </div>
            <div className="field">
              <label>Type</label>
              <select name="type" className="select" defaultValue="percent">
                <option value="percent">percent</option>
                <option value="fixed">fixed (USD)</option>
                <option value="free_addon">free_addon</option>
              </select>
            </div>
            <div className="field">
              <label>Value (% or USD; 0 for free_addon)</label>
              <input name="value" className="input mono" placeholder="25" />
            </div>
          </div>
          <div className="form-grid-3">
            <div className="field">
              <label>Free add-on</label>
              <select name="addonId" className="select" defaultValue="">
                <option value="">— none —</option>
                {addons.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Label (optional)</label>
              <input name="label" className="input" />
            </div>
            <div className="field">
              <label>Sort order</label>
              <input name="sortOrder" type="number" className="input mono" defaultValue={50} />
            </div>
          </div>
          <div className="form-grid-3">
            <div className="field">
              <label>Applies to slugs (blank = all)</label>
              <input name="appliesToSlugs" className="input mono" />
            </div>
            <div className="field">
              <label>Excluded slugs</label>
              <input name="excludedSlugs" className="input mono" placeholder="if-evolve" />
            </div>
            <div className="field">
              <label>Min spend (USD)</label>
              <input name="minSpend" className="input mono" defaultValue="0" />
            </div>
          </div>
          <div className="form-grid-3">
            <div className="field">
              <label>Max uses (blank = unlimited)</label>
              <input name="maxUses" type="number" className="input mono" />
            </div>
            <div className="field">
              <label>Per-user limit</label>
              <input name="perUserLimit" type="number" className="input mono" defaultValue={1} />
            </div>
            <div className="field">
              <label>Active</label>
              <label className="flex items-center gap-8 small" style={{ paddingTop: 9 }}>
                <input type="checkbox" name="active" defaultChecked /> Live immediately
              </label>
            </div>
          </div>
          <div className="form-grid">
            <div className="field">
              <label>Starts at (UTC, optional)</label>
              <input name="startsAt" type="datetime-local" className="input mono" />
            </div>
            <div className="field">
              <label>Ends at (UTC, optional)</label>
              <input name="endsAt" type="datetime-local" className="input mono" />
            </div>
          </div>
          <div>
            <button type="submit" className="btn btn-lime">
              Create promotion
            </button>
          </div>
        </div>
      </form>
    </>
  );
}
