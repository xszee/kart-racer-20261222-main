// Lantern Harbor Kart Cup — main loop. Wires the track, race state, player
// physics, rival AI, items, renderer, HUD, input and synth audio together,
// and runs the phase machine: menu, countdown, racing, pause, finish.
// Query hooks: ?shot=cover|drift|shortcut|finish stages a frozen frame,
// ?auto=1 drives with the autopilot (add &fast=1 to simulate a whole race
// immediately and report the result in the page title and result line).

import { buildHarborTrack } from './track-layout.js';
import {
  TOTAL_LAPS,
  computePositions,
  createRaceState,
  finishZ,
  formatTime,
  lapCrossingZ,
  lapOfRacer,
  queueSfx,
  resetRaceInPlace,
  showBanner,
  spawnParticles,
  updateParticles,
} from './race-state.js';
import { resolveKartBumps, updatePlayerKart } from './kart-physics.js';
import { checkRivalSlickHits, updateRivals } from './rival-ai.js';
import { updateInkSlicks, updatePickups, useItem } from './item-system.js';
import { drawParticles, drawRaceScene } from './road-renderer.js';
import {
  drawCountdown,
  drawFinishResults,
  drawHud,
  drawMenu,
  drawPause,
} from './hud-overlay.js';
import { consumeOneShotInput, createInput } from './input-controls.js';
import { createAudioSynth } from './audio-synth.js';
import { autopilotInput, stageShot } from './shot-staging.js';

const WIDTH = 1280;
const HEIGHT = 720;

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const resultLine = document.getElementById('result-line');
const query = new URLSearchParams(window.location.search);

const track = buildHarborTrack();
const state = createRaceState(track);
const input = createInput(canvas);
const audio = createAudioSynth();
const autopilot = query.get('auto') === '1';
const fastForward = query.get('fast') === '1';

let lastCountdownBeep = 4;
let playerLapCrossings = 1; // next lap boundary the player will cross

function startCountdown() {
  resetRaceInPlace(state);
  state.phase = 'countdown';
  state.countdown = 3.6;
  lastCountdownBeep = 4;
  playerLapCrossings = 2;
}

function activeInput() {
  return autopilot ? autopilotInput(state) : input;
}

function updateCountdown(dt) {
  state.countdown -= dt;
  const beep = Math.ceil(state.countdown);
  if (beep !== lastCountdownBeep && beep >= 1 && beep <= 3) {
    queueSfx(state, 'count');
    lastCountdownBeep = beep;
  }
  if (state.countdown <= 0.55 && lastCountdownBeep !== 0) {
    queueSfx(state, 'go');
    lastCountdownBeep = 0;
  }
  if (state.countdown <= 0) {
    state.phase = 'racing';
    state.raceTime = 0;
    state.lapStartTime = 0;
    showBanner(state, 'GO!', 'From 8th to the cup: drift, items, shortcut', 1.6);
  }
}

function checkLapAndFinish() {
  const player = state.player;
  if (playerLapCrossings <= TOTAL_LAPS && player.z >= lapCrossingZ(state, playerLapCrossings)) {
    const lapTime = state.raceTime - state.lapStartTime;
    state.lastLapTime = lapTime;
    if (state.bestLapTime === null || lapTime < state.bestLapTime) state.bestLapTime = lapTime;
    state.lapStartTime = state.raceTime;
    playerLapCrossings += 1;
    if (playerLapCrossings === TOTAL_LAPS) {
      showBanner(state, 'LAP 2!', `Lap time ${formatTime(lapTime)}`, 1.8);
      queueSfx(state, 'lap');
    } else if (playerLapCrossings === TOTAL_LAPS + 1) {
      showBanner(state, 'FINAL LAP!', `Lap time ${formatTime(lapTime)} — bring it home`, 2);
      queueSfx(state, 'lap');
    }
  }

  for (const racer of state.racers) {
    if (!racer.finished && racer.z >= finishZ(state)) {
      racer.finished = true;
      racer.finishTime = state.raceTime;
    }
  }
  if (player.finished && state.phase === 'racing') {
    computePositions(state);
    state.phase = 'finished';
    queueSfx(state, 'finish');
    spawnParticles(state, 'confetti', 150, 640, 170);
    spawnParticles(state, 'confetti', 80, 300, 250);
    spawnParticles(state, 'confetti', 80, 980, 250);
    reportResult();
  }
}

function reportResult() {
  const player = state.player;
  const summary = `FINISH pos=${player.position}/8 time=${formatTime(player.finishTime)} `
    + `bestLap=${formatTime(state.bestLapTime)} lanterns=${player.tokens}`;
  document.title = `Lantern Harbor Kart Cup — ${summary}`;
  resultLine.textContent = summary;
  resultLine.hidden = false;
  window.__raceResult = summary;
}

function updateRacing(dt) {
  const controls = activeInput();
  state.raceTime += dt;
  updatePlayerKart(state, controls, dt);
  if (controls.itemPressed) useItem(state, state.player);
  updateRivals(state, dt, useItem);
  resolveKartBumps(state);
  updatePickups(state, dt);
  updateInkSlicks(state, dt);
  checkRivalSlickHits(state);
  for (const racer of state.racers) racer.lap = lapOfRacer(state, racer);
  computePositions(state);
  checkLapAndFinish();
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 16);
}

function update(dt) {
  if (state.frozen) return;
  updateParticles(state, dt);

  if (input.anyInteraction) audio.unlock();
  if (input.mutePressed) audio.setMuted(!audio.isMuted());

  if (state.phase === 'menu') {
    if (input.confirmPressed || autopilot) startCountdown();
  } else if (state.phase === 'countdown') {
    updateCountdown(dt);
  } else if (state.phase === 'racing') {
    if (input.pausePressed && !autopilot) {
      state.phaseBeforePause = 'racing';
      state.phase = 'paused';
    } else if (input.restartPressed && !autopilot) {
      startCountdown();
    } else {
      updateRacing(dt);
    }
  } else if (state.phase === 'paused') {
    if (input.pausePressed) state.phase = state.phaseBeforePause;
    else if (input.restartPressed) startCountdown();
  } else if (state.phase === 'finished') {
    // Rivals keep rolling home behind the results panel.
    updateRivals(state, dt, useItem);
    computePositions(state);
    if (Math.random() < dt * 2.2) spawnParticles(state, 'confetti', 12, 200 + Math.random() * 880, 120);
    if ((input.restartPressed || input.confirmPressed) && !autopilot) startCountdown();
  }

  for (const name of state.sfxQueue.splice(0)) audio.play(name);
  audio.updateEngine(
    Math.abs(state.player.speed) / 4600,
    state.player.driftDirection !== 0,
    state.phase === 'racing' || state.phase === 'countdown',
  );
  consumeOneShotInput(input);
}

function draw(time) {
  drawRaceScene(ctx, state, WIDTH, HEIGHT, time);
  if (state.phase === 'menu') {
    drawHud(ctx, state);
    drawMenu(ctx, state, time);
  } else if (state.phase === 'countdown') {
    drawHud(ctx, state);
    drawCountdown(ctx, state);
  } else if (state.phase === 'paused') {
    drawHud(ctx, state);
    drawPause(ctx);
  } else if (state.phase === 'finished') {
    drawHud(ctx, state);
    drawFinishResults(ctx, state);
    drawParticles(ctx, state); // confetti rains over the results panel
  } else {
    drawHud(ctx, state);
  }
}

// Screenshot staging: freeze one deterministic frame of the real game.
const shotName = query.get('shot');
if (shotName && stageShot(state, shotName)) {
  draw(12.5);
  document.title = `Lantern Harbor Kart Cup — shot ${shotName}`;
} else if (autopilot && fastForward) {
  // Whole-race playthrough in one go: fixed-step simulation until the
  // player finishes (or a generous cap), then draw the finish frame.
  startCountdown();
  const step = 1 / 60;
  let simulated = 0;
  while (state.phase !== 'finished' && simulated < 420) {
    update(step);
    simulated += step;
  }
  draw(state.raceTime);
  if (state.phase !== 'finished') {
    resultLine.textContent = `AUTOPILOT DID NOT FINISH phase=${state.phase} lap=${state.player.lap} pos=${state.player.position}`;
    resultLine.hidden = false;
    document.title = resultLine.textContent;
  }
} else {
  let lastTimestamp = performance.now();
  const frame = (timestamp) => {
    const dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000);
    lastTimestamp = timestamp;
    update(dt);
    draw(timestamp / 1000);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
