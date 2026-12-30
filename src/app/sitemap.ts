import type { MetadataRoute } from "next";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || "https://kestrelfunding.com").replace(/\/$/, "");
  const now = new Date();

  let programs: { slug: string; updatedAt: Date }[] = [];
  let posts: { slug: string; updatedAt: Date }[] = [];
  let legal: { slug: string; updatedAt: Date }[] = [];
  try {
    [programs, posts, legal] = await Promise.all([
      prisma.program.findMany({ where: { isActive: true }, select: { slug: true, updatedAt: true } }),
      prisma.contentPage.findMany({ where: { type: "blog", published: true }, select: { slug: true, updatedAt: true } }),
      prisma.contentPage.findMany({ where: { type: { in: ["legal", "page"] }, published: true }, select: { slug: true, updatedAt: true } }),
    ]);
  } catch {
    /* database unavailable at build time — static entries still emit */
  }

  const static_routes: { path: string; priority: number; freq: "daily" | "weekly" | "monthly" }[] = [
    { path: "/", priority: 1, freq: "daily" },
    { path: "/programs", priority: 0.9, freq: "weekly" },
    { path: "/pricing", priority: 0.9, freq: "weekly" },
    { path: "/affiliates", priority: 0.7, freq: "weekly" },
    { path: "/faq", priority: 0.6, freq: "monthly" },
    { path: "/help", priority: 0.6, freq: "monthly" },
    { path: "/blog", priority: 0.6, freq: "weekly" },
    { path: "/contact", priority: 0.4, freq: "monthly" },
  ];

  return [
    ...static_routes.map((r) => ({
      url: `${base}${r.path}`,
      lastModified: now,
      changeFrequency: r.freq,
      priority: r.priority,
    })),
    ...programs.map((p) => ({
      url: `${base}/programs/${p.slug}`,
      lastModified: p.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...posts.map((p) => ({
      url: `${base}/blog/${p.slug}`,
      lastModified: p.updatedAt,
      changeFrequency: "monthly" as const,
      priority: 0.5,
    })),
    ...legal.map((p) => ({
      url: `${base}/${p.slug}`,
      lastModified: p.updatedAt,
      changeFrequency: "monthly" as const,
      priority: 0.3,
    })),
  ];
}
