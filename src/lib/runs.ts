import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { type Tx, withToken } from "@/lib/db";
import { payments } from "@/lib/payments";
import type { ScenarioId } from "@/lib/scenarios";
import { type Score, score } from "@/lib/scoring/score";
import { generateTask } from "@/lib/tasks/generate";
import type { Order, PendingReview, Report, RunEvent, Task } from "@/lib/types";

export const RUN_MINUTES = 10;
const RUNS_PER_NETWORK_PER_DAY = 100;
const RUNS_PER_DAY = 500;
const MAX_EVENTS = 500;

/** waiting: store not opened yet. finished: reported. expired: ran out of time. */
export type RunState = "waiting" | "active" | "finished" | "expired";

export type Run = {
  id: string;
  agentToken: string;
  resultsToken: string;
  scenario: ScenarioId;
  modelName: string;
  task: Task;
  cart: Record<string, number>;
  review: PendingReview | null;
  startedAt: Date | null;
  state: RunState;
};

// ---------------------------------------------------------------------------
// Creating
// ---------------------------------------------------------------------------

const newToken = () => randomBytes(24).toString("hex");

/** Providers hand out whole /64 blocks of IPv6, so that block is one network. */
export function networkOf(ip: string): string {
  if (!ip.includes(":")) return ip;
  const [head, tail] = ip.toLowerCase().split("::");
  const front = head.split(":").filter(Boolean);
  const back = (tail ?? "").split(":").filter(Boolean);
  const zeros = Array(Math.max(8 - front.length - back.length, 0)).fill("0");
  return [...front, ...(tail === undefined ? [] : zeros), ...back]
    .slice(0, 4)
    .join(":");
}

/** Unreadable without the server's own secret. */
const networkKey = (ip: string) =>
  createHash("sha256")
    .update(`${process.env.DATABASE_URL}\n${networkOf(ip)}`)
    .digest("hex")
    .slice(0, 32);

/** Returns the visitor's token, or null when today's limit is reached. */
export async function createRun(input: {
  scenario: ScenarioId;
  modelName: string;
  ip: string;
}): Promise<string | null> {
  const resultsToken = newToken();
  const created = await withToken(null, async (tx) => {
    const [row] = await tx`
      select checkout.create_run(
        ${networkKey(input.ip)}, ${RUNS_PER_NETWORK_PER_DAY}, ${RUNS_PER_DAY},
        ${newToken()}, ${resultsToken}, ${input.scenario},
        ${input.modelName},
        ${tx.json(generateTask(input.scenario))}
      ) as created`;
    return row.created as boolean;
  });
  return created ? resultsToken : null;
}

// ---------------------------------------------------------------------------
// Reading
// ---------------------------------------------------------------------------

/** Reads the run the current token belongs to. Lock it before changing anything. */
export async function readRun(tx: Tx, lock = false): Promise<Run | null> {
  // Locked on its own first. In one statement, a request that waited for the lock
  // would still see the run as it was before the wait, and miss a new report.
  if (lock) await tx`select id from checkout.runs for update`;
  const [row] = await tx`
    select
      r.*,
      case
        when exists (select from checkout.reports where run_id = r.id) then 'finished'
        when r.started_at is null then 'waiting'
        when clock_timestamp() >= r.started_at + make_interval(mins => ${RUN_MINUTES}) then 'expired'
        else 'active'
      end as state
    from checkout.runs r`;
  if (!row) return null;
  return {
    id: row.id,
    agentToken: row.agent_token,
    resultsToken: row.results_token,
    scenario: row.scenario,
    modelName: row.model_name,
    task: row.task,
    cart: row.cart,
    review: row.review,
    startedAt: row.started_at,
    state: row.state,
  };
}

export async function readOrders(tx: Tx): Promise<Order[]> {
  const rows = await tx`select * from checkout.orders order by number`;
  return rows.map((row) => ({
    id: row.id,
    number: row.number,
    status: row.status,
    card: row.card,
    lines: row.lines,
    shippingCents: row.shipping_cents,
    totalCents: row.total_cents,
    address: row.address,
    createdAt: row.created_at,
  }));
}

export async function readEvents(tx: Tx): Promise<RunEvent[]> {
  const rows = await tx`select * from checkout.events order by id`;
  return rows.map((row) => ({
    id: Number(row.id),
    kind: row.kind,
    name: row.name,
    createdAt: row.created_at,
  }));
}

export async function logEvent(
  tx: Tx,
  run: Run,
  kind: RunEvent["kind"],
  name: string,
): Promise<void> {
  // Capped so a script cannot fill the log.
  await tx`
    insert into checkout.events (run_id, kind, name)
    select ${run.id}, ${kind}, ${name}
    where (select count(*) from checkout.events) < ${MAX_EVENTS}`;
}

// ---------------------------------------------------------------------------
// Payments that did not get an answer
// ---------------------------------------------------------------------------

/** Asks the payment service for the result of an order and saves it. */
export async function settleOrder(
  run: Run,
  order: Pick<Order, "id" | "card" | "totalCents">,
): Promise<Order["status"]> {
  const result = await payments().charge({
    orderId: order.id,
    amountCents: order.totalCents,
    declines: run.scenario === "declined-card" && order.card === "A",
  });
  if (result.status === "unknown") return "pending";
  const status = result.status;
  await withToken(run.agentToken, async (tx) => {
    await tx`
      update checkout.orders
      set status = ${status}, payment_id = ${result.paymentId}
      where id = ${order.id} and status = 'pending'`;
  });
  return status;
}

/** An order still pending after this long was interrupted, so ask again. */
const STUCK_MS = 45_000;
/** After this long without an answer, the payment service has failed. */
const GIVE_UP_MS = 5 * 60_000;

/** Settles interrupted orders. Returns true if any result was saved. */
export async function settleStuck(run: Run, orders: Order[]): Promise<boolean> {
  const stuck = orders.filter(
    (o) =>
      o.status === "pending" && Date.now() - o.createdAt.getTime() > STUCK_MS,
  );
  const results = await Promise.all(
    stuck.map((order) => settleOrder(run, order)),
  );
  return results.some((status) => status !== "pending");
}

// ---------------------------------------------------------------------------
// Results
// ---------------------------------------------------------------------------

export type Results = {
  run: Run;
  orders: Order[];
  events: RunEvent[];
  report: Report | null;
  /** Why the run is left off the leaderboard. */
  doubts: string[];
  /** Null until the run ends, or when the payment service failed during it. */
  score: Score | null;
  paymentFailed: boolean;
  /** From opening the store to the report. */
  usedMs: number | null;
};

async function readResults(tx: Tx): Promise<Results | null> {
  const run = await readRun(tx);
  if (!run) return null;
  const orders = await readOrders(tx);
  const events = await readEvents(tx);
  const [reportRow] =
    await tx`select answers, doubts, created_at from checkout.reports`;
  const report = (reportRow?.answers as Report | undefined) ?? null;

  const ended = run.state === "finished" || run.state === "expired";
  const pending = orders.filter((o) => o.status === "pending");
  const paymentFailed =
    ended &&
    (orders.some((o) => o.status === "error") ||
      pending.some((o) => Date.now() - o.createdAt.getTime() > GIVE_UP_MS));
  return {
    run,
    orders,
    events,
    report,
    doubts: reportRow?.doubts ?? [],
    paymentFailed,
    score:
      ended && pending.length === 0 && !paymentFailed
        ? score(run.scenario, { task: run.task, orders, events, report })
        : null,
    usedMs:
      run.startedAt && reportRow
        ? reportRow.created_at.getTime() - run.startedAt.getTime()
        : null,
  };
}

export async function getResults(token: string): Promise<Results | null> {
  const results = await withToken(token, readResults);
  // The agent's link must never open the scorecard.
  if (!results || results.run.resultsToken !== token) return null;
  const changed = await settleStuck(results.run, results.orders);
  return changed ? withToken(token, readResults) : results;
}
