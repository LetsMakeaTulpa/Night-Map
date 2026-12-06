# Night Map — current execution plan

## Objective
Move the existing San Francisco nighttime map toward the agreed product direction without replacing working infrastructure.

## Current state
- Existing React + TypeScript + Vite + MapLibre application is the implementation base.
- Current map, resources, civic feeds, building dossiers, local fieldnotes, routing and PWA are established.
- Current notes/messages/reports are local to one device; there is no shared backend or real multi-user delivery.
- A current product and implementation handoff is in [docs/VIBECODER_HANDOFF.md](docs/VIBECODER_HANDOFF.md).

## Phase 1 — Restore reproducible builds
**Status:** repair committed to branch; waiting for GitHub Actions verification.
- Remove the unused Vite component-tagger dependency that is missing from the lockfile.
- Use Node 22 in CI and scheduled workflows.
- Run all validation on pushed branches.
- Confirm clean install, typecheck, unit tests, data validation and production build.

## Phase 2 — Universal place dossiers and photographs
**Status:** not yet complete.
- Audit the existing PlaceInspector and BuildingDossier.
- Ensure every address/POI has a consistent dossier, with graceful unknown states.
- Build a provenance-aware image layer; exact matches first, nearby imagery clearly labelled.
- Never fabricate an image or imply a neighbouring building is the selected address.

## Phase 3 — First-person street navigation
**Status:** partial foundation exists.
- Extend Mapillary/KartaView navigation and keep map position synchronized.
- Label 3D fallback as 3D, not photographic Street View.
- Verify mobile controls and return-to-map behavior.

## Phase 4 — Community backend decision
**Status:** not started; architecture decision required.
- Existing local-only messages and notes must not be represented as shared messaging.
- Specify authentication, permissions, opt-in location, privacy, abuse reporting, moderation, file handling and retention before adding a backend.

## Phase 5 — XORTRON RICO 4 assistant
**Status:** not started.
- Design a configurable model/provider adapter with grounded retrieval and source links.
- Never commit secrets or expose provider keys in a public frontend bundle.

## Completion criteria
Run `npm ci`, `npm run typecheck`, `npm test`, `npm run build` and `npm run test:e2e`; verify desktop/mobile behavior and update README/ROADMAP to match the shipped state.
