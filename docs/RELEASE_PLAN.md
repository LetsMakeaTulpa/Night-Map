# Night Map — ship plan

**Owner:** Product/release engineering  
**Target:** A dependable, deployable San Francisco night-navigation and resource tool, not a mockup.  
**Current baseline:** React 18, TypeScript, Vite, MapLibre, IndexedDB, PWA/service worker, bundled SF datasets, Vitest and Playwright.

## Release principles

1. Preserve working functionality. Every change starts with a repository audit and ends with a test.
2. Treat user safety and data integrity as product requirements.
3. Never claim a feed is live when it is a snapshot; never infer opening hours, vacancy, public access or street safety.
4. Every record shows where it came from, how old it is and what is unknown.
5. Nighttime is the interface's visual language. It must not falsify image capture times or current conditions.
6. A feature is shipped only when it works end-to-end on desktop and mobile and its limitations are disclosed.

## Release tracks

### Track A — reproducible build and release pipeline

- [x] Remove the Vite component-tagger dependency that was declared but absent from the npm lockfile.
- [x] Remove its stale Vite import/invocation.
- [x] Standardize CI and data-refresh workflows on Node 22 (the current MapLibre dependency tree requires Node 22).
- [x] Run CI on pushes to all branches.
- [x] Add Playwright browser installation and the end-to-end suite to CI.
- [ ] Verify the full CI workflow on this release branch. The two runs on `e8d9498` both failed in the browser step; the build, typecheck and 165 unit tests in that job passed.
- [ ] Verify the nightly data refresh completes through test and production build.
- [ ] Configure Cloudflare Pages credentials/project and verify a public deployment.
- [ ] Add a post-deploy smoke test and rollback procedure.

### Track B — map and field navigation

- [x] Existing MapLibre city map, terrain/building layers, map controls and location-aware workflows.
- [x] Existing walking-route integration with explicit straight-line fallback when routing fails.
- [x] Existing mobile and desktop layouts and offline PWA foundations.
- [ ] Test location permissions denied, approximate location, stale GPS, loss of signal and offline transitions on real devices.
- [ ] Validate route state, selected-place state and map camera remain coherent across workspace changes.
- [x] Hold loaded 3D building tiles and remove the per-load tile cap, so a camera move never drops a chunk near the camera (`src/map/buildings.ts`, `src/map/MapView.tsx`, unit-tested in `src/map/buildings.test.ts`). Visual check in a real browser still needed.
- [ ] Improve first-person imagery navigation beyond a nearby-photo panel: continuous image-to-image navigation where the provider supports it, heading/distance cues, map synchronization, and a clear 3D fallback.
- [ ] Verify reduced-motion, keyboard and screen-reader behavior across the map shell.

### Track C — universal address and POI dossiers

- [x] Existing place inspector with evidence, source, access, hours, status and report context.
- [x] Add a nearby public street-level photo card to every public place dossier using KartaView coverage.
- [x] Preserve the photo's capture date, distance, provider attribution and warning that nearby imagery may not depict the exact property.
- [x] Fix KartaView image URLs: the legacy `storageN.openstreetcam.org` hosts no longer answer; images now go through the public `cdn.kartaview.org/pr:sharp/<base64>` form (verified 200 image/jpeg). KartaView capture date (`shot_date`) is preferred over the upload timestamp.
- [x] Expand beyond KartaView with lawful, attributed image sources: geotagged Wikimedia Commons files (keyless API, raster only) are merged with KartaView frames in `src/services/place-photos.ts`; Mapillary stays opt-in with a user-supplied token.
- [x] Separate close matches (geotagged ≤ 30 m) from nearby imagery and state in every caption that neither proves the photo shows the exact property. Exact-photo verification stays manual.
- [x] Photo coverage audit: `npm run data:audit-photos` writes `docs/PHOTO_COVERAGE.md` and `docs/photo-coverage.json` for every installed place.
- [x] Every caption shows source, creator (when published), licence and link, capture date, distance and the close/nearby match level; the card also lists which sources were checked.
- [x] Both dossiers link related nearby Night Map records ("Night Map records near here" for a lookup result, "Related nearby places" for a place), computed from the bundled dataset (`src/domain/nearby.ts`).
- [ ] Add manual image-source correction and removal workflow.
- [ ] Add visual regression and broken-image tests.

### Track D — resource and civic data quality

- [x] Existing resource records, source registry, access/friction fields and snapshot freshness metadata.
- [x] Existing civic snapshot privacy/geometry validation.
- [ ] Add a release-time data-quality report: duplicate IDs, invalid coordinates, out-of-footprint points, missing source IDs, malformed URLs, stale records and impossible hours.
- [ ] Add feed-specific freshness thresholds and prominent stale-data states.
- [ ] Verify every resource category and every displayed eligibility/cost/access claim against its source.
- [ ] Preserve geographic coverage boundaries in the UI; do not imply citywide completeness while the data footprint is central SF.
- [ ] Add reproducible refresh artifacts and diff summaries for City dataset changes.

### Track E — building intelligence

- [x] Existing parcel dossier registry built from DBI complaints, permits and notices.
- [x] Existing chronology and evidence inputs.
- [ ] Re-audit score semantics and ensure no UI language implies that a complaint score proves vacancy or abandonment.
- [ ] Make source dates, parcel-location precision and stale records obvious.
- [ ] Add correction/reporting path for wrong parcel joins and outdated records.
- [ ] Never publish occupant identities, sensitive personal records, security weaknesses or trespass instructions.

### Track F — private fieldwork and community features

**Current truth:** fieldnotes, reports and location-locked messages are stored locally in IndexedDB. They are not delivered to another user, synced, moderated or backed up to a server.

- [x] Existing local fieldnotes, saved places, collections, review queue and local message model.
- [x] Existing photo re-encoding path strips EXIF/GPS metadata from private observations.
- [ ] Decide and document the hosted backend before implementing multi-user features.
- [ ] Implement authentication, account recovery, authorization, profile minimization, abuse reports, blocks/mutes, moderation and retention policy.
- [ ] Implement real private message delivery and delivery/read state; never present local notes as sent messages.
- [ ] Implement location-tagged public/community posts with explicit audience controls and opt-in location sharing.
- [ ] Implement safe file uploads: MIME/signature validation, size limits, malware scanning, private object storage, metadata stripping and deletion.
- [ ] Add audit history for reports without exposing private live location histories.
- [ ] Add privacy and abuse-case tests before public launch.

### Track G — onboard XORTRON RICO 4

- [ ] Add a provider adapter for the selected Featherless-compatible endpoint/model.
- [ ] Keep credentials out of source control and browser bundles; use a protected server-side proxy for shared deployments.
- [ ] Ground answers in selected place, current map context and source records.
- [ ] Distinguish source facts, inference and unknowns; cite the record/source in each answer.
- [ ] Never let the model invent hours, availability, safety scores, vacancy or access permission.
- [ ] Add request budgets, rate limits, timeouts, cancellation, usage display and a no-key fallback.

## Definition of ship

A public release is blocked until all are true:

- Clean `npm ci` on Node 22.
- TypeScript typecheck, unit tests, civic-data validation, production build and Playwright desktop/mobile suite pass in CI.
- Core user journeys pass: find a resource, inspect its sources, get a route, save/reopen a place, create/edit/delete a private fieldnote, inspect a building dossier, use street imagery, and recover from offline/network failure.
- No critical accessibility, privacy, data-integrity or security defect remains.
- Photo coverage and data coverage are described accurately.
- Cloudflare deployment succeeds and the deployed build passes a smoke test.
- README, in-app About/limitations and release notes match the deployed product.

## First release sequence

1. Land the current branch's CI, photo-card, and visual-system improvements after CI passes.
2. Complete the data-quality and user-journey audit; fix release-blocking defects.
3. Complete photo sourcing and first-person navigation.
4. Configure deployment and publish a private preview for device testing.
5. Decide and build the hosted backend for real community messaging/uploads.
6. Integrate XORTRON RICO 4 behind a secure provider adapter.
7. Run full release QA, publish, monitor and keep a rollback path.

Do not silently downgrade scope. If a track is deferred, disclose it as not shipped rather than simulating it.
