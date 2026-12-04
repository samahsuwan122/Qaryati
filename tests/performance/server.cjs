// The benchmark runner supplies an entirely new DATABASE_URL before importing the built app.
const { assertOwnedDatabase } = require('./fixture.cjs');
const databaseUrl = process.env.DATABASE_URL;
const databaseName = new URL(databaseUrl).pathname.slice(1);
assertOwnedDatabase(databaseUrl, databaseName);
const { app } = require('../../dist/server.js');
const { prisma } = require('../../dist/shared/prisma.js');
const { getVillageCreateStageSummary } = require('../../dist/shared/performance/stage-timing.js');
const writeStdout = text => new Promise(resolve => process.stdout.write(text, resolve));
const server = app.listen(0, '127.0.0.1', () => {
  process.send?.({ port: server.address().port });
});
let stopping = false;
async function shutdown() {
  if (stopping) return;
  stopping = true;
  server.closeAllConnections();
  server.close(async () => {
    if (process.env.PERF_STAGE_TIMING === '1') {
      const summary = getVillageCreateStageSummary();
      if (summary) {
        await writeStdout(`${JSON.stringify(summary)}\n`);
        if (process.send) {
          await new Promise(resolve => process.send({ type: 'village-create-stage-timings', summary }, resolve));
        }
      }
    }
    await prisma.$disconnect();
    if (process.send) {
      await new Promise(resolve => process.send({ type: 'api-shutdown-complete' }, error => resolve(!error)));
    }
    if (process.connected) process.disconnect();
    process.exitCode = 0;
  });
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
process.on('message', message => { if (message === 'shutdown') shutdown(); });
process.on('disconnect', shutdown);
