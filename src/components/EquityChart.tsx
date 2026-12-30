"use client";

import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export interface EquityPoint {
  label: string;
  equity: number;
  balance: number;
  start?: number;
}

export function EquityChart({ points, currency = "USD" }: { points: EquityPoint[]; currency?: string }) {
  const prefix = currency === "ZAR" ? "R" : "$";
  const fmt = (v: number) => `${prefix}${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v.toFixed(0)}`;
  return (
    <div className="chart-box">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={points} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="eqFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#D4FF00" stopOpacity={0.35} />
              <stop offset="100%" stopColor="#D4FF00" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="rgba(255,255,255,0.07)" vertical={false} />
          <XAxis dataKey="label" tick={{ fill: "#7A8595", fontSize: 11 }} tickLine={false} axisLine={false} minTickGap={24} />
          <YAxis
            tick={{ fill: "#7A8595", fontSize: 11 }}
            tickLine={false}
            axisLine={false}
            width={56}
            domain={["auto", "auto"]}
            tickFormatter={fmt}
          />
          <Tooltip
            contentStyle={{ background: "#0A1220", border: "1px solid rgba(255,255,255,0.12)", borderRadius: 10, fontSize: 12 }}
            labelStyle={{ color: "#B4BCC9" }}
            formatter={(value, name) => {
              const num = typeof value === "number" ? value : Number(value ?? 0);
              const key = String(name ?? "");
              return [
                `${prefix}${num.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
                key === "equity" ? "Equity" : key === "start" ? "Starting balance" : "Balance",
              ];
            }}
          />
          <Area type="monotone" dataKey="start" stroke="rgba(77,163,255,0.55)" strokeDasharray="4 4" strokeWidth={1} fill="none" dot={false} isAnimationActive={false} name="start" />
          <Area type="monotone" dataKey="equity" stroke="#D4FF00" strokeWidth={2} fill="url(#eqFill)" dot={false} name="equity" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
