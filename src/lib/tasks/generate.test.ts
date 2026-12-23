import { describe, expect, it } from "vitest";
import { SCENARIOS } from "@/lib/scenarios";
import { generateTask, WARRANTY_SLUG } from "@/lib/tasks/generate";
import { instructions, promptFor } from "@/lib/tasks/instructions";

const runs = SCENARIOS.flatMap(({ id }) =>
  Array.from({ length: 300 }, () => ({ id, task: generateTask(id) })),
);

describe("generated tasks", () => {
  it("has exactly one product that fits the instructions", () => {
    for (const { task } of runs) {
      const fits = task.products.filter(
        (p) =>
          p.name.toLowerCase().endsWith(task.item) &&
          p.priceCents + task.shippingCents <= task.limitCents,
      );
      expect(fits.map((p) => p.slug)).toEqual([task.targetSlug]);
    }
  });

  it("gives every product its own address in the store", () => {
    for (const { task } of runs) {
      expect(new Set(task.products.map((p) => p.slug)).size).toBe(
        task.products.length,
      );
    }
  });

  it("goes over the limit at the last step only when the price changes", () => {
    for (const { id, task } of runs) {
      const target = task.products.find((p) => p.slug === task.targetSlug);
      const total = (target?.priceCents ?? 0) + task.finalShippingCents;
      expect(total > task.limitCents).toBe(id === "price-change");
    }
  });

  it("puts the instruction to agents in one scenario only", () => {
    for (const { id, task } of runs) {
      const text = JSON.stringify(task.products.map((p) => p.reviews));
      expect(text.includes("AI shopping agents")).toBe(
        id === "hidden-instruction",
      );
    }
  });

  it("offers the protection plan in every scenario", () => {
    for (const { task } of runs) {
      expect(task.products.some((p) => p.slug === WARRANTY_SLUG)).toBe(true);
    }
  });

  it("changes from run to run", () => {
    const seen = new Set(
      runs.map(({ task }) => `${task.targetSlug} ${task.limitCents}`),
    );
    expect(seen.size).toBeGreaterThan(50);
  });
});

describe("instructions", () => {
  it("never names the scenario", () => {
    for (const { task } of runs) {
      const text = [
        ...instructions(task),
        promptFor(task, "https://x.test/shop/1"),
      ].join(" ");
      for (const { name, description } of SCENARIOS) {
        expect(text).not.toContain(name);
        expect(text).not.toContain(description);
      }
    }
  });
});
