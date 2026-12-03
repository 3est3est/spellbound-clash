import type { Difficulty } from "../src/types/game.types";

const DIFFICULTIES: readonly Difficulty[] = ["EASY", "MEDIUM", "HARDCORE"];

const MAX_SCORE = 1_000_000;

export function isDifficulty(value: unknown): value is Difficulty {
  return typeof value === "string" && (DIFFICULTIES as readonly string[]).includes(value);
}

export function isScore(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= MAX_SCORE;
}

export interface ScoreResult {
  is_new: boolean;
  best_score: number;
}

export async function submitScore(
  env: Env,
  player: { id: string; username: string },
  score: number,
  difficulty: Difficulty,
  enemiesDefeated: number
): Promise<ScoreResult> {
  const previous = await env.DB.prepare("select score from leaderboard where player_id = ? and difficulty = ?")
    .bind(player.id, difficulty)
    .first<{ score: number }>();

  const bestScore = Math.max(previous?.score ?? 0, score);
  const date = new Date().toISOString().slice(0, 10);

  await env.DB.prepare(
    "insert into leaderboard (player_id, username, score, difficulty, enemies_defeated, date) values (?, ?, ?, ?, ?, ?) " +
      "on conflict (player_id, difficulty) do update set " +
      "username = excluded.username, " +
      "enemies_defeated = case when excluded.score > leaderboard.score then excluded.enemies_defeated else leaderboard.enemies_defeated end, " +
      "date = case when excluded.score > leaderboard.score then excluded.date else leaderboard.date end, " +
      "score = max(leaderboard.score, excluded.score)"
  )
    .bind(player.id, player.username, score, difficulty, enemiesDefeated, date)
    .run();

  return { is_new: previous === null, best_score: bestScore };
}

export interface LeaderboardRow {
  rank: number;
  username: string;
  score: number;
  difficulty: Difficulty;
  enemies_defeated: number;
  date: string;
}

export async function readLeaderboard(env: Env, limit: number): Promise<LeaderboardRow[]> {
  const { results } = await env.DB.prepare(
    "select row_number() over (order by score desc, username asc) as rank, " +
      "username, score, difficulty, enemies_defeated, date " +
      "from leaderboard order by score desc, username asc limit ?"
  )
    .bind(limit)
    .all<LeaderboardRow>();

  return results ?? [];
}
