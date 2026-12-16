# Sentinel OSINT

A single-screen open-source intelligence command center. Newswires, social
posts, military air traffic, earthquakes, natural hazards, internet outages,
exploited vulnerabilities, travel advisories and markets are pulled live from
public sources, geolocated, scored for severity and laid out around a 3D globe.

## Run it

```bash
npm install
cp .env.example .env.local   # optional, every key is optional
npm run dev
```

Open http://localhost:3000. The first sweep takes a few seconds while the server
reads every source; after that each panel refreshes on its own timer.

## What's on screen

| Area | What it shows | Refresh |
| --- | --- | --- |
| Theater tabs | Global, Europe & Russia, Middle East, Indo-Pacific, South & Central Asia, Africa, Americas. The dot shows 6-hour heat. Keys `1` to `7`. | live |
| Intel feed | Wire and social items for the theater, filterable by severity, theme, place and keyword | 90 s / 2 min |
| Globe | Reported-event hotspots (stories pinned by place), military aircraft with heading, quakes, fires and storms, internet outages, do-not-travel countries | per layer |
| Activity strip | 6-hour activity index against the 24-hour pace, hourly volume by severity, top themes | 1 min |
| Right rail | Claude situation brief, military air by role, hazards and outages, CISA exploited CVEs, US travel advisories, markets | per panel |
| Ticker | High and critical headlines from the last 12 hours | 1 min |
| Command palette | `Ctrl K` or `/`: search everything, jump theaters, toggle layers | |

Click a hotspot to filter the feed to that place. Click any row, aircraft or
hazard for the detail drawer and links back to the source. `Esc` closes it. The
"sources live" button shows the health of every upstream.

## Screen sizes

- **Desktop (1280px and up):** feed, globe and panels side by side.
- **Small laptops and landscape tablets (900 to 1279px):** feed and globe; the
  panels slide in from the right with the Panels button, and details open as an
  overlay with a Show on map button.
- **Phones and portrait tablets (under 900px):** one screen at a time with a
  bottom tab bar (Map, Feed, Monitor, Search). Tapping a hotspot opens its
  reports in the feed; details open full screen.

## Sources

All free and public. Nothing is scraped from behind a login.

- **Newswires (RSS):** BBC World, Al Jazeera, The Guardian, NPR, DW, France 24,
  CNA, UN News, Defense News, Breaking Defense, The War Zone, Long War Journal,
  Kyiv Independent, Meduza, Times of Israel, The Diplomat, AllAfrica,
  Bellingcat, War on the Rocks, ReliefWeb. Edit `src/lib/sources.ts`.
- **GDELT DOC 2.0:** one query per theater. GDELT allows one request every five
  seconds per IP, so these are queued and join the feed over the first minute.
- **Bluesky:** public author feeds through `public.api.bsky.app` (no login).
- **Reddit:** public JSON listings for r/worldnews, r/CredibleDefense,
  r/geopolitics.
- **X:** official API v2 recent search, only if you set `X_BEARER_TOKEN`.
- **Telegram:** public channel web previews, only for channels you list in
  `TELEGRAM_CHANNELS`.
- **Military aircraft:** adsb.lol `/v2/mil`, plus squawk 7500/7600/7700.
- **Earthquakes:** USGS M4.5+ for the past week.
- **Natural events:** NASA EONET open events.
- **Internet outages:** IODA (Georgia Tech) 24-hour country summary.
- **Cyber:** CISA Known Exploited Vulnerabilities catalog.
- **Travel advisories:** US State Department RSS.
- **Markets:** Yahoo Finance chart endpoint, delayed quotes.
- **Basemap:** OpenFreeMap vector tiles (OpenStreetMap data).

## How items are scored and placed

- `src/lib/classify.ts` tags each item with themes (kinetic, air, missile,
  naval, nuclear, cyber, diplomatic and so on) and a 0 to 100 severity score
  from keyword rules.
- `src/lib/gazetteer.ts` pins items to the most specific place named in the
  headline from a built-in list of about 160 conflict-relevant cities, regions
  and countries. Add places there.
- Both are heuristics. Treat severity as a sorting aid, not an assessment, and
  open the source before relying on anything.

## Project layout

```
src/
  app/api/*/route.ts      one route per feed, all server-side and cached
  lib/server/*.ts         fetchers: wire, social, air, hazards, cyber, advisories, markets, brief
  lib/classify.ts         themes and severity
  lib/gazetteer.ts        place names to coordinates
  lib/theaters.ts         theater boxes, camera and GDELT queries
  components/             command center UI (globe, feed, rail, drawer, palette, ticker)
```

## Notes

- Upstreams fail sometimes. Each one is isolated: a failing source shows in the
  health popover and the rest keep working. Responses are cached in memory and
  the last good copy is served when a refresh fails.
- The AI brief only sends headlines already on the page to Claude, and is
  generated when you press the button, not on a timer.
