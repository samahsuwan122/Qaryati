import type { PrismaClient } from '../../../generated/prisma/client';
import { createAuditLog } from '../../users-auth/services/audit-log.service';
import { toAuditSnapshot } from '../../../shared/audit-snapshot';
import type { NameInput, NeighborInput } from '../validators/geography.validator';
import { GeographyError } from '../validators/geography.validator';
import { toVillageResponse } from './village.repository';

const identity = { select: { id: true, name_ar: true, name_en: true } } as const;
const relationInclude = { village: identity, related_village: identity } as const;
export class GeographyRepository {
  constructor(private db: PrismaClient) {}
  village(id: number) { return this.db.village.findUnique({ where: { id }, select: { id: true } }); }
  source(id: number) { return this.db.source.findUnique({ where: { id }, select: { id: true } }); }
  governorates() { return this.db.administrativeArea.findMany({ where: { area_type: { equals: 'governorate', mode: 'insensitive' } }, orderBy: [{ name_ar: 'asc' }, { id: 'asc' }] }); }
  names(village_id: number) { return this.db.villageName.findMany({ where: { village_id }, orderBy: { id: 'asc' } }); }
  name(village_id: number, id: number) { return this.db.villageName.findFirst({ where: { village_id, id } }); }
  // Lock the parent row so concurrent API requests cannot create duplicate names.
  saveName(village_id: number, input: Partial<NameInput>, actorId: number, id?: number) {
    return this.db.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "Villages" WHERE id = ${village_id} FOR UPDATE`;
      const old = id === undefined ? null : await tx.villageName.findFirst({ where: { village_id, id } });
      if (id !== undefined && !old) throw new GeographyError(404, 'NOT_FOUND', 'Name not found.');
      const merged = { ...old, ...input } as NameInput;
      const duplicate = await tx.villageName.findFirst({ where: { village_id, ...(id !== undefined ? { id: { not: id } } : {}), name: { equals: merged.name, mode: 'insensitive' }, language: { equals: merged.language, mode: 'insensitive' }, name_type: { equals: merged.name_type, mode: 'insensitive' } } });
      if (duplicate) throw new GeographyError(409, 'CONFLICT', 'This name, language and type already exist.');
      const saved = id === undefined
        ? await tx.villageName.create({ data: { village_id, ...input as NameInput } })
        : await tx.villageName.update({ where: { id, village_id }, data: input });
      await createAuditLog(tx, {
        actorId,
        action: id === undefined ? 'CREATE' : 'UPDATE',
        entityType: 'VillageName',
        entityId: saved.id,
        ...(old && { oldValues: toAuditSnapshot(old) }),
        newValues: toAuditSnapshot(saved),
      });
      return saved;
    });
  }
  deleteName(village_id: number, id: number, actorId: number) {
    return this.db.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "Villages" WHERE id = ${village_id} FOR UPDATE`;
      const old = await tx.villageName.findFirst({ where: { village_id, id } });
      if (!old) throw new GeographyError(404, 'NOT_FOUND', 'Name not found.');
      const deleted = await tx.villageName.delete({ where: { id, village_id } });
      await createAuditLog(tx, {
        actorId,
        action: 'DELETE',
        entityType: 'VillageName',
        entityId: deleted.id,
        oldValues: toAuditSnapshot(old),
      });
      return deleted;
    });
  }
  neighbors(id: number) { return this.db.villageRelation.findMany({ where: { OR: [{ village_id: id }, { related_village_id: id }] }, include: relationInclude, orderBy: { id: 'asc' } }); }
  neighbor(village_id: number, id: number) { return this.db.villageRelation.findFirst({ where: { id, OR: [{ village_id }, { related_village_id: village_id }] } }); }
  pair(a: number, b: number) { return this.db.villageRelation.findFirst({ where: { OR: [{ village_id: a, related_village_id: b }, { village_id: b, related_village_id: a }] } }); }
  createNeighbor(village_id: number, input: NeighborInput, actorId: number) {
    return this.db.$transaction(async tx => {
      const duplicate = await tx.villageRelation.findFirst({
        where: {
          OR: [
            { village_id, related_village_id: input.related_village_id },
            { village_id: input.related_village_id, related_village_id: village_id },
          ],
        },
      });
      if (duplicate) throw new GeographyError(409, 'CONFLICT', 'Relationship already exists.');

      let created;
      try {
        created = await tx.villageRelation.create({ data: { village_id, ...input } });
      } catch (error) {
        // The unordered expression index arbitrates concurrent inserts after the in-transaction check.
        if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002') {
          throw new GeographyError(409, 'CONFLICT', 'Relationship already exists.');
        }
        throw error;
      }
      await createAuditLog(tx, {
        actorId,
        action: 'CREATE',
        entityType: 'VillageRelation',
        entityId: created.id,
        newValues: toAuditSnapshot(created),
      });
      return tx.villageRelation.findUniqueOrThrow({ where: { id: created.id }, include: relationInclude });
    });
  }
  updateNeighbor(village_id: number, id: number, input: Partial<NeighborInput>, actorId: number) {
    return this.db.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "Village_Relations" WHERE id = ${id} FOR UPDATE`;
      const old = await tx.villageRelation.findFirst({ where: { id, OR: [{ village_id }, { related_village_id: village_id }] } });
      if (!old) throw new GeographyError(404, 'NOT_FOUND', 'Relationship not found.');
      const updated = await tx.villageRelation.update({ where: { id }, data: input });
      await createAuditLog(tx, {
        actorId,
        action: 'UPDATE',
        entityType: 'VillageRelation',
        entityId: updated.id,
        oldValues: toAuditSnapshot(old),
        newValues: toAuditSnapshot(updated),
      });
      return tx.villageRelation.findUniqueOrThrow({ where: { id }, include: relationInclude });
    });
  }
  deleteNeighbor(village_id: number, id: number, actorId: number) {
    return this.db.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "Village_Relations" WHERE id = ${id} FOR UPDATE`;
      const old = await tx.villageRelation.findFirst({ where: { id, OR: [{ village_id }, { related_village_id: village_id }] } });
      if (!old) throw new GeographyError(404, 'NOT_FOUND', 'Relationship not found.');
      await tx.villageRelation.delete({ where: { id } });
      await createAuditLog(tx, {
        actorId,
        action: 'DELETE',
        entityType: 'VillageRelation',
        entityId: old.id,
        oldValues: toAuditSnapshot(old),
      });
      return old;
    });
  }
  async geography(id: number) {
    const village = await this.db.village.findUnique({ where: { id }, include: { administrative_area: true, names: { orderBy: { id: 'asc' } }, relations_from: { include: relationInclude }, relations_to: { include: relationInclude } } });
    if (!village) return null;
    return { ...toVillageResponse(village), administrative_area: village.administrative_area, names: village.names, neighbors: [...village.relations_from, ...village.relations_to].sort((a,b) => a.id-b.id) };
  }
}
