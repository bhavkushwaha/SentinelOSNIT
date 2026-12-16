"use client";

/* eslint-disable @next/next/no-img-element */

import { ExternalLink, MapPinned, X } from "lucide-react";
import { useMemo } from "react";

import { useNow } from "@/hooks/use-feed";

import { CATEGORY_LABEL, coord, num, SEVERITY_LABEL, timeAgo, utcStamp } from "@/lib/format";
import type { AdvisoryItem, Aircraft, CyberItem, HazardItem, SocialItem, WireItem } from "@/lib/types";

import type { Data } from "./command-center";
import { ROLE_COLOR, type Selection } from "./globe";

type Found =
  | { kind: "wire"; v: WireItem }
  | { kind: "social"; v: SocialItem }
  | { kind: "cyber"; v: CyberItem }
  | { kind: "aircraft"; v: Aircraft }
  | { kind: "hazard"; v: HazardItem }
  | { kind: "advisory"; v: AdvisoryItem };

function find(sel: Selection, data: Data): Found | null {
  switch (sel.kind) {
    case "aircraft": {
      const v = data.air.find((a) => a.id === sel.id);
      return v ? { kind: "aircraft", v } : null;
    }
    case "hazard": {
      const v = data.hazards.find((h) => h.id === sel.id);
      return v ? { kind: "hazard", v } : null;
    }
    case "advisory": {
      const v = data.advisories.find((a) => a.id === sel.id);
      return v ? { kind: "advisory", v } : null;
    }
    default: {
      const w = data.wire.find((x) => x.id === sel.id);
      if (w) return { kind: "wire", v: w };
      const s = data.social.find((x) => x.id === sel.id);
      if (s) return { kind: "social", v: s };
      const c = data.cyber.find((x) => x.id === sel.id);
      if (c) return { kind: "cyber", v: c };
      return null;
    }
  }
}

function Facts({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <dl className="facts">
      {rows
        .filter(([, v]) => v !== undefined && v !== null && v !== "")
        .map(([k, v]) => (
          <div key={k} style={{ display: "contents" }}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
    </dl>
  );
}

function OpenLink({ href, label }: { href: string; label: string }) {
  return (
    <a className="btn" href={href} target="_blank" rel="noopener noreferrer">
      {label} <ExternalLink size={13} />
    </a>
  );
}

export function Drawer({
  selection,
  data,
  onClose,
  onSelect,
  onShowOnMap,
}: {
  selection: Selection;
  data: Data;
  onClose: () => void;
  onSelect: (s: Selection) => void;
  onShowOnMap: () => void;
}) {
  const found = useMemo(() => find(selection, data), [selection, data]);
  const now = useNow(30_000);

  const related = useMemo(() => {
    if (!found || (found.kind !== "wire" && found.kind !== "social") || !found.v.geo) return [];
    const place = found.v.geo.place;
    return [...data.wire, ...data.social]
      .filter((i) => i.id !== found.v.id && i.geo?.place === place)
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
      .slice(0, 8);
  }, [found, data]);

  let label = "Item";
  let body: React.ReactNode = (
    <div className="empty">
      <b>This item is no longer in the live feed</b>
      It aged out or the source dropped it on the last refresh.
    </div>
  );

  if (found?.kind === "wire") {
    const w = found.v;
    label = "Wire report";
    body = (
      <>
        {w.imageUrl && (
          <img className="drawer-img" src={w.imageUrl} alt="" referrerPolicy="no-referrer" onError={(e) => (e.currentTarget.style.display = "none")} />
        )}
        <span className={`sev-pill sev-${w.severity}`}>{SEVERITY_LABEL[w.severity]} severity, score {w.score}</span>
        <h2 className="drawer-title">{w.title}</h2>
        {w.summary && <p style={{ color: "#c3d1e2", lineHeight: 1.5, margin: "0 0 4px" }}>{w.summary}</p>}
        <Facts
          rows={[
            ["Source", w.source],
            ["Published", `${utcStamp(w.publishedAt)}, ${timeAgo(w.publishedAt, now)} ago`],
            ["Location", w.geo ? `${w.geo.place}${w.geo.country && w.geo.country !== w.geo.place ? `, ${w.geo.country}` : ""}` : "Not located"],
            ["Themes", w.categories.map((c) => CATEGORY_LABEL[c]).join(", ")],
          ]}
        />
        <OpenLink href={w.url} label="Read at source" />
      </>
    );
  } else if (found?.kind === "social") {
    const s = found.v;
    label = `${s.platform === "x" ? "X" : s.platform[0].toUpperCase() + s.platform.slice(1)} post`;
    body = (
      <>
        <span className={`sev-pill sev-${s.severity}`}>{SEVERITY_LABEL[s.severity]} severity</span>
        <div style={{ display: "flex", alignItems: "center", gap: 8, margin: "12px 0 8px" }}>
          {s.avatar && <img className="avatar" style={{ width: 28, height: 28 }} src={s.avatar} alt="" referrerPolicy="no-referrer" />}
          <div>
            <div style={{ fontWeight: 600 }}>{s.author}</div>
            <div className="faint" style={{ fontSize: 12 }}>{s.handle}</div>
          </div>
        </div>
        <p style={{ whiteSpace: "pre-line", lineHeight: 1.5, fontSize: 15, margin: "0 0 10px" }}>{s.text}</p>
        {s.imageUrl && <img className="drawer-img" src={s.imageUrl} alt="" referrerPolicy="no-referrer" />}
        <Facts
          rows={[
            ["Posted", `${utcStamp(s.publishedAt)}, ${timeAgo(s.publishedAt, now)} ago`],
            ["Location", s.geo?.place],
            ["Engagement", s.engagement !== undefined ? num(s.engagement) : undefined],
          ]}
        />
        <p className="faint" style={{ fontSize: 12 }}>Social posts are unverified. Corroborate before relying on them.</p>
        <OpenLink href={s.url} label="Open post" />
      </>
    );
  } else if (found?.kind === "cyber") {
    const c = found.v;
    label = "Known exploited vulnerability";
    body = (
      <>
        <div className="data" style={{ color: "var(--ice)", fontSize: 13 }}>{c.cve}</div>
        <h2 className="drawer-title">{c.name}</h2>
        <p style={{ color: "#c3d1e2", lineHeight: 1.5 }}>{c.description}</p>
        <Facts
          rows={[
            ["Vendor", c.vendor],
            ["Product", c.product],
            ["Added", c.addedAt],
            ["Fix due", c.dueAt],
            ["Ransomware", c.ransomware ? "Known use in campaigns" : "Not known"],
          ]}
        />
        <OpenLink href={c.url} label="Open in NVD" />
      </>
    );
  } else if (found?.kind === "aircraft") {
    const a = found.v;
    label = "Aircraft";
    body = (
      <>
        <div className="data" style={{ color: a.emergency ? "var(--crimson)" : ROLE_COLOR[a.role], fontSize: 13 }}>
          {a.role.toUpperCase()}
        </div>
        <h2 className="drawer-title">
          <span className="data" style={{ fontSize: 20 }}>{a.callsign}</span>
          <div className="dim" style={{ fontSize: 15, fontWeight: 500 }}>{a.typeLabel ?? a.type ?? "Unknown type"}</div>
        </h2>
        {a.emergency && (
          <p style={{ color: "var(--crimson)", margin: "0 0 8px" }}>Transmitting {a.emergency}</p>
        )}
        <Facts
          rows={[
            ["Altitude", a.altitudeFt !== null ? `${num(a.altitudeFt)} ft` : "Unknown"],
            ["Ground speed", a.speedKts !== null ? `${num(a.speedKts)} kt` : "Unknown"],
            ["Heading", a.track !== null ? `${Math.round(a.track)}°` : "Unknown"],
            ["Position", <span className="data" key="p">{coord(a.lat, a.lon)}</span>],
            ["ICAO hex", <span className="data" key="h">{a.hex.toUpperCase()}</span>],
            ["Registration", a.registration],
            ["Squawk", a.squawk ? <span className="data" key="s">{a.squawk}</span> : undefined],
          ]}
        />
        <OpenLink href={`https://globe.adsb.lol/?icao=${a.hex}`} label="Track on adsb.lol" />
      </>
    );
  } else if (found?.kind === "hazard") {
    const h = found.v;
    label = h.hazard === "outage" ? "Internet outage" : h.hazard === "earthquake" ? "Earthquake" : "Natural event";
    body = (
      <>
        <span className={`sev-pill sev-${h.severity}`}>{SEVERITY_LABEL[h.severity]}</span>
        <h2 className="drawer-title">{h.title}</h2>
        <Facts
          rows={[
            ["Detail", h.detail],
            ["Reported", `${utcStamp(h.publishedAt)}, ${timeAgo(h.publishedAt, now)} ago`],
            ["Position", <span className="data" key="p">{coord(h.lat, h.lon)}</span>],
          ]}
        />
        {h.url && <OpenLink href={h.url} label="Open source" />}
      </>
    );
  } else if (found?.kind === "advisory") {
    const a = found.v;
    label = "Travel advisory";
    body = (
      <>
        <span className={`sev-pill sev-${a.level === 4 ? "critical" : a.level === 3 ? "high" : "elevated"}`}>
          Level {a.level}
        </span>
        <h2 className="drawer-title">{a.title}</h2>
        <Facts rows={[["Updated", utcStamp(a.publishedAt)], ["Issued by", "US Department of State"]]} />
        <OpenLink href={a.url} label="Read advisory" />
      </>
    );
  }

  return (
    <div className="drawer" role="dialog" aria-label={label}>
      <div className="drawer-head">
        <span className="panel-title">{label}</span>
        <span style={{ flex: 1 }} />
        {selection.lat !== undefined && (
          <button className="icon-btn map-jump" onClick={onShowOnMap}>
            <MapPinned size={14} /> Show on map
          </button>
        )}
        <button className="icon-btn" onClick={onClose} aria-label="Close details">
          <X size={14} /> <span className="kbd hide-sm">Esc</span>
        </button>
      </div>
      <div className="drawer-body scroll">
        {body}
        {related.length > 0 && (
          <div style={{ marginTop: 22 }}>
            <div className="panel-title" style={{ marginBottom: 6 }}>
              More from {found && "v" in found && "geo" in found.v ? found.v.geo?.place : "here"}
            </div>
            {related.map((r) => (
              <button
                key={r.id}
                className="mini-row"
                style={{ padding: "6px 0" }}
                onClick={() => onSelect({ kind: "item", id: r.id, lat: r.geo?.lat, lon: r.geo?.lon })}
              >
                <span className="t" style={{ whiteSpace: "normal" }}>
                  {r.kind === "wire" ? r.title : r.text.slice(0, 140)}
                </span>
                <span className="r">{timeAgo(r.publishedAt, now)}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
