import { loginPlayer, playerForToken, registerPlayer } from "./accounts";
import { asString, bearerToken, fail, json, readJson, withoutPin } from "./http";
import { isDifficulty, isScore, readLeaderboard, submitScore } from "./leaderboard";

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;

function readLimit(url: URL): number {
  const requested = Number(url.searchParams.get("limit") ?? DEFAULT_LIMIT);
  if (!Number.isFinite(requested)) return DEFAULT_LIMIT;
  return Math.min(MAX_LIMIT, Math.max(1, Math.trunc(requested)));
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);
    const route = `${request.method} ${pathname}`;

    if (route === "POST /api/register") {
      const body = await readJson(request);
      const result = await registerPlayer(env, asString(body.username), asString(body.pin));
      return result.ok ? json(result.value) : fail(result.error);
    }

    if (route === "POST /api/login") {
      const body = await readJson(request);
      const result = await loginPlayer(env, asString(body.username), asString(body.pin));
      return result.ok ? json(result.value) : fail(result.error);
    }

    if (route === "GET /api/leaderboard") {
      return json({ rows: await readLeaderboard(env, readLimit(new URL(request.url))) });
    }

    if (!pathname.startsWith("/api/")) return fail("not_found");

    const player = await playerForToken(env, bearerToken(request));
    if (!player) return fail("invalid_token");

    if (route === "GET /api/progress") {
      const row = await env.DB.prepare("select data from saves where player_id = ?")
        .bind(player.id)
        .first<{ data: string }>();
      return json({ save: row ? JSON.parse(row.data) : null });
    }

    if (route === "PUT /api/progress") {
      const body = await readJson(request);
      const save = body.save;
      if (!save || typeof save !== "object") return fail("invalid_input");

      await env.DB.prepare(
        "insert into saves (player_id, data, updated_at) values (?, ?, ?) " +
          "on conflict (player_id) do update set data = excluded.data, updated_at = excluded.updated_at"
      )
        .bind(player.id, JSON.stringify(withoutPin(save as Record<string, unknown>)), Date.now())
        .run();

      return json({ ok: true });
    }

    if (route === "DELETE /api/progress") {
      await env.DB.prepare("delete from saves where player_id = ?").bind(player.id).run();
      return json({ ok: true });
    }

    if (route === "POST /api/score") {
      const body = await readJson(request);
      const score = body.score;
      const difficulty = body.difficulty;
      const defeated = body.enemiesDefeated ?? 0;

      if (!isDifficulty(difficulty)) return fail("invalid_input");
      if (!isScore(score)) return fail("invalid_score");
      if (typeof defeated !== "number" || !Number.isInteger(defeated) || defeated < 0) {
        return fail("invalid_input");
      }

      return json(await submitScore(env, player, score, difficulty, defeated));
    }

    return fail("not_found");
  },
} satisfies ExportedHandler<Env>;
