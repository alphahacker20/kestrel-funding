import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { decrypt_secret } from "@/lib/crypto";
import { evaluate_trading_account } from "@/lib/trading";
import { format_money, format_datetime } from "@/lib/format";
import { CopyButton } from "@/components/CopyButton";
import {
  account_status_action,
  add_equity_event_action,
  regenerate_password_action,
  update_account_action,
} from "../../actions";

export const dynamic = "force-dynamic";

export default async function AdminAccountDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const account = await prisma.tradingAccount.findUnique({
    where: { id },
    include: {
      user: { select: { id: true, email: true, name: true } },
      program: { select: { name: true, slug: true } },
      order: { select: { id: true, code: true, total: true } },
      events: { orderBy: { createdAt: "desc" }, take: 60 },
      payouts: { orderBy: { requestedAt: "desc" } },
    },
  });
  if (!account) notFound();

  let password_plain = "";
  try {
    password_plain = decrypt_secret(account.passwordEncrypted);
  } catch {
    password_plain = "(decryption failed)";
  }
  const ev = evaluate_trading_account(account);
  const currency = account.currency;
  const pnl = account.currentBalance - account.startingBalance;

  return (
    <>
      <div className="admin-topbar">
        <div>
          <div className="breadcrumb" style={{ marginBottom: 8 }}>
            <a href="/admin/accounts">Trading accounts</a> <span>/</span> <span className="mono">{account.login}</span>
          </div>
          <h1>
            {account.program.name} <span className="lime">{account.accountSizeLabel}</span>
          </h1>
          <p className="small muted">
            {account.user.email} · order{" "}
            <a href={`/admin/orders/${account.order.id}`} className="btn-link">
              {account.order.code}
            </a>{" "}
            · opened {format_datetime(account.createdAt)}
          </p>
        </div>
        <span
          className={`badge ${account.status === "active" ? "badge-success" : account.status === "breached" ? "badge-danger" : account.status === "passed" ? "badge-blue" : "badge-warning"}`}
          style={{ fontSize: 13, padding: "8px 14px" }}
        >
          {account.status} · {account.phase}
        </span>
      </div>

      <div className="stat-grid">
        <div className="stat-card">
          <div className="k">Balance</div>
          <div className="v">{format_money(account.currentBalance, currency)}</div>
          <div className="s">
            Start {format_money(account.startingBalance, currency)} · PnL{" "}
            <span style={{ color: pnl >= 0 ? "var(--success)" : "var(--danger)" }}>
              {pnl >= 0 ? "+" : ""}
              {format_money(pnl, currency)}
            </span>
          </div>
        </div>
        <div className="stat-card">
          <div className="k">Equity</div>
          <div className="v">{format_money(account.equity, currency)}</div>
          <div className="s">Highest {format_money(account.highestBalance, currency)}</div>
        </div>
        <div className="stat-card">
          <div className="k">Trading days</div>
          <div className="v">{account.tradingDays}</div>
          <div className="s">First trade {account.firstTradeAt ? format_datetime(account.firstTradeAt) : "—"}</div>
        </div>
        <div className="stat-card">
          <div className="k">Rules engine</div>
          <div className="v" style={{ fontSize: 18 }}>
            {ev ? (ev.evaluation.breach ? "BREACH" : ev.evaluation.payoutEligible ? "ELIGIBLE" : ev.evaluation.passed ? "PASSED" : "OK") : "N/A"}
          </div>
          <div className="s">{ev ? ev.evaluation.payoutReason : "Rules snapshot invalid"}</div>
        </div>
      </div>

      <div className="detail-grid" style={{ gridTemplateColumns: "minmax(0, 1.05fr) minmax(0, 0.95fr)" }}>
        <div style={{ display: "grid", gap: 18 }}>
          {/* Credentials */}
          <div className="admin-card">
            <h2 className="h3" style={{ marginBottom: 12 }}>
              Credentials (decrypted · admin only)
            </h2>
            <dl className="kv">
              <dt>Platform</dt>
              <dd>{account.platform}</dd>
              <dt>Server</dt>
              <dd className="mono">{account.server}</dd>
              <dt>Login</dt>
              <dd>
                <span className="mono" style={{ fontWeight: 600 }}>
                  {account.login}
                </span>{" "}
                <CopyButton value={account.login} label="Copy" />
              </dd>
              <dt>Password</dt>
              <dd>
                <span className="mono" style={{ fontWeight: 600 }}>
                  {password_plain}
                </span>{" "}
                <CopyButton value={password_plain} label="Copy" />
              </dd>
              <dt>Rules snapshot</dt>
              <dd>
                <details>
                  <summary className="btn-link small" style={{ cursor: "pointer" }}>
                    View JSON
                  </summary>
                  <pre className="code-block mt-8" style={{ maxHeight: 220 }}>
                    {account.rulesSnapshot}
                  </pre>
                </details>
              </dd>
              {account.breachReason && (
                <>
                  <dt>Breach reason</dt>
                  <dd className="danger">{account.breachReason}</dd>
                </>
              )}
            </dl>
            <div className="flex gap-8 wrap mt-16">
              <form action={regenerate_password_action}>
                <input type="hidden" name="accountId" value={account.id} />
                <button type="submit" className="btn btn-ghost btn-sm">
                  Rotate password
                </button>
              </form>
              <a href={`/dashboard/accounts/${account.id}`} className="btn btn-ghost btn-sm" target="_blank" rel="noopener noreferrer">
                Open trader view ↗
              </a>
            </div>
          </div>

          {/* Manual override */}
          <form action={update_account_action} className="admin-card">
            <h2 className="h3" style={{ marginBottom: 12 }}>
              Manual desk override
            </h2>
            <input type="hidden" name="accountId" value={account.id} />
            <div className="form-grid-3">
              <div className="field">
                <label>Balance ({currency})</label>
                <input name="currentBalance" className="input mono" defaultValue={(account.currentBalance / 100).toFixed(2)} />
              </div>
              <div className="field">
                <label>Equity ({currency})</label>
                <input name="equity" className="input mono" defaultValue={(account.equity / 100).toFixed(2)} />
              </div>
              <div className="field">
                <label>Highest balance</label>
                <input name="highestBalance" className="input mono" defaultValue={(account.highestBalance / 100).toFixed(2)} />
              </div>
            </div>
            <div className="form-grid-3 mt-12">
              <div className="field">
                <label>Status</label>
                <select name="status" className="select" defaultValue={account.status}>
                  {["provisioning", "active", "passed", "breached", "closed"].map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Phase</label>
                <select name="phase" className="select" defaultValue={account.phase}>
                  {["funded", "challenge", "phase1", "phase2"].map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Trading days</label>
                <input name="tradingDays" type="number" className="input mono" defaultValue={account.tradingDays} />
              </div>
            </div>
            <div className="field mt-12">
              <label>Breach reason (optional — used when status is breached)</label>
              <input name="breachReason" className="input" defaultValue={account.breachReason ?? ""} />
            </div>
            <p className="tiny muted mt-8">
              Closed PnL is recomputed as balance − starting balance ({format_money(account.startingBalance, currency)}). Best-day
              and daily metrics are derived by the rules engine.
            </p>
            <div className="mt-12">
              <button type="submit" className="btn btn-lime btn-sm">
                Save override
              </button>
            </div>
          </form>

          {/* Equity event */}
          <form action={add_equity_event_action} className="admin-card">
            <h2 className="h3" style={{ marginBottom: 12 }}>
              Log an equity snapshot (simulated trade day)
            </h2>
            <input type="hidden" name="accountId" value={account.id} />
            <div className="form-grid-3">
              <div className="field">
                <label>Equity</label>
                <input name="equity" className="input mono" placeholder={(account.equity / 100).toFixed(2)} required />
              </div>
              <div className="field">
                <label>Closed balance (optional)</label>
                <input name="balance" className="input mono" placeholder="same as equity" />
              </div>
              <div className="field" style={{ alignSelf: "end" }}>
                <button type="submit" className="btn btn-lime">
                  Add snapshot
                </button>
              </div>
            </div>
            <p className="tiny muted mt-8">
              Updates equity, balance, highest balance, trading days (+1), closed PnL and appends an equity event for the trader&apos;s
              chart.
            </p>
          </form>

          {/* Events */}
          <div className="admin-card">
            <h2 className="h3" style={{ marginBottom: 12 }}>
              Events ({account.events.length})
            </h2>
            <div className="event-list" style={{ maxHeight: 420, overflowY: "auto" }}>
              {account.events.map((e) => (
                <div key={e.id} className={`event-item type-${e.type}`}>
                  <span className="event-dot" />
                  <div>
                    <div className="event-text">
                      <span className="badge" style={{ marginRight: 6 }}>
                        {e.type}
                      </span>
                      {e.message}
                    </div>
                    <div className="event-time">{format_datetime(e.createdAt)}</div>
                  </div>
                </div>
              ))}
              {account.events.length === 0 && <p className="small muted">No events yet.</p>}
            </div>
          </div>
        </div>

        <div style={{ display: "grid", gap: 16, alignContent: "start" }}>
          <div className="admin-card">
            <h2 className="h3" style={{ marginBottom: 12 }}>
              Rapid status actions
            </h2>
            <div className="form-stack">
              <form action={account_status_action} className="form-stack" style={{ gap: 8 }}>
                <input type="hidden" name="accountId" value={account.id} />
                <input type="hidden" name="action" value="breach" />
                <input name="reason" className="input input-sm" placeholder="Breach reason" />
                <button type="submit" className="btn btn-danger btn-sm">
                  Mark breached
                </button>
              </form>
              <div className="flex gap-8 wrap">
                <form action={account_status_action}>
                  <input type="hidden" name="accountId" value={account.id} />
                  <input type="hidden" name="action" value="pass" />
                  <button type="submit" className="btn btn-ghost btn-sm">
                    Mark passed / advance phase
                  </button>
                </form>
                <form action={account_status_action}>
                  <input type="hidden" name="accountId" value={account.id} />
                  <input type="hidden" name="action" value="activate" />
                  <button type="submit" className="btn btn-ghost btn-sm">
                    Reactivate
                  </button>
                </form>
                <form action={account_status_action}>
                  <input type="hidden" name="accountId" value={account.id} />
                  <input type="hidden" name="action" value="reset" />
                  <button type="submit" className="btn btn-ghost btn-sm">
                    Reset to starting balance
                  </button>
                </form>
              </div>
            </div>
          </div>

          <div className="admin-card">
            <h2 className="h3" style={{ marginBottom: 12 }}>
              Payouts on this account
            </h2>
            {account.payouts.length === 0 ? (
              <p className="small muted">No payouts requested.</p>
            ) : (
              <div style={{ display: "grid", gap: 10 }}>
                {account.payouts.map((p) => (
                  <div key={p.id} className="flex justify-between items-center gap-8" style={{ fontSize: 13 }}>
                    <div>
                      <div className="mono">{format_money(p.amount, "USD")}</div>
                      <div className="tiny muted">{format_datetime(p.requestedAt)}</div>
                    </div>
                    <span className={`badge ${p.status === "paid" ? "badge-success" : p.status === "rejected" ? "badge-danger" : "badge-warning"}`}>{p.status}</span>
                  </div>
                ))}
                <a href="/admin/payouts" className="btn btn-ghost btn-sm mt-8">
                  Manage payouts
                </a>
              </div>
            )}
          </div>

          <a href="/admin/accounts" className="btn btn-ghost btn-block">
            ← Back to accounts
          </a>
        </div>
      </div>
    </>
  );
}
