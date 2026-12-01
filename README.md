# Emberhollow — Survive the Long Night

A complete, original 2D survival game for the make.fun bounty
**best-survival-game-20261130-2200**. Static files only: no build step, no network
request, no library. Open `game/index.html` in a desktop browser (or run
`node serve.ts` and open http://localhost:8080).

## The game

You are Wren, a forager alone in a pine clearing. Each day lasts about a minute,
then dusk falls and the wolves come out. Gather by day, build before dark, eat to
stay alive — and see how many days you can survive.

- **Gather** — click (or swing the axe) at pine trees for wood, boulders for stone,
  berry bushes for berries. Trees and bushes grow back at dawn.
- **Build** — press `1` for a campfire (4 wood + 2 stone) or `2` for spike traps
  (3 wood), then click the ground near you. Wolves will not step into a lit
  campfire's glow; spikes wound any wolf that blunders onto them. Feed a dying
  fire with `F` while you carry wood.
- **Eat** — click a berry or meat in your inventory (or press `Q` for a berry,
  `C` for meat). A wolf you fend off drops meat.
- **Survive** — hunger drains over time; at zero hunger your health drains.
  Standing warm by a lit campfire heals you. Wolves hunt at night and bite for
  9 health. Rain comes and goes; fireflies and stars come out at night.
- **Score** — 100 per day survived, 15 per wolf fended, 2 per thing gathered,
  10 per thing built.

## Controls

| Key / mouse | Action |
|---|---|
| WASD / arrows | Move |
| Click | Swing the axe — gather, attack |
| `1` / `2` | Pick campfire / spikes to place, click the ground to build |
| Right-click | Cancel placing |
| `F` | Feed the nearest campfire with wood |
| `Q` / `C` | Eat a berry / eat meat |
| `P` / `Esc` | Pause |
| `M` | Mute |

## Files

- `game/` — the game: `index.html` plus `src/` (one job per file: `config`,
  `random`, `world`, `input`, `render`, `shots`, `audio`, `main`). All art is
  drawn in canvas, all sound is synthesised with WebAudio.
- `screenshots/` — 4 real renders of the game's own code (title, day, night,
  game over), taken in headless Chrome at 1280×720.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `/output/dossier.json` with the vendored make.fun library.
- `vendor/makefun-game.ts` — the kit's library, unchanged.
- `serve.ts` — a tiny static server for local play-testing.
- `shots.json` — the four screenshot scenes (`?shot=start|day|night|end&seed=7`).

## Hand-in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Two runs write byte-identical output (verified). Entry built in a session that
started after the competition opened (2026-11-30T22:00:00Z).
