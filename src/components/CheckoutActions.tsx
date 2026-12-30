"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { track } from "@/lib/analytics";
import { IconArrowRight, IconCheck } from "./Icons";

export function Countdown({ expiresAt, onExpire }: { expiresAt: number; onExpire?: () => void }) {
  const [left, set_left] = useState(() => Math.max(0, Math.floor((expiresAt - Date.now()) / 1000)));
  const fired = useRef(false);
  const router = useRouter();

  useEffect(() => {
    const tick = () => {
      const secs = Math.max(0, Math.floor((expiresAt - Date.now()) / 1000));
      set_left(secs);
      if (secs <= 0 && !fired.current) {
        fired.current = true;
        onExpire?.();
        setTimeout(() => router.refresh(), 400);
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [expiresAt, onExpire, router]);

  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");
  return (
    <span className={`timer${left < 300 ? " low" : ""}`} data-testid="checkout-timer">
      {left <= 0 ? "Expired" : `${mm}:${ss}`}
    </span>
  );
}

export function TxForm({ code }: { code: string }) {
  const [hash, set_hash] = useState("");
  const [busy, set_busy] = useState(false);
  const [error, set_error] = useState("");
  const router = useRouter();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    set_error("");
    const clean = hash.trim();
    if (!/^[0-9a-fA-F]{64}$/.test(clean)) {
      set_error("A TRON transaction hash is exactly 64 hexadecimal characters (0-9, a-f).");
      return;
    }
    set_busy(true);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(code)}/tx`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ txHash: clean }),
      });
      const data = (await res.json()) as { ok: boolean; error?: string };
      if (data.ok) {
        track("tx_submitted", { code });
        router.refresh();
      } else {
        set_error(data.error ?? "Could not submit the transaction hash.");
        set_busy(false);
      }
    } catch {
      set_error("Network error. Try again.");
      set_busy(false);
    }
  }

  return (
    <form onSubmit={submit} className="form-stack" style={{ marginTop: 18 }}>
      <div className="field">
        <label htmlFor="tx-hash">Transaction hash (TXID)</label>
        <input
          id="tx-hash"
          className="input mono"
          data-testid="tx-input"
          value={hash}
          onChange={(e) => set_hash(e.target.value.trim())}
          placeholder="64-character TRON transaction hash"
          spellCheck={false}
          autoComplete="off"
        />
      </div>
      {error && <div className="form-error">{error}</div>}
      <button type="submit" className="btn btn-lime btn-lg btn-block" disabled={busy} data-testid="tx-submit">
        {busy ? "Submitting…" : "Submit payment for verification"} <IconArrowRight size={16} />
      </button>
      <p className="tiny muted">
        We verify the transaction on-chain manually. Once confirmed, your trading credentials are emailed to you and appear in
        your dashboard.
      </p>
    </form>
  );
}

export function RenewButton({ code }: { code: string }) {
  const [busy, set_busy] = useState(false);
  const [error, set_error] = useState("");
  const router = useRouter();

  async function renew() {
    set_busy(true);
    set_error("");
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(code)}/renew`, { method: "POST" });
      const data = (await res.json()) as { ok: boolean; code?: string; error?: string };
      if (data.ok && data.code) {
        router.push(`/checkout/${data.code}`);
      } else {
        set_error(data.error ?? "Could not renew the order.");
        set_busy(false);
      }
    } catch {
      set_error("Network error. Try again.");
      set_busy(false);
    }
  }

  return (
    <div>
      <button type="button" className="btn btn-lime btn-lg" onClick={() => void renew()} disabled={busy}>
        {busy ? "Creating fresh order…" : "Renew — get a fresh 30-minute window"} <IconArrowRight size={16} />
      </button>
      {error && <div className="form-error mt-12">{error}</div>}
    </div>
  );
}

export function PaidCheck() {
  return (
    <span className="status-banner success" style={{ display: "flex" }}>
      <IconCheck size={18} />
      <span>Payment verified</span>
    </span>
  );
}
