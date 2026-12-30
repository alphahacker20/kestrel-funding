export function DisclaimerBar({ text }: { text: string }) {
  return (
    <div className="topbar-disclaimer" role="note">
      {text}
    </div>
  );
}

export function PromoBars({
  bar1,
  bar2,
  seasonal_text,
  seasonal_active,
}: {
  bar1: string;
  bar2: string;
  seasonal_text: string;
  seasonal_active: boolean;
}) {
  return (
    <div className="promo-stack">
      {bar1 && (
        <div className="promo-bar">
          <strong>{bar1.split("—")[0].trim()}</strong>
          {bar1.includes("—") ? ` — ${bar1.split("—").slice(1).join("—").trim()}` : ""}
        </div>
      )}
      {bar2 && <div className="promo-bar">{bar2}</div>}
      {seasonal_active && seasonal_text && <div className="promo-bar seasonal">{seasonal_text}</div>}
    </div>
  );
}
