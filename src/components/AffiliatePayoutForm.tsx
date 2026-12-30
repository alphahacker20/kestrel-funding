"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { IconArrowRight } from "./Icons";

export function AffiliatePayoutForm({
  availableCents,
  minCents,
  defaultWallet,
}: {
  availableCents: number;
  minCents: number;
  defaultWallet: string;
}) {
  const [amount, set_amount] = useState(availableCents > 0 ? (availableCents / 100).toFixed(2) : "");
  const [wallet, set_wallet] = useState(defaultWallet);
  const [busy, set_busy] = useState(false);
  const [error, set_error] = useState("");
  const [ok, set_ok] = useState("");
  const router = useRouter();

  const can_request = availableCents >= minCents && availableCents > 0;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    set_error("");
    set_ok("");
    const cents = Math.round(Number(amount) * 100);
    if (!Number.isFinite(cents) || cents <= 0) {
      set_error("Enter an amount.");
      return;
    }
    set_busy(true);
    try {
      const res = await fetch("/api/affiliates/payout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ amountCents: cents, walletAddress: wallet.trim() }),
      });
      const data = (await res.json()) as { ok: boolean; error?: string };
      if (data.ok) {
        set_ok("Withdrawal requested. Payouts are processed on the 7th and 22nd (UTC).");
        router.refresh();
      } else {
        set_error(data.error ?? "Could not submit the request.");
      }
    } catch {
      set_error("Network error. Try again.");
    } finally {
      set_busy(false);
    }
  }

  return (
    <form className="form-stack" onSubmit={submit}>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="ap-amount">Amount (USD)</label>
          <input
            id="ap-amount"
            className="input mono"
            inputMode="decimal"
            value={amount}
            onChange={(e) => set_amount(e.target.value)}
            disabled={!can_request}
          />
          <span className="tiny muted">
            Available ${(availableCents / 100).toFixed(2)} · minimum ${(minCents / 100).toFixed(0)}
          </span>
        </div>
        <div className="field">
          <label htmlFor="ap-wallet">USDT TRC20 wallet</label>
          <input
            id="ap-wallet"
            className="input mono"
            value={wallet}
            onChange={(e) => set_wallet(e.target.value)}
            placeholder="T… 34 characters"
            spellCheck={false}
            disabled={!can_request}
          />
        </div>
      </div>
      {error && <div className="form-error">{error}</div>}
      {ok && <div className="form-ok">{ok}</div>}
      {!can_request && (
        <div className="form-info">
          Withdrawals unlock at ${(minCents / 100).toFixed(0)} of available commission (cleared after the 7-day refund window).
        </div>
      )}
      <div>
        <button type="submit" className="btn btn-lime" disabled={busy || !can_request}>
          {busy ? "Requesting…" : "Request payout"} <IconArrowRight size={15} />
        </button>
      </div>
    </form>
  );
}
