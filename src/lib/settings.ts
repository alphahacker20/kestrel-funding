import { cache } from "react";
import { prisma } from "./db";

export const DEFAULT_SETTINGS: Record<string, string> = {
  brand_name: "Kestrel Funding",
  legal_entity_name: "Kestrel Funding Ltd",
  company_number: "14892031",
  registered_country: "England and Wales",
  support_email: "support@kestrelfunding.com",
  telegram_username: "@KestrelFundingSupport",
  telegram_link: "https://t.me/KestrelFundingSupport",
  demo_banner_text:
    "All accounts are simulated/demo accounts with fictitious funds. No real capital is traded or at risk. Kestrel Funding is a simulated trading platform for educational and evaluation purposes only.",
  default_currency: "USD",
  usdt_trc20_wallet: "TK9rF3vQm2Xs8LpV7cNwYhD6bZaQeJ4uRt",
  refund_wallet_address: "TK9rF3vQm2Xs8LpV7cNwYhD6bZaQeJ4uRt",
  promo_bar_1: "30% OFF PRO & LITE — Use code IF30 — No minimum spend. Not valid on Evolve",
  promo_bar_2:
    "35% Off — Choose static drawdown with IF Micro Pro or One-Phase Pro, or trade without a consistency rule on flagship Instant Funding Pro and Lite accounts. Save 35% with code IF35 — Excludes Evolve and Activation Accounts. Terms apply.",
  seasonal_banner_text: "",
  seasonal_banner_active: "0",
  zar_per_usd: "18.5",
  affiliate_first_rate_bps: "2000",
  affiliate_lifetime_rate_bps: "1000",
  affiliate_pluspoints_bonus: "500",
  affiliate_min_withdrawal_cents: "10000",
  affiliate_discount_code: "PARTNER10",
  order_expiry_minutes: "30",
  support_hours: "24/5 — Monday to Friday, 24 hours (UTC)",
};

export type SiteSettings = Record<string, string>;

export const get_settings = cache(async (): Promise<SiteSettings> => {
  try {
    const rows = await prisma.siteSetting.findMany();
    const out: SiteSettings = { ...DEFAULT_SETTINGS };
    for (const row of rows) out[row.key] = row.value;
    return out;
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
});

export async function get_setting(key: string, fallback = ""): Promise<string> {
  const settings = await get_settings();
  return settings[key] ?? fallback;
}

export async function set_setting(key: string, value: string): Promise<void> {
  await prisma.siteSetting.upsert({
    where: { key },
    create: { key, value },
    update: { value },
  });
}

export async function set_settings(entries: Record<string, string>): Promise<void> {
  for (const [key, value] of Object.entries(entries)) {
    await set_setting(key, value);
  }
}

export function setting_number(settings: SiteSettings, key: string, fallback: number): number {
  const n = Number(settings[key]);
  return Number.isFinite(n) && settings[key] !== "" ? n : fallback;
}
