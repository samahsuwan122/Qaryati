import { AppError } from "../../shared/errors/AppError";
import { facilitiesRepository as repo } from "./facilities.repository";
import type {
  CreateFacilityInput,
  ListFacilitiesQuery,
  UpdateFacilityInput,
} from "./facilities.schema";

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
    throw new AppError(404, "FACILITY_NOT_FOUND", `Facility ${id} not found`);
  }
  return item;
}

export const facilitiesService = {
  async list(villageId: number, query: ListFacilitiesQuery) {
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

  async create(villageId: number, data: CreateFacilityInput) {
    await assertVillageExists(villageId);
    await assertSourceExists(data.source_id);
    if (await repo.findDuplicate(villageId, data.name)) {
      throw new AppError(409, "DUPLICATE_FACILITY", "This facility already exists for this village");
    }
    return repo.create(villageId, data);
  },

  async update(id: number, data: UpdateFacilityInput) {
    const existing = await getExisting(id);
    await assertSourceExists(data.source_id);
    if (data.name && (await repo.findDuplicate(existing.village_id, data.name, id))) {
      throw new AppError(409, "DUPLICATE_FACILITY", "This facility already exists for this village");
    }
    return repo.update(id, data);
  },

  async remove(id: number) {
    await getExisting(id);
    await repo.delete(id);
  },
};