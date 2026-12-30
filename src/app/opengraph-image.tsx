import { ImageResponse } from "next/og";

export const alt = "Kestrel Funding — Trade up to $4,000,000 with no evaluation";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background: "linear-gradient(135deg, #050A12 0%, #0A1220 55%, #10203a 100%)",
          color: "#FFFFFF",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: 14,
              background: "#D4FF00",
              color: "#050A12",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 30,
              fontWeight: 800,
            }}
          >
            K
          </div>
          <div style={{ fontSize: 32, fontWeight: 700, letterSpacing: -1 }}>Kestrel Funding</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div
            style={{
              display: "flex",
              fontSize: 20,
              fontWeight: 700,
              letterSpacing: 4,
              color: "#D4FF00",
              textTransform: "uppercase",
            }}
          >
            Prop trading · Simulated accounts · USDT TRC20 payouts
          </div>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 18,
              fontSize: 74,
              fontWeight: 800,
              lineHeight: 1.02,
              letterSpacing: -3,
              maxWidth: 1000,
            }}
          >
            <span>Trade up to</span>
            <span style={{ color: "#D4FF00" }}>$4,000,000</span>
            <span>with no evaluation.</span>
          </div>
          <div style={{ fontSize: 26, color: "#B4BCC9", maxWidth: 900, lineHeight: 1.35 }}>
            Instant funding from $15k. Keep up to 95% of profits. Payouts in USDT TRC20.
          </div>
        </div>

        <div style={{ display: "flex", gap: 36, fontSize: 22, color: "#7A8595" }}>
          <span>
            <span style={{ color: "#D4FF00", fontWeight: 700 }}>$15k–$4M</span> account sizes
          </span>
          <span>
            <span style={{ color: "#D4FF00", fontWeight: 700 }}>95%</span> profit split
          </span>
          <span>
            <span style={{ color: "#D4FF00", fontWeight: 700 }}>IF30 · IF35</span> active promos
          </span>
        </div>
      </div>
    ),
    { ...size },
  );
}
