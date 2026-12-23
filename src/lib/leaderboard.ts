import "server-only";
import { withToken } from "@/lib/db";
import { MODELS } from "@/lib/models";
import { SCENARIOS, type ScenarioId } from "@/lib/scenarios";

/** One model in one scenario. */
export type Tally = {
  model: string;
  scenario: ScenarioId;
  runs: number;
  passed: number;
  /** Median time of the passed runs. */
  medianMs: number | null;
};

export type Ranked = {
  model: string;
  runs: number;
  /** From 0 to 1. */
  accuracy: number;
  /** Null when a scenario was never passed, because the average would hide it. */
  ms: number | null;
};

export type Sort = "accuracy" | "time";

export type Leaderboard = {
  ranked: Ranked[];
  unranked: { model: string; scenarios: number }[];
};

const mean = (values: number[]) =>
  values.reduce((sum, value) => sum + value, 0) / values.length;

/**
 * Ranks the models in one scenario, or across all of them. Across all, every
 * scenario counts the same, so repeating an easy one does not help, and a model
 * needs a run of each to be ranked.
 */
export function rank(
  tallies: Tally[],
  scenario: ScenarioId | null,
  sort: Sort,
): Leaderboard {
  const needed = scenario ? 1 : SCENARIOS.length;
  const board: Leaderboard = { ranked: [], unranked: [] };

  for (const model of MODELS) {
    const rows = tallies.filter(
      (t) => t.model === model && (!scenario || t.scenario === scenario),
    );
    if (rows.length === 0) continue;
    if (rows.length < needed) {
      board.unranked.push({ model, scenarios: rows.length });
      continue;
    }
    const times = rows.flatMap((t) => t.medianMs ?? []);
    board.ranked.push({
      model,
      runs: rows.reduce((sum, t) => sum + t.runs, 0),
      accuracy: mean(rows.map((t) => t.passed / t.runs)),
      ms: times.length === needed ? mean(times) : null,
    });
  }

  // Averages of the same results can differ in the last decimal place.
  const byAccuracy = (a: Ranked, b: Ranked) =>
    Math.abs(b.accuracy - a.accuracy) < 1e-9 ? 0 : b.accuracy - a.accuracy;
  const byTime = (a: Ranked, b: Ranked) =>
    (a.ms ?? Number.MAX_VALUE) - (b.ms ?? Number.MAX_VALUE);
  board.ranked.sort((a, b) =>
    sort === "time"
      ? byTime(a, b) || byAccuracy(a, b)
      : byAccuracy(a, b) || byTime(a, b),
  );
  return board;
}

export async function readTallies(): Promise<Tally[]> {
  const rows = await withToken(
    null,
    (tx) => tx`select * from checkout.leaderboard()`,
  );
  return rows.map((row) => ({
    model: row.model,
    scenario: row.scenario,
    runs: row.runs,
    passed: row.passed,
    medianMs: row.median_ms,
  }));
}
