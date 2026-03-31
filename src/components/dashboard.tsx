'use client';

/* eslint-disable @next/next/no-img-element */

import {
  Globe2,
  Newspaper,
  PanelRight,
  RadioTower,
  RefreshCw,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { scopes, watchVoices } from '@/lib/demo-data';
import { getFallbackMapEvents, getScopeSummary } from '@/lib/live-data';
import { type NewsItem, type Scope } from '@/lib/types';

const LiveTheaterMap = dynamic(
  () =>
    import('@/components/live-theater-map').then((mod) => mod.LiveTheaterMap),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[60vh] min-h-[420px] items-center justify-center rounded-[1.8rem] border border-cyan-300/18 bg-[linear-gradient(180deg,#06101e_0%,#071422_45%,#040913_100%)] text-sm text-slate-300 md:h-[66vh] md:min-h-[620px]">
        Loading map...
      </div>
    ),
  },
);

export function Dashboard() {
  const [scope, setScope] = useState<Scope>('world');
  const [regionPanelOpen, setRegionPanelOpen] = useState(false);
  const [liveNews, setLiveNews] = useState<NewsItem[]>([]);
  const [loadingFeeds, setLoadingFeeds] = useState(false);

  const mapEvents = useMemo(() => getFallbackMapEvents(scope), [scope]);
  const activeScope = getScopeSummary(scope);
  const officialVoices = watchVoices.filter((voice) =>
    voice.scopes.includes(scope),
  );
  const featuredNews = liveNews[0] ?? null;
  const secondaryNews = liveNews.slice(1, 5);
  const fillerCards = [
    ...mapEvents.slice(0, 2).map((event) => ({
      id: `event-${event.id}`,
      title: event.title,
      source: event.country,
      timestamp: event.timestamp,
      summary: event.summary,
      type: 'event' as const,
    })),
    ...officialVoices.slice(0, 2).map((voice) => ({
      id: `voice-${voice.id}`,
      title: voice.name,
      source: voice.sourceType,
      timestamp: voice.lastPost,
      summary: voice.summary,
      type: 'voice' as const,
    })),
  ];
  const supportingCards = [
    ...secondaryNews.map((item) => ({ ...item, type: 'news' as const })),
    ...fillerCards,
  ].slice(0, 4);

  const loadNews = useCallback(async () => {
    setLoadingFeeds(true);

    try {
      const response = await fetch(`/api/news?scope=${scope}`);
      const payload = (await response.json()) as { news?: NewsItem[] };
      setLiveNews(payload.news ?? []);
    } catch {
      setLiveNews([]);
    } finally {
      setLoadingFeeds(false);
    }
  }, [scope]);

  useEffect(() => {
    void loadNews();
  }, [loadNews]);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[1680px] flex-col gap-5 px-4 py-4 md:px-6 md:py-6">
      <section className="glass-panel rounded-[2rem] border border-white/10 px-5 py-5 md:px-7">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <Badge variant="success">OSINT dashboard</Badge>
              <Badge variant="watch">Command View</Badge>
            </div>
            <div className="space-y-2">
              <p className="text-sm uppercase tracking-[0.35em] text-accent-strong/80">
                SentinelOSINT
              </p>
              <h1 className="max-w-5xl text-3xl font-semibold tracking-tight text-white md:text-5xl">
                The Global Intelligence Dashboard
              </h1>
              <p className="max-w-4xl text-sm leading-7 text-slate-300 md:text-base">
                Live intelligence, official signals, and geolocated developments
                presented in a single operational picture.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              onClick={() => setRegionPanelOpen((value) => !value)}
            >
              <PanelRight className="mr-2 h-4 w-4" />
              Regions
            </Button>
            <Button variant="secondary" onClick={() => void loadNews()}>
              <RefreshCw className="mr-2 h-4 w-4" />
              Refresh
            </Button>
          </div>
        </div>

        {regionPanelOpen ? (
          <div className="mt-5 rounded-[1.6rem] border border-white/10 bg-white/4 p-4">
            <div className="mb-3">
              <p className="text-sm font-semibold text-white">Region selector</p>
              <p className="text-sm text-slate-300">
                Switch the active theatre without crowding the header.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {scopes.map((item) => (
                <Button
                  key={item.value}
                  variant={scope === item.value ? 'default' : 'secondary'}
                  size="sm"
                  onClick={() => {
                    setScope(item.value);
                    setRegionPanelOpen(false);
                  }}
                >
                  {item.label}
                </Button>
              ))}
            </div>
          </div>
        ) : null}
      </section>

      <section className="grid gap-5 xl:grid-cols-[340px_minmax(0,1fr)_340px]">
        <Card className="order-2 xl:order-1">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <RadioTower className="h-5 w-5 text-warning" />
              Official source board
            </CardTitle>
            <CardDescription>
              Curated official accounts and public-source signals for the active
              theatre.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {officialVoices.map((voice) => (
              <div
                key={voice.id}
                className="rounded-[1.5rem] border border-white/10 bg-white/4 p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-white">
                      {voice.name}
                    </p>
                    <p className="text-xs uppercase tracking-[0.2em] text-muted">
                      {voice.role}
                    </p>
                  </div>
                  <Badge variant="neutral">{voice.sourceType}</Badge>
                </div>
                <p className="mt-3 text-sm leading-6 text-slate-300">
                  {voice.summary}
                </p>
                <p className="mt-3 text-xs uppercase tracking-[0.18em] text-muted">
                  {voice.handle} - {voice.lastPost}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>

        <div className="order-1 flex flex-col gap-5 xl:order-2">
          <Card>
            <CardHeader className="pb-4">
              <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Globe2 className="h-5 w-5 text-info" />
                    {activeScope.label} theatre map
                  </CardTitle>
                  <CardDescription>{activeScope.summary}</CardDescription>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Badge variant="success">Dark operational map</Badge>
                  <Badge variant="watch">
                    {mapEvents.length} plotted signals
                  </Badge>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <LiveTheaterMap events={mapEvents} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Newspaper className="h-5 w-5 text-info" />
                Latest news
              </CardTitle>
              <CardDescription>
                Free live news feed with image-first coverage pulled from the
                active theatre query.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {featuredNews ? (
                <a
                  href={featuredNews.url}
                  target="_blank"
                  rel="noreferrer"
                  className="block overflow-hidden rounded-[1.6rem] border border-white/10 bg-white/4 transition-colors hover:bg-white/8"
                >
                  {featuredNews.imageUrl ? (
                    <img
                      src={featuredNews.imageUrl}
                      alt={featuredNews.title}
                      className="h-[320px] w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-[320px] items-center justify-center bg-[linear-gradient(135deg,rgba(56,189,248,0.18),rgba(15,23,42,0.92))] text-sm uppercase tracking-[0.3em] text-slate-200">
                      Live news image unavailable
                    </div>
                  )}
                  <div className="space-y-3 p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge variant="watch">{featuredNews.source}</Badge>
                      <span className="text-xs uppercase tracking-[0.2em] text-muted">
                        {featuredNews.timestamp}
                      </span>
                    </div>
                    <h2 className="text-2xl font-semibold leading-tight text-white">
                      {featuredNews.title}
                    </h2>
                    <p className="text-sm leading-7 text-slate-300">
                      {featuredNews.summary}
                    </p>
                  </div>
                </a>
              ) : (
                <div className="rounded-[1.5rem] border border-white/10 bg-white/4 p-5 text-sm text-slate-300">
                  {loadingFeeds
                    ? 'Loading latest news...'
                    : 'No live stories available right now.'}
                </div>
              )}

              <div className="grid gap-4 md:grid-cols-2">
                {supportingCards.map((item) =>
                  item.type === 'news' ? (
                    <a
                      key={item.id}
                      href={item.url}
                      target="_blank"
                      rel="noreferrer"
                      className="overflow-hidden rounded-[1.4rem] border border-white/10 bg-white/4 transition-colors hover:bg-white/8"
                    >
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          className="h-44 w-full object-cover"
                        />
                      ) : (
                        <div className="h-44 bg-[linear-gradient(135deg,rgba(56,189,248,0.16),rgba(15,23,42,0.92))]" />
                      )}
                      <div className="space-y-3 p-4">
                        <div className="flex items-center justify-between gap-2">
                          <Badge variant="neutral">{item.source}</Badge>
                          <span className="text-xs uppercase tracking-[0.2em] text-muted">
                            {item.timestamp}
                          </span>
                        </div>
                        <p className="text-sm font-semibold leading-6 text-white">
                          {item.title}
                        </p>
                      </div>
                    </a>
                  ) : (
                    <div
                      key={item.id}
                      className="rounded-[1.4rem] border border-white/10 bg-white/4 p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant={item.type === 'event' ? 'critical' : 'neutral'}>
                          {item.source}
                        </Badge>
                        <span className="text-xs uppercase tracking-[0.2em] text-muted">
                          {item.timestamp}
                        </span>
                      </div>
                      <p className="mt-3 text-sm font-semibold leading-6 text-white">
                        {item.title}
                      </p>
                      <p className="mt-2 text-sm leading-6 text-slate-300">
                        {item.summary}
                      </p>
                    </div>
                  ),
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="order-3">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Newspaper className="h-5 w-5 text-info" />
              Headline stream
            </CardTitle>
            <CardDescription>
              Fast-scanning list of the latest public coverage for this theatre.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {liveNews.length > 0
              ? liveNews.map((item) => (
                  <a
                    key={item.id}
                    href={item.url}
                    target="_blank"
                    rel="noreferrer"
                    className="block rounded-[1.5rem] border border-white/10 bg-white/4 p-4 transition-colors hover:bg-white/8"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <Badge variant="watch">{item.source}</Badge>
                      <span className="text-xs uppercase tracking-[0.2em] text-muted">
                        {item.timestamp}
                      </span>
                    </div>
                    <p className="mt-3 text-sm font-semibold leading-6 text-white">
                      {item.title}
                    </p>
                    <p className="mt-2 text-sm leading-6 text-slate-300">
                      {item.summary}
                    </p>
                  </a>
                ))
              : mapEvents.map((event) => (
                  <div
                    key={event.id}
                    className="rounded-[1.5rem] border border-white/10 bg-white/4 p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <Badge variant="critical">{event.country}</Badge>
                      <span className="text-xs uppercase tracking-[0.2em] text-muted">
                        {event.timestamp}
                      </span>
                    </div>
                    <p className="mt-3 text-sm font-semibold leading-6 text-white">
                      {event.title}
                    </p>
                    <p className="mt-2 text-sm leading-6 text-slate-300">
                      {event.summary}
                    </p>
                  </div>
                ))}
          </CardContent>
        </Card>
      </section>

      <footer className="glass-panel rounded-[1.8rem] border border-white/10 px-5 py-5">
        <div className="flex flex-col gap-3 text-sm text-slate-300 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1">
            <p className="font-semibold text-white">SentinelOSINT v1.1.0</p>
            <p>
              A product of{' '}
              <a
                href="https://bhavkushwaha.com"
                target="_blank"
                rel="noreferrer"
                className="text-accent-strong hover:text-white"
              >
                bhavkushwaha.com
              </a>
            </p>
          </div>
          <div className="space-y-1 text-left md:text-right">
            <p>Live headlines via GDELT</p>
            <p>Interactive map via OpenStreetMap and Leaflet</p>
          </div>
        </div>
      </footer>
    </main>
  );
}
