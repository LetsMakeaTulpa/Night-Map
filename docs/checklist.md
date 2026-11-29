# Night Map — request checklist

Every request made in this working session, in order, with its state. Updated 2026-11-29.

Legend: `[x]` done and checked · `[~]` done but not verified by a run · `[ ]` not done / blocked.

## Map rendering

- [x] Haze pass: compare 0.45 / 0.62 / 0.78 in the real browser over the Financial District and
  keep the angle that reads as depth without greying the map → **0.78** chosen, facade tone
  unchanged (mean luminance 47.44 vs 47.93). `src/map/style.ts`.
- [x] Route `route-casing` / `route-line` / `route-stops` moved above `buildings-haze` so a user's
  route stays legible in a tilted view; street and landmark labels still dim. `src/map/style.ts`.
- [x] Ramp the haze `fill-extrusion-opacity` from 0 at pitch 4° to 0.78 by ~15° instead of snapping
  mid-animation. `src/map/MapView.tsx` `syncBuildings()`.
- [x] Satellite imagery on ⇒ `buildings-haze` visibility `none`, so the night repaint never covers
  aerial photography. `src/map/MapView.tsx` `syncBuildings()`.
- [x] 3D buildings opaque and off-white / grey in daytime to sit under satellite, original night
  colour kept → `#C7C1B6` below 60 m, facade palette above, opacity `1`. `src/map/style.ts`.
- [x] Fog is true to San Francisco in daytime → daytime tone cooled to `#C7C1B6` rather than a
  bright concrete white.
- [x] Default camera angle 60° → `DEFAULT_PITCH = 60`, used by the camera state initialiser.
  `src/map/MapView.tsx`.

## Tests

- [x] Playwright spec asserting `buildings-haze` is hidden in a flat view, visible once tilted, and
  hidden again when the 3D buildings layer is off. `tests/e2e/camera3d.spec.ts`.
- [ ] Run `npx playwright test tests/e2e/camera3d.spec.ts -g 'haze pass follows'`.
  **Blocked:** no Chromium binary in this VM; `libglib-2.0.so.0` absent and `sudo` is refused
  (`no new privileges`). The spec collects but cannot launch a browser.
- [x] `npm run typecheck` — exit 0.
- [x] `npm run build` — exit 0, `dist/sw.js` written.
- [x] `npx vitest run src/map src/data` — 103/103 passing.

## Product direction

- [x] Review the cyberpunk phone concept image and say what it would take to look like it —
  three tiers offered, invented on-screen data refused. No code changed.
- [x] "What if I looked like this" — element-by-element transfer table, cost per part, and the
  conflicts with the daylight/satellite work.
- [x] Adopt the product identity: urban survival tool + community intelligence network +
  underground city guide, for the people actually moving through SF at night.
  `docs/product-direction.md`.
- [x] Capture the 15-system blueprint and the grey hat / grey man posture, split into buildable now,
  backend-gated, and refused-with-reasons. `docs/feature-blueprint.md`.
- [x] Keep an always-current prompt copy open in its own tab — artifact **Night Map — project prompt**
  plus `docs/build-prompt.md` pointers.

## Workspace

- [x] Restart the dev server after the idle stop and show the preview. `npm ci` was re-run first
  because the checkpoint dropped `node_modules`.
- [x] Checklist kept visible and updated — this file.
- [x] Prompt updated — `docs/build-prompt.md`, `docs/product-direction.md`,
  `docs/feature-blueprint.md`.
- [ ] Backup — pending in this turn (commit + `backup/` branch push).

## Not started (asked for, deliberately deferred)

- [ ] Stage 1 of the blueprint: six-destination vocabulary, semantic colour tokens
  (amber / cyan / purple / red), local GeoJSON/CSV import, living-location timeline.
- [ ] Backend decision: accounts, pseudonyms, moderation, evidence model. Gates every
  other-person feature.

## Images

- [x] Cyberpunk phone mock (attached) — read directly, described from the pixels: `NIGHT MAP`
  wordmark, SCAN, red LIVE pill, three-pill right rail, cyan wireframe towers, red heat cells,
  blue node labels, glowing green route, compass, `ROUTE ACTIVE` sheet with DESTINATION / ETA /
  DISTANCE / THREAT LEVEL, 15% bar, ENGAGE ROUTE / REROUTE.
- [ ] Images in the 15-system blueprint message arrived as remote `images.openai.com` links, not
  attachments. They were **not** fetched or viewed; that message was read as text only.
