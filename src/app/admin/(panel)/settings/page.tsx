import { get_settings } from "@/lib/settings";
import { save_settings_action } from "../actions";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const s = await get_settings();

  return (
    <>
      <div className="admin-topbar">
        <div>
          <h1>Site settings</h1>
          <p className="small muted">Global settings stored in <span className="mono">SiteSetting</span>. Changes revalidate the whole site.</p>
        </div>
      </div>

      <form action={save_settings_action} className="form-stack">
        <div className="admin-card">
          <h2 className="h3" style={{ marginBottom: 14 }}>
            Brand &amp; contact
          </h2>
          <div className="form-grid">
            <div className="field">
              <label>Brand name</label>
              <input name="s_brand_name" className="input" defaultValue={s.brand_name} />
            </div>
            <div className="field">
              <label>Legal entity name</label>
              <input name="s_legal_entity_name" className="input" defaultValue={s.legal_entity_name} />
            </div>
            <div className="field">
              <label>Company number</label>
              <input name="s_company_number" className="input mono" defaultValue={s.company_number} />
            </div>
            <div className="field">
              <label>Registered country</label>
              <input name="s_registered_country" className="input" defaultValue={s.registered_country} />
            </div>
            <div className="field">
              <label>Support email</label>
              <input name="s_support_email" className="input" type="email" defaultValue={s.support_email} />
            </div>
            <div className="field">
              <label>Support hours</label>
              <input name="s_support_hours" className="input" defaultValue={s.support_hours} />
            </div>
            <div className="field">
              <label>Telegram username</label>
              <input name="s_telegram_username" className="input" defaultValue={s.telegram_username} />
            </div>
            <div className="field">
              <label>Telegram link</label>
              <input name="s_telegram_link" className="input mono" defaultValue={s.telegram_link} />
            </div>
          </div>
          <div className="field mt-12">
            <label>Demo / risk disclaimer banner text</label>
            <textarea name="s_demo_banner_text" className="textarea" style={{ minHeight: 80 }} defaultValue={s.demo_banner_text} />
          </div>
        </div>

        <div className="admin-card">
          <h2 className="h3" style={{ marginBottom: 14 }}>
            Payments — USDT TRC20 only
          </h2>
          <div className="form-grid">
            <div className="field">
              <label>Order payment wallet (TRC20)</label>
              <input name="s_usdt_trc20_wallet" className="input mono" defaultValue={s.usdt_trc20_wallet} />
            </div>
            <div className="field">
              <label>Default crypto-refund wallet (TRC20)</label>
              <input name="s_refund_wallet_address" className="input mono" defaultValue={s.refund_wallet_address} />
            </div>
            <div className="field">
              <label>Order expiry (minutes)</label>
              <input name="s_order_expiry_minutes" className="input mono" type="number" defaultValue={s.order_expiry_minutes} />
            </div>
            <div className="field">
              <label>ZAR per USD (for Two-Phase ZAR pricing)</label>
              <input name="s_zar_per_usd" className="input mono" defaultValue={s.zar_per_usd} />
            </div>
          </div>
          <p className="tiny muted mt-8">
            New orders lock the wallet and amount at creation time. Changing the wallet only affects orders created after saving.
          </p>
        </div>

        <div className="admin-card">
          <h2 className="h3" style={{ marginBottom: 14 }}>
            Promo bars
          </h2>
          <div className="field">
            <label>Top promo bar 1 (IF30 style)</label>
            <input name="s_promo_bar_1" className="input" defaultValue={s.promo_bar_1} />
          </div>
          <div className="field mt-12">
            <label>Top promo bar 2 (IF35 style)</label>
            <input name="s_promo_bar_2" className="input" defaultValue={s.promo_bar_2} />
          </div>
          <div className="field mt-12">
            <label>Seasonal banner text</label>
            <input name="s_seasonal_banner_text" className="input" defaultValue={s.seasonal_banner_text} placeholder="e.g. New Year Sale — 40% off with code NEW40" />
          </div>
          <div className="field mt-12">
            <label>Seasonal banner active</label>
            <input type="hidden" name="s_seasonal_banner_active" value="0" />
            <label className="flex items-center gap-8 small">
              <input type="checkbox" name="s_seasonal_banner_active" value="1" defaultChecked={s.seasonal_banner_active === "1"} /> Show seasonal bar
            </label>
          </div>
        </div>

        <div className="admin-card">
          <h2 className="h3" style={{ marginBottom: 14 }}>
            Affiliate programme
          </h2>
          <div className="form-grid">
            <div className="field">
              <label>Default first-purchase rate (basis points · 2000 = 20%)</label>
              <input name="s_affiliate_first_rate_bps" className="input mono" defaultValue={s.affiliate_first_rate_bps} />
            </div>
            <div className="field">
              <label>Default lifetime rate (basis points · 1000 = 10%)</label>
              <input name="s_affiliate_lifetime_rate_bps" className="input mono" defaultValue={s.affiliate_lifetime_rate_bps} />
            </div>
            <div className="field">
              <label>PlusPoints bonus (basis points of order total)</label>
              <input name="s_affiliate_pluspoints_bonus" className="input mono" defaultValue={s.affiliate_pluspoints_bonus} />
            </div>
            <div className="field">
              <label>Minimum withdrawal (cents USD)</label>
              <input name="s_affiliate_min_withdrawal_cents" className="input mono" defaultValue={s.affiliate_min_withdrawal_cents} />
            </div>
            <div className="field">
              <label>Referred-trader discount code</label>
              <input name="s_affiliate_discount_code" className="input mono" defaultValue={s.affiliate_discount_code} />
            </div>
          </div>
        </div>

        <div>
          <button type="submit" className="btn btn-lime btn-lg">
            Save all settings
          </button>
        </div>
      </form>
    </>
  );
}
