-- The version that asked for the agent's name is no longer running.
drop function checkout.create_run(text, integer, integer, text, text, text, text, text, jsonb);
alter table checkout.runs drop column agent_name;
