// Scenery painter: the sunset harbor backdrop behind the road — gradient
// sky, low sun, drifting clouds, gulls, purple mountains, a lighthouse on
// the point, sailboats on sparkling water, and strings of glowing lanterns.
// Layers parallax at different rates as the road curves.

function seededRandom(seed) {
  let value = seed % 2147483647;
  if (value <= 0) value += 2147483646;
  return () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
}

const cloudRandom = seededRandom(20261222);
const CLOUDS = Array.from({ length: 16 }, () => ({
  x: cloudRandom(),
  y: 0.04 + cloudRandom() * 0.3,
  width: 90 + cloudRandom() * 190,
  puff: 0.5 + cloudRandom() * 0.8,
}));
const STAR_RANDOM = seededRandom(777);
const STARS = Array.from({ length: 70 }, () => ({
  x: STAR_RANDOM(),
  y: STAR_RANDOM() * 0.34,
  r: 0.8 + STAR_RANDOM() * 1.6,
}));

function drawSkyGradient(ctx, width, horizon) {
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, '#241047');
  sky.addColorStop(0.38, '#5b2160');
  sky.addColorStop(0.68, '#c94f6d');
  sky.addColorStop(0.9, '#ff8a4c');
  sky.addColorStop(1, '#ffc46b');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, horizon + 2);
}

function drawStars(ctx, width, horizon, time) {
  ctx.fillStyle = 'rgba(255,240,210,0.8)';
  for (const star of STARS) {
    const twinkle = 0.45 + 0.55 * Math.abs(Math.sin(time * 0.8 + star.x * 40));
    ctx.globalAlpha = twinkle * (1 - star.y * 2.2);
    ctx.beginPath();
    ctx.arc(star.x * width, star.y * horizon, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawSun(ctx, width, horizon, offset) {
  const sunX = width * 0.8 - (offset % (width * 2)) * 0.12;
  const sunY = horizon - 74;
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 210);
  glow.addColorStop(0, 'rgba(255,214,120,0.95)');
  glow.addColorStop(0.35, 'rgba(255,150,80,0.55)');
  glow.addColorStop(1, 'rgba(255,120,80,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 220, sunY - 220, 440, 440);
  ctx.fillStyle = '#ffd873';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,244,200,0.9)';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 36, 0, Math.PI * 2);
  ctx.fill();
}

function drawClouds(ctx, width, horizon, offset, time) {
  for (const cloud of CLOUDS) {
    const drift = ((cloud.x * width * 1.6 - offset * 26 + time * 4) % (width * 1.6) + width * 1.6) % (width * 1.6) - width * 0.3;
    const y = cloud.y * horizon;
    // Puffy cluster of overlapping circles, lit from below by the sunset.
    const puffs = [
      [-0.36, 6, 0.2], [-0.16, -4, 0.3], [0.08, -9, 0.36], [0.3, -2, 0.28], [0.46, 7, 0.18],
    ];
    ctx.fillStyle = 'rgba(96,42,110,0.38)';
    ctx.beginPath();
    for (const [dx, dy, r] of puffs) {
      ctx.moveTo(drift + dx * cloud.width + r * cloud.width * cloud.puff, y + dy + 7);
      ctx.arc(drift + dx * cloud.width, y + dy + 7, r * cloud.width * cloud.puff * 0.62, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.fillStyle = 'rgba(255,176,138,0.3)';
    ctx.beginPath();
    for (const [dx, dy, r] of puffs) {
      ctx.moveTo(drift + dx * cloud.width + r * cloud.width * cloud.puff, y + dy);
      ctx.arc(drift + dx * cloud.width, y + dy, r * cloud.width * cloud.puff * 0.58, 0, Math.PI * 2);
    }
    ctx.fill();
  }
}

function drawGulls(ctx, width, time) {
  ctx.strokeStyle = 'rgba(40,16,60,0.85)';
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 7; i += 1) {
    const x = ((i * 197 + time * (14 + i * 3)) % (width + 120)) - 60;
    const y = 62 + i * 17 + Math.sin(time * 1.3 + i * 2.1) * 7;
    const flap = Math.sin(time * 7 + i * 1.9) * 5;
    ctx.beginPath();
    ctx.moveTo(x - 13, y + flap);
    ctx.quadraticCurveTo(x - 4, y - 5, x, y);
    ctx.quadraticCurveTo(x + 4, y - 5, x + 13, y + flap);
    ctx.stroke();
  }
}

function mountainLayer(ctx, width, horizon, offset, color, height, seed) {
  const random = seededRandom(seed);
  const peaks = [];
  for (let x = -160; x <= width + 160; x += 90) {
    peaks.push({ x, y: horizon - height * (0.35 + random() * 0.85) });
  }
  const shift = -((offset * 60) % 90);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-160, horizon);
  for (const peak of peaks) ctx.lineTo(peak.x + shift, peak.y);
  ctx.lineTo(width + 160, horizon);
  ctx.closePath();
  ctx.fill();
}

function drawLighthouse(ctx, x, baseY, scale, time) {
  const w = 26 * scale;
  const h = 118 * scale;
  ctx.fillStyle = 'rgba(30,12,54,0.9)';
  ctx.beginPath();
  ctx.ellipse(x, baseY + 4 * scale, 52 * scale, 12 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 4; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#f4ead8' : '#d94f5c';
    const y1 = baseY - (h / 4) * (i + 1);
    const taper = 1 - i * 0.09;
    ctx.fillRect(x - (w / 2) * taper, y1, w * taper, h / 4 + 1);
  }
  ctx.fillStyle = '#241047';
  ctx.fillRect(x - w * 0.42, baseY - h - 16 * scale, w * 0.84, 16 * scale);
  ctx.beginPath();
  ctx.moveTo(x - w * 0.55, baseY - h - 16 * scale);
  ctx.lineTo(x, baseY - h - 34 * scale);
  ctx.lineTo(x + w * 0.55, baseY - h - 16 * scale);
  ctx.closePath();
  ctx.fill();
  // Rotating beam sweeping the harbor.
  const beamAngle = Math.sin(time * 0.55) * 0.5;
  const lampX = x;
  const lampY = baseY - h - 8 * scale;
  const beam = ctx.createLinearGradient(lampX, lampY, lampX + Math.cos(beamAngle) * 320 * scale, lampY + Math.sin(beamAngle) * 60 * scale);
  beam.addColorStop(0, 'rgba(255,230,150,0.5)');
  beam.addColorStop(1, 'rgba(255,230,150,0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(lampX, lampY);
  ctx.lineTo(lampX + Math.cos(beamAngle - 0.09) * 330 * scale, lampY + Math.sin(beamAngle - 0.09) * 330 * scale * 0.32);
  ctx.lineTo(lampX + Math.cos(beamAngle + 0.09) * 330 * scale, lampY + Math.sin(beamAngle + 0.09) * 330 * scale * 0.32);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffe98a';
  ctx.beginPath();
  ctx.arc(lampX, lampY, 6 * scale, 0, Math.PI * 2);
  ctx.fill();
}

function drawSailboat(ctx, x, y, scale, sailColor, time, phase) {
  const bob = Math.sin(time * 1.6 + phase) * 2.4 * scale;
  ctx.fillStyle = '#2a1548';
  ctx.beginPath();
  ctx.moveTo(x - 30 * scale, y + bob);
  ctx.lineTo(x + 30 * scale, y + bob);
  ctx.lineTo(x + 19 * scale, y + 11 * scale + bob);
  ctx.lineTo(x - 19 * scale, y + 11 * scale + bob);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#1c0d38';
  ctx.lineWidth = 2.4 * scale;
  ctx.beginPath();
  ctx.moveTo(x, y + bob);
  ctx.lineTo(x, y - 58 * scale + bob);
  ctx.stroke();
  ctx.fillStyle = sailColor;
  ctx.beginPath();
  ctx.moveTo(x + 3 * scale, y - 56 * scale + bob);
  ctx.lineTo(x + 3 * scale, y - 4 * scale + bob);
  ctx.lineTo(x + 27 * scale, y - 4 * scale + bob);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,240,220,0.92)';
  ctx.beginPath();
  ctx.moveTo(x - 3 * scale, y - 50 * scale + bob);
  ctx.lineTo(x - 3 * scale, y - 4 * scale + bob);
  ctx.lineTo(x - 22 * scale, y - 4 * scale + bob);
  ctx.closePath();
  ctx.fill();
  // Lantern at the stern.
  ctx.fillStyle = '#ffca6a';
  ctx.beginPath();
  ctx.arc(x - 26 * scale, y - 6 * scale + bob, 3.6 * scale, 0, Math.PI * 2);
  ctx.fill();
}

function drawHarborWater(ctx, width, height, horizon, time) {
  const water = ctx.createLinearGradient(0, horizon, 0, height);
  water.addColorStop(0, '#7a3a6e');
  water.addColorStop(0.25, '#4a2a72');
  water.addColorStop(1, '#1d1450');
  ctx.fillStyle = water;
  ctx.fillRect(0, horizon, width, height - horizon);
  // Sun glitter path.
  ctx.fillStyle = 'rgba(255,190,110,0.5)';
  const random = seededRandom(4242);
  for (let i = 0; i < 90; i += 1) {
    const y = horizon + 6 + random() * (height - horizon - 16);
    const spread = 30 + (y - horizon) * 0.55;
    const x = width * 0.68 + (random() - 0.5) * 2 * spread + Math.sin(time * 2.2 + i) * 7;
    ctx.globalAlpha = 0.16 + random() * 0.5;
    ctx.fillRect(x, y, 12 + random() * 34, 2);
  }
  ctx.globalAlpha = 1;
}

export function drawHarborBackdrop(ctx, state, width, height, time) {
  const horizon = height * 0.52;
  drawSkyGradient(ctx, width, horizon);
  drawStars(ctx, width, horizon, time);
  drawSun(ctx, width, horizon, state.skyOffset);
  drawClouds(ctx, width, horizon, state.skyOffset, time);
  drawGulls(ctx, width, time);
  mountainLayer(ctx, width, horizon, state.skyOffset * 0.4, 'rgba(74,36,104,0.85)', 120, 1234);
  mountainLayer(ctx, width, horizon, state.skyOffset * 0.8, 'rgba(46,22,84,0.95)', 76, 987);
  drawHarborWater(ctx, width, height, horizon, time);
  const boatShift = -((state.skyOffset * 90) % 1500);
  drawSailboat(ctx, 150 + boatShift * 0.4, horizon + 26, 0.9, '#ff8a6a', time, 0.4);
  drawSailboat(ctx, 1080 + boatShift * 0.55, horizon + 38, 1.15, '#ffd23f', time, 2.2);
  drawSailboat(ctx, 880 + boatShift * 0.3, horizon + 14, 0.62, '#7ee0d2', time, 4.1);
  drawLighthouse(ctx, 96 - ((state.skyOffset * 46) % 60), horizon + 8, 1.05, time);
  return horizon;
}
