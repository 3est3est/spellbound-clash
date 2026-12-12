# AGENTS.md — Spellbound Clash

Guide for any AI agent working in this repo. Read this first, then `docs/DECISIONS.md` before changing anything that looks settled.

## Stack

- **Package manager: bun 1.4.5** — `bun.lock` is the only lockfile. Use `bun` / `bunx`; do not run `npm`, `npx`, `pnpm` or `yarn`.
- React 19.2.7 · Vite 8.1.5 · TypeScript 6.0.3 · Zustand 5.0.14 · TailwindCSS 4.3.3
- Game rendered with **raw HTML5 Canvas 2D** (no game engine, no Three.js — do not re-add)
- Backend: **Cloudflare Worker + D1** (`worker/`, `migrations/`), deployed with Wrangler 4.123.0 + `@cloudflare/vite-plugin` 1.52.1. No Supabase.
- Tooling: vitest 4.1.10, oxlint 1.74.0
- Types/interfaces in `src/types/game.types.ts`, store in `src/store/useGameStore.ts`

## Commands

| Task | Command |
|------|---------|
| Dev server | `bun dev` (port 5173) |
| Type-check | `bun check` (tsc across app/node/worker projects) |
| Build (tsc + vite) | `bun run build` (`tsc -b && vite build`) |
| Lint | `bun run lint` (oxlint) |
| Test | `bun run test:run` (Worker API + D1 tests via vitest) |
| Apply D1 schema locally | `bun run db:migrate` |
| Apply D1 schema remotely | `bun run db:migrate:remote` |
| Preview build | `bun run preview` (build + `wrangler dev`) |
| Deploy | `bun run deploy` (build + `wrangler deploy`) |

**Verification order before shipping any change:** `bun check` → `bun run build` → `bun run lint` → `bun run test:run`.

Pre-existing oxlint warnings — don't add new ones: erasing-op in `src/game/rendering/CharRenderer.ts` and `TileRenderer.ts`; exhaustive-deps in `src/components/ui/MainMenu.tsx`, `src/components/audio/BackgroundMusic.tsx`, `src/components/ui/GachaModal.tsx`, `src/components/render/GameCanvas.tsx`; only-export-components in `GameCanvas.tsx`.

## Key files

| File | Purpose |
|------|---------|
| `src/game/constants.ts` | TILE(16), SCALE(3), map size, `COLORS`, `Dir` |
| `src/game/sprites/heroSprites.ts` / `enemySprites.ts` | Sprite config (urls, sizes, cast/battle variants) |
| `src/game/sprites/SpriteSheet.ts` | Sheet registry + auto-register per config |
| `src/game/sprites/SpriteAnimator.ts` | `SPRITE_MAP` → which sheet/frame per action |
| `src/game/rendering/CharRenderer.ts` | Draw hero/enemy (image or procedural fallback) |
| `src/game/rendering/EffectRenderer.ts` | Battle spell projectile (rotating glyph images) |
| `src/game/rendering/BattleRenderer.ts` | Battle background + magic circles |
| `src/game/rendering/TileRenderer.ts` | Tile draw + fog + gates |
| `src/components/render/GameCanvas.tsx` | Main loop, camera, battle stage, input |
| `src/components/ui/BattleOverlay.tsx` | Question/timer/HP overlay during battle |
| `src/game/assets/tileAssets.ts` | Zone decoration / floor / path / water assets from `/assets/gen/zones/` |
| `worker/index.ts` | `/api/*` routes (register, login, progress, score, leaderboard) |
| `worker/accounts.ts` | Player register/login, session lookup, login rate limit |
| `worker/env.d.ts` | Worker bindings (`DB`, `PIN_PEPPER`) |
| `worker/leaderboard.ts` | Score submission + ranking |
| `worker/http.ts` | JSON/error helpers, PIN hashing, bearer parsing |
| `migrations/0001_init.sql` | D1 schema (players, sessions, saves, leaderboard) |
| `src/lib/cloud.ts` | Client HTTP transport for the worker API |

## Ground rules

- Follow existing code style; do not add comments unless asked.
- Do not modify `dist/`, do not add Three.js.
- Art is **static**: `public/assets/gen/**` are committed PNGs referenced by `heroSprites.ts`, `enemySprites.ts`, `tileAssets.ts` and `EffectRenderer.ts`. Never regenerate, move or delete them. There is no asset-generation tooling or AI key in this repo.
- Sprites are **single images** per config; `walkFrames` default is 1. Never assume a multi-frame sheet.
- D1 schema changes go into a new numbered file under `migrations/`; never edit a migration that has already been applied.
- `PIN_PEPPER` lives in `.dev.vars` locally (gitignored) and as a Worker secret in production — never commit or log it.
