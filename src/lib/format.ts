import type { Category, Severity } from "./types";

export function timeAgo(iso: string, now = Date.now()) {
  if (!now) return "";
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h}h`;
  return `${Math.round(h / 24)}d`;
}

export function utcStamp(iso: string) {
  const d = new Date(iso);
  return `${d.toISOString().slice(0, 10)} ${d.toISOString().slice(11, 16)}Z`;
}

export function coord(lat: number, lon: number) {
  const ns = lat >= 0 ? "N" : "S";
  const ew = lon >= 0 ? "E" : "W";
  return `${Math.abs(lat).toFixed(2)}°${ns} ${Math.abs(lon).toFixed(2)}°${ew}`;
}

export function num(n: number | null | undefined, digits = 0) {
  if (n === null || n === undefined || Number.isNaN(n)) return "–";
  return n.toLocaleString("en-US", { maximumFractionDigits: digits, minimumFractionDigits: digits });
}

export const SEVERITY_ORDER: Severity[] = ["critical", "high", "elevated", "routine"];

export const SEVERITY_LABEL: Record<Severity, string> = {
  critical: "Critical",
  high: "High",
  elevated: "Elevated",
  routine: "Routine",
};

export const SEVERITY_COLOR: Record<Severity, string> = {
  critical: "#f0475a",
  high: "#f5a524",
  elevated: "#7cc4ff",
  routine: "#5b7290",
};

export const CATEGORY_LABEL: Record<Category, string> = {
  kinetic: "Kinetic",
  air: "Air & drones",
  naval: "Naval",
  missile: "Missiles",
  nuclear: "Nuclear",
  cyber: "Cyber",
  diplomatic: "Diplomacy",
  political: "Political",
  humanitarian: "Humanitarian",
  economic: "Economic",
  hazard: "Hazard",
  general: "General",
};

export function sevRank(s: Severity) {
  return 3 - SEVERITY_ORDER.indexOf(s);
}
