# Night Map roadmap

Status of the central-San Francisco vertical slice, grouped by outcome. **Done**
means implemented and verified in this working tree; it does not mean the current
build has been deployed. Last reviewed **2026-12-29**.

Sources: the project requirements, the working tree, and
[the README](README.md#known-limitations).

## Done

- [x] **Grounded public records.** 176 places and 177 resources in the core
  footprint, plus 605 Muni stops. Prices, payment rules, ID and intake
  requirements carry the page and date they came from.
- [x] **Building registry.** 3,847 parcel dossiers joined from DBI complaints,
  permits and notices of violation. 1,804 have a City-published point; 2,043 stay
  searchable in the table and are deliberately not plotted. Classifications
  describe records, never occupancy.
- [x] **Nocturnal basemap, terrain and 3D.** Dark vector basemap with a very dark
  blue ocean, 35 elevation tiles, and 13,975 extruded footprints. Terrain is drawn
  at true vertical scale (×1, no exaggeration), and the estimated-height split is
  stated in the UI.
- [x] **Desktop and mobile shells.** Full-bleed map, left side rail, floating
  workspace and inspector cards, edge-attached flyouts, bottom menu bar, and a
  draggable mobile bottom sheet. The desktop breakpoint is 960 px.
- [x] **Layers, Settings and Targets as anchored popovers.** Targets includes
  places, stops, dossiers, calls, 311 records, notes and saved items, with counts
  and visibility toggles.
- [x] **Overview minimap.** Citywide geometry with a viewport rectangle,
  click-to-recenter, and a toggle.
- [x] **Nearby survey.** 14-day check freshness, per-place progress, “Check here”,
  and undo, backed by pure helpers and tests.
- [x] **Mapillary street panel.** Nearest-first imagery within 50 m, date,
  distance and heading, panorama embed, attribution, and token setup.
- [x] **Dispatched calls at runtime.** The City CAD feed is queried while the
  layer is open, refreshed every two minutes, filtered for sensitive and
  person-level categories, and snapped to about 40 m.
- [x] **311 snapshot.** Nightly City data, plotted only on request and labelled
  with its computed age rather than presented as live.
- [x] **Privacy-first local state.** No accounts, analytics or tracking pixels.
  Field notes, private messages, saved places, reports, review decisions and
  corrections stay in IndexedDB; photos are re-encoded to strip metadata.
- [x] **Private, location-locked messages.** Compose only in Messages, never from
  the map. A fresh fix (≤15 s old, ±30 m accuracy) is required to write; reading,
  editing and deleting require the same fresh fix within 30 m of the anchor. Map
  markers expose only locked/nearby state, open message text relocks when the fix
  expires, and there is no field-note edit path. Messages are self-addressed notes
  on this device; there is no server delivery, sharing or moderation.
- [x] **Live GPS lock.** Turning on GPS lock starts a device watch and follows
  each fresh fix until the map is dragged or the lock is stopped. The first follow
  moves to street zoom; later fixes preserve zoom. The crosshair remains a
  one-time realign action, and stale cached fixes cannot unlock messages.
- [x] **Correction and review workflow.** Local reports are structure-checked,
  deduplicated, given a status, resolved in the Review queue, and logged.
- [x] **Library.** Private collections of places, routes and notes, with a
  plain-language privacy and limits tab.
- [x] **Routing, search and offline shell.** Walking routes with failure fallback,
  explicit-request address lookup, saved views, and a precached PWA shell.
- [x] **Nightly data pipeline.** `npm run data:refresh` refreshes SF open data,
  rebuilds the bundled dataset, and updates incident snapshots. The scheduled
  workflow runs the light path nightly and the full path, including the building
  registry, on Sundays.
- [x] **Service-worker freshness.** Versioned shell cache, network-first incident
  snapshots, stale-while-revalidate registry, and a stable tile cache.
- [x] **Snapshot freshness guard.** `data:validate:incidents` reports the age of
  the committed snapshot and of each feed against a stated limit (24 hours for the
  311 snapshot, 36 for the snapshot itself), warns without failing on the City's
  published lag, and fails on request with `--strict`. Both data workflows print
  the ages, and the nightly one adds the registry build time and whether the
  registry came from the weekly cache, a cold rebuild or the full refresh.
- [x] **Minimap on the app's own geometry.** The overview is drawn from the
  bundled extract and the pre-tiled streets instead of a third-party dark basemap.
  It works with no network — the previous version rendered blank whenever that
  host was unreachable — and it shows the street grid, parks, water and the
  current extent. Its camera follows the main map so the extent box stays inside
  the frame, and the extent box now draws on first load rather than after the
  first camera move.
- [x] **Responsive corrections.** The 992 px viewport now gets the desktop shell,
  the minimap fills its frame, and the mobile sheet has contained scrolling
  instead of covering the map.
- [x] **Verification.** Typecheck, 184 unit tests across 29 files, and the
  production build pass in the working tree. The Playwright suite contains 52
  tests across 7 specs (desktop, mobile, coverage, 3D, incidents, offline and
  verification).

## Partial

- [ ] **Automatic publishing is not live yet.** The Cloudflare Pages deploy step
  exists, but the Pages project and repository secrets have not been configured,
  and the workflow has not been run. Until then it uploads an artifact only.
- [ ] **Weekly registry carry-over is unexercised.** The Sunday job seeds the
  Actions cache and the nightly job restores it, with a cold-cache rebuild
  fallback. This has not run end to end.
- [ ] **Mapillary is not configured.** The panel and client are implemented, but
  no `VITE_MAPILLARY_TOKEN` is set, so imagery has not been verified against the
  live API.
- [ ] **Registry coverage is incomplete by source.** 2,043 of 3,847 dossiers have
  no City-published point; the window starts in 2022; only three rows of each kind
  travel with a dossier. The full sets remain in the City datasets.
- [ ] **Reported activity is delayed.** Dispatched calls are closed-only and about
  ten minutes behind; 311 is a nightly snapshot. Neither is a live incident feed.
- [ ] **Coverage is a central slice.** Downtown, SoMa, Tenderloin, Civic Center,
  Chinatown and the Financial District only; some categories intentionally show
  zero rather than filler.
- [ ] **No backend or multi-device sync.** Reports, review decisions and
  corrections are per-device and cannot update the bundled dataset or be reviewed
  by anyone else.
- [ ] **Initial bundle is large.** MapLibre and the dataset ship as one ~3.6 MB
  chunk for offline use, cached after first load.
- [ ] **Mobile sheet gestures are verified at two widths only.** Collapsed, peek
  and expanded heights, contained scrolling, the drag-to-snap gesture and the
  keyboard toggle are pinned by the mobile spec at 390 px and 768 px. Landscape
  phones and a software keyboard over the sheet are still unchecked.

## Refused

These are deliberate exclusions, not backlog items.

- **Live 911 audio, live CCTV and live police radio.** SFPD radio has been
  encrypted since 2021, the City publishes no live incident audio, and there is no
  lawful public live camera feed.
- **A camera, kiosk or plate-reader map layer.** San Francisco publishes no
  register of camera positions, and inferred dots would be surveillance. The feed
  status panels link the official documents instead.
- **Encampment locations.** The 311 log carries over a thousand encampment cases a
  fortnight; mapping where unhoused people sleep would turn a navigation tool into
  a targeting tool.
- **Person-level or sensitive incident records.** Categories describing a person's
  situation are filtered at build time and again at runtime; addresses and free
  text are discarded.
- **A confirmed vacant or abandoned-building register.** No such City dataset
  exists. `Buildings` derives dossiers from DBI records and never labels a
  building “confirmed vacant.”
- **Live food-truck locations.** The City publishes permits and a PDF schedule, not
  a live truck feed.
- **Live injection-supply stock or availability.** No structured live feed exists;
  published schedules and service descriptions are the limit.
- **Safety, crime or lighting route scores.** The app never labels a street or
  route as “safe” and does not score routes by crime or lighting.
- **Server-side messaging or geocaches.** There is no server, so a note for
  another person could not be delivered, verified or moderated. Private messages
  are self-addressed, location-locked notes on this device, not a messaging service.
- **Publishing or sharing notes and messages.** Both are private by default and
  there is no publish action.
- **Recology e-waste and LifeLine enrolment as map markers.** The e-waste site is
  outside this release's footprint, and no verifiable walk-in LifeLine address is
  published; the app says so instead of guessing.

## Next

- [ ] **Finish the Pages setup.** Create the Direct Upload project, add
  `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`, then run the workflow
  manually and confirm the production URL serves the new build.
- [ ] **Exercise the weekly-to-nightly registry cache.** Run a full refresh, then a
  light one, and verify the nightly deployment still serves `registry.json`
  without rebuilding it.
- [ ] **Configure and verify Mapillary.** Add the client token, confirm the 50 m
  query and panorama embed against real coverage, and document the key setup.
- [ ] **Reduce the initial bundle.** Evaluate deferring MapLibre or splitting the
  dataset while preserving the offline shell and measured first-load behavior.
- [ ] **Decide the backend question.** Shared reports, reviewer accounts and
  multi-device sync need an explicit scope and moderation model before any
  implementation; do not add a server implicitly.
