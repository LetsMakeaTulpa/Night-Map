# Night Map — Frontend Redesign Specification

**Status:** Approved design direction; implementation plan  
**Target branch:** `design/frontend-hybrid-balanced`  
**Base:** `main` at `6d0939e66640831120579fd26432d9669e5a7059`  
**Direction:** Hybrid urban instrument  
**Information density:** Balanced  
**Primary experience:** Map-first, task-oriented, mobile-first  
**Audience:** Unhoused San Franciscans, people navigating the city outside conventional systems, urbex and DIY communities, mutual-aid networks, activists, and local counterculture communities.

---

## 1. Product promise

Night Map is a private, community-oriented San Francisco map and information network that helps people **find what they need, understand their surroundings, connect with others, and share useful local knowledge**.

It is not a tourist guide, government portal, academic atlas, scholarly archive, or generic social network.

The interface must make four things immediately legible:

1. **Find something useful:** food, water, bathrooms, showers, charging, Wi-Fi, services, medical care, and harm reduction.
2. **Understand a place:** resources, building information, public conditions, access details, freshness, and community observations.
3. **Connect:** private messages, location boards, groups, beacons, mutual aid, and exchanges.
4. **Keep personal tools and knowledge:** saved places, notes, custom maps, files, and offline information.

The map remains the spatial context across the product. The interface should organize features around user tasks, not around data engineering concepts.

## 2. Visual system

### 2.1 Design character

A restrained, atmospheric urban instrument with the character of a private underground network.

- Dark, calm, legible surfaces; not pure black.
- Muted accent colors with clear semantic meaning.
- Map remains the visual anchor.
- Compact, precise controls with generous touch targets.
- Strong typography hierarchy; no tiny all-caps as the only way to distinguish controls.
- Minimal decoration. No gratuitous neon, glitch effects, scanlines, animated noise, or cyberpunk clichés.
- Motion only when it communicates a real state change, update, location, message, or map interaction.
- All nonessential animation and stronger accent treatments must be suppressible.

### 2.2 Core palette

Use CSS custom properties in one token section; do not scatter literal colors through components.

| Token | Value | Purpose |
|---|---|---|
| `--nm-bg` | `#101619` | App background |
| `--nm-surface` | `#182126` | Main panels |
| `--nm-surface-raised` | `#202B30` | Cards, menus |
| `--nm-surface-hover` | `#29373D` | Hover/pressed surfaces |
| `--nm-line` | `#34434A` | Borders and dividers |
| `--nm-text` | `#E7ECEB` | Primary text |
| `--nm-text-secondary` | `#B2BFBE` | Supporting text |
| `--nm-text-muted` | `#82918F` | Tertiary text |
| `--nm-amber` | `#D9A45E` | Primary action / attention |
| `--nm-teal` | `#65C9C0` | Resources / available states |
| `--nm-violet` | `#A58AD2` | Community / social |
| `--nm-red` | `#D98B7A` | Danger / urgent warning |
| `--nm-blue` | `#83AFCB` | Public information / neutral data |

Color is never the only status indicator. Pair it with a label, icon, or shape. Preserve current contrast and map-layer distinctions where those are already more accessible.

### 2.3 Typography

Retain the existing bundled IBM Plex Sans for interface text. Use Newsreader only for occasional large editorial-style screen titles if it improves hierarchy; never use it for dense operational content. Default interface text should be 14–16px, secondary text no smaller than 12px, and touch labels comfortably readable. Use tabular numerals for counts, dates, and distances.

### 2.4 Shape, spacing, and controls

- 8px base spacing scale.
- 8–12px control radius; 14–18px card radius.
- Borders over heavy shadows; reserve elevation for overlays.
- Buttons: minimum 40px desktop and 44px mobile.
- Icon-only controls require accessible names and visible tooltips on desktop.
- Use a consistent icon family. Existing PathIcon can remain during migration; introduce a coherent icon map rather than mixing arbitrary glyphs.
- Focus rings must be visible against every dark surface.
- Reduced-motion preference must be honored.

### 2.5 Density

Balanced means:
- Show the most useful 4–8 choices first.
- Keep advanced filters and secondary actions one interaction away.
- Show freshness, access conditions, and confidence without overwhelming the card.
- Avoid giant hero panels that push the map or useful results below the fold.
- Prefer progressive disclosure over hiding essential information.

## 3. Information architecture

### Primary destinations

Use six primary destinations. These are task categories, not a one-to-one mapping to every existing React workspace.

1. **Explore** — central map, search, nearby places, layers, saved views, routes.
2. **Survive** — food, water, bathrooms, showers, laundry, shelter, medical, harm reduction, clothing, charging, Wi-Fi, and other practical services.
3. **Buildings** — abandoned/vacant/derelict building registry and parcel dossiers.
4. **Community** — location boards, groups, beacons, exchanges, mutual aid, lost-and-found.
5. **Messages** — private communications and message requests.
6. **RICO 4** — future integrated assistant; until the service exists, show no fake chat or pretend AI capability.

Secondary destinations available through a compact More menu or profile:
- My Map / Collections (existing local collections and saved routes)
- My Notes (existing private fieldnotes)
- Uploads / Library (existing library first; full custom GIS import is a later capability)
- Routes (can also be launched from Explore)
- Review / Moderation (contributor and moderator roles only)
- Settings, privacy, account, offline storage, and accessibility.

### Legacy surface mapping

| Existing workspace or concept | New treatment |
|---|---|
| Nearby | Explore results |
| Map | Explore |
| Buildings | Buildings; preserve current registry |
| Messages | Messages; clearly label current local-only behavior until server delivery exists |
| Field map / Fieldnotes | My Notes; private by default |
| Routes | Route planner inside Explore plus secondary shortcut |
| Library | My Map / Collections and saved items; retain export |
| Atlas | Remove as a primary destination. Reuse useful guides/collections as practical neighborhood and resource collections where appropriate. |
| History layer / historic features | Remove from default presets and primary navigation. Do not delete underlying data in this redesign. |
| Research leads / archives / research language | Remove academic framing. Rename user-facing concepts to practical terms such as Location tip, Place note, or Local information. |
| Sources / disclosures | Keep essential provenance and limitations inside relevant record details under “Information source” and “Last checked”; do not expose a scholarly research workspace. |
| Review | Keep as a protected moderation/contributor workflow, not a public-facing primary tab. |
| CCTV / Radio | Do not present as working feeds. Move accurate limitations and lawful public-information links into an optional Public information area; never fake a live player. |

Do not delete legacy data, storage keys, routes, or modules as part of the first visual pass. Hide, relabel, and migrate in small reversible steps. Preserve backward compatibility for saved collections and deep links.

## 4. Desktop layout specification

Target viewport: 1280px and wider. Support 1024px without forcing a three-panel squeeze.

### 4.1 Main Explore shell

Three zones:

- **Left rail:** 64–72px, fixed. Brand mark at top; six destination icons; More and Profile at bottom. Expanded labels on hover/focus or optional expanded mode.
- **Map canvas:** flexible center, minimum 480px. Persistent map, search control, compact map actions, layer controls, GPS/online state.
- **Context panel:** 360–420px, collapsible. Displays current task or selected place/building. It must not permanently obscure the map.

At 1024–1279px, collapse the context panel to a drawer or overlay rather than squeezing the map. Keep map usable.

### 4.2 Top map controls

- Search field with clear placeholder: “Find a place, service, or address”.
- Quick filters: Nearby, Open now (only where source data supports it), Free, Verified recently.
- Layers button opens a categorized layer drawer.
- GPS state and accuracy indicator.
- Online/offline state.
- Map style, 3D, compass, and locate controls grouped together.
- Avoid stacking more than two rows of controls over the map.

### 4.3 Context panel behavior

- No selection: show Explore quick actions, nearby results, recent community updates if available, and saved places.
- Place selected: show name, category, address, availability/eligibility, freshness, directions, save, share, and “Report an update”.
- Building selected: open the parcel dossier with status and evidence distinctions.
- Community location selected: show its board and latest posts subject to access permissions.
- Panel close returns to the same map state and viewport.

## 5. Mobile layout specification

Target: 360–430px wide phones, portrait first; landscape remains usable.

### 5.1 Map shell

- Map fills the viewport behind overlays.
- Top safe-area row: compact wordmark, connection/offline status, profile/menu.
- Search bar below or integrated into top row; never cover critical map controls.
- Floating controls on right edge: locate, compass, layers, 2D/3D.
- Bottom navigation: Explore, Survive, Buildings, Community, Messages. RICO 4 is available through More/assistant affordance until the integration exists.
- Draggable bottom sheet with collapsed, peek, and expanded states; preserve the existing sheet gesture and state behavior.
- Selected-place cards open in the sheet, not a second modal stacked on top.
- Keep a clear one-tap route back to the map.

### 5.2 Mobile interaction requirements

- 44px minimum touch target; preferably 48px for primary actions.
- Bottom navigation labels remain visible; do not rely on icon recognition alone.
- Respect device safe areas.
- No horizontal scrolling for core screens.
- Sticky action row for important place actions when the details sheet is expanded.
- Search and survival shortcuts available with one hand.
- Do not auto-start GPS tracking. Location access must be explicit and revocable.
- Offline indicator must explain what remains available, not just show a disconnected icon.

## 6. Screen specifications

### 6.1 Explore

Purpose: find a location or understand nearby options quickly.

Default content:
- Map, search, quick filters, current location/accuracy.
- Quick actions: Food, Water, Bathrooms, Charging, Wi-Fi, Medical.
- Nearby results with distance, open/availability state only when supported, source freshness, and access conditions.
- Map layers grouped by purpose: Essentials, Resources, Buildings, Public information, Community, My data.
- Preserve existing saved views, category filters, routes, clustering, 3D, terrain, and map selection behavior.

### 6.2 Survive

Purpose: find practical resources without learning the map system.

First screen: “What do you need?” with large category tiles:
- Food and meals
- Drinking water
- Bathrooms
- Showers and laundry
- Shelter and drop-in services
- Medical and wound care
- Harm reduction
- Charging and power
- Free Wi-Fi and computers
- Clothing and supplies
- Mail, phone, and device access
- Legal and benefits help

Filters: Nearby, Free, Open now (only if hours are reliable), Walk-in, No appointment, ID requirements (only if explicitly sourced), Accessibility, Verified recently.

Each result must show:
- Name and exact address/position
- Distance
- Service summary
- Cost and eligibility/access requirements when known
- Hours and current status only when supported by reliable data
- “Not confirmed” where data is missing
- Last checked / source age
- Directions and save actions

Never infer “open”, “free”, “no ID”, “available”, or eligibility from missing source data.

### 6.3 Buildings

Purpose: inspect the building registry as a practical urban information tool.

List and map views with:
- Search by address, parcel/block-lot, neighborhood.
- Filters: potential vacancy, reported vacancy, verified vacancy, boarded, derelict, under construction, demolition activity, unknown.
- Status is always tied to the evidence and source; complaints alone do not prove vacancy.
- Dossier: address, parcel ID, status classification, latest update, source counts, chronological records, permits/notices/complaints, community observations, photos, confidence and conflicting evidence.
- Distinguish municipal records from user reports.
- Do not display security weaknesses, entry methods, alarm status, or instructions for unauthorized access.

### 6.4 Community

Purpose: discover and participate in local, location-based community knowledge.

Sections:
- Nearby boards
- Following / saved locations
- Groups
- Beacons / announcements
- Free exchange (offered / wanted / claimed)
- Lost and found
- Mutual-aid notices

Board preview shows location, latest post, timestamp, contributor status, and access level. Provide clear report/block/mute controls. Do not expose a person's live location or sleeping location by default.

### 6.5 Messages

Purpose: private person-to-person communication.

Design:
- Conversation list with request inbox, unread state, and muted/blocked states.
- Conversation view with readable timestamps and attachment controls.
- Location attachment is opt-in and clearly previewed before sending.
- Message privacy, retention, and server-delivery status must be truthful.
- Current implementation is self-addressed, device-local notes locked to a fresh GPS fix; do not label it as shared messaging. Keep this capability under My Notes / private location notes until real server-side messaging is implemented.

### 6.6 RICO 4

Future assistant surface:
- Natural-language search over authorized map and record data.
- Help find resources and explain building dossier status.
- Analyze user-selected uploaded files.
- Generate a saved map view from a supported imported dataset.
- Summarize community boards only where the user has permission.
- Always show source records, freshness, and uncertainty for factual answers.
- No unrestricted access to private messages, account movement, or security logs.
- Until connected to a real model and tool backend, show a clearly marked “Not connected yet” state or omit the destination. Never ship a pretend assistant.

### 6.7 My Map / Library / Notes

- Keep local collections, saved routes, saved places, and private notes.
- Separate private personal content from content intended for community publication.
- Upload/import is a staged later feature; do not imply all formats are supported until validation and preview workflows exist.
- Preserve export and local storage behavior.
- Explain which data stays on this device and which data is transmitted.

## 7. Shared component system

Build/reuse shared React components before rewriting entire workspaces:

- `AppShell`, `PrimaryNav`, `MobileBottomNav`
- `MapToolbar`, `SearchCommand`, `QuickFilterBar`, `LayerDrawer`
- `BottomSheet`, `ContextPanel`, `PlaceCard`, `BuildingCard`
- `ResourceCategoryGrid`, `ResourceFilters`, `ResourceResultRow`
- `FreshnessLabel`, `AccessRequirements`, `VerificationState`
- `CommunityBoardCard`, `BeaconCard`, `ExchangeItemCard`
- `EmptyState`, `OfflineNotice`, `PermissionNotice`, `ErrorState`
- `MoreMenu`, `ProfileMenu`, `SettingsPanel`

Create tokens and reusable CSS primitives first. Do not introduce a large component library solely for this redesign; the existing React/Vite/CSS architecture is sufficient.

## 8. Existing repository constraints and preservation map

Current stack and entry points:
- React 18 + TypeScript + Vite.
- MapLibre map engine in `src/map/MapView`.
- App shell in `src/features/shell/AppShell.tsx`.
- State and persistence in `src/state/store` and associated storage modules.
- Dataset and selectors in `src/data` and `src/state/selectors`.
- Global styles in `src/styles/base.css`; building styles in `src/styles/buildings.css`.
- Existing workspaces: discovery, buildings, messages, fieldnotes, routes, library, atlas, feeds, review, settings.
- Existing unit and Playwright test suites.

Preserve:
- MapLibre map instance and map lifecycle.
- GPS lock behavior and truthful accuracy state.
- Search, selection, deep links, clustering, map filters, saved views.
- 3D terrain/building rendering, tilt/rotation, satellite and street imagery controls.
- Building registry and dossier logic.
- Resource data, source/age metadata, cost/friction disclosures, unknown states.
- Walking routes and saved routes.
- IndexedDB persistence, offline shell, cached resources, local notes, saved places, collections.
- Report/review change log and non-destructive correction model.
- Current privacy boundaries around local-only notes and location-locked messages.
- All data validation rules and existing test coverage.

Do not:
- Replace MapLibre or rebuild the app from scratch.
- Delete datasets or persistence keys during visual redesign.
- turn local-only messages into a false claim of private network messaging.
- claim RICO, community groups, public posting, beacons, or file imports work until their backend and flows exist.
- publish personal movement histories or exact sleeping locations.
- convert complaints, calls, or 311 reports into a simplistic safe/unsafe score.
- break the map foundation to make a visual mock look complete.

## 9. Implementation sequence

### Phase 0 — Baseline and safety
1. Work only on `design/frontend-hybrid-balanced`; never commit redesign changes directly to `main`.
2. Capture current desktop and mobile screenshots and record current behavior.
3. Run `npm ci`, `npm run typecheck`, `npm test`, `npm run build`, and Playwright suite where browser dependencies are available.
4. Record baseline failures before changes; do not attribute pre-existing failures to the redesign.
5. Inventory all user-facing labels and legacy routes, especially Atlas/history/research language.

### Phase 1 — Design tokens and shell
1. Add centralized Night Map CSS tokens and typography/spacing rules.
2. Refine desktop shell to left rail + map + collapsible context panel.
3. Refine mobile shell to map + compact top controls + labeled bottom navigation + draggable sheet.
4. Keep current map mounted while panels/workspaces change.
5. Keep keyboard navigation, Escape handling, command palette, focus visibility, and screen-reader labels.

### Phase 2 — Explore and Survive
1. Make Explore the default and rename Nearby to Explore in the UI.
2. Add task-oriented quick filters without changing underlying selectors.
3. Build Survive category landing screen using existing resource records and discovery components.
4. Improve result rows, freshness, access requirements, and empty/offline states.
5. Keep unknown and unverified states explicit.

### Phase 3 — Buildings and personal tools
1. Apply shared card/detail patterns to Buildings and Building Dossier.
2. Make My Notes, My Map, routes, and Library consistent with the new design system.
3. Rename user-facing research terminology to practical local-information terminology.
4. Remove Atlas and History from primary navigation and default map presets; retain underlying data and provide a migration path for existing saved views.

### Phase 4 — Community-ready surfaces
1. Design Community and Messages screens with explicit “not connected”/local-only states.
2. Reuse existing local review and report mechanisms only where they genuinely apply.
3. Do not fabricate shared messages, user presence, groups, or beacons.
4. Define backend contracts separately before enabling community publishing.

### Phase 5 — QA and release
1. Run unit, typecheck, production build, and Playwright tests.
2. Test at 360x800, 390x844, 430x932, 1024x768, 1280x800, and 1440x900.
3. Test keyboard-only navigation, reduced motion, focus states, screen reader labels, offline state, GPS denied/low accuracy, slow loading, empty data, and stale records.
4. Confirm saved places, collections, notes, routes, and deep links survive the redesign.
5. Review all user-facing copy for academic, tourism, institutional, or misleading “live” language.

## 10. Acceptance criteria

The redesign is ready for review when:

- A first-time user can identify the six primary destinations without explanation.
- A user can reach food, water, bathrooms, charging, Wi-Fi, and medical resources in one tap from the main experience.
- The map remains visible and usable while opening a task panel.
- Desktop uses the map as the dominant surface without panel overlap.
- Mobile controls are reachable one-handed and have visible text labels.
- Every resource result communicates distance, known access conditions, and data freshness.
- Unknown availability is never presented as confirmed.
- Building status is evidence-qualified and does not imply that a complaint proves vacancy.
- Local-only private notes are not misrepresented as shared messaging.
- No user movement history or sensitive location is exposed by default.
- Existing map, registry, routing, offline, and persistence behavior remains functional.
- Academic framing is absent from navigation, headings, labels, presets, and onboarding.
- No placeholder is presented as a working backend feature.

## 11. First implementation ticket breakdown

1. `design: add Night Map visual tokens and component primitives`
2. `design: refactor AppShell desktop navigation and context panel`
3. `design: refine mobile navigation and bottom-sheet behavior`
4. `design: create task-oriented Explore quick actions`
5. `design: create Survive resource landing and result cards`
6. `design: unify Building list and dossier presentation`
7. `design: rename private fieldnotes to My Notes and remove research terminology`
8. `design: move Atlas/history surfaces out of primary navigation without deleting data`
9. `design: create honest Community and Messages preview states`
10. `test: add responsive and preservation coverage for redesigned shell`

---

**Implementation rule:** change presentation and navigation in small, reviewable increments. The existing map, data, and offline foundations are assets to protect—not disposable scaffolding.

## 12. Night-first visual and immersive street experience

The product is **always night**. This is a permanent visual identity, not a day/night toggle and not a claim about actual local time or operating conditions. All map styles, 3D scenes, interface surfaces, previews, and empty states must belong to the same nocturnal visual system. Operational data (hours, closures, transit, resource availability, observation timestamps) must remain factual and must never be altered to fit the atmosphere.

The immersive experience is secondary to the tool. It must never obstruct quick access to food, water, bathrooms, medical care, routes, messages, or other practical tasks. The conventional map remains the fast default and the authoritative navigation surface.

See [NIGHT-MODE-IMMERSIVE-STREET.md](NIGHT-MODE-IMMERSIVE-STREET.md) for the product rules, existing capability inventory, street-mode interaction model, technical architecture, staged implementation, and acceptance tests.

## 12. Night-first visual references and coding handoff

The permanent-night and immersive street direction is now expanded in the following companion files:

- [Night mode and immersive street specification](NIGHT-MODE-IMMERSIVE-STREET.md)
- [Detailed coding-agent implementation handoff](IMPLEMENTATION-HANDOFF-NIGHT-FIRST.md)
- [Desktop Explore mockup](mockups/night-map-desktop.svg)
- [Mobile Explore mockup](mockups/night-map-mobile.svg)
- [First-person street mode mockup](mockups/night-map-street-mode.svg)

Important repository correction: the existing MapLibre style is already named `Night Map — nocturne` and uses a dark basemap palette. The redesign must harmonize the application shell and workspaces with this existing map, not rebuild the basemap or replace MapLibre. The existing Mapillary viewer currently searches for one nearby image; sequence-aware navigation must be verified against the actual API/SDK before implementation.

The SVGs are directional mockups, not screenshots or claims of implemented functionality. The coding handoff defines the required baseline audit, staged implementation, preservation rules, concrete examples, and test gates.
