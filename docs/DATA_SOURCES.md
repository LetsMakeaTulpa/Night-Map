# Night Map — data sources

**Status date:** 2026-12-18
**Footprint of the bundled release:** central San Francisco only — bbox `-122.429, 37.7585, -122.3905, 37.7975` (Downtown, SoMa, Tenderloin, Civic Center, Chinatown, Financial District). It is not citywide and not a complete directory.

The canonical machine-readable registry is `src/data/sources.json` (shown in the app's Sources tabs). The table below mirrors it plus the live services the app calls at runtime.

## Datasets bundled at build time

| Source id | Name | Provider | Licence | Retrieved | Update cadence |
| --- | --- | --- | --- | --- | --- |
| `src:sfgov-popos` | Privately Owned Public Open Spaces | SF Planning (DataSF) | PDDL | 2026-10-28 | periodic; rows carry no verified date |
| `src:sfgov-water-assets` | Public Bathrooms and Water Fountains | City & County of SF (DataSF) | PDDL | 2026-10-28 | as needed; `data_as_of` per row |
| `src:sfgov-muni-stops` | Muni Stops | SFMTA (DataSF) | PDDL | 2026-10-28 | periodic; `data_as_of` per row |
| `src:osm-basemap` | Street, park, rail, coastline geometry | OpenStreetMap contributors | ODbL 1.0 | 2026-10-28 | community-maintained; snapshot |
| `src:osm-buildings` | Building footprints and heights | OpenStreetMap contributors | ODbL 1.0 | 2026-10-28 | community-maintained; snapshot |
| `src:aws-terrain-tiles` | Terrarium elevation tiles | AWS Open Data / Mapzen (USGS 3DEP, NASA SRTM) | Public domain | 2026-10-28 | static, re-published |
| `src:sfgov-dbi-complaints` | DBI Complaints | SF DBI (DataSF `gm2e-bten`) | PDDL | 2026-11-14 | nightly upload; 16,021 rows used |
| `src:sfgov-dbi-permits` | DBI Permits | SF DBI (DataSF `i98e-djp9`) | PDDL | 2026-11-14 | nightly upload; 212,080 rows used |
| `src:sfgov-dbi-novs` | Notices of Violation | SF DBI (DataSF `nbtm-fbw5`) | PDDL | 2026-11-14 | nightly upload; 125,350 rows used |

The remaining 22 entries in `src/data/sources.json` are hand-checked provider and agency pages (GLIDE, St. Anthony's, Project Homeless Connect, 1Degree, Compass, SFDPH, HealthRIGHT 360, SFPL, #SFWiFi, CPUC LifeLine, FCC ACP, Recology, SF Environment, Repair Cafe SF, Hospitality House, UCSF Hyde, Curry Senior Center, FOSSGIS OSRM) plus the civic snapshot definitions. Their licence line is "facts paraphrased, no content republished" (or the routing/data licence for OSRM). Each record keeps the source page URL, retrieval date and field list in the Sources tab.

## Row counts in the bundled dataset

| Table | Count | Notes |
| --- | ---: | --- |
| Places | 176 | includes 81 POPOS and hand-checked access places (`src/data/access.json`) |
| Resources | 177 | one or more per place; identical count is coincidental |
| Transit stops | 605 | Muni inventory in footprint |
| Data sources | 31 | registry entries |
| 3D building footprints | 13,975 | 9,996 tagged height, 812 storeys, 3,167 estimated heights; 6 tiles (8 MB on disk) |
| Elevation tiles | 35 | terrarium format |
| Parcel dossiers | 3,847 | 1,804 have a City-published point; joined from complaints, permits, notices since 2005 |
| Dispatched-call snapshot | 507 | closed calls only, ~10 min lag, snapped to ~40 m |
| 311 snapshot | 2,708 | nightly snapshot, plotted only on request |

## Runtime services called directly from the browser

| Service | Endpoint | Credential | Used for | Limits / honesty notes |
| --- | --- | --- | --- | --- |
| KartaView | `api.kartaview.org/1.0/list/nearby-photos/` + `cdn.kartaview.org` | none | Street-level flanks in photo cards | Anonymous rate limit (~100 req/hour per IP); 100 m radius; CC BY-SA; coverage crowd-sourced and uneven |
| Wikimedia Commons | `commons.wikimedia.org/w/api.php` (`generator=geosearch`) | none | Geotagged place photos | 120 m radius, raster files only; licence and creator come from file metadata and vary per file; a geotag is not proof the frame shows the place |
| Photon | `photon.komoot.io` | none | Wider address lookup (opt-in button) | Only called when the user presses "Search the wider city"; results carry no Night Map evidence |
| FOSSGIS OSRM | `routing.openstreetmap.de` foot profile | none | Walking routes | Public demo instance, no availability guarantee; failure falls back to straight-line distance |
| Mapillary | `graph.mapillary.com` | user-supplied client token (`VITE_MAPILLARY_TOKEN` or saved on device) | Street-level panel | Not configured by default; nothing is requested without a token |
| AWS Open Data terrain tiles | `s3.amazonaws.com/elevation-tiles-prod` | none | Terrain relief | Public domain |

## Provenance and quality rules enforced today

- Every bundled row references a source id that must exist in `src/data/sources.json` (checked by `src/data/integrity.test.ts`).
- Civic snapshots are validated by `scripts/validate-incidents.mjs`: schema, footprint, coordinate precision and category exclusions. Privacy-sensitive categories and free-text fields are stripped at build time.
- A resource may not claim availability without a source (`checkIntegrity`).
- Building classifications describe City records, never occupancy: "a building with a vacancy complaint can be occupied, and a boarded building can be under legitimate construction" (`building-registry-meta.json`).
- The photo coverage audit (`npm run data:audit-photos`) records measured coverage; see `docs/PHOTO_COVERAGE.md`.

## Reproducing

```bash
npm run data:refresh              # SF open data + dataset rebuild + incident snapshots
npm run data:building-registry    # parcel dossiers (heavy)
npm run data:buildings            # 3D building tiles
npm run data:validate:incidents   # civic snapshot validation (CI runs this)
npm run data:audit-photos         # photo coverage measurement → docs/PHOTO_COVERAGE.md
```

Scheduled workflows: `.github/workflows/nightly-data.yml` (light refresh nightly, full registry on Sundays) and `.github/workflows/refresh-civic-snapshots.yml` (daily snapshot commit). Neither has been verified end-to-end on this release branch; see `docs/RELEASE_PLAN.md`.
