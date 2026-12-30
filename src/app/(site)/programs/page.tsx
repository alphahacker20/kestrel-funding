import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { parse_rules } from "@/lib/catalog";
import { daily_label, dd_label, from_price, split_label, target_label, type_badge } from "@/lib/display";
import { IconArrowRight } from "@/components/Icons";
import type { ProgramRules } from "@/lib/rules/types";

export const metadata: Metadata = {
  title: "Funding Programs",
  description:
    "Seventeen funding programs: instant funding, micro accounts, one-phase, two-phase, crypto, ZAR and Pass Now Pay Later. Full rules on every program before you buy.",
  alternates: { canonical: "/programs" },
};

export const dynamic = "force-dynamic";

const FAMILY_FILTERS = [
  { key: "all", label: "All programs" },
  { key: "instant", label: "Instant Funding" },
  { key: "one_phase", label: "One-Phase" },
  { key: "two_phase", label: "Two-Phase" },
  { key: "pnpl", label: "Pay Later" },
];

export default async function ProgramsPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  const { type } = await searchParams;
  const active = FAMILY_FILTERS.some((f) => f.key === type) ? (type as string) : "all";

  const programs = await prisma.program.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { sizes: { where: { isActive: true }, orderBy: { sortOrder: "asc" } } },
  });

  const rows = programs
    .map((p) => ({ p, r: parse_rules(p.rulesJson) as ProgramRules | null }))
    .filter((x): x is { p: (typeof programs)[number]; r: ProgramRules } => x.r !== null);

  const visible = active === "all" ? rows : rows.filter((x) => x.r.family === active);

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <div className="breadcrumb">
            <a href="/">Home</a> <span>/</span> <span>Programs</span>
          </div>
          <h1>
            Every program. <span className="lime">Every rule.</span>
          </h1>
          <p>
            Instant funded accounts, micro accounts, one-phase and two-phase evaluations, crypto, ZAR and pay-later. Pick a
            program to read its complete rule set — nothing is hidden behind checkout.
          </p>
          <div className="chip-row" style={{ marginTop: 22 }}>
            {FAMILY_FILTERS.map((f) => (
              <a
                key={f.key}
                href={f.key === "all" ? "/programs" : `/programs?type=${f.key}`}
                className={`chip${active === f.key ? " chip-lime" : ""}`}
              >
                {f.label}
              </a>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="program-grid">
            {visible.map(({ p, r }) => (
              <a key={p.id} href={`/programs/${p.slug}`} className="program-card">
                <div className="program-card-top">
                  <div>
                    <h3>{p.name}</h3>
                    {p.alias && <div className="program-alias">{p.alias}</div>}
                  </div>
                  <span className="badge badge-lime">{type_badge(r)}</span>
                </div>
                <p>{p.description}</p>
                <div className="program-meta">
                  <div>
                    <span>Profit target</span>
                    <strong>{target_label(r)}</strong>
                  </div>
                  <div>
                    <span>Max drawdown</span>
                    <strong>{dd_label(r)}</strong>
                  </div>
                  <div>
                    <span>Profit split</span>
                    <strong>{split_label(r)}</strong>
                  </div>
                  <div>
                    <span>Daily rule</span>
                    <strong>{r.dailyDrawdownPct == null ? "None" : `${r.dailyDrawdownPct}%`}</strong>
                  </div>
                  <div>
                    <span>Payouts</span>
                    <strong>{r.payoutMode === "on_demand" ? "On demand" : `Every ${r.payoutCycleDays ?? 14}d`}</strong>
                  </div>
                  <div>
                    <span>Platforms</span>
                    <strong>{r.platforms.length === 3 ? "All 3" : r.platforms.join(" · ")}</strong>
                  </div>
                </div>
                <div className="program-foot">
                  <span className="program-from">
                    From <strong>{from_price(p.sizes)}</strong>
                  </span>
                  <span className="btn-link small">
                    View rules <IconArrowRight size={13} style={{ display: "inline", verticalAlign: "-2px" }} />
                  </span>
                </div>
              </a>
            ))}
          </div>
          {visible.length === 0 && <div className="empty-state">No programs in this category yet.</div>}

          <div className="panel mt-32 flex wrap gap-24 justify-between items-center">
            <div>
              <h3 className="h3">Not sure which program fits?</h3>
              <p className="small muted mt-8">
                Instant programs have no profit target. Evaluations require a target but cost less. Pass Now Pay Later lets
                you start for $4.
              </p>
            </div>
            <div className="flex gap-12 wrap">
              <a href="/#buy_challenge" className="btn btn-lime">
                Open the configurator <IconArrowRight size={15} />
              </a>
              <a href="/faq" className="btn btn-ghost">
                Read the FAQ
              </a>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
