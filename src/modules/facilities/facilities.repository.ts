import { Prisma } from "../../generated/prisma/client";
import { prisma } from "../../shared/database/prisma";
import type {
  CreateFacilityInput,
  ListFacilitiesQuery,
  UpdateFacilityInput,
} from "./facilities.schema";

export const facilitiesRepository = {
  async villageExists(villageId: number): Promise<boolean> {
    return (await prisma.village.count({ where: { id: villageId } })) > 0;
  },

  async sourceExists(sourceId: number): Promise<boolean> {
    return (await prisma.source.count({ where: { id: sourceId } })) > 0;
  },

  async findManyByVillage(villageId: number, query: ListFacilitiesQuery) {
    const where: Prisma.FacilityWhereInput = {
      village_id: villageId,
      ...(query.facility_type && { facility_type: query.facility_type }),
      ...(query.search && { name: { contains: query.search, mode: "insensitive" } }),
    };

    const orderBy: Prisma.FacilityOrderByWithRelationInput =
      query.sort_by === "name" ? { name: query.order } : { created_at: query.order };

    const [items, total] = await prisma.$transaction([
      prisma.facility.findMany({
        where,
        orderBy,
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      prisma.facility.count({ where }),
    ]);

    return { items, total };
  },

  findById(id: number) {
    return prisma.facility.findUnique({ where: { id } });
  },

  findDuplicate(villageId: number, name: string, excludeId?: number) {
    return prisma.facility.findFirst({
      where: {
        village_id: villageId,
        name: { equals: name, mode: "insensitive" },
        ...(excludeId && { id: { not: excludeId } }),
      },
    });
  },

  create(villageId: number, data: CreateFacilityInput) {
    return prisma.facility.create({ data: { village_id: villageId, ...data } });
  },

  update(id: number, data: UpdateFacilityInput) {
    return prisma.facility.update({ where: { id }, data });
  },

  delete(id: number) {
    return prisma.facility.delete({ where: { id } });
  },
};