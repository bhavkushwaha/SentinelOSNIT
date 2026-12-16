"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";

import { useFeed, useNow } from "@/hooks/use-feed";
import { sevRank } from "@/lib/format";
import { THEATERS } from "@/lib/theaters";
import type {
  AdvisoryItem,
  Aircraft,
  AircraftRole,
  Category,
  CyberItem,
  HazardItem,
  MarketQuote,
  Severity,
  SocialItem,
  SourceStatus,
  TheaterId,
  WireItem,
} from "@/lib/types";

import { ActivityStrip } from "./activity-strip";
import { CommandPalette } from "./command-palette";
import { Drawer } from "./drawer";
import type { Hotspot, LayerId, Selection } from "./globe";
import { IntelFeed, type FeedFilters } from "./intel-feed";
import { LayerDock } from "./layer-dock";
import { MobileNav, type MobileView } from "./mobile-nav";
import { Rail } from "./rail";
import { Ticker } from "./ticker";
import { TopBar } from "./top-bar";

const Globe = dynamic(() => import("./globe").then((m) => m.Globe), {
  ssr: false,
  loading: () => <div className="globe-wrap" />,
});

export type IntelItem = WireItem | SocialItem;

export type Data = {
  wire: WireItem[];
  social: SocialItem[];
  air: Aircraft[];
  hazards: HazardItem[];
  cyber: CyberItem[];
  advisories: AdvisoryItem[];
  markets: MarketQuote[];
};

const DEFAULT_LAYERS: Record<LayerId, boolean> = {
  hotspots: true,
  aircraft: true,
  quakes: true,
  events: false,
  outages: true,
  advisories: false,
};

const SEV_MIN: Record<FeedFilters["minSeverity"], number> = { all: 0, elevated: 1, high: 2 };

export function CommandCenter() {
  const wire = useFeed<WireItem>("/api/wire", 90_000);
  const social = useFeed<SocialItem>("/api/social", 120_000);
  const air = useFeed<Aircraft>("/api/air", 30_000);
  const hazards = useFeed<HazardItem>("/api/hazards", 300_000);
  const cyber = useFeed<CyberItem>("/api/cyber", 1_800_000);
  const advisories = useFeed<AdvisoryItem>("/api/advisories", 3_600_000);
  const markets = useFeed<MarketQuote>("/api/markets", 300_000);

  const now = useNow(60_000);
  const [theater, setTheater] = useState<TheaterId>("global");
  const [layers, setLayers] = useState(DEFAULT_LAYERS);
  const [selection, setSelectionRaw] = useState<Selection | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [view, setView] = useState<MobileView>("map");
  const [railOpen, setRailOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [airRole, setAirRole] = useState<AircraftRole | null>(null);
  const [filters, setFilters] = useState<FeedFilters>({
    mode: "all",
    minSeverity: "all",
    categories: [],
    query: "",
    place: null,
  });

  // Every new selection opens the detail panel; "Show on map" hides it but keeps the ring.
  const setSelection = useCallback((s: Selection | null) => {
    setSelectionRaw(s);
    setDetailOpen(!!s && s.kind !== "place");
  }, []);

  const isPhone = () => typeof window !== "undefined" && window.matchMedia("(max-width: 899px)").matches;

  const data: Data = useMemo(
    () => ({
      wire: wire.data?.items ?? [],
      social: social.data?.items ?? [],
      air: air.data?.items ?? [],
      hazards: hazards.data?.items ?? [],
      cyber: cyber.data?.items ?? [],
      advisories: advisories.data?.items ?? [],
      markets: markets.data?.items ?? [],
    }),
    [wire.data, social.data, air.data, hazards.data, cyber.data, advisories.data, markets.data],
  );

  const sources: SourceStatus[] = useMemo(
    () =>
      [wire, social, air, hazards, cyber, advisories, markets].flatMap((f) => f.data?.sources ?? []),
    [wire, social, air, hazards, cyber, advisories, markets],
  );

  // everything in the current theater, newest first
  const theaterIntel: IntelItem[] = useMemo(() => {
    const all: IntelItem[] = [...data.wire, ...data.social];
    return all
      .filter((i) => i.theaters.includes(theater))
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  }, [data.wire, data.social, theater]);

  // what the feed and the hotspots show after filters
  const visibleIntel = useMemo(() => {
    const q = filters.query.trim().toLowerCase();
    const min = SEV_MIN[filters.minSeverity];
    return theaterIntel.filter((i) => {
      if (filters.mode !== "all" && i.kind !== filters.mode) return false;
      if (sevRank(i.severity) < min) return false;
      if (filters.categories.length && !filters.categories.some((c) => i.categories.includes(c))) return false;
      if (filters.place && i.geo?.place !== filters.place) return false;
      if (q) {
        const hay = i.kind === "wire" ? `${i.title} ${i.summary ?? ""} ${i.source}` : `${i.text} ${i.author} ${i.handle}`;
        if (!hay.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [theaterIntel, filters]);

  const hotspots: Hotspot[] = useMemo(() => {
    const byPlace = new Map<string, Hotspot & { best: number }>();
    const cutoff = now - 36 * 3600_000;
    for (const i of visibleIntel) {
      if (!i.geo || new Date(i.publishedAt).getTime() < cutoff) continue;
      const key = i.geo.place;
      const cur = byPlace.get(key);
      const title = i.kind === "wire" ? i.title : i.text.split("\n")[0];
      if (!cur) {
        byPlace.set(key, {
          id: key,
          place: key,
          country: i.geo.country,
          lat: i.geo.lat,
          lon: i.geo.lon,
          count: 1,
          severity: i.severity,
          headline: title,
          best: i.score,
        });
      } else {
        cur.count++;
        if (sevRank(i.severity) > sevRank(cur.severity)) cur.severity = i.severity;
        if (i.score > cur.best) {
          cur.best = i.score;
          cur.headline = title;
        }
      }
    }
    return [...byPlace.values()].sort((a, b) => a.count - b.count);
  }, [visibleIntel, now]);

  const theaterAir = useMemo(
    () => data.air.filter((a) => a.theaters.includes(theater) && (!airRole || a.role === airRole)),
    [data.air, theater, airRole],
  );

  const select = useCallback(
    (s: Selection) => {
      if (s.kind === "place") {
        setFilters((f) => ({ ...f, place: s.id }));
        setSelection(s);
        // on a phone the feed is a separate screen, so take the reader to it
        if (isPhone()) setView("feed");
        return;
      }
      setSelection(s);
    },
    [setFilters, setSelection],
  );

  const clearSelection = useCallback(() => {
    setSelectionRaw((s) => {
      if (s?.kind === "place") setFilters((f) => ({ ...f, place: null }));
      return null;
    });
    setDetailOpen(false);
  }, []);

  // keyboard: Ctrl/Cmd+K or "/" for the palette, 1-7 for theaters, Esc to close
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement)?.closest("input, textarea, [contenteditable]");
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing)) {
        e.preventDefault();
        setPaletteOpen((o) => !o);
        return;
      }
      if (typing || paletteOpen) return;
      if (e.key === "Escape") {
        if (railOpen) setRailOpen(false);
        else clearSelection();
      }
      const n = Number(e.key);
      if (n >= 1 && n <= THEATERS.length && !e.metaKey && !e.ctrlKey && !e.altKey) {
        setTheater(THEATERS[n - 1].id);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [paletteOpen, clearSelection, railOpen]);

  const heat = useMemo(() => {
    const out = {} as Record<TheaterId, Severity>;
    const cutoff = now - 6 * 3600_000;
    for (const t of THEATERS) {
      const recent = data.wire.filter(
        (w) => w.theaters.includes(t.id) && new Date(w.publishedAt).getTime() > cutoff,
      );
      const crit = recent.filter((w) => w.severity === "critical").length;
      const high = recent.filter((w) => w.severity === "high").length;
      out[t.id] = crit >= 2 ? "critical" : high >= 6 || crit === 1 ? "high" : high >= 2 ? "elevated" : "routine";
    }
    return out;
  }, [data.wire, now]);

  const toggleCategory = (c: Category) =>
    setFilters((f) => ({
      ...f,
      categories: f.categories.includes(c) ? f.categories.filter((x) => x !== c) : [...f.categories, c],
    }));

  return (
    <div className="shell" data-view={view} data-rail={railOpen ? "open" : "closed"}>
      <TopBar
        theater={theater}
        onTheater={(t) => {
          setTheater(t);
          setFilters((f) => ({ ...f, place: null }));
          setSelection(null);
        }}
        heat={heat}
        sources={sources}
        onPalette={() => setPaletteOpen(true)}
        railOpen={railOpen}
        onToggleRail={() => setRailOpen((o) => !o)}
      />

      <IntelFeed
        items={visibleIntel}
        all={theaterIntel}
        filters={filters}
        setFilters={setFilters}
        toggleCategory={toggleCategory}
        loading={wire.loading && social.loading}
        selection={selection}
        onSelect={(i) => setSelection({ kind: "item", id: i.id, lat: i.geo?.lat, lon: i.geo?.lon })}
        onClearPlace={() => {
          setFilters((f) => ({ ...f, place: null }));
          if (selection?.kind === "place") setSelection(null);
        }}
      />

      <main className="center">
        <div style={{ position: "relative", minHeight: 0, display: "grid" }}>
          <Globe
            theater={theater}
            layers={layers}
            hotspots={layers.hotspots ? hotspots : []}
            aircraft={theaterAir}
            hazards={data.hazards}
            advisories={data.advisories}
            selection={selection}
            onSelect={select}
          />
          <LayerDock
            layers={layers}
            setLayers={setLayers}
            counts={{
              hotspots: hotspots.length,
              aircraft: theaterAir.length,
              quakes: data.hazards.filter((h) => h.hazard === "earthquake").length,
              events: data.hazards.filter((h) => h.hazard !== "earthquake" && h.hazard !== "outage").length,
              outages: data.hazards.filter((h) => h.hazard === "outage").length,
              advisories: data.advisories.filter((a) => a.level >= 3).length,
            }}
          />
        </div>
        <ActivityStrip theater={theater} items={theaterIntel} onCategory={toggleCategory} active={filters.categories} />
      </main>

      <aside className="rail" aria-label="Panels">
        <button className="icon-btn rail-close" onClick={() => setRailOpen(false)} aria-label="Close panels">
          Close panels
        </button>
        <Rail
          theater={theater}
          data={data}
          air={theaterAir}
          airRole={airRole}
          setAirRole={setAirRole}
          onSelect={setSelection}
          loading={{ air: air.loading, hazards: hazards.loading, cyber: cyber.loading, advisories: advisories.loading, markets: markets.loading }}
        />
      </aside>

      {selection && detailOpen && (
        <div className="detail-layer">
          <Drawer
            selection={selection}
            data={data}
            onClose={clearSelection}
            onSelect={setSelection}
            onShowOnMap={() => {
              setDetailOpen(false);
              setRailOpen(false);
              setView("map");
            }}
          />
        </div>
      )}

      <Ticker items={data.wire} onSelect={(w) => setSelection({ kind: "item", id: w.id, lat: w.geo?.lat, lon: w.geo?.lon })} />

      <MobileNav
        view={view}
        setView={setView}
        counts={{ feed: visibleIntel.length, rail: theaterAir.length }}
        onSearch={() => setPaletteOpen(true)}
      />

      {paletteOpen && (
        <CommandPalette
          data={data}
          onClose={() => setPaletteOpen(false)}
          onTheater={setTheater}
          onSelect={(s) => {
            setPaletteOpen(false);
            setSelection(s);
          }}
          onToggleLayer={(l) => setLayers((x) => ({ ...x, [l]: !x[l] }))}
          layers={layers}
        />
      )}
    </div>
  );
}
