"use client";

import { Bug, Globe2, Layers, MessageSquare, Mountain, Newspaper, Plane, Search, ShieldAlert } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { THEATERS } from "@/lib/theaters";
import type { TheaterId } from "@/lib/types";

import type { Data } from "./command-center";
import type { LayerId, Selection } from "./globe";

type Entry = {
  key: string;
  group: string;
  icon: React.ReactNode;
  title: string;
  hint?: string;
  hay: string;
  run: () => void;
};

const LAYER_NAMES: Record<LayerId, string> = {
  hotspots: "reported events",
  aircraft: "military air",
  quakes: "earthquakes",
  events: "fires and storms",
  outages: "internet outages",
  advisories: "do-not-travel advisories",
};

export function CommandPalette({
  data,
  onClose,
  onTheater,
  onSelect,
  onToggleLayer,
  layers,
}: {
  data: Data;
  onClose: () => void;
  onTheater: (t: TheaterId) => void;
  onSelect: (s: Selection) => void;
  onToggleLayer: (l: LayerId) => void;
  layers: Record<LayerId, boolean>;
}) {
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => input.current?.focus(), []);

  const entries: Entry[] = useMemo(() => {
    const out: Entry[] = [];
    THEATERS.forEach((t, i) =>
      out.push({
        key: `t-${t.id}`,
        group: "Go to theater",
        icon: <Globe2 size={15} />,
        title: t.label,
        hint: String(i + 1),
        hay: `theater ${t.label} ${t.short}`,
        run: () => {
          onTheater(t.id);
          onClose();
        },
      }),
    );
    (Object.keys(LAYER_NAMES) as LayerId[]).forEach((l) =>
      out.push({
        key: `l-${l}`,
        group: "Map layers",
        icon: <Layers size={15} />,
        title: `${layers[l] ? "Hide" : "Show"} ${LAYER_NAMES[l]}`,
        hay: `layer toggle ${LAYER_NAMES[l]}`,
        run: () => onToggleLayer(l),
      }),
    );
    for (const w of data.wire)
      out.push({
        key: w.id,
        group: "Wire",
        icon: <Newspaper size={15} />,
        title: w.title,
        hint: w.source,
        hay: `${w.title} ${w.source} ${w.geo?.place ?? ""}`,
        run: () => onSelect({ kind: "item", id: w.id, lat: w.geo?.lat, lon: w.geo?.lon }),
      });
    for (const s of data.social)
      out.push({
        key: s.id,
        group: "Social",
        icon: <MessageSquare size={15} />,
        title: s.text.split("\n")[0],
        hint: s.handle,
        hay: `${s.text} ${s.author} ${s.handle}`,
        run: () => onSelect({ kind: "item", id: s.id, lat: s.geo?.lat, lon: s.geo?.lon }),
      });
    for (const a of data.air)
      out.push({
        key: a.id,
        group: "Aircraft",
        icon: <Plane size={15} />,
        title: `${a.callsign} ${a.typeLabel ?? a.type ?? ""}`,
        hint: a.hex.toUpperCase(),
        hay: `${a.callsign} ${a.type ?? ""} ${a.typeLabel ?? ""} ${a.hex} ${a.registration ?? ""} ${a.role}`,
        run: () => onSelect({ kind: "aircraft", id: a.id, lat: a.lat, lon: a.lon }),
      });
    for (const h of data.hazards)
      out.push({
        key: h.id,
        group: "Hazards",
        icon: <Mountain size={15} />,
        title: h.title,
        hay: `${h.title} ${h.hazard}`,
        run: () => onSelect({ kind: "hazard", id: h.id, lat: h.lat, lon: h.lon }),
      });
    for (const a of data.advisories)
      out.push({
        key: a.id,
        group: "Advisories",
        icon: <ShieldAlert size={15} />,
        title: a.title,
        hay: `${a.country} advisory level ${a.level}`,
        run: () => onSelect({ kind: "advisory", id: a.id, lat: a.geo?.lat, lon: a.geo?.lon }),
      });
    for (const c of data.cyber)
      out.push({
        key: c.id,
        group: "Cyber",
        icon: <Bug size={15} />,
        title: `${c.cve} ${c.vendor} ${c.product}`,
        hay: `${c.cve} ${c.vendor} ${c.product} ${c.name}`,
        run: () => onSelect({ kind: "item", id: c.id }),
      });
    return out;
  }, [data, layers, onTheater, onClose, onSelect, onToggleLayer]);

  const results = useMemo(() => {
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) return entries.filter((e) => e.group === "Go to theater" || e.group === "Map layers");
    return entries.filter((e) => terms.every((t) => e.hay.toLowerCase().includes(t))).slice(0, 60);
  }, [q, entries]);

  useEffect(() => {
    list.current?.querySelector(`[data-i="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") onClose();
    else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(results.length - 1, a + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === "Enter") {
      results[active]?.run();
    }
  };

  let lastGroup = "";
  return (
    <div className="palette-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="palette" role="dialog" aria-label="Command palette" onKeyDown={onKey}>
        <label className="palette-input">
          <Search size={17} />
          <span className="sr-only">Search everything</span>
          <input
            ref={input}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setActive(0);
            }}
            placeholder="Search headlines, posts, callsigns, CVEs, countries, or type a command"
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-list"
          />
        </label>
        <div className="palette-list scroll" ref={list} id="palette-list" role="listbox">
          {results.length === 0 && <div className="empty">No match. Try a place, a callsign like RCH, or a CVE number.</div>}
          {results.map((r, i) => {
            const head = r.group !== lastGroup ? <div className="palette-group">{r.group}</div> : null;
            lastGroup = r.group;
            return (
              <div key={r.key}>
                {head}
                <button
                  className="palette-item"
                  data-i={i}
                  role="option"
                  aria-selected={i === active}
                  onMouseMove={() => setActive(i)}
                  onClick={() => r.run()}
                >
                  {r.icon}
                  <span className="t">{r.title}</span>
                  {r.hint && <span className="count">{r.hint}</span>}
                </button>
              </div>
            );
          })}
        </div>
        <div className="palette-foot">
          <span>
            <span className="kbd">↑↓</span> move
          </span>
          <span>
            <span className="kbd">Enter</span> open
          </span>
          <span>
            <span className="kbd">Esc</span> close
          </span>
          <span style={{ marginLeft: "auto" }}>
            <span className="kbd">1</span>–<span className="kbd">7</span> switch theater anywhere
          </span>
        </div>
      </div>
    </div>
  );
}
