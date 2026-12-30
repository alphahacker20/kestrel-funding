import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || "https://kestrelfunding.com").replace(/\/$/, "");
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/admin/", "/dashboard", "/dashboard/", "/checkout/", "/api/", "/auth/", "/r/"],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
