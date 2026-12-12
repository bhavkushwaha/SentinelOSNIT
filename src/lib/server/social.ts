import "server-only";

import { classify } from "../classify";
import { BLUESKY_ACCOUNTS, envList, SUBREDDITS } from "../sources";
import type { Feed, SocialItem, SourceStatus } from "../types";
import { cached, disabledSource, fetchJson, fetchText, stableId, stripHtml, track } from "./http";

function build(base: Omit<SocialItem, "kind" | "geo" | "theaters" | "categories" | "severity" | "score">): SocialItem {
  const c = classify(base.text);
  return { ...base, kind: "social", geo: c.geo, theaters: c.theaters, categories: c.categories, severity: c.severity, score: c.score };
}

/* ---------- Bluesky (public AppView, no auth) ---------- */

type BskyFeed = {
  feed: {
    post: {
      uri: string;
      author: { handle: string; displayName?: string; avatar?: string };
      record: { text?: string; createdAt?: string };
      embed?: {
        images?: { thumb: string }[];
        external?: { uri: string; title?: string; thumb?: string };
        media?: { images?: { thumb: string }[] };
      };
      likeCount?: number;
      repostCount?: number;
    };
    reason?: unknown;
  }[];
};

async function bluesky(handle: string): Promise<SocialItem[]> {
  return cached(`bsky:${handle}`, 3 * 60_000, async () => {
    const data = await fetchJson<BskyFeed>(
      `https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed?actor=${encodeURIComponent(handle)}&limit=25&filter=posts_no_replies`,
    );
    return data.feed
      .filter((f) => !f.reason) // skip reposts
      .map(({ post }) => {
        const rkey = post.uri.split("/").pop();
        let text = post.record.text ?? "";
        if (post.embed?.external?.title && !text.includes(post.embed.external.title)) {
          text = `${text}\n${post.embed.external.title}`.trim();
        }
        return build({
          id: stableId("bsky", post.uri),
          platform: "bluesky",
          author: post.author.displayName || post.author.handle,
          handle: `@${post.author.handle}`,
          avatar: post.author.avatar,
          text,
          url: `https://bsky.app/profile/${post.author.handle}/post/${rkey}`,
          publishedAt: post.record.createdAt ?? new Date().toISOString(),
          imageUrl: post.embed?.images?.[0]?.thumb ?? post.embed?.media?.images?.[0]?.thumb ?? post.embed?.external?.thumb,
          engagement: (post.likeCount ?? 0) + (post.repostCount ?? 0),
        });
      })
      .filter((p) => p.text.length > 0);
  });
}

/* ---------- Reddit (public JSON listing) ---------- */

type RedditListing = {
  data: {
    children: {
      data: {
        id: string;
        title: string;
        selftext?: string;
        permalink: string;
        author: string;
        created_utc: number;
        score: number;
        num_comments: number;
        thumbnail?: string;
        url?: string;
        over_18?: boolean;
        stickied?: boolean;
      };
    }[];
  };
};

async function reddit(sub: string): Promise<SocialItem[]> {
  return cached(`reddit:${sub}`, 4 * 60_000, async () => {
    const data = await fetchJson<RedditListing>(`https://www.reddit.com/r/${sub}/new.json?limit=30&raw_json=1`);
    return data.data.children
      .map((c) => c.data)
      .filter((d) => !d.over_18 && !d.stickied)
      .map((d) =>
        build({
          id: stableId("reddit", d.id),
          platform: "reddit",
          author: `r/${sub}`,
          handle: `u/${d.author}`,
          text: d.selftext ? `${d.title}\n${d.selftext.slice(0, 280)}` : d.title,
          url: `https://www.reddit.com${d.permalink}`,
          publishedAt: new Date(d.created_utc * 1000).toISOString(),
          imageUrl: d.thumbnail?.startsWith("http") ? d.thumbnail : undefined,
          engagement: d.score + d.num_comments,
        }),
      );
  });
}

/* ---------- X (official API v2, needs your own bearer token) ---------- */

type XSearch = {
  data?: { id: string; text: string; author_id: string; created_at: string; public_metrics?: Record<string, number> }[];
  includes?: { users?: { id: string; name: string; username: string; profile_image_url?: string }[] };
};

async function xSearch(token: string, query: string): Promise<SocialItem[]> {
  return cached(`x:${query}`, 5 * 60_000, async () => {
    const params = new URLSearchParams({
      query,
      max_results: "40",
      "tweet.fields": "created_at,author_id,public_metrics",
      expansions: "author_id",
      "user.fields": "name,username,profile_image_url",
    });
    const data = await fetchJson<XSearch>(`https://api.x.com/2/tweets/search/recent?${params}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const users = new Map((data.includes?.users ?? []).map((u) => [u.id, u]));
    return (data.data ?? []).map((t) => {
      const u = users.get(t.author_id);
      const m = t.public_metrics ?? {};
      return build({
        id: stableId("x", t.id),
        platform: "x",
        author: u?.name ?? "X user",
        handle: `@${u?.username ?? t.author_id}`,
        avatar: u?.profile_image_url,
        text: t.text,
        url: `https://x.com/${u?.username ?? "i"}/status/${t.id}`,
        publishedAt: t.created_at,
        engagement: (m.like_count ?? 0) + (m.retweet_count ?? 0),
      });
    });
  });
}

/* ---------- Telegram (public channel web preview) ---------- */

async function telegram(channel: string): Promise<SocialItem[]> {
  return cached(`tg:${channel}`, 4 * 60_000, async () => {
    const html = await fetchText(`https://t.me/s/${encodeURIComponent(channel)}`);
    const title = stripHtml(/<div class="tgme_channel_info_header_title"[^>]*>([\s\S]*?)<\/div>/.exec(html)?.[1] ?? channel);
    const blocks = html.split('<div class="tgme_widget_message_wrap').slice(1);
    return blocks
      .map((b) => {
        const post = /data-post="([^"]+)"/.exec(b)?.[1];
        const body = /<div class="tgme_widget_message_text[^"]*"[^>]*>([\s\S]*?)<\/div>/.exec(b)?.[1];
        const time = /<time[^>]+datetime="([^"]+)"/.exec(b)?.[1];
        const img = /tgme_widget_message_photo_wrap[^>]+background-image:url\('([^']+)'\)/.exec(b)?.[1];
        if (!post || !body) return null;
        return build({
          id: stableId("tg", post),
          platform: "telegram",
          author: title,
          handle: `t.me/${channel}`,
          text: stripHtml(body).slice(0, 600),
          url: `https://t.me/${post}`,
          publishedAt: time ? new Date(time).toISOString() : new Date().toISOString(),
          imageUrl: img,
        });
      })
      .filter((x): x is SocialItem => x !== null)
      .reverse();
  });
}

export async function getSocial(): Promise<Feed<SocialItem>> {
  return cached("social:all", 60_000, async () => {
    const runs: Promise<{ items: SocialItem[]; status: SourceStatus }>[] = [];
    const statuses: SourceStatus[] = [];

    runs.push(
      track("bluesky", `Bluesky (${BLUESKY_ACCOUNTS.length} accounts)`, async () => {
        const all = await Promise.allSettled(BLUESKY_ACCOUNTS.map(bluesky));
        const ok = all.filter((r) => r.status === "fulfilled");
        if (ok.length === 0) throw new Error("No Bluesky account could be read");
        return ok.flatMap((r) => (r as PromiseFulfilledResult<SocialItem[]>).value);
      }),
    );

    for (const sub of SUBREDDITS) runs.push(track(`reddit-${sub}`, `r/${sub}`, () => reddit(sub)));

    const xToken = process.env.X_BEARER_TOKEN;
    if (xToken) {
      const q =
        process.env.X_QUERY ||
        "(airstrike OR missile OR drone strike OR shelling OR \"breaking\") (Ukraine OR Gaza OR Israel OR Iran OR Taiwan OR Sudan) -is:retweet lang:en";
      runs.push(track("x", "X recent search", () => xSearch(xToken, q)));
    } else {
      statuses.push(disabledSource("x", "X", "Add X_BEARER_TOKEN to .env.local to enable"));
    }

    const channels = envList("TELEGRAM_CHANNELS");
    if (channels.length) {
      for (const ch of channels) runs.push(track(`tg-${ch}`, `Telegram ${ch}`, () => telegram(ch)));
    } else {
      statuses.push(disabledSource("telegram", "Telegram", "List public channels in TELEGRAM_CHANNELS to enable"));
    }

    const results = await Promise.all(runs);
    const cutoff = Date.now() - 7 * 86400_000;
    const items = results
      .flatMap((r) => r.items)
      .filter((s) => new Date(s.publishedAt).getTime() > cutoff)
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
      .slice(0, 400);

    return { items, sources: [...results.map((r) => r.status), ...statuses], updatedAt: new Date().toISOString() };
  });
}
