# Architecture

## Current shape

Night Map is a client-side React 18 + TypeScript application built with Vite and
served as a PWA. It has no application server, no accounts and no network writes.

```
src/
  domain/     pure rules and types: hours, status, verification, geo, building
              classifications, messages, schemas, privacy filters
  data/       validated bundled dataset, source registry, basemap geometry
  map/        MapLibre style and component, 3D buildings, street viewer, layer defs
  services/   geocoding, routing, search, IndexedDB storage, photo services
  state/      React store, selectors and derived place views
  features/   shell, discovery, place/external dossiers, buildings, routes,
              messages, fieldnotes, library, review, feeds, settings
scripts/      data ingestion/build/validation, service worker, photo coverage audit
public/       fonts, terrain tiles, building tiles, incident snapshots, registry
tests/e2e/    Playwright desktop and mobile acceptance specs
```

## Data flow

1. Bundled JSON in `src/data` is validated at load with zod (`src/data/index.ts`).
2. `src/state/store.tsx` holds session state and persists user records to IndexedDB
   through `src/services/storage.ts` (memory fallback if IndexedDB is unavailable).
3. Map features are derived from the dataset and local records; the building
   registry (`public/buildings/registry.json`) and incident snapshots are fetched
   on demand and cached by the service worker.
4. Network services are adapters behind interfaces: routing (`services/routing.ts`),
   geocoding (`services/geocoding.ts`), Mapillary (`services/mapillary.ts`),
   KartaView (`services/kartaview.ts`), Wikimedia Commons (`services/wikimedia.ts`).

## Universal location dossier

- Bundled place: `features/place/PlaceInspector.tsx`.
- Street or geocoder result outside the bundled index: `features/place/ExternalPlaceInspector.tsx`.
  It states "Not a verified resource record" and carries no service facts.
- Building parcel: `features/buildings/BuildingDossier.tsx`.
- All three render `features/buildings/BuildingPhoto.tsx`, which calls
  `services/location-photos.ts` and merges KartaView and Wikimedia Commons photos.

## Photography

`fetchLocationPhotos(center)` fetches both sources in parallel and keeps each
source's status. A failed source never hides the other; the card says which source
could not be checked. Every `LocationPhoto` keeps source, author, licence, capture
date, coordinates, distance and a match label:

- `at_coordinates`: geotag within 25 m. A location match, not proof the image shows
  the exact place.
- `nearby`: geotag farther away; may show a neighbouring frontage.

Commons files without a stated licence are counted by the audit and not displayed.

## Local-first boundary

Fieldnotes, messages, reports, review decisions, overrides and saved items stay in
this browser. Nothing here is delivered to another person. Shared community
features, accounts, moderation and safe uploads require a hosted backend that has
not been selected or built.

## Runtime dependencies

| Dependency | Use | Key |
| --- | --- | --- |
| OpenStreetMap / bundled basemap | Map geometry | none |
| FOSSGIS OSRM demo | Walking routes | none, no SLA |
| Photon | Address lookup on explicit request | none |
| KartaView 1.0 API + CDN | Nearby street-level photos | none |
| Wikimedia Commons API | Geotagged photos | none |
| Mapillary Graph API | Street viewer panel | user-supplied client token |
| Esri World Imagery | Optional satellite layer | none |

No API keys are committed. `VITE_MAPILLARY_TOKEN` or a browser-saved token is
optional. External demo services can be slow, rate-limited or offline; the UI must
show the honest failure or empty state.
