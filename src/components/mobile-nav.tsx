"use client";

import { Globe2, LayoutList, PanelsTopLeft, Search } from "lucide-react";

export type MobileView = "map" | "feed" | "rail";

/** Bottom tab bar for phones and portrait tablets. Hidden by CSS on wider screens. */
export function MobileNav({
  view,
  setView,
  counts,
  onSearch,
}: {
  view: MobileView;
  setView: (v: MobileView) => void;
  counts: { feed: number; rail: number };
  onSearch: () => void;
}) {
  const tabs: { id: MobileView; label: string; icon: React.ReactNode; count?: number }[] = [
    { id: "map", label: "Map", icon: <Globe2 size={19} /> },
    { id: "feed", label: "Feed", icon: <LayoutList size={19} />, count: counts.feed },
    { id: "rail", label: "Monitor", icon: <PanelsTopLeft size={19} />, count: counts.rail },
  ];
  return (
    <nav className="tabbar" aria-label="Sections">
      {tabs.map((t) => (
        <button key={t.id} className="tab" aria-current={view === t.id ? "page" : undefined} onClick={() => setView(t.id)}>
          {t.icon}
          <span>{t.label}</span>
          {t.count !== undefined && t.count > 0 && <span className="tab-count">{t.count > 999 ? "999+" : t.count}</span>}
        </button>
      ))}
      <button className="tab" onClick={onSearch}>
        <Search size={19} />
        <span>Search</span>
      </button>
    </nav>
  );
}
