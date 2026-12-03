import type { SaveData } from "../types/game.types";

const TOKEN_KEY = "spellbound_token";
const PROFILE_KEY = "spellbound_profile";
const LOCAL_CRED_KEY = "spellbound_local_cred";

export interface CloudProfile {
  token: string;
  playerId: string;
  username: string;
}

export function readStoredToken(): CloudProfile | null {
  try {
    const raw = localStorage.getItem(TOKEN_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as CloudProfile;
  } catch {
    return null;
  }
}

export function storeToken(profile: CloudProfile) {
  try {
    localStorage.setItem(TOKEN_KEY, JSON.stringify(profile));
    localStorage.setItem(PROFILE_KEY, JSON.stringify({ username: profile.username }));
  } catch {
    /* ignore */
  }
}

export function clearStoredToken() {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* ignore */
  }
}

export function readStoredUsername(): string | null {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    return raw ? (JSON.parse(raw) as { username: string }).username : null;
  } catch {
    return null;
  }
}

// ---- Device-local credential (never uploaded) -------------------------------

export interface LocalCredential {
  username: string;
  pin: string;
}

export function storeLocalCredential(credential: LocalCredential) {
  try {
    localStorage.setItem(LOCAL_CRED_KEY, JSON.stringify(credential));
  } catch {
    /* ignore */
  }
}

export function readLocalCredential(): LocalCredential | null {
  try {
    const raw = localStorage.getItem(LOCAL_CRED_KEY);
    return raw ? (JSON.parse(raw) as LocalCredential) : null;
  } catch {
    return null;
  }
}

export function clearLocalCredential() {
  try {
    localStorage.removeItem(LOCAL_CRED_KEY);
  } catch {
    /* ignore */
  }
}

// ---- HTTP transport ---------------------------------------------------------

async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(path, init);
  if (!res.ok) {
    let code = "server_error";
    try {
      const body = (await res.json()) as { error?: unknown };
      if (typeof body.error === "string") code = body.error;
    } catch {
      /* keep generic code */
    }
    throw new Error(code);
  }
  return (await res.json()) as T;
}

function jsonRequest(method: string, payload: unknown, token?: string): RequestInit {
  return {
    method,
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(payload),
  };
}

function authedGet(token: string): RequestInit {
  return { headers: { authorization: `Bearer ${token}` } };
}

// ---- Endpoints --------------------------------------------------------------

export interface RegisterResult {
  player_id: string;
  username: string;
}

export function registerCloud(username: string, pin: string): Promise<RegisterResult> {
  return api<RegisterResult>("/api/register", jsonRequest("POST", { username, pin }));
}

export interface LoginResult {
  token: string;
  player_id: string;
  username: string;
}

export function loginCloud(username: string, pin: string): Promise<LoginResult> {
  return api<LoginResult>("/api/login", jsonRequest("POST", { username, pin }));
}

export async function saveProgressCloud(token: string, data: SaveData): Promise<boolean> {
  await api<{ ok: boolean }>("/api/progress", jsonRequest("PUT", { save: data }, token));
  return true;
}

export async function loadProgressCloud(token: string): Promise<SaveData | null> {
  const body = await api<{ save: SaveData | null }>("/api/progress", authedGet(token));
  const save = body.save;
  if (!save || Object.keys(save).length === 0) return null;
  return save;
}

export interface ScoreResult {
  is_new: boolean;
  best_score: number;
}

export function submitScoreCloud(
  token: string,
  score: number,
  difficulty: string,
  enemiesDefeated: number
): Promise<ScoreResult> {
  return api<ScoreResult>(
    "/api/score",
    jsonRequest("POST", { score, difficulty, enemiesDefeated }, token)
  );
}

export interface LeaderboardRow {
  rank: number;
  username: string;
  score: number;
  difficulty: string;
  enemies_defeated: number;
  date: string;
}

export async function getLeaderboardCloud(limit = 50): Promise<LeaderboardRow[]> {
  const body = await api<{ rows: LeaderboardRow[] }>(`/api/leaderboard?limit=${limit}`);
  return body.rows;
}
