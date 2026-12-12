import "server-only";

import { countryPoint } from "../gazetteer";
import type { AdvisoryItem, Feed } from "../types";
import { parseFeed } from "./wire";
import { cached, fetchText, track } from "./http";

async function stateDept(): Promise<AdvisoryItem[]> {
  return cached("travel-advisories", 60 * 60_000, async () => {
    const xml = await fetchText("https://travel.state.gov/_res/rss/TAsTWs.xml");
    const items = parseFeed(xml, { id: "state", label: "US State Dept" });
    const out: AdvisoryItem[] = [];
    for (const it of items) {
      const m = /^(.*?)\s*-\s*Level\s*(\d)/i.exec(it.title);
      if (!m) continue;
      const country = m[1].replace(/\s+Travel Advisory$/i, "").trim();
      const level = Number(m[2]) as AdvisoryItem["level"];
      out.push({
        id: `adv-${country}`,
        kind: "advisory",
        country,
        level,
        title: it.title,
        url: it.url,
        publishedAt: it.publishedAt,
        geo: countryPoint(country),
      });
    }
    return out.sort((a, b) => b.level - a.level || b.publishedAt.localeCompare(a.publishedAt));
  });
}

export async function getAdvisories(): Promise<Feed<AdvisoryItem>> {
  const r = await track("state-advisories", "US travel advisories", stateDept);
  return { items: r.items, sources: [r.status], updatedAt: new Date().toISOString() };
}
