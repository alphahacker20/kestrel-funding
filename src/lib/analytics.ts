"use client";

export type TrackEvent =
  | "view_pricing"
  | "select_program"
  | "apply_promo"
  | "begin_checkout"
  | "order_created"
  | "tx_submitted"
  | "payment_confirmed"
  | "dashboard_view"
  | "payout_request"
  | "live_feed_view";

/** Fire-and-forget client event tracker. Failures never interrupt the UI. */
export function track(event: TrackEvent, props: Record<string, unknown> = {}): void {
  if (typeof window === "undefined") return;
  try {
    const body = JSON.stringify({ event, props, path: window.location.pathname });
    if (navigator.sendBeacon) {
      navigator.sendBeacon("/api/track", new Blob([body], { type: "application/json" }));
      return;
    }
    void fetch("/api/track", { method: "POST", body, headers: { "content-type": "application/json" }, keepalive: true }).catch(() => {});
  } catch {
    /* analytics is best-effort */
  }
}

export function read_cookie(name: string): string {
  if (typeof document === "undefined") return "";
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : "";
}

export function read_utm(): Record<string, string> | undefined {
  const raw = read_cookie("kf_utm");
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw) as Record<string, string>;
    return Object.keys(parsed).length > 0 ? parsed : undefined;
  } catch {
    return undefined;
  }
}
