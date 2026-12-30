export function Logo({ brand, href = "/" }: { brand: string; href?: string }) {
  const parts = brand.trim().split(/\s+/);
  const first = parts[0] ?? brand;
  const rest = parts.slice(1).join(" ") || "Prop Firm";
  return (
    <a href={href} className="logo" aria-label={`${brand} home`}>
      <span className="logo-mark" aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
          <path d="M5 3v18M5 12l9-9M5 12l10 9" stroke="#050A12" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="19" cy="5" r="2.2" fill="#050A12" />
        </svg>
      </span>
      <span>
        {first}
        <small>{rest}</small>
      </span>
    </a>
  );
}
