import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { format_date } from "@/lib/format";
import { IconArrowRight } from "@/components/Icons";

export const metadata: Metadata = {
  title: "Blog",
  description: "Trading education and product guides from Kestrel Funding: Smart Drawdown, Pass Now Pay Later, one-phase vs two-phase and more.",
  alternates: { canonical: "/blog" },
};

export const dynamic = "force-dynamic";

function excerpt(body: string, len = 150): string {
  const flat = body
    .replace(/^#+\s*/gm, "")
    .replace(/\*\*/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return flat.length > len ? `${flat.slice(0, len).trimEnd()}…` : flat;
}

export default async function BlogPage() {
  const posts = await prisma.contentPage.findMany({
    where: { type: "blog", published: true },
    orderBy: [{ sortOrder: "asc" }],
  });

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <div className="breadcrumb">
            <a href="/">Home</a> <span>/</span> <span>Blog</span>
          </div>
          <h1>
            Trader <span className="lime">field notes.</span>
          </h1>
          <p>Rules explained, playbooks for each program, and practical notes on risk, payout discipline and scaling.</p>
        </div>
      </section>
      <section className="section">
        <div className="container">
          {posts.length === 0 ? (
            <div className="empty-state">
              <h3>No posts yet</h3>
              <p>New articles are on the way.</p>
            </div>
          ) : (
            <div className="program-grid">
              {posts.map((p) => (
                <a key={p.id} href={`/blog/${p.slug}`} className="program-card">
                  <span className="badge badge-lime" style={{ alignSelf: "flex-start" }}>
                    Guide
                  </span>
                  <h3>{p.title}</h3>
                  <p>{excerpt(p.body)}</p>
                  <div className="program-foot">
                    <span className="program-from">{format_date(p.updatedAt)}</span>
                    <span className="btn-link small">
                      Read <IconArrowRight size={13} style={{ display: "inline", verticalAlign: "-2px" }} />
                    </span>
                  </div>
                </a>
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
