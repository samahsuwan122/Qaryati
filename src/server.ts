import "dotenv/config";
import express from "express";

import { prisma } from "./shared/database/prisma";
import { globalErrorHandler } from "./shared/errors/global-error-handler";
import { notFoundHandler } from "./shared/middleware/errorHandler";

// Authentication and user management
import { createAuthRoutes } from "./modules/users-auth/routes/auth.routes";
import { createUserManagementRoutes } from "./modules/users-auth/routes/user-management.routes";
import { PrismaUserRepository } from "./modules/users-auth/repositories/prisma-user.repository";

// Village and geography
import { createVillageRouter } from "./modules/villages/routes/village.routes";
import {
  makeCreateVillageService,
  makeListVillagesService,
  makeGetVillageByIdService,
  makeUpdateVillageService,
  makeDeleteVillageService,
} from "./modules/villages/services/village.service";
import { PrismaVillageRepository } from "./modules/villages/repositories/village.repository";
import { GeographyRepository } from "./modules/villages/repositories/geography.repository";
import { GeographyService } from "./modules/villages/services/geography.service";
import { createGeographyRouter } from "./modules/villages/routes/geography.routes";

// Population
import { PrismaPopulationRepository } from "./modules/population/repositories/population.repository";
import {
  makeCreatePopulationRecordService,
  makeGetPopulationHistoryService,
  makeGetPopulationRecordByIdService,
  makeUpdatePopulationRecordService,
} from "./modules/population/services/population.service";
import { createPopulationRouter } from "./modules/population/routes/population.routes";

// History and heritage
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

// Agriculture, facilities, and external integrations
import { createAgricultureRouter } from "./modules/agriculture/agriculture.routes";
import { createFacilitiesRouter } from "./modules/facilities/facilities.routes";
import { createIntegrationsRouter } from "./modules/integrations/integrations.routes";

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json());

app.get("/api/v1/health", (_req, res) => {
  res.status(200).json({ status: "success", message: "Qaryati API is running" });
});

const userRepository = new PrismaUserRepository();
const villageRepository = new PrismaVillageRepository();
const geographyRepository = new GeographyRepository(prisma);
const populationRepository = new PrismaPopulationRepository();
const historyHeritageRepository = new PrismaHistoryHeritageRepository();

app.use("/api/v1/auth", createAuthRoutes(userRepository));
app.use("/api/v1/users", createUserManagementRoutes(userRepository));

app.use(
  "/api/v1/villages",
  createVillageRouter(
    userRepository,
    makeCreateVillageService(villageRepository),
    makeListVillagesService(villageRepository),
    makeGetVillageByIdService(villageRepository),
    makeUpdateVillageService(villageRepository),
    makeDeleteVillageService(villageRepository),
  ),
);

app.use(
  "/api/v1",
  createGeographyRouter(
    userRepository,
    new GeographyService(geographyRepository),
    process.env.ENABLE_GEOGRAPHY_LOCAL_WRITES === "true",
  ),
);

app.use(
  "/api/v1/population",
  createPopulationRouter(
    userRepository,
    makeCreatePopulationRecordService(populationRepository),
    makeGetPopulationHistoryService(populationRepository),
    makeGetPopulationRecordByIdService(populationRepository),
    makeUpdatePopulationRecordService(populationRepository),
  ),
);

const historyServiceArgs = [
  makeCreateHistoricalEventService(historyHeritageRepository),
  makeGetHistoricalEventsService(historyHeritageRepository),
  makeGetHistoricalEventByIdService(historyHeritageRepository),
  makeUpdateHistoricalEventService(historyHeritageRepository),
  makeCreateHeritageItemService(historyHeritageRepository),
  makeGetHeritageItemsService(historyHeritageRepository),
  makeGetHeritageItemByIdService(historyHeritageRepository),
  makeUpdateHeritageItemService(historyHeritageRepository),
] as const;

app.use(
  "/api/v1/history-heritage",
  createHistoryHeritageRouter(userRepository, ...historyServiceArgs),
);

app.use("/api/v1", createAgricultureRouter(userRepository));
app.use("/api/v1", createFacilitiesRouter(userRepository));
app.use("/api/v1", createIntegrationsRouter(userRepository));

// Keep 404 handling after every route, then pass errors to the shared handler.
app.use(notFoundHandler);
app.use(globalErrorHandler);
async function startServer(): Promise<void> {
  try {
    await prisma.$connect();
    console.log("Database connected successfully.");

    const jwtConfigured = Boolean(
      process.env.JWT_SECRET && process.env.JWT_SECRET.length >= 32,
    );
    console.log("JWT configured:", jwtConfigured);
    if (!jwtConfigured) {
      throw new Error("JWT_SECRET must be configured with at least 32 characters.");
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
