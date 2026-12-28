# Findings

- Workspace is an existing React + TypeScript + Vite app using MapLibre, IndexedDB local persistence, a built-in resource/places model and private field notes.
- It already has categories for historical features, an OSM historic layer, custom private observations, saved places, and a review queue.
- No account/server sync or native Android sensor bridge is in place; browser wireless scanning should not be represented as available.
- Need inspect exact category IDs, data provenance and access-related fields before deciding what can be surfaced as verified passages or POPOS.
- The City POPOS rows do carry usable access text: 45 rows read "Open at all times", 6 have no hours, and exactly one row mixes all-hours with a second area's daylight hours. That row was being treated as all-hours by the after-dark regex.
- Nothing in the data supports a passage inventory, so the passage category stays honestly empty; only a private observation can add one.
- No dataset of warm-air or steam vents exists. DataSF publishes none; OpenStreetMap tags only two vent features inside the footprint (`man_made=sewer_vent`, `man_made=ventilation_shaft`), neither with a temperature. Published steam reports name the Civic Center ground vents and a New Montgomery/Market manhole, and both name an area or a corner rather than a vent coordinate.
- District steam is Cordia's two-square-mile network fed by boilers at 460 Jessie St; the Standard reports cracks letting steam escape through ground vents at Civic Center. That is where the steam comes from, so it is context, not a marker.
- Street and subway grates are effectively unmapped, so no honest list of "warm vents" can be assembled from public data; only field observation can extend the layer.
