"use client";

import { useState } from "react";
import { IconArrowRight, IconCheck } from "./Icons";

export function AffiliateApply({
  loggedIn,
  alreadyAffiliate,
  dashboardHref = "/affiliates/dashboard",
}: {
  loggedIn: boolean;
  alreadyAffiliate: boolean;
  dashboardHref?: string;
}) {
  const [channel, set_channel] = useState("");
  const [audience, set_audience] = useState("");
  const [busy, set_busy] = useState(false);
  const [error, set_error] = useState("");
  const [result, set_result] = useState<{ code: string } | null>(null);
  const [email, set_email] = useState("");
  const [magic_link, set_magic_link] = useState("");
  const [magic_busy, set_magic_busy] = useState(false);
  const [magic_error, set_magic_error] = useState("");

  async function apply(e: React.FormEvent) {
    e.preventDefault();
    set_error("");
    set_busy(true);
    try {
      const res = await fetch("/api/affiliates/apply", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ channel, audience }),
      });
      const data = (await res.json()) as { ok: boolean; code?: string; error?: string };
      if (data.ok && data.code) {
        set_result({ code: data.code });
      } else {
        set_error(data.error ?? "Could not submit the application.");
      }
    } catch {
      set_error("Network error. Try again.");
    } finally {
      set_busy(false);
    }
  }

  async function send_magic(e: React.FormEvent) {
    e.preventDefault();
    set_magic_error("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      set_magic_error("Enter a valid email address.");
      return;
    }
    set_magic_busy(true);
    try {
      const res = await fetch("/api/auth/magic", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = (await res.json()) as { ok: boolean; link?: string; error?: string };
      if (data.ok && data.link) {
        set_magic_link(data.link);
      } else {
        set_magic_error(data.error ?? "Could not send the link.");
      }
    } catch {
      set_magic_error("Network error. Try again.");
    } finally {
      set_magic_busy(false);
    }
  }

  if (alreadyAffiliate) {
    return (
      <div className="form-ok">
        <strong>You are already an affiliate.</strong>{" "}
        <a href={dashboardHref} className="btn-link">
          Open your affiliate dashboard →
        </a>
      </div>
    );
  }

  if (result) {
    return (
      <div className="form-ok">
        <strong>Application received.</strong> Your referral code is{" "}
        <span className="mono lime" style={{ fontWeight: 700 }}>
          {result.code}
        </span>
        . Your link is <span className="mono">/r/{result.code}</span> — tracking is live now, and commissions accrue once an
        admin approves your account.{" "}
        <a href={dashboardHref} className="btn-link">
          Go to dashboard →
        </a>
      </div>
    );
  }

  if (loggedIn) {
    return (
      <form className="form-stack" onSubmit={apply}>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="af-channel">Where will you promote?</label>
            <input
              id="af-channel"
              className="input"
              value={channel}
              onChange={(e) => set_channel(e.target.value)}
              placeholder="YouTube, TikTok, Telegram, Discord…"
              required
            />
          </div>
          <div className="field">
            <label htmlFor="af-audience">Audience size (approx.)</label>
            <input
              id="af-audience"
              className="input"
              value={audience}
              onChange={(e) => set_audience(e.target.value)}
              placeholder="e.g. 12,000 followers"
              required
            />
          </div>
        </div>
        {error && <div className="form-error">{error}</div>}
        <div>
          <button type="submit" className="btn btn-lime" disabled={busy}>
            {busy ? "Submitting…" : "Submit application"} <IconArrowRight size={15} />
          </button>
        </div>
      </form>
    );
  }

  return (
    <div>
      <p className="small muted" style={{ marginBottom: 14 }}>
        Enter the email you want to use as an affiliate. We&apos;ll send a one-time sign-in link; after signing in you can
        submit your application from this page.
      </p>
      <form className="promo-row" onSubmit={send_magic}>
        <input
          className="input"
          type="email"
          placeholder="you@email.com"
          aria-label="Email"
          value={email}
          onChange={(e) => set_email(e.target.value)}
          required
        />
        <button type="submit" className="btn btn-lime" disabled={magic_busy}>
          {magic_busy ? "Sending…" : "Send link"}
        </button>
      </form>
      {magic_error && <div className="form-error mt-12">{magic_error}</div>}
      {magic_link && (
        <div className="form-info mt-12">
          <strong>Sign-in link sent.</strong> With no SMTP configured in this build the link is shown here:{" "}
          <a href={magic_link} className="btn-link" style={{ wordBreak: "break-all" }}>
            {magic_link}
          </a>
        </div>
      )}
    </div>
  );
}

export function TierChecks({ items }: { items: string[] }) {
  return (
    <ul className="check-list">
      {items.map((it) => (
        <li key={it}>
          <IconCheck size={14} /> {it}
        </li>
      ))}
    </ul>
  );
}
