// A small seeded random generator (mulberry32), so one seed always builds the same world
// and the same screenshot scenes.

/** Make a generator from a 32-bit seed. */
export function createRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** A whole number in [min, max] from the generator. */
export function randomInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** A number in [min, max) from the generator. */
export function randomRange(rng, min, max) {
  return min + rng() * (max - min);
}

/** One item of an array, picked by the generator. */
export function randomPick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}
