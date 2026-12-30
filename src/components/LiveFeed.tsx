"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { track } from "@/lib/analytics";

export interface FeedItem {
  id: string;
  firstName: string;
  lastInitial: string;
  country: string;
  countryCode: string;
  programName: string;
  accountSizeLabel: string | null;
  eventType: string;
  payoutAmountUsd: number | null;
  weight: number;
}

export interface FeedSetting {
  enabled: boolean;
  rotationMinSeconds: number;
  rotationMaxSeconds: number;
  maxVisibleEntries: number;
}

interface Visible {
  item: FeedItem;
  key: number;
  ageLabel: string;
}

const AGE_POOL = ["just now", "just now", "2 min ago", "4 min ago", "5 min ago", "9 min ago", "11 min ago", "18 min ago", "24 min ago", "1h ago", "2h ago", "3h ago"];

function flag(code: string): string {
  if (!code || code.length !== 2) return "🌍";
  return String.fromCodePoint(...[...code.toUpperCase()].map((c) => 0x1f1a5 + c.charCodeAt(0)));
}

function money(cents: number): string {
  return `$${(cents / 100).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

function line_for(item: FeedItem): { name: string; action: string; amount: string | null } {
  const name = `${item.firstName} ${item.lastInitial}.`;
  const size = item.accountSizeLabel ?? "";
  switch (item.eventType) {
    case "payout_received":
      return { name, action: "just got paid", amount: item.payoutAmountUsd != null ? money(item.payoutAmountUsd) : null };
    case "payout_requested":
      return { name, action: "just requested payout", amount: item.payoutAmountUsd != null ? money(item.payoutAmountUsd) : null };
    case "challenge_passed":
      return { name, action: `just passed ${item.programName} ${size}`.trim(), amount: null };
    default:
      return { name, action: `just bought ${item.programName} ${size}`.trim(), amount: null };
  }
}

function Card({ v, compact }: { v: Visible; compact?: boolean }) {
  const { name, action, amount } = line_for(v.item);
  return (
    <div className={`live-feed-card${compact ? " compact" : ""}`} key={v.key}>
      <div className="live-avatar" aria-hidden="true">
        {flag(v.item.countryCode)}
      </div>
      <div className="live-body">
        <div className="live-text">
          <strong>{name}</strong> {action}
          {amount && <span className="live-amount"> {amount}</span>}
        </div>
        <div className="live-meta">
          <span>{v.item.country}</span>
          <span>{v.ageLabel}</span>
        </div>
      </div>
    </div>
  );
}

function pick_weighted(items: FeedItem[], avoidId?: string): FeedItem {
  const pool = items.filter((i) => i.id !== avoidId);
  const source = pool.length > 0 ? pool : items;
  const total = source.reduce((s, i) => s + Math.max(1, i.weight), 0);
  let roll = Math.random() * total;
  for (const item of source) {
    roll -= Math.max(1, item.weight);
    if (roll <= 0) return item;
  }
  return source[source.length - 1];
}

export function LiveFeed({
  items,
  setting,
  variant = "float",
}: {
  items: FeedItem[];
  setting: FeedSetting;
  variant?: "float" | "inline" | "sidebar";
}) {
  const sidebarCount = Math.max(3, Math.min(6, setting.maxVisibleEntries > 1 ? setting.maxVisibleEntries : 4));
  const initial = useMemo<Visible[]>(() => {
    if (variant === "sidebar") {
      return items.slice(0, sidebarCount).map((item, i) => ({ item, key: i, ageLabel: AGE_POOL[Math.min(AGE_POOL.length - 1, i * 2)] }));
    }
    return items.slice(0, 1).map((item, i) => ({ item, key: i, ageLabel: variant === "inline" ? "2 min ago" : "just now" }));
  }, [items, sidebarCount, variant]);

  const [visible, set_visible] = useState<Visible[]>(initial);
  const key_ref = useRef(initial.length);
  const last_id = useRef<string | undefined>(initial[0]?.item.id);

  const advance = useCallback(() => {
    const item = pick_weighted(items, last_id.current);
    last_id.current = item.id;
    const age = item.id === items[0]?.id ? "just now" : AGE_POOL[1 + Math.floor(Math.random() * (AGE_POOL.length - 1))];
    const next: Visible = { item, key: key_ref.current++, ageLabel: age };
    set_visible((prev) => (variant === "sidebar" ? [next, ...prev].slice(0, sidebarCount) : [next]));
  }, [items, sidebarCount, variant]);

  useEffect(() => {
    if (!setting.enabled || items.length === 0) return;
    let timer: ReturnType<typeof setTimeout>;
    let cancelled = false;
    const schedule = () => {
      const min = Math.max(2, setting.rotationMinSeconds);
      const max = Math.max(min + 1, setting.rotationMaxSeconds);
      const wait = (min + Math.random() * (max - min)) * 1000;
      timer = setTimeout(() => {
        if (cancelled) return;
        advance();
        schedule();
      }, wait);
    };
    schedule();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [advance, items.length, setting.enabled, setting.rotationMaxSeconds, setting.rotationMinSeconds]);

  useEffect(() => {
    track("live_feed_view", { variant });
  }, [variant]);

  if (!setting.enabled || items.length === 0) return null;

  if (variant === "inline") {
    const cur = visible[0];
    if (!cur) return null;
    const { name, action, amount } = line_for(cur.item);
    return (
      <div className="live-ticker" aria-live="polite" aria-label="Recent activity">
        <span className="live-ticker-label">
          <span className="live-dot" style={{ marginRight: 0, marginLeft: 2 }} /> Live
        </span>
        <span className="live-ticker-text" key={cur.key} style={{ flex: 1 }}>
          {flag(cur.item.countryCode)} <strong style={{ color: "var(--text-primary)" }}>{name}</strong> {action}
          {amount && <span className="live-amount"> {amount}</span>}
          <span className="muted"> · {cur.ageLabel}</span>
        </span>
      </div>
    );
  }

  if (variant === "sidebar") {
    return (
      <div className="live-sidebar" aria-live="polite">
        <div className="panel-title" style={{ marginBottom: 4 }}>
          <span className="live-dot" /> Live activity
        </div>
        <div className="live-list">
          {visible.map((v) => (
            <Card key={v.key} v={v} compact />
          ))}
        </div>
      </div>
    );
  }

  const cur = visible[0];
  if (!cur) return null;
  return (
    <aside className="live-feed-float" aria-live="polite" aria-label="Recent trader activity">
      <Card v={cur} />
    </aside>
  );
}
