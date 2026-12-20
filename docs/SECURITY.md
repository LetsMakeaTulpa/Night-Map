# Security

## Current posture

This release has **no accounts, no server and no network writes**. All user content
stays in the browser's IndexedDB. Security work here therefore covers client
integrity, data minimisation and honest boundaries — not a hosted backend that does
not exist yet.

## Secrets and credentials

- No API keys are committed. `.env.local` is ignored; `.env.example` lists only
  `VITE_MAPILLARY_TOKEN`.
- The Mapillary client token is optional and read at runtime from the environment
  or `localStorage` for that browser only.
- Any future shared-deployment model key must live on a server-side proxy, never in
  a `VITE_*` variable or the client bundle.
- CI secrets (Cloudflare deploy) are stored only in GitHub repository secrets.

## Client-side controls

- Photo uploads are re-encoded through a canvas before storage, which drops EXIF,
  GPS, device and timestamp metadata.
- Private observations, messages and photos are excluded from map layers unless
  the user turns on the relevant layer.
- Location is opt-in per action; there is no background watch except the explicit
  GPS lock, which stops when switched off or the map is dragged.
- Reported-activity snapshots discard addresses, free text, intersection names and
  person-describing categories, and keep about 40 m of position.
- The service worker caches app assets and selected data; it does not cache
  private IndexedDB content to disk beyond the browser's own storage.

## Known gaps

- Local data is not encrypted at rest beyond browser storage protections; anyone
  with access to the device profile can read it.
- IndexedDB and localStorage have no expiry; "clear data" is manual.
- No rate limiting, abuse reporting or moderation exists for shared content,
  because no shared content path exists yet.
- A shared backend needs: authentication with pseudonymous accounts, server-side
  authorisation, row-level access rules, rate limiting, upload scanning, signed
  attachment URLs, moderation tools and retention limits (see `docs/PRIVACY.md`).

## Reporting

Security issues in the repository should be reported privately to the repository
owner; do not include live credentials or personal location data in public issues.

## Dependencies

Install with `npm ci` from the lockfile. CI runs typecheck, unit tests, production
build and the browser suite on Node 22.
