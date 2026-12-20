# Testing

## Automated checks

```bash
npm ci
npm run data:validate:incidents   # civic snapshot privacy/geometry boundary
npm run typecheck                 # tsc --noEmit
npm test                          # Vitest unit tests
npm run build                     # typecheck + Vite bundle + service worker
npx playwright install chromium
npm run test:e2e                  # Playwright desktop + mobile (builds and previews dist)
```

The offline E2E spec requires a built preview (`npm run build`, then
`npm run preview -- --port 4173`, then
`BASE_URL=http://127.0.0.1:4173 npx playwright test tests/e2e/offline.spec.ts`).

## Photo coverage audit

```bash
npm run data:photo-coverage                 # all installed places (181)
node scripts/audit-photo-coverage.mjs --buildings   # also located building dossiers
```

Writes `docs/photo-coverage.json` and `docs/PHOTO_COVERAGE.md`. Requires outbound
network to KartaView and Wikimedia Commons. It measures image existence and
metadata, not whether a photo is current or shows the exact place.

## Unit coverage added for photography

- `src/services/kartaview.test.ts`: KartaView CDN URL encoding and invalid paths.
- `src/services/location-photos.test.ts`: match labels (never "exact"), attribution
  fallbacks, Commons parsing (licence filter, HTML cleanup, dates, SVG exclusion),
  source merging and partial failure handling.

## Manual acceptance scenarios

These remain the release acceptance list. Automated specs cover parts of them;
unverified items must not be reported as passed.

- A. Open the app on desktop and mobile.
- B. Search a known San Francisco street.
- C. Open an external address/street dossier; confirm it is marked not a verified
  resource.
- D. Confirm the dossier separates official records from unverified/community info.
- E. Confirm photos show attribution, capture date and geographic context.
- F. Search a resource and inspect its details.
- G. Toggle map layers and 3D buildings.
- H. Test geolocation denial and acceptance.
- I. Save a private fieldnote.
- J. Test offline behavior.
- K. Validate uploads (not built yet: no shared upload path).
- L–M. Account privacy, messaging and reporting across users (not built yet:
  local only).
- N. Test assistant answers (XORTRON RICO 4 not integrated yet).
- O. Small mobile screens.
- P. Keyboard navigation.
- Q. Error and empty states.

## Current verification status (2026-12-19)

- `npm run data:validate:incidents` (exit 0), `npm run typecheck` (exit 0),
  `npm test` (27 files, 176/176 tests, exit 0) and `npm run build` (exit 0) were
  run locally on this branch after the photography changes.
- After the core-location and route fixes (2026-12-19), `npm run typecheck`,
  `npm test` (27 files, 179/179 tests) and `npm run build` (2,034.68 kB JS,
  473.49 kB gzip) passed locally.
- Local Playwright execution is blocked in this workspace because the Chromium
  binary's system libraries (for example `libglib-2.0.so.0`) are absent and `sudo`
  is disabled. CI installs them with `--with-deps`.
- CI passed on `d0cbe59` in both push and pull_request runs: clean install, civic
  validation, typecheck, 176 unit tests, production build and Playwright desktop +
  mobile suite (46 passed, 4 skipped, 0 failed). The earlier `8a24521` runs passed
  with 44 passed and 4 skipped. The GitHub reporter is enabled so any future E2E
  failure appears as a public check annotation.
- CI on `ceacb77` also passed both push and pull_request runs with 179 unit tests
  and Playwright 46 passed, 4 skipped, 0 failed (5.6m); the only annotation was the
  existing Node 20 actions deprecation warning.
- The earlier E2E failure was Scenario E: the no-POST check counted KartaView's
  read-only nearby-photos POST, and the mobile edit check could reload before the
  IndexedDB write finished. The test now waits for the saved note card and asserts
  that no user-entered text was transmitted.
- The photo card and external dossier were exercised in a real browser against the
  dev server: both sources returned images, KartaView CDN and Commons images loaded,
  and attribution/date/distance rendered.
- In the real browser preview (2026-12-19), selecting Geary Street recentered the map
  from `-122.4085, 37.7835` to `-122.41154, 37.78695`; the external dossier showed
  its caveat and photo attribution. On a 390 px phone viewport, searching Geary
  Street while Routes was open still opened the external dossier and map view.
- Route checks in the same browser: picking a start and adding GLIDE returned two
  OSRM options; selecting Option 2 changed the metrics from 530 m to 540 m and
  marked Option 2 active. Saving, clearing and reopening the saved route restored
  the 540 m plan. Editing a private note from its dossier opened in edit mode and
  left exactly one note card with the updated text.
