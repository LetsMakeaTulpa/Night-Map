# Night Map — release execution plan

## Current baseline
- React 18 + TypeScript + Vite + MapLibre; IndexedDB local state; PWA shell.
- Central-SF resource, transit and civic datasets; building dossiers.
- No multi-user backend or public deployment configured.

## Current branch
`release/ship-readiness-2026-12-18` (PR #5, draft).

## Phase 1 — restore and expand CI
- [x] Remove package manifest/lockfile mismatch.
- [x] Remove unused Vite plugin import and invocation.
- [x] Standardize workflows on Node 22.
- [x] Run push validation on all branches.
- [x] Add Playwright browser install and E2E suite to CI.
- [x] Add GitHub reporter so E2E failures appear as check annotations.
- [x] Pass current branch Actions run (`8a24521`: push and pull_request runs both green).

## Phase 2 — universal location dossiers
- [x] Reuse photo card in every public place dossier.
- [x] Add external street/address result dossier (not a verified resource).
- [x] Add route and private-note actions to external location dossier.
- [x] Recenter map on external lookup selection.
- [x] Add E2E coverage for external street lookup.
- [x] Add second licensed image source (Wikimedia Commons) and unify both sources.
- [x] Distinguish "geotag at this point (≤25 m)" from "nearby"; never claim exact.
- [x] Measure real coverage across all 181 installed places and publish the audit.
- [ ] Manual image-source correction/removal workflow.
- [ ] Audit building dossiers (`--buildings`) and report separately.

## Phase 3 — ship-quality visual/navigation pass
- [x] Move UI accent and map palette to near-black/forest green.
- [x] Add photo source filter chips and attribution metadata to the dossier card.
- [x] Import the panel stylesheet and style the route planner, including alternatives and saved routes.
- [x] Wire route alternative selection, saved-route reopen and saved-place origin picker.
- [x] Fix mobile search dossier opening and external-result map recentering.
- [x] Fix private-note edit from a dossier and remove dead private-dossier actions.
- [ ] Complete first-person image-to-image navigation and labelled 3D fallback.
- [ ] Verify desktop/mobile layout, accessibility, reduced motion, keyboard.

## Phase 4 — data quality and reliability
- [ ] Add automated dataset quality report and feed freshness thresholds.
- [ ] Exercise offline transitions, permission denial, stale GPS, network failure.
- [ ] Validate all displayed service facts and coverage disclaimers.

## Phase 5 — hosted features
- [ ] Choose and document managed backend architecture.
- [ ] Implement authentication, private message delivery, moderation, uploads.

## Phase 6 — onboard assistant and deployment
- [ ] Integrate XORTRON RICO 4 behind a server-side provider adapter.
- [ ] Configure Cloudflare Pages, preview deployment, smoke tests and rollback.
- [ ] Complete release checklist and publish only after all blocking checks pass.
