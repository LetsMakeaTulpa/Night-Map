# Findings — release-readiness audit, 2026-12-18

- The active application is `LetsMakeaTulpa/Night-Map`. The similarly named `Night_Map` repository is a separate minimal placeholder. No repository migration is in scope.
- The application is React 18 + TypeScript + Vite + MapLibre with IndexedDB local persistence, a PWA/service worker, bundled San Francisco datasets, Vitest and Playwright.
- The current installed dataset is a central-SF slice. It is not a citywide directory.
- Existing public place dossiers have sourced service facts and provenance; building dossiers derive from DBI complaints, permits and notices and are not an authoritative vacancy list.
- Before this release branch, arbitrary street/address lookup results were only selected as a map marker and toast; they did not open a usable dossier. The release branch adds an external-location inspector with nearby imagery, coordinates, route action and private-note action, and centers the map on the selected result.
- The release branch adds a nearby KartaView image card to public place dossiers. It is not proof that the image depicts the exact address. The card must preserve capture date, distance, attribution and nearby-match caveat; absent coverage must remain an honest empty state.
- The current UI accent was amber and the basemap used blue water and blue 3D building ramps. The release branch changes primary UI and map styling to near-black/forest green while retaining amber for warning/official evidence semantics.
- Main-branch automation currently fails at `npm ci`: `package.json` declared `@dyad-sh/react-vite-component-tagger` while the lockfile did not. The dependency tree also requires Node 22, while workflows were on Node 20.
- The release branch removes the unused plugin, aligns all workflows to Node 22, runs CI on all branch pushes, and adds Playwright browser installation and E2E tests to CI. The latest run must pass before merge.
- Civic snapshot refresh has succeeded previously; nightly data refresh currently fails before it reaches the refresh/build steps because dependency installation fails.
- Current notes/messages/reports are local to one device. They are not delivered to other users, synchronized, moderated or publicly visible.
- Cloudflare Pages project/secrets are not configured according to the roadmap; do not claim a public deployment.

## Pass of 2026-12-20 (release branch)

- CI status checked: both runs on `e8d9498` ("Typecheck, tests and production build") concluded `failure`. The job log shows clean `npm ci`, validation, typecheck, 165 unit tests and production build passing; the failure happened in a later step (browser install or E2E). The log tail could not be retrieved through the connector, and the authoring sandbox cannot launch Chromium (`libglib-2.0.so.0` missing), so the E2E cause is still open and must be read from the next CI run.
- `kartaviewImageUrl()` in the release branch built `storageN.openstreetcam.org` URLs. Those hosts no longer answer (curl: connection failure), so every photo card would have ended in "Photo unavailable". Fixed to the public CDN form and verified with a live response (`200 image/jpeg`, 172 KB).
- KartaView `timestamp` is the upload time, not the capture time; `shot_date` is the capture time. The parser now prefers `shot_date`.
- The release branch still capped building tiles at 3 per load and sorted by distance to centre, so a pan or tilt could drop a chunk near the camera. Fixed by removing the cap and keeping a held-tile set that the map source is built from; covered by unit tests.
- Search results (`.search-results`, `.search-hit`, `.hit-kind`, `.search-foot`) had no CSS at all and no arrow-key navigation. Added styles in the night palette, active-row highlight and ArrowUp/ArrowDown/Home/End/Enter handling with `aria-activedescendant`.
- Wikimedia Commons geosearch answers with 429 when queried in a burst; the audit script now paces requests (~1.2 s per place), backs off on 429 and resumes errored entries from its cache.
- Photo coverage is now measured, not assumed; see `docs/PHOTO_COVERAGE.md`. Measured 181/181 installed places: 181 have at least one photo in range, 128 have a close match (≤ 30 m), 53 have nearby imagery only, 0 have none. KartaView answered for 178 places (3 empty, 0 errors); Wikimedia Commons returned photos for 167 places (3 empty, 11 places still rate-limited after retries). 4 of 1,448 Commons files listed had no creator name; all had a licence.
- Missing top-level docs were added: ARCHITECTURE, DATA_SOURCES, PRIVACY, SECURITY, DEPLOYMENT, TESTING.
