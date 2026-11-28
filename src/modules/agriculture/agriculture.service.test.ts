
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./agriculture.repository", () => ({
  agricultureRepository: {
    villageExists: vi.fn(),
    sourceExists: vi.fn(),
    findManyByVillage: vi.fn(),
    findById: vi.fn(),
    findDuplicate: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    countByType: vi.fn(),
  },
}));

import { agricultureRepository as repo } from "./agriculture.repository";
import { agricultureService as service } from "./agriculture.service";

const sample = { id: 1, village_id: 1, activity_name: "Olives", activity_type: "crop" };

beforeEach(() => {
  vi.resetAllMocks();
});

describe("agricultureService.create", () => {
  it("rejects when the village does not exist", async () => {
    vi.mocked(repo.villageExists).mockResolvedValue(false);
    await expect(
      service.create(99, { activity_name: "Olives", activity_type: "crop" }),
    ).rejects.toMatchObject({ statusCode: 404, code: "VILLAGE_NOT_FOUND" });
    expect(repo.create).not.toHaveBeenCalled();
  });

  it("rejects when the source does not exist", async () => {
    vi.mocked(repo.villageExists).mockResolvedValue(true);
    vi.mocked(repo.sourceExists).mockResolvedValue(false);
    await expect(
      service.create(1, { activity_name: "Olives", activity_type: "crop", source_id: 5 }),
    ).rejects.toMatchObject({ statusCode: 400, code: "SOURCE_NOT_FOUND" });
  });

  it("rejects a duplicate activity in the same village", async () => {
    vi.mocked(repo.villageExists).mockResolvedValue(true);
    vi.mocked(repo.findDuplicate).mockResolvedValue(sample as never);
    await expect(
      service.create(1, { activity_name: "Olives", activity_type: "crop" }),
    ).rejects.toMatchObject({ statusCode: 409, code: "DUPLICATE_ACTIVITY" });
    expect(repo.create).not.toHaveBeenCalled();
  });

  it("creates the record when all rules pass", async () => {
    vi.mocked(repo.villageExists).mockResolvedValue(true);
    vi.mocked(repo.findDuplicate).mockResolvedValue(null);
    vi.mocked(repo.create).mockResolvedValue(sample as never);
    const result = await service.create(1, { activity_name: "Olives", activity_type: "crop" });
    expect(result).toEqual(sample);
    expect(repo.create).toHaveBeenCalledOnce();
  });
});

describe("agricultureService.list", () => {
  it("returns items with pagination meta", async () => {
    vi.mocked(repo.villageExists).mockResolvedValue(true);
    vi.mocked(repo.findManyByVillage).mockResolvedValue({ items: [sample], total: 25 } as never);
    const result = await service.list(1, {
      page: 1,
      limit: 10,
      sort_by: "created_at",
      order: "desc",
    });
    expect(result.items).toHaveLength(1);
    expect(result.meta).toEqual({ page: 1, limit: 10, total: 25, total_pages: 3 });
  });

  it("returns 404 when the village does not exist", async () => {
    vi.mocked(repo.villageExists).mockResolvedValue(false);
    await expect(
      service.list(99, { page: 1, limit: 10, sort_by: "created_at", order: "desc" }),
    ).rejects.toMatchObject({ code: "VILLAGE_NOT_FOUND" });
  });
});

describe("agricultureService.getById / update / remove", () => {
  it("getById returns 404 when the record is missing", async () => {
    vi.mocked(repo.findById).mockResolvedValue(null);
    await expect(service.getById(7)).rejects.toMatchObject({
      statusCode: 404,
      code: "AGRICULTURE_NOT_FOUND",
    });
  });

  it("update rejects a name that duplicates another record", async () => {
    vi.mocked(repo.findById).mockResolvedValue(sample as never);
    vi.mocked(repo.findDuplicate).mockResolvedValue({ ...sample, id: 2 } as never);
    await expect(service.update(1, { activity_name: "Wheat" })).rejects.toMatchObject({
      code: "DUPLICATE_ACTIVITY",
    });
    expect(repo.update).not.toHaveBeenCalled();
  });

   it("remove deletes an existing record", async () => {
    vi.mocked(repo.findById).mockResolvedValue(sample as never);
    await service.remove(1);
    expect(repo.delete).toHaveBeenCalledWith(1);
  });
});

describe("agricultureService.summaryByType", () => {
  it("returns counts per activity type", async () => {
    vi.mocked(repo.villageExists).mockResolvedValue(true);
    vi.mocked(repo.countByType).mockResolvedValue([{ activity_type: "crop", total: 2 }] as never);
    expect(await service.summaryByType(1)).toEqual([{ activity_type: "crop", total: 2 }]);
  });

  it("returns 404 when the village does not exist", async () => {
    vi.mocked(repo.villageExists).mockResolvedValue(false);
    await expect(service.summaryByType(99)).rejects.toMatchObject({ code: "VILLAGE_NOT_FOUND" });
  });
});

