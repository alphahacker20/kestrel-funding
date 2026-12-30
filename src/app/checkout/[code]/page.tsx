import type { Metadata } from "next";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { prisma } from "@/lib/db";
import { get_settings, setting_number } from "@/lib/settings";
import { format_money, format_datetime } from "@/lib/format";
import { CopyButton } from "@/components/CopyButton";
import { Countdown, RenewButton, TxForm } from "@/components/CheckoutActions";
import { IconArrowRight, IconCheck, IconClock, IconShield, IconWallet } from "@/components/Icons";

export const metadata: Metadata = {
  title: "Complete your payment",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

function parse_ids(raw: string): string[] {
  try {
    const v = JSON.parse(raw) as unknown;
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export default async function CheckoutPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const order = await prisma.order.findUnique({
    where: { code: code.toUpperCase() },
    include: { program: true, accountSize: true },
  });
  if (!order) notFound();

  const settings = await get_settings();
  const addon_ids = parse_ids(order.addonIds);
  const addons = addon_ids.length
    ? await prisma.addon.findMany({ where: { id: { in: addon_ids } } })
    : [];
  const qr_data_url = await QRCode.toDataURL(order.walletAddress, {
    margin: 1,
    width: 168,
    color: { dark: "#050A12", light: "#FFFFFF" },
  });
  const expiry_minutes = setting_number(settings, "order_expiry_minutes", 30);
  const expired = order.status === "awaiting_payment" && order.expiresAt.getTime() < Date.now();
  const platform_label = order.platform === "MT5" ? "MetaTrader 5" : order.platform;

  return (
    <section className="section">
      <div className="container">
        <div className="flex wrap justify-between items-center gap-12 mb-24">
          <div>
            <div className="breadcrumb">
              <a href="/">Home</a> <span>/</span> <a href="/pricing">Pricing</a> <span>/</span> <span>Checkout</span>
            </div>
            <h1 style={{ fontSize: "clamp(28px, 3.6vw, 40px)", marginTop: 10 }}>
              {order.status === "paid"
                ? "Payment confirmed"
                : order.status === "rejected"
                  ? "Order could not be confirmed"
                  : "Complete your payment"}
            </h1>
          </div>
          <div style={{ textAlign: "right" }}>
            <div className="label">Order code</div>
            <div className="order-code" style={{ fontSize: 20 }} data-testid="order-code">
              {order.code}
            </div>
          </div>
        </div>

        <div className="checkout-grid">
          <div style={{ display: "grid", gap: 18 }}>
            {/* STATUS PANELS */}
            {order.status === "paid" && (
              <div className="status-banner success">
                <IconCheck size={20} />
                <div>
                  <strong>Payment verified on {format_datetime(order.paidAt)}.</strong> Your trading account has been
                  provisioned and the credentials were emailed to {order.email}.
                </div>
              </div>
            )}
            {order.status === "rejected" && (
              <div className="status-banner danger">
                <IconShield size={20} />
                <div>
                  <strong>This payment could not be verified.</strong> {order.adminNote ?? "Contact support with your transaction hash."} You can
                  create a new order from the pricing page at any time.
                </div>
              </div>
            )}

            {order.status === "awaiting_payment" && expired && (
              <>
                <div className="status-banner warning">
                  <IconClock size={20} />
                  <div>
                    <strong>This payment window has expired.</strong> The rate and promo code on this order are locked to it.
                    Renewing opens a fresh {expiry_minutes}-minute window with a new order code and the same configuration.
                  </div>
                </div>
                <div className="panel">
                  <RenewButton code={order.code} />
                </div>
              </>
            )}

            {order.status === "awaiting_payment" && !expired && (
              <div className="panel">
                <div className="flex justify-between items-center gap-12 wrap">
                  <span className="label flex items-center gap-8">
                    <IconWallet size={15} style={{ color: "var(--accent-lime)" }} /> Send exactly
                  </span>
                  <span className="flex items-center gap-8 small muted">
                    <IconClock size={14} /> Window closes in <Countdown expiresAt={order.expiresAt.getTime()} />
                  </span>
                </div>
                <div className="flex items-end gap-12 wrap" style={{ marginTop: 6 }}>
                  <div className="pay-amount" data-testid="pay-amount">
                    {format_money(order.amountDueUsdt, "USD").replace("$", "")} <small>USDT</small>
                  </div>
                  <span className="badge badge-lime">TRC20 · Tron network</span>
                </div>
                <p className="small muted mt-8">
                  Amount due equals {format_money(order.total, "USD")} (1 USDT = $1.00). Send on the <strong>Tron (TRC20)</strong>{" "}
                  network only — any other network or coin will not be credited.
                </p>

                <div className="wallet-box">
                  <div className="qr-shell">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={qr_data_url} alt="USDT TRC20 deposit wallet QR code" width={168} height={168} />
                  </div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div className="label" style={{ marginBottom: 6 }}>
                      USDT TRC20 wallet address
                    </div>
                    <div className="wallet-address" data-testid="wallet-address">
                      {order.walletAddress}
                    </div>
                    <div className="flex wrap gap-8 mt-12">
                      <CopyButton value={order.walletAddress} label="Copy address" />
                      <CopyButton
                        value={(order.amountDueUsdt / 100).toFixed(2)}
                        label="Copy amount"
                      />
                    </div>
                  </div>
                </div>

                <div className="divider" />

                <ol className="pay-steps">
                  <li className="pay-step">
                    Open your wallet or exchange (Binance, OKX, Bybit, Trust Wallet…) and choose <strong>Withdraw → USDT</strong>.
                  </li>
                  <li className="pay-step">
                    Pick the <strong>TRC20 (Tron)</strong> network. The address starts with <span className="mono">T</span>.
                  </li>
                  <li className="pay-step">
                    Send exactly <strong>{format_money(order.amountDueUsdt, "USD")}</strong> to the address above.
                  </li>
                  <li className="pay-step">
                    Copy the transaction hash (TXID) from your wallet and paste it below. We verify on-chain and activate your
                    account.
                  </li>
                </ol>

                <TxForm code={order.code} />
              </div>
            )}

            {order.status === "payment_submitted" && (
              <div className="status-banner warning">
                <IconClock size={20} />
                <div>
                  <strong>Transaction submitted — awaiting manual verification.</strong> We are checking your transaction
                  on-chain. This usually takes minutes during support hours. When confirmed, your credentials are emailed to{" "}
                  {order.email} and appear on your dashboard.
                  <div className="mt-12">
                    <span className="label">Submitted TX hash</span>
                    <div className="code-block mt-8" style={{ marginTop: 6 }} data-testid="submitted-tx">
                      {order.txHash}
                    </div>
                  </div>
                  <div className="flex wrap gap-12 mt-16">
                    <a href="/contact" className="btn btn-ghost btn-sm">
                      Contact support
                    </a>
                    <a href="/login" className="btn btn-lime btn-sm">
                      Trader login <IconArrowRight size={13} />
                    </a>
                  </div>
                </div>
              </div>
            )}

            {/* ORDER DETAILS */}
            <div className="panel">
              <div className="panel-title">Order summary</div>
              <div className="rule-line">
                <span className="k">Program</span>
                <span className="v">
                  <a href={`/programs/${order.program.slug}`} className="btn-link">
                    {order.program.name}
                  </a>
                </span>
              </div>
              <div className="rule-line">
                <span className="k">Account size</span>
                <span className="v mono">
                  {order.accountSize?.label ?? "—"} ({order.accountSize?.currency ?? "USD"})
                </span>
              </div>
              <div className="rule-line">
                <span className="k">Quantity</span>
                <span className="v mono">{order.quantity}×</span>
              </div>
              <div className="rule-line">
                <span className="k">Platform</span>
                <span className="v">
                  {platform_label} · {order.accountType === "raw" ? "RAW Spreads" : "Commission Free"}
                </span>
              </div>
              {addons.length > 0 && (
                <div className="rule-line">
                  <span className="k">Add-ons</span>
                  <span className="v">{addons.map((a) => a.name).join(", ")}</span>
                </div>
              )}
              <div className="rule-line">
                <span className="k">Payment method</span>
                <span className="v">USDT TRC20 (only)</span>
              </div>
              <div className="rule-line">
                <span className="k">Payment window</span>
                <span className="v">Until {format_datetime(order.expiresAt)}</span>
              </div>
              <div className="rule-line">
                <span className="k">Account email</span>
                <span className="v">{order.email}</span>
              </div>
            </div>
          </div>

          {/* PRICE BREAKDOWN */}
          <aside style={{ display: "grid", gap: 14 }}>
            <div className="summary-card">
              <div className="summary-head">
                <div>
                  <div className="summary-program">{order.program.name}</div>
                  <div className="summary-sub">
                    {order.accountSize?.label} · {order.quantity}× account{order.quantity > 1 ? "s" : ""}
                  </div>
                </div>
                <span className="badge badge-lime">USD</span>
              </div>
              <div className="summary-lines">
                <div className="summary-line">
                  <span>Base price</span>
                  <span className="val">{format_money(order.subtotal, "USD")}</span>
                </div>
                <div className={`summary-line ${order.quantityDiscount > 0 ? "neg" : "zero"}`}>
                  <span>Quantity discount</span>
                  <span className="val">− {format_money(order.quantityDiscount, "USD")}</span>
                </div>
                <div className={`summary-line ${order.promoDiscount > 0 ? "neg" : "zero"}`}>
                  <span>Promo discount{order.promoCode ? ` (${order.promoCode})` : ""}</span>
                  <span className="val">− {format_money(order.promoDiscount, "USD")}</span>
                </div>
                <div className={`summary-line ${order.addonTotal > 0 ? "" : "zero"}`}>
                  <span>Add-ons</span>
                  <span className="val">+ {format_money(order.addonTotal, "USD")}</span>
                </div>
                <div className="summary-line neg">
                  <span>PlusPoints earned (10%)</span>
                  <span className="val">+ {format_money(order.plusPoints, "USD")} credit</span>
                </div>
              </div>
              <div className="summary-total">
                <span className="label">Total</span>
                <span className="amount">
                  {format_money(order.total, "USD")}
                  <small>≈ {format_money(order.amountDueUsdt, "USD")} in USDT TRC20</small>
                </span>
              </div>
              <ul className="summary-perks">
                <li>
                  <IconCheck size={13} /> Manual on-chain verification — no card, bank or other gateway
                </li>
                <li>
                  <IconCheck size={13} /> Simulated account with fictitious funds
                </li>
                <li>
                  <IconShield size={13} /> Credentials emailed after confirmation
                </li>
              </ul>
            </div>
            <div className="panel">
              <div className="small muted" style={{ lineHeight: 1.65 }}>
                <strong style={{ color: "var(--text-secondary)" }}>Important:</strong> send USDT on TRC20 only. Transfers on
                ERC20, BEP20 or any other chain cannot be recovered. If you send the wrong amount, contact support on Telegram{" "}
                <span className="nowrap">{settings.telegram_username}</span> with your TXID before creating a new order.
              </div>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}
