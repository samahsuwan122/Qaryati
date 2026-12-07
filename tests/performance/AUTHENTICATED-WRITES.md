# Authenticated village write-load benchmark

Status: **implemented and benchmarked locally**. The runner creates a synthetic Admin with the existing bcrypt password service, calls the real `POST /api/v1/auth/login` once, and passes the short-lived JWT in memory to k6. No fake login or authentication bypass is used. This document records the completed bounded before/after comparison; it is not a production-capacity assessment.

## Scope and authorization

- `POST /api/v1/villages` requires a bearer JWT and the `admin` role.
- `PATCH /api/v1/villages/:id` requires a bearer JWT and either `admin` or `editor`; the benchmark uses its synthetic Admin for both operations.
- The runner provisions the normal project schema and synthetic fixtures in its own uniquely named disposable PostgreSQL database. It selects `governorate_id` from a synthetic `Administrative_Areas` row in that database. No IDs or accounts are imported from the project database.
- The login is performed once before load; it is not included in create/update measurements and avoids repeated login attempts against the rate limiter.

## Workload

Command: `npm.cmd run perf:write` after build, the dedicated test PostgreSQL service and local k6 are ready. Defaults are 2 VUs and 30 seconds; allowed bounds are 1..5 VUs and 1..60 seconds. Each virtual-user iteration:

1. POSTs a village with unique `name_ar`/`name_en` and the runner-selected `governorate_id`.
2. Requires HTTP 201 and a valid `body.data.id`.
3. PATCHes `name_en` on that exact newly created ID.
4. Requires HTTP 200 and a direct `body.id` equal to the created ID.

If create fails, no PATCH is sent and the cycle is counted as failed. PATCH count and throughput include only actual PATCH requests. Each iteration pauses one second. A single create/update preflight pair is run before load in the disposable database and is not included in k6 metrics.

Both repository operations write audit records transactionally. The measurements therefore include each operation's audit-log write. The benchmark does not disable audit behavior or issue DELETE requests.

Create validates `governorate_id` through the PostgreSQL foreign key named `Villages_administrative_area_id_fkey`; the previous standalone existence lookup is removed. Only a `P2003` that identifies this exact constraint maps to the existing HTTP 400 response (`HTTP_ERROR`, `Administrative area does not exist.`). Other foreign-key errors, including the audit actor reference, keep their existing handling. Stage timing omits `administrativeAreaExists` entirely rather than reporting a zero; the remaining measured stages are village insert, audit insert, transaction, and service create. The preflight POST contributes one additional sample to each internal stage beyond the k6 POST request count.

## Metrics and artifacts

Create and update have separate average/P95 response duration, request count, requests-per-second, semantic response error rate, and k6 `http_req_failed` rate. Cycle metrics report attempted/completed request pairs and cycle error rate. `summary.json` contains k6 summary data; `metrics.json` contains the compact per-operation report; `environment.json` records non-secret environment/profile metadata, separate API/k6 exit and close confirmations, and cleanup status. `stage-timings.json` records numeric internal stage timings. `write-diagnostics.json` has only `failureOperation: create|update|null`. Output is placed in a unique ignored directory below `tests/performance/results/`.

No passwords, JWTs, database URLs, connection strings, or credentials are included in artifacts or terminal messages. The child API receives only its explicit isolated environment, and k6 receives only an allowlisted environment plus this run's in-memory token and non-secret fixture parameters.

## Recorded before/after results — 2026-12-04

The before run is [`2026-12-04T11-10-55-615Z-0c5a8d`](results/2026-12-04T11-10-55-615Z-0c5a8d/); the after run is [`2026-12-04T11-46-24-356Z-07d24c`](results/2026-12-04T11-46-24-356Z-07d24c/). Values below are from each run's `metrics.json`; response times are milliseconds and throughput is requests per second for that operation. Percentage change is calculated as latency reduction for time metrics and throughput increase for throughput.

| Operation | Metric | Before | After | Change |
| --- | --- | ---: | ---: | ---: |
| Create | Average | 29.070 ms | 28.153 ms | 3.15% faster |
| Create | P95 | 48.266 ms | 40.222 ms | 16.67% faster |
| Create | Throughput | 1.914 req/s | 1.916 req/s | 0.13% higher |
| Update | Average | 14.678 ms | 14.494 ms | 1.25% faster |
| Update | P95 | 26.423 ms | 20.354 ms | 22.97% faster |
| Update | Throughput | 1.914 req/s | 1.916 req/s | 0.13% higher |

Each run completed 58 Create and 58 Update requests (58 complete cycles). Both `metrics.json` and k6 `summary.json` report zero semantic errors, zero HTTP failures, and no failed response checks. The configured workload was 2 VUs for 30 seconds in both runs.

### Stage timing and bottleneck interpretation

The files `stage-timings.json` contain 59 samples per measured internal stage in each run: 58 load POSTs plus the runner's one create preflight. The before run includes `administrativeAreaExists`; the after run correctly omits the removed stage rather than recording a zero. Its before average/P95 were 4.024/6.627 ms.

| Stage | Before average / P95 (ms) | After average / P95 (ms) | Interpretation |
| --- | ---: | ---: | --- |
| `administrativeAreaExists` | 4.024 / 6.627 | Not measured (removed) | Separate pre-create lookup, present only before. |
| `tx.village.create` | 3.890 / 7.731 | 4.065 / 8.133 | Slightly higher in this single after run. |
| `createAuditLog` | 3.346 / 7.146 | 3.499 / 8.345 | Slightly higher in this single after run. |
| `transaction` | 12.473 / 24.401 | 13.042 / 25.160 | Transaction scope, including its inner create and audit work. |
| `serviceCreate` | 16.518 / 30.750 | 13.060 / 25.182 | Service-level scope; decreased by 20.93% average and 18.11% P95. |

These scopes overlap: `transaction` contains the village insert and audit-log insert, and `serviceCreate` wraps service work including the transaction. Do not add their durations. The measured service-level reduction is consistent with removing the separate existence query, while the inner transaction and insert averages were slightly higher after the change. With one run per condition and dirty worktrees, the stages do not prove a stable isolated query cost or a causal performance gain. The user-facing Create average improved 3.15%, and its P95 improved 16.67%; throughput was effectively unchanged (+0.13%).

### Optimization and behavior preserved

The create path no longer performs a separate administrative-area existence query; PostgreSQL enforces `Villages_administrative_area_id_fkey`. The update path retains its existence check. Only the specifically identified `Villages_administrative_area_id_fkey` violation maps to the existing HTTP 400 `HTTP_ERROR` response and `Administrative area does not exist.` message. Other FK failures, including audit-log actor failures, are not classified as a missing area. Village creation and audit-log creation remain in the same transaction, preserving rollback behavior.

## Isolation and cleanup

The runner accepts only an explicit PostgreSQL administration URL on IPv4 loopback pointing to `/postgres`. It creates a random `qaryati_perf_<16 hex>` database, verifies that exact name before fixture setup and cleanup, and refuses the project database name. API binds only to `127.0.0.1`; inherited `.env` loading is disabled in the child. Fixtures, Admin and all benchmark writes stay in the disposable database. In `finally`, the runner stops k6 and the API, then drops only the exact database it created. A hard kill or machine crash can leave an orphan database; manual cleanup must verify its exact name and ownership first.

## Verification status

Foundation tests cover the request methods and bearer headers, response ID shapes and POST-to-PATCH ID chain, POST failure short-circuit, unique payloads, secret-safe diagnostics, loopback/database restrictions, and owned-database cleanup. Static validation does not execute the runner, API, k6, or database. Both recorded runs report `benchmarkExecuted=true` and `cleanupComplete=true`. The after run records API and k6 exit and close confirmations, graceful API shutdown/acknowledgement, and stage summary received/saved. The before run records successful exit codes and some lifecycle flags, but not the full newer set of API/k6 exited/closed fields. Neither run's artifacts independently proves deletion of the exact database by name.

## Limitations

- Both runs recorded `workingTreeDirty=true`; exact code-state attribution is not fully reproducible from a clean commit snapshot.
- `cleanupComplete=true` is recorded, but the artifacts do not independently prove deletion of the exact benchmark database.
- This was a local synthetic workload with 2 VUs for 30 seconds, not proof of production-scale capacity.
- The server-log scan found no matches for the checked secret/error patterns; that does not prove the absence of every possible sensitive value.
- There is one before run and one after run. The observed changes are not repeated-run confidence intervals, and other timing variation may contribute.
