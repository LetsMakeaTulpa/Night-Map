# Night Map — privacy

**Status date:** 2026-12-18

Night Map is used by people who may need to stay hard to find. Privacy is therefore the default, not a setting.

## What leaves the device

| Action | What is sent | To whom |
| --- | --- | --- |
| Opening a place or address dossier | Coordinates of the selected place | KartaView, Wikimedia Commons |
| Pressing "Search the wider city" | The typed query | Photon (komoot) |
| Requesting a walking route | Origin and destination coordinates | FOSSGIS OSRM |
| Turning on street-level panel with a saved token | Coordinates near the map centre | Mapillary |
| Loading map tiles and registry | Map camera / parcel request | the app's own host |
| Turns on dispatched calls layer, 311 layer, terrain or 3D buildings | Tile or snapshot requests | the app's own host / AWS terrain tiles |

Nothing is sent when the corresponding feature is not used. All other features are local.

## What stays on the device

Stored only in this browser's IndexedDB (`src/services/storage.ts`): settings, saved places, collections, private field notes and their photos, location-locked private messages, correction reports, review decisions, local overrides, the change log, saved routes, layer views.

There is **no account, no analytics, no tracking pixel, no advertising identifier, and no server that receives notes, reports or messages**. "Reports" and "review" operate entirely on this device; the UI says so on every report and review screen.

## Location

- Geolocation is requested only after an explicit button press (route origin, distance reference, GPS lock, location-locked messages) and uses the browser permission prompt.
- The live GPS fix is kept in memory for the session (`userLocation`); it is not written to IndexedDB, and a page reload clears it.
- A reading is "fresh" only if its timestamp is recent (≤ 15 s) and its accuracy ≤ 30 m. Location-locked messages can only be written, read, edited or deleted with a fresh accurate fix near the anchor.
- Turning GPS lock on starts a `watchPosition`; dragging the map or pressing stop ends it. There is no background tracking.
- Location precision: messages and notes store their anchor coordinates; the precision is whatever the device reported and is shown as ± accuracy when used for the lock.
- An external address lookup and the distance reference are transient; the reference label says "Map centre" or "Your location (this session only)".

## Photos added by users

Field-note photos are re-encoded through a canvas at max 1280 px JPEG 0.72 (`src/services/photo.ts`). This drops EXIF and GPS metadata by construction: only visible pixels survive. The UI states "metadata stripped".

## Public content and sharing

- There is no publish or share-with-others action for notes, messages or reports. Share place only copies a link to the public place record to the clipboard.
- Collections are private (`visibility: 'private'`).
- Because there is no server, there is no moderation, abuse reporting, blocking or account deletion flow yet. Everything is per-device and disappears with the site data.

## Provenance data shown from public sources

Photos come from KartaView (CC BY-SA) and Wikimedia Commons. Creator and licence are shown when the provider supplies them; the app never invents an author. Mapillary is used only with a token the user supplies. Public City datasets are shown with their source, retrieval date and licence.

## Known limits and what must come before a public release

- Anyone with access to the device can read local data. There is no app-level passcode or encryption of IndexedDB.
- Browser "Clear site data" or uninstalling the PWA deletes all local notes and reports.
- No data export or import path exists yet.
- Multi-user features (messaging, location boards, uploads, beacons) are **not implemented**. Before any of them ship, these are required: authentication with pseudonymous accounts, per-record visibility, explicit audience choice, block/report/moderation, retention policy, backup/export/deletion, and abuse tests. See `docs/SECURITY.md` and `docs/RELEASE_PLAN.md` Track F.
- No location history is recorded today; any future feature must keep it that way by default.
