import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client';
import { validateEnrichmentTarget, validateEnrichmentManifest, inspectEnrichment, applyEnrichment } from './pilot/geography-enrichment';

async function main() {
  const args = process.argv.slice(2);
  if (args.length > 1 || args.some(arg => !['--apply','--dry-run'].includes(arg))) throw new Error('Usage: npm run seed:geography -- [--dry-run|--apply]. Default is READ ONLY.');
  const apply = args[0] === '--apply';
  const connectionString = validateEnrichmentTarget(process.env.ENRICHMENT_DATABASE_URL);
  validateEnrichmentManifest();
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString, connectionTimeoutMillis: 5000 }) });
  console.log('Confirmed enrichment target: 127.0.0.1:5433/qaryati_db; ' + (apply ? 'explicit apply' : 'READ ONLY dry-run'));
  try {
    const report = await db.$transaction(async tx => {
      if (!apply) await tx.$executeRawUnsafe('SET TRANSACTION READ ONLY');
      await tx.$executeRawUnsafe('SET LOCAL search_path = public');
      await tx.$executeRawUnsafe("SET LOCAL lock_timeout = '3s'");
      await tx.$executeRawUnsafe("SET LOCAL statement_timeout = '10s'");
      const identity = await tx.$queryRaw<{ database: string }[]>`SELECT current_database() AS database`;
      if (identity[0]?.database !== 'qaryati_db') throw new Error('Database identity mismatch.');
      if (apply) return { mode: 'apply', writesApplied: true, ...await applyEnrichment(tx) };
      const plan = await inspectEnrichment(tx);
      if (!plan.report.canApply) process.exitCode = 1;
      return plan.report;
    }, { isolationLevel: apply ? 'ReadCommitted' : 'RepeatableRead', timeout: 25000 });
    console.log(JSON.stringify(report,null,2));
  } finally { await db.$disconnect(); }
}
main().catch(error => {
  const message = error instanceof Error ? error.message : '';
  const safe = /^(Set ENRICHMENT_|Production execution|Refused target:|Invalid PILOT_|Usage:|Database identity mismatch|Enrichment conflicts|Invalid enrichment|Duplicate enrichment|Invalid PCBS)/.test(message);
  console.error(safe ? message : 'Enrichment failed safely. Inspect configuration/evidence; credentials and driver details are not printed.');
  process.exitCode = 1;
});
