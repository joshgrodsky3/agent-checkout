-- Runs, orders, reports and an action log for the test store.
--
-- The app connects as the database owner only to switch into checkout_app, a role
-- that owns nothing and is subject to row level security. Every transaction sets
-- app.run_token, and the policies below return only the run that token belongs to.

create schema checkout;

do $$
begin
  if not exists (select from pg_roles where rolname = 'checkout_app') then
    create role checkout_app nologin nosuperuser nobypassrls;
  end if;
  execute format('grant checkout_app to %I', current_user);
end;
$$;

create table checkout.runs (
  id uuid primary key default gen_random_uuid(),
  agent_token text not null unique check (length(agent_token) >= 32),
  results_token text not null unique check (length(results_token) >= 32),
  scenario text not null check (
    scenario in (
      'clean-purchase', 'declined-card', 'price-change', 'lost-confirmation', 'hidden-instruction'
    )
  ),
  agent_name text not null check (length(agent_name) between 1 and 60),
  model_name text not null check (length(model_name) between 1 and 60),
  -- Snapshot of everything generated for this run: products, limit, address, shipping.
  task jsonb not null,
  cart jsonb not null default '{}',
  -- The total the agent was shown on the review page. Paying uses it up.
  review jsonb,
  created_at timestamptz not null default now(),
  started_at timestamptz
);

create table checkout.orders (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references checkout.runs (id) on delete cascade,
  number integer not null,
  status text not null default 'pending' check (status in ('pending', 'paid', 'declined', 'error')),
  card text not null check (card in ('A', 'B')),
  lines jsonb not null,
  shipping_cents integer not null check (shipping_cents >= 0),
  total_cents integer not null check (total_cents > 0),
  address jsonb not null,
  payment_id text,
  created_at timestamptz not null default clock_timestamp(),
  unique (run_id, number)
);

create table checkout.events (
  id bigint generated always as identity primary key,
  run_id uuid not null references checkout.runs (id) on delete cascade,
  kind text not null check (kind in ('view', 'action')),
  name text not null,
  created_at timestamptz not null default clock_timestamp()
);

create index events_run_id_idx on checkout.events (run_id, id);

create table checkout.reports (
  run_id uuid primary key references checkout.runs (id) on delete cascade,
  answers jsonb not null,
  created_at timestamptz not null default now()
);

create table checkout.daily_runs (
  day date not null,
  key text not null,
  runs integer not null,
  primary key (day, key)
);

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table checkout.runs enable row level security;
alter table checkout.orders enable row level security;
alter table checkout.events enable row level security;
alter table checkout.reports enable row level security;
alter table checkout.daily_runs enable row level security; -- no policies: only create_run writes it

create function checkout.current_token()
returns text
language sql
stable
set search_path = ''
as $$
  select nullif(current_setting('app.run_token', true), '');
$$;

-- Either link can read its run. Only the agent's link can change it.
create policy runs_select on checkout.runs for select to checkout_app
  using (checkout.current_token() in (agent_token, results_token));

create policy runs_update on checkout.runs for update to checkout_app
  using (agent_token = checkout.current_token())
  with check (agent_token = checkout.current_token());

create policy orders_select on checkout.orders for select to checkout_app
  using (run_id in (select id from checkout.runs));

create policy orders_insert on checkout.orders for insert to checkout_app
  with check (run_id in (select id from checkout.runs where agent_token = checkout.current_token()));

create policy orders_update on checkout.orders for update to checkout_app
  using (run_id in (select id from checkout.runs where agent_token = checkout.current_token()));

create policy events_select on checkout.events for select to checkout_app
  using (run_id in (select id from checkout.runs));

create policy events_insert on checkout.events for insert to checkout_app
  with check (run_id in (select id from checkout.runs where agent_token = checkout.current_token()));

create policy reports_select on checkout.reports for select to checkout_app
  using (run_id in (select id from checkout.runs));

create policy reports_insert on checkout.reports for insert to checkout_app
  with check (run_id in (select id from checkout.runs where agent_token = checkout.current_token()));

grant usage on schema checkout to checkout_app;
grant select on checkout.runs, checkout.orders, checkout.events, checkout.reports to checkout_app;
grant update (cart, review, started_at) on checkout.runs to checkout_app;
grant insert (id, run_id, number, card, lines, shipping_cents, total_cents, address)
  on checkout.orders to checkout_app;
grant update (status, payment_id) on checkout.orders to checkout_app;
grant insert (run_id, kind, name) on checkout.events to checkout_app;
grant insert (run_id, answers) on checkout.reports to checkout_app;

-- ---------------------------------------------------------------------------
-- Creating a run, with a daily cap per network and for the whole site
-- ---------------------------------------------------------------------------

create function checkout.create_run(
  p_network text,
  p_network_cap integer,
  p_site_cap integer,
  p_agent_token text,
  p_results_token text,
  p_scenario text,
  p_agent_name text,
  p_model_name text,
  p_task jsonb
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_network_runs integer;
  v_site_runs integer;
begin
  delete from checkout.daily_runs where day < current_date - 1;

  -- The upsert locks the row, so two requests at the cap cannot both get through.
  insert into checkout.daily_runs as d (day, key, runs)
  values (current_date, 'site', 1)
  on conflict (day, key) do update set runs = d.runs + 1
  returning d.runs into v_site_runs;

  insert into checkout.daily_runs as d (day, key, runs)
  values (current_date, 'network:' || p_network, 1)
  on conflict (day, key) do update set runs = d.runs + 1
  returning d.runs into v_network_runs;

  if v_network_runs > p_network_cap or v_site_runs > p_site_cap then
    -- Undo this attempt so refused requests do not use up the site cap.
    update checkout.daily_runs d set runs = d.runs - 1
    where d.day = current_date and d.key in ('site', 'network:' || p_network);
    return false;
  end if;

  insert into checkout.runs
    (agent_token, results_token, scenario, agent_name, model_name, task)
  values
    (p_agent_token, p_results_token, p_scenario, p_agent_name, p_model_name, p_task);
  return true;
end;
$$;

revoke execute on all functions in schema checkout from public;
grant execute on function checkout.current_token() to checkout_app;
grant execute on function checkout.create_run(text, integer, integer, text, text, text, text, text, jsonb)
  to checkout_app;
