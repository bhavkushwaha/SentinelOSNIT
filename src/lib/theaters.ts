import type { TheaterId } from "./types";

export type Theater = {
  id: TheaterId;
  label: string;
  short: string;
  /** [lon, lat] */
  center: [number, number];
  zoom: number;
  /** [west, south, east, north]; several boxes allowed */
  boxes: [number, number, number, number][];
  /** GDELT query for this theater */
  query: string;
};

export const THEATERS: Theater[] = [
  {
    id: "global",
    label: "Global",
    short: "GLB",
    center: [77.2, 24], // New Delhi longitude
    zoom: 2,
    boxes: [[-180, -90, 180, 90]],
    query: "(airstrike OR missile OR troops OR ceasefire OR drone strike OR shelling OR military)",
  },
  {
    id: "europe",
    label: "Europe & Russia",
    short: "EUR",
    center: [30, 50],
    zoom: 3.2,
    boxes: [[-25, 34, 60, 72]],
    query: "(Ukraine OR Russia OR NATO OR Kremlin OR Baltic OR Belarus)",
  },
  {
    id: "middle-east",
    label: "Middle East",
    short: "MENA",
    center: [42, 29],
    zoom: 3.6,
    boxes: [[25, 12, 63, 42], [-17, 18, 25, 37.5]],
    query: "(Israel OR Gaza OR Iran OR Lebanon OR Syria OR Yemen OR Houthi OR Iraq)",
  },
  {
    id: "indo-pacific",
    label: "Indo-Pacific",
    short: "INDOPAC",
    center: [125, 22],
    zoom: 3,
    boxes: [[95, -12, 180, 50]],
    query: "(Taiwan OR \"South China Sea\" OR PLA OR \"North Korea\" OR Philippines OR Japan)",
  },
  {
    id: "south-asia",
    label: "South & Central Asia",
    short: "SCA",
    center: [74, 28],
    zoom: 3.6,
    boxes: [[60, 5, 95, 45]],
    query: "(India OR Pakistan OR Afghanistan OR Kashmir OR Myanmar OR Bangladesh)",
  },
  {
    id: "africa",
    label: "Africa",
    short: "AFR",
    center: [20, 5],
    zoom: 2.7,
    boxes: [[-20, -36, 52, 18]],
    query: "(Sudan OR Sahel OR Somalia OR Congo OR Ethiopia OR Mali OR \"Burkina Faso\")",
  },
  {
    id: "americas",
    label: "Americas",
    short: "AMER",
    center: [-80, 15],
    zoom: 2.6,
    boxes: [[-170, -56, -30, 72]],
    query: "(Venezuela OR Haiti OR cartel OR Pentagon OR \"Southern Command\" OR Colombia)",
  },
];

export const THEATER_BY_ID = Object.fromEntries(THEATERS.map((t) => [t.id, t])) as Record<
  TheaterId,
  Theater
>;

export function theatersForPoint(lat: number, lon: number): TheaterId[] {
  const hits: TheaterId[] = ["global"];
  for (const t of THEATERS) {
    if (t.id === "global") continue;
    if (t.boxes.some(([w, s, e, n]) => lon >= w && lon <= e && lat >= s && lat <= n)) {
      hits.push(t.id);
    }
  }
  return hits;
}
