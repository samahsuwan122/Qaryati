import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';
import { authorizationHeaders, operations, shouldUpdateAfterCreate, summarize, validCreatedId, validUpdatedVillage, writeSettings, uniquePayloads } from './write-config.mjs';

const settings = writeSettings(__ENV);
const duration = new Trend('write_duration_ms', true);
const requests = new Counter('write_requests');
const errors = new Rate('write_errors');
const cycles = new Counter('write_cycles');
const completedCycles = new Counter('write_completed_cycles');
const cycleErrors = new Rate('write_cycle_errors');
const thresholds = {};
for (const operation of operations) {
  thresholds[`write_duration_ms{operation:${operation}}`] = ['p(95)<1000'];
  thresholds[`write_requests{operation:${operation}}`] = ['count>0'];
  thresholds[`write_errors{operation:${operation}}`] = ['rate==0'];
  thresholds[`http_req_failed{operation:${operation}}`] = ['rate==0'];
}
thresholds.write_cycles = ['count>0'];
thresholds.write_completed_cycles = ['count>0'];
thresholds.write_cycle_errors = ['rate==0'];

export const options = {
  scenarios: { writes: { executor: 'constant-vus', vus: settings.vus, duration: `${settings.seconds}s`, gracefulStop: '5s' } },
  thresholds,
  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(95)'],
  maxRedirects: 0,
  userAgent: 'Qaryati-isolated-write-benchmark',
};

function parseJson(response) {
  try { return response.json(); } catch (_) { return null; }
}

export default function () {
  cycles.add(1);
  const payloads = uniquePayloads(settings.runId, __VU, __ITER, settings.governorateId);
  const createResponse = http.post(`${settings.baseUrl}/villages`, JSON.stringify(payloads.create), {
    headers: authorizationHeaders(settings.token), timeout: '5s', redirects: 0,
    tags: { operation: 'create', name: 'create' },
  });
  const createBody = parseJson(createResponse);
  const created = createResponse.status === 201 && validCreatedId(createBody);
  check(createResponse, { 'create: 201 and data.id': () => created }, { operation: 'create' });
  duration.add(createResponse.timings.duration, { operation: 'create' });
  requests.add(1, { operation: 'create' });
  errors.add(!created, { operation: 'create' });

  if (!shouldUpdateAfterCreate(created)) {
    cycleErrors.add(true);
    sleep(1);
    return;
  }

  const villageId = createBody.data.id;
  const updateResponse = http.patch(`${settings.baseUrl}/villages/${villageId}`, JSON.stringify(payloads.update), {
    headers: authorizationHeaders(settings.token), timeout: '5s', redirects: 0,
    tags: { operation: 'update', name: 'update' },
  });
  const updateBody = parseJson(updateResponse);
  const updated = updateResponse.status === 200 && validUpdatedVillage(updateBody, villageId);
  check(updateResponse, { 'update: 200 and matching body.id': () => updated }, { operation: 'update' });
  duration.add(updateResponse.timings.duration, { operation: 'update' });
  requests.add(1, { operation: 'update' });
  errors.add(!updated, { operation: 'update' });
  cycleErrors.add(!updated);
  if (updated) completedCycles.add(1);
  sleep(1);
}

export function handleSummary(data) {
  const report = summarize(data);
  const failureOperation = operations.find(operation => report.operations[operation].semantic_error_rate > 0 || report.operations[operation].http_failure_rate > 0) || null;
  return {
    'summary.json': JSON.stringify(data, null, 2),
    'metrics.json': JSON.stringify(report, null, 2),
    'write-diagnostics.json': JSON.stringify({ failureOperation }, null, 2),
    stdout: `${JSON.stringify(report, null, 2)}\n`,
  };
}
