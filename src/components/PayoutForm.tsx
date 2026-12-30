"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { track } from "@/lib/analytics";
import { IconArrowRight } from "./Icons";

export function PayoutForm({
  accountId,
  eligible,
  reason,
  minCents,
  maxCents,
  defaultWallet,
  eligibleLabel,
  actionLabel,
}: {
  accountId: string;
  eligible: boolean;
  reason: string;
  minCents: number;
  maxCents: number;
  defaultWallet: string;
  eligibleLabel: string;
  actionLabel: string;
}) {
  const [amount, set_amount] = useState(minCents > 0 ? (minCents / 100).toFixed(2) : "");
  const [wallet, set_wallet] = useState(defaultWallet);
  const [busy, set_busy] = useState(false);
  const [error, set_error] = useState("");
  const [ok, set_ok] = useState("");
  const router = useRouter();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    set_error("");
    set_ok("");
    const value = Math.round(Number(amount) * 100);
    if (!Number.isFinite(value) || value < 100) {
      set_error("Enter a payout amount of at least $1.00.");
      return;
    }
    set_busy(true);
    try {
      const res = await fetch(`/api/accounts/${accountId}/payout`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ amountCents: value, walletAddress: wallet.trim() }),
      });
      const data = (await res.json()) as { ok: boolean; error?: string; passed?: boolean; message?: string; payoutId?: string };
      if (data.ok) {
        set_ok(data.message ?? "Request submitted — our team reviews payouts during support hours.");
        track(data.passed ? "dashboard_view" : "payout_request", { accountId, amountCents: value });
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

  if (!eligible) {
    return (
      <div>
        <div className="status-banner warning">
          <div>
            <strong>{actionLabel} locked.</strong> {reason}
          </div>
        </div>
      </div>
    );
  }

  return (
    <form className="form-stack" onSubmit={submit}>
      <div className="form-info">
        <strong>{eligibleLabel}</strong> {reason}
      </div>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="pf-amount">Amount (USD)</label>
          <input
            id="pf-amount"
            className="input mono"
            inputMode="decimal"
            value={amount}
            onChange={(e) => set_amount(e.target.value)}
            placeholder={minCents > 0 ? (minCents / 100).toFixed(2) : "100.00"}
          />
          <span className="tiny muted">
            Minimum ${(minCents / 100).toLocaleString("en-US", { minimumFractionDigits: 2 })} · maximum $
            {(maxCents / 100).toLocaleString("en-US", { minimumFractionDigits: 2 })}
          </span>
        </div>
        <div className="field">
          <label htmlFor="pf-wallet">USDT TRC20 wallet</label>
          <input
            id="pf-wallet"
            className="input mono"
            value={wallet}
            onChange={(e) => set_wallet(e.target.value)}
            placeholder="T… 34 characters"
            spellCheck={false}
          />
          <span className="tiny muted">Tron network only. Double-check the address.</span>
        </div>
      </div>
      {error && <div className="form-error">{error}</div>}
      {ok && <div className="form-ok">{ok}</div>}
      <div>
        <button type="submit" className="btn btn-lime" disabled={busy}>
          {busy ? "Submitting…" : "Submit request"} <IconArrowRight size={15} />
        </button>
      </div>
    </form>
  );
}
