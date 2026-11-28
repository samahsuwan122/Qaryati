import "dotenv/config";

export const integrationsConfig = {
  geocoding: {
    baseUrl: process.env.GEOCODING_BASE_URL ?? "https://nominatim.openstreetmap.org",
    timeoutMs: Number(process.env.GEOCODING_TIMEOUT_MS ?? 5000),
    userAgent: process.env.GEOCODING_USER_AGENT ?? "QaryatiStudentProject/1.0",
  },
};