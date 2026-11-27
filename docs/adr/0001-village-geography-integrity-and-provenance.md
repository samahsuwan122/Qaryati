# ADR 0001: Village geography integrity and provenance boundaries

Date: 2026-10-25

Status: Historical record of the Village & Geography implementation before Users & Authentication integration. Its security and audit coordination notes are superseded by [ADR 0002](0002-village-auth-audit-integration.md). This ADR does not satisfy or replace the team's other course ADR requirements.

## Context

The agreed schema already has AdministrativeArea, Village, VillageName, VillageRelation and Source. Other modules share the database. The original migration includes constraints Prisma cannot fully represent, notably an expression index for unordered village pairs. The users-auth implementation is outside this module. Course requirements and the shared ERD must not be redefined by one feature branch.

## Decisions reflected in code

1. Keep Routes -> Controllers -> Services -> Repositories -> Prisma. Controllers never query Prisma. server.ts wires dependencies; shared/prisma.ts constructs the adapter-backed client. This keeps business checks testable without a database.
2. Preserve governorate_id and location_description in the public village DTO, mapping to administrative_area_id and description. Reuse Administrative_Areas rather than adding a parallel Governorates table. Existing clients continue working.
3. Treat village relations as undirected for reads and duplicate detection, while retaining their stored orientation in responses. Reuse village_unordered_pair_unique as the race-safe final authority. relation_type does not permit multiple records for the same pair.
4. Serialize API name creates/updates by locking the parent village row inside a transaction. Compare name, language and name_type case insensitively. Source and notes do not distinguish duplicate names. This prevents concurrent API duplicates without an unapproved shared migration; direct SQL writers do not receive this guarantee unless they follow the same protocol.
5. Preserve spelling and Unicode. Trim outer whitespace, but do not remove Arabic diacritics, merge Arabic letter variants, transliterate, or force names into a particular script. Aggressive normalization can erase meaningful historical distinctions. A controlled matching policy needs team review.
6. Validate IDs against signed PostgreSQL Int bounds before repository calls. Reject unsupported village create fields to avoid silently dropping a mistaken source_id or database field name. Keep existing response shapes, including legacy message-only village errors, rather than introduce a breaking response migration during QA.
7. Expose only provenance the schema actually stores. VillageName.source_id is optional and references Source with ON DELETE SET NULL. Geographic coordinates, elevation, land area, name origin and VillageRelation have no source FK or verification field. source_id presence is not verification. Do not add undocumented foreign keys or invent evidence.
8. Keep name/neighbor writes disabled outside explicit loopback development mode. Keep the original village write behavior for compatibility and document its missing authorization. Production use requires users-auth coordination; a development flag is not authentication.
9. Test changing operations only in a newly created disposable PostgreSQL database. Apply the existing migration and drop only that invocation's random database. The optional pilot seed is tested there twice; development data is never reset.

## Consequences and tradeoffs

- API duplicate-name safety depends on all writers taking the same parent lock. Parallel writes to different villages remain independent.
- Case-insensitive matching follows the PostgreSQL database collation. Unicode equivalence, Arabic variants and linguistic aliases remain unresolved; matching is not a historical identity assertion.
- The schema allows identical current names and optional source references. Automatically merging villages by name would risk losing distinct places; no village-name uniqueness constraint was added.
- Geography uses nested relation loading rather than per-neighbor fetches. Child collections remain unpaginated for compatibility; large-scale load behavior is not yet established.
- List pagination uses the existing two-query Prisma transaction at PostgreSQL's default isolation. Concurrent writes can make the page and count observe different committed snapshots. Snapshot-consistent pagination would require an explicit isolation decision; it is not claimed here.
- Source deletion clears the FK and may remove the ability to trace a name to that source. Preservation/deactivation of evidence and shared audit retention need a cross-module policy.
- No automatic verification, audit log writes, fake user identity or project-wide auth module was introduced.

## Proposals requiring team agreement

- A claim/evidence association model linking a village or relationship attribute to Source, with observed value, units, measurement method, validity dates, verification status and reviewer identity supplied by users-auth. Prefer a reviewed shared design over adding ad hoc source_id columns to every geographic field.
- A migration for normalized name uniqueness that audits and reconciles existing duplicates first; do not silently delete them.
- Restricting governorate_id to governorate-type areas, controlled name/relation taxonomies, unit conventions and an agreed deletion policy.
- Shared structured error migration, authenticated write middleware, audit attribution, source lifecycle and access policy.

## Evidence

- `prisma/schema.prisma` and `prisma/migrations/20261024214005_init_qaryati/migration.sql`
- `src/modules/villages/repositories/geography.repository.ts`
- `src/modules/villages/routes/geography.routes.ts`
- `tests/villages/village-quality.test.ts` and `tests/integration/geography.test.ts`
- [Implemented API and provenance policy](../villages-geography-design.md)
