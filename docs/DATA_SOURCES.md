# Data sources and provenance

The committed JSON in `src/data` and `public/` is a snapshot. `src/data/sources.json`
is the in-app registry (31 sources); every place and resource record carries
`sourceIds`, a verification status and a checked or retrieved date.

## Installed datasets

| Source | Use | Licence | Refresh / provenance |
| --- | --- | --- | --- |
| DataSF: Public Bathrooms and Water Fountains (`wfq4-upmv`) | Water points, restrooms | PDDL 1.0 | `npm run data:sfgov -- --refresh` then `data:build` |
| DataSF: Muni Stops (`i28k-bkz6`) | 605 transit stops | PDDL 1.0 | `data:refresh` |
| DataSF: Dispatched Calls (`gnap-fj3t`) | Closed-call snapshot, privacy filtered | PDDL 1.0 | `data:incidents`; GitHub Actions nightly |
| DataSF: 311 Cases (`vw6y-z8j6`) | Service-request snapshot, person categories removed | PDDL 1.0 | `data:incidents`; GitHub Actions nightly |
| DataSF: DBI Complaints (`gm2e-bten`), Permits (`i98e-djp9`), Notices of Violation (`nbtm-fbw5`) | Building parcel dossiers joined on block/lot | PDDL 1.0 | `data:building-registry`; weekly in full refresh |
| OpenStreetMap | Streets, parks, rail, coastline, building footprints | ODbL 1.0 | `data:basemap`, `data:buildings` |
| AWS Open Data Terrain Tiles | Relief and terrain | Public domain (USGS 3DEP, NASA SRTM) | `data:terrain` |
| Hand-checked provider pages | Access records, friction, library/harm-reduction facts | Provider page, paraphrased | `scripts/inputs/`, `data:access`, `data:build` |

## Photography sources

| Source | What is used | Licence / attribution | Coverage |
| --- | --- | --- | --- |
| KartaView 1.0 nearby-photos API | Public crowd-sourced street-level images within 100 m | CC BY-SA; contributor name and KartaView terms link shown when supplied | Measured by `data:photo-coverage` |
| Wikimedia Commons MediaWiki geosearch | Geotagged image files within 120 m in the File namespace | Each file's stated licence (for example CC BY-SA 4.0, CC BY 3.0); author and file page shown | Measured by `data:photo-coverage` |
| Mapillary Graph API | Street panel, 50 m radius, optional coverage layer | Mapillary terms; user-supplied token | Only when the user configures a token |
| Esri World Imagery | Optional satellite basemap | Esri attribution in layer | Network required |

Photo metadata is preserved per image: source, creator, licence, licence URL,
capture/publication date when stated, coordinates, distance from the selected
point, source page URL and match label. Nothing is invented; a missing author or
date is stated as unknown.

### Coverage audit (2026-12-19)

`npm run data:photo-coverage` audited **181 installed locations** (176 bundled
places plus 5 hand-checked access places) on 2026-12-19 and wrote
`docs/photo-coverage.json` and `docs/PHOTO_COVERAGE.md`:

- 181/181 (100%) had at least one public image within the search radius.
- 124/181 (68.5%) had at least one geotag within 25 m — a location match, **not**
  verified confirmation that the photo shows the exact place.
- 57/181 (31.5%) had only nearby imagery; 0 had none.
- 3,657 images found: KartaView 2,126; Wikimedia Commons 1,531.
- 4 images lacked an author, 4 lacked a capture date, 0 lacked a licence.
- 0 failed requests.

The audit covers installed places only. Building dossiers can be included with
`node scripts/audit-photo-coverage.mjs --buildings`; the 1,804 located dossiers
are not claimed as audited here.

## Data quality rules

- `data:validate:incidents` validates the civic snapshot boundary (fields, 40 m
  snapping, footprint, removed person-level categories).
- Unit tests (`src/data/*.test.ts`) validate schemas, unique IDs, coordinates,
  source references and coverage boundaries.
- A missing record is not evidence that nothing exists. A City row is a record,
  not a field check today.
