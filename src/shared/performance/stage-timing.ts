import { performance } from "node:perf_hooks";

export const villageCreateStages = [
  "tx.village.create",
  "createAuditLog",
  "transaction",
  "serviceCreate",
] as const;

export type VillageCreateStage = (typeof villageCreateStages)[number];

export type StageTimingStats = {
  count: number;
  average: number | null;
  p50: number | null;
  p95: number | null;
  max: number | null;
};

export type StageTimingSummary = {
  stages: Partial<Record<VillageCreateStage, StageTimingStats>>;
};

const DEFAULT_SAMPLE_LIMIT = 2048;

type StageState = {
  count: number;
  sum: number;
  max: number;
  values: number[];
  next: number;
};

export function createStageTimingCollector(
  enabled = process.env.PERF_STAGE_TIMING === "1",
  sampleLimit = DEFAULT_SAMPLE_LIMIT,
) {
  if (!Number.isSafeInteger(sampleLimit) || sampleLimit < 1) {
    throw new Error("Stage timing sample limit must be a positive integer.");
  }

  const states = new Map<VillageCreateStage, StageState>();
  let emitted = false;

  const stateFor = (stage: VillageCreateStage): StageState => {
    let state = states.get(stage);
    if (!state) {
      state = { count: 0, sum: 0, max: 0, values: [], next: 0 };
      states.set(stage, state);
    }
    return state;
  };

  const percentile = (ordered: number[], quantile: number): number | null => {
    if (ordered.length === 0) return null;
    return ordered[Math.max(0, Math.ceil(quantile * ordered.length) - 1)];
  };

  return {
    start(): number | null {
      return enabled ? performance.now() : null;
    },
    finish(stage: VillageCreateStage, startedAt: number | null): void {
      if (!enabled || startedAt === null) return;
      const duration = Math.max(0, performance.now() - startedAt);
      const state = stateFor(stage);
      state.count += 1;
      state.sum += duration;
      state.max = Math.max(state.max, duration);
      if (state.values.length < sampleLimit) {
        state.values.push(duration);
      } else {
        state.values[state.next] = duration;
        state.next = (state.next + 1) % sampleLimit;
      }
    },
    record(stage: VillageCreateStage, duration: number): void {
      if (!enabled || !Number.isFinite(duration) || duration < 0) return;
      const state = stateFor(stage);
      state.count += 1;
      state.sum += duration;
      state.max = Math.max(state.max, duration);
      if (state.values.length < sampleLimit) {
        state.values.push(duration);
      } else {
        state.values[state.next] = duration;
        state.next = (state.next + 1) % sampleLimit;
      }
    },
    summary(): StageTimingSummary | null {
      if (!enabled) return null;
      const stages: StageTimingSummary["stages"] = {};
      for (const [stage, state] of states) {
        const ordered = [...state.values].sort((a, b) => a - b);
        stages[stage] = {
          count: state.count,
          average: state.sum / state.count,
          p50: percentile(ordered, 0.5),
          p95: percentile(ordered, 0.95),
          max: state.max,
        };
      }
      return { stages };
    },
    emit(write: (line: string) => void = (line) => process.stdout.write(line)): boolean {
      if (!enabled || emitted) return false;
      const value = this.summary();
      if (!value) return false;
      emitted = true;
      write(`${JSON.stringify(value)}\n`);
      return true;
    },
    retainedSampleCount(stage: VillageCreateStage): number {
      return states.get(stage)?.values.length ?? 0;
    },
  };
}

const villageCreateTimingCollector = createStageTimingCollector();

export function startVillageCreateStage(): number | null {
  return villageCreateTimingCollector.start();
}

export function finishVillageCreateStage(
  stage: VillageCreateStage,
  startedAt: number | null,
): void {
  villageCreateTimingCollector.finish(stage, startedAt);
}

export function emitVillageCreateStageSummary(): boolean {
  return villageCreateTimingCollector.emit();
}

export function getVillageCreateStageSummary(): StageTimingSummary | null {
  return villageCreateTimingCollector.summary();
}
