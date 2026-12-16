"use client";

import maplibregl, { type GeoJSONSource, type MapGeoJSONFeature, type StyleSpecification } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";

import { coord } from "@/lib/format";
import { THEATER_BY_ID } from "@/lib/theaters";
import type { AdvisoryItem, Aircraft, HazardItem, Severity, TheaterId } from "@/lib/types";

export type LayerId = "hotspots" | "aircraft" | "quakes" | "events" | "outages" | "advisories";

export type Hotspot = {
  id: string;
  place: string;
  country?: string;
  lat: number;
  lon: number;
  count: number;
  severity: Severity;
  headline: string;
};

export type Selection = { kind: "place" | "aircraft" | "hazard" | "advisory" | "item"; id: string; lat?: number; lon?: number };

type Props = {
  theater: TheaterId;
  layers: Record<LayerId, boolean>;
  hotspots: Hotspot[];
  aircraft: Aircraft[];
  hazards: HazardItem[];
  advisories: AdvisoryItem[];
  selection: Selection | null;
  onSelect: (s: Selection) => void;
};

export const ROLE_COLOR: Record<Aircraft["role"], string> = {
  tanker: "#4fe0b5",
  isr: "#f5a524",
  airlift: "#7cc4ff",
  bomber: "#f0475a",
  fighter: "#ff7a45",
  helicopter: "#a68cff",
  command: "#f2e27d",
  patrol: "#5fd0e8",
  uav: "#ff8fc8",
  other: "#8396ae",
};

const SEV_EXPR = [
  "match",
  ["get", "severity"],
  "critical",
  "#f0475a",
  "high",
  "#f5a524",
  "elevated",
  "#7cc4ff",
  "#5b7290",
] as unknown as maplibregl.ExpressionSpecification;

const LAYER_GROUPS: Record<LayerId, string[]> = {
  hotspots: ["hotspot-glow", "hotspot", "hotspot-label"],
  aircraft: ["aircraft", "aircraft-label"],
  quakes: ["quakes"],
  events: ["events"],
  outages: ["outages"],
  advisories: ["advisories"],
};

const BASE_STYLE: StyleSpecification = {
  version: 8,
  projection: { type: "globe" },
  glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
  sky: {
    "sky-color": "#0b1a2e",
    "horizon-color": "#16314f",
    "fog-color": "#0b1a2e",
    "sky-horizon-blend": 0.6,
    "horizon-fog-blend": 0.6,
    "fog-ground-blend": 0.9,
    "atmosphere-blend": ["interpolate", ["linear"], ["zoom"], 0, 0.85, 5, 0.6, 7, 0],
  },
  sources: {
    omt: {
      type: "vector",
      url: "https://tiles.openfreemap.org/planet",
      attribution:
        '<a href="https://openfreemap.org" target="_blank">OpenFreeMap</a> <a href="https://www.openmaptiles.org/" target="_blank">© OpenMapTiles</a> <a href="https://www.openstreetmap.org/copyright" target="_blank">© OpenStreetMap</a>',
    },
  },
  layers: [
    { id: "land", type: "background", paint: { "background-color": "#0f1a28" } },
    {
      id: "landcover-ice",
      type: "fill",
      source: "omt",
      "source-layer": "landcover",
      filter: ["==", ["get", "class"], "ice"],
      paint: { "fill-color": "#132131", "fill-opacity": 0.8 },
    },
    {
      id: "water",
      type: "fill",
      source: "omt",
      "source-layer": "water",
      paint: { "fill-color": "#060b12" },
    },
    {
      id: "admin-1",
      type: "line",
      source: "omt",
      "source-layer": "boundary",
      minzoom: 3.5,
      filter: ["all", ["==", ["get", "admin_level"], 4], ["!=", ["get", "maritime"], 1]],
      paint: { "line-color": "#1d2c3f", "line-width": 0.6, "line-dasharray": [2, 2] },
    },
    {
      id: "borders",
      type: "line",
      source: "omt",
      "source-layer": "boundary",
      filter: ["all", ["==", ["get", "admin_level"], 2], ["!=", ["get", "maritime"], 1]],
      paint: {
        "line-color": ["case", ["==", ["get", "disputed"], 1], "#4a6a90", "#2c4260"],
        "line-width": ["interpolate", ["linear"], ["zoom"], 1, 0.6, 6, 1.4],
        "line-dasharray": ["case", ["==", ["get", "disputed"], 1], ["literal", [3, 2]], ["literal", [1, 0]]],
      },
    },
    {
      id: "roads",
      type: "line",
      source: "omt",
      "source-layer": "transportation",
      minzoom: 6,
      filter: ["in", ["get", "class"], ["literal", ["motorway", "trunk", "primary"]]],
      paint: { "line-color": "#1c2b3d", "line-width": 0.8 },
    },
    {
      id: "country-labels",
      type: "symbol",
      source: "omt",
      "source-layer": "place",
      filter: ["==", ["get", "class"], "country"],
      layout: {
        "text-field": ["coalesce", ["get", "name:en"], ["get", "name"]],
        "text-font": ["Noto Sans Regular"],
        "text-size": ["interpolate", ["linear"], ["zoom"], 1, 9, 5, 13],
        "text-max-width": 7,
        "text-letter-spacing": 0.04,
      },
      paint: { "text-color": "#4f6580", "text-halo-color": "#070c13", "text-halo-width": 1.2 },
    },
    {
      id: "city-labels",
      type: "symbol",
      source: "omt",
      "source-layer": "place",
      minzoom: 4.5,
      filter: ["in", ["get", "class"], ["literal", ["city", "town"]]],
      layout: {
        "text-field": ["coalesce", ["get", "name:en"], ["get", "name"]],
        "text-font": ["Noto Sans Regular"],
        "text-size": 11,
      },
      paint: { "text-color": "#6c8099", "text-halo-color": "#070c13", "text-halo-width": 1 },
    },
  ],
};

function planeImage(): ImageData {
  const size = 48;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  g.translate(size / 2, size / 2);
  g.fillStyle = "#fff";
  g.beginPath();
  // a stylised top-down airframe pointing north
  g.moveTo(0, -20);
  g.lineTo(3, -8);
  g.lineTo(18, 2);
  g.lineTo(18, 6);
  g.lineTo(3, 1);
  g.lineTo(2, 12);
  g.lineTo(7, 17);
  g.lineTo(7, 20);
  g.lineTo(0, 17);
  g.lineTo(-7, 20);
  g.lineTo(-7, 17);
  g.lineTo(-2, 12);
  g.lineTo(-3, 1);
  g.lineTo(-18, 6);
  g.lineTo(-18, 2);
  g.lineTo(-3, -8);
  g.closePath();
  g.fill();
  return g.getImageData(0, 0, size, size);
}

/**
 * Scales a theater's zoom to the map's size so the globe or region fits a
 * phone as well as a wide monitor. Theater zooms are tuned for ~880px.
 */
function fitZoom(map: maplibregl.Map, id: TheaterId) {
  const c = map.getContainer();
  const short = Math.max(240, Math.min(c.clientWidth, c.clientHeight));
  if (id === "global") return Math.log2((0.42 * short) / 81.5);
  return THEATER_BY_ID[id].zoom + Math.min(0.3, Math.log2(short / 880));
}

function fc(features: GeoJSON.Feature[]): GeoJSON.FeatureCollection {
  return { type: "FeatureCollection", features };
}

function point(lon: number, lat: number, properties: Record<string, unknown>): GeoJSON.Feature {
  return { type: "Feature", geometry: { type: "Point", coordinates: [lon, lat] }, properties };
}

function tipFor(f: MapGeoJSONFeature): HTMLElement {
  const p = f.properties as Record<string, string | number>;
  const el = document.createElement("div");
  el.className = "map-tip";
  const strong = document.createElement("div");
  strong.style.fontWeight = "600";
  const sub = document.createElement("div");
  sub.style.color = "var(--fg-dim)";
  sub.style.marginTop = "2px";
  switch (f.layer.id) {
    case "hotspot":
    case "hotspot-glow":
      strong.textContent = `${p.place}: ${p.count} report${Number(p.count) === 1 ? "" : "s"}`;
      sub.textContent = String(p.headline);
      break;
    case "aircraft":
      strong.textContent = `${p.callsign}  ${p.typeLabel || p.type || ""}`;
      sub.textContent = [p.alt ? `${Number(p.alt).toLocaleString()} ft` : "", p.speed ? `${p.speed} kt` : "", p.emergency ? String(p.emergency) : ""].filter(Boolean).join(", ");
      break;
    default:
      strong.textContent = String(p.title);
      sub.textContent = String(p.detail ?? "");
  }
  el.append(strong, sub);
  return el;
}

export function Globe({ theater, layers, hotspots, aircraft, hazards, advisories, selection, onSelect }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [ready, setReady] = useState(false);
  const [cursor, setCursor] = useState<string>("");
  const onSelectRef = useRef(onSelect);
  const spin = useRef(true);

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  // init once
  useEffect(() => {
    if (!box.current) return;
    const t = THEATER_BY_ID.global;
    const map = new maplibregl.Map({
      container: box.current,
      style: BASE_STYLE,
      center: t.center,
      zoom: t.zoom,
      attributionControl: { compact: true },
      maxPitch: 60,
      renderWorldCopies: false,
    });
    mapRef.current = map;
    map.jumpTo({ zoom: fitZoom(map, "global") });

    map.on("load", () => {
      map.addImage("plane", planeImage(), { sdf: true, pixelRatio: 2 });
      for (const id of ["hotspots", "aircraft", "quakes", "events", "outages", "advisories", "selected"]) {
        map.addSource(id, { type: "geojson", data: fc([]) });
      }

      map.addLayer({
        id: "advisories",
        type: "circle",
        source: "advisories",
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 5, 5, 9],
          "circle-color": "#f0475a",
          "circle-opacity": 0.12,
          "circle-stroke-color": "#f0475a",
          "circle-stroke-width": 1,
          "circle-stroke-opacity": 0.7,
        },
      });
      map.addLayer({
        id: "outages",
        type: "circle",
        source: "outages",
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 7, 5, 14],
          "circle-color": "transparent",
          "circle-stroke-color": "#a68cff",
          "circle-stroke-width": 2,
        },
      });
      map.addLayer({
        id: "events",
        type: "circle",
        source: "events",
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 2.5, 6, 5],
          "circle-color": "#ff7a45",
          "circle-opacity": 0.85,
        },
      });
      map.addLayer({
        id: "quakes",
        type: "circle",
        source: "quakes",
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["get", "mag"], 4.5, 3, 6, 7, 7.5, 15],
          "circle-color": "#f2e27d",
          "circle-opacity": 0.25,
          "circle-stroke-color": "#f2e27d",
          "circle-stroke-width": 1,
        },
      });
      map.addLayer({
        id: "hotspot-glow",
        type: "circle",
        source: "hotspots",
        paint: {
          "circle-radius": ["*", ["+", 6, ["*", 3.2, ["sqrt", ["get", "count"]]]], 1.9],
          "circle-color": SEV_EXPR,
          "circle-opacity": 0.14,
          "circle-blur": 0.8,
        },
      });
      map.addLayer({
        id: "hotspot",
        type: "circle",
        source: "hotspots",
        paint: {
          "circle-radius": ["+", 3, ["*", 2.2, ["sqrt", ["get", "count"]]]],
          "circle-color": SEV_EXPR,
          "circle-opacity": 0.9,
          "circle-stroke-color": "#070c13",
          "circle-stroke-width": 1,
        },
      });
      map.addLayer({
        id: "hotspot-label",
        type: "symbol",
        source: "hotspots",
        filter: [">=", ["get", "count"], 3],
        layout: {
          "text-field": ["concat", ["get", "place"], "  ", ["to-string", ["get", "count"]]],
          "text-font": ["Noto Sans Regular"],
          "text-size": 11,
          "text-offset": [0, 1.4],
          "text-anchor": "top",
          "text-optional": true,
        },
        paint: { "text-color": "#d7e3f1", "text-halo-color": "#070c13", "text-halo-width": 1.4 },
      });
      map.addLayer({
        id: "aircraft",
        type: "symbol",
        source: "aircraft",
        layout: {
          "icon-image": "plane",
          "icon-size": ["interpolate", ["linear"], ["zoom"], 1, 0.38, 6, 0.65],
          "icon-rotate": ["get", "track"],
          "icon-rotation-alignment": "map",
          "icon-allow-overlap": true,
          "icon-ignore-placement": true,
        },
        paint: { "icon-color": ["get", "color"], "icon-opacity": 0.95 },
      });
      map.addLayer({
        id: "aircraft-label",
        type: "symbol",
        source: "aircraft",
        minzoom: 4.2,
        layout: {
          "text-field": ["get", "callsign"],
          "text-font": ["Noto Sans Regular"],
          "text-size": 10,
          "text-offset": [0, 1.3],
          "text-anchor": "top",
          "text-optional": true,
        },
        paint: { "text-color": ["get", "color"], "text-halo-color": "#070c13", "text-halo-width": 1.2 },
      });
      map.addLayer({
        id: "selected",
        type: "circle",
        source: "selected",
        paint: {
          "circle-radius": 16,
          "circle-color": "transparent",
          "circle-stroke-color": "#ffffff",
          "circle-stroke-width": 1.5,
          "circle-stroke-opacity": 0.9,
        },
      });

      const popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 14, maxWidth: "300px" });
      const interactive = ["hotspot", "aircraft", "quakes", "events", "outages", "advisories"];
      for (const id of interactive) {
        map.on("mouseenter", id, () => (map.getCanvas().style.cursor = "pointer"));
        map.on("mouseleave", id, () => {
          map.getCanvas().style.cursor = "";
          popup.remove();
        });
        map.on("mousemove", id, (e) => {
          const f = e.features?.[0];
          if (!f) return;
          popup.setLngLat(e.lngLat).setDOMContent(tipFor(f)).addTo(map);
        });
        map.on("click", id, (e) => {
          const f = e.features?.[0];
          if (!f) return;
          const p = f.properties as Record<string, string>;
          const [lon, lat] = (f.geometry as GeoJSON.Point).coordinates;
          const kind =
            id === "hotspot" ? "place" : id === "aircraft" ? "aircraft" : id === "advisories" ? "advisory" : "hazard";
          onSelectRef.current({ kind, id: p.id, lat, lon });
        });
      }
      setReady(true);
    });

    let raf = 0;
    map.on("mousemove", (e) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setCursor(coord(e.lngLat.lat, e.lngLat.lng)));
    });

    // Slow idle rotation on the global view, stopped by any interaction.
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const stop = () => (spin.current = false);
    map.on("mousedown", stop);
    map.on("touchstart", stop);
    map.on("wheel", stop);
    const turn = () => {
      if (!spin.current || reduce || map.getZoom() > fitZoom(map, "global") + 0.3) return;
      const c = map.getCenter();
      map.easeTo({ center: [c.lng - 8, c.lat], duration: 4000, easing: (x) => x });
    };
    map.on("moveend", turn);
    map.once("idle", turn);

    return () => {
      cancelAnimationFrame(raf);
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // camera follows the theater
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const t = THEATER_BY_ID[theater];
    spin.current = theater === "global";
    map.flyTo({ center: t.center, zoom: fitZoom(map, theater), duration: 1600, essential: true });
  }, [theater]);

  // layer visibility
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    for (const [group, ids] of Object.entries(LAYER_GROUPS)) {
      for (const id of ids) map.setLayoutProperty(id, "visibility", layers[group as LayerId] ? "visible" : "none");
    }
  }, [layers, ready]);

  useEffect(() => {
    if (!ready) return;
    (mapRef.current?.getSource("hotspots") as GeoJSONSource | undefined)?.setData(
      fc(
        hotspots.map((h) =>
          point(h.lon, h.lat, { id: h.id, place: h.place, count: h.count, severity: h.severity, headline: h.headline }),
        ),
      ),
    );
  }, [hotspots, ready]);

  useEffect(() => {
    if (!ready) return;
    (mapRef.current?.getSource("aircraft") as GeoJSONSource | undefined)?.setData(
      fc(
        aircraft.map((a) =>
          point(a.lon, a.lat, {
            id: a.id,
            callsign: a.callsign,
            type: a.type ?? "",
            typeLabel: a.typeLabel ?? "",
            track: a.track ?? 0,
            alt: a.altitudeFt ?? 0,
            speed: a.speedKts ? Math.round(a.speedKts) : 0,
            emergency: a.emergency ?? "",
            color: a.emergency ? "#f0475a" : ROLE_COLOR[a.role],
          }),
        ),
      ),
    );
  }, [aircraft, ready]);

  useEffect(() => {
    if (!ready) return;
    const map = mapRef.current!;
    const by = (k: HazardItem["hazard"][]) => hazards.filter((h) => k.includes(h.hazard));
    const toF = (h: HazardItem) =>
      point(h.lon, h.lat, { id: h.id, title: h.title, detail: h.detail ?? "", mag: h.magnitude ?? 0 });
    (map.getSource("quakes") as GeoJSONSource).setData(fc(by(["earthquake"]).map(toF)));
    (map.getSource("events") as GeoJSONSource).setData(
      fc(by(["wildfire", "storm", "volcano", "flood", "ice", "other"]).map(toF)),
    );
    (map.getSource("outages") as GeoJSONSource).setData(fc(by(["outage"]).map(toF)));
  }, [hazards, ready]);

  useEffect(() => {
    if (!ready) return;
    (mapRef.current?.getSource("advisories") as GeoJSONSource | undefined)?.setData(
      fc(
        advisories
          .filter((a) => a.level >= 3 && a.geo)
          .map((a) =>
            point(a.geo!.lon, a.geo!.lat, {
              id: a.id,
              title: `${a.country}: level ${a.level}`,
              detail: a.level === 4 ? "Do not travel" : "Reconsider travel",
            }),
          ),
      ),
    );
  }, [advisories, ready]);

  // selection ring + camera
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const src = map.getSource("selected") as GeoJSONSource;
    if (selection?.lat === undefined || selection.lon === undefined) {
      src.setData(fc([]));
      return;
    }
    src.setData(fc([point(selection.lon, selection.lat, {})]));
    spin.current = false;
    map.flyTo({
      center: [selection.lon, selection.lat],
      zoom: Math.max(map.getZoom(), 4.2),
      duration: 1200,
      essential: true,
    });
  }, [selection, ready]);

  const t = THEATER_BY_ID[theater];
  return (
    <div className="globe-wrap">
      <div ref={box} className="globe" aria-label={`Map of ${t.label}`} role="region" />
      <div className="frame" />
      <div className="hud hud-tl">
        <div className="hud-title">{t.label}</div>
        <div className="hud-sub">
          {hotspots.reduce((n, h) => n + h.count, 0)} located reports, {aircraft.length} military aircraft airborne
        </div>
        <div className="hud-coords data">{cursor || "Move over the globe for coordinates"}</div>
      </div>
    </div>
  );
}
