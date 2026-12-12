-- 동물 탐정단: 온라인 방 테이블
create table if not exists public.mystery_rooms (
  code text primary key,
  status text not null default 'lobby',
  state jsonb not null default '{}'::jsonb,
  version integer not null default 1,
  closed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.mystery_rooms enable row level security;

drop policy if exists "mystery_rooms_select" on public.mystery_rooms;
create policy "mystery_rooms_select" on public.mystery_rooms
  for select to anon, authenticated using (true);

drop policy if exists "mystery_rooms_insert" on public.mystery_rooms;
create policy "mystery_rooms_insert" on public.mystery_rooms
  for insert to anon, authenticated with check (true);

drop policy if exists "mystery_rooms_update" on public.mystery_rooms;
create policy "mystery_rooms_update" on public.mystery_rooms
  for update to anon, authenticated using (true) with check (true);

-- Realtime: 변경된 행 전체를 payload로 받기 위해 replica identity full
alter table public.mystery_rooms replica identity full;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'mystery_rooms'
  ) then
    alter publication supabase_realtime add table public.mystery_rooms;
  end if;
end $$;
