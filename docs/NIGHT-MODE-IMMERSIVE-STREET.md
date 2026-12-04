# Night Map — Night Mode and Immersive Street Experience

**Status:** Product direction approved; implementation specification  
**Branch:** `design/frontend-hybrid-balanced`  
**Priority:** Tool and guide first; immersive exploration second  
**Visual rule:** Always night. No daylight mode.

## 1. Product rule

Night Map is a practical street-level instrument for navigating San Francisco, finding resources, understanding places, and communicating local knowledge. Immersion should make those tasks more spatially intuitive and memorable; it must never make them slower, less legible, or less truthful.

The city is always rendered at night. This is a deliberate visual identity, not a statement about actual time, opening hours, safety, or current conditions. Real-world facts retain their actual timestamps and source meaning.

The default remains the fast, information-rich map. Street mode is an optional view that can be entered from the map and exited in one action without losing map position, selected feature, filters, route, or GPS state.

## 2. What already exists in this repository

Do not rebuild these foundations:

- MapLibre map and existing map lifecycle in `src/map/MapView.tsx`.
- Rotatable map camera with pitch up to 78 degrees.
- Terrain displacement and 3D OpenStreetMap building extrusions.
- Satellite imagery layer.
- Mapillary coverage sequence lines and image points in `src/map/mapillary-coverage.ts`.
- Mapillary street-level viewer in `src/map/StreetLevelViewer.tsx`.
- Runtime-only user-supplied Mapillary token; it is not bundled or persisted.
- Building registry, resource records, map features, routes, GPS, saved places and offline foundations.

### Existing street-imagery limitation

The current Mapillary viewer is a modal that searches for one image within 80 metres of the map centre. It can display sequence controls, but Night Map does not yet provide a continuous pedestrian navigation model through a connected street network. Mapillary coverage is incomplete and its images may be old or captured in daylight.

Therefore the existing feature is a useful image viewer, not yet the immersive street mode described here.

## 3. Permanent night design system

### 3.1 Environment

The environment should feel like San Francisco after dark: deep blue-black sky, dark mineral building surfaces, warm sodium/amber streetlights, restrained storefront illumination, and occasional fog or coastal haze.

Avoid generic cyberpunk styling. No pervasive neon, animated scanlines, glitch overlays, fake rain, or decorative particle systems.

Suggested semantic palette (consolidate with the existing token migration; do not scatter literals):

| Role | Direction |
|---|---|
| Sky / deepest background | Blue-black charcoal |
| Street / pavement | Cool graphite with readable edge contrast |
| Building mass | Layered slate and muted blue-grey |
| Windows / streetlights | Warm amber, localized pools of light |
| Primary navigation / route | Teal |
| Resources / available services | Teal-green with icon and label |
| Community / local posts | Muted violet |
| Public records / neutral context | Cool blue |
| Urgent hazard | Restrained red-orange, never color alone |
| Text and controls | High-contrast warm white on opaque surfaces |

Night rendering must not make sidewalks, crossings, entrances, steps, ramps, or route lines disappear. The visual treatment must preserve spatial distinctions that matter for actual navigation.

### 3.2 Two independent lighting systems

1. **World lighting** controls the sky, streets, buildings, windows, streetlights, and atmospheric depth.
2. **Interface lighting** controls labels, buttons, resource symbols, warnings, focus rings, and data panels.

Interface lighting always wins. Labels and actionable information must remain legible over bright shop windows, dark alleys, fog, and imagery. Use opaque or sufficiently solid surfaces behind essential text. Never rely on color alone.

### 3.3 Imagery truthfulness

The world renderer is always nocturnal. Real Mapillary photographs are evidence and must retain their original appearance and capture context. Do not tint a daytime photograph to imply it was taken at night, and do not make altered imagery look like a current observation.

When source imagery was captured in daylight:
- Label it as a real street photograph and show its capture date when available.
- Keep it in an explicitly identified imagery panel or transition.
- Do not silently blend it into the night-rendered scene as if it were a live nighttime view.
- A future reconstruction may use the photograph as a geometric/texture reference, but must be labelled as reconstructed, not as a photograph.

## 4. Three spatial modes, one location

### Mode A — Map (default)

The existing MapLibre view remains the primary work surface:
- Fast pan, zoom, search, layers, filters, routes, GPS, selection and dossiers.
- Permanent night basemap styling.
- Existing 3D terrain/buildings remain available.
- Essential resource and navigation controls remain visible.
- The map is not forced into first-person perspective on launch.

### Mode B — Street imagery

An improved Mapillary-style mode:
- Search nearby image coverage and display available image sequences, not just a single nearest image.
- Let users move forward/backward along the same captured sequence where the API and sequence data permit.
- Show image capture date, contributor/source attribution, and imagery age when available.
- Provide an obvious return-to-map control.
- Show a useful empty state when no imagery exists; never imply continuous coverage.
- Keep the Mapillary token runtime-only unless a later secure account-backed credential flow is explicitly designed.

This mode shows what the camera actually captured. It does not pretend to be a continuous 3D world.

### Mode C — Walkable 3D street (progressive capability)

A human-eye-level environment built on real geographic geometry:
- Pedestrian-height camera, approximately 1.6–1.75 m above the local ground plane.
- Movement constrained to mapped public pedestrian surfaces: sidewalks, pedestrian paths, plazas and crossings where the data supports them.
- Actual geographic scale and orientation; no arbitrary miniature-city scale.
- Building footprints and available height data drive the surrounding massing.
- Terrain and street grades are respected where elevation data is adequate.
- Intersections, curb cuts, stairs, ramps, crossings and passages are represented only when supported by data; missing details remain visibly approximate.
- Click/tap a building, resource, board or map feature to open its normal Night Map record.
- Return to the exact map camera/location and selection state.

This mode is not a promise of photorealistic coverage across all of San Francisco. Begin with a bounded corridor and expand as geometry, performance, and source quality allow.

## 5. Navigation and interaction

### Entry and exit

- Add a clearly labelled `Street` action beside existing map controls.
- Street mode opens at the current map coordinate and bearing.
- If no precise user location is available, use the map centre and say so.
- Exiting restores the previous map camera, zoom, bearing, pitch, selection, route and active filters.
- Never start GPS tracking automatically.

### Movement

Desktop:
- WASD or arrow keys to move.
- Mouse drag to look around.
- Shift for a controlled faster walk only if it remains comfortable and does not skip important map context.
- Escape exits or opens a small mode menu; it must not silently discard state.

Mobile:
- Touch-drag to look.
- Simple on-screen directional controls or a clearly discoverable joystick.
- Optional device-orientation look only after explicit permission.
- No continuous location broadcast or motion sensor use by default.
- Keep a one-tap route back to the normal map.

### Practical information overlays

The street scene is not a game HUD. Context should appear only when useful:
- Nearby food, water, bathrooms, charging, Wi-Fi, medical and other services.
- Route direction and next decision point.
- Selected building or place details.
- Community board/beacon markers subject to access rules.
- GPS accuracy and offline state.
- Source freshness and uncertainty.

Use distance-aware decluttering. Essential navigation and urgent notices outrank decorative or optional community markers. Tapping a marker opens the same data card used in map mode.

### Tool-first hierarchy

At every viewport:
1. Search and essential resources remain reachable.
2. Route and location controls remain obvious.
3. Selected-place information is readable.
4. Street-mode controls are secondary.
5. Ambient effects are lowest priority and can be reduced.

No animation may delay a user action. Respect reduced-motion preferences and provide a low-effects setting.

## 6. Technical architecture

### Preserve MapLibre as geographic authority

MapLibre remains the source of truth for coordinates, map state, layers, feature selection and route context. Do not replace the existing map or fork the application into two unrelated location systems.

### Add a street-mode rendering boundary

Implement street mode as a separately mounted rendering surface with an explicit adapter to the existing map state. The adapter should receive:
- Entry longitude/latitude.
- Heading and map camera context.
- Selected feature identifier, if any.
- Active route and relevant map filters.
- Callbacks to select a feature, open its dossier, and return to map mode.

The street renderer must not mutate or recreate the primary MapLibre instance. Preserve the existing map beneath/alongside it so return is deterministic.

### Geometry pipeline

Use the existing OpenStreetMap-derived street/building data as the first geometry source. A staged local scene can be built from:
- Street centerlines and pedestrian ways.
- Sidewalk geometry where available; otherwise conservative inferred corridors clearly marked approximate.
- Building footprints and height tags/estimates already used by the current extrusion layer.
- Terrain/elevation tiles already in the project.
- Crossings, steps, ramps, paths and entrances only where mapped or separately verified.

A local metric coordinate frame should be derived from the active geographic area for rendering. Keep original geographic coordinates attached to every scene object so picking and map synchronization remain accurate.

Three.js or an equivalent WebGL scene layer is a candidate for the first-person renderer. Evaluate it against mobile performance before committing to a dependency. Do not add a heavy 3D engine until a minimal corridor prototype proves the camera, geometry, input and memory budget.

### Street imagery integration

Refactor the current `StreetLevelViewer` capability into a sequence-aware street imagery surface:
- Reuse the current runtime-only token behavior.
- Query image and sequence metadata supported by the current Mapillary API.
- Present sequence navigation where data exists.
- Handle expired/invalid token, network failure, rate limit, no coverage and stale imagery separately.
- Keep attribution and provider terms visible.
- Do not proxy user credentials through an untrusted service or commit tokens.

Mapillary imagery remains optional; the map and reconstructed street corridor must remain useful without a token.

### Data confidence

Every scene element should have a provenance class:
- Measured/source geometry.
- Source-derived estimate.
- Inferred approximation.
- Community-reported observation.
- Unknown/not represented.

Do not turn missing geometry into a claim that a path, entrance or accessible route exists. The street scene must never be the sole source for accessibility, safety or service availability.

## 7. Build sequence

### Phase 1 — Night-first visual pass

- Consolidate the current CSS palette into night-first semantic tokens.
- Restyle the MapLibre basemap at night without changing underlying data.
- Ensure labels, route lines, resources, building outlines and controls remain readable.
- Apply the same night identity to panels, cards, menus, dialogs, empty states and loading states.
- Add visual regression checks for contrast and layer distinction.
- No first-person engine work in this phase.

### Phase 2 — Improve the existing street imagery feature

- Replace the one-image-only interaction with sequence-aware navigation.
- Display capture date/age and attribution.
- Improve no-coverage and token/network error states.
- Add a compact split/overlay transition from map to street imagery.
- Preserve the user's map location and state on return.

### Phase 3 — First walkable corridor prototype

- Select a small, bounded corridor with good OSM geometry and existing building data.
- Generate street/building geometry at real scale.
- Add pedestrian-height camera, collision/sidewalk constraints, look and move controls.
- Add only essential resource/building selection overlays.
- Test on low- and mid-range Android devices, not only desktop.
- Add a visible `Approximate reconstruction` label wherever geometry is inferred.

### Phase 4 — Connect the city information layer

- Bind scene objects to existing building dossiers, resource records, routes and map features.
- Add location-specific community information only when real backend permissions exist.
- Make route transitions and return-to-map state reliable.
- Keep all personal movement private unless a user explicitly shares a specific location.

### Phase 5 — Expand carefully

- Expand corridors based on actual geometry coverage and measured performance.
- Add photogrammetry or higher-fidelity building models only where they materially improve navigation or place understanding.
- Add historical reconstructions only as a separate, clearly dated layer—not as the default operational scene.
- Keep offline packages bounded and user-selected; do not preload a city-sized 3D world.

## 8. Performance and accessibility guardrails

- Map mode must remain fast on modest phones.
- Street mode must be optional, lazy-loaded and disposable without losing map state.
- Cap geometry detail by distance and device capability.
- Use level-of-detail and frustum culling; avoid rendering distant facade detail.
- Avoid continuous ambient animation when nothing meaningful changes.
- Pause or reduce rendering when the mode is hidden or the page is backgrounded.
- Provide reduced-motion and low-effects behavior.
- Keep text at readable sizes and touch targets at least 44px.
- Support keyboard navigation and visible focus.
- Show loading progress and a clear fallback instead of a blank canvas.
- Do not require a Mapillary token to use the map or walkable reconstruction.

## 9. Safety, privacy and factuality

- Never expose exact sleeping locations or private movement trails.
- Live location sharing remains explicit, scoped, revocable and time-limited.
- A user's movement through Street mode is not automatically logged or published.
- Public building records and community reports must retain source and uncertainty labels.
- Do not reveal building security weaknesses, entry methods, alarm details or unauthorized access routes.
- Do not label places safe/unsafe based on calls, complaints, lighting, or unverified reports.
- Nighttime appearance is aesthetic, not a risk assessment.
- Resource availability, opening hours and service conditions always come from their actual sources and timestamps.

## 10. Acceptance criteria

The direction is implemented correctly when:
- Every Night Map screen and map style is visually nocturnal; no daylight theme toggle exists.
- The conventional map remains the default and is still the fastest way to find practical resources.
- A user can enter Street mode from a selected map location and return without losing state.
- Existing Mapillary coverage and token privacy are preserved.
- Street imagery shows sequence/capture context and never pretends to be live or continuous.
- The first 3D corridor uses real geographic scale and a pedestrian-height camera.
- Inferred or missing geometry is disclosed rather than presented as surveyed fact.
- Building and resource records open from street mode using existing data.
- Street mode can be exited immediately and does not auto-enable GPS or location sharing.
- Essential controls and text remain legible against the darkest and brightest scene areas.
- The feature degrades gracefully on phones that cannot sustain 3D rendering.
- No decorative effect outranks a practical task.

---

**Product principle:** Night Map is a tool and guide first, entertainment second. The city is always night; the information is always honest; immersion is always optional.

## 11. Repository-specific implementation correction and handoff

The current repository already has a MapLibre style named `Night Map — nocturne`, a dark semantic map palette, terrain and building layers, Mapillary coverage tiles, and a MapillaryJS viewer. The viewer currently searches for one image within 80 metres of the supplied coordinate and mounts the SDK. It is not yet a complete sequence-aware pedestrian navigation system. The implementation must inspect the exact installed API/SDK version before adding sequence queries or navigation methods.

The global application CSS also already uses dark tokens, but its token names and values are not identical to the earlier design palette. Reconcile the existing tokens and map theme deliberately; do not create two competing palettes or perform blind global replacements.

See [IMPLEMENTATION-HANDOFF-NIGHT-FIRST.md](IMPLEMENTATION-HANDOFF-NIGHT-FIRST.md) for the detailed coding-agent prompt, phased code instructions, desktop/mobile/street mockups, examples, preservation requirements, and acceptance tests.

Mockups:
- [Desktop Explore](mockups/night-map-desktop.svg)
- [Mobile Explore](mockups/night-map-mobile.svg)
- [First-person street mode](mockups/night-map-street-mode.svg)

These are proposed visual references, not screenshots of a working implementation.
