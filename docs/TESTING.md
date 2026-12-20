# Night Map — testing

**Status date:** 2026-12-18

## What runs automatically

| Check | Command | Current result on this branch |
| --- | --- | --- |
| Civic snapshot validation | `npm run data:validate:incidents` | pass |
| Typecheck | `npm run typecheck` | pass (0 errors) |
| Unit tests (Vitest) | `npm test` | 192 tests in 29 files, pass |
| Production build + service worker | `npm run build` | pass |
| Photo coverage audit | `npm run data:audit-photos` | see `docs/PHOTO_COVERAGE.md` |
| End-to-end (Playwright) | `npm run test:e2e` | runs in CI on ubuntu-latest; **could not run in the authoring sandbox** (Chromium needs `libglib-2.0.so.0`, which is missing there) |

CI (`.github/workflows/ci.yml`) runs all of the above except the photo audit on every push and pull request.

## Unit test areas

- Data integrity and schema (`src/data/*.test.ts`): dataset references, building geometry and registry, incident snapshots.
- Domain rules: hours, status/evidence, verification workflow, messages/presence, survey freshness, zones, discovery presets, tiles, nearby places.
- Services: search, routing, Mapillary, KartaView URL and capture date, Wikimedia Commons parsing, merged photo ranking and failure handling.
- Map: building tile selection, held tiles, caching, failure memory.

## Playwright scenarios (`tests/e2e/`)

Run against the production build served by `npm run preview -- --port 4173` (configured as the Playwright `webServer`), in a desktop project (1440×900) and a mobile project (Pixel 7), with a fixed geolocation (37.7845, -122.4115).

| File | Covers |
| --- | --- |
| `acceptance.spec.ts` | A search/filter/select/inspect a real resource and photo card; A2 street lookup opens external dossier with photo; B uncertainty never claims open now; C route plan, provider failure fallback and retry; D save survives reload; E private fieldnote create/edit/reload with no POST request; G desktop workspace selection survives; H private observation stays off public layers |
| `camera3d.spec.ts` | 3D camera tilt/return, terrain and building tile requests, 3D drawer copy, satellite toggle, Mapillary token prompt, map controls and overview map |
| `coverage.spec.ts` | Coverage boundary, outside notice, edge chip, basemap failure and retry |
| `incidents.spec.ts` | Calls/311 load on request, limits copy |
| `mobile.spec.ts` | Map-first mobile layout and sheet |
| `offline.spec.ts` | Cached shell, saved records and notes survive offline |
| `verification.spec.ts` | Report validation, duplicate flag, review resolution and local override |

## Manual checks still required before a public release

The following are acceptance scenarios from the product directive that are **not** fully covered by automated tests and need a real browser and device:

- A, O: layout and legibility at 390 px and 768 px, touch targets, draggable sheet states.
- E: photo cards show the intended image with creator, licence, capture date and distance (network-dependent; CI cannot rely on third-party availability).
- G: toggle layers and 3D buildings and confirm no building chunk vanishes while panning or tilting near the camera.
- H: geolocation permission denial and acceptance on a real device.
- I: create and save a private fieldnote (covered on desktop/mobile via Playwright fixture; re-check on device).
- J: offline behaviour across loss of signal and reconnection.
- K: user upload validation — **not implemented**, nothing to test yet.
- L, M: account privacy, messaging, reporting — **not implemented**.
- N: AI responses against known and conflicting records — **not implemented** (XORTRON RICO 4).
- P, Q: keyboard navigation (search list now supports arrow keys, Home/End, Enter, Escape) and error/empty states.

## Notes

- The authoring sandbox lacks Chromium shared libraries; E2E must be verified in GitHub Actions or on a workstation with `npx playwright install --with-deps chromium`.
- Before this branch, the latest CI run on `e8d9498` failed in the browser test step; the failure log was not retrievable here, so the cause is still open and must be checked on the next run.
