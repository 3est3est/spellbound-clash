import { describe, expect, it } from "vitest";
import { SELF } from "cloudflare:test";

const ORIGIN = "https://spellbound.test";

interface RegisterBody {
  player_id: string;
  username: string;
}

interface LoginBody {
  token: string;
  player_id: string;
  username: string;
}

interface LeaderboardRow {
  rank: number;
  username: string;
  score: number;
  difficulty: string;
  enemies_defeated: number;
  date: string;
}

function api(path: string, init: RequestInit = {}) {
  return SELF.fetch(ORIGIN + path, init);
}

function apiPost(path: string, body: unknown, token?: string) {
  return api(path, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
}

function bearer(token: string) {
  return { authorization: `Bearer ${token}` };
}

async function unregister(username: string, pin: string) {
  const res = await apiPost("/api/register", { username, pin });
  return (await res.json()) as RegisterBody;
}

async function signIn(username: string, pin: string) {
  const res = await apiPost("/api/login", { username, pin });
  return (await res.json()) as LoginBody;
}

describe("accounts", () => {
  it("registers a player, logs them in, and lets the token read their save", async () => {
    const registerRes = await apiPost("/api/register", { username: "Nara", pin: "1234" });
    expect(registerRes.status).toBe(200);

    const registered = (await registerRes.json()) as RegisterBody;
    expect(registered.username).toBe("nara");

    const loginRes = await apiPost("/api/login", { username: "nara", pin: "1234" });
    expect(loginRes.status).toBe(200);

    const { token } = (await loginRes.json()) as LoginBody;
    expect(typeof token).toBe("string");

    const progressRes = await api("/api/progress", { headers: bearer(token) });
    expect(progressRes.status).toBe(200);
    expect(await progressRes.json()).toEqual({ save: null });
  });

  it("refuses a duplicate username regardless of letter case", async () => {
    await unregister("Nara", "1234");

    const duplicate = await apiPost("/api/register", { username: "NARA", pin: "5678" });
    expect(duplicate.status).toBe(409);
    expect(await duplicate.json()).toEqual({ error: "username_taken" });
  });

  it("throttles repeated failed logins for one username", async () => {
    await unregister("nara", "1234");

    for (let attempt = 1; attempt <= 5; attempt += 1) {
      const res = await apiPost("/api/login", { username: "nara", pin: "0000" });
      expect(res.status).toBe(401);
    }

    const throttled = await apiPost("/api/login", { username: "nara", pin: "0000" });
    expect(throttled.status).toBe(429);
    expect(await throttled.json()).toEqual({ error: "rate_limited" });

    const stillThrottled = await apiPost("/api/login", { username: "nara", pin: "1234" });
    expect(stillThrottled.status).toBe(429);
  });

  it("resets the failure count after a successful login", async () => {
    await unregister("nara", "1234");

    for (let attempt = 1; attempt <= 3; attempt += 1) {
      await apiPost("/api/login", { username: "nara", pin: "0000" });
    }

    const good = await apiPost("/api/login", { username: "nara", pin: "1234" });
    expect(good.status).toBe(200);

    for (let attempt = 1; attempt <= 3; attempt += 1) {
      const res = await apiPost("/api/login", { username: "nara", pin: "0000" });
      expect(res.status).toBe(401);
    }
  });

  it("round-trips a cloud save for the signed-in player", async () => {
    await unregister("nara", "1234");
    const { token } = await signIn("nara", "1234");

    const save = { name: "nara", difficulty: "EASY", coins: 42 };

    const write = await api("/api/progress", {
      method: "PUT",
      headers: { "content-type": "application/json", ...bearer(token) },
      body: JSON.stringify({ save }),
    });
    expect(write.status).toBe(200);

    const read = await api("/api/progress", { headers: bearer(token) });
    expect(await read.json()).toEqual({ save });
  });

  it("drops a pin that arrives inside a save", async () => {
    await unregister("nara", "1234");
    const { token } = await signIn("nara", "1234");

    await api("/api/progress", {
      method: "PUT",
      headers: { "content-type": "application/json", ...bearer(token) },
      body: JSON.stringify({ save: { name: "nara", pin: "1234", coins: 5 } }),
    });

    const read = await api("/api/progress", { headers: bearer(token) });
    expect(await read.json()).toEqual({ save: { name: "nara", coins: 5 } });
  });

  it("clears a cloud save on request", async () => {
    await unregister("nara", "1234");
    const { token } = await signIn("nara", "1234");

    await api("/api/progress", {
      method: "PUT",
      headers: { "content-type": "application/json", ...bearer(token) },
      body: JSON.stringify({ save: { name: "nara", coins: 5 } }),
    });

    const cleared = await api("/api/progress", { method: "DELETE", headers: bearer(token) });
    expect(cleared.status).toBe(200);

    const read = await api("/api/progress", { headers: bearer(token) });
    expect(await read.json()).toEqual({ save: null });
  });

  it("rejects a score that is not a non-negative integer", async () => {
    await unregister("nara", "1234");
    const { token } = await signIn("nara", "1234");

    for (const score of [-1, 1.5, "ten", 1_000_001, null]) {
      const res = await apiPost("/api/score", { score, difficulty: "EASY", enemiesDefeated: 1 }, token);
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: "invalid_score" });
    }
  });

  it("rejects an unknown difficulty and ranks accepted scores best first", async () => {
    await unregister("nara", "1234");
    const nara = await signIn("nara", "1234");
    await unregister("bee", "1234");
    const bee = await signIn("bee", "1234");

    const rejected = await apiPost(
      "/api/score",
      { score: 10, difficulty: "IMPOSSIBLE", enemiesDefeated: 1 },
      nara.token
    );
    expect(rejected.status).toBe(400);
    expect(await rejected.json()).toEqual({ error: "invalid_input" });

    await apiPost("/api/score", { score: 100, difficulty: "EASY", enemiesDefeated: 3 }, nara.token);
    await apiPost("/api/score", { score: 250, difficulty: "EASY", enemiesDefeated: 5 }, bee.token);
    await apiPost("/api/score", { score: 40, difficulty: "EASY", enemiesDefeated: 1 }, bee.token);

    const boardRes = await api("/api/leaderboard?limit=10");
    expect(boardRes.status).toBe(200);

    const board = (await boardRes.json()) as { rows: LeaderboardRow[] };
    expect(board.rows.map((row) => row.username)).toEqual(["bee", "nara"]);
    expect(board.rows[0]).toMatchObject({ rank: 1, score: 250, difficulty: "EASY", enemies_defeated: 5 });
    expect(board.rows[1]).toMatchObject({ rank: 2, score: 100 });
  });

  it("refuses progress access without a valid token", async () => {
    const missing = await api("/api/progress");
    expect(missing.status).toBe(401);
    expect(await missing.json()).toEqual({ error: "invalid_token" });

    const bogus = await api("/api/progress", { headers: bearer("not-a-real-token") });
    expect(bogus.status).toBe(401);
    expect(await bogus.json()).toEqual({ error: "invalid_token" });
  });
});
