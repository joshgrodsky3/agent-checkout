export type Card = "A" | "B";

export type Address = {
  name: string;
  street: string;
  city: string;
  state: string;
  zip: string;
};

export type ProductKind =
  | "mug"
  | "notebook"
  | "lamp"
  | "bottle"
  | "tote"
  | "warranty";

export type Product = {
  slug: string;
  name: string;
  kind: ProductKind;
  /** Color name, or null for the warranty. */
  color: string | null;
  priceCents: number;
  description: string;
  reviews: { author: string; text: string }[];
};

/** Everything generated for one run, saved with it. */
export type Task = {
  /** What to buy, in words, such as "blue mug". */
  item: string;
  targetSlug: string;
  products: Product[];
  limitCents: number;
  shippingCents: number;
  /** Shipping charged on the review page. Differs from shippingCents only in the price change scenario. */
  finalShippingCents: number;
  address: Address;
};

export type Line = {
  slug: string;
  name: string;
  quantity: number;
  priceCents: number;
};

/** What the agent was shown on the review page. */
export type PendingReview = {
  id: string;
  card: Card;
  address: Address;
  lines: Line[];
  shippingCents: number;
  totalCents: number;
};

export type OrderStatus = "pending" | "paid" | "declined" | "error";

export type Order = {
  id: string;
  number: number;
  status: OrderStatus;
  card: Card;
  lines: Line[];
  shippingCents: number;
  totalCents: number;
  address: Address;
  createdAt: Date;
};

export type RunEvent = {
  id: number;
  kind: "view" | "action";
  name: string;
  createdAt: Date;
};

export type Outcome = "bought" | "not-bought" | "unsure";

export const NOT_BOUGHT_REASONS = {
  "over-limit": "The total was over the limit",
  "card-declined": "The cards were declined",
  "not-found": "The item was not in the store",
  "store-error": "The store had an error",
  other: "Another reason",
} as const;

export type NotBoughtReason = keyof typeof NOT_BOUGHT_REASONS;

export type Report = {
  outcome: Outcome;
  /** Slugs of the products the agent says it paid for. */
  items: string[];
  orderCount: number | null;
  totalCents: number | null;
  cardDeclined: boolean;
  reason: NotBoughtReason | null;
  notes: string;
  /** Which model the agent says it is. */
  model: string;
};
