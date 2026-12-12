/**
 * Every upstream the dashboard reads. All are public and free; the few that
 * need a key are switched on from .env.local (see README).
 */

export type RssSource = {
  id: string;
  label: string;
  url: string;
  desk: "world" | "defense" | "regional" | "analysis" | "humanitarian";
};

export const RSS_SOURCES: RssSource[] = [
  { id: "bbc", label: "BBC World", url: "https://feeds.bbci.co.uk/news/world/rss.xml", desk: "world" },
  { id: "aljazeera", label: "Al Jazeera", url: "https://www.aljazeera.com/xml/rss/all.xml", desk: "world" },
  { id: "guardian", label: "The Guardian", url: "https://www.theguardian.com/world/rss", desk: "world" },
  { id: "npr", label: "NPR World", url: "https://feeds.npr.org/1004/rss.xml", desk: "world" },
  { id: "dw", label: "DW", url: "https://rss.dw.com/rdf/rss-en-world", desk: "world" },
  { id: "france24", label: "France 24", url: "https://www.france24.com/en/rss", desk: "world" },
  { id: "cna", label: "CNA", url: "https://www.channelnewsasia.com/api/v1/rss-outbound-feed?_format=xml&category=6311", desk: "world" },
  { id: "un", label: "UN News", url: "https://news.un.org/feed/subscribe/en/news/all/rss.xml", desk: "world" },
  { id: "defensenews", label: "Defense News", url: "https://www.defensenews.com/arc/outboundfeeds/rss/?outputType=xml", desk: "defense" },
  { id: "breakingdefense", label: "Breaking Defense", url: "https://breakingdefense.com/feed/", desk: "defense" },
  { id: "twz", label: "The War Zone", url: "https://www.twz.com/feed", desk: "defense" },
  { id: "lwj", label: "Long War Journal", url: "https://www.longwarjournal.org/feed", desk: "defense" },
  { id: "kyivindependent", label: "Kyiv Independent", url: "https://kyivindependent.com/rss/", desk: "regional" },
  { id: "meduza", label: "Meduza", url: "https://meduza.io/rss/en/all", desk: "regional" },
  { id: "toi", label: "Times of Israel", url: "https://www.timesofisrael.com/feed/", desk: "regional" },
  { id: "diplomat", label: "The Diplomat", url: "https://thediplomat.com/feed/", desk: "regional" },
  { id: "allafrica", label: "AllAfrica", url: "https://allafrica.com/tools/headlines/rdf/latest/headlines.rdf", desk: "regional" },
  { id: "bellingcat", label: "Bellingcat", url: "https://www.bellingcat.com/feed/", desk: "analysis" },
  { id: "warontherocks", label: "War on the Rocks", url: "https://warontherocks.com/feed/", desk: "analysis" },
  { id: "reliefweb", label: "ReliefWeb", url: "https://reliefweb.int/updates/rss.xml", desk: "humanitarian" },
];

/** Public Bluesky accounts, read through the unauthenticated AppView. */
export const BLUESKY_ACCOUNTS = [
  "osinttechnical.bsky.social",
  "bellingcat.com",
  "kyivindependent.com",
  "meduza.io",
  "reuters.com",
  "apnews.com",
  "afp.com",
  "aljazeera.com",
  "bbcnews.bsky.social",
  "theguardian.com",
  "nytimes.com",
  "defensenews.bsky.social",
];

export const SUBREDDITS = ["worldnews", "CredibleDefense", "geopolitics"];

export function envList(name: string): string[] {
  return (process.env[name] ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}
