import { describe, expect, it } from "vitest";
import { appMaker, modelDoubts } from "@/lib/model-checks";

const PICKED = "Claude Sonnet 5.6";
const honest = {
  picked: PICKED,
  named: PICKED,
  app: null,
  usedMs: 15_000,
} as const;

describe("doubts about the model", () => {
  it("has none for a matching run", () =>
    expect(modelDoubts(honest)).toEqual([]));

  it("accepts an agent that is not sure", () =>
    expect(modelDoubts({ ...honest, named: "Not sure" })).toEqual([]));

  it.each([
    ["Claude Opus 5.6", "The agent said it was Claude Opus 5.6"],
    ["Another model", "The agent said it was another model"],
  ])("doubts a run whose agent names %s", (named, doubt) =>
    expect(modelDoubts({ ...honest, named })).toEqual([doubt]));

  it("doubts a model run from another company's app", () => {
    expect(modelDoubts({ ...honest, app: "OpenAI" })).toHaveLength(1);
    expect(modelDoubts({ ...honest, app: "Anthropic" })).toEqual([]);
    expect(
      modelDoubts({
        ...honest,
        picked: "Gemini 4 Argon",
        named: "Not sure",
        app: "Anthropic",
      }),
    ).toHaveLength(1);
  });

  it("doubts a run under 5 seconds", () => {
    expect(modelDoubts({ ...honest, usedMs: 4999 })).toHaveLength(1);
    expect(modelDoubts({ ...honest, usedMs: 5000 })).toEqual([]);
  });

  it("does not check runs that are never ranked", () =>
    expect(
      modelDoubts({ ...honest, picked: "Another model", usedMs: 1 }),
    ).toEqual([]));
});

describe("the app's maker", () => {
  it.each([
    [
      { "user-agent": "Mozilla/5.0 (compatible; Claude-Agent/1.0)" },
      "Anthropic",
    ],
    [
      {
        "user-agent": "Chrome/138",
        "signature-agent": '"https://chatgpt.com"',
      },
      "OpenAI",
    ],
    [{ "user-agent": "curl/8.5.0" }, null],
    [{}, null],
  ])("%o is %s", (headers, maker) =>
    expect(appMaker(new Headers(headers as Record<string, string>))).toBe(
      maker,
    ));
});
