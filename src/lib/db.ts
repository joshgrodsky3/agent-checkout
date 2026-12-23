import "server-only";
import postgres from "postgres";

export type Tx = postgres.TransactionSql;

const globalForDb = globalThis as { checkoutSql?: postgres.Sql };

function connect(): postgres.Sql {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set.");
  // One client per process, kept across hot reloads. Pooled connections cannot
  // hold prepared statements, so those are off.
  globalForDb.checkoutSql ??= postgres(url, {
    max: 5,
    idle_timeout: 20,
    prepare: false,
  });
  return globalForDb.checkoutSql;
}

/**
 * Runs queries as checkout_app, which can only see the run its token belongs to.
 * Both settings end with the transaction.
 */
export async function withToken<T>(
  token: string | null,
  work: (tx: Tx) => Promise<T>,
): Promise<T> {
  const result = await connect().begin(async (tx) => {
    await tx`set local role checkout_app`;
    await tx`select set_config('app.run_token', ${token ?? ""}, true)`;
    return work(tx);
  });
  return result as T;
}
