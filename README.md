# Notre Côte d'Azur: a French Riviera trip planner

A map-first trip planner for a six-day anniversary trip to Nice and the French Riviera in May 2026. It holds 153 hand-picked places (towns, beaches, museums, restaurants, bakeries, viewpoints) and an itinerary you can reorder by dragging. It also shows live drive times and nearby parking, all from free public services that need no API keys. It is a personal side project, built for one couple's trip and used on a phone during it.

Live: https://nice-anni-boo.vercel.app

## Features
- **Interactive map** of 153 places with category filters and marker clustering.
- **Detail panel** for each place:
  - a credited Wikimedia Commons photo, or a plain placeholder when there is none;
  - one-tap directions in Google Maps, Apple Maps or Waze;
  - drive time from your current location (OSRM);
  - nearby parking within 600 m (a live OpenStreetMap Overpass query, plotted on the map);
  - booking links for restaurants, and an Instagram reel embed where there is one.
- **Itinerary builder.** Drag stops to reorder them, see the total drive time for several stops, and open the whole route in Google Maps.
- **Six-day plan** with drive times for each leg, editable stops and a one-tap route for each day.
- **Favourites** saved in `localStorage`, plus a ⌘K / Ctrl+K command palette (places, days, actions).
- Responsive, with a bottom-sheet layout on mobile.

## Stack
Vite, React 18, TypeScript, Tailwind CSS, Leaflet with leaflet.markercluster, @dnd-kit/sortable and lucide-react. Gilda Display and Nunito Sans are self-hosted through Fontsource. There is no backend.

## Run it
```bash
npm install
npm run dev       # http://127.0.0.1:5173 (loopback only; add `-- --host` to test on a phone on your LAN)
npm run build     # static bundle in dist/
npm run preview
```

## How it works
- **Static data, live lookups.** Places and trips are static JSON (`src/data/pois.json`, `src/data/trips.json`). Routing (the OSRM public demo server) and parking (the Overpass API) are fetched in the browser only when you ask, so the site runs on any static host.
- **Photos are licensed, not hotlinked.** `scripts/photos.mjs` searches Wikimedia Commons by name and by coordinates. The pick for each place was checked by hand and recorded in `scripts/photo-overrides.json`. The script then downloads and resizes the photo (960 px plus a 240 px thumbnail) and writes the author and licence into `pois.json`, where the app shows them. Places without a good free photo get a placeholder.
- **Private details stay out.** The two rented flats are shown only at town level: coordinates are rounded to two decimal places, and the street addresses and host or listing names are left out.

To redo the photo search: `node scripts/photos.mjs find` writes `scripts/photo-candidates.json` (not committed, as it is regenerated). `python3 scripts/contact-sheet.py candidates <outdir>` renders contact sheets to review. `node scripts/photos.mjs apply` downloads the checked picks.

## How it was built
Built with AI coding agents working from a written brief and the design spec in `DESIGN.md` ("Carte Postale"). I reviewed the places, photos and routes by hand.

## Known limits
- Favourites and itinerary edits are kept per device, in `localStorage`. Nothing syncs.
- OSRM and Overpass are free public servers with rate limits. A heavier-use version would need its own routing endpoint.
- "Drive from your location" needs geolocation permission.
- The JavaScript bundle is about 530 kB minified (Vite warns about this) because the code is not split into chunks.

## Credits and licence
Code: MIT (see `LICENSE`). Photos: Wikimedia Commons, with authors and licences listed in `CREDITS.md`. Map data © OpenStreetMap contributors.
