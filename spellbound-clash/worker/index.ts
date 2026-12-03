import { loginPlayer, playerForToken, registerPlayer } from "./accounts";
import { bearerToken, fail, json, readJson, str } from "./http";
import { isDifficulty, isScore, readLeaderboard, submitScore } from "./leaderboard";

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);
    const route = `${request.method} ${pathname}`;

    if (!pathname.startsWith("/api/")) return fail("not_found");

    if (route === "POST /api/register") {
      if (!env.PIN_PEPPER) return fail("server_error");
      const body = await readJson(request);
      const result = await registerPlayer(env, str(body.username), str(body.pin));
      return result.ok ? json(result.value) : fail(result.error);
    }

    if (route === "POST /api/login") {
      if (!env.PIN_PEPPER) return fail("server_error");
      const body = await readJson(request);
      const result = await loginPlayer(env, str(body.username), str(body.pin));
      return result.ok ? json(result.value) : fail(result.error);
    }

    if (route === "GET /api/progress") {
      const player = await playerForToken(env, bearerToken(request));
      if (!player) return fail("invalid_token");

      const row = await env.DB.prepare("select data from saves where player_id = ?")
        .bind(player.id)
        .first<{ data: string }>();

      return json({ save: row ? JSON.parse(row.data) : null });
    }

    if (route === "PUT /api/progress") {
      const player = await playerForToken(env, bearerToken(request));
      if (!player) return fail("invalid_token");

      const body = await readJson(request);
      const save = body.save;
      if (!save || typeof save !== "object") return fail("invalid_input");

      await env.DB.prepare(
        "insert into saves (player_id, data, updated_at) values (?, ?, ?) " +
          "on conflict (player_id) do update set data = excluded.data, updated_at = excluded.updated_at"
      )
        .bind(player.id, JSON.stringify(save), Date.now())
        .run();

      return json({ ok: true });
    }

    if (route === "POST /api/score") {
      const player = await playerForToken(env, bearerToken(request));
      if (!player) return fail("invalid_token");

      const body = await readJson(request);
      const score = body.score;
      const difficulty = body.difficulty;
      const defeated = body.enemiesDefeated ?? 0;

      if (!isDifficulty(difficulty) || !isScore(score)) return fail("invalid_input");
      if (typeof defeated !== "number" || !Number.isInteger(defeated) || defeated < 0) {
        return fail("invalid_input");
      }

      const result = await submitScore(env, player.id, player.username, score, difficulty, defeated);
      return json(result);
    }

    if (route === "GET /api/leaderboard") {
      const requested = Number(new URL(request.url).searchParams.get("limit") ?? 50);
      const limit = Number.isFinite(requested) ? Math.min(200, Math.max(1, Math.trunc(requested))) : 50;
      return json({ rows: await readLeaderboard(env, limit) });
    }

    return fail("not_found");
  },
} satisfies ExportedHandler<Env>;
