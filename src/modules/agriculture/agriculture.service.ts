
import { AppError } from "../../shared/errors/AppError";
import { agricultureRepository as repo } from "./agriculture.repository";
import type {
  CreateAgricultureInput,
  ListAgricultureQuery,
  UpdateAgricultureInput,
} from "./agriculture.schema";

async function assertVillageExists(villageId: number) {
  if (!(await repo.villageExists(villageId))) {
    throw new AppError(404, "VILLAGE_NOT_FOUND", `Village ${villageId} not found`);
  }
}

async function assertSourceExists(sourceId?: number) {
  if (sourceId !== undefined && !(await repo.sourceExists(sourceId))) {
    throw new AppError(400, "SOURCE_NOT_FOUND", `Source ${sourceId} does not exist`);
  }
}

async function getExisting(id: number) {
  const item = await repo.findById(id);
  if (!item) {
    throw new AppError(404, "AGRICULTURE_NOT_FOUND", `Agriculture record ${id} not found`);
  }
  return item;
}

export const agricultureService = {
  async list(villageId: number, query: ListAgricultureQuery) {
    await assertVillageExists(villageId);
    const { items, total } = await repo.findManyByVillage(villageId, query);
    return {
      items,
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        total_pages: Math.ceil(total / query.limit),
      },
    };
  },

  getById: getExisting,

  async create(villageId: number, data: CreateAgricultureInput) {
    await assertVillageExists(villageId);
    await assertSourceExists(data.source_id);
    if (await repo.findDuplicate(villageId, data.activity_name)) {
      throw new AppError(409, "DUPLICATE_ACTIVITY", "This activity already exists for this village");
    }
    return repo.create(villageId, data);
  },

  async update(id: number, data: UpdateAgricultureInput) {
    const existing = await getExisting(id);
    await assertSourceExists(data.source_id);
    if (data.activity_name && (await repo.findDuplicate(existing.village_id, data.activity_name, id))) {
      throw new AppError(409, "DUPLICATE_ACTIVITY", "This activity already exists for this village");
    }
    return repo.update(id, data);
  },

  async remove(id: number) {
    await getExisting(id);
    await repo.delete(id);
  },

    async summaryByType(villageId: number) {
    await assertVillageExists(villageId);
    return repo.countByType(villageId);
  },
};

