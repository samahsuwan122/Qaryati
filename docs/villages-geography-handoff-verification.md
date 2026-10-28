# Village & Geography — final handoff verification

Date:2026-10-29. Branch:feature/villages-geography. Owner:Samah. This report supersedes earlier test totals and readiness wording without replacing historical research archives. The handoff is for controlled team integration; production or a reachable shared deployment still requires Aya's real access control and audit integration.

## Focused correction

The replacement fixture combines archived retired locality identities with current geography. Its83-source bibliography still had Source58's old non-www URL/title, while the current seed carries the reviewed www URL/title. URL matching correctly keeps hosts distinct, so the fixture caused a second copy of that document:83 existing plus ten inserts, instead of the nine replacement references. The isolated test's92-source assertion failed with93; the live database had92 and was already idempotent.

`tests/helpers/replacement-fixture.ts` now deep-copies the bibliography and replays only the explicit title/URL/notes changes from `docs/data/source58-verification-20261028.json` onto that copy. The archive, original URL, source ID, timestamps, FK links and all other archived source fields remain intact. No production URL normalization changed, no universal www equivalence was introduced, and no count assertion was relaxed. The unit regression checks the unmodified archive, the exact fixture overlay and reuse of Source58; the full PostgreSQL replacement test still requires92 sources.

## Reproducible initialization

The official governorate spelling Qalqiliya remains in the PCBS dataset. A validated storedNameEn value chooses its already accepted alias Qalqilya for new governorate rows, matching the existing pilot. Dry-run reports the actual creation spelling. Existing governorates are never renamed, and both spellings continue matching the same identity.

Additional-name primary keys are generated and depend on insertion history; the schema does not guarantee their equality across independent databases. The current database has historical «خربة قلقس» at5 and Tarqumiyah at6; a fresh seed inserts Tarqumiyah before «خربة قلقس». This is not a village identity swap. Tests compare all six names by village, spelling, language/type and real Source link, then prove repeated seeding leaves the generated IDs and all values unchanged. No existing child ID is renumbered or forced.

Pilot and geography seeding together initialize11 governorates,33 current locality identities with Village IDs1–33,92 sources, six additional names and13 relations. All33 descriptions, coordinate pairs, administrations, origin texts, elevations and total-land areas are populated. Name-origin coverage means32 published explanations plus Qalqas's explicit unresolved-origin note, not33 historically proven etymologies. Five additional names are spelling/transliteration variants and one is a historical recorded name. Coordinates remain approximate WGS84 reference points, elevations use meters and total-locality land uses metric dunums (1000m²), with source scopes/years preserved.

## Verification results

| Check | Actual result |
|---|---|
| `npm.cmd test` | 65/65 unit and HTTP tests passed; no failures or skips |
| `npm.cmd run test:integration` | 53/53 passed across six isolated suites:14+11+5+6+6+11, including47 cases and six parent tests; no failures/skips |
| Integration isolation | Existing Compose configuration, dedicated project qaryati-final-handoff-fixes-20261029,127.0.0.1:55437/postgres, public test-only credentials; random owned databases created/dropped, never the development DB |
| Fresh data assertions | 33 villages,92 sources,13 relations, six names with correct types/notes/source links, Qalqilya stored spelling, repeated row-level no-op |
| `npm.cmd run typecheck` / `test:typecheck` / `build` | All passed |
| `npm.cmd run docs:validate` | OpenAPI3.0.3 valid,15 operations, resolved local references, unique operation IDs |
| `npm.cmd run perf:validate` | Seven foundation tests passed; no performance benchmark rerun |
| Live seed previews | Pilot and geography CLIs executed READ ONLY against127.0.0.1:5433/qaryati_db: zero additions, updates, appended notes, conflicts or preserved differences;92 sources reused |
| Isolated fresh/live comparison | Same governorate/village/source/relation IDs and values, all six additional-name identities and Source FKs; timestamps excluded and generated child IDs compared by identity. Repeated seeds change zero rows or sequences |

All requested functional/quality commands passed. No k6 load run was needed for these fixture/documentation changes. Application mutations are exercised only by the isolated integration suites; the development database receives only read-only checks and seed previews.

The final comparison verified every row in all15 development tables and all14 sequences unchanged. Of171 preexisting repository files,156 remained byte-for-byte unchanged and15 received only the intended fixes/documentation edits; two new documents were added. The immutable source/retired-identity archives and all existing geographic facts were preserved. The isolated test catalog contained zero remaining qaryati_test databases, and only this invocation's verified Compose container/network were removed.

## Content and Git review

The actual READ ONLY development snapshot covered155 records and616 populated text values across all18 text columns in Villages, Administrative_Areas, Village_Names, Village_Relations and Sources. No prompts, assistant responses, debugging messages, raw JSON, code fences, broken encoding, placeholders or misplaced URLs were found. The92 current titles/publishers/notes match the reviewed source manifest. This comparison reuses existing source evidence, not a new live-availability claim for every website. Genuine author/publisher names, uncertainty, historical documentation and academic disclosures were preserved.

All80 previously pending files were included in the review. The resulting Git set has84 pending files (26 modified,58 untracked), including four newly pending paths from this pass. The scan covered173 tracked/unignored repository files and found no suspected secrets, local connection credentials, accidental backup/generated artifacts or teammate-module edits. Original placeholder titles and tooling references in explicit historical audit archives remain intentional before-state evidence; they are absent from the live presentation. `git diff --check` passed; Windows LF/CRLF conversion notices are informational. There was no schema/migration, development data, commit, push or merge change.

Files changed in this pass:

- Fixture/regression coverage: `tests/helpers/replacement-fixture.ts`, `tests/villages/pilot-replacement.test.ts`, `tests/villages/pilot.test.ts`, `tests/integration/geography-enrichment.test.ts`.
- Seed display/report consistency: `prisma/data/west-bank-pilot.json`, `prisma/pilot/west-bank.ts`, `prisma/pilot/geography-enrichment.ts`. Source facts and geography enrichment JSON were not changed.
- Current contracts and historical pointers: `docs/api/villages-geography.openapi.yaml`, `docs/villages-geography-design.md`, `docs/villages-geography-requirements-checklist.md`, `docs/villages-geography-integration-handoff.md`, `docs/villages-geography-pilot-dataset.md`, `docs/villages-geography-final-review.md`, `docs/village-governorate-id-order.md`, `docs/sql/verify-west-bank-name-origins.sql`.
- New retained summaries: this report and `docs/data/village-relation-boundary-verification-20261029.md`.

## Published neighbor verification

All13 existing relationships are supported by [published locality/land-boundary evidence](data/village-relation-boundary-verification-20261029.md), including the previously flagged pairs1 and10. Their stored distances match Haversine between reference points. Published adjacency is distinguished from point proximity and from current cadastral certification; historical source dates and combined-locality scope limits remain explicit. No relation, source or geography value changed in this correction.

## Team integration boundaries

- governorate_id means the governorate, never a municipality ID. Current Village writes still accept an existing non-governorate AdministrativeArea; enforcing its type remains a separately scoped validation change. All33 actual assignments are governorates. A distinct municipality/local-council relationship requires a shared design, while local_administration remains sourced text.
- Aya and Samah must integrate authentication, active-user/role permissions, trusted actor context and atomic durable audit behavior for all nine mutations before shared exposure. Village POST/PATCH currently has no auth guard. Authenticated write-load testing remains unexecuted and depends on that real integration.
- Alaa must consume current Village.id for population/history/heritage/landmarks and verify cross-module FK/delete behavior. Zakia must use current IDs for agriculture/facilities and map provider CRS/order/units and errors explicitly for external maps. Their modules were not modified or certified here.
- Shared Source lifecycle, richer claim provenance, municipality representation, deletion/retention policy and broader vocabularies remain team decisions. Scalar geography and relations use documented field-level evidence, not nonexistent Source FKs. Preserve original author/publisher attribution and any required academic disclosures.

## Current pilot identities

These are the real current Village IDs, grouped three per governorate. The final PCBS2017 selection is23 Rural and10 Urban; historical25/8 counts refer to the earlier selection. Governorate IDs are unchanged.

| ID | Governorate | Arabic name | English stored name |
|---:|---|---|---|
| 1 | نابلس | بيت فوريك | Beit Furik |
| 2 | نابلس | جماعين | Jamma'in |
| 3 | نابلس | حوارة | Huwara |
| 4 | قلقيلية | إماتين | Immatin |
| 5 | قلقيلية | جيت | Jit |
| 6 | قلقيلية | كفر قدوم | Kafr Qaddum |
| 7 | جنين | رمانة | Rummana |
| 8 | جنين | زبوبا | Zububa |
| 9 | جنين | الجلمة | Al Jalama |
| 10 | طوباس والأغوار الشمالية | بردلة | Bardala |
| 11 | طوباس والأغوار الشمالية | عين البيضا | 'Ein el Beida |
| 12 | طوباس والأغوار الشمالية | تياسير | Tayasir |
| 13 | طولكرم | كفر اللبد | Kafr al Labad |
| 14 | طولكرم | كفا | Kafa |
| 15 | طولكرم | رامين | Ramin |
| 16 | سلفيت | دير إستيا | Deir Istiya |
| 17 | سلفيت | مردا | Marda |
| 18 | سلفيت | كفر الديك | Kafr ad Dik |
| 19 | رام الله والبيرة | بلعين | Bil'in |
| 20 | رام الله والبيرة | كفر نعمة | Kafr Ni'ma |
| 21 | رام الله والبيرة | بيت سيرا | Beit Sira |
| 22 | أريحا والأغوار | الجفتلك | Al Jiftlik |
| 23 | أريحا والأغوار | فصايل | Fasayil |
| 24 | أريحا والأغوار | الزبيدات | Az Zubeidat |
| 25 | القدس | بيت دقو | Beit Duqqu |
| 26 | القدس | القبيبة | Al Qubeiba |
| 27 | القدس | بيت سوريك | Beit Surik |
| 28 | بيت لحم | بتير | Battir |
| 29 | بيت لحم | إرطاس | Artas |
| 30 | بيت لحم | وادي فوكين | Wadi Fukin |
| 31 | الخليل | ترقوميا | Tarqumiya |
| 32 | الخليل | صوريف | Surif |
| 33 | الخليل | قلقس | Qalqas |

Identity authority: [live ID mapping](../prisma/data/west-bank-village-id-order.json), [PCBS dataset](../prisma/data/west-bank-pilot.json), [approved replacements](data/west-bank-pilot-replacements-20261028.md). Retired original identities and all historical evidence remain archived by PCBS code, not transferred to replacements merely because an ID was reassigned before team integration.
