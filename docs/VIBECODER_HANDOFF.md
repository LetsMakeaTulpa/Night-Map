# SF Night Map — Vibecoder Handoff

**Purpose:** Continue the existing Night Map application without replacing working systems or inventing capabilities.

**Working repository:** [LetsMakeaTulpa/Night-Map](https://github.com/LetsMakeaTulpa/Night-Map)  
**Default branch:** `main`  
**Current implementation:** React 18 + TypeScript + Vite + MapLibre GL; IndexedDB local persistence; bundled San Francisco datasets; PWA/service worker; Vitest and Playwright.  
**Read first:** [README](../README.md), [ROADMAP](../ROADMAP.md), then the source files named below.

## 1. Product definition

Night Map is a **nighttime urban navigation, resource and community intelligence tool for San Francisco**. It is not a tourism guide, generic social network, or horror game.

The product hierarchy is:

1. **Practical tool:** help people orient themselves, find services and places, understand public-space access, and navigate the city after dark.
2. **Field guide:** provide grounded, sourced context for addresses, buildings, places and streets.
3. **Community layer:** allow people to contribute location-specific knowledge and communicate, with explicit privacy and abuse controls.
4. **Immersive presentation:** make the map feel like a navigable nighttime city, without compromising accuracy.

Primary audiences include local residents, people navigating the city at night, unhoused residents, nightlife and service workers, independent/DIY and counterculture communities, and urban explorers. Do not make the product queer-exclusive or reduce its audience to tourists.

## 2. Visual system

The visual direction is **near-black and deep forest green**, not blue/white.

Existing tokens in `src/styles/base.css` are the source of truth. Preserve the restrained palette:
- Background: near-black green.
- Panels: dark green-black with clear tonal separation.
- Borders: muted green, not bright outlines.
- Accent: restrained sage/leaf green.
- Text: warm off-white with legible secondary contrast.
- Keep amber only where it has a semantic purpose (warning, cost, evidence state); do not let it dominate.
- Avoid neon cyberpunk, generic blue dashboards, excessive glow, and decorative gradients.

The app is always presented as night. This is a UI/cartographic treatment, **not** permission to falsify image capture times, business hours, incident timestamps, or data freshness.

## 3. Universal address and POI dossier — highest product priority

Every address and every mapped point of interest must open a consistent, useful information card. Do not limit dossiers to the building registry.

Use the existing `Place` / `Resource` data model as the starting point. Inspect:
- `src/domain/types.ts`
- `src/domain/schemas.ts`
- `src/data/index.ts`
- `src/features/place/PlaceInspector.tsx`
- `src/features/buildings/BuildingDossier.tsx`
- `src/features/buildings/BuildingPhoto.tsx`
- `src/services/mapillary.ts`
- `src/services/kartaview.ts`

Extend rather than duplicate the canonical place identity. A single location may have multiple facets (building, business, resource, transit stop, public space, civic record, community contribution).

A dossier should support, when known:
- Name, full address, category/type, coordinates and coordinate precision.
- Short practical description and relevant access notes.
- Hours with source and last-checked date; never infer “open now” from missing or ambiguous hours.
- Cost, eligibility, ID/intake requirements and accessibility, each with source provenance.
- Current data age/freshness and a clear unknown/not-confirmed state.
- Relevant public records and a readable chronology.
- Photo gallery with source, creator/provider, capture date (if supplied), license/terms, attribution, retrieval date, and geographic match confidence.
- Related nearby places, routes, public-space context and user contributions.
- Report/correction actions that do not overwrite source records.

The dossier must still render when some fields are absent. Missing data is shown as unknown or not published, never fabricated.

## 4. Internet-sourced photographs

A useful photo should be available on every dossier where a lawful, relevant image can be found. Do not manufacture coverage or display a random stock image as if it depicts the address.

Prioritize sources in this order:
1. Exact address/building match with reliable geolocation.
2. Street-level imagery at the same frontage.
3. Nearby street-level imagery, clearly labelled as nearby and potentially showing another property.
4. A representative image of the named place/business, only when the match is defensible and labelled accurately.

Candidate integrations already present or suitable for investigation:
- KartaView (existing building photo component/service).
- Mapillary (existing street-level panel/service).
- Wikimedia Commons and other openly licensed repositories where location matching and license metadata are available.
- Official venue/provider imagery only where reuse terms permit it.

For each asset retain: source URL/provider, creator or account, license/terms, attribution text, capture/publication date if known, retrieval date, coordinate/address match method, match confidence, and whether remote embedding or local caching is permitted. Respect API terms, rate limits, hotlink rules, attribution and license requirements. Do not scrape behind logins, bypass restrictions, or rehost copyrighted images without permission.

If no usable photo exists, show a designed empty state such as **“No verified public photo found”** with a way to suggest a source. Never leave a broken image, and never silently substitute unrelated imagery.

## 5. Immersive first-person navigation

Add a first-person street mode as a navigation aid:
- Prefer real, attributed street-level imagery from Mapillary/KartaView when coverage exists.
- Show capture date, direction/heading and distance where available.
- Allow movement between nearby image nodes and return cleanly to the map.
- Keep the map route/position synchronized with the viewed street segment where data supports it.
- Where no imagery exists, offer a clearly labelled 3D street/building view as a fallback. Do **not** call generated or extruded geometry “Street View” or imply it is a photograph.
- Preserve map controls, location privacy and accessibility on mobile.

Existing entry points: `src/map/StreetLevelViewer.tsx`, `src/features/street/StreetPanel.tsx`, `src/services/mapillary.ts`, `src/services/kartaview.ts`, and `src/map/MapView.tsx`.

## 6. Abandoned / potentially vacant building intelligence

The current registry is built from DBI complaints, permits and notices of violation. It is a **record dossier, not an authoritative vacancy register**.

Maintain explicit evidence states:
- Unknown / insufficient evidence.
- One or more vacancy indicators.
- Multiple corroborating indicators.
- Officially documented vacancy (only when an authoritative source explicitly says so).
- Active renovation/redevelopment.
- Occupied/active where supported by current evidence.
- Demolished.
- Stale/outdated record.

Always show the records and dates that support a classification. A complaint, boarded-window observation, permit, or lack of business listing is not proof of vacancy. Never expose occupant identities, personal details, security weaknesses, or actionable trespass instructions. Do not map vulnerable people's sleeping locations.

## 7. Community contributions, messaging and files

The current app is deliberately local-first: notes, messages, saved places and reports are stored in IndexedDB on one device. They are **not** delivered to other users, synchronized, moderated or publicly visible.

The intended next-stage community layer includes:
- User-submitted location notes, updates, photos and files.
- Posts attached to a place/address or map coordinate.
- Private messages between users.
- User profiles with minimal public information.
- Block, mute, report and moderation workflows.
- User-controlled visibility and deletion.
- Timestamped incident/report records for accountability.

Do not pretend the existing local-only feature is already a multi-user service. A real community layer requires an explicit backend, authentication, authorization, data retention, moderation and abuse-response design before implementation.

For any future backend:
- Use opt-in location sharing; never covertly track users or expose live location histories.
- Timestamp user-submitted reports and preserve audit history without publishing private movement trails.
- Strip EXIF/GPS metadata from uploaded photos by default; disclose when location is deliberately attached to a post.
- Validate MIME type and file signatures, enforce size limits, use safe object storage, and prevent executable uploads.
- Enforce access control server-side, not just in the UI.
- Add report/block/moderation paths before public posting or messaging ships.
- Keep private messages private; do not expose message contents through map markers or public search.
- Document retention and deletion behavior.

Do not add Supabase or another server implicitly. Present a concrete backend proposal and migration plan before making a backend decision.

## 8. XORTRON RICO 4 onboard assistant

The desired assistant is a configurable research/navigation helper, not a replacement for sourced records.

Requirements:
- Provider/model adapter so the user can select XORTRON RICO 4 or another compatible model.
- Configurable endpoint and model identifier; provider-specific options kept out of UI logic.
- Context retrieval from the currently selected place, its sources, relevant public records, and map viewport.
- Answers distinguish sourced facts, inference and unknowns; link back to source records.
- No fabricated business hours, service availability, occupancy or safety claims.
- Do not embed API secrets in frontend source or commit credentials. Any server-side proxy requires the backend decision above; a user-supplied key must be handled with an explicit security warning and local-only controls.

## 9. Public data and source discipline

Preserve existing DataSF/Socrata pipelines and privacy filters. Existing datasets include DBI complaints, permits, notices of violation, 311 and other civic/resource sources. Every feed must show source, generated/retrieved timestamp and whether it is live, delayed or a snapshot.

Never:
- Present a nightly 311 snapshot as live.
- Present closed dispatched-call data as real-time emergency intelligence.
- Infer safety scores, crime risk or “safe routes.”
- Map encampments or person-level sensitive records.
- Infer camera locations or create surveillance layers.
- Treat building-record scores as occupancy facts.

OSM-derived data must retain required attribution and comply with ODbL/share-alike obligations.

## 10. Engineering constraints and current architecture

- Preserve the existing React + TypeScript + Vite + MapLibre architecture unless an evidenced technical reason justifies a change.
- Keep current data and domain rules in `src/domain` and `src/data`; avoid duplicating logic in UI components.
- Preserve IndexedDB behavior and PWA/offline support.
- Keep secrets out of Git and browser bundles.
- Do not replace existing tests with snapshots or mocks that merely assert the UI renders.
- Add unit tests for data transformations and privacy rules; add Playwright coverage for user-facing workflows on desktop and mobile.
- Keep source provenance visible in the interface.
- Run `npm ci`, `npm run typecheck`, `npm test`, `npm run build`, and `npm run test:e2e` before claiming completion.

## 11. Implementation order

1. **Repair reproducible build and CI.** The current main-branch Actions logs show `npm ci` failing because `package.json` lists `@dyad-sh/react-vite-component-tagger` while `package-lock.json` does not. The repair branch removes the unused Vite-only plugin and aligns CI with Node 22. Verify the branch workflow before merging.
2. **Audit the live UI and map interactions.** Record what works and what is incomplete; do not rebuild working systems.
3. **Complete universal dossiers.** Make every address/POI resolve to a consistent inspector.
4. **Add a provenance-aware media layer.** Build photo search/matching and attribution before populating every dossier.
5. **Refine first-person navigation.** Improve real imagery navigation and explicit 3D fallback.
6. **Improve data freshness and coverage.** Add freshness guards and source-specific coverage indicators.
7. **Specify community backend.** Produce a threat model, schema, permissions model, moderation plan and migration path before coding.
8. **Implement community and file workflows** only after that decision.
9. **Integrate XORTRON RICO 4** through a provider adapter with grounded retrieval.
10. **Verify, document and deploy.** Do not claim a feature is live until it is deployed and tested.

## 12. Definition of done

A change is complete only when:
- It works in the actual application, not just a mockup.
- It preserves existing map, data, local persistence and offline functionality.
- It has appropriate automated tests.
- It reports data provenance and uncertainty accurately.
- It works at desktop and mobile breakpoints.
- It does not create privacy, safety or licensing regressions.
- The README and roadmap describe the shipped state truthfully.

**First vertical slice to prioritize:** open Night Map → select any address or POI → inspect a consistent dossier → view a relevant, attributed image when available → inspect sourced records → enter first-person imagery mode where coverage exists → return to the map without losing position.
