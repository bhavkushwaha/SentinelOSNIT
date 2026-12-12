import "server-only";

import { theatersForPoint } from "../theaters";
import type { Aircraft, AircraftRole, Feed } from "../types";
import { cached, fetchJson, track } from "./http";

type AdsbAc = {
  hex: string;
  flight?: string;
  r?: string;
  t?: string;
  desc?: string;
  lat?: number;
  lon?: number;
  alt_baro?: number | "ground";
  gs?: number;
  track?: number;
  squawk?: string;
  emergency?: string;
};

/** ICAO type designators grouped by mission. */
const TYPES: Record<string, [AircraftRole, string]> = {
  K35R: ["tanker", "KC-135 Stratotanker"],
  KC46: ["tanker", "KC-46 Pegasus"],
  K46: ["tanker", "KC-46 Pegasus"],
  KC10: ["tanker", "KC-10 Extender"],
  A332: ["tanker", "A330 MRTT"],
  A3ST: ["tanker", "A330 MRTT"],
  MRTT: ["tanker", "A330 MRTT"],
  KC2: ["airlift", "Kawasaki C-2"],
  R135: ["isr", "RC-135 Rivet Joint"],
  E3TF: ["isr", "E-3 Sentry AWACS"],
  E3CF: ["isr", "E-3 Sentry AWACS"],
  E737: ["isr", "E-7 Wedgetail"],
  E7: ["isr", "E-7 Wedgetail"],
  E2: ["isr", "E-2 Hawkeye"],
  GLEX: ["isr", "Global Express (ISR variant)"],
  U2: ["isr", "U-2 Dragon Lady"],
  E8: ["isr", "E-8 JSTARS"],
  P8: ["patrol", "P-8 Poseidon"],
  P3: ["patrol", "P-3 Orion"],
  P1: ["patrol", "Kawasaki P-1"],
  Q4: ["uav", "RQ-4 Global Hawk"],
  GLHK: ["uav", "RQ-4 Global Hawk"],
  MQ9: ["uav", "MQ-9 Reaper"],
  MQ4C: ["uav", "MQ-4C Triton"],
  C17: ["airlift", "C-17 Globemaster III"],
  C5M: ["airlift", "C-5M Super Galaxy"],
  C5: ["airlift", "C-5 Galaxy"],
  C130: ["airlift", "C-130 Hercules"],
  C30J: ["airlift", "C-130J Super Hercules"],
  A400: ["airlift", "A400M Atlas"],
  C2: ["airlift", "C-2 Greyhound"],
  C27J: ["airlift", "C-27J Spartan"],
  C295: ["airlift", "C-295"],
  B52: ["bomber", "B-52 Stratofortress"],
  B1: ["bomber", "B-1B Lancer"],
  B2: ["bomber", "B-2 Spirit"],
  F16: ["fighter", "F-16 Fighting Falcon"],
  F15: ["fighter", "F-15 Eagle"],
  F18S: ["fighter", "F/A-18 Super Hornet"],
  F18H: ["fighter", "F/A-18 Hornet"],
  F35: ["fighter", "F-35 Lightning II"],
  F22: ["fighter", "F-22 Raptor"],
  EUFI: ["fighter", "Eurofighter Typhoon"],
  RFAL: ["fighter", "Dassault Rafale"],
  GRIF: ["fighter", "Saab Gripen"],
  TOR: ["fighter", "Panavia Tornado"],
  H60: ["helicopter", "UH-60 Black Hawk"],
  H47: ["helicopter", "CH-47 Chinook"],
  V22: ["helicopter", "V-22 Osprey"],
  EC45: ["helicopter", "UH-72 Lakota"],
  NH90: ["helicopter", "NH90"],
  E6: ["command", "E-6B Mercury"],
  E4: ["command", "E-4B Nightwatch"],
  C32: ["command", "C-32 (VIP)"],
  C40: ["command", "C-40 Clipper"],
  VC25: ["command", "VC-25 Air Force One"],
  B742: ["command", "Boeing 747 (government)"],
};

function roleFor(type?: string, desc?: string): [AircraftRole, string | undefined] {
  if (type && TYPES[type]) return TYPES[type];
  if (type?.startsWith("H") || /helicopter/i.test(desc ?? "")) return ["helicopter", desc];
  return ["other", desc];
}

function toAircraft(a: AdsbAc): Aircraft | null {
  if (typeof a.lat !== "number" || typeof a.lon !== "number") return null;
  const [role, label] = roleFor(a.t, a.desc);
  return {
    id: a.hex,
    kind: "aircraft",
    hex: a.hex,
    callsign: (a.flight ?? "").trim() || a.r || a.hex.toUpperCase(),
    registration: a.r,
    type: a.t,
    typeLabel: label,
    lat: a.lat,
    lon: a.lon,
    altitudeFt: a.alt_baro === "ground" ? 0 : (a.alt_baro ?? null),
    speedKts: a.gs ?? null,
    track: a.track ?? null,
    squawk: a.squawk,
    emergency: a.emergency && a.emergency !== "none" ? a.emergency : undefined,
    onGround: a.alt_baro === "ground",
    role,
    theaters: theatersForPoint(a.lat, a.lon),
  };
}

async function adsb(path: string) {
  return cached(`adsb:${path}`, 25_000, async () => {
    const data = await fetchJson<{ ac?: AdsbAc[] }>(`https://api.adsb.lol/v2/${path}`);
    return (data.ac ?? []).map(toAircraft).filter((x): x is Aircraft => x !== null);
  });
}

export async function getAir(): Promise<Feed<Aircraft>> {
  const [mil, e7700, e7600, e7500] = await Promise.all([
    track("adsb-mil", "adsb.lol military", () => adsb("mil")),
    track("adsb-7700", "Squawk 7700 (emergency)", () => adsb("sqk/7700")),
    track("adsb-7600", "Squawk 7600 (radio failure)", () => adsb("sqk/7600")),
    track("adsb-7500", "Squawk 7500 (hijack)", () => adsb("sqk/7500")),
  ]);
  const byHex = new Map<string, Aircraft>();
  for (const a of mil.items) byHex.set(a.hex, a);
  for (const a of [...e7700.items, ...e7600.items, ...e7500.items]) {
    byHex.set(a.hex, { ...byHex.get(a.hex), ...a, emergency: a.emergency ?? `squawk ${a.squawk}` });
  }
  return {
    items: [...byHex.values()].filter((a) => !a.onGround),
    sources: [mil.status, e7700.status, e7600.status, e7500.status],
    updatedAt: new Date().toISOString(),
  };
}
