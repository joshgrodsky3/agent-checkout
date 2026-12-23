-- The leaderboard, and a run form that no longer asks for the agent's name.
-- The old create_run and agent_name stay until the version that uses them is gone.

alter table checkout.runs alter column agent_name drop not null;

-- Saved with the report, because no one can read another run to score it later.
-- Null when the payment service failed, so the run says nothing about the agent.
alter table checkout.reports add column passed boolean;
grant insert (passed, created_at) on checkout.reports to checkout_app;

create function checkout.create_run(
  p_network text,
  p_network_cap integer,
  p_site_cap integer,
  p_agent_token text,
  p_results_token text,
  p_scenario text,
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

  insert into checkout.runs (agent_token, results_token, scenario, model_name, task)
  values (p_agent_token, p_results_token, p_scenario, p_model_name, p_task);
  return true;
end;
$$;

-- Runs as the owner, so it returns totals only: no tokens, tasks or single runs.
create function checkout.leaderboard()
returns table (model text, scenario text, runs integer, passed integer, median_ms double precision)
language sql
stable
security definer
set search_path = ''
as $$
  select
    r.model_name,
    r.scenario,
    count(*)::integer,
    (count(*) filter (where p.passed))::integer,
    percentile_cont(0.5) within group (
      order by extract(epoch from p.created_at - r.started_at) * 1000
    ) filter (where p.passed)
  from checkout.reports p
  join checkout.runs r on r.id = p.run_id
  where p.passed is not null
  group by r.model_name, r.scenario;
$$;

revoke execute on all functions in schema checkout from public;
grant execute on function checkout.create_run(text, integer, integer, text, text, text, text, jsonb)
  to checkout_app;
grant execute on function checkout.leaderboard() to checkout_app;
