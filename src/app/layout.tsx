import type { Metadata, Viewport } from "next";
import { Space_Grotesk, Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { get_settings } from "@/lib/settings";

const space_grotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space-grotesk",
  display: "swap",
  weight: ["500", "600", "700"],
});
const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});
const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

export const viewport: Viewport = {
  themeColor: "#050A12",
  width: "device-width",
  initialScale: 1,
};

export async function generateMetadata(): Promise<Metadata> {
  const s = await get_settings();
  const brand = s.brand_name;
  const site = process.env.NEXT_PUBLIC_SITE_URL || "https://kestrelfunding.com";
  const description = `${brand} gives you instant funded accounts and simple challenges. No profit targets on instant programs, no consistency rules, and payouts in USDT TRC20. Keep up to 95% of your profits — simulated, transparent, paid in crypto.`;
  return {
    metadataBase: new URL(site),
    title: {
      default: `${brand} — Trade up to $4,000,000 with no evaluation`,
      template: `%s — ${brand}`,
    },
    description,
    applicationName: brand,
    keywords: [`${brand}`, "instant funding", "prop firm", "funded account", "no evaluation prop firm", "USDT TRC20 payouts"],
    alternates: { canonical: "/" },
    openGraph: {
      type: "website",
      siteName: brand,
      title: `${brand} — Trade up to $4,000,000 with no evaluation`,
      description,
      url: "/",
    },
    twitter: {
      card: "summary_large_image",
      title: `${brand} — Trade up to $4,000,000 with no evaluation`,
      description,
    },
    robots: { index: true, follow: true },
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const s = await get_settings();
  const org_jsonld = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: s.brand_name,
    legalName: s.legal_entity_name,
    url: process.env.NEXT_PUBLIC_SITE_URL || "https://kestrelfunding.com",
    email: s.support_email,
    slogan: "Trade up to $4,000,000 with no evaluation.",
    foundingDate: "2021",
    address: { "@type": "PostalAddress", addressCountry: "GB" },
  };
  return (
    <html lang="en" className={`${space_grotesk.variable} ${inter.variable} ${jetbrains.variable}`}>
      <body>
        {children}
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(org_jsonld) }} />
      </body>
    </html>
  );
}
