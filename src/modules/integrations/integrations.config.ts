import "dotenv/config";

export const integrationsConfig = {
  geocoding: {
    baseUrl: process.env.GEOCODING_BASE_URL ?? "https://nominatim.openstreetmap.org",
    timeoutMs: Number(process.env.GEOCODING_TIMEOUT_MS ?? 5000),
    userAgent: process.env.GEOCODING_USER_AGENT ?? "QaryatiStudentProject/1.0",
    maxRetries: Number(process.env.GEOCODING_MAX_RETRIES ?? 2),
    retryDelayMs: Number(process.env.GEOCODING_RETRY_DELAY_MS ?? 500),
    minIntervalMs: Number(process.env.GEOCODING_MIN_INTERVAL_MS ?? 1100),
    cacheTtlMs: Number(process.env.GEOCODING_CACHE_TTL_MS ?? 24 * 60 * 60 * 1000),
  },
};