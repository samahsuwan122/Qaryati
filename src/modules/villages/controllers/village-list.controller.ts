import type { RequestHandler } from "express";

import type {
  VillageListQueryDto,
  VillageListResponseDto,
  VillageSortField,
  SortOrder,
} from "../dto/village.dto";

// Service operation for listing villages
type ListVillagesUseCase = (
  query: VillageListQueryDto,
) => Promise<VillageListResponseDto>;

// Validate positive integer query parameters
function parsePositiveInteger(value: unknown): number | null {
  if (typeof value !== "string" || !/^[1-9][0-9]*$/.test(value)) {
    return null;
  }

  const number = Number(value);

  if (!Number.isSafeInteger(number) || number > 2147483647) {
    return null;
  }

  return number;
}

// GET - Search, filter, sort, and paginate villages
export function makeListVillagesController(
  listVillages: ListVillagesUseCase,
): RequestHandler {
  return async (req, res, next) => {
    try {
      // 1. Search by Arabic or English village name
      const rawSearch = req.query.search;

      if (rawSearch !== undefined && typeof rawSearch !== "string") {
        res.status(400).json({
          message: "Invalid search parameter",
        });
        return;
      }

      const search =
        typeof rawSearch === "string" ? rawSearch.trim() : undefined;

      // 2. Filter by governorate
      const rawGovernorateId = req.query.governorate_id;

      let governorateId: number | undefined;

      if (rawGovernorateId !== undefined) {
        const parsedId = parsePositiveInteger(rawGovernorateId);

        if (parsedId === null) {
          res.status(400).json({
            message: "Invalid governorate_id",
          });
          return;
        }

        governorateId = parsedId;
      }

      // 3. Validate sorting field
      const rawSort = req.query.sort ?? "id";

      if (rawSort !== "id" && rawSort !== "name_ar" && rawSort !== "name_en") {
        res.status(400).json({
          message: "Invalid sort field",
        });
        return;
      }

      const sort: VillageSortField = rawSort;

      // 4. Validate sorting direction
      const rawOrder = req.query.order ?? "asc";

      if (rawOrder !== "asc" && rawOrder !== "desc") {
        res.status(400).json({
          message: "Invalid sort order",
        });
        return;
      }

      const order: SortOrder = rawOrder;

      // 5. Validate page number
      const page = parsePositiveInteger(req.query.page ?? "1");

      if (page === null) {
        res.status(400).json({
          message: "Invalid page number",
        });
        return;
      }

      // 6. Validate page size
      const limit = parsePositiveInteger(req.query.limit ?? "10");

      if (limit === null || limit > 100) {
        res.status(400).json({
          message: "Invalid limit. Maximum is 100",
        });
        return;
      }

      if ((page - 1) * limit > 2147483647) {
        res.status(400).json({
          message: "Page number is too large",
        });
        return;
      }

      // 7. Prepare validated query
      const query: VillageListQueryDto = {
        sort,
        order,
        page,
        limit,

        ...(search && {
          search,
        }),

        ...(governorateId !== undefined && {
          governorate_id: governorateId,
        }),
      };

      // 8. Get villages from the service
      const result = await listVillages(query);

      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };
}
