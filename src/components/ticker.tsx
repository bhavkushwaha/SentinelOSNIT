"use client";

import { useMemo } from "react";

import { useNow } from "@/hooks/use-feed";
import type { WireItem } from "@/lib/types";

export function Ticker({ items, onSelect }: { items: WireItem[]; onSelect: (w: WireItem) => void }) {
  const now = useNow(60_000);
  const top = useMemo(() => {
    const cutoff = now - 12 * 3600_000;
    return items
      .filter((w) => (w.severity === "critical" || w.severity === "high") && new Date(w.publishedAt).getTime() > cutoff)
      .slice(0, 24);
  }, [items, now]);

  return (
    <footer className="ticker" aria-label="Priority headlines">
      <div className="tick-label">
        <span className="live-dot" />
        Priority, 12h
      </div>
      {top.length === 0 ? (
        <span className="faint" style={{ paddingLeft: 16, fontSize: 13 }}>
          No high-severity reporting in the last 12 hours.
        </span>
      ) : (
        <div className="tick-viewport">
        <div className="tick-track" style={{ ["--dur" as string]: `${Math.max(60, top.length * 9)}s` }}>
          {[...top, ...top].map((w, i) => (
            <button key={`${w.id}-${i}`} className="tick-item" onClick={() => onSelect(w)} tabIndex={i < top.length ? 0 : -1}>
              <span className={`sev-pill sev-${w.severity}`} />
              {w.title}
              <span className="src">{w.source}</span>
            </button>
          ))}
        </div>
        </div>
      )}
    </footer>
  );
}
