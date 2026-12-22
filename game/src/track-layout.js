// Track layout for Lantern Harbor: a segmented pseudo-3D loop around a sunset
// harbor. Each segment knows its curve, its height, and what sits on it
// (item boxes, lantern tokens, boost pads, the risky boardwalk shortcut).

export const SEGMENT_LENGTH = 200;
export const RUMBLE_LENGTH = 3;
export const ROAD_HALF_WIDTH = 1; // lateral units: |x| <= 1 is on the road
export const DRAW_DISTANCE = 110;
export const CAMERA_HEIGHT = 1150;
export const CAMERA_DEPTH = 0.84;
export const PLAYER_Z_OFFSET = CAMERA_HEIGHT * CAMERA_DEPTH;

// The boardwalk shortcut hugs the right shoulder through the harbor bend.
// Riding it (x between the two bounds) advances you faster, but the planks
// are narrow: drift wide and you splash into the harbor and crawl.
export const SHORTCUT = {
  firstSegment: 184,
  lastSegment: 208,
  innerX: 1.12,
  outerX: 1.78,
};

// Where the rows of floating item boxes hover, three abreast.
const ITEM_BOX_SEGMENTS = [6, 64, 120, 168, 196, 250, 300, 348];
// Chevron boost pads painted across the road.
const BOOST_PAD_SEGMENTS = [96, 98, 286, 288, 356, 358];
// Arcs of glowing lantern tokens that reward a clean racing line.
const TOKEN_ARCS = [
  { from: 40, count: 7, x: -0.45 },
  { from: 108, count: 7, x: 0.5 },
  { from: 160, count: 7, x: -0.5 },
  { from: 188, count: 8, x: 1.45 }, // along the boardwalk shortcut
  { from: 318, count: 7, x: 0.45 },
  { from: 362, count: 6, x: -0.4 },
];

// One entry per stretch of road: [segments, curve, hill]. Curve sign bends
// the road; hill raises or drops the far end of the stretch. The course
// opens flat under the finish gantry, climbs past the lighthouse, sweeps
// around the harbor bend (shortcut inside), then dives home.
const COURSE_STRETCHES = [
  [32, 0, 0], // start straight under the gantry
  [26, 1.2, 6], // gentle right, rising
  [24, 2.6, 14], // lighthouse climb
  [20, 0, 4], // crest
  [28, -3.4, -18], // fast left downhill
  [22, -1.4, -6],
  [26, 0, 0], // harbor front straight
  [32, 3.8, 10], // harbor bend: boardwalk shortcut on the right
  [22, 1.6, 16], // up to the lantern terraces
  [24, -2.8, -8], // switchback left
  [20, -4.2, -14], // tight hairpin dive
  [26, 0, -4], // dockyard straight
  [24, 2.2, 8], // final sweeper
  [20, 0.8, -2],
  [28, 0, 0], // home straight to the checkered line
];

function easeInOut(a, b, t) {
  return a + (b - a) * (t * t * (3 - 2 * t));
}

function lastSegmentY(segments) {
  return segments.length === 0 ? 0 : segments[segments.length - 1].y2;
}

function addSegment(segments, curve, y1, y2) {
  const index = segments.length;
  segments.push({
    index,
    curve,
    y1,
    y2,
    z1: index * SEGMENT_LENGTH,
    z2: (index + 1) * SEGMENT_LENGTH,
    colorBand: Math.floor(index / RUMBLE_LENGTH) % 2,
    isStartLine: index === 0,
    isBoostPad: BOOST_PAD_SEGMENTS.includes(index),
    isShortcut: index >= SHORTCUT.firstSegment && index <= SHORTCUT.lastSegment,
    itemBoxes: [],
    tokens: [],
    roadside: pickRoadside(index),
  });
}

// Roadside dressing alternates by segment so the harbor always has something
// to read at speed: lantern posts everywhere, crates and barrels on the
// docks, sailboat masts near the water, palms on the terraces.
function pickRoadside(index) {
  const left = { kind: 'lantern', offset: -1.55 };
  const right = { kind: 'lantern', offset: 1.55 };
  if (index % 17 === 8) left.kind = 'crates';
  if (index % 19 === 5) right.kind = 'barrels';
  if (index % 23 === 11) left.kind = 'mast';
  if (index % 29 === 14) right.kind = 'palm';
  if (index === 66) {
    right.kind = 'lighthouse';
    right.offset = 2.0;
  }
  if (index === 172) right.kind = 'sign-shortcut';
  if (index === 180) right.kind = 'sign-shortcut';
  if (index % 6 !== 0 && left.kind === 'lantern') left.kind = null;
  if (index % 6 !== 3 && right.kind === 'lantern') right.kind = null;
  if (index >= SHORTCUT.firstSegment - 2 && index <= SHORTCUT.lastSegment + 2) {
    right.kind = index % 4 === 0 ? 'lantern' : null;
    right.offset = 2.05;
  }
  return [left, right].filter((item) => item.kind !== null);
}

function addStretch(segments, count, curve, hill) {
  const startY = lastSegmentY(segments);
  const startCurve = segments.length === 0 ? 0 : segments[segments.length - 1].curve;
  for (let i = 0; i < count; i += 1) {
    const t1 = i / count;
    const t2 = (i + 1) / count;
    addSegment(
      segments,
      easeInOut(startCurve, curve, Math.min(1, t1 * 2)),
      easeInOut(startY, startY + hill * SEGMENT_LENGTH * 0.32, t1),
      easeInOut(startY, startY + hill * SEGMENT_LENGTH * 0.32, t2),
    );
  }
}

function plantPickups(segments) {
  for (const at of ITEM_BOX_SEGMENTS) {
    for (const x of [-0.55, 0, 0.55]) {
      segments[at].itemBoxes.push({ x, takenTimer: 0, spinPhase: Math.random() * 6 });
    }
  }
  for (const arc of TOKEN_ARCS) {
    for (let i = 0; i < arc.count; i += 1) {
      const segment = segments[(arc.from + i) % segments.length];
      segment.tokens.push({ x: arc.x + Math.sin(i * 0.9) * 0.16, taken: false });
    }
  }
}

// Minimap shape: a hand-drawn harbor loop (start straight at the bottom,
// lighthouse climb on the right, harbor bend across the top, hairpin on
// the left) sampled with a Catmull-Rom spline, one point per segment so
// kart dots advance evenly around it.
const MINIMAP_CONTROL_POINTS = [
  [0.30, 0.92], [0.58, 0.94], [0.80, 0.86], [0.92, 0.68],
  [0.88, 0.46], [0.72, 0.30], [0.50, 0.16], [0.30, 0.10],
  [0.14, 0.20], [0.08, 0.42], [0.16, 0.62], [0.14, 0.80],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [0, 1].map((axis) => 0.5 * (
    2 * p1[axis]
    + (-p0[axis] + p2[axis]) * t
    + (2 * p0[axis] - 5 * p1[axis] + 4 * p2[axis] - p3[axis]) * t2
    + (-p0[axis] + 3 * p1[axis] - 3 * p2[axis] + p3[axis]) * t3
  ));
}

function buildMinimapPoints(segments) {
  const control = MINIMAP_CONTROL_POINTS;
  return segments.map((segment, i) => {
    const scaled = (i / segments.length) * control.length;
    const index = Math.floor(scaled) % control.length;
    const t = scaled - Math.floor(scaled);
    const [x, y] = catmullRom(
      control[(index + control.length - 1) % control.length],
      control[index],
      control[(index + 1) % control.length],
      control[(index + 2) % control.length],
      t,
    );
    return { x, y };
  });
}

export function buildHarborTrack() {
  const segments = [];
  for (const [count, curve, hill] of COURSE_STRETCHES) {
    addStretch(segments, count, curve, hill);
  }
  // Flatten the seam so the last segment meets the start line smoothly.
  const total = segments.length;
  for (let i = 0; i < 12; i += 1) {
    const segment = segments[total - 1 - i];
    const t = i / 12;
    segment.y2 *= t;
    segment.y1 *= Math.min(1, t + 1 / 12);
    segment.curve *= t;
  }
  plantPickups(segments);
  return {
    segments,
    length: total * SEGMENT_LENGTH,
    segmentCount: total,
    minimap: buildMinimapPoints(segments),
  };
}

export function wrapZ(track, z) {
  const wrapped = z % track.length;
  return wrapped < 0 ? wrapped + track.length : wrapped;
}

export function segmentAt(track, z) {
  const index = Math.floor(wrapZ(track, z) / SEGMENT_LENGTH) % track.segmentCount;
  return track.segments[index];
}

export function isOnBoardwalk(segment, x) {
  return segment.isShortcut && x >= SHORTCUT.innerX && x <= SHORTCUT.outerX;
}

export function isInHarborWater(segment, x) {
  return segment.isShortcut && x > SHORTCUT.outerX;
}
