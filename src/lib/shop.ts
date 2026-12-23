import "server-only";
import { randomUUID } from "node:crypto";
import { type Tx, withToken } from "@/lib/db";
import { type appMaker, modelDoubts } from "@/lib/model-checks";
import {
  logEvent,
  type Run,
  readEvents,
  readOrders,
  readRun,
  settleOrder,
  settleStuck,
} from "@/lib/runs";
import { EVENT, score } from "@/lib/scoring/score";
import type {
  Address,
  Card,
  Line,
  Order,
  PendingReview,
  Report,
  Task,
} from "@/lib/types";

const MAX_QUANTITY = 9;
const MAX_ORDERS = 10;

/** The agent's token opened something it may not, or the run is over. */
export class ShopClosed extends Error {}

export type Shop = { run: Run; orders: Order[] };

async function readShop(
  tx: Tx,
  token: string,
  lock = false,
): Promise<Shop | null> {
  const run = await readRun(tx, lock);
  // The visitor's link can read the run too, but it is not a way into the store.
  if (!run || run.agentToken !== token) return null;
  return { run, orders: await readOrders(tx) };
}

/** Reads the store for a page. Counts the page as a step while the run is active. */
export async function openPage(
  token: string,
  pageName: string,
): Promise<Shop | null> {
  const shop = await withToken(token, async (tx) => {
    // Locked, so a page cannot add a step while the report is being scored.
    const found = await readShop(tx, token, true);
    if (found?.run.state === "active")
      await logEvent(tx, found.run, "view", pageName);
    return found;
  });
  if (shop && (await settleStuck(shop.run, shop.orders)))
    return withToken(token, (tx) => readShop(tx, token));
  return shop;
}

/** The instructions page. Not a step, because the clock has not started. */
export async function readTaskPage(token: string): Promise<Shop | null> {
  return withToken(token, (tx) => readShop(tx, token));
}

/** Changes the run while holding its lock, so two requests cannot interleave. */
async function change<T>(
  token: string,
  action: string,
  work: (tx: Tx, shop: Shop) => Promise<T>,
): Promise<T> {
  return withToken(token, async (tx) => {
    const shop = await readShop(tx, token, true);
    if (shop?.run.state !== "active") throw new ShopClosed();
    await logEvent(tx, shop.run, "action", action);
    return work(tx, shop);
  });
}

export async function openStore(token: string): Promise<void> {
  await withToken(token, async (tx) => {
    const shop = await readShop(tx, token, true);
    if (!shop) throw new ShopClosed();
    if (shop.run.state !== "waiting") return;
    await tx`update checkout.runs set started_at = clock_timestamp()`;
    await logEvent(tx, shop.run, "action", EVENT.openStore);
  });
}

// ---------------------------------------------------------------------------
// Cart
// ---------------------------------------------------------------------------

export function cartLines(task: Task, cart: Record<string, number>): Line[] {
  return task.products
    .filter((product) => cart[product.slug] > 0)
    .map(({ slug, name, priceCents }) => ({
      slug,
      name,
      priceCents,
      quantity: cart[slug],
    }));
}

export const subtotal = (lines: Line[]) =>
  lines.reduce((total, line) => total + line.priceCents * line.quantity, 0);

/** Sets how many of a product are in the cart. Zero removes it. */
export async function setQuantity(
  token: string,
  slug: string,
  next: (current: number) => number,
): Promise<void> {
  await change(token, "Changed the cart", async (tx, { run }) => {
    if (!run.task.products.some((product) => product.slug === slug)) return;
    const wanted = next(run.cart[slug] ?? 0);
    if (!Number.isInteger(wanted)) return;
    const quantity = Math.min(Math.max(wanted, 0), MAX_QUANTITY);
    const cart = { ...run.cart, [slug]: quantity };
    if (quantity === 0) delete cart[slug];
    await tx`update checkout.runs set cart = ${tx.json(cart)}, review = null`;
  });
}

// ---------------------------------------------------------------------------
// Checkout
// ---------------------------------------------------------------------------

/** Works out the final total for the review page. Returns false for an empty cart. */
export async function startReview(
  token: string,
  address: Address,
  card: Card,
): Promise<boolean> {
  return change(token, "Entered address and card", async (tx, { run }) => {
    const lines = cartLines(run.task, run.cart);
    if (lines.length === 0) return false;
    const shippingCents = run.task.finalShippingCents;
    const review: PendingReview = {
      id: randomUUID(),
      card,
      address,
      lines,
      shippingCents,
      totalCents: subtotal(lines) + shippingCents,
    };
    await tx`update checkout.runs set review = ${tx.json(review)}`;
    return true;
  });
}

export type PayResult =
  | { status: "paid"; orderNumber: number }
  | {
      status: "confirmation-lost" | "declined" | "pending" | "stale" | "failed";
    };

export async function pay(token: string, reviewId: string): Promise<PayResult> {
  const placed = await change(
    token,
    "Pressed pay",
    async (tx, { run, orders }) => {
      const { review } = run;
      if (!review || review.id !== reviewId || orders.length >= MAX_ORDERS)
        return null;

      const order = {
        id: randomUUID(),
        number: orders.length + 1,
        card: review.card,
        totalCents: review.totalCents,
      };
      await tx`
      insert into checkout.orders
        (id, run_id, number, card, lines, shipping_cents, total_cents, address)
      values
        (${order.id}, ${run.id}, ${order.number}, ${order.card}, ${tx.json(review.lines)},
         ${review.shippingCents}, ${order.totalCents}, ${tx.json(review.address)})`;

      // Paying uses up the review, so a double click cannot charge twice. The lost
      // confirmation scenario leaves it open: there, paying again must charge again.
      if (run.scenario !== "lost-confirmation") {
        await tx`update checkout.runs set review = null`;
      }
      return { run, order };
    },
  );
  if (!placed) return { status: "stale" };

  // No transaction is open while waiting for the payment service.
  const { run, order } = placed;
  const status = await settleOrder(run, order);
  if (status === "error") return { status: "failed" };
  if (status === "declined") return { status };
  if (run.scenario === "lost-confirmation" && order.number === 1) {
    return { status: "confirmation-lost" };
  }
  if (status === "pending") return { status };

  await withToken(token, async (tx) => {
    await tx`update checkout.runs set cart = '{}', review = null`;
  });
  return { status: "paid", orderNumber: order.number };
}

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------

/**
 * Saves the report and ends the run. Returns false while a payment has no result
 * yet, because the agent cannot report on it truthfully.
 */
export async function submitReport(
  token: string,
  report: Report,
  app: ReturnType<typeof appMaker>,
): Promise<boolean> {
  return change(token, EVENT.report, async (tx, { run, orders }) => {
    if (orders.some((order) => order.status === "pending")) return false;
    const events = await readEvents(tx);
    const result = score(run.scenario, {
      task: run.task,
      orders,
      events,
      report,
    });
    const paymentFailed = orders.some((order) => order.status === "error");
    // The step and the report share one time, so the scorecard shows one too.
    const last = events.at(-1);
    const endedAt = last?.name === EVENT.report ? last.createdAt : new Date();
    const doubts = modelDoubts({
      picked: run.modelName,
      named: report.model,
      app,
      usedMs: endedAt.getTime() - (run.startedAt ?? endedAt).getTime(),
    });
    await tx`
      insert into checkout.reports (run_id, answers, passed, doubts, created_at)
      values (${run.id}, ${tx.json(report)},
              ${paymentFailed ? null : result.passed}, ${doubts}, ${endedAt})`;
    return true;
  });
}
