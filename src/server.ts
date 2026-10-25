import { prisma } from './shared/prisma';
import { GeographyRepository } from './modules/villages/repositories/geography.repository';
import { GeographyService } from './modules/villages/services/geography.service';
import { createGeographyRouter } from './modules/villages/routes/geography.routes';
import { geographyErrorHandler } from './modules/villages/controllers/geography.controller';
import express from "express";

import { createVillageRouter } from "./modules/villages/routes/village.routes";

import {
  makeCreateVillageService,
  makeListVillagesService,
  makeGetVillageByIdService,
  makeUpdateVillageService,
  makeDeleteVillageService,
} from "./modules/villages/services/village.service";

import { PrismaVillageRepository } from "./modules/villages/repositories/village.repository";

const app = express();

const PORT = Number(process.env.PORT) || 3000;

// Read JSON requests
app.use(express.json());

// Health check endpoint
app.get("/api/v1/health", (req, res) => {
  res.status(200).json({
    status: "success",
    message: "Qaryati API is running",
  });
});

// Village & Geography module
const villageRepository = new PrismaVillageRepository();

// CREATE
const createVillageService = makeCreateVillageService(villageRepository);

// READ - List and search
const listVillagesService = makeListVillagesService(villageRepository);

// READ - Get by ID
const getVillageByIdService = makeGetVillageByIdService(villageRepository);

// UPDATE
const updateVillageService = makeUpdateVillageService(villageRepository);

// DELETE
const deleteVillageService = makeDeleteVillageService(villageRepository);

app.use('/api/v1', createGeographyRouter(new GeographyService(new GeographyRepository(prisma)), process.env.ENABLE_GEOGRAPHY_LOCAL_WRITES === 'true'));
// Register village routes
app.use(
  "/api/v1/villages",
  createVillageRouter(
    createVillageService,
    listVillagesService,
    getVillageByIdService,
    updateVillageService,
    deleteVillageService,
  ),
);

app.use((_req, res) => { res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Endpoint not found.' } }); });
app.use(geographyErrorHandler);
export { app };
// Start server
const host = process.env.NODE_ENV === 'development' && process.env.ENABLE_GEOGRAPHY_LOCAL_WRITES === 'true' ? '127.0.0.1' : undefined;
if (require.main === module) app.listen({ port: PORT, ...(host ? { host } : {}) }, () => {
  console.log(`Qaryati server running on port ${PORT}`);
});
