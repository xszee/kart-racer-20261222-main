// Race state: the eight racers, their grid slots, laps, positions, timers,
// banners and particles. Everything the other modules read or mutate lives
// in the one state object created here, so a restart is a fresh object.

export const TOTAL_LAPS = 3;
export const MAX_SPEED = 4600;
export const BOOST_SPEED = 6100;

// Original harbor racers. The player is always the last grid slot (8th) and
// has to fight through the field; every rival has a distinct kart colour,
// helmet colour and driving temperament used by the rival AI.
export const RACER_DEFS = [
  { name: 'Pippa', kart: '#e63b4e', helmet: '#ffd23f', skill: 1.005, aggression: 0.7 },
  { name: 'Marlo', kart: '#2e9be6', helmet: '#ffffff', skill: 0.998, aggression: 0.5 },
  { name: 'Suki', kart: '#ff8ac2', helmet: '#7b2ff7', skill: 0.992, aggression: 0.8 },
  { name: 'Bram', kart: '#35c759', helmet: '#123524', skill: 0.986, aggression: 0.4 },
  { name: 'Noor', kart: '#ffb02e', helmet: '#8a2be2', skill: 0.98, aggression: 0.65 },
  { name: 'Tico', kart: '#8a5a2b', helmet: '#ffe9c4', skill: 0.974, aggression: 0.55 },
  { name: 'Vera', kart: '#9b59d0', helmet: '#2ee6c8', skill: 0.968, aggression: 0.75 },
  { name: 'YOU', kart: '#ff6a1a', helmet: '#1a4fd6', skill: 1, aggression: 0.5 },
];

function createRacer(def, gridIndex, track) {
  // Two columns of four, staggered back from the start line. The player
  // starts last, on the left of the back row.
  const row = Math.floor(gridIndex / 2);
  const column = gridIndex % 2 === 0 ? -0.42 : 0.42;
  const startZ = track.length - 950 - row * 720;
  return {
    name: def.name,
    kartColor: def.kart,
    helmetColor: def.helmet,
    skill: def.skill,
    aggression: def.aggression,
    isPlayer: gridIndex === RACER_DEFS.length - 1,
    gridIndex,
    z: startZ,
    x: column,
    speed: 0,
    steerVisual: 0,
    driftDirection: 0,
    driftCharge: 0,
    boostTimer: 0,
    spinTimer: 0,
    shieldTimer: 0,
    offroad: false,
    onBoardwalk: false,
    finished: false,
    finishTime: null,
    item: null,
    itemTimer: 2 + gridIndex,
    laneOffset: column,
    wobblePhase: gridIndex * 1.7,
    tokens: 0,
    lap: 1,
    position: gridIndex + 1,
  };
}

export function createRaceState(track) {
  const racers = RACER_DEFS.map((def, i) => createRacer(def, i, track));
  return {
    track,
    racers,
    player: racers[racers.length - 1],
    phase: 'menu', // menu | countdown | racing | paused | finished
    phaseBeforePause: 'racing',
    countdown: 3.6,
    raceTime: 0,
    lapStartTime: 0,
    bestLapTime: null,
    lastLapTime: null,
    banner: null, // { text, subtext, until }
    particles: [],
    inkSlicks: [], // { z (wrapped), x, owner, life }
    skyOffset: 0,
    hillOffset: 0,
    shake: 0,
    sfxQueue: [],
    frozen: false, // screenshot staging freezes the simulation
    results: null,
    shortcutAnnouncedLap: 0,
  };
}

export function resetRaceInPlace(state) {
  const fresh = createRaceState(state.track);
  // Item boxes and tokens live on the track segments; refill them too.
  for (const segment of state.track.segments) {
    for (const box of segment.itemBoxes) box.takenTimer = 0;
    for (const token of segment.tokens) token.taken = false;
  }
  Object.assign(state, fresh);
}

export function showBanner(state, text, subtext = '', seconds = 1.8) {
  state.banner = { text, subtext, until: state.raceTime + seconds };
}

export function queueSfx(state, name) {
  state.sfxQueue.push(name);
}

// Rank every racer by total distance. Finished racers keep their finish
// order ahead of everyone still running.
export function computePositions(state) {
  const ordered = [...state.racers].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.z - a.z;
  });
  ordered.forEach((racer, i) => {
    racer.position = i + 1;
  });
  return ordered;
}

export function lapOfRacer(state, racer) {
  // The grid sits just behind the start line (z = track.length). Crossing
  // it begins lap 1, the next crossings begin laps 2 and 3, and crossing
  // at z = 4 * track.length finishes the race.
  const lap = Math.floor(racer.z / state.track.length);
  return Math.max(1, Math.min(TOTAL_LAPS, lap));
}

export function finishZ(state) {
  return (TOTAL_LAPS + 1) * state.track.length;
}

export function lapCrossingZ(state, lap) {
  // Total z at which the given lap begins (lap 2, 3) or the race ends (4).
  return lap * state.track.length;
}

export function formatTime(seconds) {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return '--:--.-';
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  const whole = Math.floor(rest);
  const tenth = Math.floor((rest - whole) * 10);
  return `${minutes}:${String(whole).padStart(2, '0')}.${tenth}`;
}

export function spawnParticles(state, kind, count, x, y) {
  for (let i = 0; i < count; i += 1) {
    state.particles.push({
      kind,
      x: x + (Math.random() - 0.5) * (kind === 'confetti' ? 560 : 90),
      y: y + (Math.random() - 0.5) * (kind === 'confetti' ? 150 : 30),
      vx: (Math.random() - 0.5) * 260,
      vy: -Math.random() * 320 - 40,
      life: 0.7 + Math.random() * 0.9,
      age: 0,
      size: 4 + Math.random() * 7,
      hue: Math.floor(Math.random() * 360),
      spin: (Math.random() - 0.5) * 12,
    });
  }
  if (state.particles.length > 420) {
    state.particles.splice(0, state.particles.length - 420);
  }
}

export function updateParticles(state, dt) {
  for (const particle of state.particles) {
    particle.age += dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += (particle.kind === 'confetti' ? 420 : -60) * dt;
    particle.vx *= 1 - dt * 0.8;
  }
  state.particles = state.particles.filter((p) => p.age < p.life);
}
