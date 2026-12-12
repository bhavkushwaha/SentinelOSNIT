"use client";

import { useMemo } from "react";

import { useNow } from "@/hooks/use-feed";
import { CATEGORY_LABEL, SEVERITY_COLOR, SEVERITY_ORDER } from "@/lib/format";
import type { Category, Severity, TheaterId } from "@/lib/types";

import type { IntelItem } from "./command-center";

const WEIGHT: Record<Severity, number> = { critical: 6, high: 3, elevated: 1, routine: 0.25 };
const HOURS = 24;

/**
 * Activity index: severity-weighted reporting over the last 6 hours compared
 * with the 24-hour average for the same window length. 50 means a normal
 * pace; 100 means double.
 */
function activityIndex(items: IntelItem[], now: number) {
  let recent = 0;
  let day = 0;
  for (const i of items) {
    const age = now - new Date(i.publishedAt).getTime();
    if (age < 0 || age > 24 * 3600_000) continue;
    const w = WEIGHT[i.severity];
    day += w;
    if (age < 6 * 3600_000) recent += w;
  }
  if (day < 3) return null;
  return Math.min(100, Math.round((recent / (day / 4)) * 50));
}

export function ActivityStrip({
  theater,
  items,
  onCategory,
  active,
}: {
  theater: TheaterId;
  items: IntelItem[];
  onCategory: (c: Category) => void;
  active: Category[];
}) {
  const now = useNow(60_000);

  const { bins, max, index, cats } = useMemo(() => {
    const bins = Array.from({ length: HOURS }, () => ({ critical: 0, high: 0, elevated: 0, routine: 0 }));
    const cats = new Map<Category, number>();
    if (!now) return { bins, max: 1, index: null, cats: [] as [Category, number][] };
    for (const i of items) {
      const h = Math.floor((now - new Date(i.publishedAt).getTime()) / 3600_000);
      if (h < 0 || h >= HOURS) continue;
      bins[HOURS - 1 - h][i.severity]++;
      for (const c of i.categories) if (c !== "general") cats.set(c, (cats.get(c) ?? 0) + 1);
    }
    const max = Math.max(1, ...bins.map((b) => b.critical + b.high + b.elevated + b.routine));
    return {
      bins,
      max,
      index: activityIndex(items, now),
      cats: [...cats.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8),
    };
  }, [items, now]);

  const tone =
    index === null ? "var(--fg-faint)" : index >= 75 ? "var(--crimson)" : index >= 58 ? "var(--amber)" : "var(--ice)";
  const note =
    index === null
      ? "Not enough reporting yet"
      : index >= 75
        ? "Well above the 24h pace"
        : index >= 58
          ? "Above the 24h pace"
          : index >= 42
            ? "In line with the 24h pace"
            : "Quieter than the 24h pace";

  return (
    <div className="strip" key={theater}>
      <div title="Severity-weighted reporting in the last 6 hours against the 24-hour average. 50 is a normal pace.">
        <div className="strip-label">Activity index, 6h</div>
        <div className="index-num" style={{ color: tone }}>
          {index ?? "–"}
        </div>
        <div className="index-note">{note}</div>
      </div>
      <div>
        <div className="strip-label">
          <span>Reports per hour, last 24h</span>
          <span style={{ display: "flex", gap: 10 }}>
            {SEVERITY_ORDER.slice(0, 3).map((s) => (
              <span key={s} style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                <span style={{ width: 7, height: 7, background: SEVERITY_COLOR[s], borderRadius: 1 }} />
                {s}
              </span>
            ))}
          </span>
        </div>
        <div className="bars" role="img" aria-label="Hourly report volume for the last 24 hours, by severity">
          {bins.map((b, i) => {
            const total = b.critical + b.high + b.elevated + b.routine;
            return (
              <div className="bar" key={i} title={`${HOURS - 1 - i}h ago: ${total} reports`}>
                {SEVERITY_ORDER.slice()
                  .reverse()
                  .map((s) => (
                    <span
                      key={s}
                      style={{
                        height: `${(b[s] / max) * 100}%`,
                        background: SEVERITY_COLOR[s],
                        opacity: s === "routine" ? 0.45 : 0.9,
                      }}
                    />
                  ))}
              </div>
            );
          })}
        </div>
      </div>
      <div>
        <div className="strip-label">Top themes, 24h</div>
        <div className="cat-list">
          {cats.map(([c, n]) => (
            <div
              key={c}
              role="button"
              tabIndex={0}
              style={{ cursor: "pointer", color: active.includes(c) ? "var(--fg)" : undefined }}
              onClick={() => onCategory(c)}
              onKeyDown={(e) => e.key === "Enter" && onCategory(c)}
            >
              {CATEGORY_LABEL[c]} <b>{n}</b>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
