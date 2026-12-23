import { describe, expect, it, vi } from "vitest";
import { rank, type Tally } from "@/lib/leaderboard";
import { SCENARIOS } from "@/lib/scenarios";

vi.mock("server-only", () => ({}));

const [OPUS, HAIKU, LUNA] = [
  "Claude Opus 5.6",
  "Claude Haiku 5.5",
  "GPT-6 Luna",
];

/** The same result in every scenario, unless changed by position. */
const all = (
  model: string,
  medianMs: number,
  changes: Record<number, Partial<Tally>> = {},
): Tally[] =>
  SCENARIOS.map(({ id }, index) => ({
    model,
    scenario: id,
    runs: 1,
    passed: 1,
    medianMs,
    ...changes[index],
  }));

const names = (tallies: Tally[], sort: "accuracy" | "time" = "accuracy") =>
  rank(tallies, null, sort).ranked.map((entry) => entry.model);

const missed = { passed: 0, medianMs: null };

describe("ranking models", () => {
  it("puts accuracy first and breaks ties on time", () => {
    const tallies = [
      ...all(OPUS, 9000),
      ...all(HAIKU, 5000),
      ...all(LUNA, 1000, { 0: { runs: 2 } }),
    ];
    expect(names(tallies)).toEqual([HAIKU, OPUS, LUNA]);
  });

  it("treats the same average as a tie, whatever order it was added in", () => {
    const third = { runs: 3, passed: 1 };
    const tallies = [
      ...all(OPUS, 9000, { 2: third }),
      ...all(HAIKU, 5000, { 1: third }),
    ];
    expect(names(tallies)).toEqual([HAIKU, OPUS]);
    expect(names([...tallies].reverse())).toEqual([HAIKU, OPUS]);
  });

  it("can put time first", () => {
    const tallies = [
      ...all(OPUS, 9000),
      ...all(LUNA, 1000, { 0: { runs: 2 } }),
    ];
    expect(names(tallies, "time")).toEqual([LUNA, OPUS]);
  });

  it("counts every scenario the same", () => {
    const { ranked } = rank(
      all(OPUS, 1000, { 0: { runs: 100, passed: 100 }, 1: missed }),
      null,
      "accuracy",
    );
    expect(ranked[0].accuracy).toBeCloseTo(0.8);
    expect(ranked[0].runs).toBe(104);
  });

  it("gives no overall time when a scenario was never passed", () => {
    const tallies = [...all(LUNA, 1000, { 2: missed }), ...all(OPUS, 9000)];
    const { ranked } = rank(tallies, null, "time");
    expect(ranked.map((entry) => entry.ms)).toEqual([9000, null]);
  });

  it("waits for every scenario before ranking a model", () => {
    const tallies = all(OPUS, 1000).slice(0, 2);
    expect(rank(tallies, null, "accuracy")).toEqual({
      ranked: [],
      unranked: [{ model: OPUS, scenarios: 2 }],
    });
    expect(rank(tallies, SCENARIOS[0].id, "accuracy").ranked).toHaveLength(1);
  });

  it("leaves out names that are not on the list", () => {
    expect(rank(all("Another model", 1), null, "accuracy")).toEqual({
      ranked: [],
      unranked: [],
    });
  });
});
