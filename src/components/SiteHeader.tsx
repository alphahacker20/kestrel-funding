"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { Logo } from "./Logo";
import { IconMenu, IconX } from "./Icons";

const LINKS = [
  { href: "/programs", label: "Programs" },
  { href: "/pricing", label: "Pricing" },
  { href: "/#how-it-works", label: "How It Works" },
  { href: "/faq", label: "FAQ" },
  { href: "/affiliates", label: "Affiliates" },
  { href: "/blog", label: "Blog" },
];

export function SiteHeader({ brand }: { brand: string }) {
  const [open, set_open] = useState(false);
  const pathname = usePathname() ?? "/";

  return (
    <header className="site-header">
      <div className="container nav-row">
        <Logo brand={brand} />
        <nav className="nav-links" aria-label="Main">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} style={pathname === l.href ? { color: "#fff" } : undefined}>
              {l.label}
            </a>
          ))}
        </nav>
        <div className="nav-cta">
          <a href="/login" className="btn btn-ghost btn-sm">
            Login
          </a>
          <a href="/#buy_challenge" className="btn btn-lime btn-sm">
            Buy Challenge
          </a>
          <button
            type="button"
            className="nav-toggle"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            onClick={() => set_open((v) => !v)}
          >
            {open ? <IconX size={18} /> : <IconMenu size={18} />}
          </button>
        </div>
      </div>
      {open && (
        <div className="container">
          <div className="nav-mobile open">
            {LINKS.map((l) => (
              <a key={l.href} href={l.href} onClick={() => set_open(false)}>
                {l.label}
              </a>
            ))}
            <a href="/login" onClick={() => set_open(false)}>
              Login
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
