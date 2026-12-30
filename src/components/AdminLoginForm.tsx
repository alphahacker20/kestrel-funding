"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { IconArrowRight, IconLock } from "./Icons";

export function AdminLoginForm() {
  const [email, set_email] = useState("");
  const [password, set_password] = useState("");
  const [totp, set_totp] = useState("");
  const [busy, set_busy] = useState(false);
  const [error, set_error] = useState("");
  const router = useRouter();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    set_error("");
    set_busy(true);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password, totp: totp.trim() }),
      });
      const data = (await res.json()) as { ok: boolean; error?: string };
      if (data.ok) {
        router.push("/admin");
        router.refresh();
      } else {
        set_error(data.error ?? "Sign-in failed.");
        set_busy(false);
      }
    } catch {
      set_error("Network error. Try again.");
      set_busy(false);
    }
  }

  return (
    <form className="form-stack" onSubmit={submit}>
      <div className="field">
        <label htmlFor="adm-email">Admin email</label>
        <input id="adm-email" className="input" type="email" autoComplete="username" value={email} onChange={(e) => set_email(e.target.value)} required />
      </div>
      <div className="field">
        <label htmlFor="adm-pass">Password</label>
        <input id="adm-pass" className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => set_password(e.target.value)} required />
      </div>
      <div className="field">
        <label htmlFor="adm-totp">Authenticator code (6 digits)</label>
        <input
          id="adm-totp"
          className="input mono"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          placeholder="000000"
          value={totp}
          onChange={(e) => set_totp(e.target.value.replace(/\D/g, "").slice(0, 6))}
          required
        />
      </div>
      {error && <div className="form-error">{error}</div>}
      <button type="submit" className="btn btn-lime btn-lg btn-block" disabled={busy}>
        {busy ? "Verifying…" : "Sign in to admin"} <IconArrowRight size={16} />
      </button>
      <p className="tiny muted center">
        <IconLock size={12} style={{ display: "inline", verticalAlign: "-2px", marginRight: 4 }} />
        Admin sessions last 12 hours. Get a current code on the server with <span className="mono">npm run admin:totp</span>.
      </p>
    </form>
  );
}
