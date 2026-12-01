// STARFORGE SALVAGE — tuning constants. One place holds every number the
// game balances on, so a wave or a power-up can be retuned without hunting
// through the update and draw code.
export const FIELD = {
  width: 960,
  height: 640,
  floorY: 612,
};

export const SHIP = {
  width: 66,
  height: 24,
  y: 566,
  speed: 520,
  accel: 3400,
  friction: 2600,
  mouseSpeed: 940,
};

export const WAVE_SECONDS = 30;
export const START_LIVES = 3;
export const INVULN_SECONDS = 2.0;
export const COMBO_STEP = 8;
export const MAX_MULTIPLIER = 5;

export const SHARD = {
  basePoints: 10,
  goldPoints: 50,
  goldChance: 0.08,
  radius: 13,
  fallMin: 130,
  fallMax: 210,
};

export const ASTEROID = {
  radiusMin: 15,
  radiusMax: 27,
  fallMin: 150,
  fallMax: 240,
};

export const MINE = {
  radius: 14,
  fallMin: 110,
  fallMax: 170,
  sway: 46,
};

export const POWERUP = {
  radius: 15,
  fallSpeed: 120,
  shieldSeconds: 12,
  magnetSeconds: 8,
  magnetRadius: 240,
  shieldChance: 0.55,
};

// Spawn pacing per wave: the interval shrinks and the hazard share grows.
export function spawnInterval(wave) {
  return Math.max(0.30, 0.88 - wave * 0.07);
}
export function hazardChance(wave) {
  return Math.min(0.52, 0.16 + wave * 0.05);
}
export function mineChance(wave) {
  return wave >= 2 ? Math.min(0.30, 0.06 + wave * 0.03) : 0;
}
export function fallBoost(wave) {
  return 1 + (wave - 1) * 0.12;
}

export const COLORS = {
  skyTop: '#070b1e',
  skyBottom: '#131a3a',
  nebulaA: '#2b1e5e',
  nebulaB: '#0e3a4a',
  hud: '#eaf2ff',
  hudDim: '#8fa3c8',
  gold: '#ffd34d',
  shard: '#7fe7ff',
  shardCore: '#e8fbff',
  danger: '#ff5a5a',
  mine: '#ff7a3c',
  shield: '#5aa8ff',
  magnet: '#c07bff',
  shipHull: '#dfe8ff',
  shipTrim: '#ffb347',
  shipGlass: '#7fe7ff',
};
