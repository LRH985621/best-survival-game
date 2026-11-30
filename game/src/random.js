// Emberfall Vale — small deterministic random helpers.
// mulberry32 keeps world layouts and staged screenshots reproducible
// from a seed, and the geometry helpers below are shared by every module.

export function makeRng(seed) {
  let state = seed >>> 0;
  return function next() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A float in [min, max).
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

// A whole number in [min, max], both ends included.
export function int(rng, min, max) {
  return Math.floor(range(rng, min, max + 1));
}

// One element, picked at random.
export function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

// Keep v between min and max.
export function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

// Straight-line blend between a and b.
export function lerp(a, b, t) {
  return a + (b - a) * t;
}

// Distance between two points.
export function dist(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  return Math.sqrt(dx * dx + dy * dy);
}

// Direction from the first point to the second.
export function angleTo(x1, y1, x2, y2) {
  return Math.atan2(y2 - y1, x2 - x1);
}

// Shortest signed turn from angle a to angle b.
export function angleDiff(a, b) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}
