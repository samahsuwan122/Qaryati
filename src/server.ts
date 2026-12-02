import "dotenv/config";
import express from "express";

import { prisma } from "./shared/database/prisma";
import { HttpError } from "./shared/errors/http-error";

// Authentication and user management
import { createAuthRoutes } from "./modules/users-auth/routes/auth.routes";
import { createUserManagementRoutes } from "./modules/users-auth/routes/user-management.routes";
import { PrismaUserRepository } from "./modules/users-auth/repositories/prisma-user.repository";

// Village module
import { createVillageRouter } from "./modules/villages/routes/village.routes";
import {
  makeCreateVillageService,
  makeListVillagesService,
  makeGetVillageByIdService,
  makeUpdateVillageService,
  makeDeleteVillageService,
} from "./modules/villages/services/village.service";
import { PrismaVillageRepository } from "./modules/villages/repositories/village.repository";

// Geography module
import { GeographyRepository } from "./modules/villages/repositories/geography.repository";
import { GeographyService } from "./modules/villages/services/geography.service";
import { createGeographyRouter } from "./modules/villages/routes/geography.routes";

// Population module
import { PrismaPopulationRepository } from "./modules/population/repositories/population.repository";
import {
  makeCreatePopulationRecordService,
  makeGetPopulationHistoryService,
  makeGetPopulationRecordByIdService,
  makeUpdatePopulationRecordService,
} from "./modules/population/services/population.service";
import { createPopulationRouter } from "./modules/population/routes/population.routes";

// History and Heritage module
import { PrismaHistoryHeritageRepository } from "./modules/history-heritage/repositories/history-heritage.repository";
import {
  makeCreateHistoricalEventService,
  makeGetHistoricalEventsService,
  makeGetHistoricalEventByIdService,
  makeUpdateHistoricalEventService,
  makeCreateHeritageItemService,
  makeGetHeritageItemsService,
  makeGetHeritageItemByIdService,
  makeUpdateHeritageItemService,
} from "./modules/history-heritage/services/history-heritage.service";
import { createHistoryHeritageRouter } from "./modules/history-heritage/routes/history-heritage.routes";

const app = express();

const PORT = Number(process.env.PORT) || 3000;

// Parse JSON requests
app.use(express.json());

// Health check
app.get("/api/v1/health", (_req, res) => {
  res.status(200).json({
    status: "success",
    message: "Qaryati API is running",
  });
});

// Initialize repositories
const userRepository = new PrismaUserRepository();
const villageRepository = new PrismaVillageRepository();
const geographyRepository = new GeographyRepository(prisma);
const populationRepository = new PrismaPopulationRepository();
const historyHeritageRepository = new PrismaHistoryHeritageRepository();

// Authentication routes
app.use("/api/v1/auth", createAuthRoutes(userRepository));

// User management routes
app.use("/api/v1/users", createUserManagementRoutes(userRepository));

// Village services
const createVillageService = makeCreateVillageService(villageRepository);
const listVillagesService = makeListVillagesService(villageRepository);
const getVillageByIdService = makeGetVillageByIdService(villageRepository);
const updateVillageService = makeUpdateVillageService(villageRepository);
const deleteVillageService = makeDeleteVillageService(villageRepository);

// Village routes
app.use(
  "/api/v1/villages",
  createVillageRouter(
    userRepository,
    createVillageService,
    listVillagesService,
    getVillageByIdService,
    updateVillageService,
    deleteVillageService,
  ),
);

// Geography routes
const geographyService = new GeographyService(geographyRepository);

app.use(
  "/api/v1",
  createGeographyRouter(
    userRepository,
    geographyService,
    process.env.ENABLE_GEOGRAPHY_LOCAL_WRITES === "true",
  ),
);

// Population services
const createPopulationRecord =
  makeCreatePopulationRecordService(populationRepository);
const getPopulationHistory =
  makeGetPopulationHistoryService(populationRepository);
const getPopulationRecordById =
  makeGetPopulationRecordByIdService(populationRepository);
const updatePopulationRecord =
  makeUpdatePopulationRecordService(populationRepository);

// Population routes
app.use(
  "/api/v1/population",
  createPopulationRouter(
    userRepository,
    createPopulationRecord,
    getPopulationHistory,
    getPopulationRecordById,
    updatePopulationRecord,
  ),
);

// History and Heritage services
const createHistoricalEvent = makeCreateHistoricalEventService(
  historyHeritageRepository,
);
const getHistoricalEvents = makeGetHistoricalEventsService(
  historyHeritageRepository,
);
const getHistoricalEventById = makeGetHistoricalEventByIdService(
  historyHeritageRepository,
);
const updateHistoricalEvent = makeUpdateHistoricalEventService(
  historyHeritageRepository,
);

const createHeritageItem = makeCreateHeritageItemService(
  historyHeritageRepository,
);
const getHeritageItems = makeGetHeritageItemsService(historyHeritageRepository);
const getHeritageItemById = makeGetHeritageItemByIdService(
  historyHeritageRepository,
);
const updateHeritageItem = makeUpdateHeritageItemService(
  historyHeritageRepository,
);

// History and Heritage routes
app.use(
  "/api/v1/history-heritage",
  createHistoryHeritageRouter(
    userRepository,
    createHistoricalEvent,
    getHistoricalEvents,
    getHistoricalEventById,
    updateHistoricalEvent,
    createHeritageItem,
    getHeritageItems,
    getHeritageItemById,
    updateHeritageItem,
  ),
);

// Global HTTP error handler
app.use(
  (
    error: Error,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ): void => {
    if (error instanceof HttpError) {
      res.status(error.statusCode).json({
        status: "error",
        message: error.message,
      });
      return;
    }

    const parserErrorType = (error as Error & { type?: string }).type;

    if (parserErrorType === "entity.parse.failed") {
      res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "Invalid JSON body.",
        },
      });
      return;
    }

    if (parserErrorType === "entity.too.large") {
      res.status(413).json({
        error: {
          code: "PAYLOAD_TOO_LARGE",
          message: "JSON body exceeds the request size limit.",
        },
      });
      return;
    }

    console.error("Unhandled server error:", error);

    res.status(500).json({
      status: "error",
      message: "Internal server error.",
    });
  },
);

// Start server
async function startServer(): Promise<void> {
  try {
    await prisma.$connect();

    console.log("Database connected successfully.");

    const jwtConfigured = Boolean(
      process.env.JWT_SECRET && process.env.JWT_SECRET.length >= 32,
    );

    console.log("JWT configured:", jwtConfigured);

    if (!jwtConfigured) {
      throw new Error(
        "JWT_SECRET must be configured with at least 32 characters.",
      );
    }

    app.listen(PORT, () => {
      console.log(`Qaryati server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Failed to start Qaryati server:", error);

    await prisma.$disconnect();

    process.exit(1);
  }
}

if (require.main === module) void startServer();

export { app };
