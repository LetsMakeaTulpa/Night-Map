# Findings — release-readiness audit, 2026-12-19

## Repository and CI
- Active repo `LetsMakeaTulpa/Night-Map`; branch `release/ship-readiness-2026-12-18`;
  draft PR #5 is open, mergeable, base `main`.
- Latest CI run on the previous head (`e8d9498`) failed only at "End-to-end tests".
  Typecheck, unit tests, production build and Playwright browser install passed.
  Job logs are not readable without repository admin, so the specific failing spec
  is not yet known; Playwright's `github` reporter is now enabled to surface it as
  annotations.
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

## Data and trust
- Current dataset remains a central-SF slice, not citywide.
- Building classifications describe City records, not occupancy; no confirmed
  vacancy register exists.
- Civic snapshots are delayed/closed-only; never presented as live.

## Local-only boundary
- Notes, messages, reports, overrides and saved items remain per-device IndexedDB.
  No server, accounts, moderation, shared uploads or XORTRON RICO 4 integration
  exists. Cloudflare Pages deployment is not configured/verified.
