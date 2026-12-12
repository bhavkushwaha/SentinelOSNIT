import "server-only";

import type { SourceStatus } from "../types";

const UA =
  "SentinelOSINT/2.0 (personal OSINT dashboard; server-side aggregator)";

type CacheEntry<T> = { value: T; expires: number };
const cache = new Map<string, CacheEntry<unknown>>();
const inflight = new Map<string, Promise<unknown>>();

/**
 * Memoises an async producer for `ttlMs`, sharing one in-flight request between
 * concurrent callers. On failure the last good value is served if there is one.
 */
export async function cached<T>(key: string, ttlMs: number, producer: () => Promise<T>): Promise<T> {
  const hit = cache.get(key) as CacheEntry<T> | undefined;
  if (hit && hit.expires > Date.now()) return hit.value;
  const running = inflight.get(key) as Promise<T> | undefined;
  if (running) return running;

  const p = (async () => {
    try {
      const value = await producer();
      cache.set(key, { value, expires: Date.now() + ttlMs });
      return value;
    } catch (err) {
      if (hit) return hit.value;
      throw err;
    } finally {
      inflight.delete(key);
    }
  })();
  inflight.set(key, p);
  return p;
}

export async function fetchText(url: string, init: RequestInit & { timeoutMs?: number } = {}) {
  const { timeoutMs = 12_000, headers, ...rest } = init;
  const res = await fetch(url, {
    ...rest,
    headers: { "User-Agent": UA, Accept: "*/*", ...headers },
    signal: AbortSignal.timeout(timeoutMs),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

export async function fetchJson<T>(url: string, init: RequestInit & { timeoutMs?: number } = {}) {
  const text = await fetchText(url, {
    ...init,
    headers: { Accept: "application/json", ...init.headers },
  });
  return JSON.parse(text) as T;
}

/** Runs one named source and records how it went. */
export async function track<T>(
  id: string,
  label: string,
  run: () => Promise<T[]>,
): Promise<{ items: T[]; status: SourceStatus }> {
  const start = Date.now();
  try {
    const items = await run();
    return { items, status: { id, label, ok: true, count: items.length, ms: Date.now() - start } };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      items: [],
      status: { id, label, ok: false, count: 0, ms: Date.now() - start, error: message.slice(0, 140) },
    };
  }
}

export function disabledSource(id: string, label: string, reason: string): SourceStatus {
  return { id, label, ok: false, count: 0, ms: 0, disabled: true, error: reason };
}

/** Serialises calls with a minimum gap, for APIs with strict per-IP limits. */
export function rateGate(minGapMs: number) {
  let chain: Promise<unknown> = Promise.resolve();
  let last = 0;
  return function gate<T>(task: () => Promise<T>): Promise<T> {
    const next = chain.then(async () => {
      const wait = last + minGapMs - Date.now();
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      try {
        return await task();
      } finally {
        last = Date.now();
      }
    });
    chain = next.catch(() => undefined);
    return next;
  };
}

export function stableId(...parts: string[]) {
  let h = 2166136261;
  for (const ch of parts.join("|")) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

export function stripHtml(html = "") {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;|&#8217;|&rsquo;/g, "'")
    .replace(/&#8216;|&lsquo;/g, "'")
    .replace(/&#822[01];|&[lr]dquo;/g, '"')
    .replace(/&#8211;|&ndash;/g, "-")
    .replace(/&#8212;|&mdash;/g, "-")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/[ \t]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .trim();
}

const swrStore = new Map<string, { value: unknown; fresh: number }>();
const swrRunning = new Set<string>();

/**
 * Stale-while-revalidate: returns whatever is stored right away (possibly
 * undefined) and refreshes in the background once it is older than `ttlMs`.
 */
export function swr<T>(key: string, ttlMs: number, producer: () => Promise<T>): T | undefined {
  const hit = swrStore.get(key);
  if ((!hit || hit.fresh < Date.now()) && !swrRunning.has(key)) {
    swrRunning.add(key);
    producer()
      .then((value) => swrStore.set(key, { value, fresh: Date.now() + ttlMs }))
      .catch(() => {
        if (hit) hit.fresh = Date.now() + Math.min(ttlMs, 120_000);
      })
      .finally(() => swrRunning.delete(key));
  }
  return hit?.value as T | undefined;
}
