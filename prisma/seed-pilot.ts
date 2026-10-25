import { prisma } from '../src/shared/prisma';

async function seed() {
  await prisma.$transaction(async tx => {
    // Serialize concurrent runs of this optional seed without schema changes.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(716241)`;
    const entries = [
      ['بيت فوريك', 'Beit Furik', 'نابلس', 'Nablus'],
      ['جماعين', "Jamma'in", 'نابلس', 'Nablus'],
      ['حوارة', 'Huwara', 'نابلس', 'Nablus'],
      ['إماتين', 'Immatin', 'قلقيلية', 'Qalqilya'],
    ];
    for (const [name_ar, name_en, area_ar, area_en] of entries) {
      let area = await tx.administrativeArea.findFirst({ where: { area_type: { equals: 'governorate', mode: 'insensitive' }, OR: [{ name_ar: area_ar }, { name_en: { equals: area_en, mode: 'insensitive' } }] }, orderBy: { id: 'asc' } });
      if (!area) area = await tx.administrativeArea.create({ data: { name_ar: area_ar, name_en: area_en, area_type: 'governorate' } });
      const village = await tx.village.findFirst({ where: { OR: [{ name_ar }, { name_en: { equals: name_en, mode: 'insensitive' } }] } });
      if (!village) await tx.village.create({ data: { name_ar, name_en, administrative_area_id: area.id } });
      else if (village.administrative_area_id !== area.id) throw new Error(`Existing ${name_en} has a different administrative area; review manually.`);
    }
  });
  console.log('Pilot seed complete. Existing records preserved.');
}
seed().catch(() => { console.error('Pilot seed failed; transaction rolled back. Check existing data and connection.'); process.exitCode = 1; }).finally(() => prisma.$disconnect());
