// Rival AI: each harbor racer follows a racing line through the curves
// (apex inside, drift visual on hard bends), brakes for the hairpin,
// uses items on a timer, and rubber-bands gently so a comeback is always
// possible but a clean run still wins. Rivals also grab item boxes and
// lantern tokens, and can spin on ink slicks exactly like the player.

import { segmentAt, wrapZ } from './track-layout.js';
import { BOOST_SPEED, MAX_SPEED } from './race-state.js';
import { advanceRacer, startSpin } from './kart-physics.js';

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

// Look ahead to find the strongest curve coming up; that decides both the
// racing line (hug the inside) and how much the rival lifts off.
function upcomingCurve(state, racer) {
  let strongest = 0;
  for (let ahead = 0; ahead < 9; ahead += 1) {
    const segment = segmentAt(state.track, racer.z + ahead * 200);
    if (Math.abs(segment.curve) > Math.abs(strongest)) strongest = segment.curve;
  }
  return strongest;
}

function rivalTargetSpeed(state, racer, curve) {
  const playerGap = racer.z - state.player.z;
  // Gentle rubber-banding: far ahead eases off a touch, far behind finds
  // a little extra pace. The band is small enough that driving well wins.
  let rubberBand = 1;
  if (playerGap > 9000) rubberBand = 0.965;
  else if (playerGap < -9000) rubberBand = 1.035;
  else if (playerGap < -4500) rubberBand = 1.018;

  const curveLimit = 1 - Math.min(0.34, Math.abs(curve) * 0.055);
  let target = MAX_SPEED * racer.skill * curveLimit * rubberBand;
  if (racer.boostTimer > 0) target = BOOST_SPEED * 0.96;
  if (racer.offroad) target = Math.min(target, MAX_SPEED * 0.4);
  return target;
}

function updateRivalItem(state, racer, dt, useItem) {
  racer.itemTimer -= dt;
  if (!racer.item || racer.itemTimer > 0 || racer.finished) return;
  // Aggressive rivals fire sooner, especially when the player is close.
  const nearPlayer = Math.abs(racer.z - state.player.z) < 5200;
  if (nearPlayer || Math.random() < racer.aggression) {
    useItem(state, racer);
    racer.itemTimer = 3 + Math.random() * 5;
  } else {
    racer.itemTimer = 0.8;
  }
}

export function updateRivals(state, dt, useItem) {
  for (const racer of state.racers) {
    if (racer.isPlayer) continue;
    const segment = segmentAt(state.track, racer.z);

    if (racer.spinTimer > 0) {
      racer.spinTimer -= dt;
      racer.speed = Math.max(0, racer.speed - MAX_SPEED * 1.4 * dt);
      racer.steerVisual = Math.sin(state.raceTime * 22 + racer.wobblePhase) * 1.4;
      advanceRacer(state, racer, dt);
      continue;
    }
    if (racer.boostTimer > 0) racer.boostTimer -= dt;
    if (racer.shieldTimer > 0) racer.shieldTimer -= dt;

    const curve = upcomingCurve(state, racer);
    // Racing line: inside of the bend, plus a personal lane offset so the
    // field spreads out instead of forming a single train.
    const apex = clamp(-curve * 0.16, -0.62, 0.62);
    const wander = Math.sin(state.raceTime * 0.7 + racer.wobblePhase) * 0.14;
    let targetX = apex + racer.laneOffset * 0.45 + wander;

    // Steer around ink slicks just ahead when there is room to do so.
    for (const slick of state.inkSlicks) {
      const dz = wrapZ(state.track, slick.z - wrapZ(state.track, racer.z));
      if (dz > 0 && dz < 1500 && Math.abs(slick.x - racer.x) < 0.4) {
        targetX = clamp(slick.x + (racer.x >= slick.x ? 0.75 : -0.75), -0.85, 0.85);
      }
    }

    const steerRate = 1.5 + racer.skill;
    racer.x += clamp(targetX - racer.x, -steerRate * dt, steerRate * dt);
    racer.x -= segment.curve * 0.16 * (racer.speed / MAX_SPEED) * dt;
    racer.x = clamp(racer.x, -1.25, 1.25);
    racer.offroad = Math.abs(racer.x) > 1;

    // Drift visual on hard bends: the kart yaws and smokes like the player.
    const drifting = Math.abs(curve) > 2.4 && racer.speed > MAX_SPEED * 0.55;
    racer.driftDirection = drifting ? Math.sign(curve) : 0;
    racer.steerVisual += ((drifting ? Math.sign(curve) * 1.0 : clamp((targetX - racer.x) * 1.6, -0.6, 0.6)) - racer.steerVisual) * Math.min(1, dt * 7);

    const target = rivalTargetSpeed(state, racer, curve);
    const accel = target > racer.speed ? MAX_SPEED / 4.6 : MAX_SPEED / 1.7;
    racer.speed += clamp(target - racer.speed, -accel * dt, accel * dt);

    if (segment.isBoostPad && Math.abs(racer.x) < 0.92 && racer.boostTimer < 0.2) {
      racer.boostTimer = 0.85;
    }

    updateRivalItem(state, racer, dt, useItem);
    advanceRacer(state, racer, dt);
  }
}

// Ink slicks spin rivals too, exactly once per slick.
export function checkRivalSlickHits(state) {
  for (const racer of state.racers) {
    if (racer.isPlayer || racer.spinTimer > 0) continue;
    for (const slick of state.inkSlicks) {
      if (slick.owner === racer.name) continue;
      const dz = Math.abs(wrapZ(state.track, racer.z) - slick.z);
      const wrappedDz = Math.min(dz, state.track.length - dz);
      if (wrappedDz < 260 && Math.abs(racer.x - slick.x) < 0.3) {
        startSpin(state, racer);
        slick.life = Math.min(slick.life, 0.01);
        break;
      }
    }
  }
}
