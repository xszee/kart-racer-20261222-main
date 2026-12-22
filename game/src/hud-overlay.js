// HUD overlay: big high-contrast panels that stay readable when a
// screenshot is shrunk — lap counter, live position, race timer and best
// lap, item slot with the item's name, speedometer, harbor minimap with
// every kart as a dot, event banners, countdown, menu, pause and results.

import { TOTAL_LAPS, computePositions, formatTime } from './race-state.js';
import { ITEM_DEFS } from './item-system.js';
import { wrapZ } from './track-layout.js';

function panel(ctx, x, y, w, h, radius = 16, alpha = 0.86) {
  ctx.fillStyle = `rgba(16,7,38,${alpha})`;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,205,130,0.65)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function hudText(ctx, text, x, y, size, color = '#fff3d6', align = 'left', weight = 900) {
  ctx.font = `${weight} ${size}px "Trebuchet MS", "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(10,4,28,0.85)';
  ctx.fillText(text, x + 2, y + 2);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function ordinal(position) {
  return ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'][position - 1] || `${position}th`;
}

function drawLapAndPosition(ctx, state) {
  const player = state.player;
  panel(ctx, 22, 20, 252, 104);
  hudText(ctx, `LAP ${player.lap}/${TOTAL_LAPS}`, 42, 52, 44, '#ffd873');
  hudText(ctx, player.lap === TOTAL_LAPS ? 'FINAL LAP' : 'LANTERN HARBOR', 42, 96, 19, '#ffc4a3', 'left', 800);

  panel(ctx, 1006, 20, 252, 104);
  hudText(ctx, `POS ${player.position}/8`, 1238, 52, 44, '#7ee0d2', 'right');
  const leader = computePositions(state)[0];
  hudText(
    ctx,
    player.position === 1 ? 'YOU LEAD THE CUP' : `LEADER: ${leader.name.toUpperCase()}`,
    1238, 96, 19, '#ffc4a3', 'right', 800,
  );
}

function drawTimer(ctx, state) {
  panel(ctx, 490, 20, 300, 76);
  hudText(ctx, formatTime(state.raceTime), 640, 48, 38, '#ffffff', 'center');
  hudText(
    ctx,
    `BEST LAP ${formatTime(state.bestLapTime)}`,
    640, 80, 17, '#ffd873', 'center', 800,
  );
}

function drawItemIcon(ctx, item, cx, cy, size) {
  if (item === 'chili') {
    ctx.fillStyle = '#e63b4e';
    ctx.beginPath();
    ctx.moveTo(cx - size * 0.42, cy - size * 0.3);
    ctx.quadraticCurveTo(cx + size * 0.5, cy - size * 0.55, cx + size * 0.44, cy + size * 0.1);
    ctx.quadraticCurveTo(cx + size * 0.2, cy + size * 0.55, cx - size * 0.4, cy + size * 0.42);
    ctx.quadraticCurveTo(cx - size * 0.1, cy, cx - size * 0.42, cy - size * 0.3);
    ctx.fill();
    ctx.strokeStyle = '#35c759';
    ctx.lineWidth = size * 0.14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - size * 0.4, cy - size * 0.32);
    ctx.quadraticCurveTo(cx - size * 0.55, cy - size * 0.6, cx - size * 0.3, cy - size * 0.62);
    ctx.stroke();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.moveTo(cx + size * 0.44, cy + size * 0.08);
    ctx.lineTo(cx + size * 0.72, cy + size * 0.34);
    ctx.lineTo(cx + size * 0.3, cy + size * 0.42);
    ctx.closePath();
    ctx.fill();
  } else if (item === 'bubble') {
    const bubble = ctx.createRadialGradient(cx - size * 0.2, cy - size * 0.25, size * 0.08, cx, cy, size * 0.55);
    bubble.addColorStop(0, 'rgba(200,245,255,0.95)');
    bubble.addColorStop(0.7, 'rgba(90,200,255,0.45)');
    bubble.addColorStop(1, 'rgba(60,160,255,0.75)');
    ctx.fillStyle = bubble;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.52, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c8f5ff';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.ellipse(cx - size * 0.2, cy - size * 0.26, size * 0.15, size * 0.08, -0.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (item === 'ink') {
    ctx.fillStyle = '#2a1a52';
    ctx.beginPath();
    ctx.ellipse(cx, cy + size * 0.18, size * 0.52, size * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4a2b8f';
    ctx.beginPath();
    ctx.ellipse(cx - size * 0.12, cy + size * 0.08, size * 0.3, size * 0.18, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8a6ae0';
    for (const dx of [-0.42, 0.1, 0.44]) {
      ctx.beginPath();
      ctx.arc(cx + dx * size, cy - size * (0.28 + Math.abs(dx) * 0.3), size * 0.09, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (item === 'magnet') {
    ctx.fillStyle = '#ff9a3d';
    ctx.beginPath();
    ctx.ellipse(cx, cy, size * 0.4, size * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe9b0';
    ctx.beginPath();
    ctx.ellipse(cx, cy, size * 0.21, size * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7a2b2b';
    ctx.fillRect(cx - size * 0.24, cy - size * 0.66, size * 0.48, size * 0.14);
    ctx.fillRect(cx - size * 0.24, cy + size * 0.52, size * 0.48, size * 0.14);
    ctx.strokeStyle = '#ffd873';
    ctx.lineWidth = 3;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(cx + side * size * 0.58, cy, size * 0.2, side > 0 ? -1.1 : Math.PI - 1.1, side > 0 ? 1.1 : Math.PI + 1.1);
      ctx.stroke();
    }
  }
}

function drawItemSlot(ctx, state) {
  const player = state.player;
  panel(ctx, 22, 508, 292, 142);
  hudText(ctx, 'ITEM', 42, 534, 18, '#ffc4a3', 'left', 800);
  if (player.item) {
    const def = ITEM_DEFS[player.item];
    ctx.fillStyle = 'rgba(255,214,120,0.16)';
    ctx.beginPath();
    ctx.roundRect(38, 550, 84, 84, 14);
    ctx.fill();
    ctx.strokeStyle = def.color;
    ctx.lineWidth = 3;
    ctx.stroke();
    drawItemIcon(ctx, player.item, 80, 592, 62);
    hudText(ctx, def.name.split(' ')[0], 138, 574, 27, '#ffd873');
    hudText(ctx, def.name.split(' ').slice(1).join(' ') || def.short, 138, 604, 27, '#ffffff');
    hudText(ctx, 'E / ITEM', 138, 632, 15, '#ffc4a3', 'left', 800);
  } else {
    ctx.strokeStyle = 'rgba(255,220,170,0.5)';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 7]);
    ctx.beginPath();
    ctx.roundRect(38, 550, 84, 84, 14);
    ctx.stroke();
    ctx.setLineDash([]);
    hudText(ctx, '?', 80, 594, 52, 'rgba(255,233,196,0.75)', 'center');
    hudText(ctx, 'GRAB A', 138, 574, 24, '#ffe9c4');
    hudText(ctx, '? BOX', 138, 604, 24, '#ffe9c4');
  }
  hudText(ctx, `LANTERNS ${player.tokens}`, 292, 534, 18, '#ffd873', 'right', 800);
}

function drawSpeedometer(ctx, state) {
  const player = state.player;
  const kmh = Math.round(Math.abs(player.speed) / 4600 * 148);
  panel(ctx, 1010, 518, 248, 132);
  const cx = 1092;
  const cy = 598;
  const radius = 52;
  ctx.strokeStyle = 'rgba(255,233,196,0.3)';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, radius, Math.PI * 0.85, Math.PI * 2.15);
  ctx.stroke();
  const ratio = Math.min(1.25, Math.abs(player.speed) / 4600);
  ctx.strokeStyle = player.boostTimer > 0 ? '#57c8ff' : '#ff8a3d';
  ctx.beginPath();
  ctx.arc(cx, cy, radius, Math.PI * 0.85, Math.PI * (0.85 + 1.3 * Math.min(1, ratio)));
  ctx.stroke();
  hudText(ctx, String(kmh), 1196, 578, 46, '#ffffff', 'right');
  hudText(ctx, 'km/h', 1196, 616, 18, '#ffc4a3', 'right', 800);
  if (player.boostTimer > 0) hudText(ctx, 'BOOST!', 1092, 538, 20, '#57c8ff', 'center');
  else if (player.driftDirection !== 0) {
    const charge = Math.min(1, player.driftCharge / 0.85);
    hudText(ctx, charge >= 1 ? 'RELEASE!' : 'DRIFTING', 1092, 538, 19, charge >= 1 ? '#ff9a2e' : '#57c8ff', 'center');
  }
}

function drawMinimap(ctx, state) {
  const x = 1072;
  const y = 140;
  const w = 186;
  const h = 168;
  panel(ctx, x, y, w, h);
  hudText(ctx, 'HARBOR', x + w / 2, y + 18, 15, '#ffc4a3', 'center', 800);
  const points = state.track.minimap;
  const px = (p) => x + 16 + p.x * (w - 32);
  const py = (p) => y + 34 + p.y * (h - 48);
  ctx.strokeStyle = 'rgba(255,214,150,0.9)';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  points.forEach((point, i) => {
    if (i === 0) ctx.moveTo(px(point), py(point));
    else ctx.lineTo(px(point), py(point));
  });
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = '#4a4460';
  ctx.lineWidth = 3.5;
  ctx.stroke();
  // Start line tick.
  const start = points[0];
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(px(start) - 5, py(start) - 2, 10, 4);
  for (const racer of state.racers) {
    const index = Math.floor(wrapZ(state.track, racer.z) / 200) % points.length;
    const point = points[index];
    ctx.fillStyle = racer.kartColor;
    ctx.beginPath();
    ctx.arc(px(point), py(point), racer.isPlayer ? 7 : 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = racer.isPlayer ? '#ffffff' : 'rgba(10,4,28,0.8)';
    ctx.lineWidth = racer.isPlayer ? 2.5 : 1.5;
    ctx.stroke();
  }
}

function drawBanner(ctx, state) {
  if (!state.banner || state.raceTime > state.banner.until) return;
  const remaining = state.banner.until - state.raceTime;
  const alpha = Math.min(1, remaining / 0.35);
  ctx.save();
  ctx.globalAlpha = alpha;
  const { text, subtext } = state.banner;
  ctx.font = '900 64px "Trebuchet MS", sans-serif';
  const textWidth = Math.max(ctx.measureText(text).width, 340);
  panel(ctx, 640 - textWidth / 2 - 34, 196, textWidth + 68, subtext ? 112 : 88, 20);
  hudText(ctx, text, 640, subtext ? 240 : 240, 58, '#ffd873', 'center');
  if (subtext) hudText(ctx, subtext, 640, 282, 21, '#ffe9c4', 'center', 800);
  ctx.restore();
}

function drawStandingsStrip(ctx, state) {
  const ordered = computePositions(state);
  panel(ctx, 22, 140, 196, 252);
  hudText(ctx, 'STANDINGS', 120, 162, 16, '#ffc4a3', 'center', 800);
  ordered.forEach((racer, i) => {
    const y = 192 + i * 25;
    ctx.fillStyle = racer.kartColor;
    ctx.beginPath();
    ctx.roundRect(38, y - 9, 18, 18, 5);
    ctx.fill();
    hudText(
      ctx,
      `${i + 1} ${racer.name}`,
      66, y, 19,
      racer.isPlayer ? '#ffd873' : '#f4ead8',
      'left',
      racer.isPlayer ? 900 : 700,
    );
    if (racer.finished) hudText(ctx, 'FIN', 202, y, 14, '#7ee0d2', 'right', 800);
  });
}

export function drawHud(ctx, state) {
  drawLapAndPosition(ctx, state);
  drawTimer(ctx, state);
  drawStandingsStrip(ctx, state);
  drawMinimap(ctx, state);
  drawItemSlot(ctx, state);
  drawSpeedometer(ctx, state);
  drawBanner(ctx, state);
}

export function drawCountdown(ctx, state) {
  const count = Math.ceil(state.countdown);
  const label = state.countdown > 0.55 ? String(Math.min(3, count)) : 'GO!';
  ctx.save();
  ctx.fillStyle = 'rgba(16,7,38,0.16)';
  ctx.fillRect(0, 0, 1280, 720);
  const pulse = 1 + (state.countdown % 1) * 0.1;
  ctx.translate(640, 252);
  ctx.scale(pulse, pulse);
  hudText(ctx, label, 0, 0, label === 'GO!' ? 118 : 150, label === 'GO!' ? '#7ee08a' : '#ffd873', 'center');
  ctx.restore();
  panel(ctx, 330, 452, 620, 44, 22);
  hudText(ctx, '3 LAPS · 8 RACERS · YOU START 8TH — DRIFT, ITEMS, SHORTCUT', 640, 475, 19, '#ffe9c4', 'center', 800);
}

export function drawMenu(ctx, state, time) {
  ctx.fillStyle = 'rgba(14,5,34,0.55)';
  ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, 290, 84, 700, 520, 26);
  hudText(ctx, 'LANTERN HARBOR', 640, 152, 66, '#ffd873', 'center');
  hudText(ctx, 'KART CUP', 640, 218, 66, '#ff8a6a', 'center');
  hudText(ctx, 'Sunset harbor racing · 3 laps · 8 racers · you start 8th', 640, 268, 21, '#ffe9c4', 'center', 700);

  const lines = [
    ['W / ↑  or GAS button', 'accelerate'],
    ['A D / ← →  or pads', 'steer'],
    ['SHIFT / SPACE + steer', 'drift, release for mini-turbo'],
    ['E  or ITEM button', 'use Chili Rocket, Bubble, Ink, Magnet'],
    ['S / ↓', 'brake and reverse'],
    ['P pause · R restart · M mute', ''],
  ];
  lines.forEach(([keys, what], i) => {
    const y = 318 + i * 34;
    hudText(ctx, keys, 620, y, 20, '#7ee0d2', 'right', 800);
    hudText(ctx, what, 642, y, 20, '#f4ead8', 'left', 600);
  });

  const glow = 0.75 + Math.sin(time * 4) * 0.25;
  ctx.fillStyle = `rgba(255,122,61,${glow})`;
  ctx.beginPath();
  ctx.roundRect(470, 522, 340, 58, 29);
  ctx.fill();
  hudText(ctx, 'CLICK OR PRESS E TO RACE', 640, 552, 23, '#ffffff', 'center');
}

export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(14,5,34,0.6)';
  ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, 440, 250, 400, 200, 22);
  hudText(ctx, 'PAUSED', 640, 312, 54, '#ffd873', 'center');
  hudText(ctx, 'P or Esc to resume · R to restart', 640, 372, 20, '#ffe9c4', 'center', 700);
}

export function drawFinishResults(ctx, state) {
  const ordered = computePositions(state);
  const player = state.player;
  ctx.fillStyle = 'rgba(14,5,34,0.42)';
  ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, 340, 104, 600, 492, 24, 0.94);
  hudText(
    ctx,
    player.position === 1 ? 'YOU WIN THE CUP!' : `FINISHED ${ordinal(player.position).toUpperCase()}`,
    640, 152, 46, player.position === 1 ? '#ffd873' : '#ffffff', 'center',
  );
  hudText(
    ctx,
    `Your time ${formatTime(player.finishTime)} · best lap ${formatTime(state.bestLapTime)} · lanterns ${player.tokens}`,
    640, 194, 20, '#ffe9c4', 'center', 700,
  );
  ordered.forEach((racer, i) => {
    const y = 238 + i * 38;
    if (racer.isPlayer) {
      ctx.fillStyle = 'rgba(255,180,80,0.22)';
      ctx.beginPath();
      ctx.roundRect(372, y - 17, 536, 34, 10);
      ctx.fill();
    }
    ctx.fillStyle = racer.kartColor;
    ctx.beginPath();
    ctx.roundRect(388, y - 11, 24, 22, 6);
    ctx.fill();
    hudText(ctx, `${i + 1}`, 448, y, 24, '#ffd873', 'right');
    hudText(ctx, racer.name, 468, y, 24, racer.isPlayer ? '#ffd873' : '#f4ead8', 'left', racer.isPlayer ? 900 : 700);
    hudText(
      ctx,
      racer.finishTime !== null ? formatTime(racer.finishTime) : 'racing…',
      892, y, 22, '#ffc4a3', 'right', 700,
    );
  });
  ctx.fillStyle = '#ff7a3d';
  ctx.beginPath();
  ctx.roundRect(480, 540, 320, 44, 22);
  ctx.fill();
  hudText(ctx, 'RACE AGAIN (R / CLICK)', 640, 563, 20, '#ffffff', 'center');
}
