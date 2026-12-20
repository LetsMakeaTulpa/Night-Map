# Night Map — deployment and rollback

**Status date:** 2026-12-18
**Current state:** the app is a static site. No deployment is configured on this release branch and no public URL exists. The roadmap notes a planned Cloudflare Pages workflow, but no Pages project or repository secrets have been set up, so it has not been run.

## What gets deployed

`npm run build` produces `dist/`:

| Output | Built by | Notes |
| --- | --- | --- |
| `dist/index.html`, `dist/assets/*` | Vite | single JS bundle (~2 MB minified, ~470 KB gzip) and CSS |
| `dist/sw.js` | `node scripts/build-sw.mjs` | precache list built from the files above |
| `dist/basemap/roads/` | `node scripts/build-road-tiles.mjs` (prebuild) | 55 vector tiles, 305 KB |
| `public/` contents copied as-is | Vite | basemap, buildings (8 MB), terrain (3.4 MB), incidents, fonts, manifest, icons |

There are no runtime environment variables required to run the build. `VITE_MAPILLARY_TOKEN` is optional; if set at build time it is inlined into the bundle and is therefore public — only a client token belongs there.

## Install and run locally

```bash
npm ci
npm run dev        # Vite dev server; the dev server allows the sandbox preview host
npm run build      # typecheck + production bundle + service worker
npm run preview    # serve dist/ on http://localhost:4173
```

Node 22 is required (MapLibre dependency tree and CI both use Node 22).

## CI

`.github/workflows/ci.yml` runs on every push and pull request: `npm ci`, incident snapshot validation, typecheck, unit tests, production build, `npx playwright install --with-deps chromium`, then `npm run test:e2e` (desktop 1440×900 and mobile Pixel 7 projects). Browser diagnostics are uploaded as an artifact.

## Planned hosting (not configured)

Cloudflare Pages, direct upload from `dist/`. Required repository secrets if that path is used: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`. Free-tier limits and the Pages project name must be recorded here once a project exists.

Recommended steps before the first public preview:

1. Create the Pages project and add the secrets above.
2. Add a `_headers` file with a Content-Security-Policy matching `docs/SECURITY.md` and `Cache-Control: no-cache` for `sw.js`.
3. Deploy from the release branch and run a smoke test: open `/`, open a place dossier, confirm the photo card loads an image, toggle 3D buildings and tilt, search a street, plan a route, go offline and reload, install as PWA.
4. Record the production URL and the deploy commit here.

## Rollback

Because the site is static, rollback is a redeploy of the previous known-good `dist/` (Cloudflare Pages keeps previous deployments and can promote the prior one). The repository side is `git revert` of the offending commit on the release branch. No database migration exists, so there is no data rollback step. Local user data (IndexedDB) is tied to the origin and survives redeploys; a change to storage schema must therefore stay backward compatible or migrate on read.

## Backup and recovery

- Source: GitHub repository `LetsMakeaTulpa/Night-Map`.
- Data: regenerated from public sources via `npm run data:*`; the original downloaded extracts are kept under `scripts/.cache/` when present.
- There is no server database to back up yet.
