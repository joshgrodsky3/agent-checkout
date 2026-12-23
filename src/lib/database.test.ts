import { randomBytes } from "node:crypto";
import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";

// Needs a migrated database. CI always has one.
const url = process.env.DATABASE_URL;

describe.skipIf(!url)("database rules", () => {
  const sql = postgres(url ?? "", { max: 4 });
  afterAll(() => sql.end());

  const token = () => randomBytes(24).toString("base64url");

  const as = <T>(
    who: string,
    work: (tx: postgres.TransactionSql) => Promise<T>,
  ) =>
    sql.begin(async (tx) => {
      await tx`set local role checkout_app`;
      await tx`select set_config('app.run_token', ${who}, true)`;
      return work(tx);
    });

  async function create(network = token(), networkCap = 100) {
    const agent = token();
    const results = token();
    const [row] = await as(
      "",
      (tx) => tx`select checkout.create_run(
        ${network}, ${networkCap}, 100000, ${agent}, ${results},
        'clean-purchase', 'a', 'm', '{}'::jsonb) as ok`,
    );
    return { agent, results, ok: row.ok as boolean };
  }

  it("shows a run only to its own two links", async () => {
    const mine = await create();
    await create();
    const count = async (who: string) =>
      (await as(who, (tx) => tx`select id from checkout.runs`)).length;
    expect(await count(mine.agent)).toBe(1);
    expect(await count(mine.results)).toBe(1);
    expect(await count("")).toBe(0);
    expect(await count(token())).toBe(0);
  });

  it("does not let the visitor's link change the run", async () => {
    const mine = await create();
    const changed = await as(
      mine.results,
      (tx) => tx`update checkout.runs set started_at = now() returning id`,
    );
    expect(changed).toHaveLength(0);
    const [{ id }] = await as(
      mine.results,
      (tx) => tx`select id from checkout.runs`,
    );
    await expect(
      as(
        mine.results,
        (tx) =>
          tx`insert into checkout.reports (run_id, answers) values (${id}, '{}')`,
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it("does not let one run write into another", async () => {
    const mine = await create();
    const other = await create();
    const [{ id }] = await as(
      other.agent,
      (tx) => tx`select id from checkout.runs`,
    );
    await expect(
      as(
        mine.agent,
        (tx) =>
          tx`insert into checkout.events (run_id, kind, name) values (${id}, 'view', 'x')`,
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it("does not let the app change what was asked or delete anything", async () => {
    const { agent } = await create();
    await expect(
      as(agent, (tx) => tx`update checkout.runs set task = '{}'`),
    ).rejects.toThrow(/permission denied/);
    await expect(
      as(agent, (tx) => tx`delete from checkout.events`),
    ).rejects.toThrow(/permission denied/);
    await expect(
      as(agent, (tx) => tx`select * from checkout.daily_runs`),
    ).rejects.toThrow(/permission denied/);
  });

  it("stops at the daily limit even when requests arrive together", async () => {
    const network = token();
    const made = await Promise.all(
      Array.from({ length: 8 }, () => create(network, 3)),
    );
    expect(made.filter((run) => run.ok)).toHaveLength(3);
  });
});
