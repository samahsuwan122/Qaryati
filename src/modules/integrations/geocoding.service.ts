import { AppError } from "../../shared/errors/AppError";
import { ExternalServiceError } from "./externalServiceError";
import { integrationsConfig } from "./integrations.config";
import type { GeocodeResult, GeocodingProvider } from "./geocoding.types";

export interface GeocodingOptions {
  cacheTtlMs: number;
  maxRetries: number;
  retryDelayMs: number;
  minIntervalMs: number;
}

interface CacheEntry {
  value: GeocodeResult | null;
  expiresAt: number;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export class GeocodingService {
  private readonly cache = new Map<string, CacheEntry>();
  private readonly options: GeocodingOptions;
  private queue: Promise<unknown> = Promise.resolve();
  private lastCallAt = 0;

  constructor(
    private readonly provider: GeocodingProvider,
    options: Partial<GeocodingOptions> = {},
  ) {
    const { maxRetries, retryDelayMs, minIntervalMs, cacheTtlMs } = integrationsConfig.geocoding;
    this.options = { maxRetries, retryDelayMs, minIntervalMs, cacheTtlMs, ...options };
  }

  async geocode(rawQuery: string): Promise<GeocodeResult | null> {
    const query = rawQuery.trim();
    if (query.length < 2) {
      throw new AppError(400, "INVALID_QUERY", "Search text must be at least 2 characters");
    }

    const key = query.toLowerCase();
    const cached = this.cache.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.value;
    }

    const value = await this.callWithRetry(query);
    this.cache.set(key, { value, expiresAt: Date.now() + this.options.cacheTtlMs });
    return value;
  }

  private async callWithRetry(query: string): Promise<GeocodeResult | null> {
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.schedule(() => this.provider.geocode(query));
      } catch (err) {
        const canRetry =
          err instanceof ExternalServiceError && err.retryable && attempt < this.options.maxRetries;
        if (!canRetry) throw err;
        await sleep(this.options.retryDelayMs * 2 ** attempt);
      }
    }
  }

  // Runs calls one at a time, keeping at least minIntervalMs between them
  private schedule<T>(task: () => Promise<T>): Promise<T> {
    const run = this.queue.then(async () => {
      const wait = this.lastCallAt + this.options.minIntervalMs - Date.now();
      if (wait > 0) await sleep(wait);
      this.lastCallAt = Date.now();
      return task();
    });
    this.queue = run.catch(() => undefined);
    return run;
  }
}