# Findings

- Workspace is an existing React + TypeScript + Vite app using MapLibre, IndexedDB
  local persistence, a built-in resource/places model and private field notes.
- It already has categories for historical features, an OSM historic layer, custom
  private observations, saved places, and a review queue.
- No account/server sync or native Android sensor bridge is in place; browser
  wireless scanning should not be represented as available.
- The passages/POPOS discovery slice was already integrated: the `passage` and
  `popos` categories, the observation types, the quick-view presets and the map
  selectors all exist, and 81 POPOS records come from the City inventory with
  availability marked unknown. There is no passage inventory to import, and the
  category says so rather than showing filler.
- `npm ci` failed before any CI step: `package.json` declares
  `@dyad-sh/react-vite-component-tagger`, but the lockfile had no entry for it (or
  for its `estree-walker@2.0.2` dependency). `npm install` repaired the lockfile;
  regenerating it rewrote line endings to LF, so they were restored to the repo's
  CRLF to keep the diff to 65 lines.
- The orientation minimap loaded
  `https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json`. In this
  sandbox the browser cannot reach that host, and the widget rendered completely
  blank while `curl` reached it fine — proof that the dependency fails silently for
  anyone behind a proxy or offline. The app's own extract (roads, green, water,
  coastline, rail) is bundled and the street grid is pre-tiled, so the minimap can
  be built from those instead.
- Road vector tiles were generated for z13–z15 only, which is why an overview at
  city zoom drew nothing: MapLibre has no tiles below the source minimum. Generating
  z10–z15 costs 6 more tiles (~260 KB uncompressed, far less gzipped) and lets the
  minimap draw the grid at its own zoom.
- `syncExtent` in the minimap returned early on `overview.isStyleLoaded()`, which is
  still false inside the `load` handler. The current-extent box therefore stayed
  empty until the user first moved the map. Guarding on the source instead fixes it;
  verified by sampling the widget's pixels for the extent colour.
- The mobile bottom sheet already behaves correctly at 390 px and 768 px: heights
  104 / 46 % / 86 % of the viewport, scrolling contained in `.sheet-scroll`, no
  page-level scroll, and the handle toggles states from the keyboard. The roadmap
  simply had not recorded the check.
- Four Playwright failures are environmental, not regressions: the OSRM demo routing
  service and the ArcGIS satellite tile host are both unreachable from the browser
  in this sandbox (`Failed to fetch` in a direct probe), and the two affected
  scenarios assert against live network responses.
