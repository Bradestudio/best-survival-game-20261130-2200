# TRANSCRIPT — build session for Emberhollow

Bounty: **best-survival-game-20261130-2200** ("Make the best survival game",
$100, 50 paid places). Entry: **Emberhollow — Survive the Long Night**.

Session: a Muse subagent build session started after the competition opened
(2026-11-30T22:00:00Z; this session began 2026-12-01 ~05:05 WIB, after opensAt).
The kit was read first (RULES.txt, competition.yaml, starter layout), then the
game was written from scratch in this session — no starter file was copied into
the game (the starter was read only as a layout reference). `vendor/makefun-game.ts`
is the kit's copy, unchanged, as the rules require. `LICENSE` is the kit's MIT
license.

## What was built, in order

1. Read the kit (RULES.txt, kit.json, competition.yaml) and the starter's layout
   (`main.ts`, `game/src/*.js`, `shots.js`, `serve.ts`, `shots.json`).
2. Created the entry directory and copied in `vendor/makefun-game.ts` + `LICENSE`.
3. Wrote the game, one file per job, all original code:
   - `game/src/config.js` — tuning numbers, palette, cycle lengths.
   - `game/src/random.js` — seeded RNG (mulberry32).
   - `game/src/audio.js` — all sound synthesised with WebAudio (SFX + generative
     pentatonic ambience, day/night scales).
   - `game/src/world.js` — rules: forager, trees/rocks/bushes, campfires, spike
     traps, wolves, hunger/health, day-night clock, weather, score.
   - `game/src/input.js` — keyboard + mouse, field-coordinate conversion.
   - `game/src/render.js` — canvas drawing, night lightmap, HUD, panels.
   - `game/src/shots.js` — staged screenshot scenes with an autopilot.
   - `game/src/main.js` — boot, fixed-step loop, screens, shot mode.
   - `game/index.html`, `serve.ts`, `main.ts` (hand-in program), `shots.json`.
4. Fixed a design bug found while writing: feeding a campfire went through
   `world.step(0, …)`, which could trigger wolf attacks with no time passing.
   Added a dedicated `world.feedFire()` and used it from `main.js`.
5. Play-tested in headless Chrome 159 (CDP driver written for this session):
   - First title screenshot came out blank under `--virtual-time-budget` (the
     flag screenshots before `requestAnimationFrame` paints); switched to a CDP
     driver that waits for `window.__shotReady`.
   - Fixed screenshot staging: the title scene ran the gathering autopilot and
     showed floating `+2 Wood` text behind the panel — changed to an idle pilot.
   - Removed noisy `left/max` node labels, fixed the inventory labels overlapping
     the controls hint (hint moved under the health bars), shrank the dirt
     clearing, shortened the day scene (26 s) so the world is not stripped bare,
     and made the night scene's pilot huddle by the fire so wolves stay on
     screen as the threat.
   - Interactive play-test: started with Space, walked right (x 640 → 974),
     walked to a tree and clicked it → +2 wood, gathered 1; pause with P;
     zero console errors.
6. Captured the 4 final screenshots at 1280×720 in headless Chrome from the
   game's own code (`?shot=start|day|night|end&seed=7`), verified each by
   looking at it: title, day gathering with swing arc, night with a wolf at the
   firelight's edge, game over at night with a wolf on screen.
7. Ran `main.ts` twice: byte-identical output (deterministic). Dossier 795,010
   bytes (cap 1.5 MiB).
8. Ran the kit's own pre-submit check (`node cli/makefun.mjs check --kit … --repo
   … --worktree`): **4 passed** — competition_open, snapshot (18 files,
   681,721 bytes), license_osi (MIT), entrypoint (main.ts, node22); **1 failed**
   — transcripts_present (no bundle was passed; the parent agent bundles this
   session at submit time); 5 checks deferred to submission (repo public /
   owner / created-after-open / commit-in-repo / duplicate snapshot — all
   resolved when Andi creates the public GitHub repo and submits).
9. Local gate-mimic checks: no network references anywhere under `game/`,
   only a relative `./src/main.js` script; 9 game files, 73,473 bytes, no
   symlinks; 4 PNG screenshots 1280×720, each ≤ 256 KiB; every `.js` parses as
   an ES module.

## Result

Entry ready to submit. NOT submitted, NOT pushed, NO repo created — the public
GitHub repository is for Andi to create (it must be created after
2026-11-30T22:00:00Z and be public before submitting; the check also wants
either the repo owned by his linked GitHub login or a `.makefun/owner.json`
claim file naming one of his linked wallets, plus the make.fun README badges
and GitHub About at submit time).

Suggested repo name: `emberhollow-survival` (any name works; the title shown
to the public is "Emberhollow — Survive the Long Night").
