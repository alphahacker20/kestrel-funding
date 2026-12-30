import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { RichText } from "@/components/RichText";
import { format_date } from "@/lib/format";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const post = await prisma.contentPage.findUnique({ where: { slug } });
  if (!post || post.type !== "blog" || !post.published) return { title: "Post not found" };
  const desc = post.body.replace(/^#+\s*/gm, "").replace(/\s+/g, " ").trim().slice(0, 155);
  return {
    title: post.title,
    description: desc,
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: {
      type: "article",
      title: post.title,
      description: desc,
      url: `/blog/${post.slug}`,
      publishedTime: post.createdAt.toISOString(),
      modifiedTime: post.updatedAt.toISOString(),
    },
  };
}

export default async function BlogPostPage({ params }: Params) {
  const { slug } = await params;
  const post = await prisma.contentPage.findUnique({ where: { slug } });
  if (!post || post.type !== "blog" || !post.published) notFound();

  const more = await prisma.contentPage.findMany({
    where: { type: "blog", published: true, id: { not: post.id } },
    orderBy: { sortOrder: "asc" },
    take: 3,
    select: { slug: true, title: true, updatedAt: true },
  });

  const article_jsonld = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    datePublished: post.createdAt.toISOString(),
    dateModified: post.updatedAt.toISOString(),
    author: { "@type": "Organization", name: "Kestrel Funding" },
    publisher: { "@type": "Organization", name: "Kestrel Funding" },
  };

  return (
    <>
      <section className="page-hero">
        <div className="container" style={{ maxWidth: 900 }}>
          <div className="breadcrumb">
            <a href="/">Home</a> <span>/</span> <a href="/blog">Blog</a> <span>/</span> <span>{post.title}</span>
          </div>
          <h1>{post.title}</h1>
          <p>Updated {format_date(post.updatedAt)} · Kestrel Funding desk</p>
        </div>
      </section>
      <section className="section">
        <div className="container" style={{ maxWidth: 900 }}>
          <article className="panel" style={{ padding: "34px 36px" }}>
            <RichText body={post.body} />
          </article>
          <div className="panel mt-24 flex wrap gap-16 justify-between items-center">
            <div>
              <h3 className="h3">Ready to put it to work?</h3>
              <p className="small muted mt-8">Configure an account and see the exact price in seconds.</p>
            </div>
            <a href="/#buy_challenge" className="btn btn-lime">
              Buy a challenge
            </a>
          </div>

          {more.length > 0 && (
            <div className="mt-32">
              <h2 className="h3" style={{ marginBottom: 14 }}>
                More guides
              </h2>
              <div className="article-list">
                {more.map((m) => (
                  <a key={m.slug} href={`/blog/${m.slug}`} className="card card-hover flex justify-between items-center gap-16">
                    <strong>{m.title}</strong>
                    <span className="small muted nowrap">{format_date(m.updatedAt)}</span>
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(article_jsonld) }} />
    </>
  );
}
