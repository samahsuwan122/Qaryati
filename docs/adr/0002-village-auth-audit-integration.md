# ADR 0002: Village and geography authentication and audit integration

Date: 2026-11-25

Status: Implemented and verified on `integration/villages-auth-audit`. This records runtime behavior for the combined branch; it does not change the shared schema or initial migration.

## Decisions

1. `src/shared/database/prisma.ts` is the canonical application Prisma client. `src/shared/prisma.ts` remains as a compatibility re-export of the same singleton. Application repositories use the canonical entry point.
2. Village routes require a verified active user. All authenticated roles may read; create is admin-only; update allows admin/editor; delete is admin-only and remains disabled in production.
3. All four Geography GET endpoints (`/governorates`, village geography, names and neighbors) require a verified active user. Admin, editor and viewer may read; viewer is read-only. Name and relation writes remain development, explicit-flag and loopback gated, and require verified identity with admin for create/delete and admin/editor for update.
4. Controllers derive actor IDs only from the authenticated request context and pass them through service/repository calls. Request-body `actorId` values are discarded or rejected before reaching persistence.
5. Village, VillageName and VillageRelation mutations write their audit records in the same Prisma transaction. Update/delete paths lock the affected record while collecting the old snapshot. Audit failure rolls back the associated mutation; FK-protected village deletion does not produce a deletion audit record.
6. Audit snapshots preserve database field names and nullable values. Object keys are sorted; Prisma Decimal values and bigint values become exact strings; dates become ISO strings. Unsupported or undefined values fail the transaction rather than silently disappearing.
7. Existing `AuditLog` model and migration are sufficient. No Prisma schema or migration change is required.
8. Undirected VillageRelation duplicates are checked inside the creation transaction and arbitrated under concurrency by the existing PostgreSQL unordered-pair unique index. A uniqueness conflict is returned as a conflict response and does not commit an audit entry.

## Verification

- `npm test`: 70 passed, 0 failed, including village route permissions, geography mutation permissions and existing authentication tests.
- `npm run typecheck`, `npm run test:typecheck`, `npm run build`, `npm run docs:validate` and `npm run perf:validate` passed.
- PostgreSQL integration tests: 59 passed, 0 failed, 0 skipped across eight isolated suites. The previously completed run used the dedicated test service at `127.0.0.1:55437`; disposable databases were created and removed successfully. The development database on port `5433` was not accessed. These are results from that completed run, not a rerun for this ADR update.
- The integration runner requires `TEST_ADMIN_DATABASE_URL` and never falls back to `DATABASE_URL`. Coverage includes Village CRUD audit rollback/snapshots, VillageName and VillageRelation audit snapshots, reverse-direction concurrent relation creation, the user audit integration test and geography APIs.

## Consequences

- Geography reads and village reads require authentication. Admin, editor and viewer may read; viewer has no mutation permissions.
- Geography mutations remain unavailable outside the existing development loopback gate, even though authentication and role checks are applied when enabled.
- `old_values` and `new_values` store JSON objects; SQL NULL fields inside those snapshots remain JSON nulls, while unsupported undefined fields abort snapshot creation. Village, VillageName and VillageRelation data mutations and their audit records commit or roll back together.

The pre-integration state and work allocation are retained in [ADR 0001](0001-village-geography-integrity-and-provenance.md) and the [dated geography handoff](../villages-geography-integration-handoff.md).
