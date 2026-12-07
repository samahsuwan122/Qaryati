// Shared by k6 and foundation tests. No Node APIs or external modules.
export const endpoints = ['list', 'search', 'detail', 'geography'];

export function readLoadSettings(env) {
  if (env.PERF_ISOLATED !== 'true') throw new Error('Use npm run perf:read; an isolated fixture is required.');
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
  const ids = (env.VILLAGE_IDS || '').split(',').map(Number);
  if (!ids.length || ids.some(id => !Number.isInteger(id) || id < 1 || id > 2147483647)) throw new Error('Fixture village IDs required.');
  return { baseUrl: env.BASE_URL, ids, vus: integer(env.PERF_VUS, 2, 5), seconds: integer(env.PERF_SECONDS, 30, 60) };
}

export function readSettings(env) {
  const load = readLoadSettings(env);
  if (typeof env.PERF_READ_TOKEN !== 'string' || !env.PERF_READ_TOKEN) {
    throw new Error('An in-memory authenticated benchmark token is required.');
  }
  return { ...load, token: env.PERF_READ_TOKEN };
}

export function authorizationHeaders(token) {
  if (typeof token !== 'string' || !token) throw new Error('An authenticated benchmark token is required.');
  return { Authorization: `Bearer ${token}` };
}

export function summarize(data) {
  const metrics = data.metrics;
  const rows = {};
  for (const endpoint of endpoints) {
    const duration = metrics[`read_duration_ms{endpoint:${endpoint}}`]?.values;
    const requests = metrics[`read_requests{endpoint:${endpoint}}`]?.values;
    const errors = metrics[`read_errors{endpoint:${endpoint}}`]?.values;
    rows[endpoint] = {
      avg_ms: duration?.avg ?? null,
      p95_ms: duration?.['p(95)'] ?? null,
      requests: requests?.count ?? 0,
      requests_per_second: requests?.rate ?? null,
      error_rate: errors?.rate ?? null,
    };
  }
  return { units: { duration: 'milliseconds', throughput: 'requests/second', error_rate: 'fraction' }, endpoints: rows };
}
