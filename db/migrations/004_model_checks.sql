-- Reasons to doubt that a run used the model its visitor picked. Any reason
-- keeps the run off the leaderboard. Empty means none was found, not proof.
alter table checkout.reports add column doubts text[] not null default '{}';
grant insert (doubts) on checkout.reports to checkout_app;

create or replace function checkout.leaderboard()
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
  where p.passed is not null and p.doubts = '{}'
  group by r.model_name, r.scenario;
$$;
