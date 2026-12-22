// Screenshot staging and autopilot. The ?shot= queries place the real game
// into four deterministic race moments (grid start, drift boost, boardwalk
// shortcut with shield, finish) and freeze the simulation so a headless
// browser renders exactly that frame of the game's own code. ?auto=1 lets
// a simple autopilot drive the player kart for a full playthrough test.

import { computePositions, showBanner, spawnParticles } from './race-state.js';
import { segmentAt } from './track-layout.js';

function placeRacer(racer, z, x, speed) {
  racer.z = z;
  racer.x = x;
  racer.speed = speed;
  racer.steerVisual = 0;
  racer.driftDirection = 0;
  racer.driftCharge = 0;
  racer.boostTimer = 0;
  racer.spinTimer = 0;
  racer.shieldTimer = 0;
  racer.finished = false;
  racer.finishTime = null;
}

function stageCoverGrid(state) {
  const length = state.track.length;
  // Whole field on the grid under the finish gantry, player last (8th),
  // countdown just flipped to GO, item boxes waiting up the straight.
  const slots = [
    [-0.42, -950], [0.42, -950],
    [-0.42, -1670], [0.42, -1670],
    [-0.42, -2390], [0.42, -2390],
    [0.42, -3110], [-0.42, -3110],
  ];
  state.racers.forEach((racer, i) => {
    placeRacer(racer, length + slots[i][1], slots[i][0], 1050);
    racer.lap = 1;
  });
  state.player.item = null;
  state.player.tokens = 0;
  state.phase = 'countdown';
  state.countdown = 0.4; // renders GO!
  state.raceTime = 0;
}

function stageDriftBoost(state) {
  const length = state.track.length;
  // Lap 2 on the lighthouse climb: player mid-drift with the mini-turbo
  // lit, two rivals ahead, an item row coming up, Chili Rocket in hand.
  const base = length * 2 + 52 * 200;
  placeRacer(state.player, base, 0.18, 5200);
  state.player.driftDirection = 1;
  state.player.driftCharge = 1.1;
  state.player.steerVisual = 1.1;
  state.player.boostTimer = 1.0;
  state.player.item = 'chili';
  state.player.tokens = 6;
  state.player.lap = 2;
  const ahead = [[-0.3, 2600], [0.35, 4300], [-0.1, 6900]];
  const behind = [[0.4, -2400], [-0.45, -4300], [0.15, -6500], [-0.2, -8800]];
  state.racers.filter((r) => !r.isPlayer).forEach((racer, i) => {
    const spot = i < ahead.length ? ahead[i] : behind[i - ahead.length];
    placeRacer(racer, base + spot[1], spot[0], 4300);
    racer.lap = 2;
    if (i === 0) racer.driftDirection = 1;
  });
  state.phase = 'racing';
  state.raceTime = 23.65;
  state.bestLapTime = 21.45;
  showBanner(state, 'DRIFT BOOST!', 'Release a charged drift for the mini-turbo', 2.4);
  spawnParticles(state, 'spark', 18, 540, 640);
}

function stageShortcutShield(state) {
  const length = state.track.length;
  // Lap 2 on the boardwalk shortcut: bubble shield up, ink slick behind,
  // lantern tokens on the planks, leader just ahead on the road.
  const base = length * 2 + 196 * 200;
  placeRacer(state.player, base, 1.45, 4500);
  state.player.shieldTimer = 6;
  state.player.item = 'ink';
  state.player.tokens = 11;
  state.player.lap = 2;
  state.shortcutAnnouncedLap = 2;
  const spots = [[-0.25, 3300], [0.3, 6100], [-0.45, -2600], [0.45, -4800], [-0.1, -7200], [0.2, -9600], [-0.35, -11800]];
  state.racers.filter((r) => !r.isPlayer).forEach((racer, i) => {
    placeRacer(racer, base + spots[i][1], spots[i][0], 4250);
    racer.lap = 2;
  });
  state.inkSlicks = [{ z: 193 * 200, x: 0.2, owner: 'Pippa', life: 20 }];
  state.phase = 'racing';
  state.raceTime = 39.35;
  state.bestLapTime = 20.95;
  showBanner(state, 'SHORTCUT!', 'Boardwalk planks: fast, narrow, do not splash', 2.4);
}

function stageFinishWin(state) {
  const length = state.track.length;
  // Crossing the line first on lap 3: confetti in the air, results panel
  // up, the rest of the field still coming home behind.
  const base = length * 4 - 1300; // gantry and checkered line just ahead
  placeRacer(state.player, base, 0, 3950);
  state.player.lap = 3;
  state.player.item = null;
  state.player.tokens = 17;
  state.player.finished = true;
  state.player.finishTime = 62.45;
  state.player.boostTimer = 0.6;
  const gaps = [2400, 4600, 7100, 9800, 12900, 16400, 20100];
  state.racers.filter((r) => !r.isPlayer).forEach((racer, i) => {
    placeRacer(racer, base - gaps[i], [-0.35, 0.4, -0.1, 0.25, -0.45, 0.1, -0.2][i], 4100);
    racer.lap = 3;
    if (i < 2) {
      racer.finished = true;
      racer.finishTime = 62.45 + (i + 1) * 1.7;
    }
  });
  state.phase = 'finished';
  state.raceTime = 62.45;
  state.bestLapTime = 19.85;
  spawnParticles(state, 'confetti', 130, 640, 190);
  spawnParticles(state, 'confetti', 70, 330, 260);
  spawnParticles(state, 'confetti', 70, 950, 260);
}

const SHOT_STAGERS = {
  cover: stageCoverGrid,
  drift: stageDriftBoost,
  shortcut: stageShortcutShield,
  finish: stageFinishWin,
};

export function stageShot(state, shotName) {
  const stager = SHOT_STAGERS[shotName];
  if (!stager) return false;
  stager(state);
  computePositions(state);
  state.frozen = true;
  return true;
}

// Autopilot: steer for the racing line, drift hard bends, fire items when
// held, and take the boardwalk when it comes. Used by ?auto=1 so a full
// three-lap playthrough can run headless and prove the race completes.
export function autopilotInput(state) {
  const player = state.player;
  const segment = segmentAt(state.track, player.z);
  let curveAhead = 0;
  for (let ahead = 0; ahead < 10; ahead += 1) {
    const next = segmentAt(state.track, player.z + ahead * 200);
    if (Math.abs(next.curve) > Math.abs(curveAhead)) curveAhead = next.curve;
  }
  let targetX = Math.max(-0.6, Math.min(0.6, -curveAhead * 0.15));
  if (segment.isShortcut || segmentAt(state.track, player.z + 1600).isShortcut) {
    targetX = 1.45; // take the boardwalk
  }
  // Dodge ink slicks on the road ahead.
  for (const slick of state.inkSlicks) {
    const dz = ((slick.z - (player.z % state.track.length)) % state.track.length + state.track.length) % state.track.length;
    if (dz > 0 && dz < 1700 && Math.abs(slick.x - player.x) < 0.45 && targetX < 1) {
      targetX = Math.max(-0.8, Math.min(0.8, slick.x + (player.x >= slick.x ? 0.8 : -0.8)));
    }
  }
  const error = targetX - player.x;
  const hardBend = Math.abs(curveAhead) > 2.6 && player.speed > 2700;
  return {
    gas: true,
    brake: Math.abs(curveAhead) > 4.0 && player.speed > 4000,
    left: error < -0.06,
    right: error > 0.06,
    drift: hardBend && Math.abs(error) > 0.04,
    itemPressed: Boolean(player.item) && state.raceTime > 2,
    pausePressed: false,
    restartPressed: false,
    mutePressed: false,
    confirmPressed: false,
    pointer: null,
    anyInteraction: false,
  };
}
