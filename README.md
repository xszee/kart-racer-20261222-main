# Lantern Harbor Kart Cup

[![make.fun bounty](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/xszee/kart-racer-20261222-main/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/xszee/kart-racer-20261222-main/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

Entry for the make.fun bounty [Make the best kart racer game](https://make.fun/bounty/best-kart-racer-game-20261222-1600).

A pseudo-3D kart racer around a sunset harbor: lantern-lit docks, a
lighthouse climb, sailboats on sparkling water, and a risky boardwalk
shortcut over the harbor bend. Eight racers, three laps, and you start
dead last in 8th — drift the bends, grab item boxes, and fight through
the field to the checkered finish gantry.

## How to play

Serve the game locally and open it in a desktop browser:

```sh
node serve.ts
# then open http://127.0.0.1:8080
```

| Control | Action |
| --- | --- |
| W / ↑ or GAS button | Accelerate |
| S / ↓ or BRAKE button | Brake and reverse |
| A D / ← → or arrow pads | Steer |
| Shift / Space + steer | Drift — hold to charge, release for a mini-turbo |
| E / Enter or ITEM button | Use your item |
| P / Esc | Pause |
| R | Restart the race |
| M | Mute |

Mouse players can drive entirely with the on-screen pads and click the
menus. Sound is synthesized with WebAudio and starts on first input.

## The race

- **Grid start, 3-2-1-GO**, live positions 1–8, lap counter, race timer,
  best lap, standings strip and a harbor minimap with every kart on it.
- **Drifting** throws smoke and sparks (blue, then orange when charged);
  releasing a charged drift fires a mini-turbo with flames and speed lines.
- **Item boxes** hand out position-weighted items, so the back of the
  field gets the comeback tools:
  - **Chili Rocket** — a huge flaming boost.
  - **Bubble Shield** — blocks exactly one spin.
  - **Ink Slick** — drop a puddle; whoever crosses it spins exactly once.
  - **Magnet Lantern** — vacuums lantern tokens and tugs you toward the
    kart ahead.
- **Lantern tokens** on the racing line give a small speed sip; chevron
  **boost pads** kick you up the straights.
- **Boardwalk shortcut**: narrow planks inside the harbor bend advance
  you faster, but stray wide and you splash into the water and crawl.
- **Rival AI** follows racing lines, drifts hard bends, dodges ink,
  uses items, and rubber-bands gently so comebacks stay possible.
- Offroad sand drags and shakes the kart; kart-to-kart bumps shove you
  sideways. Finish first for confetti and the cup results table.

## Source layout

Everything is plain static files under `game/` — no build step, no
network, no external libraries. One clear job per file:

- `game/index.html` — page shell, canvas, mouse driving pads.
- `game/kart-style.css` — stage layout and pad styling.
- `game/src/main.js` — phase machine (menu/countdown/racing/pause/finish)
  and the main loop wiring every module together.
- `game/src/track-layout.js` — segmented harbor course, pickups, shortcut,
  minimap spline.
- `game/src/road-renderer.js` — pseudo-3D projection, road, karts,
  roadside sprites, item boxes, finish gantry, particles.
- `game/src/scenery-painter.js` — sunset sky, sun, clouds, gulls,
  mountains, lighthouse, sailboats, sparkling water.
- `game/src/kart-physics.js` — player acceleration, steering, drift
  charge and mini-turbo, offroad/water drag, spins, bumps.
- `game/src/rival-ai.js` — racing lines, curve braking, item timing,
  rubber-banding, slick dodging.
- `game/src/item-system.js` — position-weighted item draw, the four
  items, pickups, ink slicks.
- `game/src/hud-overlay.js` — lap/position/timer panels, item slot,
  speedometer, minimap, standings, banners, menu, pause, results.
- `game/src/input-controls.js` — keyboard and mouse-pad input.
- `game/src/audio-synth.js` — WebAudio engine, effects and music loop.
- `game/src/race-state.js` — racers, grid, laps, positions, banners,
  particles.
- `game/src/shot-staging.js` — deterministic `?shot=` frames for the
  screenshots and the `?auto=1` autopilot used for playthrough tests
  (`?auto=1&fast=1` simulates a whole race and reports the result).

`main.ts` hands the entry in: it copies `game/` and `screenshots/` to
the output directory and writes `dossier.json` with the vendored
make.fun library in `vendor/makefun-game.ts`. Screenshots are real
renders of the game staged via the `?shot=` queries listed in
`shots.json`.

## License

MIT — see `LICENSE`.
