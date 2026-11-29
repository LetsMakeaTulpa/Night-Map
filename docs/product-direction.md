# Product direction — Night Map

Adopted 2026-11-29. This is the **north star** for how the app should feel and what it is for.
It reframes the presentation in [build-prompt.md](build-prompt.md); it does **not** override
that document's Data rules, the privacy boundary, or the Crossed-out list. Where the two
disagree, the rules win and this page says so.

## One line

An urban survival tool, a community intelligence network, and an underground city guide — for
the people actually moving through San Francisco at night.

Not a generic map app. Not Yelp with a dark theme. Not a government resource directory. It
serves unhoused, queer, urbex and nightlife communities without becoming *only* any one of
them: those are the people it serves, not the boundary of who belongs.

## Visual identity

Near-black charcoal ground, muted street geometry, restrained neon on top. Decoration earns
its place only by carrying meaning.

| Colour | Means | Existing token |
| --- | --- | --- |
| Amber | warnings, changing conditions | `--accent #e0a458` |
| Cyan | verified resources | `--route #7fd1c1` (reaches for cyan, is teal) |
| Purple | underground culture, community discoveries | *(none yet)* |
| Red | immediate hazards | `--danger #d98b7a` (muted salmon, not red) |

Reference point: geospatial intelligence software made by people who live in the city — compact
type, dense but legible, no dashboard theatre.

## Five destinations

| Destination | In this build today | Gap |
| --- | --- | --- |
| **Explore** | map, Nearby, Atlas, Routes | vocabulary only |
| **Resources** | places/resources, late-night food, POPOS, transit | vocabulary only |
| **Intelligence** | Buildings (3,847 dossiers), Reported activity, maintenance, Review | vocabulary only |
| **Community** | Messages, field-map notes, reports | **other people** — needs a server |
| **Field library** | Library (private collections of places, routes, notes) | importing outside files is new |

Current rail is eight items (Nearby, Messages, Field map, Routes, Buildings, Library, Atlas,
Review). Grouping these under five destinations is a labelling and layout change, not a
rewrite.

## Principles that must survive the redesign

1. **Provenance on every claim** — who submitted it, when, whether anyone else verified it,
   when it was last updated. Today this is a Data rule for City records; community content
   must inherit it rather than sit beside it.
2. **Consent-based location.** No passive tracking of members. Timestamped reports and
   evidence preservation, never surveillance of the people using the tool.
3. **Mobile uses the city; desktop understands it.** Same data, different density.
4. **The map works before anything else does.** Do not spend months on an intelligence backend
   before someone can find a bathroom.

## What this asks for that the build cannot do yet

The strongest feature in the direction — "a bathroom reported closed 20 minutes ago", "a meal
site someone confirmed is running right now" — is a **live community layer**, and it needs
things this repository does not have: a server, accounts, delivery, moderation, and a
verification model. Reports, notes and messages are per-device IndexedDB today; nothing another
person writes can reach this app.

[ROADMAP.md](../ROADMAP.md) already gates this: *"Decide the backend question… do not add a
server implicitly."* That decision is the prerequisite for Community and for third-party
verification. Until it is made, the honest version of those features is **local** — you record
a condition, you see your own record with its timestamp, and the app says plainly that no one
else can see it.

## First slice (no server, reversible)

1. Semantic colour system: amber/cyan/purple/red as named tokens, applied to existing warning,
   verified, culture and hazard surfaces. No layout change.
2. Five-destination vocabulary over the existing eight workspaces.
3. **Living location card**: notes, photos, status and timestamps already exist per place;
   surface them as one timeline on the inspector instead of separate affordances.

Everything after that — shared submissions, messaging between people, an open field library
fed by the community — waits on the backend decision.
