# Progress — 2026-12-20

## Increment: dossiers and multi-source photography on `release/ship-readiness-2026-12-18`

- Fixed KartaView photo URLs (public CDN) and capture-date parsing.
- Added Wikimedia Commons geotagged photos (`src/services/commons.ts`) and a merged, ranked photo list (`src/services/place-photos.ts`) with close/nearby match level; `BuildingPhoto` now shows creator, licence link, capture date, distance, match note and the per-source check line.
- Added nearby Night Map records to the external address dossier and related nearby places to the place dossier (`src/domain/nearby.ts`).
- 3D buildings: removed the three-tile cap, held loaded tiles across camera moves (`src/map/buildings.ts`, `src/map/MapView.tsx`).
- Search: styled the results dropdown and added keyboard navigation.
- Added `scripts/audit-photo-coverage.mjs` (`npm run data:audit-photos`) and reports `docs/PHOTO_COVERAGE.md` / `docs/photo-coverage.json`.
- Added docs/ARCHITECTURE.md, DATA_SOURCES.md, PRIVACY.md, SECURITY.md, DEPLOYMENT.md, TESTING.md and refreshed README, ROADMAP, findings, task plan and release plan.
- Verified locally: typecheck 0, unit tests 192/192 in 29 files, production build 0, civic validation pass. E2E could not run here (no Chromium shared libraries); CI run after pushing is the check.
- Not done: backend/multi-user features, XORTRON RICO 4, deployment, first-person image-to-image navigation, Mapillary verification.

# Progress — 2026-12-18

## Release branch
`release/ship-readiness-2026-12-18` — based on the current `main` head, not the stale base used by PR #4.

## Changes made
- Removed the unused Vite component-tagger dependency that was missing from `package-lock.json`, and removed the stale Vite import/invocation.
- Standardized CI, nightly data refresh and civic snapshot refresh on Node 22.
- Expanded CI to run on pushes to every branch, added Playwright Chromium installation, and added the full desktop/mobile E2E suite plus diagnostic artifacts.
- Shifted the application accent and MapLibre basemap from amber/blue to forest green/near-black, retaining amber for warnings and official evidence states.
- Added nearby KartaView photo cards to public place dossiers with explicit nearby-image caveats and an E2E assertion.
- Added a general external-location dossier for street/address search results, including nearby imagery, coordinate display, private note composition, OpenStreetMap link and a route action.
- Updated map focus behavior so an external search result recenters the map.
- Added `docs/RELEASE_PLAN.md` and refreshed README/roadmap/findings.

## Verification status
- Repository changes are committed to the release branch.
- GitHub Actions run for the latest branch commit is pending/queued. Do not claim build or E2E success until it completes.
- No local build runner was available in this connector-only pass.
- Cloudflare deployment remains unconfigured.
- No backend was added. Multi-user messages, sync, public uploads and XORTRON RICO 4 are still not shipped.

## Next
1. Resolve any TypeScript, unit, build or Playwright failures from the branch run.
2. Inspect the PR diff and open a release PR against current `main`.
3. Merge only after checks pass.
4. Configure a preview deployment and perform real desktop/mobile smoke tests.
5. Decide the managed backend architecture and implement authenticated community features.
6. Integrate XORTRON RICO 4 through a server-side provider adapter.
