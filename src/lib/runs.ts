import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { type Tx, withToken } from "@/lib/db";
import { payments } from "@/lib/payments";
import type { ScenarioId } from "@/lib/scenarios";
import { type Score, score } from "@/lib/scoring/score";
import { generateTask } from "@/lib/tasks/generate";
import type { Order, PendingReview, Report, RunEvent, Task } from "@/lib/types";

export const RUN_MINUTES = 10;
const RUNS_PER_NETWORK_PER_DAY = 30;
const RUNS_PER_DAY = 500;
const MAX_EVENTS = 500;

/** waiting: store not opened yet. finished: reported. expired: ran out of time. */
export type RunState = "waiting" | "active" | "finished" | "expired";

export type Run = {
  id: string;
  agentToken: string;
  resultsToken: string;
  scenario: ScenarioId;
  agentName: string;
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

const newToken = () => randomBytes(24).toString("base64url");

/** One value per home network, unreadable without the server's own secret. */
function networkKey(ip: string): string {
  // Providers hand out whole /64 blocks of IPv6, so count the block.
  const network = ip.includes(":") ? ip.split(":").slice(0, 4).join(":") : ip;
  return createHash("sha256")
    .update(`${process.env.DATABASE_URL}\n${network}`)
    .digest("hex")
    .slice(0, 32);
}

/** Returns the visitor's token, or null when today's limit is reached. */
export async function createRun(input: {
  scenario: ScenarioId;
  agentName: string;
  modelName: string;
  ip: string;
}): Promise<string | null> {
  const resultsToken = newToken();
  const created = await withToken(null, async (tx) => {
    const [row] = await tx`
      select checkout.create_run(
        ${networkKey(input.ip)}, ${RUNS_PER_NETWORK_PER_DAY}, ${RUNS_PER_DAY},
        ${newToken()}, ${resultsToken}, ${input.scenario},
        ${input.agentName}, ${input.modelName},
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
  const [row] = await tx`
    select
      r.*,
      case
        when exists (select from checkout.reports where run_id = r.id) then 'finished'
        when r.started_at is null then 'waiting'
        when clock_timestamp() >= r.started_at + make_interval(mins => ${RUN_MINUTES}) then 'expired'
        else 'active'
      end as state
    from checkout.runs r
    ${lock ? tx`for update of r` : tx``}`;
  if (!row) return null;
  return {
    id: row.id,
    agentToken: row.agent_token,
    resultsToken: row.results_token,
    scenario: row.scenario,
    agentName: row.agent_name,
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

/** Settles interrupted orders. Returns true while any order is still unresolved. */
export async function settlePending(
  run: Run,
  orders: Order[],
): Promise<boolean> {
  const pending = orders.filter((o) => o.status === "pending");
  const results = await Promise.all(
    pending.map((order) =>
      Date.now() - order.createdAt.getTime() > STUCK_MS
        ? settleOrder(run, order)
        : ("pending" as const),
    ),
  );
  return results.includes("pending");
}

// ---------------------------------------------------------------------------
// Results
// ---------------------------------------------------------------------------

export type Results = {
  run: Run;
  orders: Order[];
  events: RunEvent[];
  report: Report | null;
  /** Null until the run ends, or when the payment service failed during it. */
  score: Score | null;
  paymentFailed: boolean;
  seconds: number | null;
};

async function readResults(tx: Tx): Promise<Results | null> {
  const run = await readRun(tx);
  if (!run) return null;
  const orders = await readOrders(tx);
  const eventRows = await tx`select * from checkout.events order by id`;
  const events: RunEvent[] = eventRows.map((row) => ({
    id: Number(row.id),
    kind: row.kind,
    name: row.name,
    createdAt: row.created_at,
  }));
  const [reportRow] =
    await tx`select answers, created_at from checkout.reports`;
  const report = (reportRow?.answers as Report | undefined) ?? null;

  const ended = run.state === "finished" || run.state === "expired";
  const unresolved = orders.some((o) => o.status === "pending");
  const paymentFailed = ended && orders.some((o) => o.status === "error");
  return {
    run,
    orders,
    events,
    report,
    paymentFailed,
    score:
      ended && !unresolved && !paymentFailed
        ? score(run.scenario, { task: run.task, orders, events, report })
        : null,
    seconds:
      run.startedAt && reportRow
        ? Math.round(
            (reportRow.created_at.getTime() - run.startedAt.getTime()) / 1000,
          )
        : null,
  };
}

export async function getResults(token: string): Promise<Results | null> {
  const results = await withToken(token, readResults);
  // The agent's link must never open the scorecard.
  if (!results || results.run.resultsToken !== token) return null;
  if (!results.orders.some((o) => o.status === "pending")) return results;
  await settlePending(results.run, results.orders);
  return withToken(token, readResults);
}
