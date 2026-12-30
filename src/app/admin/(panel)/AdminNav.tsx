"use client";

import { usePathname } from "next/navigation";

const GROUPS: { label: string; links: { href: string; label: string }[] }[] = [
  {
    label: "Overview",
    links: [
      { href: "/admin", label: "Dashboard" },
      { href: "/admin/orders", label: "Orders" },
      { href: "/admin/users", label: "Users" },
      { href: "/admin/accounts", label: "Trading accounts" },
    ],
  },
  {
    label: "Money",
    links: [
      { href: "/admin/payouts", label: "Payouts" },
      { href: "/admin/affiliates", label: "Affiliates" },
      { href: "/admin/affiliates/payouts", label: "Affiliate payouts" },
      { href: "/admin/crypto-refunds", label: "Crypto refunds" },
    ],
  },
  {
    label: "Catalog",
    links: [
      { href: "/admin/programs", label: "Programs" },
      { href: "/admin/sizes", label: "Account sizes" },
      { href: "/admin/addons", label: "Add-ons" },
      { href: "/admin/promotions", label: "Promotions" },
    ],
  },
  {
    label: "Site",
    links: [
      { href: "/admin/live-feed", label: "Live feed" },
      { href: "/admin/content", label: "Content & blog" },
      { href: "/admin/legal", label: "Legal pages" },
      { href: "/admin/faq", label: "FAQ" },
      { href: "/admin/settings", label: "Settings" },
      { href: "/admin/audit", label: "Audit log" },
    ],
  },
];

export function AdminNav() {
  const pathname = usePathname() ?? "/admin";
  const is_active = (href: string) => {
    if (href === "/admin") return pathname === "/admin";
    if (href === "/admin/affiliates") return pathname === "/admin/affiliates" || /^\/admin\/affiliates\/\d+/.test(pathname);
    return pathname === href || pathname.startsWith(`${href}/`);
  };
  return (
    <nav aria-label="Admin">
      {GROUPS.map((g) => (
        <div key={g.label} style={{ marginBottom: 12 }}>
          <div className="label" style={{ padding: "8px 12px 4px", fontSize: 10, opacity: 0.8 }}>
            {g.label}
          </div>
          {g.links.map((l) => (
            <a key={l.href} href={l.href} className={is_active(l.href) ? "active" : ""}>
              {l.label}
            </a>
          ))}
        </div>
      ))}
    </nav>
  );
}
