import { get_settings } from "@/lib/settings";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { DisclaimerBar, PromoBars } from "@/components/TopBars";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const settings = await get_settings();
  return (
    <>
      <DisclaimerBar text={settings.demo_banner_text} />
      <PromoBars
        bar1={settings.promo_bar_1}
        bar2={settings.promo_bar_2}
        seasonal_text={settings.seasonal_banner_text}
        seasonal_active={settings.seasonal_banner_active === "1"}
      />
      <SiteHeader brand={settings.brand_name} />
      <main>{children}</main>
      <SiteFooter settings={settings} />
    </>
  );
}
