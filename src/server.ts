import express from "express";

import { PrismaPopulationRepository } from "./modules/population/repositories/population.repository";

import {
  makeCreatePopulationRecordService,
  makeGetPopulationHistoryService,
  makeGetPopulationRecordByIdService,
  makeUpdatePopulationRecordService,
} from "./modules/population/services/population.service";

import { createPopulationRouter } from "./modules/population/routes/population.routes";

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

// Middleware to read JSON requests
app.use(express.json());

const populationRepository = new PrismaPopulationRepository();

const createPopulationRecord = makeCreatePopulationRecordService(populationRepository);
const getPopulationHistory = makeGetPopulationHistoryService(populationRepository);
const getPopulationRecordById = makeGetPopulationRecordByIdService(populationRepository);
const updatePopulationRecord = makeUpdatePopulationRecordService(populationRepository);
// History and Heritage module
const historyHeritageRepository = new PrismaHistoryHeritageRepository();

const createHistoricalEvent = makeCreateHistoricalEventService(historyHeritageRepository);
const getHistoricalEvents = makeGetHistoricalEventsService(historyHeritageRepository);
const getHistoricalEventById = makeGetHistoricalEventByIdService(historyHeritageRepository);
const updateHistoricalEvent = makeUpdateHistoricalEventService(historyHeritageRepository);

const createHeritageItem = makeCreateHeritageItemService(historyHeritageRepository);
const getHeritageItems = makeGetHeritageItemsService(historyHeritageRepository);
const getHeritageItemById = makeGetHeritageItemByIdService(historyHeritageRepository);
const updateHeritageItem = makeUpdateHeritageItemService(historyHeritageRepository);

app.use(
  "/api/v1/population",
  createPopulationRouter(
    createPopulationRecord,
    getPopulationHistory,
    getPopulationRecordById,
    updatePopulationRecord,
  ),
);

app.use(
  "/api/v1/history-heritage",
  createHistoryHeritageRouter(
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
