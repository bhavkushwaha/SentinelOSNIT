"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { Feed } from "@/lib/types";

/**
 * Polls one of the dashboard's API routes. Pauses while the tab is hidden and
 * keeps the last good payload when a refresh fails.
 */
export function useFeed<T>(url: string, intervalMs: number) {
  const [data, setData] = useState<Feed<T> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setData((await res.json()) as Feed<T>);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [url]);

  useEffect(() => {
    let alive = true;
    const tick = async () => {
      if (document.visibilityState === "visible") await load();
      if (alive) timer.current = setTimeout(tick, intervalMs);
    };
    tick();
    const onVisible = () => {
      if (document.visibilityState === "visible") load();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      if (timer.current) clearTimeout(timer.current);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load, intervalMs]);

  return { data, error, loading, refresh: load };
}

/** Current time, refreshed on an interval. 0 until mounted, so server and client render the same. */
export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    const first = setTimeout(() => setNow(Date.now()), 0);
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [intervalMs]);
  return now;
}
