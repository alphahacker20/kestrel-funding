"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { CatalogData, WidgetAddon, WidgetProgram, WidgetSize } from "@/lib/catalog-types";
import {
  calculateQuote,
  clampQuantity,
  quantityDiscountPct,
  toUsdCents,
  type QuotePromo,
} from "@/lib/pricing";
import { format_money } from "@/lib/format";
import { read_utm, track } from "@/lib/analytics";
import { IconArrowRight, IconCheck, IconShield, IconX } from "./Icons";

type Currency = "USD" | "ZAR";
type Platform = "MT5" | "Match-Trader" | "cTrader";
type AccountType = "commission_free" | "raw";
const PLATFORMS: Platform[] = ["MT5", "Match-Trader", "cTrader"];

interface AppliedPromo {
  code: string;
  quotePromo: QuotePromo;
  message: string;
}

interface Initial {
  currency: Currency;
  programId: string;
  sizeId: string;
  platform: Platform;
  accountType: AccountType;
}

function compute_initial(catalog: CatalogData, preselect?: { programSlug?: string; sizeId?: string }): Initial {
  let currency: Currency = "USD";
  const preselected = preselect?.programSlug ? catalog.programs.find((p) => p.slug === preselect.programSlug) : undefined;
  if (preselected && !preselected.sizes.some((s) => s.currency === "USD") && preselected.sizes.some((s) => s.currency === "ZAR")) {
    currency = "ZAR";
  }
  const pool = catalog.programs.filter((p) => p.sizes.some((s) => s.currency === currency));
  const program = pool.find((p) => p.id === preselected?.id) ?? pool[0] ?? catalog.programs[0];
  const sizes = program.sizes.filter((s) => s.currency === currency);
  const size = sizes.find((s) => s.id === preselect?.sizeId) ?? sizes.find((s) => s.size === 10000) ?? sizes[0];
  const platforms = currency === "ZAR" ? (["MT5"] as Platform[]) : (program.platforms as Platform[]);
  return {
    currency,
    programId: program.id,
    sizeId: size?.id ?? "",
    platform: platforms[0] ?? "MT5",
    accountType: "commission_free",
  };
}

export function BuyChallenge({
  catalog,
  preselect,
}: {
  catalog: CatalogData;
  preselect?: { programSlug?: string; sizeId?: string };
}) {
  const router = useRouter();
  const [init] = useState<Initial>(() => compute_initial(catalog, preselect));

  const [currency, set_currency] = useState<Currency>(init.currency);
  const [programId, set_programId] = useState<string>(init.programId);
  const [sizeId, set_sizeId] = useState<string>(init.sizeId);
  const [platform, set_platform] = useState<Platform>(init.platform);
  const [accountType, set_accountType] = useState<AccountType>(init.accountType);
  const [addonIds, set_addonIds] = useState<string[]>([]);
  const [quantity, set_quantity] = useState<number>(1);
  const [promoInput, set_promoInput] = useState("");
  const [appliedPromo, set_appliedPromo] = useState<AppliedPromo | null>(null);
  const [promoError, set_promoError] = useState("");
  const [promoBusy, set_promoBusy] = useState(false);
  const [email, set_email] = useState("");
  const [error, set_error] = useState("");
  const [submitting, set_submitting] = useState(false);
  const hydrated = useRef(false);

  const programs = useMemo(
    () => catalog.programs.filter((p) => p.sizes.some((s) => s.currency === currency)),
    [catalog.programs, currency],
  );
  const program: WidgetProgram = programs.find((p) => p.id === programId) ?? programs[0];
  const sizes = useMemo(() => (program ? program.sizes.filter((s) => s.currency === currency) : []), [program, currency]);
  const size: WidgetSize | undefined = sizes.find((s) => s.id === sizeId) ?? sizes[0];
  const eligibleAddons: WidgetAddon[] = useMemo(() => {
    if (!program) return [];
    return program.addonIds
      .map((id) => catalog.addons.find((a) => a.id === id))
      .filter((a): a is WidgetAddon => Boolean(a));
  }, [catalog.addons, program]);

  const allowedPlatforms: Platform[] = currency === "ZAR" ? ["MT5"] : ((program?.platforms ?? PLATFORMS) as Platform[]);
  const effPlatform: Platform = allowedPlatforms.includes(platform) ? platform : allowedPlatforms[0] ?? "MT5";

  const baseChargeCents = size ? toUsdCents(size.price, size.currency, catalog.zarPerUsd) : 0;
  const addonChargeCents = eligibleAddons.filter((a) => addonIds.includes(a.id)).reduce((s, a) => s + a.price, 0);
  const quote = calculateQuote({
    baseChargeCents,
    addonChargeCents,
    quantity,
    promo: appliedPromo?.quotePromo ?? null,
  });

  const addonKey = addonIds.filter((id) => eligibleAddons.some((a) => a.id === id)).sort().join(",");

  // Re-validate an applied promo whenever the selection changes under it.
  useEffect(() => {
    if (!hydrated.current) {
      hydrated.current = true;
      return;
    }
    if (!appliedPromo) return;
    const t = setTimeout(() => {
      void validate_promo(appliedPromo.code, true);
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [programId, sizeId, addonKey, quantity, currency]);

  async function validate_promo(code: string, silent = false): Promise<void> {
    const clean = code.trim().toUpperCase();
    if (!clean) {
      set_promoError("Enter a promo code first.");
      return;
    }
    if (!program || !size) return;
    set_promoBusy(true);
    try {
      const res = await fetch("/api/promo", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          code: clean,
          programId: program.id,
          sizeId: size.id,
          platform: effPlatform,
          accountType,
          addonIds: addonIds.filter((id) => program.addonIds.includes(id)),
          quantity,
          email: email.trim() || undefined,
        }),
      });
      const data = (await res.json()) as
        | { ok: true; promo: { code: string; quotePromo: QuotePromo; message: string } }
        | { ok: false; error: string };
      if (data.ok) {
        set_appliedPromo({ code: data.promo.code, quotePromo: data.promo.quotePromo, message: data.promo.message });
        set_promoError("");
        if (!silent) track("apply_promo", { code: data.promo.code, programId: program.id });
      } else {
        set_appliedPromo(null);
        set_promoError(data.error);
        if (silent) set_promoInput(clean);
      }
    } catch {
      if (!silent) set_promoError("Could not validate the code. Try again.");
    } finally {
      set_promoBusy(false);
    }
  }

  function apply_program(prog: WidgetProgram): void {
    set_programId(prog.id);
    const next_sizes = prog.sizes.filter((s) => s.currency === currency);
    set_sizeId(next_sizes.find((s) => s.size === 10000)?.id ?? next_sizes[0]?.id ?? "");
    const allowed = (currency === "ZAR" ? ["MT5"] : prog.platforms) as Platform[];
    if (!allowed.includes(effPlatform)) set_platform(allowed[0] ?? "MT5");
    set_addonIds((prev) => prev.filter((id) => prog.addonIds.includes(id)));
    track("select_program", { program: prog.slug });
  }

  function select_currency(next: Currency): void {
    if (next === currency) return;
    set_currency(next);
    const pool = catalog.programs.filter((p) => p.sizes.some((s) => s.currency === next));
    const prog = pool.find((p) => p.id === programId) ?? pool[0];
    if (prog) {
      set_programId(prog.id);
      const next_sizes = prog.sizes.filter((s) => s.currency === next);
      set_sizeId(next_sizes.find((s) => s.size === 10000)?.id ?? next_sizes[0]?.id ?? "");
      const allowed = (next === "ZAR" ? ["MT5"] : prog.platforms) as Platform[];
      set_platform(allowed[0] ?? "MT5");
      set_addonIds((prev) => prev.filter((id) => prog.addonIds.includes(id)));
    }
    set_appliedPromo(null);
    set_promoError("");
  }

  function toggle_addon(id: string): void {
    set_addonIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function submit(): Promise<void> {
    set_error("");
    if (!program || !size) {
      set_error("Choose a program and account size.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      set_error("Enter your email — we send your account credentials and access link there.");
      return;
    }
    set_submitting(true);
    track("begin_checkout", { programId: program.id, sizeId: size.id, quantity, total: quote.total });
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          programId: program.id,
          sizeId: size.id,
          platform: effPlatform,
          accountType,
          addonIds: addonIds.filter((id) => program.addonIds.includes(id)),
          quantity,
          promoCode: appliedPromo?.code ?? "",
          utm: read_utm(),
        }),
      });
      const data = (await res.json()) as { ok: true; code: string } | { ok: false; error: string };
      if (data.ok) {
        track("order_created", { code: data.code, total: quote.total });
        router.push(`/checkout/${data.code}`);
      } else {
        set_error(data.error);
        set_submitting(false);
      }
    } catch {
      set_error("Network error. Check your connection and try again.");
      set_submitting(false);
    }
  }

  if (!program || !size) {
    return <div className="form-error">No programs are available right now.</div>;
  }

  const qtyPct = quantityDiscountPct(quantity);
  const selectedAddons = eligibleAddons.filter((a) => addonIds.includes(a.id));
  const zarApprox = size.currency === "ZAR" ? baseChargeCents : null;

  return (
    <div className="buy-grid">
      <div className="buy-form">
        {/* 01 — Currency */}
        <div className="buy-block">
          <div className="buy-block-title">
            <span className="buy-label">
              <span className="step-dot">01</span> Account currency
            </span>
            {currency === "ZAR" && <span className="badge badge-lime">MT5 only</span>}
          </div>
          <div className="seg" role="group" aria-label="Account currency">
            {(["USD", "ZAR"] as Currency[]).map((c) => (
              <button key={c} type="button" className={currency === c ? "active" : ""} onClick={() => select_currency(c)} aria-pressed={currency === c}>
                {c === "USD" ? "$ USD" : "R ZAR"}
              </button>
            ))}
          </div>
        </div>

        {/* 02 — Program */}
        <div className="buy-block">
          <div className="buy-block-title">
            <span className="buy-label">
              <span className="step-dot">02</span> Choose your program
            </span>
          </div>
          <select
            className="select"
            aria-label="Program"
            value={program.id}
            onChange={(e) => {
              const next = catalog.programs.find((p) => p.id === e.target.value);
              if (next) apply_program(next);
            }}
          >
            {programs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
                {p.alias ? ` — ${p.alias}` : ""}
              </option>
            ))}
          </select>
          <p className="small muted" style={{ marginTop: 8 }}>
            {program.description}
          </p>
          <a href={`/programs/${program.slug}`} className="btn-link small" style={{ display: "inline-block", marginTop: 8 }}>
            View full rules for {program.name} →
          </a>
        </div>

        {/* 03 — Account size */}
        <div className="buy-block">
          <div className="buy-block-title">
            <span className="buy-label">
              <span className="step-dot">03</span> Account size
            </span>
            <span>{sizes.length} options</span>
          </div>
          <div className="size-grid" role="group" aria-label="Account size">
            {sizes.map((s) => (
              <button
                key={s.id}
                type="button"
                className={`size-chip${s.id === size.id ? " active" : ""}`}
                onClick={() => set_sizeId(s.id)}
                aria-pressed={s.id === size.id}
              >
                <span className="size-name">{s.label}</span>
                <span className="size-price">{format_money(s.price, s.currency)}</span>
                {s.activationPrice != null && <small>+ {format_money(s.activationPrice, s.currency)} activation</small>}
              </button>
            ))}
          </div>
        </div>

        {/* 04 — Platform + account type */}
        <div className="buy-block">
          <div className="buy-block-title">
            <span className="buy-label">
              <span className="step-dot">04</span> Platform & account type
            </span>
          </div>
          <div className="field">
            <span className="label">Platform</span>
            <div className="seg seg-wide" role="group" aria-label="Platform">
              {PLATFORMS.map((p) => {
                const allowed = allowedPlatforms.includes(p);
                return (
                  <button
                    key={p}
                    type="button"
                    className={effPlatform === p ? "active" : ""}
                    disabled={!allowed}
                    onClick={() => set_platform(p)}
                    aria-pressed={effPlatform === p}
                    title={!allowed ? (currency === "ZAR" ? "ZAR accounts are available on MT5 only" : `${p} is not available for this program`) : undefined}
                  >
                    {p === "MT5" ? "MetaTrader 5" : p}
                  </button>
                );
              })}
            </div>
            {currency === "ZAR" && <p className="tiny muted">ZAR accounts trade on MetaTrader 5 only.</p>}
            {currency === "USD" && allowedPlatforms.length < PLATFORMS.length && (
              <p className="tiny muted">{program.name} is available on {allowedPlatforms.join(" and ")}.</p>
            )}
          </div>
          <div className="field" style={{ marginTop: 16 }}>
            <span className="label">Account type</span>
            <div className="seg seg-wide" role="group" aria-label="Account type">
              <button type="button" className={accountType === "commission_free" ? "active" : ""} onClick={() => set_accountType("commission_free")} aria-pressed={accountType === "commission_free"}>
                Commission Free
              </button>
              <button type="button" className={accountType === "raw" ? "active" : ""} onClick={() => set_accountType("raw")} aria-pressed={accountType === "raw"}>
                RAW Spreads
              </button>
            </div>
            <p className="tiny muted">
              {accountType === "commission_free"
                ? "Commission Free: the spread is your only cost."
                : "RAW Spreads: raw interbank spreads plus a per-lot commission."}
            </p>
          </div>
        </div>

        {/* 05 — Add-ons */}
        <div className="buy-block">
          <div className="buy-block-title">
            <span className="buy-label">
              <span className="step-dot">05</span> Add-ons
            </span>
            <span>{eligibleAddons.length} available</span>
          </div>
          {eligibleAddons.length === 0 ? (
            <p className="small muted">No add-ons are offered on this program.</p>
          ) : (
            <div className="checkbox-grid">
              {eligibleAddons.map((a) => {
                const active = addonIds.includes(a.id);
                return (
                  <button key={a.id} type="button" className={`check-tile${active ? " active" : ""}`} onClick={() => toggle_addon(a.id)} aria-pressed={active}>
                    <span className="check-box">{active && <IconCheck size={12} />}</span>
                    <span>
                      <span className="ct-name">{a.name}</span>
                      <span className="ct-desc" style={{ display: "block" }}>{a.description}</span>
                      <span className="ct-price">+ {format_money(a.price, "USD")}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* 06 — Quantity + promo */}
        <div className="buy-block">
          <div className="buy-block-title">
            <span className="buy-label">
              <span className="step-dot">06</span> Quantity & promo code
            </span>
          </div>
          <div className="qty-promo-row">
            <div>
              <span className="label" style={{ display: "block", marginBottom: 6 }}>Accounts</span>
              <div className="qty">
                <button type="button" onClick={() => set_quantity((q) => clampQuantity(q - 1))} disabled={quantity <= 1} aria-label="Decrease quantity">
                  −
                </button>
                <span data-testid="buy-quantity">{quantity}</span>
                <button type="button" onClick={() => set_quantity((q) => clampQuantity(q + 1))} disabled={quantity >= 10} aria-label="Increase quantity">
                  +
                </button>
              </div>
            </div>
            <div>
              <span className="label" style={{ display: "block", marginBottom: 6 }}>Promo code</span>
              {appliedPromo ? (
                <div className="promo-row">
                  <div className="input" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                    <span className="mono" style={{ color: "var(--accent-lime)", fontWeight: 700 }}>{appliedPromo.code}</span>
                    <IconCheck size={15} />
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      set_appliedPromo(null);
                      set_promoInput("");
                      set_promoError("");
                    }}
                  >
                    <IconX size={13} /> Remove
                  </button>
                </div>
              ) : (
                <div className="promo-row">
                  <input
                    className="input"
                    placeholder="e.g. IF35"
                    aria-label="Promo code"
                    value={promoInput}
                    onChange={(e) => set_promoInput(e.target.value.toUpperCase())}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void validate_promo(promoInput);
                      }
                    }}
                  />
                  <button type="button" className="btn btn-ghost" onClick={() => void validate_promo(promoInput)} disabled={promoBusy}>
                    {promoBusy ? "Checking…" : "Apply"}
                  </button>
                </div>
              )}
              {appliedPromo ? (
                <p className="promo-msg ok">{appliedPromo.message}</p>
              ) : promoError ? (
                <p className="promo-msg err">{promoError}</p>
              ) : (
                <p className="tiny muted" style={{ marginTop: 8 }}>
                  Quantity discount {qtyPct}% is applied automatically. One code per order.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Summary */}
      <aside className="buy-summary" aria-label="Order summary">
        <div className="summary-card">
          <div className="summary-head">
            <div>
              <div className="summary-program">{program.name}</div>
              <div className="summary-sub">
                {size.label} · {effPlatform} · {accountType === "raw" ? "RAW Spreads" : "Commission Free"}
              </div>
            </div>
            <span className="badge badge-lime">{currency}</span>
          </div>

          <div className="summary-lines">
            <div className="summary-line">
              <span>Base price × {quantity}</span>
              <span className="val">{format_money(quote.baseSubtotal, "USD")}</span>
            </div>
            {size.currency === "ZAR" && (
              <div className="summary-line">
                <span>List price</span>
                <span className="val">{format_money(size.price * quantity, "ZAR")} → USD</span>
              </div>
            )}
            <div className={`summary-line ${quote.quantityDiscount > 0 ? "neg" : "zero"}`}>
              <span>Quantity discount ({qtyPct}%)</span>
              <span className="val">− {format_money(quote.quantityDiscount, "USD")}</span>
            </div>
            <div className={`summary-line ${quote.promoDiscount > 0 ? "neg" : "zero"}`}>
              <span>Promo discount{appliedPromo ? ` (${appliedPromo.code})` : ""}</span>
              <span className="val">− {format_money(quote.promoDiscount, "USD")}</span>
            </div>
            <div className={`summary-line ${quote.addonTotal > 0 ? "" : "zero"}`}>
              <span>Add-ons{selectedAddons.length > 0 ? ` (${selectedAddons.length})` : ""}</span>
              <span className="val">+ {format_money(quote.addonTotal, "USD")}</span>
            </div>
            <div className="summary-line neg">
              <span>PlusPoints earned (10%)</span>
              <span className="val">+ {format_money(quote.plusPoints, "USD")} credit</span>
            </div>
          </div>

          <div className="summary-total">
            <span className="label">Total due</span>
            <span className="amount" data-testid="buy-total">
              {format_money(quote.total, "USD")}
              <small>USDT · TRC20</small>
            </span>
          </div>

          <ul className="summary-perks">
            <li>
              <IconCheck size={13} /> 1 USDT = $1.00 — pay the exact total in USDT TRC20
            </li>
            <li>
              <IconCheck size={13} /> Manual on-chain verification, then instant provisioning
            </li>
            <li>
              <IconShield size={13} /> Simulated account with fictitious funds
            </li>
          </ul>

          <div className="email-field">
            <label className="label" htmlFor="buy-email">
              Email for your access link
            </label>
            <input
              id="buy-email"
              className="input"
              type="email"
              autoComplete="email"
              placeholder="you@email.com"
              value={email}
              onChange={(e) => set_email(e.target.value)}
            />
          </div>

          {error && <p className="summary-error">{error}</p>}

          <button type="button" className="btn btn-lime btn-lg btn-block" style={{ marginTop: 14 }} onClick={() => void submit()} disabled={submitting} data-testid="buy-submit">
            {submitting ? "Creating order…" : "Pay with USDT TRC20"} <IconArrowRight size={16} />
          </button>
          <p className="summary-note">
            {zarApprox != null && (
              <>
                ZAR list price {format_money(size.price, "ZAR")} is converted at R{catalog.zarPerUsd} = $1 and charged in USD
                (≈ {format_money(zarApprox, "USD")}) before discounts.{" "}
              </>
            )}
            {program.slug === "pass-now-pay-later" && size.activationPrice != null && (
              <>
                Activation fee of {format_money(size.activationPrice, "USD")} is due after you pass, within 29 days.{" "}
              </>
            )}
            USDT TRC20 is the only payment method. No cards, no bank transfers. All accounts are simulated/demo accounts with
            fictitious funds.
          </p>
        </div>
      </aside>
    </div>
  );
}
