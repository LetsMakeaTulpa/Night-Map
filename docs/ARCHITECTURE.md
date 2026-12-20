# Night Map — architecture

**Status date:** 2026-12-18
**Scope:** the application as implemented on `release/ship-readiness-2026-12-18`. This document describes what exists; it does not describe a backend that has not been built.

## Shape of the system

```
Browser (React 18 + Vite + TypeScript)
  ├─ features/       map shell, discovery, dossiers, buildings, notes, messages, review, library
  ├─ state/          single React context store (src/state/store.tsx) + pure selectors
  ├─ domain/         pure rules: hours, status/evidence, verification, nearby, messages, tiles
  ├─ services/       network clients: search, geocoding, routing, KartaView, Wikimedia Commons,
  │                  Mapillary, place-photo merge, field photo re-encode, OSRM, presence
  ├─ map/            MapLibre GL map, style, layers, 3D building tiles, incidents, street viewer
  ├─ data/           bundled JSON datasets validated with zod at load (src/data/index.ts)
  └─ styles/         dark "night" theme (near-black, forest green, amber warnings, red critical)

Static assets served from public/
  ├─ basemap/        street, road, water, park, rail, landmark geometry (GeoJSON)
  ├─ buildings/      14/… building tile JSON (6 tiles, loaded only at street zoom)
  ├─ terrain/        elevation tiles (35)
  ├─ incidents/      City call and 311 snapshots
  └─ fonts/          self-hosted IBM Plex Sans and Newsreader

Service worker (scripts/build-sw.mjs → dist/sw.js): precached app shell, network-first
incident snapshots, stale-while-revalidate registry, cache-first tiles once fetched.
```

There is **no server component**. Every dynamic feature either reads a bundled snapshot or calls a third-party public API directly from the browser. What that means for each feature is listed below.

## Data flow

1. **Boot.** `src/data/index.ts` loads and validates the bundled datasets (`places.json`, `resources.json`, `sources.json`, `transit.json`, `access.json`, `disclosures.json`, `neighbourhoods.json`, `meta.json`) and builds lookup maps. Validation failure throws, so a malformed dataset fails loudly.
2. **State.** `AppProvider` hydrates from IndexedDB (`src/services/storage.ts`; in-memory fallback if IndexedDB is unavailable): saved places, private observations, collections, reports, local overrides, change log, routes, layer views, settings.
3. **Dossiers.** A place opens `PlaceInspector`; a street/address or geocoder hit opens `ExternalPlaceInspector`; a building-registry parcel opens `BuildingDossier`. Both place-bearing dossiers render `BuildingPhoto`, which queries the photo sources for the coordinates.
4. **Search.** `searchLocal` ranks the bundled index (places, Muni stops, neighbourhoods, streets). Wider lookup is opt-in and calls Photon (OpenStreetMap) only when the user presses "Search the wider city".
5. **Routing.** `fetchWalkingRoute` calls the public FOSSGIS OSRM foot profile. On failure the UI shows straight-line distance and says it does not follow streets; it never fabricates a path or a "safe" score.
6. **Buildings.** 3D footprints load as tiles on demand at street zoom (≥ 14.6). Loaded tiles are held for the session, so a camera move never unloads a chunk. The parcel registry (`public/buildings/registry.json`) is fetched on demand.

## Dossier layers

| Layer | Source of truth | Shown as |
| --- | --- | --- |
| Official record | Bundled dataset row + source registry | "Officially published" evidence pill, source tab |
| Local correction override | IndexedDB (`placeOverrides`) applied at review time | "Local correction on this device" panel; source values stay visible |
| Private observation / field note | IndexedDB (`observations`), never uploaded | "Private" tag, Observations tab |
| Correction report | IndexedDB (`reports`), local review queue | Report receipt, review workspace |
| Photograph | KartaView and Wikimedia Commons, live per dossier | `BuildingPhoto` with creator, licence, capture date, distance, close/nearby match |
| Nearby Night Map records | Bundled dataset, computed at open time | "Night Map records near here" / "Related nearby places" lists |

## Photo pipeline

- `src/services/kartaview.ts`: public nearby-photos endpoint (no key), images served through `https://cdn.kartaview.org/pr:sharp/<base64 of stored URL>`. The legacy `storageN.openstreetcam.org` hosts no longer answer and are not used.
- `src/services/commons.ts`: public MediaWiki API (`generator=geosearch`, namespace 6, raster images only), returning creator, licence, capture date and coordinates from file metadata.
- `src/services/place-photos.ts`: queries both providers concurrently, keeps one provider's results when the other fails, ranks close matches (≤ 30 m) first, then nearest, and labels each photo `close` or `nearby`. Neither label means "this photo shows the exact building".
- `scripts/audit-photo-coverage.mjs` measures real coverage and writes `docs/PHOTO_COVERAGE.md` and `docs/photo-coverage.json`.

## Offline behaviour

- Precached: app shell, fonts, icons, bundled datasets, basemap vector geometry.
- Cached after first fetch: building tiles, terrain tiles, building registry.
- Requires network: photo lookups, wider geocoding, walking routes, Mapillary street imagery, dispatched calls layer, night-lighting/ambient layers if enabled.
- Offline the UI marks online-only actions unavailable rather than silently failing.

## What does not exist yet

- No authentication, accounts, multi-user sync, server-side message delivery, moderation service, or public uploads.
- No XORTRON RICO 4 assistant integration.
- No Cloudflare Pages project connected, so no public deployment.
- No Postgres/PostGIS backend. Any multi-user feature needs that decision first (see `docs/RELEASE_PLAN.md`, Track F).

## Key files

| Concern | File |
| --- | --- |
| Store and actions | `src/state/store.tsx` |
| Selectors, distances, evidence views | `src/state/selectors.ts`, `src/domain/status.ts` |
| Public place dossier | `src/features/place/PlaceInspector.tsx` |
| External address dossier | `src/features/place/ExternalPlaceInspector.tsx` |
| Photo card | `src/features/buildings/BuildingPhoto.tsx` |
| Photo sources and merge | `src/services/kartaview.ts`, `src/services/commons.ts`, `src/services/place-photos.ts` |
| Nearby helper | `src/domain/nearby.ts` |
| Map and layers | `src/map/MapView.tsx`, `src/map/style.ts`, `src/map/layers.ts` |
| 3D building tiles | `src/map/buildings.ts` |
| Search | `src/services/search.ts`, `src/features/discovery/Discovery.tsx` |
| Local persistence | `src/services/storage.ts` |
| Service worker build | `scripts/build-sw.mjs`, `scripts/sw-template.js` |
