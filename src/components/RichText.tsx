import type { ReactNode } from "react";
import { IconStar } from "./Icons";

/** Minimal, safe markdown-ish renderer for ContentPage bodies. */
export function RichText({ body }: { body: string }) {
  const lines = body.replace(/\r\n/g, "\n").split("\n");
  const out: ReactNode[] = [];
  let list: string[] = [];
  let para: string[] = [];
  let key = 0;

  const inline = (text: string): ReactNode[] =>
    text.split(/(\*\*[^*]+\*\*)/g).map((chunk, i) => {
      if (chunk.startsWith("**") && chunk.endsWith("**")) {
        return <strong key={i}>{chunk.slice(2, -2)}</strong>;
      }
      return <span key={i}>{chunk}</span>;
    });

  const flushList = () => {
    if (list.length === 0) return;
    out.push(
      <ul key={`ul-${key++}`}>
        {list.map((li, i) => (
          <li key={i}>{inline(li)}</li>
        ))}
      </ul>,
    );
    list = [];
  };
  const flushPara = () => {
    if (para.length === 0) return;
    out.push(<p key={`p-${key++}`}>{inline(para.join(" "))}</p>);
    para = [];
  };

  for (const raw of lines) {
    const line = raw.trimEnd();
    if (line.startsWith("## ")) {
      flushPara();
      flushList();
      out.push(<h2 key={`h2-${key++}`}>{inline(line.slice(3))}</h2>);
    } else if (line.startsWith("### ")) {
      flushPara();
      flushList();
      out.push(<h3 key={`h3-${key++}`}>{inline(line.slice(4))}</h3>);
    } else if (line.startsWith("- ")) {
      flushPara();
      list.push(line.slice(2));
    } else if (line.trim() === "") {
      flushList();
      flushPara();
    } else {
      flushList();
      para.push(line.trim());
    }
  }
  flushList();
  flushPara();
  return <div className="rich">{out}</div>;
}

export function StarRating({ value = 4.5, size = 15 }: { value?: number; size?: number }) {
  const stars = [1, 2, 3, 4, 5];
  return (
    <span className="stars" aria-label={`${value} out of 5`}>
      {stars.map((s) => {
        const fill = value >= s ? 1 : value >= s - 0.5 ? 0.5 : 0;
        return (
          <span key={s} style={{ position: "relative", display: "inline-flex", width: size, height: size }}>
            <IconStar size={size} style={{ position: "absolute", inset: 0, opacity: 0.22 }} />
            <span style={{ position: "absolute", inset: 0, width: `${fill * 100}%`, overflow: "hidden" }}>
              <IconStar size={size} style={{ minWidth: size }} />
            </span>
          </span>
        );
      })}
    </span>
  );
}
