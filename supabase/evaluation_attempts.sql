-- Evaluation module: stores each student's completed evaluation.
-- Run once in Supabase Dashboard > SQL Editor.

create table if not exists public.evaluation_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  correct_answers integer not null check (correct_answers >= 0),
  total_questions integer not null check (total_questions > 0),
  grade numeric(2, 1) not null check (grade between 1 and 5),
  completed_at timestamptz not null default now()
);

create index if not exists evaluation_attempts_user_completed_idx
  on public.evaluation_attempts (user_id, completed_at desc);

alter table public.evaluation_attempts enable row level security;

drop policy if exists "Students read own evaluation attempts" on public.evaluation_attempts;
create policy "Students read own evaluation attempts"
  on public.evaluation_attempts
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Students insert own evaluation attempts" on public.evaluation_attempts;
create policy "Students insert own evaluation attempts"
  on public.evaluation_attempts
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);
