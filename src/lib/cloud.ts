import type { Difficulty, SaveData } from "../types/game.types";

const TOKEN_KEY = "spellbound_token";
const PROFILE_KEY = "spellbound_profile";
const LOCAL_CRED_KEY = "spellbound_local_cred";

export interface CloudProfile {
  token: string;
  playerId: string;
  username: string;
}

export interface LocalCredential {
  username: string;
  pin: string;
}

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable or full */
  }
}

export function readStoredToken(): CloudProfile | null {
  return readJson<CloudProfile>(TOKEN_KEY);
}

export function storeToken(profile: CloudProfile) {
  writeJson(TOKEN_KEY, profile);
  writeJson(PROFILE_KEY, { username: profile.username });
}

export function clearStoredToken() {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* ignore */
  }
}

export function readStoredUsername(): string | null {
  return readJson<{ username: string }>(PROFILE_KEY)?.username ?? null;
}

export function storeLocalCredential(credential: LocalCredential) {
  writeJson(LOCAL_CRED_KEY, credential);
}

export function readLocalCredential(): LocalCredential | null {
  return readJson<LocalCredential>(LOCAL_CRED_KEY);
}

export function clearLocalCredential() {
  try {
    localStorage.removeItem(LOCAL_CRED_KEY);
  } catch {
    /* ignore */
  }
}

async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(path, init);
  if (!res.ok) {
    let code = "server_error";
    try {
      const body = (await res.json()) as { error?: unknown };
      if (typeof body.error === "string") code = body.error;
    } catch {
      /* response had no JSON body */
    }
    throw new Error(code);
  }
  return (await res.json()) as T;
}

function send(method: string, payload: unknown, token?: string): RequestInit {
  return {
    method,
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(payload),
  };
}

function authed(method: string, token: string): RequestInit {
  return { method, headers: { authorization: `Bearer ${token}` } };
}

export interface RegisterResult {
  player_id: string;
  username: string;
}

export function registerCloud(username: string, pin: string): Promise<RegisterResult> {
  return api<RegisterResult>("/api/register", send("POST", { username, pin }));
}

export interface LoginResult {
  token: string;
  player_id: string;
  username: string;
}

export function loginCloud(username: string, pin: string): Promise<LoginResult> {
  return api<LoginResult>("/api/login", send("POST", { username, pin }));
}

export async function saveProgressCloud(token: string, data: SaveData): Promise<boolean> {
  const result = await api<{ ok: boolean }>("/api/progress", send("PUT", { save: data }, token));
  return result.ok;
}

export async function loadProgressCloud(token: string): Promise<SaveData | null> {
  const body = await api<{ save: SaveData | null }>("/api/progress", authed("GET", token));
  return body.save;
}

export async function clearProgressCloud(token: string): Promise<boolean> {
  const result = await api<{ ok: boolean }>("/api/progress", authed("DELETE", token));
  return result.ok;
}

export interface ScoreResult {
  is_new: boolean;
  best_score: number;
}

export function submitScoreCloud(
  token: string,
  score: number,
  difficulty: Difficulty,
  enemiesDefeated: number
): Promise<ScoreResult> {
  return api<ScoreResult>("/api/score", send("POST", { score, difficulty, enemiesDefeated }, token));
}

export interface LeaderboardRow {
  rank: number;
  username: string;
  score: number;
  difficulty: Difficulty;
  enemies_defeated: number;
  date: string;
}

export async function getLeaderboardCloud(limit = 50): Promise<LeaderboardRow[]> {
  const body = await api<{ rows: LeaderboardRow[] }>(`/api/leaderboard?limit=${limit}`);
  return body.rows;
}
