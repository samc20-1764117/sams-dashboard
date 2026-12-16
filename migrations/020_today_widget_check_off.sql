begin;
alter table public.today_widget add column action_hash text
  check (action_hash is null or action_hash ~ '^[0-9a-f]{64}$');
create unique index today_widget_action_hash_uq on public.today_widget (action_hash)
  where action_hash is not null;

create schema if not exists widget_actions;
revoke all on schema widget_actions from public;
grant usage on schema widget_actions to anon;
create function widget_actions.check_off(action_token text, task_id uuid, widget_date text)
returns boolean language plpgsql security definer set search_path = '' as $fn$
declare
  w public.today_widget%rowtype;
  next_snapshot jsonb;
  target jsonb;
  day text := pg_catalog.to_char(pg_catalog.now() at time zone 'America/Chicago','YYYY-MM-DD');
  stamp timestamptz;
begin
  if action_token is null or action_token !~ '^[0-9a-f]{64}$'
     or task_id is null or widget_date is distinct from day then return false; end if;
  select tw.* into w from public.today_widget tw
  where tw.action_hash = pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(action_token,'UTF8')),'hex')
    and tw.snapshot->>'date' = day and pg_catalog.jsonb_typeof(tw.snapshot->'items') = 'array'
  for update;
  if not found then return false; end if;
  select i into target from pg_catalog.jsonb_array_elements(w.snapshot->'items') i
    where i->>'checkId' = task_id::text limit 1;
  if not found then return false; end if;
  update public.tasks t set done=true, updated_at=pg_catalog.clock_timestamp()
    where t.id=task_id and t.user_id=w.user_id and t.done is false
      and coalesce(t.category,'') <> 'Weekly Goals' and pg_catalog.left(coalesce(t.notes,''),5) <> '_vid:'
      and pg_catalog.left(t.due_date,10) = target->>'checkDue'
      and pg_catalog.left(t.due_date,10) ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
      and pg_catalog.left(t.due_date,10) <= day
      and not exists(select 1 from public.time_blocks b where b.task_id = t.id::text and b.user_id = w.user_id);
  if not found then return false; end if;

  next_snapshot := w.snapshot || pg_catalog.jsonb_build_object(
    'items',coalesce((select pg_catalog.jsonb_agg(i order by pos)
      from pg_catalog.jsonb_array_elements(w.snapshot->'items') with ordinality q(i,pos)
      where i->>'checkId' is distinct from task_id::text),'[]'::jsonb),
    'done',least((w.snapshot->>'total')::int,(w.snapshot->>'done')::int+1)
  );
  stamp := pg_catalog.clock_timestamp();
  update public.today_widget tw set snapshot=next_snapshot, updated_at=stamp where tw.user_id=w.user_id;
  return true;
end;
$fn$;
revoke execute on function widget_actions.check_off(text,uuid,text) from public, authenticated;
grant execute on function widget_actions.check_off(text,uuid,text) to anon;

create function public.check_off_today_widget(action_token text, task_id uuid, widget_date text)
returns boolean language sql security invoker set search_path = '' as $fn$
  select widget_actions.check_off(action_token,task_id,widget_date);
$fn$;
revoke execute on function public.check_off_today_widget(text,uuid,text) from public, authenticated;
grant execute on function public.check_off_today_widget(text,uuid,text) to anon;
commit;
