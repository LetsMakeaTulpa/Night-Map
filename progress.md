# Progress

- Started a bounded implementation pass for passages/POPOS and related urban discovery, building on the existing app.
- Prior checks from the previous request: TypeScript typecheck and 89 Vitest tests passed; this turn will re-run relevant verification after edits.
- Finished the passages/POPOS slice: shared access read in `src/domain/access-discovery.ts`, wired into the after-dark filter and the Access tab, with a pre-typed private discovery entry.
- Verification this turn: `npm run typecheck`, `npm test` (181 tests, 27 files) and `npm run build` all pass; panel and composer checked in headless Chromium against `100 1st St` (partly open) and `100 California St` (open at all times).
- Added the `warm_vent` layer from research: 4 records (2 published steam reports, 2 OpenStreetMap vents with no warmth claim) plus 3 documented places held as unplaced notes. No City register of warm vents exists, so the layer states in the app that it is not an inventory and records vents, never people.
- Verification after the vent layer: `npm run typecheck`, `npm test` (190 tests, 28 files), `npm run build`; inspector, filter chip (`Warm vent 4`) and category toggle checked in headless Chromium.
