import { geocode } from "./gazetteer";
import { theatersForPoint, THEATERS } from "./theaters";
import type { Category, GeoPoint, Severity, TheaterId } from "./types";

const CATEGORY_RULES: [Category, RegExp][] = [
  ["nuclear", /\b(nuclear|uranium|enrichment|warhead|IAEA|radiolog|ICBM)\b/i],
  ["missile", /\b(missiles?|ballistic|cruise missile|hypersonic|rocket(s| fire)?|intercept(ed|or|ion)s?|Iron Dome|Patriot)\b/i],
  ["air", /\b(air ?strikes?|drones?|UAVs?|Shahed|fighter jets?|warplanes?|military aircraft|aircraft|sorties|air force|air defen[cs]e|airspace|bombers?|F-16|F-35)\b/i],
  ["naval", /\b(navy|naval|warships?|destroyer|frigate|submarine|carrier strike|tanker seized|vessel|shipping|maritime|coast guard)\b/i],
  ["kinetic", /\b(killed|strikes?|attack(ed|s)?|shelling|offensive|clash(es)?|troops|battle|front ?line|artillery|explosions?|bomb(ing|ed)?|casualt(y|ies)|wounded|invasion|raid|ambush|militants?|insurgents?|gunmen)\b/i],
  ["cyber", /\b(cyber|hack(ers|ed)?|ransomware|malware|DDoS|data breach|zero-day|APT\d*)\b/i],
  ["diplomatic", /\b(ceasefire|truce|peace talks?|negotiat|summit|sanctions?|envoy|diplomat|treaty|UN Security Council|foreign minister)\b/i],
  ["political", /\b(election|parliament|president|prime minister|coup|protest(s|ers)?|government|opposition|referendum|martial law)\b/i],
  ["humanitarian", /\b(refugees?|humanitarian|famine|aid convoy|displaced|evacuat|civilians?|hostages?|starvation|cholera|UNHCR|WFP)\b/i],
  ["economic", /\b(oil price|crude|gas supply|pipeline|tariffs?|export ban|grain|LNG|economy|markets?)\b/i],
];

const CRITICAL = /\b(nuclear (strike|attack|test)|declares? war|mass casualt|massacre|invasion of|ballistic missile attack|chemical (weapon|attack)|martial law|coup)\b/i;
const HIGH = /\b(killed|dead|deaths?|air ?strikes?|strikes? (?:on|against|in|hit)|missile|explosions?|shelling|offensive|drone attack|hostages?|seized|shot down|intercepted)\b/i;
const ELEVATED = /\b(troops|military|militants?|incursions?|median line|warns?|threat|sanctions?|deploy|exercise|drills?|tensions?|clashes?|protests?)\b/i;

export type Classification = {
  categories: Category[];
  severity: Severity;
  score: number;
  geo?: GeoPoint;
  theaters: TheaterId[];
};

const KEYWORD_THEATERS: [TheaterId, RegExp][] = THEATERS.filter((t) => t.id !== "global").map((t) => [
  t.id,
  new RegExp(
    "\\b(?:" +
    t.query
      .replace(/[()]/g, "")
      .split(/\s+OR\s+/)
      .map((w) => w.replace(/"/g, "").trim())
      .filter(Boolean)
      .join("|") +
    ")\\b",
  ),
]);

export function classify(title: string, body = ""): Classification {
  const text = `${title}\n${body}`;
  const categories = CATEGORY_RULES.filter(([, re]) => re.test(text)).map(([c]) => c);
  if (categories.length === 0) categories.push("general");

  let score = 10;
  if (CRITICAL.test(text)) score += 60;
  if (HIGH.test(title)) score += 35;
  else if (HIGH.test(body)) score += 15;
  if (ELEVATED.test(text)) score += 16;
  const deathCount = /(\d{2,5})\s+(?:people\s+)?(?:killed|dead)/i.exec(text);
  if (deathCount) score += Math.min(25, Number(deathCount[1]) / 4);
  if (categories.includes("nuclear")) score += 10;
  score = Math.max(0, Math.min(100, Math.round(score)));

  const severity: Severity =
    score >= 75 ? "critical" : score >= 45 ? "high" : score >= 25 ? "elevated" : "routine";

  const geo = geocode(title, body);
  const theaters = new Set<TheaterId>(geo ? theatersForPoint(geo.lat, geo.lon) : ["global"]);
  for (const [id, re] of KEYWORD_THEATERS) if (re.test(title)) theaters.add(id);

  return { categories, severity, score, geo, theaters: [...theaters] };
}
