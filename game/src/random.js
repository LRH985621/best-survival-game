// Emberfall Vale — deterministic randomness and small geometry helpers.
//
// The world is laid out from a seed, so the same seed always grows the
// same valley and the staged screenshots always look the same. The
// generator below is mulberry32: tiny, fast, and good enough for placing
// trees. The geometry helpers are shared by every module that measures
// a distance or turns towards something.

// A seeded generator returning floats in [0, 1).
export function makeRng(seed) {
  let s = seed >>> 0;
  return function next() {
    s = (s + 0x6d2b79f5) | 0;
    let x = s;
    x = Math.imul(x ^ (x >>> 15), 1 | x);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

// A float in [min, max).
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

// A whole number from min to max, both ends included.
export function int(rng, min, max) {
  return Math.floor(rng() * (max - min + 1)) + min;
}

// One element of an array, picked at random.
export function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

// Keep a value inside [min, max].
export function clamp(v, min, max) {
  if (v < min) return min;
  if (v > max) return max;
  return v;
}

// Straight-line blend: t = 0 gives a, t = 1 gives b.
export function lerp(a, b, t) {
  return a + (b - a) * t;
}

// Straight-line distance between two points.
export function dist(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  return Math.sqrt(dx * dx + dy * dy);
}

// Direction from the first point to the second, as an angle.
export function angleTo(x1, y1, x2, y2) {
  return Math.atan2(y2 - y1, x2 - x1);
}

// Shortest signed turn from angle a to angle b, in (-PI, PI].
export function angleDiff(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d <= -Math.PI) d += Math.PI * 2;
  return d;
}
