begin;
create function widget_actions.read_feed(read_token text) returns jsonb
language plpgsql stable security definer set search_path='' as $fn$
declare
  w public.today_widget%rowtype;
  day text := pg_catalog.to_char(pg_catalog.now() at time zone 'America/Chicago','YYYY-MM-DD');
  latest_change timestamptz;
  prior jsonb;
  feed jsonb;
begin
  if read_token is null or read_token !~ '^[0-9a-f]{64}$' then return null; end if;
  select tw.* into w from public.today_widget tw
  where tw.token_hash=pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(read_token,'UTF8')),'hex');
  if not found then return null; end if;
  select max(t.updated_at) into latest_change from public.tasks t
    where t.user_id=w.user_id and t.updated_at>w.updated_at
      and coalesce(t.category,'')<>'Weekly Goals'
      and pg_catalog.left(coalesce(t.notes,''),5)<>'_vid:';
  if w.snapshot->>'date'=day and latest_change is null then
    return pg_catalog.jsonb_build_object('snapshot',w.snapshot,'updatedAt',w.updated_at);
  end if;
  prior := case when w.snapshot->>'date'=day then w.snapshot else w.snapshot->'nearby'->day end;
  with order_map as (
    select o.id,min(o.pos) pos
    from pg_catalog.jsonb_array_elements_text(
      case when pg_catalog.jsonb_typeof(prior->'order')='array' then prior->'order' else '[]'::jsonb end
    ) with ordinality as o(id,pos) group by o.id
  ), base as (
    select t.id, t.name, coalesce(t.done,false) done, coalesce(t.important,false) important,
      pg_catalog.left(t.due_date,10)<day as overdue, lower(coalesce(t.category,'')) as category,
      o.pos as manual_pos, b.start_minutes
    from public.tasks t
    left join order_map o on o.id=t.id::text
    left join lateral (
      select min(tb.start_minutes) as start_minutes from public.time_blocks tb
      where tb.user_id=w.user_id and tb.day_date::text=day and tb.task_id=t.id::text
    ) b on true
    where t.user_id=w.user_id and coalesce(t.category,'')<>'Weekly Goals'
      and pg_catalog.left(coalesce(t.notes,''),5)<>'_vid:'
      and pg_catalog.left(t.due_date,10) ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
      and (pg_catalog.left(t.due_date,10)=day
        or (pg_catalog.left(t.due_date,10)<day and t.done is not true))
  ), ranked as (
    select *,row_number() over(partition by done order by (overdue and not done) desc,
      manual_pos asc nulls last,start_minutes asc nulls last,
      (important and not done) desc,
      case category when 'home' then 2 when 'my work' then 3 when 'work' then 4 when 'social' then 5 else 5 end,
      lower(coalesce(name,'')),id) r
    from base
  )
  select pg_catalog.jsonb_build_object('date',day,'liveOnly',true,'total',count(*),
    'done',count(*) filter(where done),
    'items',coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
      'title',pg_catalog.left(pg_catalog.regexp_replace(coalesce(name,''),'[[:cntrl:]]',' ','g'),90),'important',important
    ) order by r) filter(where not done and r<=14),'[]'::jsonb),
    'doneItems',coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
      'title',pg_catalog.left(pg_catalog.regexp_replace(coalesce(name,''),'[[:cntrl:]]',' ','g'),90)
    ) order by r) filter(where done and r<=14),'[]'::jsonb))
  into feed from ranked;
  if pg_catalog.jsonb_typeof(w.snapshot->'nearby')='object' then
    feed := feed || pg_catalog.jsonb_build_object('nearby',w.snapshot->'nearby');
  end if;
  return pg_catalog.jsonb_build_object('snapshot',feed,'updatedAt',pg_catalog.now());
end;
$fn$;
revoke execute on function widget_actions.read_feed(text) from public,authenticated;
grant execute on function widget_actions.read_feed(text) to anon;
create or replace function public.read_today_widget(widget_token text) returns jsonb
language sql stable security invoker set search_path='' as $fn$
  select widget_actions.read_feed(widget_token);
$fn$;
revoke execute on function public.read_today_widget(text) from public,authenticated;
grant execute on function public.read_today_widget(text) to anon;
commit;
