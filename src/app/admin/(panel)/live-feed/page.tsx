import { prisma } from "@/lib/db";
import { get_live_feed_data } from "@/lib/catalog";
import { LiveFeed } from "@/components/LiveFeed";
import { format_usd } from "@/lib/format";
import { add_seed_action, delete_seed_action, toggle_seed_action, update_feed_settings_action } from "../actions";

export const dynamic = "force-dynamic";

const EVENT_TYPES = ["purchase", "payout_received", "challenge_passed", "payout_requested"];

export default async function AdminLiveFeedPage() {
  const [feed_data, seeds, setting, programs, sizes] = await Promise.all([
    get_live_feed_data(),
    prisma.liveFeedSeed.findMany({
      orderBy: [{ createdAt: "desc" }],
      include: { program: { select: { name: true } }, accountSize: { select: { label: true } } },
      take: 200,
    }),
    prisma.liveFeedSetting.findUnique({ where: { id: 1 } }),
    prisma.program.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
    prisma.accountSize.findMany({
      orderBy: [{ programId: "asc" }, { sortOrder: "asc" }],
      select: { id: true, programId: true, label: true },
    }),
  ]);

  const current = setting ?? { enabled: true, rotationMinSeconds: 3, rotationMaxSeconds: 8, maxVisibleEntries: 1 };
  const active_count = seeds.filter((s) => s.isActive).length;
  const sizes_by_program = new Map<string, { id: string; label: string }[]>();
  for (const s of sizes) {
    const arr = sizes_by_program.get(s.programId) ?? [];
    arr.push({ id: s.id, label: s.label });
    sizes_by_program.set(s.programId, arr);
  }

  return (
    <>
      <div className="admin-topbar">
        <div>
          <h1>Live users feed</h1>
          <p className="small muted">
            {seeds.length} seeds · {active_count} active. The feed shows seeded social-proof entries, weighted randomly. Shown in the
            home hero, program pages and the ticker.
          </p>
        </div>
      </div>

      <div className="admin-card mb-24">
        <h2 className="h3" style={{ marginBottom: 12 }}>
          Preview
        </h2>
        {feed_data.seeds.length > 0 ? (
          <LiveFeed items={feed_data.seeds} setting={feed_data.setting} variant="inline" />
        ) : (
          <p className="small muted">No active seeds — the feed is hidden on the site.</p>
        )}
        <form action={update_feed_settings_action} className="mt-16">
          <div className="form-grid" style={{ gridTemplateColumns: "repeat(4, 1fr)", alignItems: "end" }}>
            <div className="field">
              <label>Enabled</label>
              <label className="flex items-center gap-8 small" style={{ paddingTop: 6 }}>
                <input type="checkbox" name="enabled" defaultChecked={current.enabled} /> Show feed on site
              </label>
            </div>
            <div className="field">
              <label>Rotation min (seconds)</label>
              <input name="rotationMinSeconds" type="number" className="input mono" defaultValue={current.rotationMinSeconds} min={2} />
            </div>
            <div className="field">
              <label>Rotation max (seconds)</label>
              <input name="rotationMaxSeconds" type="number" className="input mono" defaultValue={current.rotationMaxSeconds} min={3} />
            </div>
            <div className="field">
              <label>Sidebar visible entries</label>
              <input name="maxVisibleEntries" type="number" className="input mono" defaultValue={current.maxVisibleEntries} min={1} />
            </div>
          </div>
          <div className="mt-12">
            <button type="submit" className="btn btn-lime btn-sm">
              Save feed settings
            </button>
          </div>
        </form>
      </div>

      <form action={add_seed_action} className="admin-card mb-24">
        <h2 className="h3" style={{ marginBottom: 12 }}>
          Add a feed entry
        </h2>
        <div className="form-grid-3">
          <div className="field">
            <label>First name</label>
            <input name="firstName" className="input input-sm" placeholder="Daniel" required />
          </div>
          <div className="field">
            <label>Last initial</label>
            <input name="lastInitial" className="input input-sm" maxLength={1} placeholder="K" required />
          </div>
          <div className="field">
            <label>Country</label>
            <input name="country" className="input input-sm" placeholder="United Kingdom" required />
          </div>
        </div>
        <div className="form-grid-3 mt-12">
          <div className="field">
            <label>Country code (ISO-2)</label>
            <input name="countryCode" className="input input-sm mono" maxLength={2} placeholder="GB" required />
          </div>
          <div className="field">
            <label>Event type</label>
            <select name="eventType" className="select input-sm" defaultValue="purchase">
              {EVENT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Payout amount USD (optional)</label>
            <input name="payoutAmountUsd" className="input input-sm mono" placeholder="4820" />
          </div>
        </div>
        <div className="form-grid-3 mt-12">
          <div className="field">
            <label>Program</label>
            <select name="programId" className="select input-sm" required defaultValue="">
              <option value="" disabled>
                Choose program
              </option>
              {programs.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Account size (optional)</label>
            <select name="accountSizeId" className="select input-sm" defaultValue="">
              <option value="">— none —</option>
              {programs.map((p) => (
                <optgroup key={p.id} label={p.name}>
                  {(sizes_by_program.get(p.id) ?? []).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Weight (higher = more frequent)</label>
            <input name="weight" type="number" className="input input-sm mono" defaultValue={1} min={1} />
          </div>
        </div>
        <div className="mt-12">
          <button type="submit" className="btn btn-lime btn-sm">
            Add entry
          </button>
        </div>
      </form>

      <div className="admin-card" style={{ padding: 0, overflowX: "auto" }}>
        <table className="admin-table">
          <thead>
            <tr>
              <th>Person</th>
              <th>Country</th>
              <th>Event</th>
              <th>Program / size</th>
              <th className="num">Payout</th>
              <th className="num">Weight</th>
              <th>Active</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {seeds.map((s) => (
              <tr key={s.id} style={{ opacity: s.isActive ? 1 : 0.5 }}>
                <td className="small">
                  {s.firstName} {s.lastInitial}.
                </td>
                <td className="small">
                  {s.country} <span className="mono tiny muted">{s.countryCode}</span>
                </td>
                <td>
                  <span className="badge">{s.eventType}</span>
                </td>
                <td className="small">
                  {s.program.name}
                  {s.accountSize && <div className="tiny muted">{s.accountSize.label}</div>}
                </td>
                <td className="num">{s.payoutAmountUsd != null ? format_usd(s.payoutAmountUsd) : "—"}</td>
                <td className="num">{s.weight}</td>
                <td>
                  <span className={`badge ${s.isActive ? "badge-success" : "badge"}`}>{s.isActive ? "active" : "hidden"}</span>
                </td>
                <td>
                  <div className="row-actions">
                    <form action={toggle_seed_action}>
                      <input type="hidden" name="seedId" value={s.id} />
                      <button type="submit" className="btn btn-ghost btn-sm">
                        {s.isActive ? "Hide" : "Show"}
                      </button>
                    </form>
                    <form action={delete_seed_action}>
                      <input type="hidden" name="seedId" value={s.id} />
                      <button type="submit" className="btn btn-danger btn-sm">
                        Delete
                      </button>
                    </form>
                  </div>
                </td>
              </tr>
            ))}
            {seeds.length === 0 && (
              <tr>
                <td colSpan={8} className="muted">
                  No feed entries. Add one above.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
