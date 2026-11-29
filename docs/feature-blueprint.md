# Feature blueprint — Night Map

Captured 2026-11-29 from the owner's 15-system blueprint. This is the **full ambition**, not the
current build. It extends [product-direction.md](product-direction.md) and is still bound by the
Data rules and the Crossed-out list in [build-prompt.md](build-prompt.md).

Audience, in the owner's words: people living outside, sleeping rough, street-involved, punks,
ravers, squatters, urban explorers, graffiti writers, DIY artists, underground organizers, night
workers, street vendors, independent investigators, hackers, outsiders, and people who do not fit
conventional San Francisco.

Standing posture: **grey hat, grey man** — build capability for the user, keep the user
unremarkable to everyone else. Low profile by default, legible only to the person using it.

---

## The 15 systems and where each stands

| # | System | Today | Gate |
| --- | --- | --- | --- |
| 1 | Survival network (food, water, showers, laundry, charging, ID, storage, shelter, street medicine, harm reduction) | **partial** — 176 places / 177 resources, POPOS, late-night food, hours with "open now not confirmed" | more records + confirmation layer |
| 2 | Underground city guide (DIY venues, raves, zines, murals, skate spots, pop-ups) | **stubs** — Scenes & hideaways preset, Atlas | curated records; needs contributors |
| 3 | Abandoned building database | **strongest asset already** — 3,847 dossiers, 919 vacancy parcels, permits, complaints, NOVs | owner/assessor joins, photo history |
| 4 | Grey-area intelligence | **refused in part** — see C below | ethics, not engineering |
| 5 | Police / surveillance / civil-liberties monitoring | **delayed calls only**, filtered | no lawful live source exists |
| 6 | Community intelligence network | **local only** — notes, messages, reports on this device | backend |
| 7 | Accountability and personal safety | **local only** — incident journal fits IndexedDB | evidence integrity, moderation |
| 8 | Informal economy / exchange | **none** | backend (listings need two parties) |
| 9 | Urbex and infrastructure discovery | **partial** — Atlas, terrain, street level | access-status records |
| 10 | Dataset ingestion (GeoJSON, KML, GPX, CSV, Shapefile, GeoPackage, ZIP) | **none** | large but serverless-feasible for GeoJSON/CSV first |
| 11 | XORTRON RICO 4 onboard AI | **none** | key + server proxy; never in the browser |
| 12 | Neighborhood dashboards, live conditions | **partial** — in-view counts, aperture, maintenance | weather/AQ feeds (third-party) |
| 13 | Profiles, identity, reputation | **refused** — no accounts, no identifiers | backend + moderation model |
| 14 | Offline survival tools | **strong** — precached shell, offline records and notes | per-neighborhood download |
| 15 | Discreet/underground features (ghost profile, quick exit, expiring posts, private circles, private pins) | **partial** — private notes, location-locked messages | backend for anything shared |

---

## A. Buildable now, no server

- Neighbourhood download packs and cached search (extends the existing service worker).
- Import **GeoJSON / CSV / GPX** locally into IndexedDB as private layers. This is the honest
  version of the "field library": your files, your device, nothing uploaded.
- Living location card: notes, photos, status, timestamps as one timeline on the inspector.
- Semantic colour system and the six-destination vocabulary
  (Explore / Survival / Intelligence / Underground / Community / Field library).
- Incident journal with evidence attachments, stored locally, exportable.
- Discreet mode: neutral app title and notification previews, one-tap exit from sensitive panes.
- City conditions tracker built from City data we already hold (311, DBI, maintenance).
- Urbex log: private observations per parcel, reusing the existing dossier chronology.

## B. Needs the backend decision

Everything where **another person** must see the content: community posts, group chats,
DMs, private circles, event listings with access control, exchange listings, reputation,
moderation, verification by others, and "confirmed operating right now".

`ROADMAP.md` already gates this: *"Decide the backend question… do not add a server
implicitly."* Until then the honest UI says: this record is yours, on this device, and no one
else can see it.

**XORTRON RICO 4** belongs here too. An onboard assistant that reads the map, datasets and
submissions needs a server-side proxy and a key that never ships to the browser. It must cite
what it read and must never state hours, availability or occupancy it did not find in a record.

## C. Refused, with reasons

These are not "later". They are the harmful version of a legitimate need:

- **Camera, kiosk and plate-reader point layers.** The City publishes no register, so any dot is
  inferred — and a working map of surveillance blind spots is a targeting aid for whoever wants
  one. Policy documents and ALPR contract records instead, no positions.
- **Encampment locations.** The 311 log carries over a thousand encampment cases a fortnight;
  plotting where unhoused people sleep converts a survival tool into a targeting tool. Sweep
  *reports* as civic documentation are a different thing and are allowed.
- **Occupant or vacancy confirmation from imagery.** A boarded window is not an occupancy
  finding, and "someone is inside" is the single most dangerous field in this database.
- **Access instructions.** No lock bypass, no entry routes, no "how to get in". Access *status*
  (public / authorised / restricted / unknown) is documented; means of entry are not.
- **Anything identifying an individual officer, employee or private person.** Civil-liberties
  records are about units, policies and contracts, never people.
- **Real-time police evasion routing.** Documenting enforcement patterns from public records is
  legitimate; live routing around it is not.
- **Public accusation lists.** "Community blacklists" of named people are a defamation and
  harassment engine. The usable version is a private, per-device warning you keep for yourself,
  plus a report path with evidence and appeal.
- **Crime scores, "safety" ratings, threat levels.** Already crossed out; unchanged.

## D. Guardrails that bind every system

1. **No targeting.** The test for any field: could this help someone find, follow or harm a
   person, or enter a place they are not allowed to be? If yes, it does not ship.
2. **Provenance, always.** Unverified / firsthand / independently confirmed / public-record
   supported / outdated / disputed / resolved. Corrections amend, never overwrite.
3. **Consent-based location.** No passive tracking, no background sharing, no device
   identifiers. Sharing is explicit, time-limited and revocable.
4. **Local until there is a server with moderation.** No feature may imply another person can
   see something when nothing delivers it.
5. **Grey man defaults.** Pseudonyms, no social linking, no analytics, nothing in the UI that
   announces what the user is looking for to someone glancing at the screen.
6. **A GPS timestamp is a data point, not proof.** Never presented as evidence of guilt.

## E. Next slice

Stage 1 from the blueprint, minus anything that needs a server:

1. Six-destination vocabulary over the eight existing workspaces.
2. Semantic colour tokens: amber warn, cyan verified, purple culture, red hazard.
3. Local GeoJSON/CSV import as private layers (field library, serverless).
4. Living location timeline on the place inspector.

That keeps the architecture open for stages 2–5 without pretending any of them exist yet.
