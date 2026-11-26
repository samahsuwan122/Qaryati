import express from "express";

import { PrismaPopulationRepository } from "./modules/population/repositories/population.repository";

import {
  makeCreatePopulationRecordService,
  makeGetPopulationHistoryService,
  makeGetPopulationRecordByIdService,
  makeUpdatePopulationRecordService,
} from "./modules/population/services/population.service";

import { createPopulationRouter } from "./modules/population/routes/population.routes";

const app = express();
const PORT = Number(process.env.PORT) || 3000;

// Middleware to read JSON requests
app.use(express.json());

const populationRepository = new PrismaPopulationRepository();

const createPopulationRecord = makeCreatePopulationRecordService(populationRepository);
const getPopulationHistory = makeGetPopulationHistoryService(populationRepository);
const getPopulationRecordById = makeGetPopulationRecordByIdService(populationRepository);
const updatePopulationRecord = makeUpdatePopulationRecordService(populationRepository);

app.use(
  "/api/v1/population",
  createPopulationRouter(
    createPopulationRecord,
    getPopulationHistory,
    getPopulationRecordById,
    updatePopulationRecord,
  ),
);

// Health check endpoint
app.get("/api/v1/health", (req, res) => {
  res.status(200).json({
    status: "success",
    message: "Qaryati API is running",
  });
});

// Start the server
app.listen(PORT, () => {
  console.log(`Qaryati server running on port ${PORT}`);
});
