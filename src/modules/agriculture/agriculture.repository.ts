
import { Prisma } from "../../generated/prisma/client";
import { prisma } from "../../shared/database/prisma";
import type {
  CreateAgricultureInput,
  ListAgricultureQuery,
  UpdateAgricultureInput,
} from "./agriculture.schema";

export const agricultureRepository = {
  async villageExists(villageId: number): Promise<boolean> {
    return (await prisma.village.count({ where: { id: villageId } })) > 0;
  },

  async sourceExists(sourceId: number): Promise<boolean> {
    return (await prisma.source.count({ where: { id: sourceId } })) > 0;
  },

  async findManyByVillage(villageId: number, query: ListAgricultureQuery) {
    const where: Prisma.AgricultureWhereInput = {
      village_id: villageId,
      ...(query.activity_type && { activity_type: query.activity_type }),
      ...(query.search && {
        activity_name: { contains: query.search, mode: "insensitive" },
      }),
    };

    const orderBy: Prisma.AgricultureOrderByWithRelationInput =
      query.sort_by === "activity_name"
        ? { activity_name: query.order }
        : { created_at: query.order };

    const [items, total] = await prisma.$transaction([
      prisma.agriculture.findMany({
        where,
        orderBy,
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      prisma.agriculture.count({ where }),
    ]);

    return { items, total };
  },

  findById(id: number) {
    return prisma.agriculture.findUnique({ where: { id } });
  },

  findDuplicate(villageId: number, activityName: string, excludeId?: number) {
    return prisma.agriculture.findFirst({
      where: {
        village_id: villageId,
        activity_name: { equals: activityName, mode: "insensitive" },
        ...(excludeId && { id: { not: excludeId } }),
      },
    });
  },

  create(villageId: number, data: CreateAgricultureInput) {
    return prisma.agriculture.create({ data: { village_id: villageId, ...data } });
  },

  update(id: number, data: UpdateAgricultureInput) {
    return prisma.agriculture.update({ where: { id }, data });
  },

    countByType(villageId: number) {
    return prisma.$queryRaw<{ activity_type: string; total: number }[]>(Prisma.sql`
      SELECT activity_type, COUNT(*)::int AS total
      FROM "Agriculture"
      WHERE village_id = ${villageId}
      GROUP BY activity_type
      ORDER BY total DESC, activity_type ASC
    `);
  },
  
  delete(id: number) {
    return prisma.agriculture.delete({ where: { id } });
  },
};
