"use client";

import { useState } from "react";
import { IconArrowRight } from "./Icons";

export function MagicLinkForm() {
  const [email, set_email] = useState("");
  const [busy, set_busy] = useState(false);
  const [error, set_error] = useState("");
  const [link, set_link] = useState("");
  const [sent_to, set_sent_to] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    set_error("");
    set_link("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      set_error("Enter a valid email address.");
      return;
    }
    set_busy(true);
    try {
      const res = await fetch("/api/auth/magic", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = (await res.json()) as { ok: boolean; link?: string; error?: string };
      if (data.ok) {
        set_sent_to(email.trim());
        set_link(data.link ?? "");
      } else {
        set_error(data.error ?? "Could not send the link.");
      }
    } catch {
      set_error("Network error. Try again.");
    } finally {
      set_busy(false);
    }
  }

  if (sent_to) {
    return (
      <div className="form-stack">
        <div className="form-ok">
          <strong>Check your inbox.</strong> We sent a single-use sign-in link to <strong>{sent_to}</strong>. It expires in
          20 minutes.
        </div>
        {link && (
          <div className="form-info" style={{ wordBreak: "break-all" }}>
            <strong>No SMTP configured in this build</strong> — use your link here:{" "}
            <a href={link} className="btn-link">
              {link}
            </a>
          </div>
        )}
        <button type="button" className="btn btn-ghost btn-block" onClick={() => { set_sent_to(""); set_link(""); }}>
          Use a different email
        </button>
      </div>
    );
  }

  return (
    <form className="form-stack" onSubmit={submit}>
      <div className="field">
        <label htmlFor="login-email">Email address</label>
        <input
          id="login-email"
          className="input"
          type="email"
          autoComplete="email"
          placeholder="you@email.com"
          value={email}
          onChange={(e) => set_email(e.target.value)}
          required
        />
      </div>
      {error && <div className="form-error">{error}</div>}
      <button type="submit" className="btn btn-lime btn-lg btn-block" disabled={busy} data-testid="magic-submit">
        {busy ? "Sending link…" : "Email me a sign-in link"} <IconArrowRight size={16} />
      </button>
      <p className="tiny muted center">
        No password to remember. The link signs you in once, then keeps you signed in for 30 days on this device.
      </p>
    </form>
  );
}
