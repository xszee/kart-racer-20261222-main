// Item system: floating item boxes hand out one of four harbor items,
// weighted by race position so trailing racers get the comeback tools.
// Lantern tokens give a small speed sip. Ink slicks sit on the road and
// spin whoever crosses them exactly once (a bubble shield pops instead).

import { segmentAt, wrapZ } from './track-layout.js';
import { MAX_SPEED, queueSfx, showBanner, spawnParticles } from './race-state.js';
import { applyBoost, startSpin } from './kart-physics.js';

export const ITEM_DEFS = {
  chili: {
    name: 'CHILI ROCKET',
    short: 'ROCKET',
    color: '#e63b4e',
    blurb: 'Huge boost with flames',
  },
  bubble: {
    name: 'BUBBLE SHIELD',
    short: 'SHIELD',
    color: '#39c2e6',
    blurb: 'Blocks one spin',
  },
  ink: {
    name: 'INK SLICK',
    short: 'INK',
    color: '#3a2b5c',
    blurb: 'Drop a spinning puddle',
  },
  magnet: {
    name: 'MAGNET LANTERN',
    short: 'MAGNET',
    color: '#ffb02e',
    blurb: 'Pulls tokens, tugs you forward',
  },
};

// Position-weighted draw: leaders mostly get defence, the back of the
// field gets the rocket and the magnet. That is the comeback engine.
export function drawItemForPosition(position) {
  const roll = Math.random();
  if (position <= 2) {
    if (roll < 0.42) return 'bubble';
    if (roll < 0.72) return 'ink';
    if (roll < 0.9) return 'magnet';
    return 'chili';
  }
  if (position <= 5) {
    if (roll < 0.3) return 'chili';
    if (roll < 0.55) return 'magnet';
    if (roll < 0.8) return 'bubble';
    return 'ink';
  }
  if (roll < 0.42) return 'chili';
  if (roll < 0.72) return 'magnet';
  if (roll < 0.88) return 'bubble';
  return 'ink';
}

export function useItem(state, racer) {
  if (!racer.item || racer.spinTimer > 0) return false;
  const item = racer.item;
  racer.item = null;
  const def = ITEM_DEFS[item];

  if (item === 'chili') {
    applyBoost(state, racer, 2.4, racer.isPlayer ? 'CHILI ROCKET!' : '');
  } else if (item === 'bubble') {
    racer.shieldTimer = 9;
    if (racer.isPlayer) {
      showBanner(state, 'BUBBLE SHIELD!', 'One spin blocked while the bubble lasts', 1.4);
      queueSfx(state, 'shield');
    }
  } else if (item === 'ink') {
    state.inkSlicks.push({
      z: wrapZ(state.track, racer.z - 700),
      x: Math.max(-0.85, Math.min(0.85, racer.x)),
      owner: racer.name,
      life: 26,
    });
    if (racer.isPlayer) {
      showBanner(state, 'INK SLICK DROPPED!', 'Whoever crosses it spins exactly once', 1.4);
      queueSfx(state, 'splash');
    }
  } else if (item === 'magnet') {
    // Tug toward the kart ahead and vacuum nearby lantern tokens.
    const ahead = state.racers
      .filter((other) => other !== racer && other.z > racer.z)
      .sort((a, b) => a.z - b.z)[0];
    const tug = ahead && ahead.z - racer.z < 9000 ? 1.5 : 0.9;
    applyBoost(state, racer, tug, racer.isPlayer ? 'MAGNET LANTERN!' : '');
    let pulled = 0;
    for (let aheadSeg = 0; aheadSeg < 26; aheadSeg += 1) {
      const segment = segmentAt(state.track, racer.z + aheadSeg * 200);
      for (const token of segment.tokens) {
        if (!token.taken) {
          token.taken = true;
          pulled += 1;
        }
      }
    }
    racer.tokens += pulled;
    if (racer.isPlayer && pulled > 0) {
      showBanner(state, 'MAGNET LANTERN!', `${pulled} lantern tokens pulled in`, 1.4);
    }
  }
  if (racer.isPlayer) spawnParticles(state, 'spark', 10, 640, 600);
  return def !== undefined;
}

function racerTouches(racer, segmentIndex, track, x, zReach, xReach) {
  const segmentZ = segmentIndex * 200;
  const racerZ = wrapZ(track, racer.z);
  let dz = Math.abs(racerZ - segmentZ);
  dz = Math.min(dz, track.length - dz);
  return dz < zReach && Math.abs(racer.x - x) < xReach;
}

// Pickups are checked for every racer: boxes refill after a few seconds,
// tokens stay taken for the rest of the race.
export function updatePickups(state, dt) {
  for (const segment of state.track.segments) {
    for (const box of segment.itemBoxes) {
      if (box.takenTimer > 0) box.takenTimer -= dt;
    }
  }

  for (const racer of state.racers) {
    if (racer.finished) continue;
    const segment = segmentAt(state.track, racer.z);
    const nearby = [
      state.track.segments[(segment.index + state.track.segmentCount - 1) % state.track.segmentCount],
      segment,
      state.track.segments[(segment.index + 1) % state.track.segmentCount],
    ];

    for (const near of nearby) {
      for (const box of near.itemBoxes) {
        if (box.takenTimer > 0 || racer.item) continue;
        if (racerTouches(racer, near.index, state.track, box.x, 300, 0.34)) {
          box.takenTimer = 6;
          racer.item = drawItemForPosition(racer.position);
          racer.itemTimer = 1.6 + Math.random() * 3.5;
          if (racer.isPlayer) {
            showBanner(state, 'ITEM BOX!', `${ITEM_DEFS[racer.item].name} — press E or ITEM`, 1.5);
            queueSfx(state, 'pickup');
            spawnParticles(state, 'spark', 16, 640, 560);
          }
        }
      }
      for (const token of near.tokens) {
        if (token.taken) continue;
        if (racerTouches(racer, near.index, state.track, token.x, 300, 0.32)) {
          token.taken = true;
          racer.tokens += 1;
          racer.speed = Math.min(MAX_SPEED * 1.06, racer.speed + 170);
          if (racer.isPlayer) {
            queueSfx(state, 'token');
            spawnParticles(state, 'spark', 6, 640, 600);
          }
        }
      }
    }
  }
}

// The player's own ink never spins the player; a rival's ink does, once.
export function updateInkSlicks(state, dt) {
  const player = state.player;
  for (const slick of state.inkSlicks) {
    slick.life -= dt;
    if (slick.owner === player.name || player.spinTimer > 0) continue;
    let dz = Math.abs(wrapZ(state.track, player.z) - slick.z);
    dz = Math.min(dz, state.track.length - dz);
    if (dz < 260 && Math.abs(player.x - slick.x) < 0.3) {
      if (startSpin(state, player)) slick.life = Math.min(slick.life, 0.01);
      else if (player.shieldTimer === 0) slick.life = Math.min(slick.life, 0.01);
    }
  }
  state.inkSlicks = state.inkSlicks.filter((slick) => slick.life > 0);
}
