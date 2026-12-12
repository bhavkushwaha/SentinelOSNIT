"use client";

import type { LayerId } from "./globe";

const LAYERS: { id: LayerId; label: string; color: string }[] = [
  { id: "hotspots", label: "Reported events", color: "#f0475a" },
  { id: "aircraft", label: "Military air", color: "#4fe0b5" },
  { id: "quakes", label: "Earthquakes", color: "#f2e27d" },
  { id: "events", label: "Fires & storms", color: "#ff7a45" },
  { id: "outages", label: "Internet outages", color: "#a68cff" },
  { id: "advisories", label: "Do-not-travel", color: "#f0475a" },
];

export function LayerDock({
  layers,
  setLayers,
  counts,
}: {
  layers: Record<LayerId, boolean>;
  setLayers: React.Dispatch<React.SetStateAction<Record<LayerId, boolean>>>;
  counts: Record<LayerId, number>;
}) {
  return (
    <div className="layer-dock" role="group" aria-label="Map layers">
      {LAYERS.map((l) => (
        <button
          key={l.id}
          className="layer-btn"
          aria-pressed={layers[l.id]}
          onClick={() => setLayers((x) => ({ ...x, [l.id]: !x[l.id] }))}
        >
          <span
            className="layer-swatch"
            style={
              l.id === "outages" || l.id === "advisories"
                ? { border: `1.5px solid ${l.color}`, background: "transparent" }
                : { background: l.color }
            }
          />
          {l.label}
          <span className="count">{counts[l.id]}</span>
        </button>
      ))}
    </div>
  );
}
