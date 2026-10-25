# Authenticated write-load test strategy — blocked on shared auth integration

Status: **not implemented or executed**. This course requirement must not be marked complete. There is deliberately no `perf:write` command, fabricated token, fake login handler, mocked auth middleware or use of ENABLE_GEOGRAPHY_LOCAL_WRITES as a substitute for authentication.

## Required contract from users-auth

1. Real authentication mechanism (bearer token or session), login/refresh/logout behavior, token/session lifetimes and CSRF requirements where relevant.
2. Allowed writer roles/scopes on village, additional-name and relation endpoints, and read-only/unauthenticated denial contracts.
3. A supported way to create dedicated test users in the disposable benchmark environment and obtain real credentials/tokens through that module. No production identities or permissions.
4. Shared middleware wired to write routes, replacing the development gate as agreed with the module owner, plus audit attribution and evidence-retention policy.
5. Account/login rate limits and an approved small write budget that does not overwhelm auth infrastructure or generate unbounded audit logs.

These are coordination requirements, not instructions to modify the users-auth module in this batch.

## Planned isolated scenario

- Provision a fresh private PostgreSQL environment and synthetic villages/sources/users through supported setup tools. Benchmark no pilot village or shared database.
- Authenticate real test accounts outside the measured write loop. Measure login/refresh separately if the course requires it; do not count login latency as CRUD latency accidentally.
- Use per-run/per-VU resources and unique additional names. Each authorized user creates, reads and updates its own fixture name/relationship, then deletes only those records. Record IDs from successful responses; never assume a primary key. The team must define permissions before deciding whether ownership here is authorization ownership or simply fixture allocation.
- Account for unordered neighbor pairs: choose a bounded noncolliding pair allocation and clean up created pairs. An intentional duplicate/reverse-pair scenario is separate from successful-write throughput; expected 409 conflicts are classified explicitly.
- Add small, separate correctness probes for missing/expired credentials and insufficient roles (the agreed 401/403 contracts). These are expected denials, not successful writes or hidden errors. Do not print credentials or raw authorization headers in artifacts.
- Begin at 1 authenticated VU, then an approved 2-VU short steady interval; cap at 5 VUs pending team review. Set a bounded number of writes as well as duration, request timeouts and stop conditions.
- Measure average/p95 per operation, authorized successful writes/second, unexpected error fraction, expected denials/conflicts, auth refresh overhead and audit overhead. Provisional thresholds require team agreement after a real baseline.
- Stop workers, release sessions through supported APIs if applicable, collect redacted metrics, and remove only the invocation's disposable database. Do not disable audit or authentication to obtain faster results.

## Completion evidence still required

Reviewed auth/permission contract, real isolated test credentials, runnable scenario using the actual auth module, passing authorization probes, an executed bounded write test, saved redacted outputs and a before/after report only if an optimization was actually measured. Until then, course write-load coverage is pending.
