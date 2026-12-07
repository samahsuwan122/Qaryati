import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./facilities.repository", () => ({
  facilitiesRepository: {
    villageExists: vi.fn(),
    sourceExists: vi.fn(),
    findManyByVillage: vi.fn(),
    findById: vi.fn(),
    findDuplicate: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
}));

import { facilitiesRepository as repo } from "./facilities.repository";
import { facilitiesService as service } from "./facilities.service";

const sample = { id: 1, village_id: 1, name: "Village School", facility_type: "school" };

beforeEach(() => {
  vi.resetAllMocks();
});

describe("facilitiesService.create", () => {
  it("rejects when the village does not exist", async () => {
    vi.mocked(repo.villageExists).mockResolvedValue(false);
    await expect(
      service.create(99, { name: "Village School", facility_type: "school" }),
    ).rejects.toMatchObject({ statusCode: 404, code: "VILLAGE_NOT_FOUND" });
    expect(repo.create).not.toHaveBeenCalled();
  });

  it("rejects when the source does not exist", async () => {
    vi.mocked(repo.villageExists).mockResolvedValue(true);
    vi.mocked(repo.sourceExists).mockResolvedValue(false);
    await expect(
      service.create(1, { name: "Village School", facility_type: "school", source_id: 5 }),
    ).rejects.toMatchObject({ statusCode: 400, code: "SOURCE_NOT_FOUND" });
  });

  it("rejects a duplicate facility in the same village", async () => {
    vi.mocked(repo.villageExists).mockResolvedValue(true);
    vi.mocked(repo.findDuplicate).mockResolvedValue(sample as never);
    await expect(
      service.create(1, { name: "Village School", facility_type: "school" }),
    ).rejects.toMatchObject({ statusCode: 409, code: "DUPLICATE_FACILITY" });
    expect(repo.create).not.toHaveBeenCalled();
  });

  it("creates the record when all rules pass", async () => {
    vi.mocked(repo.villageExists).mockResolvedValue(true);
    vi.mocked(repo.findDuplicate).mockResolvedValue(null);
    vi.mocked(repo.create).mockResolvedValue(sample as never);
    const result = await service.create(1, { name: "Village School", facility_type: "school" });
    expect(result).toEqual(sample);
    expect(repo.create).toHaveBeenCalledOnce();
  });
});

describe("facilitiesService.list / getById / update / remove", () => {
  it("list returns items with pagination meta", async () => {
    vi.mocked(repo.villageExists).mockResolvedValue(true);
    vi.mocked(repo.findManyByVillage).mockResolvedValue({ items: [sample], total: 25 } as never);
    const result = await service.list(1, { page: 1, limit: 10, sort_by: "created_at", order: "desc" });
    expect(result.meta).toEqual({ page: 1, limit: 10, total: 25, total_pages: 3 });
  });

  it("getById returns 404 when the record is missing", async () => {
    vi.mocked(repo.findById).mockResolvedValue(null);
    await expect(service.getById(7)).rejects.toMatchObject({
      statusCode: 404,
      code: "FACILITY_NOT_FOUND",
    });
  });

  it("update rejects a name that duplicates another record", async () => {
    vi.mocked(repo.findById).mockResolvedValue(sample as never);
    vi.mocked(repo.findDuplicate).mockResolvedValue({ ...sample, id: 2 } as never);
    await expect(service.update(1, { name: "Clinic" })).rejects.toMatchObject({
      code: "DUPLICATE_FACILITY",
    });
    expect(repo.update).not.toHaveBeenCalled();
  });

  it("remove deletes an existing record", async () => {
    vi.mocked(repo.findById).mockResolvedValue(sample as never);
    await service.remove(1);
    expect(repo.delete).toHaveBeenCalledWith(1);
  });
});