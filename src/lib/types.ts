export type TheaterId =
  | "global"
  | "europe"
  | "middle-east"
  | "indo-pacific"
  | "south-asia"
  | "africa"
  | "americas";

export type Severity = "critical" | "high" | "elevated" | "routine";

export type Category =
  | "kinetic"
  | "air"
  | "naval"
  | "missile"
  | "nuclear"
  | "cyber"
  | "diplomatic"
  | "political"
  | "humanitarian"
  | "economic"
  | "hazard"
  | "general";

export type GeoPoint = {
  lat: number;
  lon: number;
  place: string;
  country?: string;
};

/** Health of one upstream source, reported with every API payload. */
export type SourceStatus = {
  id: string;
  label: string;
  ok: boolean;
  count: number;
  ms: number;
  error?: string;
  /** true when the source needs a key that isn't configured */
  disabled?: boolean;
};

export type Feed<T> = {
  items: T[];
  sources: SourceStatus[];
  updatedAt: string;
};

export type WireItem = {
  id: string;
  kind: "wire";
  title: string;
  summary?: string;
  url: string;
  source: string;
  sourceId: string;
  publishedAt: string;
  imageUrl?: string;
  geo?: GeoPoint;
  theaters: TheaterId[];
  categories: Category[];
  severity: Severity;
  score: number;
};

export type SocialItem = {
  id: string;
  kind: "social";
  platform: "bluesky" | "reddit" | "x" | "telegram";
  author: string;
  handle: string;
  avatar?: string;
  text: string;
  url: string;
  publishedAt: string;
  imageUrl?: string;
  engagement?: number;
  geo?: GeoPoint;
  theaters: TheaterId[];
  categories: Category[];
  severity: Severity;
  score: number;
};

export type Aircraft = {
  id: string;
  kind: "aircraft";
  hex: string;
  callsign: string;
  registration?: string;
  type?: string;
  typeLabel?: string;
  lat: number;
  lon: number;
  altitudeFt: number | null;
  speedKts: number | null;
  track: number | null;
  squawk?: string;
  emergency?: string;
  onGround: boolean;
  role: AircraftRole;
  theaters: TheaterId[];
};

export type AircraftRole =
  | "tanker"
  | "isr"
  | "airlift"
  | "bomber"
  | "fighter"
  | "helicopter"
  | "command"
  | "patrol"
  | "uav"
  | "other";

export type HazardItem = {
  id: string;
  kind: "hazard";
  hazard: "earthquake" | "wildfire" | "storm" | "volcano" | "flood" | "ice" | "other" | "outage";
  title: string;
  url?: string;
  lat: number;
  lon: number;
  magnitude?: number;
  detail?: string;
  publishedAt: string;
  severity: Severity;
  theaters: TheaterId[];
};

export type CyberItem = {
  id: string;
  kind: "cyber";
  cve: string;
  vendor: string;
  product: string;
  name: string;
  description: string;
  addedAt: string;
  dueAt?: string;
  ransomware: boolean;
  url: string;
};

export type AdvisoryItem = {
  id: string;
  kind: "advisory";
  country: string;
  level: 1 | 2 | 3 | 4;
  title: string;
  url: string;
  publishedAt: string;
  geo?: GeoPoint;
};

export type MarketQuote = {
  symbol: string;
  label: string;
  group: "energy" | "metals" | "defense" | "risk";
  price: number | null;
  change: number | null;
  changePct: number | null;
  series: number[];
  currency?: string;
};

export type Brief = {
  text: string;
  generatedAt: string;
  model: string;
  basedOn: number;
};

export type MapEntity = WireItem | SocialItem | Aircraft | HazardItem | AdvisoryItem;
export type AnyItem = MapEntity | CyberItem;
