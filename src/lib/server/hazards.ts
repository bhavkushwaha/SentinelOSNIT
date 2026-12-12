import "server-only";

import { countryPoint } from "../gazetteer";
import { theatersForPoint } from "../theaters";
import type { Feed, HazardItem, Severity } from "../types";
import { cached, fetchJson, track } from "./http";

type UsgsFeed = {
  features: {
    id: string;
    properties: { mag: number; place: string; time: number; url: string; tsunami: number; alert: string | null };
    geometry: { coordinates: [number, number, number] };
  }[];
};

async function quakes(): Promise<HazardItem[]> {
  return cached("usgs", 5 * 60_000, async () => {
    const data = await fetchJson<UsgsFeed>(
      "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_week.geojson",
    );
    return data.features.map((f) => {
      const [lon, lat, depth] = f.geometry.coordinates;
      const p = f.properties;
      const severity: Severity =
        p.alert === "red" || p.mag >= 7 ? "critical" : p.alert === "orange" || p.mag >= 6 ? "high" : p.mag >= 5.2 ? "elevated" : "routine";
      return {
        id: `usgs-${f.id}`,
        kind: "hazard",
        hazard: "earthquake",
        title: `M${p.mag.toFixed(1)} ${p.place}`,
        url: p.url,
        lat,
        lon,
        magnitude: p.mag,
        detail: `Depth ${Math.round(depth)} km${p.tsunami ? ", tsunami flag raised" : ""}${p.alert ? `, PAGER ${p.alert}` : ""}`,
        publishedAt: new Date(p.time).toISOString(),
        severity,
        theaters: theatersForPoint(lat, lon),
      } satisfies HazardItem;
    });
  });
}

type EonetFeed = {
  events: {
    id: string;
    title: string;
    link: string;
    categories: { id: string; title: string }[];
    sources: { url: string }[];
    geometry: { date: string; type: string; coordinates: unknown; magnitudeValue?: number | null; magnitudeUnit?: string | null }[];
  }[];
};

const EONET_KIND: Record<string, HazardItem["hazard"]> = {
  wildfires: "wildfire",
  severeStorms: "storm",
  volcanoes: "volcano",
  floods: "flood",
  seaLakeIce: "ice",
};

async function eonet(): Promise<HazardItem[]> {
  return cached("eonet", 15 * 60_000, async () => {
    const data = await fetchJson<EonetFeed>("https://eonet.gsfc.nasa.gov/api/v3/events?status=open&days=20&limit=300");
    const out: HazardItem[] = [];
    for (const e of data.events) {
      const g = [...e.geometry].reverse().find((x) => x.type === "Point");
      if (!g) continue;
      const [lon, lat] = g.coordinates as [number, number];
      const kind = EONET_KIND[e.categories[0]?.id] ?? "other";
      // Prescribed burns are routine noise for this dashboard.
      if (/prescribed|\bRX\b/i.test(e.title)) continue;
      out.push({
        id: `eonet-${e.id}`,
        kind: "hazard",
        hazard: kind,
        title: e.title,
        url: e.sources[0]?.url ?? e.link,
        lat,
        lon,
        detail: `${e.categories.map((c) => c.title).join(", ")}${g.magnitudeValue ? `, ${g.magnitudeValue} ${g.magnitudeUnit ?? ""}` : ""}`,
        publishedAt: new Date(g.date).toISOString(),
        severity: kind === "volcano" || kind === "storm" ? "elevated" : "routine",
        theaters: theatersForPoint(lat, lon),
      });
    }
    return out;
  });
}

type IodaSummary = {
  data: { scores: { overall: number }; event_cnt: number; entity: { code: string; name: string } }[];
};

async function outages(): Promise<HazardItem[]> {
  return cached("ioda", 10 * 60_000, async () => {
    const until = Math.floor(Date.now() / 1000);
    const from = until - 24 * 3600;
    const data = await fetchJson<IodaSummary>(
      `https://api.ioda.inetintel.cc.gatech.edu/v2/outages/summary?from=${from}&until=${until}&entityType=country&limit=40`,
      { timeoutMs: 20_000 },
    );
    const out: HazardItem[] = [];
    for (const d of data.data ?? []) {
      const pt = countryPoint(d.entity.name);
      if (!pt) continue;
      const s = d.scores.overall;
      out.push({
        id: `ioda-${d.entity.code}`,
        kind: "hazard",
        hazard: "outage",
        title: `Internet disruption: ${d.entity.name}`,
        url: `https://ioda.inetintel.cc.gatech.edu/country/${d.entity.code}`,
        lat: pt.lat,
        lon: pt.lon,
        detail: `${d.event_cnt} outage event${d.event_cnt === 1 ? "" : "s"} in 24h, IODA score ${s.toExponential(1)}`,
        publishedAt: new Date().toISOString(),
        severity: s > 1e9 ? "critical" : s > 1e7 ? "high" : s > 1e5 ? "elevated" : "routine",
        theaters: theatersForPoint(pt.lat, pt.lon),
      });
    }
    return out;
  });
}

export async function getHazards(): Promise<Feed<HazardItem>> {
  const runs = await Promise.all([
    track("usgs", "USGS earthquakes M4.5+", quakes),
    track("eonet", "NASA EONET", eonet),
    track("ioda", "IODA internet outages", outages),
  ]);
  return {
    items: runs.flatMap((r) => r.items).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)),
    sources: runs.map((r) => r.status),
    updatedAt: new Date().toISOString(),
  };
}
