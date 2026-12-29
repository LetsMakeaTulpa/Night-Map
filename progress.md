# Progress

- Finished the bounded passages/POPOS discovery pass: the categories, private
  observation types, quick-view presets and map selectors were already in place,
  so no new sourced record was invented and nothing needed to be rebuilt.
- Repaired `package-lock.json`: `@dyad-sh/react-vite-component-tagger` was declared
  in `package.json` but missing from the lockfile, so `npm ci` failed before any CI
  step could run. Regenerated with the repo's CRLF endings kept, then verified with
  a clean `npm ci`.
- Added the snapshot freshness guard the roadmap asked for: ages are computed once
  in `scripts/lib/snapshot-freshness.mjs`, surfaced by
  `scripts/validate-incidents.mjs` (warn by default, `--strict` to fail) and printed
  into both data workflows' run summaries by `scripts/report-freshness.mjs`, with
  the registry build time and cache result in the nightly summary.
- Moved the orientation minimap off the third-party Carto basemap and onto the
  bundled extract plus the pre-tiled streets (tiles now generated for z10–z15). The
  old version rendered blank whenever that host was unreachable, which is exactly
  what happened in this sandbox. Added `src/map/overview.ts` so the minimap camera
  follows the main map and the extent box stays in frame, and fixed a real bug:
  `syncExtent` ran on `load` while `isStyleLoaded()` was still false, so the extent
  box stayed empty until the first camera move.
- Pinned the mobile bottom-sheet states with e2e tests at 390 px and 768 px:
  collapsed/peek/expanded heights, contained scrolling, drag-to-snap and the
  keyboard toggle, with no page-level scroll at either width.
- Verification: typecheck clean, 184 unit tests across 29 files, production build
  and `npm run build` green; Playwright 52 tests across 7 specs, with 4 failures
  that are environmental (the OSRM routing service and ArcGIS satellite tiles are
  unreachable from the sandbox browser, so those two scenarios cannot pass here).
