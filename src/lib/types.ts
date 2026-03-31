export type Scope =
  | "world"
  | "europe"
  | "middle-east"
  | "indo-pacific"
  | "ukraine"
  | "israel"
  | "taiwan";

export type Severity = "critical" | "elevated" | "watch";

export type IntelEvent = {
  id: string;
  title: string;
  source: string;
  region: string;
  country: string;
  summary: string;
  latitude: number;
  longitude: number;
  severity: Severity;
  tags: string[];
  timestamp: string;
  scopes: Scope[];
};

export type AircraftTrack = {
  id: string;
  callsign: string;
  platform: string;
  operator: string;
  latitude: number;
  longitude: number;
  altitudeFt: number;
  speedKts: number;
  origin: string;
  destination: string;
  status: string;
  scopes: Scope[];
};

export type WatchVoice = {
  id: string;
  name: string;
  handle: string;
  role: string;
  lastPost: string;
  summary: string;
  sourceType: "X / social" | "Official feed" | "Newswire";
  scopes: Scope[];
};

export type LaunchMetric = {
  label: string;
  value: string;
  detail: string;
  trend: "up" | "flat" | "down";
};

export type NewsItem = {
  id: string;
  title: string;
  source: string;
  summary: string;
  timestamp: string;
  url?: string;
  imageUrl?: string;
  scopes: Scope[];
};
