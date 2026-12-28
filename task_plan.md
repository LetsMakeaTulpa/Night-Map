# Night Map: Urban discovery vertical slice

## Goal
Extend the existing app with a first grounded passages/POPOS discovery workflow without replacing existing map, persistence, or verification systems or inventing data.

### Phase 1 — Inspect existing data and integration points
**Status:** done
Read current categories, place/resource schemas, sourced records, map filters, inspector and private observation flow. Choose the narrowest implementation based on available data.

### Phase 2 — Implement grounded discovery slice
**Status:** done
Use existing categories/records if available; add minimal schema/UI for access status, evidence and discovery entry only if supported by the current architecture. Any new observations remain private by default.

### Phase 3 — Verify and report limitations
**Status:** done
Run targeted typecheck and tests. Report implemented behavior and any missing sourced data/platform capability honestly.

## Result

`src/domain/access-discovery.ts` reads the City record's own hours text and classifies it
as open at all times, partly open, stated hours or not published. The after-dark filter
and the inspector's Access tab now share that one test, so the single POPOS row that
describes a second area with its own hours is no longer presented as all-hours. The
Access tab shows the City hours, what they support, the entrance note, space type and the
latest private observation that recorded an access status, with a discovery entry that
starts as a POPOS or passage observation and stays private.

Verified: `npm run typecheck`, `npm test` (181 tests, 27 files) and `npm run build` pass;
the panel and the pre-typed composer were checked in a browser against two installed
POPOS records.

## Remaining limits

No passage inventory is installed: the category stays empty and says so, and a private
observation is the only way to start one. Nothing here is field-verified by Night Map,
and no record gains an access claim the City did not publish.
