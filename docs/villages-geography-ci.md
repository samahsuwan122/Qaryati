# Village & Geography CI foundation

Workflow: [`.github/workflows/villages-geography-ci.yml`](../.github/workflows/villages-geography-ci.yml).

## Triggers and checks

The workflow runs for pull requests against any branch and pushes to `feature/**`, including `feature/villages-geography`. It also declares manual workflow_dispatch and workflow_call for reuse. There is no main push/deploy/merge/publish action and no path filtering that would leave an expected check waiting indefinitely. Superseded runs on the same PR/ref are cancelled. Jobs have a 20-minute limit.

Ubuntu with Node 24 runs the repository's locked dependency installation, explicit Prisma Client generation, application typecheck/build, test/seed typecheck, all unit/HTTP tests, OpenAPI validation, CI/performance foundation checks, and existing isolated PostgreSQL integration tests. Node 24 is compatible with the checked-in Prisma 7 and OpenAPI tooling; package.json currently has no engines field. No dependency versions were changed to add this workflow.

The job uses only `contents: read`, and checkout does not persist credentials. It uses pull_request rather than pull_request_target, declares no production environment or secrets, and performs no write to GitHub. Third-party action version tags are currently actions/checkout@v6 and actions/setup-node@v6; the team can adopt reviewed immutable SHAs through its dependency policy. CI requires a hosted Ubuntu runner with Docker and network access to npm, action repositories and the PostgreSQL image registry.

## PostgreSQL isolation

Each job starts a fresh PostgreSQL 17 service with deliberately public **CI-only** credentials. Its host port is dynamically assigned and resolved through job.services at **step scope**, where GitHub permits that context. A pg_isready health check gates startup. Neither a local .env nor repository/environment secrets are needed.

The current integration runner connects to that service, creates its own `qaryati_test_<random>` database, applies the original migration, exercises synthetic fixtures and the pilot seed there, and drops only that new database in finally. The CI role has database-creation privileges solely inside this disposable service. No migrate reset or development-database operation is added. Service teardown also removes job-local state after cancellation. The generated Prisma Client remains ignored and is not uploaded or committed.

## Team reuse

Use the same repository scripts locally:

```powershell
npm.cmd run typecheck
npm.cmd run build
npm.cmd run test:typecheck
npm.cmd test
npm.cmd run docs:validate
npm.cmd run perf:validate
npm.cmd run test:integration
git diff --check
```

Locally, the integration runner requires TEST_ADMIN_DATABASE_URL for a dedicated isolated PostgreSQL test service and creates a fresh random database per suite. It never falls back to DATABASE_URL. Do not substitute development or production credentials. For the performance runner's stricter explicit configuration and separate PostgreSQL container, see [performance instructions](../tests/performance/README.md).

Once this workflow is present on the relevant repository ref, another workflow can call it once per run without inheriting secrets:

```yaml
permissions:
  contents: read
jobs:
  village-quality:
    uses: ./.github/workflows/villages-geography-ci.yml
```

The calling workflow must define its own trigger; this example is a job fragment. The called workflow still tests this module with its own isolated service. Do not pass team-specific database credentials or use secrets: inherit. Other module owners can add their own jobs without weakening this gate or changing this module's endpoint contracts. Branch-protection required checks must be configured by a repository administrator; adding YAML does not enable branch protection. Manual workflow visibility/dispatch depends on the workflow's presence on the default branch and repository permissions.

## Verification and limits

Local YAML parsing, required-step/permission/context checks and the underlying npm commands are exercised. A GitHub-hosted run cannot be claimed until the branch is pushed and a real Actions run completes; this batch does not commit or push. No performance result is inferred from green functional tests. k6 load tests are intentionally opt-in on a dedicated local test environment, not an automatic load against a public/shared API. Authenticated write load remains dependent on users-auth.

Final-review update (2026-10-25): the user subsequently reported both GitHub Actions checks passed. That is user-reported hosted evidence; the final review did not retrieve hosted logs or inspect branch-protection settings. All underlying local commands were rerun successfully; see [final review](villages-geography-final-review.md) and [team handoff](villages-geography-integration-handoff.md). Earlier pending-run statements describe the initial foundation batch.

Primary references: [Node setup action](https://github.com/actions/setup-node), [GitHub PostgreSQL services](https://docs.github.com/en/actions/tutorials/use-containerized-services/create-postgresql-service-containers), [context availability](https://docs.github.com/en/actions/reference/workflows-and-actions/contexts#context-availability).
