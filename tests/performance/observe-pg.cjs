const { performance } = require('node:perf_hooks');

// Test-process-only observation. Original arguments, results and errors are preserved.
// Covers both Promise calls (transactions) and callback calls (pg.Pool.query).
function observePg(pg, currentRequest) {
  const query = pg.Client.prototype.query;
  const connect = pg.Pool.prototype.connect;
  function observe(original, self, args, complete) {
    const callbackIndex = args.findIndex(arg => typeof arg === 'function');
    let finished = false;
    const done = error => { if (!finished) { finished = true; complete(error); } };
    if (callbackIndex !== -1) {
      const callback = args[callbackIndex];
      args[callbackIndex] = function (error, ...values) { done(error); return callback.call(this, error, ...values); };
    }
    try {
      const result = original.apply(self, args);
      if (callbackIndex === -1 && result?.then) return result.then(value => { done(); return value; }, error => { done(error); throw error; });
      return result;
    } catch (error) { done(error); throw error; }
  }
  pg.Client.prototype.query = function (...args) {
    const request = currentRequest();
    if (!request) return query.apply(this, args);
    const config = typeof args[0] === 'string' ? { text: args[0], values: Array.isArray(args[1]) ? args[1] : [] } : args[0];
    const start = performance.now();
    return observe(query, this, args, error => request.queries.push({
      sql: config.text, params: config.values ?? [], driverWallMs: performance.now() - start,
      ...(error ? { errorCode: error.code ?? error.name } : {}),
    }));
  };
  pg.Pool.prototype.connect = function (...args) {
    const request = currentRequest();
    if (!request) return connect.apply(this, args);
    const start = performance.now();
    const before = { total: this.totalCount, idle: this.idleCount, waiting: this.waitingCount };
    return observe(connect, this, args, error => request.acquisitions.push({
      acquireWallMs: performance.now() - start, before,
      ...(error ? { errorCode: error.code ?? error.name } : {}),
    }));
  };
  return () => { pg.Client.prototype.query = query; pg.Pool.prototype.connect = connect; };
}

function explainSelect(sql) {
  if (!/^\s*SELECT\b/i.test(sql) || sql.includes(';')) throw new Error('Only one captured SELECT may be explained.');
  return `EXPLAIN (ANALYZE, BUFFERS, VERBOSE, SETTINGS, FORMAT JSON) ${sql}`;
}
module.exports = { observePg, explainSelect };
