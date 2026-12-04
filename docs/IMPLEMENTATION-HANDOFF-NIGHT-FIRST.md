# NIGHT MAP — IMPLEMENTATION HANDOFF FOR CODING AGENT

**Mission:** Turn the existing Night Map repository into a coherent, permanently nocturnal, practical urban instrument, then improve its existing street-imagery mode and establish a safe path to first-person pedestrian-scale 3D streets.

**Product hierarchy:** Tool and guide first. Immersion second. Entertainment last.

**Work branch:** `design/frontend-hybrid-balanced`  
**Do not work on:** `main`  
**Primary audience:** People navigating San Francisco outside conventional systems, unhoused residents, mutual-aid networks, local community members, DIY/counterculture communities, and urban explorers.

This is an implementation brief. You are expected to inspect the repository, modify working code, run checks, and commit completed work. Do not merely produce another plan.

---

## 0. Read these project documents and mockups first

- [Frontend redesign specification](FRONTEND-REDESIGN.md)
- [Night mode and immersive street specification](NIGHT-MODE-IMMERSIVE-STREET.md)
- [Desktop Explore mockup](mockups/night-map-desktop.svg)
- [Mobile Explore mockup](mockups/night-map-mobile.svg)
- [First-person street mode concept](mockups/night-map-street-mode.svg)

The SVG mockups are directional interface references, not pixel-perfect mandates. They are intentionally source-editable. Preserve the existing app's real data and interactions rather than building static replicas.

## 1. Product rules — non-negotiable

### 1.1 Night Map is always night

The entire application belongs to a permanent nocturnal visual identity:
- Main map, panels, menus, cards, drawers, modals, sheets, loading states, empty states, error states, and street mode must look like parts of the same night-time product.
- There is no day/night theme switch and no daylight theme.
- Night is a visual identity, not a claim about local time or actual street conditions.
- Real opening hours, closures, transit status, resource availability, observation times, and image capture dates remain factual.
- Do not fake a current nighttime photograph by tinting daytime Mapillary imagery. Label real imagery honestly and preserve its capture context.

### 1.2 Utility outranks atmosphere

A person must be able to find water, food, a bathroom, medical care, a route, or a useful place faster than they can explore the 3D environment.
- Map mode remains the default and fastest mode.
- Search, essential quick actions, GPS state/accuracy, route controls, offline state, and selected-place details must remain clear.
- Atmospheric effects are subtle, optional, and subordinate.
- Do not hide practical information behind an immersive intro, animation, or onboarding sequence.

### 1.3 Never invent functionality or data

- Do not present local-only notes as shared messages.
- Do not present Mapillary photographs as live camera feeds.
- Do not imply continuous Street View coverage where image sequences are absent.
- Do not claim that a listed resource is open, stocked, free, accessible, or available unless its source supports that claim.
- Do not treat DBI complaints, 311 reports, or public calls as proof that a building is vacant, dangerous, or criminal.
- Do not create fake community posts, live users, beacons, messages, AI answers, or online states for visual completeness.

### 1.4 Preserve the existing product

Do not replace the app, MapLibre, the state store, or the data model merely to achieve a visual refresh. Work incrementally and reversibly. Do not delete datasets, persistence keys, routes, or modules as part of this work.

---

## 2. Repository reality — inspect before changing

The branch already contains substantial working infrastructure. Verify the current branch and inspect the latest source before edits.

Known entry points from repository review:

| Area | Existing file / capability |
|---|---|
| Main shell | `src/features/shell/AppShell.tsx` |
| Global styling | `src/styles/base.css` |
| MapLibre style | `src/map/style.ts` |
| Main map lifecycle | `src/map/MapView.tsx` |
| Street imagery | `src/map/StreetLevelViewer.tsx` |
| Mapillary coverage | `src/map/mapillary-coverage.ts` |
| Mapillary service | `src/services/mapillary.ts` |
| State and persistence | `src/state/store` and related storage modules |
| Data and selectors | `src/data`, `src/state/selectors` |
| Buildings | `src/map/buildings.ts`, building registry and abandoned-building modules |
| Existing workspaces | discovery, buildings, messages, fieldnotes, routes, library, atlas, feeds, review, settings |

Known stack from `package.json`:
- React 18
- TypeScript
- Vite
- MapLibre GL JS 4.x
- Vitest
- Playwright
- CSS (no large UI framework)

### 2.1 Important existing map properties

The current `src/map/style.ts` already defines a MapLibre style named **Night Map — nocturne** and uses a dark palette. It includes:
- dark land, water, coastline, parks and rail layers;
- dark street geometry and legible labels;
- route, observation, selection and saved-place colors;
- satellite imagery as an optional layer;
- terrain DEM sources;
- sources for buildings, transit, public records and other overlays.

The map is therefore already nocturnal. Do not rebuild the basemap from scratch. The task is to make the whole application visually coherent with it and improve contrast/legibility where needed.

### 2.2 Existing Mapillary implementation and limitation

`src/map/StreetLevelViewer.tsx` currently:
- asks the user to paste a Mapillary access token;
- keeps it in component state for that session;
- sends the image search directly from the browser to Mapillary;
- searches within an 80 metre radius around the supplied coordinate;
- requests one image ID;
- mounts MapillaryJS;
- displays sequence controls where supported by the viewer configuration;
- removes the viewer on component unmount.

`src/map/mapillary-coverage.ts` adds public coverage vector tiles (sequence lines and image points) to the MapLibre map.

This is a real starting point, but it is not yet a complete sequence-aware navigation product. The current search requests one image. Do not claim it already supports arbitrary continuous walking. Inspect the current Mapillary API/SDK version and documentation before changing API fields or SDK methods.

### 2.3 Existing AppShell caveat

The current shell uses workspace identifiers and labels such as Nearby, Field map, Atlas, CCTV and Radio. It already has desktop navigation, mobile navigation, a command palette, a draggable mobile sheet, a context panel, and map-preserving workspace behavior.

Do not blindly replace `AppShell.tsx`. Understand its layout and state transitions first. The existing sheet and map camera behavior are valuable.

---

## 3. Required visual language

### 3.1 Atmosphere

The intended city is San Francisco after dark:
- deep blue-black sky and cool charcoal surfaces;
- dark mineral building masses and streets with readable edge contrast;
- restrained warm amber streetlights and localized window glow;
- muted teal for routes and practical services;
- violet for community information;
- restrained red-orange for urgent warnings;
- optional subtle fog/haze only if it does not obscure geometry or text.

Avoid:
- generic cyberpunk;
- pervasive neon;
- animated scanlines or glitch effects;
- fake rain or decorative particles;
- giant glowing pins;
- pure black backgrounds;
- low-contrast text;
- decorative motion that does not communicate actual state.

### 3.2 Token reconciliation

The design spec's palette and current `base.css` tokens are not identical. Reconcile them deliberately. Do not blindly replace existing values or leave two competing token systems.

Current global tokens in `src/styles/base.css` include:
- `--ink-0`, `--ink-1`, `--ink-2`
- `--panel`, `--panel-2`, `--panel-3`
- `--line`, `--line-soft`
- `--text`, `--text-2`, `--muted`, `--faint`
- `--accent`, `--accent-soft`, `--route`, `--green`, `--danger`, `--blue`

Current map tokens in `src/map/style.ts` include `THEME.land`, `THEME.water`, `THEME.arterial`, `THEME.major`, `THEME.secondary`, `THEME.local`, `THEME.path`, `THEME.label`, `THEME.ink`, `THEME.accent`, `THEME.route`, `THEME.observation`, `THEME.saved`, and `THEME.selection`.

Your work:
1. Audit every existing CSS and map token usage.
2. Define one coherent semantic palette and document each role.
3. Preserve map-specific distinctions; do not flatten every road, route, marker, and building into one generic color.
4. Avoid gratuitous global search/replace.
5. Ensure all panels and controls harmonize with the already nocturnal map.
6. Test contrast on both dark map areas and amber-lit/high-detail areas.

Suggested semantic roles (adjust after inspection):
- app background: blue-black charcoal;
- main surfaces: layered charcoal/blue-grey;
- raised surface: slightly lighter slate;
- border: cool muted grey;
- primary text: warm off-white;
- secondary text: pale blue-grey;
- muted text: accessible mid-grey;
- primary action: amber;
- routes/resources: teal;
- community: muted violet;
- public records: cool blue;
- urgent: red-orange.

Color is never the only signal. Every status must also have a label, icon, shape, or textual explanation.

### 3.3 Typography and controls

- Keep bundled IBM Plex Sans.
- Use Newsreader sparingly, if at all; never for dense operational text.
- Body text should generally be 14–16px.
- Secondary text should not fall below 12px.
- Desktop targets at least 40px; mobile targets at least 44px, preferably 48px for primary actions.
- Preserve clear focus rings and keyboard navigation.
- Respect `prefers-reduced-motion`.
- Avoid all-caps microtext as the only way to communicate meaning.

---

## 4. Screen and interaction mockups

### 4.1 Desktop Explore

![Desktop Explore mockup](mockups/night-map-desktop.svg)

Expected composition:
- fixed left navigation rail;
- compact brand/status/search row;
- map remains the largest region;
- context panel on the right, collapsible;
- practical filters over the map;
- controls grouped, not scattered;
- selected-place details in the context panel;
- street mode is an action from the selected place/map, not a forced default.

### 4.2 Mobile Explore

![Mobile Explore mockup](mockups/night-map-mobile.svg)

Expected composition:
- map fills the viewport;
- safe-area-aware header and search;
- a compact row of high-value resource filters;
- right-edge map controls with generous touch targets;
- draggable bottom sheet for nearby information;
- labelled bottom navigation;
- no horizontal scrolling for core tasks;
- one-handed access to practical resources.

### 4.3 First-person street mode

![Street mode mockup](mockups/night-map-street-mode.svg)

This mockup depicts the eventual reconstructed first-person mode, not a feature that should be faked in the first implementation.
- human eye-level camera;
- mapped street/building geometry;
- route cue and useful location markers;
- selected building/resource detail;
- visible return-to-map action;
- clear label such as “Approximate reconstruction”;
- no automatic GPS broadcast or user movement publication.

### 4.4 Text wireframe — desktop

```text
┌──────┬─────────────────────────────────────────────────────────────────────┐
│ MARK │ NIGHT MAP     [ Find a place, service, or address ]      ONLINE     │
├──────┼──────────────────────────────────────────────┬──────────────────────┤
│      │ [Water] [Food] [Bathrooms] [Charging]        │ PLACE / TASK DETAILS │
│ EXP  │                                              │                      │
│ SURV │                                              │ Selected place       │
│ BLDG │             NIGHT MAP CANVAS                 │ address / distance   │
│ COMM │        roads · buildings · routes            │ status / freshness   │
│ MSG  │        resource & community markers          │ directions / save    │
│      │                                              │ open street view →    │
│ MORE │ [locate] [3D] [layers] [compass]             │                      │
└──────┴──────────────────────────────────────────────┴──────────────────────┘
```

### 4.5 Text wireframe — mobile

```text
┌────────────────────────────────────┐
│ NIGHT MAP                    ONLINE│
│ [ Find a place, service, address ] │
│ [Water] [Food] [Bathrooms] [Wi-Fi] │
│                                    │
│            NIGHT MAP               │
│    map features / route / GPS      │
│                           [locate] │
│                           [3D]     │
│                                    │
├──────────── draggable sheet ───────┤
│ NEARBY                             │
│ Find what you need                 │
│ Water · Food · Bathrooms · Medical │
├────────────────────────────────────┤
│ Explore Survive Buildings Community│
│ Messages                           │
└────────────────────────────────────┘
```

### 4.6 Text wireframe — street imagery

```text
┌─────────────────────────────────────────────────────────────┐
│ STREET IMAGERY · MAPILLARY              [← RETURN TO MAP]    │
│                                                             │
│ [image sequence / panorama viewer]    [image date/source]   │
│                                                             │
│ [previous image] [next image] [sequence coverage]           │
│                                                             │
│ No imagery here? Explain that coverage is unavailable.      │
│ Do not fabricate a panorama or use a fake street photo.     │
└─────────────────────────────────────────────────────────────┘
```

---

## 5. Implementation phases — execute in order

Do not try to build the whole product in one unreviewable patch. Commit coherent milestones. If context or token budget is limited, finish and test the current milestone, then provide a precise continuation note.

### Phase 0 — Baseline and code archaeology

1. Confirm current branch is `design/frontend-hybrid-balanced`.
2. Check working tree and recent commits.
3. Read `package.json`, `AppShell.tsx`, `base.css`, `style.ts`, `MapView.tsx`, `StreetLevelViewer.tsx`, Mapillary service/coverage code, state/store and relevant tests.
4. Run:
   - `npm ci`
   - `npm run typecheck`
   - `npm test`
   - `npm run build`
   - `npm run test:e2e` where browser dependencies are available.
5. Record each baseline result and any pre-existing failure. Do not claim a command passed unless it was actually run.
6. Capture current desktop and mobile screenshots if browser tooling is available.
7. Inventory all workspace labels, map style controls, and current modal/sheet behavior.

Deliverable: a short baseline note in the PR description or `docs/IMPLEMENTATION-LOG.md`.

### Phase 1 — Cohesive permanent-night interface

Goal: make the whole existing application feel like one nocturnal product while preserving behavior.

1. Reconcile `base.css` tokens with `src/map/style.ts` semantic map colors.
2. Refine backgrounds, surfaces, borders, selected states, focus states, typography, and spacing.
3. Apply the tokens consistently to:
   - desktop shell and left rail;
   - top bar and search;
   - workspace/context panels;
   - mobile top bar and bottom navigation;
   - draggable sheet;
   - buttons, inputs, chips, cards, drawers, dialogs;
   - loading, empty, error and offline states;
   - building dossier and resource result cards.
4. Ensure the map itself remains the visual anchor.
5. Add a restrained ambient light treatment only if it helps spatial readability; no decorative animation by default.
6. Preserve reduced-motion behavior and keyboard access.
7. Keep map, state store, selection, deep links, and sheet behavior intact.
8. Do not redesign every workspace's information architecture in this phase. Prioritize visual coherence and practical clarity.

Acceptance:
- no accidental light/day screens remain;
- text and controls remain legible over the darkest and brightest map backgrounds;
- no essential control disappears on 360px mobile;
- map and selection behavior remain unchanged;
- typecheck, tests and build pass, or pre-existing failures are documented.

### Phase 2 — Improve the existing Mapillary street imagery

Goal: turn the current one-image lookup into a more useful street-imagery workflow without claiming continuous coverage.

1. Inspect the installed MapillaryJS 4.1.2 usage and the currently supported Graph API fields/parameters. Verify exact names and response shapes before coding.
2. Inspect `src/services/mapillary.ts`, `src/map/mapillary-coverage.ts`, `StreetLevelViewer.tsx`, and the existing `openStreetLevel` call site in `MapView.tsx`.
3. Preserve the runtime-only token model. Do not persist tokens to localStorage, IndexedDB, logs, analytics, or server state.
4. Expand image lookup to return a small, bounded set of nearby candidate images if the API supports it. Sort/select by actual distance and supported metadata; do not invent metadata.
5. Where sequence identifiers and SDK methods are available, let the user move through the actual sequence. Do not implement fake previous/next controls that simply reload unrelated nearest images.
6. Show:
   - imagery provider and contributor attribution;
   - capture date/time if returned;
   - image age/context if calculable from a real capture timestamp;
   - sequence context when available;
   - an explicit “community-contributed imagery; may be outdated” notice.
7. Handle separately:
   - missing token;
   - invalid/unauthorized token;
   - rate limiting;
   - network failure;
   - no image coverage;
   - SDK load failure;
   - missing sequence metadata.
8. If no imagery exists, keep the map and a useful explanation visible.
9. Ensure the viewer is disposed on close/unmount and does not leak WebGL contexts.
10. Provide a reliable return-to-map action preserving exact map center, zoom, bearing, pitch, selected feature, route, filters and GPS state.

Acceptance:
- a user can open imagery from a map location;
- imagery is real and source-attributed;
- sequence navigation only appears when supported;
- empty coverage is honest and useful;
- the token remains runtime-only;
- return restores the same map context.

### Phase 3 — First-person 3D corridor technical prototype

Do not start a citywide photorealistic reconstruction. Build a bounded technical proof on a small corridor where the existing geometry is adequate.

Before adding dependencies:
1. inspect current MapLibre and browser rendering performance;
2. compare a lightweight Three.js overlay/scene with alternatives;
3. document bundle-size and mobile GPU implications;
4. prototype only the minimum camera, geometry and movement needed to validate feasibility.

Prototype requirements:
- real geographic scale;
- pedestrian camera height approximately 1.6–1.75m;
- mapped public streets and pedestrian ways as the movement domain;
- sidewalks and crossings only where geometry supports them;
- building footprints/heights derived from existing source data;
- collision boundaries that prevent walking through solid building masses;
- no arbitrary teleportation through buildings;
- no private-property/unauthorized-entry path guidance;
- WASD/arrow movement and mouse-look on desktop;
- discoverable touch-look and simple movement controls on mobile;
- a visible exit back to map;
- selected buildings/resources open their existing Night Map records;
- scene objects preserve geographic coordinates and source/provenance metadata;
- inferred geometry visibly labelled “Approximate reconstruction”;
- no GPS or live location sharing automatically enabled.

Fallback:
- if 3D cannot sustain acceptable performance, keep Street Imagery and a tilted 3D MapLibre view as available alternatives. Do not ship a broken first-person mode merely to satisfy a visual target.

### Phase 4 — Integrate real utility data into street mode

Only after the corridor renderer is stable:
- connect scene objects to existing place/resource/building records;
- show route cues and next decision points;
- show resource status only as supported by source data;
- display freshness and uncertainty;
- declutter distant/secondary markers;
- ensure urgent practical actions remain reachable;
- keep community content permission-gated and privacy-safe.

### Phase 5 — Verification and delivery

Run all available checks:
- typecheck;
- unit tests;
- production build;
- Playwright E2E;
- desktop screenshots at 1440px and 1280px;
- tablet at 768px;
- mobile at 390px and 360px;
- reduced-motion;
- keyboard-only;
- offline behavior;
- GPS denied/available/stale;
- Mapillary no-token/invalid-token/no-coverage/network-failure;
- map state preservation after opening/closing Street mode.

Report:
- exact files changed;
- exact commands run and their results;
- screenshots or preview URL if one truly exists;
- remaining failures;
- known limitations;
- next concrete milestone.

Do not say “done” if only docs changed. Do not claim the first-person city is implemented if only a mockup or technical prototype exists.

---

## 6. Required code-level guardrails

### Map and application state
- Do not unmount and recreate the main MapLibre map merely because a workspace or panel changes.
- Preserve the existing store as the authority for selected place, active layers, saved views and routes.
- If Street mode uses a separate renderer, define a small typed adapter for entry state and callbacks.
- Store the map camera state needed to restore the exact view.
- Do not add duplicate sources of truth for coordinates.

### Performance
- Lazy-load street imagery SDK and any 3D renderer.
- Do not create extra WebGL contexts while hidden.
- Dispose all Mapillary/Three.js/MapLibre resources on unmount.
- Cap geometry detail by distance/device capability.
- Use level of detail and culling.
- Pause rendering when hidden/backgrounded.
- Avoid large city-wide geometry bundles.
- Keep the standard map responsive on modest Android phones.

### Privacy and safety
- No public movement trails.
- No background location collection.
- No auto-enabled GPS.
- Live location sharing, if ever added, must be explicit, scoped, revocable and time-limited.
- Never expose exact sleeping locations.
- Do not surface building security weaknesses, alarm states, entry methods, or unauthorized access instructions.
- Do not label a street safe/unsafe based on lighting, calls, complaints, or unverified observations.

### Accessibility
- All icon-only controls need accessible names.
- Use visible focus indicators.
- Keyboard support for desktop movement and controls.
- Touch targets >=44px on mobile.
- Reduced motion must suppress nonessential movement/effects.
- Contrast must be tested, not eyeballed alone.
- Status cannot rely on color alone.

---

## 7. Concrete examples the implementation must support

### Example A — find water

User opens Night Map on a phone:
1. The app opens directly to the night map.
2. User taps “Water”.
3. The map filters to water resources and the nearby sheet lists them.
4. A result with unknown hours says “Hours not confirmed”; it does not say “Open”.
5. User taps Directions.
6. The route appears on the map. Street mode remains optional.

### Example B — inspect a building

1. User taps a building marker.
2. The dossier opens with parcel/address and source-backed chronology.
3. It distinguishes “Reported vacancy” from “Verified vacancy”.
4. A complaint is shown as a complaint, not proof of vacancy.
5. User taps “View from street”.
6. Street imagery opens if coverage exists. Otherwise the app says no imagery was found and offers return to map.
7. The original building selection remains selected after return.

### Example C — imagery gap

1. User opens Street Imagery on a block with no Mapillary coverage.
2. Show “No street-level imagery found near this location”.
3. Explain that Mapillary coverage is community-contributed and incomplete.
4. Offer “Return to map”.
5. Do not show a fake panorama or silently jump to a distant image.

### Example D — first-person reconstruction (future corridor prototype)

1. User enters from the map at a mapped public sidewalk.
2. Scene opens at pedestrian height and the same geographic location.
3. User walks along mapped pedestrian geometry.
4. A building is selectable and opens the existing dossier.
5. A route cue points to the next turn.
6. The UI says “Approximate reconstruction” where geometry is inferred.
7. User exits; the map returns at the exact original camera and selection.

### Example E — offline

1. User is offline.
2. The app explains which bundled records and saved notes remain available.
3. It does not imply Mapillary imagery can load without cached imagery.
4. It does not show a fake live status.
5. User can still use available local data and return to map.

---

## 8. Definition of done

The first deliverable is not a complete 3D San Francisco. It is a coherent, usable, visibly nocturnal Night Map whose existing functions still work, plus a significantly better and honest street-imagery workflow.

The first-person 3D corridor is a separate milestone and must prove performance and geometry quality before expansion.

The implementation is accepted only when:
- all screens belong to one permanent night design system;
- practical tasks remain faster than exploration;
- existing map/data/state behavior is preserved;
- real street imagery is clearly distinguished from reconstruction;
- no fake coverage, live data, or availability is shown;
- token/privacy constraints are preserved;
- the user can return to the same map state;
- automated checks and responsive QA results are reported honestly.

**The product principle:** Always night. Always useful. Never pretend. Immersion is optional.
