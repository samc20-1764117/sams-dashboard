begin;
alter table public.today_widget
  add column add_hash text check (add_hash is null or add_hash ~ '^[0-9a-f]{64}$'),
  add column add_last_at timestamptz,
  add column add_last_request uuid,
  add column add_last_task uuid;
create unique index today_widget_add_hash_uq on public.today_widget (add_hash) where add_hash is not null;

create function widget_actions.add_task(add_token text, task_title text, request_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $fn$
declare
  w public.today_widget%rowtype;
  title text := pg_catalog.btrim(task_title);
  stamp timestamptz := pg_catalog.clock_timestamp();
  day text := pg_catalog.to_char(stamp at time zone 'America/Chicago','YYYY-MM-DD');
  new_id uuid;
  next_snapshot jsonb;
  kept jsonb;
begin
  if add_token is null or add_token !~ '^[0-9a-f]{64}$' or request_id is null
     or task_title is null or pg_catalog.char_length(title) not between 1 and 120
     or title ~ '[[:cntrl:]]' then return null; end if;
  select tw.* into w from public.today_widget tw
    where tw.add_hash=pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(add_token,'UTF8')),'hex')
    for update;
  if not found then return null; end if;
  if w.add_last_request=request_id and w.add_last_task is not null then
    return pg_catalog.jsonb_build_object('id',w.add_last_task,'date',pg_catalog.to_char(w.add_last_at at time zone 'America/Chicago','YYYY-MM-DD'));
  end if;
  if w.add_last_at is not null and w.add_last_at>stamp-interval '2 seconds' then return null; end if;

  insert into public.tasks (user_id,name,category,due_date,done,important)
  values (w.user_id,title,'Home',day,false,false) returning id into new_id;
  update public.today_widget tw set add_last_at=stamp,add_last_request=request_id,add_last_task=new_id
    where tw.user_id=w.user_id;

  if w.snapshot->>'date'=day and pg_catalog.jsonb_typeof(w.snapshot->'items')='array'
      and w.snapshot->>'total' ~ '^[0-9]{1,8}$' then
    select coalesce(pg_catalog.jsonb_agg(i order by pos),'[]'::jsonb) into kept
      from pg_catalog.jsonb_array_elements(w.snapshot->'items') with ordinality q(i,pos) where pos<=13;
    next_snapshot := w.snapshot || pg_catalog.jsonb_build_object('total',(w.snapshot->>'total')::integer+1,
      'items',pg_catalog.jsonb_build_array(pg_catalog.jsonb_build_object('title',pg_catalog.left(title,90),
      'color','#A89B90','important',false,'checkId',new_id,'checkDue',day)) || kept);
    if pg_catalog.octet_length(next_snapshot::text)<=8192 then
      update public.today_widget tw set snapshot=next_snapshot,updated_at=stamp where tw.user_id=w.user_id;
    end if;
  end if;
  return pg_catalog.jsonb_build_object('id',new_id,'date',day);
end;
$fn$;
revoke execute on function widget_actions.add_task(text,text,uuid) from public, authenticated;
grant execute on function widget_actions.add_task(text,text,uuid) to anon;

create function public.add_today_widget_task(add_token text, task_title text, request_id uuid)
returns jsonb language sql security invoker set search_path = '' as $fn$
  select widget_actions.add_task(add_token,task_title,request_id);
$fn$;
revoke execute on function public.add_today_widget_task(text,text,uuid) from public, authenticated;
grant execute on function public.add_today_widget_task(text,text,uuid) to anon;
commit;
