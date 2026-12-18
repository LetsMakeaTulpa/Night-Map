# Findings — release-readiness audit, 2026-12-18

- The active application is `LetsMakeaTulpa/Night-Map`. The similarly named `Night_Map` repository is a separate minimal placeholder. No repository migration is in scope.
- The application is React 18 + TypeScript + Vite + MapLibre with IndexedDB local persistence, a PWA/service worker, bundled San Francisco datasets, Vitest and Playwright.
- The current installed dataset is a central-SF slice. It is not a citywide directory.
- Existing public place dossiers have sourced service facts and provenance; building dossiers derive from DBI complaints, permits and notices and are not an authoritative vacancy list.
- Before this release branch, arbitrary street/address lookup results were only selected as a map marker and toast; they did not open a usable dossier. The release branch adds an external-location inspector with nearby imagery, coordinates, route action and private-note action, and centers the map on the selected result.
- The release branch adds a nearby KartaView image card to public place dossiers. It is not proof that the image depicts the exact address. The card must preserve capture date, distance, attribution and nearby-match caveat; absent coverage must remain an honest empty state.
- The current UI accent was amber and the basemap used blue water and blue 3D building ramps. The release branch changes primary UI and map styling to near-black/forest green while retaining amber for warning/official evidence semantics.
- Main-branch automation currently fails at `npm ci`: `package.json` declared `@dyad-sh/react-vite-component-tagger` while the lockfile did not. The dependency tree also requires Node 22, while workflows were on Node 20.
- The release branch removes the unused plugin, aligns all workflows to Node 22, runs CI on all branch pushes, and adds Playwright browser installation and E2E tests to CI. The latest run must pass before merge.
- Civic snapshot refresh has succeeded previously; nightly data refresh currently fails before it reaches the refresh/build steps because dependency installation fails.
- Current notes/messages/reports are local to one device. They are not delivered to other users, synchronized, moderated or publicly visible.
- Cloudflare Pages project/secrets are not configured according to the roadmap; do not claim a public deployment.
