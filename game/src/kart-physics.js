// Kart physics for the player: acceleration, braking and reverse, steering
// with centrifugal push in curves, drift charging into a mini-turbo,
// offroad drag on the dockside sand, harbor-water splashes beside the
// boardwalk shortcut, and the single full spin from an ink slick.

import { isInHarborWater, isOnBoardwalk, segmentAt } from './track-layout.js';
import { BOOST_SPEED, MAX_SPEED, queueSfx, showBanner, spawnParticles } from './race-state.js';
import { steerAxis } from './input-controls.js';

const ACCELERATION = MAX_SPEED / 4.2;
const BRAKE_DECELERATION = MAX_SPEED / 1.4;
const NATURAL_DECELERATION = MAX_SPEED / 7;
const OFFROAD_LIMIT = MAX_SPEED * 0.34;
const WATER_LIMIT = MAX_SPEED * 0.16;
const REVERSE_LIMIT = -MAX_SPEED * 0.22;
const CENTRIFUGAL = 0.31;
const DRIFT_CHARGE_TIME = 0.85; // seconds of held drift to earn the turbo

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function speedRatio(racer) {
  return clamp(Math.abs(racer.speed) / MAX_SPEED, 0, 1.35);
}

export function startSpin(state, racer) {
  if (racer.shieldTimer > 0) {
    racer.shieldTimer = 0;
    if (racer.isPlayer) {
      showBanner(state, 'SHIELD SAVED YOU!', 'The bubble popped instead of a spin', 1.4);
      queueSfx(state, 'shield');
    }
    return false;
  }
  if (racer.spinTimer > 0) return false; // one spin per hit, never chained
  racer.spinTimer = 1.2;
  racer.driftDirection = 0;
  racer.driftCharge = 0;
  if (racer.isPlayer) {
    showBanner(state, 'SPIN!', 'Ink slick! One full spin, then you are rolling again', 1.5);
    queueSfx(state, 'spin');
    state.shake = Math.max(state.shake, 7);
  }
  return true;
}

export function applyBoost(state, racer, seconds, label) {
  racer.boostTimer = Math.max(racer.boostTimer, seconds);
  if (racer.isPlayer) {
    queueSfx(state, 'boost');
    if (label) showBanner(state, label, '', 1.1);
    spawnParticles(state, 'spark', 14, 640, 610);
  }
}

// Advance any racer along the track, applying the boardwalk speed bonus:
// the planks cut the harbor bend, so distance accrues faster on them.
export function advanceRacer(state, racer, dt) {
  const segment = segmentAt(state.track, racer.z);
  racer.onBoardwalk = isOnBoardwalk(segment, racer.x);
  const bonus = racer.onBoardwalk ? 1.38 : 1;
  racer.z += racer.speed * dt * bonus;
  if (racer.isPlayer && racer.onBoardwalk && state.shortcutAnnouncedLap !== racer.lap) {
    state.shortcutAnnouncedLap = racer.lap;
    showBanner(state, 'SHORTCUT!', 'Boardwalk planks: fast, narrow, do not splash', 1.6);
    queueSfx(state, 'lap');
  }
}

export function updatePlayerKart(state, input, dt) {
  const player = state.player;
  const segment = segmentAt(state.track, player.z);
  const steer = steerAxis(input);
  const ratio = speedRatio(player);

  if (player.spinTimer > 0) {
    player.spinTimer -= dt;
    player.speed = Math.max(0, player.speed - MAX_SPEED * 1.4 * dt);
    player.steerVisual = Math.sin(state.raceTime * 22) * 1.4;
    advanceRacer(state, player, dt);
    return;
  }

  // Steering authority grows with speed, then eases off at full boost so
  // the kart stays catchable. Drifting widens the steering arc.
  const drifting = input.drift && steer !== 0 && player.speed > MAX_SPEED * 0.42;
  if (drifting) {
    if (player.driftDirection === 0) player.driftDirection = steer;
    player.driftCharge += dt;
    if (player.driftCharge >= DRIFT_CHARGE_TIME && player.driftCharge - dt < DRIFT_CHARGE_TIME) {
      queueSfx(state, 'drift-ready');
    }
    spawnParticles(state, 'smoke', 2, 640 - player.driftDirection * 90, 648);
    if (player.driftCharge > DRIFT_CHARGE_TIME * 0.45) {
      spawnParticles(state, 'spark', 2, 640 - player.driftDirection * 110, 640);
    }
  } else {
    if (player.driftDirection !== 0 && player.driftCharge >= DRIFT_CHARGE_TIME) {
      applyBoost(state, player, 1.15, 'DRIFT BOOST!');
    }
    player.driftDirection = 0;
    player.driftCharge = 0;
  }

  const steerPower = (1.55 + ratio * 1.15) * (player.driftDirection !== 0 ? 1.45 : 1);
  player.x += steer * steerPower * dt * Math.min(1, ratio + 0.25);
  // The curve throws the kart outward; hold a line against it or drift.
  player.x -= segment.curve * CENTRIFUGAL * ratio * dt * (player.driftDirection !== 0 ? 0.45 : 1);
  player.x = clamp(player.x, -2.6, 2.6);
  player.steerVisual += ((player.driftDirection !== 0 ? player.driftDirection * 1.15 : steer * 0.55) - player.steerVisual) * Math.min(1, dt * 10);

  const inWater = isInHarborWater(segment, player.x);
  player.offroad = Math.abs(player.x) > 1 && !isOnBoardwalk(segment, player.x);
  if (inWater && player.speed > WATER_LIMIT && Math.random() < dt * 6) {
    queueSfx(state, 'splash');
    spawnParticles(state, 'splash', 10, 640, 650);
  }
  if (player.offroad && player.speed > OFFROAD_LIMIT) state.shake = Math.max(state.shake, 2.5);

  const boosted = player.boostTimer > 0;
  if (boosted) player.boostTimer -= dt;
  let topSpeed = boosted ? BOOST_SPEED : MAX_SPEED;
  if (inWater) topSpeed = WATER_LIMIT;
  else if (player.offroad) topSpeed = Math.min(topSpeed, OFFROAD_LIMIT + (boosted ? 1000 : 0));

  if (input.gas) {
    player.speed += ACCELERATION * (boosted ? 1.7 : 1) * dt;
  } else if (input.brake) {
    player.speed -= (player.speed > 200 ? BRAKE_DECELERATION : ACCELERATION * 0.55) * dt;
  } else {
    player.speed -= NATURAL_DECELERATION * dt;
  }
  if (player.speed > topSpeed) {
    player.speed = Math.max(topSpeed, player.speed - MAX_SPEED * 1.9 * dt);
  }
  player.speed = clamp(player.speed, REVERSE_LIMIT, BOOST_SPEED);

  // Boost pads painted on the road kick even without an item.
  if (segment.isBoostPad && Math.abs(player.x) < 0.92 && player.speed > MAX_SPEED * 0.3) {
    if (player.boostTimer < 0.25) applyBoost(state, player, 0.85, 'BOOST PAD!');
  }

  advanceRacer(state, player, dt);
  state.skyOffset += segment.curve * ratio * dt * 0.55;
  state.hillOffset += segment.curve * ratio * dt * 0.18;
}

// Kart-to-kart bumps: overlapping rivals shove each other sideways and the
// faster kart sheds a little speed. Nobody spins from a bump alone.
export function resolveKartBumps(state) {
  const racers = state.racers;
  for (let i = 0; i < racers.length; i += 1) {
    for (let j = i + 1; j < racers.length; j += 1) {
      const a = racers[i];
      const b = racers[j];
      const dz = a.z - b.z;
      if (Math.abs(dz) > 620) continue;
      const dx = a.x - b.x;
      if (Math.abs(dx) > 0.34) continue;
      const push = (0.34 - Math.abs(dx)) * 0.5 * (dx >= 0 ? 1 : -1);
      a.x = clamp(a.x + push, -2.6, 2.6);
      b.x = clamp(b.x - push, -2.6, 2.6);
      const faster = a.speed > b.speed ? a : b;
      const slower = faster === a ? b : a;
      if (Math.abs(dz) < 380 && faster.speed > slower.speed + 360) {
        faster.speed = slower.speed + 360;
        if (a.isPlayer || b.isPlayer) {
          queueSfx(state, 'bump');
          state.shake = Math.max(state.shake, 4);
        }
      }
    }
  }
}
