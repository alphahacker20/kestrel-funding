"use client";

import { useEffect } from "react";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("kestrel runtime error:", error);
  }, [error]);

  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: "40px 18px", textAlign: "center" }}>
      <div style={{ maxWidth: 520 }}>
        <div className="mono lime" style={{ fontSize: 13, letterSpacing: "0.2em", fontWeight: 700 }}>
          SOMETHING WENT WRONG
        </div>
        <h1 style={{ fontSize: "clamp(30px, 4.6vw, 46px)", letterSpacing: "-0.04em", margin: "14px 0 12px" }}>
          The desk hit an unexpected error.
        </h1>
        <p className="secondary" style={{ fontSize: 16, marginBottom: 26 }}>
          No order or payment was changed. Try the action again, or head back to the home page. If you were in the middle of a
          USDT payment, your order code and checkout link in your email still work.
        </p>
        <div className="flex gap-12 wrap" style={{ justifyContent: "center" }}>
          <button type="button" className="btn btn-lime" onClick={() => reset()}>
            Try again
          </button>
          <a href="/" className="btn btn-ghost">
            Back to home
          </a>
          <a href="/contact" className="btn btn-ghost">
            Contact support
          </a>
        </div>
      </div>
    </div>
  );
}
