import "server-only";

import { XMLParser } from "fast-xml-parser";

import { classify } from "../classify";
import { RSS_SOURCES, type RssSource } from "../sources";
import { THEATERS } from "../theaters";
import type { Feed, SourceStatus, WireItem } from "../types";
import { cached, fetchJson, fetchText, rateGate, stableId, stripHtml, swr, track } from "./http";

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  textNodeName: "#text",
  trimValues: true,
  processEntities: true,
  htmlEntities: true,
});

type Node = Record<string, unknown> | string | number | undefined;

function asArray<T>(v: T | T[] | undefined): T[] {
  return v === undefined || v === null ? [] : Array.isArray(v) ? v : [v];
}

function txt(v: unknown): string {
  if (v === undefined || v === null) return "";
  if (typeof v === "string" || typeof v === "number") return String(v);
  if (Array.isArray(v)) return txt(v[0]);
  if (typeof v === "object") {
    const o = v as Record<string, unknown>;
    return txt(o["#text"] ?? o["@_href"] ?? "");
  }
  return "";
}

function attr(v: unknown, name: string): string | undefined {
  for (const n of asArray(v as Node)) {
    if (n && typeof n === "object" && typeof (n as Record<string, unknown>)[`@_${name}`] === "string") {
      return (n as Record<string, string>)[`@_${name}`];
    }
  }
  return undefined;
}

function pickImage(item: Record<string, unknown>, html: string): string | undefined {
  const media =
    attr(item["media:content"], "url") ??
    attr(item["media:thumbnail"], "url") ??
    attr((item["media:group"] as Record<string, unknown> | undefined)?.["media:content"], "url");
  if (media) return media;
  for (const enc of asArray(item.enclosure as Node)) {
    const url = attr(enc, "url");
    const type = attr(enc, "type") ?? "";
    if (url && (type.startsWith("image") || /\.(jpe?g|png|webp)(\?|$)/i.test(url))) return url;
  }
  const img = /<img[^>]+src=["']([^"']+)["']/i.exec(html);
  return img?.[1];
}

function parseDate(...values: unknown[]): string {
  for (const v of values) {
    const s = txt(v);
    if (!s) continue;
    const d = new Date(s);
    if (!Number.isNaN(d.getTime())) return d.toISOString();
  }
  return new Date().toISOString();
}

function toWire(source: { id: string; label: string }, raw: {
  title: string;
  url: string;
  summaryHtml?: string;
  publishedAt: string;
  imageUrl?: string;
}): WireItem | null {
  const title = stripHtml(raw.title).replace(/\s+/g, " ").trim();
  if (!title || !raw.url) return null;
  const summary = stripHtml(raw.summaryHtml ?? "").replace(/\s+/g, " ").slice(0, 420) || undefined;
  const c = classify(title, summary);
  return {
    id: stableId(source.id, raw.url),
    kind: "wire",
    title,
    summary,
    url: raw.url,
    source: source.label,
    sourceId: source.id,
    publishedAt: raw.publishedAt,
    imageUrl: raw.imageUrl?.replace(/^http:\/\//, "https://"),
    geo: c.geo,
    theaters: c.theaters,
    categories: c.categories,
    severity: c.severity,
    score: c.score,
  };
}

export function parseFeed(xml: string, source: { id: string; label: string }): WireItem[] {
  const doc = parser.parse(xml) as Record<string, Record<string, unknown>>;
  const rss = doc.rss?.channel as Record<string, unknown> | undefined;
  const rdf = doc["rdf:RDF"];
  const atom = doc.feed;

  const out: (WireItem | null)[] = [];
  if (rss || rdf) {
    const items = asArray((rss?.item ?? rdf?.item) as Node) as Record<string, unknown>[];
    for (const it of items) {
      const html = txt(it["content:encoded"]) || txt(it.description);
      out.push(
        toWire(source, {
          title: txt(it.title),
          url: txt(it.link) || txt(it.guid),
          summaryHtml: txt(it.description) || html,
          publishedAt: parseDate(it.pubDate, it["dc:date"], it.published),
          imageUrl: pickImage(it, html),
        }),
      );
    }
  } else if (atom) {
    for (const it of asArray(atom.entry as Node) as Record<string, unknown>[]) {
      const links = asArray(it.link as Node);
      const alt =
        links.find((l) => typeof l === "object" && (attr(l, "rel") ?? "alternate") === "alternate") ?? links[0];
      const html = txt(it.content) || txt(it.summary);
      out.push(
        toWire(source, {
          title: txt(it.title),
          url: attr(alt, "href") ?? txt(alt),
          summaryHtml: txt(it.summary) || html,
          publishedAt: parseDate(it.published, it.updated),
          imageUrl: pickImage(it, html),
        }),
      );
    }
  }
  return out.filter((x): x is WireItem => x !== null);
}

async function readRss(source: RssSource) {
  return cached(`rss:${source.id}`, 4 * 60_000, async () => {
    const xml = await fetchText(source.url, {
      headers: { Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml" },
    });
    return parseFeed(xml, source).slice(0, 60);
  });
}

// GDELT asks for at most one request every five seconds per IP.
const gdeltGate = rateGate(5_500);

type GdeltArticle = {
  url: string;
  title?: string;
  seendate?: string;
  socialimage?: string;
  domain?: string;
  sourcecountry?: string;
};

function gdeltDate(s?: string) {
  const m = /^(\d{4})(\d{2})(\d{2})T?(\d{2})(\d{2})(\d{2})Z?$/.exec(s ?? "");
  return m ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}Z` : new Date().toISOString();
}

async function readGdelt(query: string): Promise<WireItem[]> {
  const url =
    "https://api.gdeltproject.org/api/v2/doc/doc?" +
    new URLSearchParams({
      query: `${query} sourcelang:english`,
      mode: "ArtList",
      maxrecords: "75",
      format: "json",
      sort: "DateDesc",
      timespan: "24h",
    });
  const data = await gdeltGate(() => fetchJson<{ articles?: GdeltArticle[] }>(url, { timeoutMs: 20_000 }));
  return (data.articles ?? [])
    .map((a) =>
      toWire(
        { id: "gdelt", label: a.domain ?? "GDELT" },
        { title: a.title ?? "", url: a.url, publishedAt: gdeltDate(a.seendate), imageUrl: a.socialimage || undefined },
      ),
    )
    .filter((x): x is WireItem => x !== null)
    .map((w) => ({ ...w, sourceId: "gdelt" }));
}

function normTitle(t: string) {
  return t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().slice(0, 72);
}

export async function getWire(): Promise<Feed<WireItem>> {
  return cached("wire:all", 60_000, async () => {
    const rssRuns = RSS_SOURCES.map((s) => track(s.id, s.label, () => readRss(s)));

    // GDELT is slow and rate limited, so its results arrive in the background
    // and join the feed on a later poll.
    const gdeltItems: WireItem[] = [];
    let gdeltOk = 0;
    for (const t of THEATERS) {
      const got = swr(`gdelt:${t.id}`, 12 * 60_000, () => readGdelt(t.query));
      if (got) {
        gdeltItems.push(...got);
        gdeltOk++;
      }
    }

    const results = await Promise.all(rssRuns);
    const sources: SourceStatus[] = results.map((r) => r.status);
    sources.push({
      id: "gdelt",
      label: "GDELT",
      ok: gdeltOk > 0,
      count: gdeltItems.length,
      ms: 0,
      error: gdeltOk > 0 ? undefined : "Warming up (rate limited to one query every 5s)",
    });

    const cutoff = Date.now() - 72 * 3600_000;
    const seen = new Set<string>();
    const items = [...results.flatMap((r) => r.items), ...gdeltItems]
      .filter((w) => new Date(w.publishedAt).getTime() > cutoff)
      .filter((w) => {
        const key = normTitle(w.title);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
      .slice(0, 600);

    return { items, sources, updatedAt: new Date().toISOString() };
  });
}
