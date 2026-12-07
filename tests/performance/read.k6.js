import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';
import { authorizationHeaders, endpoints, readSettings, summarize } from './read-config.mjs';

const settings = readSettings(__ENV);
const duration = new Trend('read_duration_ms', true);
const requests = new Counter('read_requests');
const errors = new Rate('read_errors');
const thresholds = {};
for (const endpoint of endpoints) {
  // Provisional local regression guard, not an established course/production SLO.
  thresholds[`read_duration_ms{endpoint:${endpoint}}`] = ['p(95)<1000'];
  thresholds[`read_requests{endpoint:${endpoint}}`] = ['count>0'];
  thresholds[`read_errors{endpoint:${endpoint}}`] = ['rate==0'];
}
export const options = {
  scenarios: { reads: { executor: 'constant-vus', vus: settings.vus, duration: `${settings.seconds}s`, gracefulStop: '5s' } },
  thresholds,
  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(95)'],
  maxRedirects: 0,
  userAgent: 'Qaryati-isolated-read-benchmark',
};

export default function () {
  const id = settings.ids[(__ITER + __VU - 1) % settings.ids.length];
  const paths = {
    list: '/villages?page=1&limit=10',
    search: '/villages?search=Synthetic%20Village%2000&sort=name_en&order=asc&page=1&limit=10',
    detail: `/villages/${id}`,
    geography: `/villages/${id}/geography`,
  };
  for (const endpoint of endpoints) {
    const response = http.get(settings.baseUrl + paths[endpoint], { headers: authorizationHeaders(settings.token), timeout: '5s', redirects: 0, tags: { endpoint, name: endpoint } });
    let valid = false;
    try {
      const body = response.json();
      if (response.status === 200) {
        if (endpoint === 'list' || endpoint === 'search') {
          valid = Array.isArray(body.data) && body.data.length > 0 && body.pagination.total > 0;
        } else if (endpoint === 'detail') {
          valid = body.data?.id === id;
        } else if (endpoint === 'geography') {
          valid = body.id === id && body.administrative_area && Array.isArray(body.names) && Array.isArray(body.neighbors);
        }
      }
    } catch (_) { /* A parse failure is included in the semantic error rate. */ }
    const tags = { endpoint };
    check(response, { [`${endpoint}: 200 and expected fixture shape`]: () => Boolean(valid) }, tags);
    duration.add(response.timings.duration, tags);
    requests.add(1, tags);
    errors.add(!valid, tags);
  }
  // Closed workload: at most five users, four sequential reads then a one-second pause.
  sleep(1);
}

export function handleSummary(data) {
  return {
    'summary.json': JSON.stringify(data, null, 2),
    'metrics.json': JSON.stringify(summarize(data), null, 2),
    stdout: `${JSON.stringify(summarize(data), null, 2)}\n`,
  };
}
