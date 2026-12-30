"use client";

import { useState } from "react";
import { IconArrowRight } from "./Icons";

export function ContactForm() {
  const [name, set_name] = useState("");
  const [email, set_email] = useState("");
  const [order_code, set_order_code] = useState("");
  const [topic, set_topic] = useState("general");
  const [message, set_message] = useState("");
  const [busy, set_busy] = useState(false);
  const [done, set_done] = useState(false);
  const [error, set_error] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    set_error("");
    if (message.trim().length < 10) {
      set_error("Tell us a little more (at least 10 characters).");
      return;
    }
    set_busy(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, email, orderCode: order_code, topic, message }),
      });
      const data = (await res.json()) as { ok: boolean; error?: string };
      if (data.ok) {
        set_done(true);
      } else {
        set_error(data.error ?? "Could not send the message.");
      }
    } catch {
      set_error("Network error. Try again.");
    } finally {
      set_busy(false);
    }
  }

  if (done) {
    return (
      <div className="form-ok">
        <strong>Message received.</strong> We reply by email to {email} during support hours. If it is about a payment, include
        the TRON transaction hash in your reply.
      </div>
    );
  }

  return (
    <form className="form-stack" onSubmit={submit}>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="c-name">Name</label>
          <input id="c-name" className="input" value={name} onChange={(e) => set_name(e.target.value)} placeholder="Your name" required />
        </div>
        <div className="field">
          <label htmlFor="c-email">Email</label>
          <input id="c-email" className="input" type="email" value={email} onChange={(e) => set_email(e.target.value)} placeholder="you@email.com" required />
        </div>
      </div>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="c-topic">Topic</label>
          <select id="c-topic" className="select" value={topic} onChange={(e) => set_topic(e.target.value)}>
            <option value="general">General question</option>
            <option value="payment">Payment / order</option>
            <option value="account">Trading account</option>
            <option value="payout">Payout</option>
            <option value="affiliate">Affiliate program</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="c-order">Order code (optional)</label>
          <input id="c-order" className="input mono" value={order_code} onChange={(e) => set_order_code(e.target.value.toUpperCase())} placeholder="ORD-XXXXXX" />
        </div>
      </div>
      <div className="field">
        <label htmlFor="c-msg">Message</label>
        <textarea id="c-msg" className="textarea" value={message} onChange={(e) => set_message(e.target.value)} placeholder="Describe the issue — include tx hash or trading login if relevant." required />
      </div>
      {error && <div className="form-error">{error}</div>}
      <div>
        <button type="submit" className="btn btn-lime" disabled={busy}>
          {busy ? "Sending…" : "Send message"} <IconArrowRight size={15} />
        </button>
      </div>
    </form>
  );
}
