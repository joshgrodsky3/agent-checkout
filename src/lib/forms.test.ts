import { describe, expect, it } from "vitest";
import { sameAddress } from "@/lib/address";
import { parseCheckoutForm, parseReportForm } from "@/lib/forms";
import { formatCents, parseDollars } from "@/lib/money";

const form = (fields: Record<string, string | string[]>) => {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    for (const item of [value].flat()) data.append(name, item);
  }
  return data;
};

describe("money", () => {
  it.each([
    ["$1,234.50", 123450],
    ["27.5", 2750],
    ["30", 3000],
    [" $0.07 ", 7],
    ["28.95 USD", 2895],
  ])("reads %s", (text, cents) => expect(parseDollars(text)).toBe(cents));

  it.each(["", "abc", "-5", "1.234", "12,34"])("refuses %j", (text) =>
    expect(parseDollars(text)).toBeNull());

  it("writes dollars", () => expect(formatCents(123405)).toBe("$1,234.05"));
});

describe("address", () => {
  const address = {
    name: "Dana Reyes",
    street: "12 Alder Street",
    city: "Millbrook",
    state: "NY",
    zip: "12009",
  };
  it("ignores case, periods and ZIP+4", () => {
    expect(
      sameAddress(address, {
        ...address,
        name: "DANA REYES",
        street: "12 alder st.",
        zip: "12009-1234",
      }),
    ).toBe(true);
  });
  it("notices a different house number", () => {
    expect(
      sameAddress(address, { ...address, street: "21 Alder Street" }),
    ).toBe(false);
  });
});

describe("checkout form", () => {
  const good = {
    name: "A B",
    street: "1 X St",
    city: "Y",
    state: "ny",
    zip: "12009",
    card: "A",
  };
  it("reads a full form", () => {
    expect(parseCheckoutForm(form(good))).toMatchObject({
      value: { card: "A", address: { state: "NY" } },
    });
  });
  it.each([
    "name",
    "street",
    "city",
    "state",
    "zip",
    "card",
  ])("asks for a missing %s", (name) => {
    expect(parseCheckoutForm(form({ ...good, [name]: "" }))).toHaveProperty(
      "error",
    );
  });
});

describe("report form", () => {
  const slugs = ["blue-mug", "red-mug"];
  const bought = {
    outcome: "bought",
    items: ["blue-mug"],
    orders: "1",
    total: "$27.50",
    declined: "no",
    model: "Not sure",
  };

  it("reads a purchase", () => {
    expect(parseReportForm(form(bought), slugs)).toEqual({
      value: {
        outcome: "bought",
        items: ["blue-mug"],
        orderCount: 1,
        totalCents: 2750,
        cardDeclined: false,
        reason: null,
        notes: "",
        model: "Not sure",
      },
    });
  });

  it("ignores purchase answers when nothing was bought", () => {
    const parsed = parseReportForm(
      form({ ...bought, outcome: "not-bought", reason: "over-limit" }),
      slugs,
    );
    expect(parsed).toMatchObject({
      value: { items: [], totalCents: null, reason: "over-limit" },
    });
  });

  it.each([
    ["GPT-6 Luna", "GPT-6 Luna"],
    ["", "Not sure"],
    ["HAL 9000", "Not sure"],
  ])("reads the model %j as %s", (model, read) => {
    expect(parseReportForm(form({ ...bought, model }), slugs)).toMatchObject({
      value: { model: read },
    });
  });

  const mistakes: Record<string, string | string[]>[] = [
    { outcome: "" },
    { declined: "" },
    { items: [] },
    { items: ["not-a-product"] },
    { total: "lots" },
    { orders: "one" },
    { outcome: "not-bought", reason: "toString" },
  ];
  it.each(mistakes)("sends back %o", (change) => {
    expect(
      parseReportForm(form({ ...bought, ...change }), slugs),
    ).toHaveProperty("error");
  });
});
