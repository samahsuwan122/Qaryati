# Isolated Village & Geography read benchmarks

This foundation runs only against its own loopback API and a newly created random PostgreSQL database. It does not accept an external BASE_URL, read a local .env, use the pilot seed, authenticate a fake user, or send writes through the API. Fixture insertion is test setup in a new database, not an authenticated write benchmark.

## Prerequisites

- Node 24, existing lockfile dependencies and generated Prisma Client; the CI also uses Node 24. The current package.json does not declare a Node engines range; Prisma 7 and the OpenAPI tooling are compatible with this selected version.
- Docker with the PostgreSQL 17 image, or a dedicated local PostgreSQL test server whose role can CREATE DATABASE. Never point the runner at a shared/production database server. Loopback checking alone cannot establish server ownership.
- A locally installed [Grafana k6](https://grafana.com/docs/k6/latest/set-up/install-k6/) for an actual benchmark. The runner probes k6 before creating a database and exits nonzero if it is unavailable. It never installs k6 or downloads test scripts.

Prepare the normal build from the repository root (PowerShell examples):

```powershell
npm.cmd ci
npx.cmd --no-install prisma generate --config prisma7.config.ts
npm.cmd run build
npm.cmd run perf:validate
```

Prisma generation uses the existing local config and needs DATABASE_URL to be configured; it does not migrate or seed that database. The performance runner itself never falls back to DATABASE_URL or TEST_ADMIN_DATABASE_URL.

Start the dedicated optional PostgreSQL service. These published credentials are disposable test credentials, not local or production secrets:

```powershell
docker compose -p qaryati-performance -f tests/performance/compose.yaml up --detach --wait
$env:PERF_ADMIN_DATABASE_URL='postgresql://qaryati_perf:qaryati_perf_only@127.0.0.1:55437/postgres'
```

The port is bound to 127.0.0.1, the container has a 1 CPU / 768 MB cap and PostgreSQL data is in a 512 MB tmpfs. No persistent data volume or shared .env is used. Stop it after the experiment:

```powershell
docker compose -p qaryati-performance -f tests/performance/compose.yaml down
Remove-Item Env:PERF_ADMIN_DATABASE_URL -ErrorAction SilentlyContinue
```

Do not run `down` against a teammate's project name. If port 55437 is occupied, stop and resolve the conflict; do not repoint a benchmark at the service occupying it.

## Running and saving results

Validate the harness with four fixture reads and estimated query plans, without load or k6:

```powershell
npm.cmd run perf:smoke
```

This is an environment/data smoke test, not an HTTP latency/throughput baseline. For a real benchmark after installing k6:

```powershell
$env:PERF_VUS='2'
$env:PERF_SECONDS='30'
$env:PERF_RAW='true'  # optional individual samples; omit for summaries only
npm.cmd run perf:read
```

Defaults are 2 virtual users for 30 seconds. The runner enforces 1..5 VUs and 1..60 seconds. Each iteration sends four sequential GETs, then sleeps one second: up to approximately 4 requests/second/user before response time, not a capacity/stress test. k6 has a 5-second request timeout, redirects disabled and a 5-second graceful stop. It is a closed workload: a slower server reduces achieved throughput. Do not interpret that as an open-arrival capacity limit.

The runner creates `qaryati_perf_<16 random hex>` in the dedicated server, applies the existing migration unchanged, inserts only synthetic fixtures, ANALYZEs those test tables, and starts the compiled application on an OS-assigned loopback port. It verifies the list/search/detail/geography fixture reads before k6. Startup/preflight reads warm some caches and are outside custom benchmark metrics; these are warm-start experiments, not cold-start measurements.

Fixture version 1 contains 4 synthetic governorates, 1,000 synthetic villages, 2,000 additional names and 999 chain relationships. There are no real-world coordinates, distances, historical assertions or sources. The first 20 returned IDs are used for detail/geography requests; primary keys are read from INSERT RETURNING. The search term `Synthetic Village 00` matches 99 fixture villages. Do not mistake this small fixed dataset or its relationship fanout for production distribution.

`read.k6.js` tests:

| Metric label | Endpoint |
| --- | --- |
| list | GET /api/v1/villages?page=1&limit=10 |
| search | GET /api/v1/villages?search=Synthetic%20Village%2000&sort=name_en&order=asc&page=1&limit=10 |
| detail | GET /api/v1/villages/:id |
| geography | GET /api/v1/villages/:id/geography |

Results are saved under an automatically unique `tests/performance/results/<UTC timestamp>-<suffix>/` directory, which Git ignores:

- `summary.json`: complete k6 handleSummary data, including built-in metrics and threshold outcomes.
- `metrics.json`: each endpoint's average and p95 HTTP duration in milliseconds, observed request count/rate (requests/second), and semantic error fraction. Rates use the full k6 measurement duration, not just the endpoint's active request time.
- `timeseries.json`: individual k6 samples only when PERF_RAW=true.
- `environment.json`: versions, OS/CPU/memory, commit/dirty state, fixture counts, configured load, benchmark-executed flag and cleanup outcome. No connection URL or credentials are saved.
- `query-plans.json`: representative SQL, parameter values, planner estimates and actual test-schema index definitions. These are **not** EXPLAIN ANALYZE timings or a capture of Prisma's exact emitted SQL.
- `server.log`: output of the isolated compiled API, using test credentials/data only. Review before sharing.

An error means non-200, invalid JSON or a wrong response shape; both this semantic error rate and built-in HTTP failure metrics are available. Explicit tagged threshold submetrics retain per-endpoint results in summaries. Provisional guards require a sample on every endpoint, zero semantic errors and p95 below 1,000 ms. The latency guard is an initial local check, not a measured baseline, approved SLO or proof of production readiness. Threshold violations return a failing exit code and retain artifacts.

The child k6 environment is allowlisted: inherited database credentials, tokens, cloud/export options and proxies are not forwarded. Usage reporting is disabled. Reads cannot redirect to an external service. The runner stops its own API and drops only its own exact random database in finally. Do not rerun against old databases. A hard process kill or machine crash can leave an orphan test database/container; manual cleanup must first identify the exact owned name. There is no broad wildcard cleanup command.

Inspect output in PowerShell without publishing it:

```powershell
$run=Get-ChildItem tests/performance/results -Directory | Sort-Object Name | Select-Object -Last 1
Get-Content (Join-Path $run.FullName 'environment.json')
Get-Content (Join-Path $run.FullName 'metrics.json') # present only after an actual k6 summary
```

For before/after comparisons, keep the same machine/container limits, Node/PostgreSQL/k6 versions, fixture version, load and cache procedure. Run several repetitions, retain their metadata and raw outputs, and change only one proposed optimization. Report absolute results and variability, including failed runs. Do not compare a smoke test or changed dataset size with a load baseline.

## Execution record and analysis

See [the performance analysis](../../docs/villages-geography-performance.md). A k6 run was **not obtained** in the initial implementation environment because neither native k6 nor a local k6 image was available. The dedicated PostgreSQL smoke test and estimated query plans were obtained separately. Missing measurements are not zero or passing latency results.

Authenticated write-load testing remains [a strategy and users-auth dependency](AUTHENTICATED-WRITES.md), with no runnable bypass. Functional CI is documented [here](../../docs/villages-geography-ci.md); PR CI does not install or run a load generator on shared runners.

Metric semantics follow the official [k6 metrics reference](https://grafana.com/docs/k6/latest/using-k6/metrics/) and [custom-summary documentation](https://grafana.com/docs/k6/latest/results-output/end-of-test/custom-summary/).
