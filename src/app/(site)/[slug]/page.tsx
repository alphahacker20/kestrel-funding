import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { RichText } from "@/components/RichText";
import { format_date } from "@/lib/format";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const page = await prisma.contentPage.findUnique({ where: { slug } });
  if (!page || !page.published || page.type === "blog") return { title: "Page not found" };
  return {
    title: page.title,
    description: `${page.title} — Kestrel Funding`,
    alternates: { canonical: `/${page.slug}` },
  };
}

export default async function ContentPageRoute({ params }: Params) {
  const { slug } = await params;
  const page = await prisma.contentPage.findUnique({ where: { slug } });
  if (!page || !page.published || page.type === "blog") notFound();

  const legal_pages = await prisma.contentPage.findMany({
    where: { published: true, type: { in: ["legal", "page"] } },
    orderBy: [{ sortOrder: "asc" }, { title: "asc" }],
    select: { slug: true, title: true },
  });

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <div className="breadcrumb">
            <a href="/">Home</a> <span>/</span> <span>{page.title}</span>
          </div>
          <h1>{page.title}</h1>
          <p>Last updated {format_date(page.updatedAt)}</p>
        </div>
      </section>
      <section className="section">
        <div className="container">
          <div className="legal-layout">
            <nav className="legal-nav" aria-label="Legal and policy pages">
              {legal_pages.map((l) => (
                <a key={l.slug} href={`/${l.slug}`} className={l.slug === page.slug ? "active" : ""}>
                  {l.title}
                </a>
              ))}
            </nav>
            <article className="panel" style={{ padding: "34px 36px" }}>
              <RichText body={page.body} />
            </article>
          </div>
        </div>
      </section>
    </>
  );
}
