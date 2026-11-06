
import "dotenv/config";
import express from "express";

import { HttpError } from "./shared/errors/http-error";
import { prisma } from "./shared/database/prisma";

import { createAuthRoutes } from "./modules/users-auth/routes/auth.routes";
import { createUserManagementRoutes } from "./modules/users-auth/routes/user-management.routes";
import { createVillageRoutes } from "./modules/villages/routes/village.routes";
import { PrismaUserRepository } from "./modules/users-auth/repositories/prisma-user.repository";

const app = express();
const PORT = Number(process.env.PORT) || 3000;

// Middleware to parse JSON requests
app.use(express.json());

// Health check endpoint
app.get("/api/v1/health", (req, res) => {
  res.status(200).json({
    status: "success",
    message: "Qaryati API is running",
  });
});

// Initialize user repository
const userRepository = new PrismaUserRepository();

// Authentication routes
app.use("/api/v1/auth", createAuthRoutes(userRepository));

// User management routes
app.use(
  "/api/v1/users",
  createUserManagementRoutes(userRepository)
);

// Village routes
app.use(
  "/api/v1/villages",
  createVillageRoutes(userRepository)
);

// Global error handler
app.use(
  (
    error: Error,
    req: express.Request,
    res: express.Response,
    next: express.NextFunction
  ): void => {
    // Handle expected HTTP errors
    if (error instanceof HttpError) {
      res.status(error.statusCode).json({
        status: "error",
        message: error.message,
      });
      return;
    }

    // Handle unexpected server errors
    console.error("Unhandled server error:", error);

    res.status(500).json({
      status: "error",
      message: "Internal server error.",
    });
  }
);

// Start server
async function startServer() {
  try {
    await prisma.$connect();

    console.log("Database connected successfully.");

    // Temporary JWT configuration check
    const jwtConfigured = Boolean(
      process.env.JWT_SECRET &&
      process.env.JWT_SECRET.length >= 32
    );

    console.log("JWT configured:", jwtConfigured);

    if (!jwtConfigured) {
      throw new Error(
        "JWT_SECRET must be configured with at least 32 characters."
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

void startServer();
