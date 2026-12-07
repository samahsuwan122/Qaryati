// Backwards-compatible entry point. Keep a single PrismaClient instance for
// the application by re-exporting the canonical database client.
export { prisma } from "./database/prisma";
