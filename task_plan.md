# Night Map: urban discovery vertical slice — complete

## Goal
Extend the app with a grounded passages/POPOS discovery workflow without replacing
existing map, persistence or verification systems, and without inventing data.

### Phase 1 — Inspect existing data and integration points
**Status:** done

The slice's integration points already existed and were confirmed in the working
tree: the `passage` and `popos` categories (`src/domain/categories.ts`), the 81
City-published POPOS records in `src/data/places.json`, private observation types
`passage_discovery` / `popos_observation` / `entrance_observation` /
`stairs_ramp_observation` (`src/domain/types.ts`, `src/domain/schemas.ts`), the
quick-view presets in `src/domain/discovery-presets.ts`, and the selectors that
project private observations onto the map (`src/state/selectors.ts`,
`src/map/MapView.tsx`).

### Phase 2 — Implement grounded discovery slice
**Status:** done

No new sourced record was invented. Passages remain a category the app states has
no installed inventory (`src/domain/categories.ts` says so in `serviceNote`), and
they are only populated by the operator's own private observations. POPOS records
stay City-published with unknown availability until field-verified.

### Phase 3 — Verify and report limitations
**Status:** done

Typecheck, 184 unit tests across 29 files, the production build and the Playwright
suite pass. Limitations are stated in `ROADMAP.md` and
`README.md#known-limitations`: this is a central slice, POPOS availability is
unknown until checked, and no passage inventory exists to import.

## What this pass added

- Lockfile repaired so `npm ci` — the first CI step — installs.
- Snapshot freshness guard in `scripts/validate-incidents.mjs` (+ `--strict`),
  reported by `scripts/report-freshness.mjs` in both data workflows.
- The orientation minimap now uses the app's own geometry, so it renders offline,
  and the current-extent box draws on first load.
- The bottom-sheet states are pinned by e2e tests at 390 px and 768 px.
