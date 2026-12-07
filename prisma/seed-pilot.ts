import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client';
import { applySeed, inspectSeed, validateTarget } from './pilot/west-bank';

async function main() {
  const args = process.argv.slice(2);
  if (args.length > 1 || args.some(arg => !['--apply', '--dry-run'].includes(arg))) throw new Error('Usage: npm run seed:pilot -- [--dry-run|--apply]. Default is dry-run.');
  const apply = args[0] === '--apply';
  const connectionString = validateTarget(process.env.PILOT_DATABASE_URL);
  console.log('Confirmed target: 127.0.0.1:5433/qaryati_db; mode=' + (apply ? 'apply' : 'dry-run (READ ONLY)'));
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString, connectionTimeoutMillis: 5000 }) });
  try {
    const result = await db.$transaction(async tx => {
      if (!apply) await tx.$executeRawUnsafe('SET TRANSACTION READ ONLY');
      await tx.$executeRawUnsafe('SET LOCAL search_path = public');
      await tx.$executeRawUnsafe("SET LOCAL lock_timeout = '3s'");
      await tx.$executeRawUnsafe("SET LOCAL statement_timeout = '10s'");
      const identity = await tx.$queryRaw<{ database: string }[]>`SELECT current_database() AS database`;
      if (identity[0]?.database !== 'qaryati_db') throw new Error('Database identity mismatch.');
      if (apply) return { mode: 'apply', writesApplied: true, target: '127.0.0.1:5433/qaryati_db', ...await applySeed(tx) };
      const plan = await inspectSeed(tx);
      if (plan.conflicts.length) process.exitCode = 1;
      return { mode: 'dry-run', writesApplied: false, target: '127.0.0.1:5433/qaryati_db', ...plan.report };
    }, { isolationLevel: apply ? 'ReadCommitted' : 'RepeatableRead', timeout: 20000 });
    console.log(JSON.stringify(result, null, 2));
  } finally { await db.$disconnect(); }
}
main().catch(error => {
  // Driver messages can contain credentials; print only our own known-safe errors.
  const safe = error instanceof Error && /^(Set PILOT_|Invalid PILOT_|Refused target:|Usage:|Database identity mismatch|Pilot conflicts|Pilot verification failed)/.test(error.message);
  console.error(safe ? error.message : 'Pilot failed safely; no committed seed changes. Check target, evidence/conflicts and local connectivity. Credentials are not printed.');
  process.exitCode = 1;
});
