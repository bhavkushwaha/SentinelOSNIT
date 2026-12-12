"use client";

/* eslint-disable @next/next/no-img-element */

import { MapPin, Search, X } from "lucide-react";
import { useMemo, useState } from "react";

import { useNow } from "@/hooks/use-feed";
import { CATEGORY_LABEL, timeAgo } from "@/lib/format";
import type { Category, SocialItem, WireItem } from "@/lib/types";

import type { IntelItem } from "./command-center";
import type { Selection } from "./globe";

export type FeedFilters = {
  mode: "all" | "wire" | "social";
  minSeverity: "all" | "elevated" | "high";
  categories: Category[];
  query: string;
  place: string | null;
};

const PLATFORM_LABEL: Record<SocialItem["platform"], string> = {
  bluesky: "BSKY",
  reddit: "RDT",
  x: "X",
  telegram: "TG",
};

const FILTER_CATEGORIES: Category[] = [
  "kinetic",
  "air",
  "missile",
  "naval",
  "nuclear",
  "diplomatic",
  "political",
  "humanitarian",
  "cyber",
  "economic",
];

function WireRow({ w, now }: { w: WireItem; now: number }) {
  return (
    <div className={w.imageUrl ? "row-with-thumb" : undefined}>
      <div className="row-body">
        <div className="row-meta">
          <span className="src">{w.source}</span>
          <span className="when">{now ? timeAgo(w.publishedAt, now) : ""}</span>
        </div>
        <div className="row-title">{w.title}</div>
        <div className="row-tags">
          {w.geo && (
            <span className="place">
              <MapPin size={10} />
              {w.geo.place}
            </span>
          )}
          {w.categories
            .filter((c) => c !== "general")
            .slice(0, 3)
            .map((c) => (
              <span key={c}>{CATEGORY_LABEL[c]}</span>
            ))}
        </div>
      </div>
      {w.imageUrl && (
        <img
          className="thumb"
          src={w.imageUrl}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={(e) => (e.currentTarget.style.display = "none")}
        />
      )}
    </div>
  );
}

function SocialRow({ s, now }: { s: SocialItem; now: number }) {
  return (
    <div className="row-body">
      <div className="row-meta">
        <span className="platform">{PLATFORM_LABEL[s.platform]}</span>
        {s.avatar && <img className="avatar" src={s.avatar} alt="" loading="lazy" referrerPolicy="no-referrer" />}
        <span className="src">{s.author}</span>
        <span className="faint" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {s.handle}
        </span>
        <span className="when">{now ? timeAgo(s.publishedAt, now) : ""}</span>
      </div>
      <div className="row-text">{s.text}</div>
      {s.geo && (
        <div className="row-tags">
          <span className="place">
            <MapPin size={10} />
            {s.geo.place}
          </span>
        </div>
      )}
    </div>
  );
}

export function IntelFeed({
  items,
  all,
  filters,
  setFilters,
  toggleCategory,
  loading,
  selection,
  onSelect,
  onClearPlace,
}: {
  items: IntelItem[];
  all: IntelItem[];
  filters: FeedFilters;
  setFilters: React.Dispatch<React.SetStateAction<FeedFilters>>;
  toggleCategory: (c: Category) => void;
  loading: boolean;
  selection: Selection | null;
  onSelect: (i: IntelItem) => void;
  onClearPlace: () => void;
}) {
  const [limit, setLimit] = useState(120);
  const now = useNow(30_000);

  const catCounts = useMemo(() => {
    const m = new Map<Category, number>();
    for (const i of all) for (const c of i.categories) m.set(c, (m.get(c) ?? 0) + 1);
    return m;
  }, [all]);

  const wireCount = all.filter((i) => i.kind === "wire").length;

  return (
    <section className="feed" aria-label="Intel feed">
      <div className="panel-head">
        <span className="panel-title">Intel feed</span>
        <span className="count">{items.length}</span>
        <div className="segmented" style={{ marginLeft: "auto" }} role="group" aria-label="Source type">
          {(
            [
              ["all", "All"],
              ["wire", `Wire ${wireCount}`],
              ["social", `Social ${all.length - wireCount}`],
            ] as const
          ).map(([v, label]) => (
            <button key={v} aria-pressed={filters.mode === v} onClick={() => setFilters((f) => ({ ...f, mode: v }))}>
              {label}
            </button>
          ))}
        </div>
      </div>

      <label className="search">
        <Search size={14} />
        <span className="sr-only">Search the feed</span>
        <input
          value={filters.query}
          onChange={(e) => setFilters((f) => ({ ...f, query: e.target.value }))}
          placeholder="Filter by keyword, source or handle"
        />
        {filters.query && (
          <button className="icon-btn" style={{ height: 22, padding: "0 4px", border: 0 }} onClick={() => setFilters((f) => ({ ...f, query: "" }))} aria-label="Clear search">
            <X size={13} />
          </button>
        )}
      </label>

      <div className="chips">
        <div className="segmented" role="group" aria-label="Minimum severity" style={{ marginRight: 6 }}>
          {(
            [
              ["all", "Any"],
              ["elevated", "Elevated+"],
              ["high", "High+"],
            ] as const
          ).map(([v, label]) => (
            <button key={v} aria-pressed={filters.minSeverity === v} onClick={() => setFilters((f) => ({ ...f, minSeverity: v }))}>
              {label}
            </button>
          ))}
        </div>
        {filters.place && (
          <button className="chip" aria-pressed="true" onClick={onClearPlace}>
            <MapPin size={11} /> {filters.place} <X size={11} />
          </button>
        )}
        {FILTER_CATEGORIES.filter((c) => catCounts.get(c)).map((c) => (
          <button key={c} className="chip" aria-pressed={filters.categories.includes(c)} onClick={() => toggleCategory(c)}>
            {CATEGORY_LABEL[c]} <span className="count">{catCounts.get(c)}</span>
          </button>
        ))}
      </div>

      <div className="scroll" style={{ flex: 1 }}>
        {loading && items.length === 0 && (
          <div className="empty">
            <b>Pulling the first sweep</b>
            Reading about two dozen wires, Bluesky and Reddit. This takes a few seconds on first load.
          </div>
        )}
        {!loading && items.length === 0 && (
          <div className="empty">
            <b>Nothing matches these filters</b>
            Widen the severity, clear a category, or switch to the Global theater.
          </div>
        )}
        {items.slice(0, limit).map((i) => (
          <button
            key={i.id}
            className="row"
            aria-current={selection?.kind === "item" && selection.id === i.id}
            onClick={() => onSelect(i)}
          >
            <span className={`sev-bar sev-${i.severity}`} title={`Severity: ${i.severity}`} />
            {i.kind === "wire" ? <WireRow w={i} now={now} /> : <SocialRow s={i} now={now} />}
          </button>
        ))}
        {items.length > limit && (
          <div style={{ padding: 14 }}>
            <button className="btn btn-quiet" onClick={() => setLimit((l) => l + 150)}>
              Show {Math.min(150, items.length - limit)} more
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
