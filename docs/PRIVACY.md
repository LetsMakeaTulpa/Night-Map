# Privacy

## Principles

1. **Local until a server with moderation exists.** No record is presented as
   visible to another person when nothing delivers it.
2. **Consent-based location.** No passive tracking, no background sharing, no
   analytics, no tracking pixels, no device identifiers.
3. **Grey-man defaults.** No accounts, no social graph, no public profile.
4. **Precise location is sensitive.** A report timestamp and position are evidence
   the user chose to record, not permission to track them later.

## What is stored, and where

| Data | Where | Shared? |
| --- | --- | --- |
| Fieldnotes, photos, saved places, collections, routes | IndexedDB on this device | No |
| Location-locked private messages | IndexedDB; readable only near their anchor with a fresh fix | No |
| Correction reports, review decisions, overrides | IndexedDB | No |
| Settings and optional Mapillary token | IndexedDB / localStorage on this device | No |
| Bundled places, resources, sources | Public JSON in the app | Public source data |
| Dispatched calls and 311 snapshots | Bundled public snapshots, privacy filtered | Public, delayed |

## Location handling

- Geolocation is requested only for an explicit action (locate, GPS lock, route
  origin, message write/read).
- GPS lock runs a live watch while enabled and stops when turned off or the map is
  dragged.
- Private messages require a fresh fix (≤ 15 s old, ±30 m accuracy) to write, and a
  fresh fix within 30 m of the anchor to read or edit; open messages relock when the
  fix ages out.
- A message or fieldnote never shows its creator's live location.
- Future location-tagged posts must default to coarse or hidden precision and
  require an explicit audience choice. Precise history must never become public.

## Photos and attribution

Location photos come from KartaView, Wikimedia Commons and optional Mapillary. The
app stores only metadata in memory for display; it does not mirror images. Each
image shows source, author when stated, licence, capture date when stated and
distance; "unknown" is displayed when the source is silent.

## Data export and deletion

The Library workspace exports local collections as JSON and offers local data
clearing. Clearing browser storage removes local data permanently; there is no
server copy to delete because none exists.

## Retention and future backend requirements

Before adding shared features, document and implement: retention periods per record
type, deletion on account removal, private-by-default visibility, row-level access
control, moderator access limits, evidence-access logging and a data export path.
