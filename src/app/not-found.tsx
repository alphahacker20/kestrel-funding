import { Logo } from "@/components/Logo";
import { IconArrowRight } from "@/components/Icons";
import { get_settings } from "@/lib/settings";

export default async function NotFound() {
  const s = await get_settings();
  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: "40px 18px", textAlign: "center" }}>
      <div style={{ maxWidth: 520 }}>
        <div style={{ display: "flex", justifyContent: "center", marginBottom: 26 }}>
          <Logo brand={s.brand_name} />
        </div>
        <div className="mono lime" style={{ fontSize: 13, letterSpacing: "0.2em", fontWeight: 700 }}>
          404 — PAGE NOT FOUND
        </div>
        <h1 style={{ fontSize: "clamp(32px, 5vw, 52px)", letterSpacing: "-0.04em", margin: "14px 0 12px" }}>
          This lock does not turn.
        </h1>
        <p className="secondary" style={{ fontSize: 16, marginBottom: 26 }}>
          The page you were looking for has moved, expired or never existed. The programs, pricing and checkout are one click
          away.
        </p>
        <div className="flex gap-12 wrap" style={{ justifyContent: "center" }}>
          <a href="/" className="btn btn-lime">
            Back to home <IconArrowRight size={15} />
          </a>
          <a href="/programs" className="btn btn-ghost">
            Browse programs
          </a>
          <a href="/contact" className="btn btn-ghost">
            Contact support
          </a>
        </div>
      </div>
    </div>
  );
}
