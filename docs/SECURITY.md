# Night Map — security and threat model

**Status date:** 2026-12-18

## Current architecture in one line

A static, client-only Progressive Web App with no accounts, no server-side data and no user-to-user features. This removes whole classes of risk (account takeover, server breach, insider access, private message exposure) and leaves a smaller set that the app must handle itself.

## Assets

| Asset | Where it lives | Current exposure |
| --- | --- | --- |
| Private field notes, photos, messages | Browser IndexedDB (origin-scoped) | Readable by anyone with access to the profile/device; deleted with site data |
| Correction reports, overrides, change log | Browser IndexedDB | Same |
| Location fixes | In-memory React state only | Lost on reload; never persisted by Night Map |
| Mapillary client token (optional) | `localStorage` or build env `VITE_MAPILLARY_TOKEN` | Public client credential by Mapillary's design; still a secret from source control |
| Bundled datasets | Static files | Public |

## Threat model and current controls

| Threat | Current control | Residual risk |
| --- | --- | --- |
| Account takeover | No accounts exist | Becomes critical when auth is added (Track F) |
| Stalking / doxxing via app data | No public profiles, no public location history, no publish action; GPS fix in memory only | A person with the unlocked device can read local notes |
| Harassment / impersonation | No user-to-user channel | Must be designed with messaging/moderation |
| Malicious file upload | Uploads are not implemented. Field photos are decoded by the browser and re-encoded, dropping metadata | Any upload feature needs MIME and signature validation, size limits, scanning, private storage, metadata stripping |
| Spam / fake reports | Reports are local only; deduplicated and structure-checked; never published | No cross-user spam surface yet |
| API key leakage | The only optional key (Mapillary) is user-supplied or from build env, never committed. No other keys exist | Do not add build-time secrets that are meant to be private: Vite inlines `VITE_*` values into the bundle |
| Data scraping | Bundled data is public and intentionally open; personal data is absent | None material |
| Unauthorised third-party access | Only public, keyless endpoints are called; no credentials attached | Rate limits apply (KartaView) |
| Dependency compromise | Lockfile pinned (`package-lock.json`), `npm ci` in CI | `npm audit` currently reports inherited advisories; review before a public release |
| XSS via rendered content | React escapes text by default; no `dangerouslySetInnerHTML`; photo captions strip HTML from provider metadata (`plainText`) | Keep this rule for any new content type |
| Tracking | No analytics, no third-party scripts beyond map/image providers | Third-party image hosts see the browser's IP when a dossier is opened |
| Insider misuse | No backend or admin exists | Applies once a backend exists |

## Rules the code follows

- No `dangerouslySetInnerHTML`; provider strings (Commons artist, description, licence) are converted to plain text before display.
- No secrets in source. `.env.example` lists only `VITE_MAPILLARY_TOKEN` (blank). `.env*` is gitignored.
- Any future shared deployment must proxy model/API calls through a server-side function; keys must never be shipped in the browser bundle.
- Building dossiers never list occupants, access codes, security weaknesses or entry instructions.

## Reporting and review

A security issue should be reported privately to the repository owner before public disclosure. There is no bug bounty.

## Open items before a public release

1. Add a Content-Security-Policy and other security headers at the hosting layer (Cloudflare Pages `_headers`) covering the hosts actually used (`api.kartaview.org`, `cdn.kartaview.org`, `commons.wikimedia.org`, `upload.wikimedia.org`, `thumb.wikimedia.org`, `photon.komoot.io`, `routing.openstreetmap.de`, `graph.mapillary.com`, `tiles.mapillary.com`, `s3.amazonaws.com`).
2. Review `npm audit` output and the dependency tree; do not upgrade blindly.
3. When a backend is introduced: threat-model auth, authorization, row-level security, uploads, moderation and audit logging before writing feature code.
4. Add automated tests for authorization boundaries at the same time as the first protected resource.
