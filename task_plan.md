# Night Map — release execution plan

## Current baseline
- React 18 + TypeScript + Vite + MapLibre.
- IndexedDB local state and PWA/offline shell.
- Central-SF resource, transit and civic datasets; building dossiers.
- Existing map, route, street imagery, fieldnotes, reports and saved library.
- No multi-user backend or public deployment configured.

## Current branch
`release/ship-readiness-2026-12-18`, created from current `main`.

## Phase 1 — restore and expand CI
- [x] Remove package manifest/lockfile mismatch.
- [x] Remove unused Vite plugin import and invocation.
- [x] Standardize workflows on Node 22.
- [x] Run push validation on all branches.
- [x] Add Playwright browser install and E2E suite to CI.
- [ ] Pass current branch Actions run.

## Phase 2 — universal location dossiers
- [x] Reuse KartaView nearby-photo card in every public place dossier.
- [x] Add external street/address result dossier.
- [x] Add route and private-note actions to external location dossier.
- [x] Recenter map on external lookup selection.
- [x] Add E2E coverage for external street lookup.
- [x] Expand image sources and measure real coverage; never claim exact photo coverage where none exists. (KartaView + Wikimedia Commons merged; `npm run data:audit-photos` → `docs/PHOTO_COVERAGE.md`.)

## Phase 3 — ship-quality visual/navigation pass
- [x] Move UI accent and map palette to near-black/forest green.
- [ ] Verify desktop/mobile layout and map legibility at night.
- [ ] Complete first-person image-to-image navigation and clearly labelled 3D fallback.
- [ ] Verify accessibility, reduced motion, keyboard and screen reader paths.

## Phase 4 — data quality and reliability
- [x] Add automated photo coverage report (`docs/PHOTO_COVERAGE.md`).
- [ ] Add automated dataset quality report and feed freshness thresholds.
- [ ] Test offline transitions, location permission denial, stale GPS and network failure.
- [ ] Validate all displayed service facts and coverage disclaimers.

## Phase 5 — hosted features
- [ ] Choose and document managed backend architecture.
- [ ] Implement authentication, private message delivery, moderation, blocks/reports and safe file uploads.
- [ ] Add privacy and abuse-case tests before public launch.

## Phase 6 — onboard assistant and deployment
- [ ] Integrate XORTRON RICO 4 with grounded retrieval and a secure server-side provider adapter.
- [ ] Configure Cloudflare Pages, preview deployment, smoke tests and rollback.
- [ ] Complete release checklist and publish only after all blocking checks pass.
