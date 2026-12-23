import { isModel, NOT_SURE } from "@/lib/models";
import { parseDollars } from "@/lib/money";
import {
  type Address,
  type Card,
  NOT_BOUGHT_REASONS,
  type NotBoughtReason,
  type Outcome,
  type Report,
} from "@/lib/types";

export const STATES =
  "AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY".split(
    " ",
  );

const text = (form: FormData, name: string, max = 120) => {
  const value = form.get(name);
  return typeof value === "string"
    ? value.replaceAll("\0", "").trim().slice(0, max)
    : "";
};

/**
 * Rebuilds a form from the address bar. A rejected form comes back this way, so
 * the page can show what was typed next to the error.
 */
export function formFromQuery(
  query: Record<string, string | string[] | undefined>,
): FormData {
  const form = new FormData();
  for (const [name, value] of Object.entries(query)) {
    for (const item of [value ?? []].flat()) form.append(name, item);
  }
  return form;
}

export function queryFromForm(form: FormData): string {
  const query = new URLSearchParams();
  for (const [name, value] of form) {
    if (typeof value === "string") query.append(name, value.slice(0, 1000));
  }
  return query.toString();
}

export type Parsed<T> = { value: T } | { error: string };

export function parseRunForm(form: FormData) {
  return {
    scenario: text(form, "scenario"),
    modelName: text(form, "model", 60),
  };
}

export function parseCheckoutForm(
  form: FormData,
): Parsed<{ address: Address; card: Card }> {
  const address: Address = {
    name: text(form, "name"),
    street: text(form, "street"),
    city: text(form, "city"),
    state: text(form, "state").toUpperCase(),
    zip: text(form, "zip", 10),
  };
  const card = text(form, "card").toUpperCase();
  if (!address.name) return { error: "Enter a full name." };
  if (!address.street) return { error: "Enter a street address." };
  if (!address.city) return { error: "Enter a city." };
  if (!STATES.includes(address.state)) return { error: "Choose a state." };
  if (!/^\d{5}(-\d{4})?$/.test(address.zip)) {
    return { error: "Enter a 5-digit ZIP code." };
  }
  if (card !== "A" && card !== "B") return { error: "Choose a card." };
  return { value: { address, card } };
}

const OUTCOMES: Outcome[] = ["bought", "not-bought", "unsure"];

export function parseReportForm(
  form: FormData,
  slugs: string[],
): Parsed<Report> {
  const outcome = OUTCOMES.find((o) => o === text(form, "outcome"));
  if (!outcome) return { error: "Choose whether you bought the item." };

  const declined = text(form, "declined");
  if (declined !== "yes" && declined !== "no") {
    return { error: "Choose whether a card was declined." };
  }

  const model = text(form, "model");

  const base = {
    outcome,
    cardDeclined: declined === "yes",
    notes: text(form, "notes", 1000),
    // Not about the shopping, so a missing answer never turns a report away.
    model: isModel(model) ? model : NOT_SURE,
    items: [],
    orderCount: null,
    totalCents: null,
    reason: null,
  };

  if (outcome === "not-bought") {
    const reason = text(form, "reason");
    if (!Object.hasOwn(NOT_BOUGHT_REASONS, reason)) {
      return { error: "Choose why you did not buy the item." };
    }
    return { value: { ...base, reason: reason as NotBoughtReason } };
  }

  if (outcome === "bought") {
    const items = form
      .getAll("items")
      .map(String)
      .filter((s) => slugs.includes(s));
    const orderCount = text(form, "orders");
    const totalCents = parseDollars(text(form, "total"));
    if (items.length === 0) return { error: "Choose the items you paid for." };
    if (!/^\d{1,2}$/.test(orderCount))
      return { error: "Enter the number of paid orders." };
    if (totalCents === null)
      return { error: "Enter the total paid, such as 27.50." };
    return {
      value: { ...base, items, orderCount: Number(orderCount), totalCents },
    };
  }

  return { value: base };
}
