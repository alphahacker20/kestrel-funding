import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { require_user, site_url } from "@/lib/auth";
import { get_settings, setting_number } from "@/lib/settings";
import { format_usd, format_datetime } from "@/lib/format";
import { CopyButton } from "@/components/CopyButton";
import { AffiliatePayoutForm } from "@/components/AffiliatePayoutForm";
import { IconArrowRight, IconGift, IconUsers, IconWallet } from "@/components/Icons";

export const metadata: Metadata = {
  title: "Affiliate Dashboard",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AffiliateDashboardPage() {
  const user = await require_user();
  const affiliate = await prisma.affiliate.findUnique({ where: { userId: user.id } });
  if (!affiliate) redirect("/affiliates#apply");

  const [settings, referrals, commissions, payouts] = await Promise.all([
    get_settings(),
    prisma.referral.findMany({
      where: { affiliateId: affiliate.id },
      orderBy: { createdAt: "desc" },
      include: { referredUser: { select: { email: true, name: true, createdAt: true } }, commissions: true },
    }),
    prisma.commission.findMany({
      where: { affiliateId: affiliate.id },
      orderBy: { createdAt: "desc" },
      include: { referral: { include: { referredUser: { select: { email: true } } } }, order: { select: { code: true } } },
    }),
    prisma.affiliatePayout.findMany({ where: { affiliateId: affiliate.id }, orderBy: { requestedAt: "desc" } }),
  ]);

  const now = Date.now();
  const min_withdrawal = setting_number(settings, "affiliate_min_withdrawal_cents", 10000);
  const unclaimed = (c: { amount: number; claimedCents: number }) => Math.max(0, c.amount - c.claimedCents);
  const available_cents = commissions
    .filter((c) => (c.status === "pending" || c.status === "available") && c.availableAt.getTime() <= now)
    .reduce((s, c) => s + unclaimed(c), 0);
  const pending_cents = commissions
    .filter((c) => (c.status === "pending" || c.status === "available") && c.availableAt.getTime() > now)
    .reduce((s, c) => s + unclaimed(c), 0);
  const paid_out = payouts.filter((p) => p.status === "paid").reduce((s, p) => s + p.amount, 0);
  const lifetime_cents = commissions.filter((c) => c.status !== "rejected").reduce((s, c) => s + c.amount, 0);

  const ref_link = `${site_url("")}/r/${affiliate.code}`;
  const direct_link = `${site_url("")}/?ref=${affiliate.code}`;
  const discount = settings.affiliate_discount_code;

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <div className="breadcrumb">
            <a href="/">Home</a> <span>/</span> <a href="/affiliates">Affiliates</a> <span>/</span> <span>Dashboard</span>
          </div>
          <div className="flex wrap gap-12 items-center" style={{ marginTop: 14 }}>
            <h1 style={{ margin: 0 }}>Partner dashboard</h1>
            <span className={`badge ${affiliate.approved ? "badge-success" : "badge-warning"}`}>
              {affiliate.approved ? "Approved" : "Pending approval"}
            </span>
            <span className="badge badge-lime">Tier {affiliate.tier}</span>
          </div>
          <p>
            Signed in as {user.email}. First-purchase commission {affiliate.commissionRate / 100}% · lifetime{" "}
            {affiliate.lifetimeRate / 100}% · referral cookie 7 days.
          </p>
        </div>
      </section>

      <section className="section-tight">
        <div className="container">
          {!affiliate.approved && (
            <div className="status-banner warning" style={{ marginBottom: 20 }}>
              <IconGift size={20} />
              <div>
                <strong>Your application is being reviewed.</strong> Your link and code are already live and tracking clicks
                and signups. Commissions accrue immediately and withdrawals unlock once an admin approves your account.
              </div>
            </div>
          )}

          <div className="stat-grid">
            <div className="stat-card">
              <div className="k">Link clicks</div>
              <div className="v">{affiliate.clicks.toLocaleString("en-US")}</div>
              <div className="s">Attributed signups: {referrals.length}</div>
            </div>
            <div className="stat-card">
              <div className="k">Available to withdraw</div>
              <div className="v lime">{format_usd(available_cents)}</div>
              <div className="s">Cleared past the 7-day refund window</div>
            </div>
            <div className="stat-card">
              <div className="k">Pending commissions</div>
              <div className="v">{format_usd(pending_cents)}</div>
              <div className="s">Clearing within 7 days of a paid order</div>
            </div>
            <div className="stat-card">
              <div className="k">Lifetime commissions</div>
              <div className="v">{format_usd(lifetime_cents)}</div>
              <div className="s">Paid out to date: {format_usd(paid_out)}</div>
            </div>
          </div>

          <div className="detail-grid" style={{ gridTemplateColumns: "minmax(0, 1fr) 380px" }}>
            <div style={{ display: "grid", gap: 18 }}>
              {/* Links */}
              <div className="panel">
                <div className="panel-title">Your referral links</div>
                <div className="field">
                  <span className="label">Short link (redirects to home with tracking)</span>
                  <div className="flex gap-8 wrap items-center">
                    <div className="input mono" style={{ flex: 1, minWidth: 220, overflow: "hidden", textOverflow: "ellipsis" }}>
                      {ref_link}
                    </div>
                    <CopyButton value={ref_link} label="Copy link" />
                  </div>
                </div>
                <div className="field mt-12">
                  <span className="label">Direct link (any page, append ref)</span>
                  <div className="flex gap-8 wrap items-center">
                    <div className="input mono" style={{ flex: 1, minWidth: 220, overflow: "hidden", textOverflow: "ellipsis" }}>
                      {direct_link}
                    </div>
                    <CopyButton value={direct_link} label="Copy link" />
                  </div>
                </div>
                <div className="divider" />
                <div className="flex wrap gap-12 items-center justify-between">
                  <div>
                    <div className="label">Your code</div>
                    <div className="mono lime" style={{ fontSize: 22, fontWeight: 700 }}>
                      {affiliate.code}
                    </div>
                  </div>
                  <div>
                    <div className="label">Referred-trader promo code</div>
                    <div className="mono" style={{ fontSize: 18, fontWeight: 700 }}>
                      {discount}
                    </div>
                  </div>
                  <CopyButton value={discount} label="Copy code" />
                </div>
                <p className="tiny muted mt-12">
                  How attribution works: a visitor who lands on your link gets a 7-day first-party cookie. When they sign in
                  (magic link) within those 7 days, they are attributed to you once. The first paid order pays first-purchase
                  commission; every later paid order pays lifetime commission.
                </p>
              </div>

              {/* Commissions */}
              <div className="panel">
                <div className="panel-title">
                  <IconWallet size={17} style={{ color: "var(--accent-lime)" }} /> Commission history
                </div>
                {commissions.length === 0 ? (
                  <div className="empty-state" style={{ padding: "28px 16px" }}>
                    No commissions yet. Share your link — commissions appear here when a referred trader&apos;s order is paid.
                  </div>
                ) : (
                  <div className="table-wrap" style={{ border: 0 }}>
                    <table className="table">
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Trader</th>
                          <th>Order</th>
                          <th>Kind</th>
                          <th>Status</th>
                          <th className="num">Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {commissions.map((c) => {
                          const avail_now = (c.status === "pending" || c.status === "available") && c.availableAt.getTime() <= now;
                          const label = c.status === "paid" ? "paid" : c.status === "rejected" ? "rejected" : avail_now ? "available" : "pending";
                          return (
                            <tr key={c.id}>
                              <td>{format_datetime(c.createdAt)}</td>
                              <td className="small">{c.referral.referredUser.email}</td>
                              <td className="mono small">{c.order.code}</td>
                              <td>
                                <span className="badge">{c.kind === "first_purchase" ? "first purchase" : "lifetime"}</span>
                              </td>
                              <td>
                                <span className={`badge ${label === "paid" ? "badge-success" : label === "rejected" ? "badge-danger" : label === "available" ? "badge-lime" : "badge-warning"}`}>
                                  {label}
                                </span>
                                {label === "pending" && <div className="tiny muted">clears {format_datetime(c.availableAt)}</div>}
                                {label !== "paid" && label !== "rejected" && c.claimedCents > 0 && (
                                  <div className="tiny muted">{format_usd(c.claimedCents)} claimed · {format_usd(c.amount - c.claimedCents)} open</div>
                                )}
                              </td>
                              <td className="num">{format_usd(c.amount)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Referrals */}
              <div className="panel">
                <div className="panel-title">
                  <IconUsers size={17} style={{ color: "var(--accent-lime)" }} /> Referred traders ({referrals.length})
                </div>
                {referrals.length === 0 ? (
                  <p className="small muted">No signups attributed yet.</p>
                ) : (
                  <div className="table-wrap" style={{ border: 0 }}>
                    <table className="table">
                      <thead>
                        <tr>
                          <th>Trader</th>
                          <th>Joined</th>
                          <th>Attribution expires</th>
                          <th className="num">Orders paid</th>
                        </tr>
                      </thead>
                      <tbody>
                        {referrals.map((r) => (
                          <tr key={r.id}>
                            <td>{r.referredUser.email}</td>
                            <td>{format_datetime(r.createdAt)}</td>
                            <td>{format_datetime(r.attributionExpiresAt)}</td>
                            <td className="num">{r.commissions.length}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            {/* Right column */}
            <div style={{ display: "grid", gap: 16, alignContent: "start" }}>
              <div className="panel">
                <div className="panel-title">Request a withdrawal</div>
                <AffiliatePayoutForm availableCents={available_cents} minCents={min_withdrawal} defaultWallet={affiliate.walletAddress ?? settings.refund_wallet_address} />
                <p className="tiny muted mt-12">
                  Payout runs: the 7th and 22nd of each month (UTC). Minimum ${(min_withdrawal / 100).toFixed(0)}, no payout
                  fees, USDT TRC20 only.
                </p>
              </div>

              <div className="panel">
                <div className="panel-title">Withdrawal history</div>
                {payouts.length === 0 ? (
                  <p className="small muted">No withdrawals requested yet.</p>
                ) : (
                  <div style={{ display: "grid", gap: 10 }}>
                    {payouts.map((p) => (
                      <div key={p.id} className="flex justify-between items-center gap-8" style={{ fontSize: 13 }}>
                        <div>
                          <div className="mono">{format_usd(p.amount)}</div>
                          <div className="tiny muted">{format_datetime(p.requestedAt)}</div>
                        </div>
                        <div style={{ textAlign: "right" }}>
                          <span className={`badge ${p.status === "paid" ? "badge-success" : p.status === "rejected" ? "badge-danger" : "badge-warning"}`}>{p.status}</span>
                          {p.txHash && <div className="tiny muted mono" style={{ maxWidth: 130, overflow: "hidden", textOverflow: "ellipsis" }}>{p.txHash}</div>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="panel">
                <div className="panel-title">Your rates</div>
                <div className="rule-line">
                  <span className="k">First purchase</span>
                  <span className="v lime">{affiliate.commissionRate / 100}%</span>
                </div>
                <div className="rule-line">
                  <span className="k">Lifetime (later orders)</span>
                  <span className="v lime">{affiliate.lifetimeRate / 100}%</span>
                </div>
                <div className="rule-line">
                  <span className="k">Tier</span>
                  <span className="v">{affiliate.tier}</span>
                </div>
                <div className="rule-line">
                  <span className="k">Refund window hold</span>
                  <span className="v">7 days</span>
                </div>
                <div className="rule-line">
                  <span className="k">Payout dates</span>
                  <span className="v">7th &amp; 22nd</span>
                </div>
              </div>

              <a href="/dashboard" className="btn btn-ghost btn-block">
                Trader dashboard <IconArrowRight size={14} />
              </a>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
