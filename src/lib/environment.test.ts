import { describe, expect, it } from "vitest";
import { paymentMode, rejectLiveKeys } from "@/lib/environment";

// Built at run time so secret scanners do not mistake these for real keys.
const key = (kind: string, mode: string) => `${kind}_${mode}_${"x".repeat(12)}`;

describe("live key check", () => {
  it.each([
    "sk",
    "rk",
    "pk",
  ])("rejects a live %s key in any variable", (kind) => {
    expect(() => rejectLiveKeys({ ANYTHING: key(kind, "live") })).toThrow(
      /ANYTHING holds a live Stripe key/,
    );
  });

  it("sees through quotes and spaces", () => {
    expect(() => rejectLiveKeys({ A: ` "${key("sk", "live")}" ` })).toThrow();
  });

  it("does not print the key", () => {
    const live = key("sk", "live");
    let message = "";
    try {
      rejectLiveKeys({ A: live });
    } catch (error) {
      message = String(error);
    }
    expect(message).not.toBe("");
    expect(message).not.toContain(live);
  });

  it("rejects a live key even when the simulator is on", () => {
    expect(() =>
      paymentMode({ PAYMENTS: "simulator", OTHER: key("sk", "live") }),
    ).toThrow();
  });
});

describe("payment mode", () => {
  it("uses Stripe with a test key", () => {
    expect(paymentMode({ STRIPE_SECRET_KEY: key("sk", "test") })).toBe(
      "stripe",
    );
    expect(paymentMode({ STRIPE_SECRET_KEY: key("rk", "test") })).toBe(
      "stripe",
    );
  });

  it("refuses to run without a key", () => {
    expect(() => paymentMode({})).toThrow();
    expect(() => paymentMode({ STRIPE_SECRET_KEY: "nonsense" })).toThrow();
  });

  it("refuses the simulator on Vercel", () => {
    expect(paymentMode({ PAYMENTS: "simulator" })).toBe("simulator");
    expect(() => paymentMode({ PAYMENTS: "simulator", VERCEL: "1" })).toThrow();
  });
});
