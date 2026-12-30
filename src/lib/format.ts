export function format_money(cents: number, currency = "USD"): string {
  const value = cents / 100;
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${currency} ${value.toFixed(2)}`;
  }
}

export function format_usd(cents: number): string {
  return format_money(cents, "USD");
}

/** Compact form for large USD balances: $1.28M, $950k */
export function format_usd_compact(cents: number): string {
  const v = cents / 100;
  if (Math.abs(v) >= 1_000_000) return `$${(v / 1_000_000).toFixed(2).replace(/\.00$/, "")}M`;
  if (Math.abs(v) >= 1_000) return `$${(v / 1_000).toFixed(v % 1000 === 0 ? 0 : 1)}k`;
  return `$${v.toFixed(0)}`;
}

export function format_size(size: number, currency = "USD"): string {
  if (currency === "ZAR") return `R${size.toLocaleString("en-US")}`;
  if (size >= 1_000_000) return `$${(size / 1_000_000).toFixed(0)}M`;
  if (size >= 1_000) return `$${size / 1_000}k`;
  return `$${size.toLocaleString("en-US")}`;
}

export function format_date(d: Date | string | null | undefined): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function format_datetime(d: Date | string | null | undefined): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  return `${date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  })} ${date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" })} UTC`;
}

export function time_ago(d: Date | string): string {
  const date = typeof d === "string" ? new Date(d) : d;
  const secs = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (secs < 60) return "just now";
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}
