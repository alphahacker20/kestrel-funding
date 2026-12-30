"use client";

import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/dashboard", label: "Overview" },
  { href: "/pricing", label: "Buy a challenge" },
  { href: "/affiliates", label: "Affiliate program" },
  { href: "/help", label: "Help center" },
];

export function DashboardNav({ has_affiliate }: { has_affiliate: boolean }) {
  const pathname = usePathname() ?? "";
  return (
    <nav aria-label="Dashboard">
      {LINKS.map((l) => {
        const active = l.href === "/dashboard" ? pathname === "/dashboard" : pathname.startsWith(l.href);
        return (
          <a key={l.href} href={l.href} className={active ? "active" : ""}>
            {l.label}
          </a>
        );
      })}
      {has_affiliate && (
        <a href="/affiliates/dashboard" className={pathname.startsWith("/affiliates/dashboard") ? "active" : ""}>
          Affiliate dashboard
        </a>
      )}
    </nav>
  );
}
