# Findings — release-readiness audit, 2026-12-19

## Repository and CI
- Active repo `LetsMakeaTulpa/Night-Map`; branch `release/ship-readiness-2026-12-18`;
  draft PR #5 is open, mergeable, base `main`.
- CI on `e8d9498` failed at "End-to-end tests". Playwright's `github` reporter was
  enabled; on `54826ae` it surfaced two Scenario E failures: the no-POST assertion
  counted KartaView's read-only nearby-photos POST, and the mobile edit check could
  reload before the IndexedDB write finished. Both were fixed in
  `tests/e2e/acceptance.spec.ts` (`8a24521`). Both CI runs on `8a24521` (push and
  pull_request) completed **success**: 44 passed, 4 skipped, 0 failed.
- Local Chromium cannot start in this workspace: `libglib-2.0.so.0` and other GUI
  libraries are missing and `sudo` is disabled. CI uses `--with-deps`.

## Defects found and fixed
- KartaView image URL builder emitted `storageN.openstreetcam.org` URLs that no
  longer resolve (verified: connection failure). The public CDN form
  `https://cdn.kartaview.org/pr:sharp/<base64 of absolute storage URL>` returns
  HTTP 200 JPEG; the builder and tests now use it. Capture date now prefers
  `shot_date` (when the photo was taken) over the upload timestamp, and contributor
  `username` is retained for attribution.
- Documentation counts were stale: bundled `places.json` has 176 records plus 5
  hand-checked access places (181 unique); `resources.json` 177 plus 6 access
  resources (183). README said 176/177.

## Photography
- Two lawful, keyless sources now work together: KartaView (100 m, CC BY-SA) and
  Wikimedia Commons geosearch (120 m, per-file licence required, raster only).
- Coverage audit of 181 installed places: 181/181 with any image, 124/181 (68.5%)
  with a geotag within 25 m, 57/181 only nearby, 0 none; 3,657 images; 4 missing
  author, 4 missing capture date, 0 missing licence; 0 failed requests.
- A geotag within 25 m is a location match, not proof the frame shows the exact
  place. The UI and audit both say so.
- Building dossiers (1,804 located parcels) are not in the audit yet; the script
  supports `--buildings`.

## Ten priority defects (2026-12-19 core-flow audit)
1. **Fixed — external result did not recenter the map.** `MapView` focus effect
   omitted `state.selectedExternal` from its dependencies.
2. **Fixed — `panels.css` never loaded.** Route, zone-context and field-library
   panels shipped without their layout rules; route panel was fully unstyled.
3. **Fixed — route alternatives were dead buttons.** Option 2 called `planRoute()`
   again instead of selecting the alternative.
4. **Fixed — saved routes could not be reopened.** Saved route rows had only
   Delete; added Open with restored origin, stops and plan.
5. **Fixed — “Choose a saved place” under Start added a destination instead.**
   It now opens a saved-place start picker.
6. **Fixed — mobile search lost the dossier outside map/nearby workspaces.**
   Choosing a global search result now switches the phone workspace to `map`.
7. **Fixed — editing a private note from its dossier created a duplicate.** The
   edit target now uses the `private:<id>` synthetic place id.
8. **Fixed — private dossiers exposed dead public actions.** Save, Report, Share,
   collection, Compare and add-child note are hidden for private observations;
   `Check before going` is hidden when there is no source URL.
9. **Fixed — deleting local data left stale records on screen.** The settings
   flow now reloads after the IndexedDB delete.
10. **Outstanding — release-wide gaps.** No automated data-quality report or
    freshness thresholds, no hosted backend/accounts/moderation, no XORTRON RICO 4
    assistant, no dataset upload path, no configured deployment/smoke test. These
    remain explicitly unshipped in the release docs.

## Merge pass — held tiles, nearby records, search dropdown
- Building tiles: the release branch still capped tiles at 3 per load and sorted
  by distance to centre, so a pan or tilt could drop a chunk near the camera. Fixed
  by removing the cap and keeping a held-tile set that the map source is built from;
  covered by unit tests in `src/map/buildings.test.ts`.
- Search results (`.search-results`, `.search-hit`, `.hit-kind`, `.search-foot`) had
  no CSS and no arrow-key navigation. Added styles, active-row highlight and
  keyboard handling with `aria-activedescendant`.
- Both dossiers now link nearby installed records (`src/domain/nearby.ts`): a
  lookup result lists records within 300 m; a place dossier lists nearby places
  within 250 m, excluding itself.
- An earlier local attempt at the Commons source and coverage audit was dropped in
  favour of the CI-verified implementation already on the branch (`wikimedia.ts`,
  `location-photos.ts`, `data:photo-coverage`).

## Data and trust
- Current dataset remains a central-SF slice, not citywide.
- Building classifications describe City records, not occupancy; no confirmed
  vacancy register exists.
- Civic snapshots are delayed/closed-only; never presented as live.

## Local-only boundary
- Notes, messages, reports, overrides and saved items remain per-device IndexedDB.
  No server, accounts, moderation, shared uploads or XORTRON RICO 4 integration
  exists. Cloudflare Pages deployment is not configured/verified.
