// Emberhollow — every tuning number and colour in one place.
// The world is a fixed 1280x720 clearing in a pine forest; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** One fixed simulation step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A full day: daylight, dusk, then night. */
export const CYCLE = { day: 62, dusk: 10, night: 42 };
export const CYCLE_TOTAL = CYCLE.day + CYCLE.dusk + CYCLE.night;

export const PLAYER = {
  radius: 15,
  speed: 225,
  maxHealth: 100,
  maxHunger: 100,
  /** Hunger lost per second; a berry is worth about a minute of hunger. */
  hungerDrain: 0.42,
  /** Health lost per second while starving. */
  starveDrain: 2.2,
  /** Health regained per second while warm beside a lit campfire. */
  warmRegen: 2.5,
  /** Health regained per second while well fed (hunger above this). */
  fedRegen: 0.8,
  fedAbove: 70,
  swingReach: 86,
  swingArc: 1.9,
  swingTime: 0.28,
  swingDamage: 15,
  hurtTime: 0.9,
  gatherRange: 92,
};

export const NODES = {
  tree: { count: 13, chops: 3, yield: 2, respawnDay: true },
  rock: { count: 7, chops: 4, yield: 2, respawnDay: false },
  bush: { count: 8, chops: 2, yield: 2, respawnDay: true },
};

export const BUILD = {
  campfire: { wood: 4, stone: 2, lightRadius: 170, fuel: 100, fuelDrain: 0.55, fuelPerWood: 30 },
  spikes: { wood: 3, damage: 25, hits: 3 },
};

export const WOLF = {
  radius: 16,
  speed: 148,
  health: 30,
  damage: 9,
  attackCooldown: 1.1,
  /** Wolves will not step inside a lit campfire's glow. */
  fearRadius: 150,
  /** Extra wolves per day survived, up to this cap. */
  baseCount: 2,
  perDay: 1,
  maxCount: 6,
};

export const FOOD = {
  berryHunger: 26,
  berryHealth: 6,
  meatHunger: 48,
  meatHealth: 10,
};

export const PALETTE = {
  backdrop: '#0d1420',
  grassA: '#4a7c3a',
  grassB: '#3f6d31',
  grassC: '#557f42',
  dirt: '#6b5136',
  pond: '#3f7fa8',
  pondEdge: '#2c5d7d',
  pine: '#1f4d2a',
  pineDark: '#173d21',
  pineSnow: '#2c5c38',
  trunk: '#5a3d24',
  rock: '#8d9299',
  rockDark: '#6d7278',
  berry: '#c93b4e',
  bush: '#2f5c2a',
  player: '#e8b34b',
  cloak: '#b8452f',
  wolf: '#5d6673',
  wolfDark: '#454d59',
  wolfEye: '#ff5a3c',
  fireCore: '#ffd23f',
  fireMid: '#ff8c2f',
  fireEdge: '#e2481f',
  spike: '#a9804f',
  text: '#f2ead8',
  muted: '#b9ac8f',
  panel: '#1d2417',
  panelEdge: '#3a4a2c',
  barBack: '#20261c',
  health: '#d84a3a',
  hunger: '#e8a13c',
  night: '#0a1230',
  dusk: '#7a3b2e',
  rain: '#9fb8d8',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'emberhollow.best';
