// Wildroot — tuning numbers and colours in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the window.
// The world itself is larger than the screen and the camera follows the player.
export const FIELD = { width: 1280, height: 720 };

export const WORLD = { width: 2200, height: 1500 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One full day: day, dusk, night, dawn, in seconds. */
export const DAY_LENGTH = 150;
export const DAY_PHASES = { day: 80, dusk: 90, night: 140, dawn: 150 };

export const PLAYER = {
  radius: 16,
  speed: 210,
  maxHealth: 100,
  maxHunger: 100,
  /** Hunger drained per second; a full belly lasts about four minutes. */
  hungerDrain: 0.42,
  /** Health lost per second while starving. */
  starveDrain: 2,
  /** Health regained per second in daylight while fed. */
  dayRegen: 1.5,
  /** Health regained per second near a lit campfire. */
  fireRegen: 2,
  /** Seconds of safety after a bite. */
  invulnerable: 0.9,
  /** Axe swing cooldown, in seconds. */
  swingCooldown: 0.45,
  swingRange: 92,
  swingDamage: 12,
  gatherRange: 78,
};

export const COST = {
  campfireWood: 5,
  campfireStone: 3,
  trapWood: 4,
  berryHunger: 30,
};

export const TREE = { count: 26, hits: 5, woodPerHit: 1, bonusWood: 1 };
export const BUSH = { count: 14, charges: 3, berriesPerGather: 2 };
export const ROCK = { count: 12, hits: 3, stonePerHit: 1 };
export const FIRE = { lightRadius: 240, wolfKeepOut: 215 };
export const TRAP = { radius: 30, damage: 30 };

export const WOLF = {
  radius: 15,
  speed: 152,
  hp: 30,
  bite: 12,
  /** Seconds between bites from one wolf. */
  biteCooldown: 1.1,
  /** Seconds between wolf arrivals at night on day 1; one second quicker each day after. */
  spawnInterval: 9,
  /** How many wolves the night may hold at once: 3 plus one per day survived, capped. */
  baseNight: 3,
  perDay: 1,
  maxNight: 7,
};

export const SCORE = { perDay: 100, perWood: 2, perStone: 2, perBerry: 1, perKill: 15, perBuilt: 10 };

export const PALETTE = {
  grassDay: '#5d8a48',
  grassNight: '#1d2f22',
  dirt: '#8a6b46',
  dirtNight: '#4a3a28',
  treeTrunk: '#6b4a2b',
  treeTop: '#2f6b2a',
  treeTopNight: '#16381c',
  bush: '#3f7a34',
  berry: '#d94f5c',
  rock: '#8d8d94',
  rockDark: '#6a6a72',
  playerCloak: '#c98a3d',
  playerHood: '#8a5a24',
  playerSkin: '#e8b98a',
  wolf: '#3a3a44',
  wolfEye: '#ff4b3e',
  fireCore: '#ffd23e',
  fireMid: '#ff8a2a',
  fireOuter: '#e5533a',
  fireGlow: 'rgba(255, 140, 40, 0.35)',
  trapWood: '#7a5a34',
  trapSpike: '#cfd2d8',
  skyDay: '#8fc3e8',
  duskSky: '#e8926b',
  nightSky: '#0a0e24',
  nightFog: 'rgba(8, 12, 32, 0.82)',
  star: '#e8ecff',
  moon: '#f2ead0',
  hudPanel: 'rgba(16, 20, 16, 0.72)',
  hudText: '#f2ead8',
  hudMuted: '#c9bfa4',
  health: '#e5534b',
  hunger: '#f2a541',
  barBack: 'rgba(0, 0, 0, 0.55)',
  title: '#ffe9a8',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'wildroot.best';
