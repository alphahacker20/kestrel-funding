"use client";

import { useState } from "react";
import { CopyButton } from "./CopyButton";
import { IconLock } from "./Icons";

export function CredentialsReveal({
  accountId,
  login,
  server,
  platform,
}: {
  accountId: string;
  login: string;
  server: string;
  platform: string;
}) {
  const [password, set_password] = useState<string | null>(null);
  const [busy, set_busy] = useState(false);
  const [error, set_error] = useState("");

  async function reveal() {
    set_busy(true);
    set_error("");
    try {
      const res = await fetch(`/api/accounts/${accountId}/credentials`);
      const data = (await res.json()) as { ok: boolean; password?: string; error?: string };
      if (data.ok && data.password) set_password(data.password);
      else set_error(data.error ?? "Could not load credentials.");
    } catch {
      set_error("Network error. Try again.");
    } finally {
      set_busy(false);
    }
  }

  return (
    <div>
      <div className="cred-row">
        <span className="k">Platform</span>
        <span className="v">{platform === "MT5" ? "MetaTrader 5" : platform}</span>
      </div>
      <div className="cred-row">
        <span className="k">Server</span>
        <span className="v">{server}</span>
      </div>
      <div className="cred-row">
        <span className="k">Login</span>
        <span className="v">
          {login} <CopyButton value={login} label="Copy" />
        </span>
      </div>
      <div className="cred-row">
        <span className="k">Password</span>
        <span className="v secret">
          {password ? (
            <span style={{ display: "inline-flex", alignItems: "center", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
              <span className="mono">{password}</span> <CopyButton value={password} label="Copy" />
            </span>
          ) : (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => void reveal()} disabled={busy}>
              <IconLock size={13} /> {busy ? "Decrypting…" : "Reveal password"}
            </button>
          )}
        </span>
      </div>
      {error && <div className="form-error mt-12">{error}</div>}
    </div>
  );
}
