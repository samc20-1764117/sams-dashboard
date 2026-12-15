-- Optional, read-only iPhone widget feed. Roll out to development before production.
begin;
create table public.today_widget (
  user_id uuid primary key references auth.users(id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  snapshot jsonb check (snapshot is null or octet_length(snapshot::text) <= 8192),
  updated_at timestamptz not null default now()
);
alter table public.today_widget enable row level security;
revoke all on public.today_widget from public, anon, authenticated;
grant select, insert, update, delete on public.today_widget to authenticated;
create policy today_widget_owner on public.today_widget to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create function public.read_today_widget(widget_token text) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('snapshot', w.snapshot, 'updatedAt', w.updated_at)
  from public.today_widget w
  where widget_token ~ '^[0-9a-f]{64}$'
    and w.token_hash = encode(sha256(convert_to(widget_token, 'UTF8')), 'hex')
    and w.snapshot->>'date' = to_char(now() at time zone 'America/Chicago', 'YYYY-MM-DD')
  limit 1;
$$;
revoke execute on function public.read_today_widget(text) from public, anon, authenticated;
grant execute on function public.read_today_widget(text) to anon;
commit;
