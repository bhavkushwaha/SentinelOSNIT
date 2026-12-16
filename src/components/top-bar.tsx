"use client";

import { Activity, Command, PanelRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { useNow } from "@/hooks/use-feed";
import { SEVERITY_COLOR } from "@/lib/format";
import { THEATERS } from "@/lib/theaters";
import type { Severity, SourceStatus, TheaterId } from "@/lib/types";

const ZONES: [string, string][] = [
  ["Delhi", "Asia/Kolkata"],
  ["UTC", "UTC"],
  ["Kyiv", "Europe/Kyiv"],
  ["Tehran", "Asia/Tehran"],
  ["Beijing", "Asia/Shanghai"],
  ["Washington", "America/New_York"],
];

function Clock({ label, zone, now }: { label: string; zone: string; now: number }) {
  const t = now
    ? new Date(now).toLocaleTimeString("en-GB", { timeZone: zone, hour: "2-digit", minute: "2-digit", hour12: false })
    : "--:--";
  return (
    <div className="clock">
      <b>{t}</b>
      <small>{label}</small>
    </div>
  );
}

export function TopBar({
  theater,
  onTheater,
  heat,
  sources,
  onPalette,
  railOpen,
  onToggleRail,
}: {
  theater: TheaterId;
  onTheater: (t: TheaterId) => void;
  heat: Record<TheaterId, Severity>;
  sources: SourceStatus[];
  onPalette: () => void;
  railOpen: boolean;
  onToggleRail: () => void;
}) {
  const now = useNow(15_000);
  const [open, setOpen] = useState(false);
  const pop = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!pop.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("mousedown", close);
    return () => window.removeEventListener("mousedown", close);
  }, [open]);

  const live = sources.filter((s) => s.ok).length;
  const failing = sources.filter((s) => !s.ok && !s.disabled).length;
  const total = sources.filter((s) => !s.disabled).length;
  const healthColor = total === 0 ? "#52647b" : failing === 0 ? "#4fe0b5" : failing / total > 0.3 ? "#f0475a" : "#f5a524";

  return (
    <header className="top">
      <div className="brand">
        <svg className="brand-mark" viewBox="0 0 24 24" aria-hidden>
          <circle cx="12" cy="12" r="9" fill="none" stroke="#7cc4ff" strokeWidth="1.6" />
          <path d="M3 12h18M12 3c-4 3-4 15 0 18M12 3c4 3 4 15 0 18" fill="none" stroke="#7cc4ff" strokeWidth="1" opacity=".5" />
          <circle cx="16" cy="8.5" r="2.2" fill="#f0475a" />
        </svg>
        <div className="brand-name">
          Sentinel <span>OSINT</span>
        </div>
        <div className="brand-sub">command center</div>
      </div>

      <nav className="theaters" aria-label="Theaters">
        {THEATERS.map((t, i) => (
          <button
            key={t.id}
            className="theater-tab"
            aria-pressed={t.id === theater}
            onClick={() => onTheater(t.id)}
            title={`${t.label} (press ${i + 1})`}
          >
            <span className="heat" style={{ background: SEVERITY_COLOR[heat[t.id] ?? "routine"] }} />
            {t.label}
            <span className="key">{i + 1}</span>
          </button>
        ))}
      </nav>

      <div className="top-meta clocks">
        {ZONES.map(([label, zone]) => (
          <Clock key={zone} label={label} zone={zone} now={now} />
        ))}
      </div>

      <div className="top-meta top-actions" style={{ position: "relative", gap: 8 }} ref={pop}>
        <button className="icon-btn" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          <span className="health-dot" style={{ background: healthColor }} />
          {live}/{total}
          <span className="hide-sm"> sources live</span>
        </button>
        <button className="icon-btn rail-toggle" onClick={onToggleRail} aria-expanded={railOpen} aria-label="Show panels">
          <PanelRight size={14} />
          Panels
        </button>
        <button className="icon-btn palette-btn" onClick={onPalette} aria-label="Open command palette">
          <Command size={14} />
          <span className="kbd">Ctrl K</span>
        </button>
        {open && (
          <div className="popover scroll" role="dialog" aria-label="Source health">
            <div className="panel-head">
              <Activity size={15} />
              <span className="panel-title">Source health</span>
              <span className="count" style={{ marginLeft: "auto" }}>
                {failing} failing
              </span>
            </div>
            {[...sources]
              .sort((a, b) => Number(a.ok) - Number(b.ok) || Number(!!a.disabled) - Number(!!b.disabled))
              .map((s, i) => (
                <div className="health-row" key={`${s.id}-${i}`}>
                  <span
                    className="health-dot"
                    style={{ background: s.ok ? "#4fe0b5" : s.disabled ? "#52647b" : "#f0475a" }}
                  />
                  <span>{s.label}</span>
                  <span className="count">{s.ok ? `${s.count} items` : s.disabled ? "off" : "error"}</span>
                  {s.error && <small>{s.error}</small>}
                </div>
              ))}
          </div>
        )}
      </div>
    </header>
  );
}
