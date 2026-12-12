import { applyD1Migrations, env } from "cloudflare:test";
import type { D1Migration } from "cloudflare:test";
import { beforeEach } from "vitest";

const migrations = (env as unknown as { TEST_MIGRATIONS: D1Migration[] }).TEST_MIGRATIONS;

if (migrations) {
  await applyD1Migrations(env.DB, migrations);
}

beforeEach(async () => {
  await env.DB.batch([
    env.DB.prepare("delete from leaderboard"),
    env.DB.prepare("delete from saves"),
    env.DB.prepare("delete from sessions"),
    env.DB.prepare("delete from login_attempts"),
    env.DB.prepare("delete from players"),
  ]);
});
