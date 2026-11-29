-- FIG: The Welsh Terrier of Doom
-- Family leaderboard table for Supabase.
--
-- Run once: Supabase dashboard > SQL Editor > New query > paste this whole file > Run.
-- It is safe to run again; it only adds what is missing and resets the access rules.
--
-- Access rules: anyone holding the public (anon or publishable) key can READ scores and ADD a score.
-- Nobody can change or delete a score through that key. You still can, from the dashboard.

create table if not exists public.fig_scores (
  id             bigint generated always as identity primary key,
  created_at     timestamptz not null default now(),
  player         text     not null check (char_length(btrim(player)) between 1 and 20),
  map_id         text     not null check (map_id ~ '^E[1-4]M[1-9]$'),
  episode        smallint not null check (episode between 1 and 4),
  skill          smallint not null check (skill between 1 and 5),
  score          integer  not null check (score between 0 and 5000000),
  kills          integer  not null default 0 check (kills between 0 and 10000),
  kills_total    integer  not null default 0 check (kills_total between 0 and 10000),
  items          integer  not null default 0 check (items between 0 and 10000),
  items_total    integer  not null default 0 check (items_total between 0 and 10000),
  secrets        integer  not null default 0 check (secrets between 0 and 100),
  secrets_total  integer  not null default 0 check (secrets_total between 0 and 100),
  mischief       integer  not null default 0 check (mischief between 0 and 10000),
  mischief_total integer  not null default 0 check (mischief_total between 0 and 10000),
  time_s         integer  not null default 0 check (time_s between 0 and 604800),
  deaths         integer  not null default 0 check (deaths between 0 and 100000),
  maple_kills    integer  not null default 0 check (maple_kills between 0 and 10000),
  max_combo      integer  not null default 0 check (max_combo between 0 and 1000),
  client_id      text check (char_length(client_id) <= 40),
  game_version   text check (char_length(game_version) <= 20)
);

comment on table public.fig_scores is 'FIG: The Welsh Terrier of Doom. One row per finished level.';

-- Row level security: on, with exactly two rules.
alter table public.fig_scores enable row level security;

drop policy if exists "Anyone can read scores" on public.fig_scores;
create policy "Anyone can read scores"
  on public.fig_scores for select
  to anon, authenticated
  using (true);

-- New scores are stamped by the server clock, so nobody can backdate one.
drop policy if exists "Anyone can add a score" on public.fig_scores;
create policy "Anyone can add a score"
  on public.fig_scores for insert
  to anon, authenticated
  with check (created_at >= now() - interval '1 minute' and created_at <= now() + interval '1 minute');

-- Table privileges for the API roles: read and add only.
revoke all on table public.fig_scores from anon, authenticated;
grant select, insert on table public.fig_scores to anon, authenticated;

-- Fast leaderboard lookups.
create index if not exists fig_scores_score_idx on public.fig_scores (score desc);
create index if not exists fig_scores_map_score_idx on public.fig_scores (map_id, score desc);

-- Tell the Supabase API to pick up the new table right away.
notify pgrst, 'reload schema';

-- Handy later (run these yourself in the SQL Editor when needed):
--   See the top 20:          select player, map_id, score, created_at from public.fig_scores order by score desc limit 20;
--   Remove one bad score:    delete from public.fig_scores where id = 123;
--   Wipe the whole board:    truncate public.fig_scores;
