import express from "express";

import { createVillageRouter } from "./modules/villages/routes/village.routes";

import {
  makeCreateVillageService,
  makeListVillagesService,
  makeGetVillageByIdService,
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

// Service for creating villages
const createVillageService = makeCreateVillageService(villageRepository);

// Service for searching and listing villages
const listVillagesService = makeListVillagesService(villageRepository);

// Service for retrieving one village
const getVillageByIdService = makeGetVillageByIdService(villageRepository);

// Register village API routes
app.use(
  "/api/v1/villages",
  createVillageRouter(
    createVillageService,
    listVillagesService,
    getVillageByIdService,
  ),
);

// Start the server
app.listen(PORT, () => {
  console.log(`Qaryati server running on port ${PORT}`);
});
