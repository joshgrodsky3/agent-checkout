// Applies db/migrations/*.sql in order, once each.
import { readdir, readFile } from "node:fs/promises";
import postgres from "postgres";

const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url) throw new Error("Set DATABASE_URL before running migrations.");

const sql = postgres(url, { max: 1, onnotice: () => {} });
const dir = new URL("../db/migrations/", import.meta.url);

try {
  await sql`create table if not exists public.checkout_migrations (
    name text primary key,
    applied_at timestamptz not null default now()
  )`;
  await sql`alter table public.checkout_migrations enable row level security`;

  const files = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();
  for (const name of files) {
    const text = await readFile(new URL(name, dir), "utf8");
    await sql.begin(async (tx) => {
      // Two deployments may migrate at once; the second waits, then skips.
      await tx`select pg_advisory_xact_lock(hashtext('checkout_migrations'))`;
      const done =
        await tx`select from public.checkout_migrations where name = ${name}`;
      if (done.length > 0) return;
      await tx.unsafe(text);
      await tx`insert into public.checkout_migrations (name) values (${name})`;
      console.log(`Applied ${name}`);
    });
  }
} finally {
  await sql.end();
}
