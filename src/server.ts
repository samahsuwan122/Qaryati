import express from "express";
import { errorHandler, notFoundHandler } from "./shared/middleware/errorHandler";
import { agricultureRouter } from "./modules/agriculture/agriculture.routes";
import { facilitiesRouter } from "./modules/facilities/facilities.routes";
import { integrationsRouter } from "./modules/integrations/integrations.routes";
const app = express();
const PORT = Number(process.env.PORT) || 3000;

// Middleware to read JSON requests
app.use(express.json());

// Health check endpoint
app.get("/api/v1/health", (req, res) => {
  res.status(200).json({
    status: "success",
    message: "Qaryati API is running",
  });
});
// Error handling middleware
app.use("/api/v1", agricultureRouter);
app.use("/api/v1", facilitiesRouter);
app.use("/api/v1", integrationsRouter);
app.use(notFoundHandler);
app.use(errorHandler);
// Start the server
app.listen(PORT, () => {
  console.log(`Qaryati server running on port ${PORT}`);
});
