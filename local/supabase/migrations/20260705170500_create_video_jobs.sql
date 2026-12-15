create extension if not exists "pgcrypto";

create table if not exists public.video_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (
    status in ('pending', 'fetching_assets', 'rendering', 'done', 'failed')
  ),
  scenes jsonb not null,
  scene_assets jsonb not null default '[]'::jsonb,
  creatomate_render_id text,
  final_url text,
  error text,
  created_at timestamptz not null default now()
);

create index if not exists video_jobs_user_created_at_idx
  on public.video_jobs (user_id, created_at desc);

create index if not exists video_jobs_status_idx
  on public.video_jobs (status);

create index if not exists video_jobs_creatomate_render_id_idx
  on public.video_jobs (creatomate_render_id)
  where creatomate_render_id is not null;

alter table public.video_jobs enable row level security;

drop policy if exists "Users can select their own video jobs" on public.video_jobs;
create policy "Users can select their own video jobs"
  on public.video_jobs
  for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own video jobs" on public.video_jobs;
create policy "Users can insert their own video jobs"
  on public.video_jobs
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own video jobs" on public.video_jobs;
create policy "Users can update their own video jobs"
  on public.video_jobs
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

do $$
begin
  alter publication supabase_realtime add table public.video_jobs;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;
