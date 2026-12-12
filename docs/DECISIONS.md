# Decision log

Why the project is built this way — read before changing anything, so we don't re-litigate settled decisions.

## Art generation (pipeline retired)

> The generation pipeline was retired on 2026-12-13: the AI key, `scripts/gen-*`, the image-processing scripts and the art docs were deleted. Everything under `public/assets/gen/` is now static art. The decisions below are kept as history — they explain why the art looks the way it does, and how it was produced if it ever needs to be reproduced. Script names mentioned below no longer exist in the repo.

| # | Decision | Reason |
|---|----------|--------|
| D1 | Use QwenCloud (`qwen-image-2.0-pro`), free tier, NOT SpriteCook | User does not want to pay. SpriteCook (`skills-collective`, MCP) is a paid credit service; skipped. |
| D2 | Generate at 512×512 always | Qwen requires ≥512 output; a "16px-native" prompt at 512 confused the model and produced worse art than the plain 512x art (mushroom test was clean at 512). |
| D3 | Don't use `normalize-sprite.mjs` (block-mode/quantize) | It re-draws sample colors with block-dominant + palette quantization, which visibly changed the approved art. Rejected in favor of `sample-sprite.mjs` (grid-sample, keeps original colors). |
| D4 | Two sizes per character: 512 `-battle` (transparent) + 32 map sprite | Battle/cutscene needs the full-res art; the map needs integer ~scale (512/48 = 10.66 not integer → jaggies). 32×32 → 48px on screen. |
| D5 | Background removal via flood-fill from borders (tolerance per asset) | Protects interior near-white pixels (eyes, highlights). Glyphs use lower tolerance (~32) to keep glowing cores. |
| D6 | Walk = single-facing pose, flip horizontally for left/right, same art for up/down | User approved "ท่าเดียว flip" — chibi top-down convention. Enemies/hero use the same frames for up/down. |
| D7 | Cast/attack pose is a separate generated image (`-cast`), not procedural | User wants real casting poses (witch + wand, goblin + axe). Mapped to `SPRITE_MAP.attack()` via `castUrl`. |
| D8 | Spell projectile = rotating glyph **image** (hexagram/rune), not a circle | User rejected round orbs; wants a "ก้อนพลัง" glyph. Purple for hero, red for enemy. |
| D9 | Zone tiles: floor/path/water are **48px** (`SCALE×TILE`), décor 32px, each generated from a Qwen px source kept in `_raw/zones/` | Tiles must tile at the 48px screen scale; keeping the px source allows regenerating/re-tiling without re-generating with the AI. |
| D10 | Floor/server tiles built locally via `scale-sprite.mjs` (nearest resize) or `build-palette-tile.mjs` (seamless palette tile) — never trust AI sheets | Ground tiles are plain textures; local deterministic processing keeps them seamless and on-palette. |
| D11 | z1 floor uses the original Qwen texture (green, `_raw/zones/z1-floor-128.png`) scaled to 48, NOT the palette-adjusted plate | User preferred the original ("ก่อนปรับสี") look. z1 path original was not recoverable; keep the existing `z1-path-48.png`. |
| D12 | One enemy type per zone: goblin (z1) / scorpion demon (z2) / white frost bear demon (z3) / red grim-reaper demon (z4), wired via `ZONE_ENEMY_KEY` | Per-zone set of creatures the user wanted. All battle/idle/walk art faces **left** (enemy sits on the right of the screen, facing the hero) — no runtime flip. |
| D13 | Bear + reaper have **no cast pose** (`castBattleUrl` omitted) — attack pose falls back to their battle idle; the spell visuals come from the glyph | User chose "ก้อนพลัง glyph" over a dedicated cast art for these two. Goblin + scorpion keep their generated cast poses. |
| D14 | Per-zone enemy glyphs: goblin=red (`glyph-dark`), scorpion=fire (`glyph-fire`), bear=ice (`glyph-ice`), reaper=soul (`glyph-soul`); hero keeps `glyph-light` purple | Each zone enemy casts a themed projectile. |
| D15 | Removed water from zones 1-3; kept the z4 lava pool (also `T.WATER` code) | User: "เอาน้ำแม่น้ำออก เหลือลาวา". Water code still renders differently per zone in TileRenderer. |
| D16 | Corridors between zones are **1 tile wide** (kept gate row/col, closed the parallel lane) | User chose "เฉพาะคอร์ริดอร์ 1 ช่อง" over wider corridors. Gate renderer adapts to single-tile runs automatically. |

## Backend

| # | Decision | Reason |
|---|----------|--------|
| D17 | Cloud saves and the leaderboard run on Cloudflare D1 behind a Worker on the game's own domain. Supabase is removed entirely. | The dataset is tiny (four tables, kilobytes per player) and the game already deploys to Cloudflare. One dashboard and one deploy instead of two accounts, and no API key shipped to the browser. KV was rejected because it cannot order a leaderboard; Durable Objects were overkill for this volume. |
| D18 | The PIN is hashed with HMAC-SHA256 keyed by a Worker secret, not bcrypt/PBKDF2. | Workers Free caps CPU at 10 ms per request and Cloudflare's own guidance puts authentication work at 10–20 ms, so a useful-cost KDF does not fit. A 4–8 digit PIN has only 10⁴–10⁸ candidates, so KDF cost buys little anyway — the login rate limit is what actually protects it. A database leak without the secret cannot be cracked. Accepted cost: rotating the secret invalidates every PIN. |
| D19 | The PIN is never part of a Save, locally or in the cloud. It lives in a separate device-local credential record. | Every checkpoint used to upload the save blob, so the PIN was readable by anyone who could read a save. Separating identity from progress removes that. |

## Colors

| Element | Color |
|---------|-------|
| Hero magic / magic circle / glyph | purple `#7c3aed` |
| Enemy magic / magic circle / glyph | red `#ef4444` |
| z1 goblin glyph / magic circle | red `#ef4444` |
| z2 scorpion glyph (fire) | orange-red `#f97316` |
| z3 bear glyph (ice) | icy blue `#60a5fa` |
| z4 reaper glyph (soul) | deep red `#dc2626` |
| Player character theme | blue-purple (original witch) |
| Enemy goblin | green skin + yellow eyes |

## Architecture

- Raw canvas 2D renderer (TILE=16, SCALE=3 → 48px tiles). No engine. Three.js removed — do not re-add.
- Sprite system: single images per config ``SheetConfig`` (map `url`, `battleUrl`, `castUrl` + variants). `SpriteSheet.ts` auto-registers variants; `SpriteAnimator.ts` maps actions → sheet/frame; `CharRenderer.ts` draws with nearest-neighbor and falls back to procedural shapes if an image isn't ready.
- Old craftpix/mana-seed asset packs were deleted (`git rm`); zone decoration now comes from the committed PNGs wired in `tileAssets.ts`, and TileRenderer/BattleRenderer still fall back to procedural shapes when an image is missing.
- Battle flow: answer question → `battleResult` → lunge toward opponent + glyph projectile (via `spellRef.t`, ~1s). Idle bobbing added via `sin(now/…)`; hit shake added on WRONG/TIMEOUT.

## Workflow rules

- Always run `bun check → bun run build → bun run lint → bun run test:run` before finishing.
- Existing oxlint warnings are pre-existing; don't add new ones.
- Use bun only; the repo has no `package-lock.json`.