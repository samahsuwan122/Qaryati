import express from "express";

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

// Start the server
app.listen(PORT, () => {
  console.log(`Qaryati server running on port ${PORT}`);
});
