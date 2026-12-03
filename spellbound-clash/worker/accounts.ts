import { constantTimeEqual, hashPin } from "./http";

export interface PlayerRow {
  id: string;
  username: string;
  pin_hash: string;
}

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };

const MAX_FAILS = 5;
const FAIL_WINDOW_MS = 15 * 60 * 1000;

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

function validUsername(username: string): boolean {
  return username.length >= 1 && username.length <= 20;
}

function validPin(pin: string): boolean {
  return pin.length >= 4 && pin.length <= 8;
}

export async function registerPlayer(
  env: Env,
  rawUsername: string,
  pin: string
): Promise<Result<{ player_id: string; username: string }>> {
  const username = normalizeUsername(rawUsername);
  if (!validUsername(username) || !validPin(pin)) return { ok: false, error: "invalid_input" };

  const existing = await env.DB.prepare("select id from players where username = ?")
    .bind(username)
    .first<{ id: string }>();
  if (existing) return { ok: false, error: "username_taken" };

  const id = crypto.randomUUID();
  const pinHash = await hashPin(env.PIN_PEPPER, id, pin);

  try {
    await env.DB.prepare("insert into players (id, username, pin_hash, created_at) values (?, ?, ?, ?)")
      .bind(id, username, pinHash, Date.now())
      .run();
  } catch (error) {
    if (String((error as Error).message).toUpperCase().includes("UNIQUE")) {
      return { ok: false, error: "username_taken" };
    }
    throw error;
  }

  return { ok: true, value: { player_id: id, username } };
}

async function isThrottled(env: Env, username: string): Promise<boolean> {
  const row = await env.DB.prepare("select fails, window_start from login_attempts where username = ?")
    .bind(username)
    .first<{ fails: number; window_start: number }>();
  if (!row) return false;
  if (Date.now() - row.window_start > FAIL_WINDOW_MS) return false;
  return row.fails >= MAX_FAILS;
}

async function recordFailure(env: Env, username: string): Promise<void> {
  const now = Date.now();
  await env.DB.prepare(
    "insert into login_attempts (username, fails, window_start) values (?, 1, ?) " +
      "on conflict (username) do update set " +
      "fails = case when excluded.window_start - login_attempts.window_start > ? then 1 else login_attempts.fails + 1 end, " +
      "window_start = case when excluded.window_start - login_attempts.window_start > ? then excluded.window_start else login_attempts.window_start end"
  )
    .bind(username, now, FAIL_WINDOW_MS, FAIL_WINDOW_MS)
    .run();
}

async function clearFailures(env: Env, username: string): Promise<void> {
  await env.DB.prepare("delete from login_attempts where username = ?").bind(username).run();
}

export async function loginPlayer(
  env: Env,
  rawUsername: string,
  pin: string
): Promise<Result<{ token: string; player_id: string; username: string }>> {
  const username = normalizeUsername(rawUsername);
  if (!validUsername(username) || !validPin(pin)) return { ok: false, error: "invalid_credentials" };

  if (await isThrottled(env, username)) return { ok: false, error: "rate_limited" };

  const player = await env.DB.prepare("select id, username, pin_hash from players where username = ?")
    .bind(username)
    .first<PlayerRow>();
  if (!player) {
    await recordFailure(env, username);
    return { ok: false, error: "invalid_credentials" };
  }

  const attempt = await hashPin(env.PIN_PEPPER, player.id, pin);
  if (!constantTimeEqual(attempt, player.pin_hash)) {
    await recordFailure(env, username);
    return { ok: false, error: "invalid_credentials" };
  }

  await clearFailures(env, username);

  const token = crypto.randomUUID();
  await env.DB.prepare("insert into sessions (token, player_id, created_at) values (?, ?, ?)")
    .bind(token, player.id, Date.now())
    .run();

  return { ok: true, value: { token, player_id: player.id, username: player.username } };
}

export async function playerForToken(env: Env, token: string | null): Promise<PlayerRow | null> {
  if (!token) return null;
  const row = await env.DB.prepare(
    "select p.id, p.username, p.pin_hash from sessions s join players p on p.id = s.player_id where s.token = ?"
  )
    .bind(token)
    .first<PlayerRow>();
  return row ?? null;
}
