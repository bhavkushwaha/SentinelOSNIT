import { intelEvents, scopes, watchVoices } from "@/lib/demo-data";
import { type NewsItem, type Scope, type WatchVoice } from "@/lib/types";

type ScopeConfig = {
  gdeltQuery: string;
};

const scopeConfig: Record<Scope, ScopeConfig> = {
  world: {
    gdeltQuery: '(war OR conflict OR military OR diplomacy OR sanctions)',
  },
  europe: {
    gdeltQuery: '(Ukraine OR Russia OR NATO OR Black Sea)',
  },
  "middle-east": {
    gdeltQuery: '(Israel OR Gaza OR Iran OR Red Sea OR Yemen)',
  },
  "indo-pacific": {
    gdeltQuery: '(Taiwan OR South China Sea OR Philippines OR Japan)',
  },
  ukraine: {
    gdeltQuery: '(Ukraine OR Kyiv OR Donbas OR Crimea)',
  },
  israel: {
    gdeltQuery: '(Israel OR Gaza OR Hezbollah OR Lebanon)',
  },
  taiwan: {
    gdeltQuery: '(Taiwan OR PLA OR ADIZ OR Taiwan Strait)',
  },
};

function formatTimestamp(value?: string) {
  if (!value) {
    return "Recent";
  }

  const iso = `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}T${value.slice(8, 10)}:${value.slice(10, 12)}:${value.slice(12, 14)}Z`;
  const date = new Date(iso);

  if (Number.isNaN(date.getTime())) {
    return "Recent";
  }

  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

function dedupeNews(items: NewsItem[]) {
  const seen = new Set<string>();

  return items.filter((item) => {
    const key = `${item.title.toLowerCase()}|${item.url ?? ""}`;

    if (seen.has(key)) {
      return false;
    }

    seen.add(key);
    return true;
  });
}

async function fetchTatvaFallbackNews(scope: Scope): Promise<NewsItem[]> {
  const scopeHint =
    scope === "middle-east" || scope === "israel"
      ? "middle east war"
      : scope === "europe" || scope === "ukraine"
        ? "ukraine russia conflict"
        : scope === "indo-pacific" || scope === "taiwan"
          ? "taiwan china military"
          : "military political world";

  const targets = [
    `https://thetatva.in/world`,
    `https://thetatva.in/search?query=${encodeURIComponent(scopeHint)}`,
  ];

  for (const target of targets) {
    try {
      const response = await fetch(target, {
        next: { revalidate: 600 },
      });

      if (!response.ok) {
        continue;
      }

      const html = await response.text();
      const articlePattern =
        /https:\/\/thetatva\.in\/world\/[^"'\\s<]+/g;
      const imagePattern =
        /https:\/\/images\.thetatva\.in\/[^"'\\s<]+/g;
      const titlePattern = /<h[1-4][^>]*>(.*?)<\/h[1-4]>/gi;

      const links = Array.from(new Set(html.match(articlePattern) ?? [])).slice(
        0,
        8,
      );
      const images = html.match(imagePattern) ?? [];
      const titles = Array.from(html.matchAll(titlePattern))
        .map((match) => match[1].replace(/<[^>]+>/g, "").trim())
        .filter(Boolean);

      const items = links.map((url, index) => ({
        id: `tatva-${scope}-${index}`,
        title: titles[index] || "The Tatva world update",
        source: "The Tatva",
        summary: "Fallback public-source article surfaced from The Tatva world coverage.",
        timestamp: "Live fallback",
        url,
        imageUrl: images[index],
        scopes: [scope],
      }));

      if (items.length > 0) {
        return items;
      }
    } catch {
      continue;
    }
  }

  return [];
}

export async function fetchLiveNews(scope: Scope): Promise<NewsItem[]> {
  const config = scopeConfig[scope];
  const url =
    `https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(config.gdeltQuery)}` +
    "&mode=ArtList&maxrecords=18&format=json&sort=DateDesc";

  const response = await fetch(url, {
    next: { revalidate: 300 },
  });

  if (!response.ok) {
    throw new Error("Failed to load GDELT news");
  }

  const data = (await response.json()) as {
    articles?: Array<{
      title?: string;
      domain?: string;
      seendate?: string;
      socialimage?: string;
      url?: string;
    }>;
  };

  const articles =
    data.articles?.map((article, index) => ({
      id: `news-${scope}-${index}`,
      title: article.title?.trim() || "Developing intelligence update",
      source: article.domain || "GDELT",
      summary:
        article.socialimage
          ? "Live article discovered through the GDELT document feed."
          : "Live article discovered through the GDELT document feed with no image metadata.",
      timestamp: formatTimestamp(article.seendate),
      url: article.url,
      imageUrl: article.socialimage,
      scopes: [scope],
    })) ?? [];

  const tatvaFallback = await fetchTatvaFallbackNews(scope);
  const merged = dedupeNews([...articles, ...tatvaFallback]);

  const imageFirst = merged
    .filter((article) => Boolean(article.imageUrl))
    .slice(0, 8);
  const remaining = merged
    .filter((article) => !article.imageUrl)
    .slice(0, Math.max(0, 10 - imageFirst.length));

  return [...imageFirst, ...remaining];
}

export function getFallbackMapEvents(scope: Scope) {
  return intelEvents.filter((event) => event.scopes.includes(scope));
}

export function getFallbackVoices(scope: Scope): WatchVoice[] {
  return watchVoices.filter((voice) => voice.scopes.includes(scope));
}

export function getScopeSummary(scope: Scope) {
  return scopes.find((item) => item.value === scope) ?? scopes[0];
}
