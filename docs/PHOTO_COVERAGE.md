# Photo coverage audit

Generated: 2026-12-20 by `node scripts/audit-photo-coverage.mjs`.

Sources checked for every installed place: KartaView nearby street-level frames (radius 100 m) and geotagged Wikimedia Commons files (radius 120 m). A "close match" means the image was geotagged within 30 m of the place; it still does not prove the frame shows that exact property.

## Totals

| Measure | Count | Share of measured |
| --- | ---: | ---: |
| Installed places with usable coordinates | 181 | — |
| Places measured | 181 | 100.0% of installed |
| At least one photo (close or nearby) | 181 | 100.0% |
| Close match (≤ 30 m, any source) | 128 | 70.7% |
| Nearby imagery only (> 30 m) | 53 | 29.3% |
| No photo found | 0 | 0.0% |

## Source distribution

| Source | Places with a photo | Empty | Request errors | Metadata gaps |
| --- | ---: | ---: | ---: | --- |
| KartaView | 178 | 3 | 0 | Contributor name is not published for every frame |
| Wikimedia Commons | 167 | 3 | 11 | 4 of 1448 files without creator, 0 without licence |

## By category

| Category | Measured | Any photo | Close match | No photo |
| --- | ---: | ---: | ---: | ---: |
| popos | 81 | 81 | 62 | 0 |
| water | 57 | 57 | 40 | 0 |
| bathroom | 30 | 30 | 18 | 0 |
| food | 3 | 3 | 2 | 0 |
| medical | 3 | 3 | 1 | 0 |
| services | 2 | 2 | 1 | 0 |
| comms | 2 | 2 | 2 | 0 |
| civic | 1 | 1 | 1 | 0 |
| shelter | 1 | 1 | 0 | 0 |
| tech | 1 | 1 | 1 | 0 |

## What this audit does not claim

- A photo in range is not proof that the frame shows the selected place.
- Crowd-sourced coverage changes over time; this is a snapshot.
- Mapillary is not included because it needs a user-supplied token.
