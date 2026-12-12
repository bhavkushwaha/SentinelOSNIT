"use client";

import { ChevronDown, ChevronRight, RefreshCw, Sparkles } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { useNow } from "@/hooks/use-feed";
import { num, SEVERITY_COLOR, timeAgo } from "@/lib/format";
import { THEATER_BY_ID } from "@/lib/theaters";
import type { Aircraft, AircraftRole, Brief, MarketQuote, TheaterId } from "@/lib/types";

import type { Data } from "./command-center";
import { ROLE_COLOR, type Selection } from "./globe";

function Section({
  title,
  count,
  children,
  defaultOpen = true,
  extra,
}: {
  title: string;
  count?: number | string;
  children: React.ReactNode;
  defaultOpen?: boolean;
  extra?: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="section">
      <div style={{ display: "flex", alignItems: "center" }}>
        <button className="section-head" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          <span className="panel-title">{title}</span>
          {count !== undefined && <span className="count">{count}</span>}
        </button>
        {extra && <div style={{ paddingRight: 12 }}>{extra}</div>}
      </div>
      {open && <div className="section-body">{children}</div>}
    </section>
  );
}

function Loading({ text = "Loading" }: { text?: string }) {
  return <div className="empty" style={{ padding: "6px 14px 10px" }}>{text}…</div>;
}

/* ---------------- brief ---------------- */

function BriefText({ text }: { text: string }) {
  return (
    <div className="brief-text">
      {text.split("\n").map((line, i) => {
        const l = line.trim();
        if (!l) return null;
        if (/^BOTTOM LINE:/i.test(l)) return <p key={i} className="bl" style={{ margin: "0 0 4px" }}>{l.replace(/^BOTTOM LINE:\s*/i, "")}</p>;
        if (/^WATCH:?$/i.test(l)) return <span key={i} className="rg">Watch next</span>;
        if (!l.startsWith("-") && l.length < 48) return <span key={i} className="rg">{l.replace(/:$/, "")}</span>;
        return <div key={i} style={{ paddingLeft: 10, textIndent: -10 }}>{l.replace(/^-\s*/, "– ")}</div>;
      })}
    </div>
  );
}

function BriefPanel({ theater }: { theater: TheaterId }) {
  const [brief, setBrief] = useState<Brief | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const now = useNow(60_000);

  useEffect(() => {
    setBrief(null);
    setError(null);
  }, [theater]);

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/brief?theater=${theater}`);
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? `HTTP ${res.status}`);
      setBrief(body as Brief);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section
      title="Situation brief"
      extra={
        <button className="btn" onClick={run} disabled={busy}>
          {busy ? <RefreshCw size={13} className="spin" /> : <Sparkles size={13} />}
          {busy ? "Writing" : brief ? "Refresh" : "Write brief"}
        </button>
      }
    >
      {!brief && !error && (
        <div className="empty" style={{ padding: "2px 14px 8px" }}>
          Claude reads the last 18 hours of {THEATER_BY_ID[theater].label} reporting and writes a short sitrep. It only
          uses the headlines on this page.
        </div>
      )}
      {error && (
        <div className="empty" style={{ padding: "2px 14px 8px", color: "var(--amber)" }}>
          {error}
        </div>
      )}
      {brief && (
        <>
          <BriefText text={brief.text} />
          <div className="faint" style={{ padding: "2px 14px 4px", fontSize: 11.5 }}>
            From {brief.basedOn} headlines, written {now ? timeAgo(brief.generatedAt, now) : ""} ago by {brief.model}.
            Check sources before acting on it.
          </div>
        </>
      )}
    </Section>
  );
}

/* ---------------- air ---------------- */

const ROLES: [AircraftRole, string][] = [
  ["tanker", "Tanker"],
  ["isr", "ISR"],
  ["airlift", "Airlift"],
  ["patrol", "Patrol"],
  ["other", "Other"],
];

function AirPanel({
  air,
  airRole,
  setAirRole,
  onSelect,
  loading,
  allAir,
}: {
  air: Aircraft[];
  allAir: Aircraft[];
  airRole: AircraftRole | null;
  setAirRole: (r: AircraftRole | null) => void;
  onSelect: (s: Selection) => void;
  loading: boolean;
}) {
  const counts = useMemo(() => {
    const m = new Map<AircraftRole, number>();
    for (const a of allAir) {
      const r = ROLES.some(([x]) => x === a.role) ? a.role : "other";
      m.set(r, (m.get(r) ?? 0) + 1);
    }
    return m;
  }, [allAir]);

  const list = useMemo(() => {
    const priority: Partial<Record<AircraftRole, number>> = { bomber: 5, isr: 4, command: 4, uav: 3, tanker: 2, patrol: 2 };
    return [...air].sort(
      (a, b) =>
        Number(!!b.emergency) - Number(!!a.emergency) ||
        (priority[b.role] ?? 0) - (priority[a.role] ?? 0) ||
        (b.altitudeFt ?? 0) - (a.altitudeFt ?? 0),
    );
  }, [air]);

  return (
    <Section title="Military air" count={air.length}>
      <div className="role-grid" role="group" aria-label="Filter aircraft by role">
        {ROLES.map(([r, label]) => (
          <button
            key={r}
            className="role-cell"
            aria-pressed={airRole === r}
            onClick={() => setAirRole(airRole === r ? null : r)}
          >
            <b style={{ color: ROLE_COLOR[r] }}>{counts.get(r) ?? 0}</b>
            <small>{label}</small>
          </button>
        ))}
      </div>
      {loading && air.length === 0 && <Loading text="Reading ADS-B" />}
      <div className="scroll" style={{ maxHeight: 250 }}>
        {list.slice(0, 60).map((a) => (
          <button
            key={a.id}
            className="mini-row"
            onClick={() => onSelect({ kind: "aircraft", id: a.id, lat: a.lat, lon: a.lon })}
          >
            <span className="t">
              <span className="data" style={{ color: a.emergency ? "var(--crimson)" : ROLE_COLOR[a.role], marginRight: 8 }}>
                {a.callsign}
              </span>
              {a.typeLabel ?? a.type ?? "Unknown type"}
            </span>
            <span className="r">{a.altitudeFt ? `FL${String(Math.round(a.altitudeFt / 100)).padStart(3, "0")}` : "–"}</span>
            {a.emergency && <span className="s" style={{ color: "var(--crimson)" }}>{a.emergency}</span>}
          </button>
        ))}
      </div>
    </Section>
  );
}

/* ---------------- markets ---------------- */

function Spark({ series, up }: { series: number[]; up: boolean }) {
  if (series.length < 2) return <svg width="64" height="20" />;
  const min = Math.min(...series);
  const max = Math.max(...series);
  const pts = series
    .map((v, i) => `${(i / (series.length - 1)) * 64},${18 - ((v - min) / (max - min || 1)) * 16}`)
    .join(" ");
  return (
    <svg width="64" height="20" aria-hidden>
      <polyline points={pts} fill="none" stroke={up ? "#4fe0b5" : "#f0475a"} strokeWidth="1.2" />
    </svg>
  );
}

function MarketRow({ q }: { q: MarketQuote }) {
  const up = (q.change ?? 0) >= 0;
  return (
    <div className="mkt">
      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{q.label}</span>
      <Spark series={q.series} up={up} />
      <span className="p">
        {num(q.price, 2)}
        <br />
        <span className={up ? "up" : "down"}>
          {up ? "+" : ""}
          {num(q.changePct, 2)}%
        </span>
      </span>
    </div>
  );
}

/* ---------------- rail ---------------- */

export function Rail({
  theater,
  data,
  air,
  airRole,
  setAirRole,
  onSelect,
  loading,
}: {
  theater: TheaterId;
  data: Data;
  air: Aircraft[];
  airRole: AircraftRole | null;
  setAirRole: (r: AircraftRole | null) => void;
  onSelect: (s: Selection) => void;
  loading: Record<"air" | "hazards" | "cyber" | "advisories" | "markets", boolean>;
}) {
  const now = useNow(60_000);
  const hazards = useMemo(
    () =>
      data.hazards
        .filter((h) => h.theaters.includes(theater))
        .sort(
          (a, b) =>
            ["critical", "high", "elevated", "routine"].indexOf(a.severity) -
              ["critical", "high", "elevated", "routine"].indexOf(b.severity) || b.publishedAt.localeCompare(a.publishedAt),
        ),
    [data.hazards, theater],
  );
  const theaterAirAll = useMemo(() => data.air.filter((a) => a.theaters.includes(theater)), [data.air, theater]);

  return (
    <div className="rail-scroll scroll">
      <BriefPanel theater={theater} />

      <AirPanel
        air={air}
        allAir={theaterAirAll}
        airRole={airRole}
        setAirRole={setAirRole}
        onSelect={onSelect}
        loading={loading.air}
      />

      <Section title="Hazards & outages" count={hazards.length}>
        {loading.hazards && hazards.length === 0 && <Loading text="Reading USGS, NASA and IODA" />}
        <div className="scroll" style={{ maxHeight: 220 }}>
          {hazards.slice(0, 40).map((h) => (
            <button key={h.id} className="mini-row" onClick={() => onSelect({ kind: "hazard", id: h.id, lat: h.lat, lon: h.lon })}>
              <span className="t">
                <span
                  style={{
                    display: "inline-block",
                    width: 7,
                    height: 7,
                    marginRight: 8,
                    borderRadius: h.hazard === "outage" ? 0 : "50%",
                    background: h.hazard === "earthquake" ? "#f2e27d" : h.hazard === "outage" ? "#a68cff" : "#ff7a45",
                  }}
                />
                {h.title}
              </span>
              <span className="r">{now ? timeAgo(h.publishedAt, now) : ""}</span>
            </button>
          ))}
        </div>
      </Section>

      <Section title="Exploited vulnerabilities" count={data.cyber.length} defaultOpen={false}>
        {loading.cyber && data.cyber.length === 0 && <Loading text="Reading CISA KEV" />}
        <div className="scroll" style={{ maxHeight: 240 }}>
          {data.cyber.slice(0, 25).map((c) => (
            <button key={c.id} className="mini-row" onClick={() => onSelect({ kind: "item", id: c.id })}>
              <span className="t">
                <span className="data" style={{ color: c.ransomware ? "var(--crimson)" : "var(--ice)", marginRight: 8 }}>
                  {c.cve}
                </span>
                {c.vendor} {c.product}
              </span>
              <span className="r">{c.addedAt.slice(5)}</span>
            </button>
          ))}
        </div>
      </Section>

      <Section
        title="Travel advisories"
        count={data.advisories.filter((a) => a.level === 4).length + " at level 4"}
        defaultOpen={false}
      >
        {loading.advisories && data.advisories.length === 0 && <Loading text="Reading State Department advisories" />}
        <div className="scroll" style={{ maxHeight: 240 }}>
          {data.advisories
            .filter((a) => a.level >= 3)
            .map((a) => (
              <button
                key={a.id}
                className="mini-row"
                onClick={() => onSelect({ kind: "advisory", id: a.id, lat: a.geo?.lat, lon: a.geo?.lon })}
              >
                <span className="t">
                  <span
                    className="level"
                    style={{ background: a.level === 4 ? SEVERITY_COLOR.critical : SEVERITY_COLOR.high, marginRight: 8 }}
                  >
                    {a.level}
                  </span>
                  {a.country}
                </span>
                <span className="r">{a.publishedAt.slice(0, 10)}</span>
              </button>
            ))}
        </div>
      </Section>

      <Section title="Markets" count="delayed" defaultOpen>
        {loading.markets && data.markets.length === 0 && <Loading text="Reading quotes" />}
        {data.markets.map((q) => (
          <MarketRow key={q.symbol} q={q} />
        ))}
      </Section>
    </div>
  );
}
