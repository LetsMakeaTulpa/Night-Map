# Deployment

## Build and preview locally

Requires Node.js 22+ and npm.

```bash
npm ci
npm run dev            # http://localhost:3000 (no service worker)
npm run build          # typecheck, Vite bundle, dist/sw.js
npm run preview        # serves dist on port 3000
```

The app is a static SPA in `dist/`. Server-side routing must return `index.html`
for non-file paths.

## Current deployment state

- No public deployment is verified for this branch.
- `.github/workflows/nightly-data.yml` contains a Cloudflare Pages Direct Upload
  step using `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` and optional
  `CLOUDFLARE_PAGES_PROJECT`. Those secrets/project are not confirmed configured.
- The workflow runs nightly data refresh, tests, build, uploads `dist` as an
  artifact, and deploys when secrets exist.

## Publishing steps

1. Confirm CI passes on `release/ship-readiness-2026-12-18`.
2. Create the Direct Upload Pages project once:
   `npx wrangler pages project create night-map --production-branch=main`
3. Add `CLOUDFLARE_API_TOKEN` (Account → Cloudflare Pages → Edit) and
   `CLOUDFLARE_ACCOUNT_ID` as repository secrets.
4. Run the nightly workflow manually; a manual run from a non-default branch
   deploys a preview, not production.
5. Smoke test the deployed URL: app shell loads, map renders, search and dossier
   open, photo card shows source and attribution, offline reload works after first
   load.
6. Do not merge or deploy without owner authorization.

## Rollback

- Cloudflare Pages keeps earlier deployments: use the dashboard to promote the
  last known-good deployment, or re-run the workflow from that commit.
- The service worker cache is versioned; an older shell is replaced on activation
  while the stable tile cache is kept.
- Data snapshots are in version control (`public/incidents`, `src/data`), so a
  deployment can be reverted with Git.

## Required external services

| Service | Required? | Failure behavior |
| --- | --- | --- |
| Static host / CDN | Yes | App unavailable |
| FOSSGIS OSRM demo | For street routes | Shows straight-line distance and says it does not follow streets |
| Photon | Only for external address lookup | Inline error, local search still works |
| KartaView / Wikimedia Commons | For dossier photos | Card shows which source failed or an honest empty state |
| Mapillary | Optional token | Setup panel, no request without token |
| Esri imagery | Optional toggle | Layer unavailable |
