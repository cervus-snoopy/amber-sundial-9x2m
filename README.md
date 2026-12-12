# ☀ Sundial Garden

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/cervus-snoopy/amber-sundial-9x2m/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/cervus-snoopy/amber-sundial-9x2m/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

A sunlit topiary hedge maze you race against the sundial. You are the
gardener-cartographer: the whole garden is visible in bright daylight, the
golden exit gate glows at the far side, and your parchment map **inks itself
in as you explore** — every corridor you walk appears on the cartographer's
map, with your position, the gate star, and a "% inked" score. Every run is
**timed** (a sundial HUD with par and best times) and **counted** (steps,
sun-seeds, mapped %).

## The five gardens

1. **Tulip Court** (Spring) — learn the hedges among striped tulips.
2. **Rose Walk** (Summer) — one patrolling hedge-keeper joins the roses.
3. **Maple Hollow** (Autumn) — the golden gate is locked; fetch the brass key.
4. **Pine Terrace** (Winter) — snow-bright pines, two keepers, a cold key.
5. **The Grand Sundial** (Finale) — every season at once, the biggest maze.

Each garden is procedurally generated from a fixed seed (recursive
backtracker + braiding for loops), so best times are fair and comparable.
Three difficulties (Stroll / Garden / Grand Tour) change maze size,
hedge-keeper count and sun-seed count.

## How to play

- **WASD / arrow keys** — walk (smooth movement, slides along hedges)
- **Click a corridor** — A\* pathfinding walks you there
- **H** — compass hint arrow toward the key or gate (8 s cooldown)
- **P** pause · **R** restart · **M** mute · **Esc** garden menu
- Gather **sun-seeds** ☀, fetch the **brass key** 🗝 where the gate is
  locked, and don't let a **hedge-keeper** catch you — it marches you back
  to the start with a +5 s penalty (your map and seeds are kept).
- Finish for a star rating (time vs par + seeds), with best times saved
  per garden and difficulty in `localStorage`.

Synthesized WebAudio throughout — steps, seed chimes, key jingle, gate
fanfare, ambient birdsong. No audio files, no images, no network requests:
everything is procedural Canvas 2D in plain ES modules under `game/src/`
(`config`, `random`, `maze`, `pathfind`, `levels`, `entities`, `audio`,
`input`, `ui`, `render`, `shots`, `main`).

## Run it

```sh
node serve.ts          # then open http://localhost:8080
```

Or open `game/index.html` in any desktop browser. Screenshot modes for
reproducible frames: `?shot=cover`, `?shot=play`, `?shot=late`, `?shot=win`.

Entry packaging (copies `game/` + `screenshots/` and writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

<sub>Entered on [make.fun](https://make.fun/?ref=3bzndvs8&utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
