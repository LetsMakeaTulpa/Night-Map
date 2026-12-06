# Findings — repository audit, 2026-12-06

- The substantial implementation is `LetsMakeaTulpa/Night-Map`; `LetsMakeaTulpa/Night_Map` is a separate, nearly empty repository. Do not move or overwrite either without an explicit decision.
- The application is React 18 + TypeScript + Vite + MapLibre with IndexedDB local persistence, a PWA/service worker, bundled San Francisco datasets, Vitest and Playwright.
- Existing functionality includes the nighttime map, 3D buildings/terrain, routes, resources, transit, civic snapshots, a DBI-derived building registry, Mapillary/KartaView imagery foundations, local fieldnotes/messages, review queue and saved library.
- Existing user notes/messages/reports are local to one device. They are not delivered to other users, synchronized or moderated.
- Building dossiers can show nearby KartaView imagery; the app does not yet provide a sourced photo for every address and POI.
- A clean-automation failure was confirmed from GitHub Actions logs: `npm ci` fails because `package.json` declared `@dyad-sh/react-vite-component-tagger`, while `package-lock.json` did not. The plugin was only used in Vite config and is not required for the application.
- The CI repair branch removes that unused plugin, updates workflows to Node 22, and makes push validation apply to all branches. GitHub Actions run #47628876689 passed clean install, civic snapshot validation, typecheck, unit tests and production build; the repair still needs to be merged into `main`.
- The civic snapshot refresh workflow has been succeeding; the separate nightly-data workflow was failing at dependency installation before data refresh/build/deploy steps.
- Cloudflare Pages secrets/project are not configured according to the roadmap; do not claim a live public deployment.
- No authenticated backend or native Android sensor bridge exists. Do not represent browser wireless scanning, server messaging or multi-device sync as implemented.
