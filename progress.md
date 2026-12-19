# Progress — 2026-12-19

## Release branch
`release/ship-readiness-2026-12-18` (PR #5, draft, base `main`). Merged current
`origin/main` data snapshot commit into the branch locally.

## Completed this pass
- Verified repository, branch, PR #5 state (open, draft, mergeable) and CI result:
  the latest run on `e8d9498` failed in the E2E step after typecheck, unit tests and
  production build passed.
- Fixed KartaView image URLs: the code still emitted dead
  `storageN.openstreetcam.org` links; it now emits the public
  `cdn.kartaview.org/pr:sharp/<base64>` proxy URL (verified HTTP 200 image in a
  browser) and reads contributor + `shot_date`.
- Added Wikimedia Commons as a second licensed photo source
  (`src/services/wikimedia.ts`): geosearch within 120 m, raster-only, licence
  required, HTML-cleaned author/licence/date, exact file page.
- Added unified multi-source photo service (`src/services/location-photos.ts`) with
  source statuses, partial-failure handling, 25 m "geotag at this point" vs
  "nearby" labels, and attribution strings that never invent an author or licence.
- Rewrote `BuildingPhoto.tsx` for every dossier (places, external address/street,
  buildings): source filter chips, per-image source/author/licence/capture
  date/distance, honest match caveat, source failure note, empty state links.
- Added `scripts/audit-photo-coverage.mjs` and `npm run data:photo-coverage`.
  Ran it over all 181 installed locations: 100% had imagery within radius, 68.5%
  had a geotag within 25 m (location match only), 0 without imagery, 3,657 images
  (KartaView 2,126; Commons 1,531), 0 failed requests. Outputs in
  `docs/photo-coverage.json` and `docs/PHOTO_COVERAGE.md`.
- Added docs: `ARCHITECTURE.md`, `DATA_SOURCES.md`, `SECURITY.md`, `PRIVACY.md`,
  `DEPLOYMENT.md`, `TESTING.md`.
- Enabled Playwright's `github` reporter in CI so future E2E failures are visible
  as public check annotations. It showed the two Scenario E failures on `54826ae`:
  the no-POST assertion counted KartaView's read-only nearby-photos POST, and the
  mobile edit check could reload before the IndexedDB write finished. Fixed both in
  `tests/e2e/acceptance.spec.ts` (commit `8a24521`).

## Verification actually observed (2026-12-19)
- `npm run data:validate:incidents` exit 0 (512 calls, 2,785 311 cases validated).
- `npm run typecheck` exit 0.
- `npm test` exit 0 — 27 files, 176/176 tests (including 11 new photo tests).
- `npm run build` exit 0 — bundle built, `dist/sw.js` wrote 117 precached entries.
- Real browser (dev server preview): GLIDE dossier showed "All 22 / KartaView 12 /
  Wikimedia Commons 10", Wikimedia image loaded (960 px) with author
  "Gianluca Cogoli · CC BY 3.0"; KartaView image loaded (1280 px) with
  "© skobbler · CC BY-SA"; Geary Street external dossier showed "Not a verified
  resource record", Commons image, capture date, 10 m distance and "geotag at this
  point — not proof the photo shows this exact place".
- Local Playwright binary cannot launch (missing system libs, no sudo).
- CI on `8a24521`: both push and pull_request runs completed **success** — clean
  install, civic validation, typecheck, 176 unit tests, production build and
  Playwright (44 passed, 4 skipped, 0 failed).

## Still open
- First-person image-to-image navigation.
- Data-quality report script and feed freshness thresholds.
- Backend selection and authenticated community features, safe uploads, moderation.
- XORTRON RICO 4 integration.
- Cloudflare Pages configuration and deployed smoke test.
