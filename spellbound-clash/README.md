# 🎮 Spellbound Clash

Educational RPG — English vocabulary learning game inspired by Pokémon.

---

## 🚀 Quick Start

```bash
bun install
bun dev
```
Opens at `http://localhost:5173`

---

## 🕹️ Controls

| Key | Action |
|-----|--------|
| WASD / Arrow Keys | Move player |
| Click | Select battle answer |

---

## 🗺️ Game Overview

- **4 Zones** แต่ละโซนมีธีมและมอนสเตอร์ 3 ตัว
- **Zone 1** 🌿 Emerald Forest → **Zone 2** 🍂 Autumn Desert → **Zone 3** ❄️ Frostbite Ridge → **Zone 4** 🔥 Volcanic Wasteland
- ปราบมอนสเตอร์ครบ 3 ตัวในโซน → ปลดล็อคอุโมงค์ข้ามไปโซนถัดไป
- **Fog of War** — โซนที่ยังไม่ปลดล็อคจะมืดอยู่ เมื่อเดินเข้าจะค่อยๆ สว่างขึ้น

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | React + Vite + TypeScript |
| State | Zustand |
| Rendering | **HTML5 Canvas 2D** (custom tile renderer) |
| Styling | TailwindCSS |
| Assets | Pixel Art PNGs from `public/assets/` |

> ⚠️ Three.js has been **removed**. Do not re-add it.

---

## 🎨 Asset / sprite system

All art is **static**: the PNGs under `public/assets/gen/` are committed and wired up in `src/game/sprites/` and `src/game/assets/tileAssets.ts`. There is no generation pipeline, AI key or image-processing script in this repo.

Current cast:
- **Player** (cute witch): `player.png` (32 map) + `player-battle.png` (512 battle) + `player-cast` (casting pose, purple magic)
- **Enemy goblin**: `enemy_goblin.png` (32) + `goblin-battle.png` (512) + `goblin-cast` (axe casting pose, red magic)
- **Spell glyphs**: `glyph-light.png` (purple) + `glyph-dark.png` (red) — rotating hexagram projectiles in `EffectRenderer.ts`

---

## 📁 Key Files

| File | Purpose |
|------|---------|
| `src/game/constants.ts` | TILE, SCALE, MAP size, TileCode definitions |
| `src/game/tilemap.ts` | 56×48 tile grid, 4 zone rooms, corridors |
| `src/game/enemyPlacement.ts` | 12 enemy spawn positions (3 per zone) |
| `src/game/assets/tileAssets.ts` | Asset loading for zone-specific trees/bushes |
| `src/game/rendering/TileRenderer.ts` | Per-tile draw + Fog of War + Tunnel gates |
| `src/game/rendering/CharRenderer.ts` | Hero + Enemy sprite rendering |
| `src/components/render/GameCanvas.tsx` | Main render loop, camera, fog overlay, zone fade-in |
| `src/store/useGameStore.ts` | All game state including `unlockedZones` |
| `src/data/vocabQuestions.json` | English→Thai vocab question bank |

---

## 🗂️ Assets Structure (public/assets — DO NOT MODIFY)

All game art lives under `public/assets/gen/`:

```
public/assets/gen/
├── zones/     # Zone 1-4 decoration (32px) + floor/path/water tiles (48px) + barriers
├── player/    # Witch: 32px map + 512 battle/cast/hurt
├── enemy/     # Enemies: 32px map + 512 battle/cast/hurt
├── effects/   # Spell glyphs (512, transparent)
└── ui/        # UI art
```

External sprite packs (craftpix / mana-seed) were removed — do not re-add them.

---

## 📋 See Also

- `AGENTS.md` — guide for AI agents working in this repo
- `docs/DECISIONS.md` — why the game is built this way (art, backend, architecture)
- `GLOSSARY.md` — project terminology
