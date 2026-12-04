// Shared by k6 and foundation tests. No Node APIs or external modules.
export const operations = ['create', 'update'];

export function writeSettings(env) {
  if (env.PERF_ISOLATED !== 'true') throw new Error('Use npm run perf:write; an isolated fixture is required.');
  if (!/^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}\/api\/v1$/.test(env.BASE_URL || '')) {
    throw new Error('Only the runner-created loopback HTTP API is allowed.');
  }
  const port = Number(env.BASE_URL.split(':')[2].split('/')[0]);
  if (port > 65535) throw new Error('Invalid loopback port.');
  const integer = (value, fallback, maximum) => {
    const result = value === undefined ? fallback : Number(value);
    if (!Number.isInteger(result) || result < 1 || result > maximum) throw new Error('Load exceeds the documented limits.');
    return result;
  };
  if (typeof env.PERF_WRITE_TOKEN !== 'string' || !env.PERF_WRITE_TOKEN) throw new Error('An in-memory authenticated benchmark token is required.');
  if (!/^[a-f0-9]{16}$/.test(env.PERF_RUN_ID || '')) throw new Error('A unique isolated run identifier is required.');
  const governorateId = Number(env.PERF_GOVERNORATE_ID);
  if (!Number.isSafeInteger(governorateId) || governorateId < 1 || governorateId > 2147483647) throw new Error('A synthetic fixture area ID is required.');
  return {
    baseUrl: env.BASE_URL,
    token: env.PERF_WRITE_TOKEN,
    runId: env.PERF_RUN_ID,
    governorateId,
    vus: integer(env.PERF_VUS, 2, 5),
    seconds: integer(env.PERF_SECONDS, 30, 60),
  };
}

export function authorizationHeaders(token) {
  if (typeof token !== 'string' || !token) throw new Error('An authenticated benchmark token is required.');
  return { Authorization: `Bearer ${token}`, 'content-type': 'application/json' };
}

export function validCreatedId(body) {
  return Number.isSafeInteger(body?.data?.id) && body.data.id > 0 && body.data.id <= 2147483647;
}

export function validUpdatedVillage(body, expectedId) {
  return Number.isSafeInteger(expectedId) && expectedId > 0 && body?.id === expectedId;
}

export function shouldUpdateAfterCreate(created) {
  return created === true;
}

export function uniquePayloads(runId, vu, iteration, governorateId) {
  if (!/^[a-f0-9]{16}$/.test(runId) || !Number.isInteger(vu) || vu < 1 || !Number.isInteger(iteration) || iteration < 0 || !Number.isSafeInteger(governorateId) || governorateId < 1) {
    throw new Error('Invalid synthetic write fixture identity.');
  }
  const suffix = `${runId}-VU${vu}-ITER${iteration}`;
  return {
    create: { name_ar: `قرية اختبار ${suffix}`, name_en: `Synthetic Write ${suffix}`, governorate_id: governorateId },
    update: { name_en: `Synthetic Write Updated ${suffix}` },
  };
}

export function summarize(data) {
  const metrics = data.metrics || {};
  const rows = {};
  for (const operation of operations) {
    const duration = metrics[`write_duration_ms{operation:${operation}}`]?.values;
    const requests = metrics[`write_requests{operation:${operation}}`]?.values;
    const errors = metrics[`write_errors{operation:${operation}}`]?.values;
    const httpFailures = metrics[`http_req_failed{operation:${operation}}`]?.values;
    rows[operation] = {
      avg_ms: duration?.avg ?? null,
      p95_ms: duration?.['p(95)'] ?? null,
      requests: requests?.count ?? 0,
      requests_per_second: requests?.rate ?? null,
      semantic_error_rate: errors?.rate ?? null,
      http_failure_rate: httpFailures?.rate ?? null,
    };
  }
  const cycles = metrics.write_cycles?.values;
  const completedCycles = metrics.write_completed_cycles?.values;
  const cycleErrors = metrics.write_cycle_errors?.values;
  return {
    units: { duration: 'milliseconds', throughput: 'requests/second', rates: 'fraction' },
    operations: rows,
    cycles: {
      attempted: cycles?.count ?? 0,
      completed: completedCycles?.count ?? 0,
      failed: cycles?.count === undefined ? null : cycles.count - (completedCycles?.count ?? 0),
      error_rate: cycleErrors?.rate ?? null,
    },
  };
}
