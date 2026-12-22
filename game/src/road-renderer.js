// Road renderer: projects the segmented harbor course into pseudo-3D,
// paints rumble strips, lane dashes, boost pads, the checkered start line
// and boardwalk shortcut, then draws roadside lanterns, item boxes, tokens,
// ink slicks, rival karts and the finish gantry far-to-near. The player
// kart is drawn last, big at the bottom of the screen.

import {
  CAMERA_DEPTH,
  CAMERA_HEIGHT,
  DRAW_DISTANCE,
  PLAYER_Z_OFFSET,
  SEGMENT_LENGTH,
  SHORTCUT,
  segmentAt,
  wrapZ,
} from './track-layout.js';
import { drawHarborBackdrop } from './scenery-painter.js';

const ROAD_WIDTH = 2000;
const FOG_COLOR = '255,150,110';

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

function projectPoint(point, cameraX, cameraY, cameraZ, width, height) {
  const dz = Math.max(1, point.z - cameraZ);
  const scale = CAMERA_DEPTH / dz;
  return {
    scale,
    x: width / 2 + scale * (point.x - cameraX) * (width / 2),
    y: height / 2 - scale * (point.y - cameraY) * (height / 2),
    w: scale * ROAD_WIDTH * (width / 2),
    cameraZ: dz,
  };
}

function interpolate(a, b, t) {
  return a + (b - a) * t;
}

const SIDE_COLORS = ['#2f7f6e', '#2b7666']; // dockside grass-teal bands
const SAND_COLORS = ['#c98f4e', '#c28847'];
const ROAD_COLORS = ['#4a4460', '#514a68'];
const RUMBLE_COLORS = ['#e63b4e', '#f6f0e2'];

function renderRoadSegment(ctx, segment, p1, p2, width) {
  const band = segment.colorBand;
  const side = segment.isShortcut ? '#1f6f8b' : (segment.index % 48 < 24 ? SIDE_COLORS[band] : SAND_COLORS[band]);
  ctx.fillStyle = side;
  ctx.fillRect(0, p2.y, width, p1.y - p2.y);

  const rumble1 = p1.w * 0.14;
  const rumble2 = p2.w * 0.14;
  polygon(ctx, p1.x - p1.w - rumble1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - rumble2, p2.y, RUMBLE_COLORS[band]);
  polygon(ctx, p1.x + p1.w + rumble1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w + rumble2, p2.y, RUMBLE_COLORS[band]);
  polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, ROAD_COLORS[band]);

  // Boardwalk shortcut planks on the right shoulder, over the water.
  if (segment.isShortcut) {
    const plank = band === 0 ? '#9a6a38' : '#a97a42';
    polygon(
      ctx,
      p1.x + p1.w * SHORTCUT.innerX, p1.y,
      p1.x + p1.w * SHORTCUT.outerX, p1.y,
      p2.x + p2.w * SHORTCUT.outerX, p2.y,
      p2.x + p2.w * SHORTCUT.innerX, p2.y,
      plank,
    );
    ctx.strokeStyle = 'rgba(70,42,16,0.65)';
    ctx.lineWidth = Math.max(1, p1.w * 0.012);
    ctx.beginPath();
    ctx.moveTo(p1.x + p1.w * 1.45, p1.y);
    ctx.lineTo(p2.x + p2.w * 1.45, p2.y);
    ctx.stroke();
  }

  // Lane dashes, two of them, only on alternate bands so they read as dashes.
  if (band === 0 && !segment.isStartLine) {
    for (const laneX of [-0.34, 0.34]) {
      const dash1 = p1.w * 0.022;
      const dash2 = p2.w * 0.022;
      polygon(
        ctx,
        p1.x + p1.w * laneX - dash1, p1.y,
        p1.x + p1.w * laneX + dash1, p1.y,
        p2.x + p2.w * laneX + dash2, p2.y,
        p2.x + p2.w * laneX - dash2, p2.y,
        'rgba(255,236,190,0.85)',
      );
    }
  }

  if (segment.isBoostPad) {
    // Glowing chevrons pointing up the road.
    ctx.fillStyle = 'rgba(64,224,255,0.88)';
    const midY = (p1.y + p2.y) / 2;
    const midX = (p1.x + p2.x) / 2;
    const midW = (p1.w + p2.w) / 2;
    ctx.beginPath();
    ctx.moveTo(midX - midW * 0.62, p1.y);
    ctx.lineTo(midX, midY - (p1.y - p2.y) * 0.4);
    ctx.lineTo(midX + midW * 0.62, p1.y);
    ctx.lineTo(midX + midW * 0.62, midY);
    ctx.lineTo(midX, p2.y);
    ctx.lineTo(midX - midW * 0.62, midY);
    ctx.closePath();
    ctx.fill();
  }

  if (segment.isStartLine) {
    // Checkered start/finish line across the full road width.
    const cols = 10;
    const rows = 2;
    for (let row = 0; row < rows; row += 1) {
      const t1 = row / rows;
      const t2 = (row + 1) / rows;
      const yA = interpolate(p1.y, p2.y, t1);
      const yB = interpolate(p1.y, p2.y, t2);
      const xA = interpolate(p1.x, p2.x, t1);
      const xB = interpolate(p1.x, p2.x, t2);
      const wA = interpolate(p1.w, p2.w, t1);
      const wB = interpolate(p1.w, p2.w, t2);
      for (let col = 0; col < cols; col += 1) {
        const f1 = -1 + (col / cols) * 2;
        const f2 = -1 + ((col + 1) / cols) * 2;
        polygon(
          ctx,
          xA + wA * f1, yA, xA + wA * f2, yA,
          xB + wB * f2, yB, xB + wB * f1, yB,
          (row + col) % 2 === 0 ? '#14101f' : '#f8f4e8',
        );
      }
    }
  }
}

// One kart, rear three-quarter view: fat rear wheels, body shell in the
// racer's colour, seat, driver torso and helmet, exhausts that flame on
// boost, and a translucent bubble when the shield is up.
export function drawKart(ctx, x, yBottom, width, racer, time, options = {}) {
  const w = width;
  const h = width * 0.82;
  const lean = (racer.steerVisual || 0) * 0.16;
  ctx.save();
  ctx.translate(x, yBottom);
  if (racer.spinTimer > 0) ctx.rotate(Math.sin(time * 20) * 0.55);
  else ctx.rotate(lean);

  // Shadow.
  ctx.fillStyle = 'rgba(16,6,34,0.4)';
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.02, w * 0.52, h * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();

  // Boost flames.
  if (racer.boostTimer > 0) {
    for (const side of [-1, 1]) {
      const flicker = 0.75 + Math.random() * 0.55;
      const flame = ctx.createLinearGradient(0, -h * 0.16, 0, h * 0.34 * flicker);
      flame.addColorStop(0, 'rgba(120,220,255,0.95)');
      flame.addColorStop(0.45, 'rgba(255,170,60,0.95)');
      flame.addColorStop(1, 'rgba(255,80,40,0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(side * w * 0.2 - w * 0.07, -h * 0.16);
      ctx.lineTo(side * w * 0.2 + w * 0.07, -h * 0.16);
      ctx.lineTo(side * w * 0.2, h * 0.36 * flicker);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Rear wheels with hubcaps.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#191423';
    ctx.beginPath();
    ctx.roundRect(side * w * 0.5 - w * 0.13, -h * 0.34, w * 0.26, h * 0.34, w * 0.07);
    ctx.fill();
    ctx.fillStyle = '#cfd6e4';
    ctx.beginPath();
    ctx.arc(side * w * 0.5, -h * 0.17, w * 0.075, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = racer.kartColor;
    ctx.beginPath();
    ctx.arc(side * w * 0.5, -h * 0.17, w * 0.04, 0, Math.PI * 2);
    ctx.fill();
  }
  // Front wheels peeking out.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#211a30';
    ctx.beginPath();
    ctx.roundRect(side * w * 0.42 - w * 0.09, -h * 0.52, w * 0.18, h * 0.24, w * 0.05);
    ctx.fill();
  }

  // Body shell and rear wing.
  ctx.fillStyle = racer.kartColor;
  ctx.beginPath();
  ctx.roundRect(-w * 0.44, -h * 0.58, w * 0.88, h * 0.42, w * 0.13);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  ctx.roundRect(-w * 0.44, -h * 0.58, w * 0.88, h * 0.13, w * 0.06);
  ctx.fill();
  ctx.fillStyle = '#241b38';
  ctx.fillRect(-w * 0.3, -h * 0.68, w * 0.06, h * 0.16);
  ctx.fillRect(w * 0.24, -h * 0.68, w * 0.06, h * 0.16);
  ctx.fillStyle = '#241b38';
  ctx.beginPath();
  ctx.roundRect(-w * 0.42, -h * 0.78, w * 0.84, h * 0.11, w * 0.04);
  ctx.fill();
  ctx.fillStyle = racer.kartColor;
  ctx.beginPath();
  ctx.roundRect(-w * 0.42, -h * 0.78, w * 0.84, h * 0.045, w * 0.02);
  ctx.fill();
  // Number roundel on the back.
  ctx.fillStyle = '#fff7e8';
  ctx.beginPath();
  ctx.arc(0, -h * 0.37, w * 0.13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#241b38';
  ctx.font = `900 ${Math.max(9, w * 0.17)}px "Trebuchet MS", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(racer.gridIndex + 1), 0, -h * 0.36);

  // Exhaust pipes.
  ctx.fillStyle = '#8b93a7';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.roundRect(side * w * 0.2 - w * 0.055, -h * 0.22, w * 0.11, h * 0.1, w * 0.03);
    ctx.fill();
  }

  // Seat back, then the driver: compact torso in racing overalls, slim
  // arms reaching forward to the wheel, helmet with a centre stripe.
  ctx.fillStyle = '#2c2145';
  ctx.beginPath();
  ctx.roundRect(-w * 0.2, -h * 0.82, w * 0.4, h * 0.34, w * 0.09);
  ctx.fill();
  ctx.fillStyle = racer.helmetColor;
  ctx.beginPath();
  ctx.roundRect(-w * 0.145, -h * 0.76, w * 0.29, h * 0.26, w * 0.09);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(-w * 0.035, -h * 0.76, w * 0.07, h * 0.26);
  ctx.strokeStyle = racer.helmetColor;
  ctx.lineWidth = w * 0.055;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * w * 0.13, -h * 0.68);
    ctx.quadraticCurveTo(side * w * 0.24, -h * 0.62, side * w * 0.2, -h * 0.52);
    ctx.stroke();
  }
  // Steering wheel rim between the hands.
  ctx.strokeStyle = '#191423';
  ctx.lineWidth = w * 0.028;
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.52, w * 0.115, h * 0.045, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = racer.helmetColor;
  ctx.beginPath();
  ctx.arc(0, -h * 0.9, w * 0.165, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = racer.kartColor;
  ctx.beginPath();
  ctx.moveTo(-w * 0.055, -h * 1.055);
  ctx.quadraticCurveTo(0, -h * 1.09, w * 0.055, -h * 1.055);
  ctx.lineTo(w * 0.055, -h * 0.78);
  ctx.lineTo(-w * 0.055, -h * 0.78);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.beginPath();
  ctx.ellipse(-w * 0.07, -h * 0.98, w * 0.045, w * 0.026, -0.5, 0, Math.PI * 2);
  ctx.fill();

  // Drift smoke at the rear tyres.
  if (racer.driftDirection !== 0 && racer.speed > 1200) {
    ctx.fillStyle = 'rgba(240,238,248,0.38)';
    for (let i = 0; i < 4; i += 1) {
      const puffX = -racer.driftDirection * w * (0.46 + i * 0.09) + Math.sin(time * 18 + i * 2) * w * 0.03;
      ctx.beginPath();
      ctx.arc(puffX, -h * 0.04 - i * h * 0.025, w * (0.055 + i * 0.022), 0, Math.PI * 2);
      ctx.fill();
    }
    // Drift sparks turn from blue to orange as the turbo charges.
    const charged = racer.isPlayer && racer.driftCharge > 0.4;
    ctx.fillStyle = charged ? '#ff9a2e' : '#57c8ff';
    for (let i = 0; i < 5; i += 1) {
      ctx.beginPath();
      ctx.arc(-racer.driftDirection * w * (0.4 + Math.random() * 0.22), -h * Math.random() * 0.12, w * 0.022, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();

  // Bubble shield wraps the whole kart.
  if (racer.shieldTimer > 0) {
    const bubble = ctx.createRadialGradient(x - w * 0.2, yBottom - h * 0.75, w * 0.1, x, yBottom - h * 0.5, w * 0.78);
    bubble.addColorStop(0, 'rgba(160,235,255,0.12)');
    bubble.addColorStop(0.8, 'rgba(90,200,255,0.2)');
    bubble.addColorStop(1, 'rgba(160,235,255,0.55)');
    ctx.fillStyle = bubble;
    ctx.beginPath();
    ctx.arc(x, yBottom - h * 0.5, w * 0.74, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(190,245,255,0.9)';
    ctx.lineWidth = Math.max(2, w * 0.018);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath();
    ctx.ellipse(x - w * 0.34, yBottom - h * 0.92, w * 0.13, w * 0.06, -0.6, 0, Math.PI * 2);
    ctx.fill();
  }

  if (options.nameTag && w > 46) {
    const label = `${racer.position} ${racer.name}`;
    ctx.font = `800 ${Math.max(13, Math.min(21, w * 0.16))}px "Trebuchet MS", sans-serif`;
    const textWidth = ctx.measureText(label).width;
    const tagY = yBottom - h * 1.32;
    ctx.fillStyle = 'rgba(18,8,40,0.72)';
    ctx.beginPath();
    ctx.roundRect(x - textWidth / 2 - 9, tagY - 14, textWidth + 18, 26, 13);
    ctx.fill();
    ctx.fillStyle = '#ffe9c4';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x, tagY);
  }
}

function drawLanternPost(ctx, x, yBottom, height, time, phase) {
  const glow = 0.75 + Math.sin(time * 3 + phase) * 0.2;
  ctx.strokeStyle = '#2a1a44';
  ctx.lineWidth = Math.max(2, height * 0.045);
  ctx.beginPath();
  ctx.moveTo(x, yBottom);
  ctx.lineTo(x, yBottom - height);
  ctx.stroke();
  const lampY = yBottom - height;
  const halo = ctx.createRadialGradient(x, lampY, 2, x, lampY, height * 0.42);
  halo.addColorStop(0, `rgba(255,196,96,${0.75 * glow})`);
  halo.addColorStop(1, 'rgba(255,150,70,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, lampY, height * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff9a3d';
  ctx.beginPath();
  ctx.ellipse(x, lampY, height * 0.11, height * 0.15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe1a0';
  ctx.beginPath();
  ctx.ellipse(x, lampY, height * 0.06, height * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7a2b2b';
  ctx.fillRect(x - height * 0.07, lampY - height * 0.19, height * 0.14, height * 0.05);
  ctx.fillRect(x - height * 0.07, lampY + height * 0.14, height * 0.14, height * 0.05);
}

function drawRoadside(ctx, kind, x, yBottom, scale, time, segmentIndex) {
  if (kind === 'lantern') {
    drawLanternPost(ctx, x, yBottom, 980 * scale, time, segmentIndex * 0.7);
  } else if (kind === 'crates') {
    const s = 620 * scale;
    ctx.fillStyle = '#8a5a2b';
    ctx.fillRect(x - s / 2, yBottom - s * 0.62, s, s * 0.62);
    ctx.fillStyle = '#a97a42';
    ctx.fillRect(x - s * 0.34, yBottom - s * 1.12, s * 0.68, s * 0.52);
    ctx.strokeStyle = 'rgba(60,36,12,0.8)';
    ctx.lineWidth = Math.max(1.5, s * 0.03);
    ctx.strokeRect(x - s / 2, yBottom - s * 0.62, s, s * 0.62);
    ctx.beginPath();
    ctx.moveTo(x - s / 2, yBottom - s * 0.62);
    ctx.lineTo(x + s / 2, yBottom);
    ctx.moveTo(x + s / 2, yBottom - s * 0.62);
    ctx.lineTo(x - s / 2, yBottom);
    ctx.stroke();
  } else if (kind === 'barrels') {
    const s = 520 * scale;
    for (const dx of [-0.3, 0.28]) {
      ctx.fillStyle = '#6e4a8f';
      ctx.beginPath();
      ctx.roundRect(x + dx * s - s * 0.26, yBottom - s * 0.78, s * 0.52, s * 0.78, s * 0.12);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(x + dx * s - s * 0.26, yBottom - s * 0.58, s * 0.52, s * 0.07);
      ctx.fillRect(x + dx * s - s * 0.26, yBottom - s * 0.24, s * 0.52, s * 0.07);
    }
  } else if (kind === 'mast') {
    const h = 2100 * scale;
    ctx.strokeStyle = '#24143e';
    ctx.lineWidth = Math.max(2, h * 0.02);
    ctx.beginPath();
    ctx.moveTo(x, yBottom);
    ctx.lineTo(x, yBottom - h);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,240,220,0.92)';
    ctx.beginPath();
    ctx.moveTo(x + h * 0.03, yBottom - h * 0.94);
    ctx.lineTo(x + h * 0.03, yBottom - h * 0.18);
    ctx.lineTo(x + h * 0.34, yBottom - h * 0.18);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ff8a6a';
    ctx.beginPath();
    ctx.moveTo(x - h * 0.03, yBottom - h * 0.82);
    ctx.lineTo(x - h * 0.03, yBottom - h * 0.18);
    ctx.lineTo(x - h * 0.26, yBottom - h * 0.18);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'palm') {
    const h = 1500 * scale;
    ctx.strokeStyle = '#5a3a22';
    ctx.lineWidth = Math.max(2.5, h * 0.035);
    ctx.beginPath();
    ctx.moveTo(x, yBottom);
    ctx.quadraticCurveTo(x + h * 0.1, yBottom - h * 0.6, x + h * 0.22, yBottom - h);
    ctx.stroke();
    ctx.strokeStyle = '#2e8b6e';
    ctx.lineWidth = Math.max(2, h * 0.028);
    for (let i = 0; i < 6; i += 1) {
      const angle = Math.PI * (0.08 + i * 0.17);
      ctx.beginPath();
      ctx.moveTo(x + h * 0.22, yBottom - h);
      ctx.quadraticCurveTo(
        x + h * 0.22 + Math.cos(angle) * h * 0.34,
        yBottom - h - Math.sin(angle) * h * 0.3,
        x + h * 0.22 + Math.cos(angle) * h * 0.52,
        yBottom - h - Math.sin(angle) * h * 0.3 + h * 0.22,
      );
      ctx.stroke();
    }
  } else if (kind === 'lighthouse') {
    const h = 3400 * scale;
    const w = h * 0.2;
    for (let i = 0; i < 4; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? '#f4ead8' : '#d94f5c';
      ctx.fillRect(x - w / 2, yBottom - (h / 4) * (i + 1), w, h / 4 + 1);
    }
    ctx.fillStyle = '#ffe98a';
    ctx.beginPath();
    ctx.arc(x, yBottom - h - h * 0.04, h * 0.055, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#241047';
    ctx.beginPath();
    ctx.moveTo(x - w * 0.62, yBottom - h - h * 0.07);
    ctx.lineTo(x, yBottom - h - h * 0.2);
    ctx.lineTo(x + w * 0.62, yBottom - h - h * 0.07);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'sign-shortcut') {
    const s = 900 * scale;
    ctx.fillStyle = '#5a3a22';
    ctx.fillRect(x - s * 0.04, yBottom - s * 0.72, s * 0.08, s * 0.72);
    ctx.fillStyle = '#ffb02e';
    ctx.beginPath();
    ctx.roundRect(x - s * 0.52, yBottom - s * 1.18, s * 1.04, s * 0.5, s * 0.08);
    ctx.fill();
    ctx.strokeStyle = '#7a4a12';
    ctx.lineWidth = Math.max(2, s * 0.035);
    ctx.stroke();
    ctx.fillStyle = '#4a2a08';
    ctx.font = `900 ${Math.max(10, s * 0.24)}px "Trebuchet MS", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SHORTCUT →', x, yBottom - s * 0.93);
  }
}

function drawItemBox(ctx, x, yCenter, size, time, phase) {
  const bob = Math.sin(time * 3.2 + phase) * size * 0.08;
  const squash = 0.72 + Math.abs(Math.cos(time * 2.4 + phase)) * 0.28;
  ctx.save();
  ctx.translate(x, yCenter + bob);
  ctx.scale(squash, 1);
  const glow = ctx.createRadialGradient(0, 0, size * 0.1, 0, 0, size * 0.95);
  glow.addColorStop(0, 'rgba(255,220,130,0.55)');
  glow.addColorStop(1, 'rgba(255,180,80,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.95, 0, Math.PI * 2);
  ctx.fill();
  const body = ctx.createLinearGradient(-size / 2, -size / 2, size / 2, size / 2);
  body.addColorStop(0, '#ffe98a');
  body.addColorStop(0.55, '#ffb02e');
  body.addColorStop(1, '#ff7a3d');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.roundRect(-size / 2, -size / 2, size, size, size * 0.18);
  ctx.fill();
  ctx.strokeStyle = '#fff3cf';
  ctx.lineWidth = Math.max(2, size * 0.055);
  ctx.stroke();
  ctx.fillStyle = '#7a2b12';
  ctx.font = `900 ${size * 0.72}px "Trebuchet MS", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, size * 0.04);
  ctx.restore();
}

function drawLanternToken(ctx, x, yCenter, size, time, phase) {
  const bob = Math.sin(time * 4 + phase) * size * 0.1;
  const halo = ctx.createRadialGradient(x, yCenter + bob, 2, x, yCenter + bob, size * 1.5);
  halo.addColorStop(0, 'rgba(255,205,110,0.8)');
  halo.addColorStop(1, 'rgba(255,160,70,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, yCenter + bob, size * 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff9a3d';
  ctx.beginPath();
  ctx.ellipse(x, yCenter + bob, size * 0.52, size * 0.68, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe9b0';
  ctx.beginPath();
  ctx.ellipse(x, yCenter + bob, size * 0.28, size * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7a2b2b';
  ctx.fillRect(x - size * 0.3, yCenter + bob - size * 0.82, size * 0.6, size * 0.16);
  ctx.fillRect(x - size * 0.3, yCenter + bob + size * 0.66, size * 0.6, size * 0.16);
}

function drawInkSlick(ctx, x, y, width) {
  ctx.fillStyle = 'rgba(24,14,52,0.92)';
  ctx.beginPath();
  ctx.ellipse(x, y, width * 0.5, width * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(120,90,220,0.55)';
  ctx.beginPath();
  ctx.ellipse(x - width * 0.14, y - width * 0.04, width * 0.2, width * 0.06, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(24,14,52,0.85)';
  for (const dx of [-0.62, 0.58, 0.3]) {
    ctx.beginPath();
    ctx.arc(x + dx * width, y + width * 0.05, width * 0.09, 0, Math.PI * 2);
    ctx.fill();
  }
}

// The finish gantry straddles the start line: striped posts, a checkered
// banner naming the cup, and a string of lit lanterns underneath.
function drawFinishGantry(ctx, centerX, baseY, roadHalfWidthPx, heightPx, time) {
  const postX = roadHalfWidthPx * 1.28;
  const topY = baseY - heightPx;
  for (const side of [-1, 1]) {
    const x = centerX + side * postX;
    const postW = Math.max(6, roadHalfWidthPx * 0.09);
    for (let i = 0; i < 6; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? '#e63b4e' : '#f6f0e2';
      ctx.fillRect(x - postW / 2, baseY - (heightPx / 6) * (i + 1), postW, heightPx / 6 + 1);
    }
    drawLanternPost(ctx, x, topY - heightPx * 0.02, heightPx * 0.16, time, side * 2);
  }
  const bannerH = heightPx * 0.3;
  ctx.fillStyle = '#241047';
  ctx.beginPath();
  ctx.roundRect(centerX - postX, topY, postX * 2, bannerH, 10);
  ctx.fill();
  // Checkered trim along the banner edges.
  const trim = bannerH * 0.2;
  const cols = 18;
  for (let i = 0; i < cols; i += 1) {
    const x = centerX - postX + (i / cols) * postX * 2;
    const w = (postX * 2) / cols;
    ctx.fillStyle = i % 2 === 0 ? '#f8f4e8' : '#14101f';
    ctx.fillRect(x, topY, w, trim);
    ctx.fillStyle = i % 2 === 0 ? '#14101f' : '#f8f4e8';
    ctx.fillRect(x, topY + bannerH - trim, w, trim);
  }
  ctx.fillStyle = '#ffd873';
  ctx.font = `900 ${Math.max(14, bannerH * 0.42)}px "Trebuchet MS", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('LANTERN HARBOR · FINISH', centerX, topY + bannerH * 0.52);
  // Hanging lantern string.
  for (let i = 0; i < 9; i += 1) {
    const t = i / 8;
    const x = centerX - postX + t * postX * 2;
    const sag = Math.sin(t * Math.PI) * heightPx * 0.07;
    drawLanternPost(ctx, x, topY + bannerH + sag + heightPx * 0.12, heightPx * 0.11, time, i * 0.9);
  }
}

export function drawParticles(ctx, state) {
  for (const particle of state.particles) {
    const alpha = Math.max(0, 1 - particle.age / particle.life);
    ctx.save();
    ctx.globalAlpha = alpha;
    if (particle.kind === 'confetti') {
      ctx.translate(particle.x, particle.y);
      ctx.rotate(particle.age * particle.spin);
      ctx.fillStyle = `hsl(${particle.hue} 90% 62%)`;
      ctx.fillRect(-particle.size / 2, -particle.size / 4, particle.size, particle.size / 2);
    } else if (particle.kind === 'smoke') {
      ctx.fillStyle = 'rgba(238,236,248,0.6)';
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size * (1 + particle.age * 2), 0, Math.PI * 2);
      ctx.fill();
    } else if (particle.kind === 'splash') {
      ctx.fillStyle = 'rgba(140,220,255,0.85)';
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size * 0.55, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = `hsl(${particle.hue} 95% 68%)`;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawSpeedLines(ctx, width, height, strength, time) {
  ctx.strokeStyle = 'rgba(255,240,210,0.32)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 10; i += 1) {
    const angle = (i / 10) * Math.PI * 2 + Math.sin(time * 9 + i) * 0.05;
    const inner = 360 + ((i * 67 + time * 900) % 120);
    const outer = inner + 38 + strength * 46;
    ctx.beginPath();
    ctx.moveTo(width / 2 + Math.cos(angle) * inner * 1.35, height / 2 + Math.sin(angle) * inner * 0.72);
    ctx.lineTo(width / 2 + Math.cos(angle) * outer * 1.35, height / 2 + Math.sin(angle) * outer * 0.72);
    ctx.stroke();
  }
}

export function drawRaceScene(ctx, state, width, height, time) {
  const track = state.track;
  const player = state.player;
  drawHarborBackdrop(ctx, state, width, height, time);

  const cameraZ = player.z - PLAYER_Z_OFFSET;
  const baseSegment = segmentAt(track, cameraZ);
  const basePercent = (wrapZ(track, cameraZ) % SEGMENT_LENGTH) / SEGMENT_LENGTH;
  const playerSegment = segmentAt(track, player.z);
  const playerPercent = (wrapZ(track, player.z) % SEGMENT_LENGTH) / SEGMENT_LENGTH;
  const playerY = interpolate(playerSegment.y1, playerSegment.y2, playerPercent);
  const lapBaseZ = Math.floor(cameraZ / track.length) * track.length;

  const projected = [];
  let maxY = height;
  let curveX = 0;
  let curveDx = -(baseSegment.curve * basePercent);

  for (let n = 0; n < DRAW_DISTANCE; n += 1) {
    const segment = track.segments[(baseSegment.index + n) % track.segmentCount];
    const looped = segment.index < baseSegment.index;
    const worldZ1 = lapBaseZ + segment.z1 + (looped ? track.length : 0);
    const worldZ2 = lapBaseZ + segment.z2 + (looped ? track.length : 0);
    const cameraX = player.x * ROAD_WIDTH;
    const p1 = projectPoint(
      { x: curveX, y: segment.y1, z: worldZ1 },
      cameraX, playerY + CAMERA_HEIGHT, cameraZ, width, height,
    );
    const p2 = projectPoint(
      { x: curveX + curveDx, y: segment.y2, z: worldZ2 },
      cameraX, playerY + CAMERA_HEIGHT, cameraZ, width, height,
    );
    curveX += curveDx;
    curveDx += segment.curve;
    const fog = Math.pow(n / DRAW_DISTANCE, 2.2) * 0.72;
    const entry = { segment, p1, p2, fog, clip: maxY, visible: true };
    projected.push(entry);
    if (p1.cameraZ <= CAMERA_DEPTH || p2.y >= p1.y || p2.y >= maxY) {
      entry.visible = false;
      continue;
    }
    renderRoadSegment(ctx, segment, p1, p2, width);
    if (fog > 0.02) {
      ctx.fillStyle = `rgba(${FOG_COLOR},${fog})`;
      ctx.fillRect(0, p2.y, width, p1.y - p2.y);
    }
    maxY = p1.y;
  }

  // Sprites, pickups and rival karts, far to near, clipped by nearer road.
  for (let n = projected.length - 1; n >= 0; n -= 1) {
    const { segment, p1, clip } = projected[n];
    if (p1.cameraZ < 240) continue;
    const scale = p1.scale * (height / 2);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width, clip);
    ctx.clip();

    for (const item of segment.roadside) {
      const spriteX = p1.x + item.offset * p1.w;
      drawRoadside(ctx, item.kind, spriteX, p1.y, scale, time, segment.index);
    }

    if (segment.index === 1) {
      drawFinishGantry(ctx, p1.x, p1.y, p1.w, 3250 * scale, time);
    }

    for (const token of segment.tokens) {
      if (token.taken) continue;
      const tokenX = p1.x + token.x * p1.w;
      drawLanternToken(ctx, tokenX, p1.y - 340 * scale, Math.max(4, 300 * scale), time, segment.index);
    }
    for (const box of segment.itemBoxes) {
      if (box.takenTimer > 0) continue;
      const boxX = p1.x + box.x * p1.w;
      drawItemBox(ctx, boxX, p1.y - 520 * scale, Math.max(8, 560 * scale), time, box.spinPhase);
    }
    for (const slick of state.inkSlicks) {
      const slickSegment = Math.floor(slick.z / SEGMENT_LENGTH) % track.segmentCount;
      if (slickSegment !== segment.index) continue;
      drawInkSlick(ctx, p1.x + slick.x * p1.w, p1.y, Math.max(10, 760 * scale));
    }

    for (const racer of state.racers) {
      if (racer.isPlayer) continue;
      const racerSegment = segmentAt(track, racer.z);
      if (racerSegment.index !== segment.index) continue;
      const dz = racer.z - player.z;
      if (dz < -1400 || dz > DRAW_DISTANCE * SEGMENT_LENGTH) continue;
      const kartX = p1.x + racer.x * p1.w;
      const kartWidth = Math.max(14, 868 * scale);
      drawKart(ctx, kartX, p1.y, kartWidth, racer, time, { nameTag: dz > 900 });
    }
    ctx.restore();

    if (projected[n].fog > 0.03 && p1.y < clip) {
      ctx.fillStyle = `rgba(${FOG_COLOR},${projected[n].fog * 0.55})`;
      ctx.fillRect(0, Math.max(0, p1.y - 260 * scale), width, Math.min(clip, p1.y) - Math.max(0, p1.y - 260 * scale));
    }
  }

  // Player kart, anchored low-centre with bounce and offroad shake.
  const speedRatio = Math.abs(player.speed) / 4600;
  const bounce = Math.sin(time * (10 + speedRatio * 16)) * (1.5 + speedRatio * 3)
    + (player.offroad && player.speed > 2000 ? Math.sin(time * 47) * 4 : 0);
  const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 2 : 0;
  const playerWidth = player.boostTimer > 0 ? 262 : 248;
  if (player.boostTimer > 0) drawSpeedLines(ctx, width, height, 1, time);
  drawKart(
    ctx,
    width / 2 + player.steerVisual * 26 + shakeX,
    height - 26 + bounce,
    playerWidth,
    player,
    time,
    {},
  );

  drawParticles(ctx, state);
}
