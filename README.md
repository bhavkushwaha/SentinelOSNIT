# SentinelOSINT

SentinelOSINT is a one-day MVP for a portfolio-ready OSINT dashboard built with Next.js and a `shadcn/ui`-style component foundation.

## MVP features

1. Strategic theatre map with geolocated conflict markers.
2. Image-rich latest news section powered by a free live feed.
3. Fast conflict and political stream for scanning.
4. Official voices watchlist for leaders, ministries, and newswires.
5. Responsive dark-mode portfolio presentation.

## Stack

- Next.js App Router
- Tailwind CSS 4
- `shadcn/ui`-ready component structure in `src/components/ui`
- Leaflet with OpenStreetMap tiles for the live map

## Local setup

1. Copy `.env.example` to `.env.local`.
2. Run `npm install`.
3. Run `npm run dev`.

## Launch architecture

- Portfolio layout: map in the center, news below, official-source cards on the sides.
- Stability strategy: free live feeds first, seeded geographic events as the map layer.

## Recommended live data adapters for v1.1

- GDELT for conflict and political signal ingestion.
- Curated RSS and official government or military feeds for statements.
- Optional X adapter only after pricing and policy fit are acceptable.
