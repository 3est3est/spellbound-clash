-- =============================================================================
-- Spellbound Clash — D1 schema (custom username+PIN login, global leaderboard)
-- Apply with: wrangler d1 migrations apply spellbound-clash --local
-- =============================================================================

-- ---- players ---------------------------------------------------------------
create table if not exists players (
  id         text primary key,
  username   text not null unique,
  pin_hash   text not null,
  created_at integer not null
);

-- ---- sessions (custom login tokens, no third-party auth) -------------------
create table if not exists sessions (
  token      text primary key,
  player_id  text not null references players(id) on delete cascade,
  created_at integer not null
);

create index if not exists sessions_player_idx on sessions (player_id);

-- ---- saves (per-player cloud progress) -------------------------------------
create table if not exists saves (
  player_id  text primary key references players(id) on delete cascade,
  data       text not null,
  updated_at integer not null
);

-- ---- leaderboard (global, one best row per player+difficulty) --------------
create table if not exists leaderboard (
  player_id        text not null references players(id) on delete cascade,
  username         text not null,
  score            integer not null,
  difficulty       text not null check (difficulty in ('EASY','MEDIUM','HARDCORE')),
  enemies_defeated integer not null default 0,
  date             text not null,
  primary key (player_id, difficulty)
);

create index if not exists leaderboard_score_idx
  on leaderboard (score desc, date desc);

-- ---- login attempts (per-username rate limiting) ---------------------------
create table if not exists login_attempts (
  username     text primary key,
  fails        integer not null default 0,
  window_start integer not null
);
