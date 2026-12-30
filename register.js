/* Register. Geometry, scoring, seeding, and ranks.
   No DOM. The page and the tests share this file.

   The key plate sits in register at the origin. The second plate
   arrives at a true offset: a shift, and on later rounds a turn.
   The player places that plate. The score is the remaining
   translation and rotation between the locked pose and register,
   which is the same as comparing the correction with the true offset. */

export const ROUND_COUNT = 8;
export const ROUND_POINTS = 125;
export const MAX_SCORE = ROUND_COUNT * ROUND_POINTS;
export const SHEET = { width: 100, height: 128, cx: 50, cy: 64 };
export const REGISTERED = Object.freeze({ x: 0, y: 0, rot: 0 });

const MOTIFS = [
  {
    id: "target",
    name: "First pull",
    dek: "A small shift. The rose plate has only wandered. Bring the rings back onto the saffron.",
    radius: 22,
    rotate: false,
  },
  {
    id: "glyph",
    name: "The long shift",
    dek: "The letter has doubled. Slide the second impression until the counters sit as one.",
    radius: 24,
    rotate: false,
  },
  {
    id: "sun",
    name: "Wide of the mark",
    dek: "A longer throw. The rays will tell you which way the drum ran.",
    radius: 26,
    rotate: false,
  },
  {
    id: "leaf",
    name: "A degree off",
    dek: "The plate has turned as well as shifted. The stem is the clue.",
    radius: 25,
    rotate: true,
  },
  {
    id: "arch",
    name: "Drum slip",
    dek: "A wider turn. Square the opening before you trust the edges.",
    radius: 27,
    rotate: true,
  },
  {
    id: "moth",
    name: "Close work",
    dek: "The tolerance tightens. A fringe of either ink is already a miss.",
    radius: 26,
    rotate: true,
  },
  {
    id: "tide",
    name: "Fine grid",
    dek: "The steps grow smaller. Hunt the last hair of rose along the wave.",
    radius: 28,
    rotate: true,
  },
  {
    id: "lockup",
    name: "Last impression",
    dek: "The longest miss, the tightest lock. Register the whole sheet, not one corner.",
    radius: 30,
    rotate: true,
  },
];

/* Difficulty: larger offsets, then rotation, then a tighter
   tolerance and a finer grid. Units are sheet units, degrees, and
   the keyboard step. */
const DIFFICULTY = [
  { offsetMin: 5.2, offsetMax: 7.0, rotMin: 0, rotMax: 0, tolerance: 1.35, nudge: 1.0, fine: 0.25, grid: 4, rotStep: 1.5, fineRot: 0.3 },
  { offsetMin: 7.4, offsetMax: 9.4, rotMin: 0, rotMax: 0, tolerance: 1.15, nudge: 0.9, fine: 0.22, grid: 3.2, rotStep: 1.5, fineRot: 0.3 },
  { offsetMin: 10.0, offsetMax: 12.6, rotMin: 0, rotMax: 0, tolerance: 1.0, nudge: 0.8, fine: 0.2, grid: 2.6, rotStep: 1.2, fineRot: 0.25 },
  { offsetMin: 8.2, offsetMax: 10.8, rotMin: 2.4, rotMax: 4.0, tolerance: 0.92, nudge: 0.75, fine: 0.18, grid: 2.2, rotStep: 1.0, fineRot: 0.2 },
  { offsetMin: 10.2, offsetMax: 13.0, rotMin: 3.8, rotMax: 6.2, tolerance: 0.8, nudge: 0.7, fine: 0.16, grid: 1.8, rotStep: 0.8, fineRot: 0.16 },
  { offsetMin: 9.4, offsetMax: 12.2, rotMin: 3.2, rotMax: 5.4, tolerance: 0.62, nudge: 0.6, fine: 0.14, grid: 1.4, rotStep: 0.6, fineRot: 0.12 },
  { offsetMin: 10.6, offsetMax: 13.4, rotMin: 4.0, rotMax: 6.4, tolerance: 0.48, nudge: 0.45, fine: 0.1, grid: 1.0, rotStep: 0.45, fineRot: 0.1 },
  { offsetMin: 12.0, offsetMax: 15.4, rotMin: 5.0, rotMax: 7.8, tolerance: 0.36, nudge: 0.35, fine: 0.08, grid: 0.7, rotStep: 0.35, fineRot: 0.08 },
];

export function hashSeed(text) {
  const s = String(text ?? "");
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function dailySeed(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function normalizeSeed(text) {
  const s = String(text ?? "").trim();
  return s || dailySeed();
}

export function smallestAngleDelta(from, to) {
  let d = (to - from) % 360;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}

export function motifFor(index) {
  return MOTIFS[index];
}

export function difficultyFor(index) {
  return DIFFICULTY[index];
}

function signedRange(rng, min, max) {
  if (max <= 0 && min <= 0) return 0;
  const mag = min + rng() * (max - min);
  return rng() < 0.5 ? -mag : mag;
}

function offsetVector(rng, min, max) {
  const mag = min + rng() * (max - min);
  const ang = rng() * Math.PI * 2;
  return {
    x: Math.cos(ang) * mag,
    y: Math.sin(ang) * mag,
    mag,
  };
}

export function poseError(pose, target = REGISTERED, radius = 26) {
  const x = Number(pose?.x) || 0;
  const y = Number(pose?.y) || 0;
  const rot = Number(pose?.rot) || 0;
  const tx = Number(target?.x) || 0;
  const ty = Number(target?.y) || 0;
  const trot = Number(target?.rot) || 0;
  const dx = x - tx;
  const dy = y - ty;
  const dRot = smallestAngleDelta(rot, trot);
  const dist = Math.hypot(dx, dy);
  const rotLinear = Math.abs(dRot) * (Math.PI / 180) * radius;
  const combined = Math.hypot(dist, rotLinear);
  return { dx, dy, dist, dRot, rotLinear, combined };
}

export function correctionFrom(start, pose) {
  return {
    x: (Number(start?.x) || 0) - (Number(pose?.x) || 0),
    y: (Number(start?.y) || 0) - (Number(pose?.y) || 0),
    rot: smallestAngleDelta(Number(pose?.rot) || 0, Number(start?.rot) || 0),
  };
}

export function compareWithOffset(round, pose) {
  const correction = correctionFrom(round.offset, pose);
  const dx = correction.x - round.offset.x;
  const dy = correction.y - round.offset.y;
  const dRot = smallestAngleDelta(correction.rot, round.offset.rot);
  const dist = Math.hypot(dx, dy);
  const radius = round.radius || 26;
  const rotLinear = Math.abs(dRot) * (Math.PI / 180) * radius;
  return {
    correction,
    dx,
    dy,
    dist,
    dRot,
    rotLinear,
    combined: Math.hypot(dist, rotLinear),
  };
}

export function isPerfect(round, pose) {
  const err = poseError(pose, round.target, round.radius);
  return err.combined <= round.tolerance + 1e-9;
}

export function pointsFromError(combined, tolerance) {
  const err = Number(combined);
  const tol = Number(tolerance);
  if (!Number.isFinite(err) || err < 0) return 0;
  if (!Number.isFinite(tol) || tol < 0) return 0;
  if (err <= tol + 1e-9) return ROUND_POINTS;
  const excess = err - tol;
  const raw = ROUND_POINTS * Math.exp(-excess / 3.15);
  if (raw < 0.5) return 0;
  return Math.round(Math.min(ROUND_POINTS, raw));
}

export function rankFor(score) {
  const n = Number(score);
  if (!Number.isFinite(n) || n < 400) return "Out of register";
  if (n >= 920) return "Master printer";
  if (n >= 780) return "Press hand";
  if (n >= 600) return "Register clerk";
  return "Second pass";
}

export function shareLine(score) {
  const n = Number.isFinite(Number(score)) ? Math.round(Number(score)) : 0;
  return `Register ${n}/${MAX_SCORE} · ${rankFor(n)}`;
}

export function missNote(round, pose) {
  const err = poseError(pose, round.target, round.radius);
  if (err.combined <= round.tolerance + 1e-9) return "In register.";
  const notes = [];
  if (err.dist > round.tolerance * 0.45) {
    if (Math.abs(err.dx) >= Math.abs(err.dy)) {
      notes.push(err.dx < 0 ? "The plate sits left of the key." : "The plate sits right of the key.");
    } else {
      notes.push(err.dy < 0 ? "The plate sits above the key." : "The plate sits below the key.");
    }
  }
  if (round.rotate && Math.abs(err.dRot) > 0.18) {
    notes.push(err.dRot > 0 ? "Turned too far clockwise." : "Turned too far anticlockwise.");
  }
  if (!notes.length) notes.push("Almost true. A thin fringe remains.");
  return notes.join(" ");
}

export function buildRound(seedText, index) {
  if (index < 0 || index >= ROUND_COUNT) {
    throw new RangeError("Round index out of range");
  }
  const seed = normalizeSeed(seedText);
  const motif = MOTIFS[index];
  const diff = DIFFICULTY[index];
  const rng = mulberry32(hashSeed(`${seed}::register::${index}::${motif.id}`));
  const shift = offsetVector(rng, diff.offsetMin, diff.offsetMax);
  const rot = motif.rotate ? signedRange(rng, diff.rotMin, diff.rotMax) : 0;
  const offset = { x: shift.x, y: shift.y, rot };
  const startPose = { x: offset.x, y: offset.y, rot: offset.rot };
  return {
    index,
    seed,
    id: motif.id,
    name: motif.name,
    dek: motif.dek,
    radius: motif.radius,
    rotate: motif.rotate,
    offset,
    target: { ...REGISTERED },
    startPose,
    tolerance: diff.tolerance,
    nudge: diff.nudge,
    fine: diff.fine,
    grid: diff.grid,
    rotStep: diff.rotStep,
    fineRot: diff.fineRot,
    offsetMag: shift.mag,
  };
}

export function buildGame(seedText) {
  const seed = normalizeSeed(seedText);
  return {
    seed,
    rounds: Array.from({ length: ROUND_COUNT }, (_, i) => buildRound(seed, i)),
  };
}

export function scoreRound(round, pose) {
  if (!round || !pose) {
    throw new Error("A round and a pose are required");
  }
  const remaining = poseError(pose, round.target, round.radius);
  const againstOffset = compareWithOffset(round, pose);
  const perfect = remaining.combined <= round.tolerance + 1e-9;
  const points = pointsFromError(remaining.combined, round.tolerance);
  return {
    points,
    perfect,
    remaining,
    againstOffset,
    note: missNote(round, pose),
  };
}

export function perfectPose() {
  return { ...REGISTERED };
}

export function totalScore(roundScores) {
  return roundScores.reduce((sum, n) => sum + n, 0);
}

export function nextRoundIndex(index) {
  return Math.min(ROUND_COUNT, index + 1);
}

export function clampPose(pose) {
  const limit = 22;
  return {
    x: Math.max(-limit, Math.min(limit, Number(pose.x) || 0)),
    y: Math.max(-limit, Math.min(limit, Number(pose.y) || 0)),
    rot: Number(pose.rot) || 0,
  };
}
