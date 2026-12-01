// STARFORGE SALVAGE — the simulation. A salvage skiff flies the bottom of a
// star belt: star shards rain down and are worth points, asteroids and mines
// cost a life, and every 30 seconds the belt gets faster and meaner. The
// world knows nothing about the canvas or the speakers: it steps forward in
// fixed time slices and reports what happened as event bits, so the shell
// can play sounds and the screenshot stager can fast-forward it.
import {
  ASTEROID, COLORS, COMBO_STEP, FIELD, MAX_MULTIPLIER, MINE, POWERUP,
  SHARD, SHIP, START_LIVES, WAVE_SECONDS, fallBoost, hazardChance,
  mineChance, spawnInterval,
} from './config.js';
import { chance, makeRng, pick, range } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_SCORE = 1;
export const EVENT_GOLD = 2;
export const EVENT_HIT = 4;
export const EVENT_OVER = 8;
export const EVENT_WAVE = 16;
export const EVENT_POWER = 32;
export const EVENT_SHIELD_BLOCK = 64;

const STEP = 1 / 60;
const SHIP_HALF = SHIP.width / 2;
const CATCH_PAD = 6;

function makeStars(rng) {
  const stars = [];
  for (let i = 0; i < 110; i += 1) {
    stars.push({
      x: rng() * FIELD.width,
      y: rng() * FIELD.height,
      r: range(rng, 0.6, 2.1),
      phase: rng() * Math.PI * 2,
      speed: range(rng, 0.4, 1.6),
    });
  }
  return stars;
}

function makeNebulae(rng) {
  return [
    { x: range(rng, 80, 320), y: range(rng, 60, 220), r: range(rng, 150, 240), color: COLORS.nebulaA },
    { x: range(rng, 620, 900), y: range(rng, 120, 300), r: range(rng, 140, 220), color: COLORS.nebulaB },
    { x: range(rng, 300, 660), y: range(rng, 380, 520), r: range(rng, 120, 190), color: COLORS.nebulaA },
  ];
}

/** A jagged rock silhouette, fixed at spawn so it tumbles without morphing. */
function makeRock(rng, radius) {
  const verts = [];
  const points = 9;
  for (let i = 0; i < points; i += 1) {
    const angle = (i / points) * Math.PI * 2;
    const r = radius * range(rng, 0.72, 1.08);
    verts.push({ x: Math.cos(angle) * r, y: Math.sin(angle) * r });
  }
  return verts;
}

function spawnEntity(world) {
  const rng = world.rng;
  const boost = fallBoost(world.state.wave);
  const x = range(rng, 24, FIELD.width - 24);
  if (chance(rng, 0.035)) {
    const shield = chance(rng, POWERUP.shieldChance);
    world.state.entities.push({
      kind: shield ? 'shield' : 'magnet', x, y: -24, vy: POWERUP.fallSpeed,
      radius: POWERUP.radius, rot: 0, vr: range(rng, -1.2, 1.2), active: true,
    });
    return;
  }
  if (chance(rng, hazardChance(world.state.wave))) {
    if (chance(rng, mineChance(world.state.wave))) {
      world.state.entities.push({
        kind: 'mine', x, y: -24, vy: range(rng, MINE.fallMin, MINE.fallMax) * boost,
        radius: MINE.radius, rot: 0, vr: range(rng, -0.8, 0.8),
        swayPhase: rng() * Math.PI * 2, baseX: x, active: true,
      });
    } else {
      const radius = range(rng, ASTEROID.radiusMin, ASTEROID.radiusMax);
      world.state.entities.push({
        kind: 'asteroid', x, y: -radius - 8,
        vy: range(rng, ASTEROID.fallMin, ASTEROID.fallMax) * boost,
        radius, rot: rng() * Math.PI * 2, vr: range(rng, -1.6, 1.6),
        verts: makeRock(rng, radius), active: true,
      });
    }
    return;
  }
  const gold = chance(rng, SHARD.goldChance);
  world.state.entities.push({
    kind: gold ? 'gold' : 'shard', x, y: -20,
    vy: range(rng, SHARD.fallMin, SHARD.fallMax) * boost,
    radius: SHARD.radius, rot: 0, vr: range(rng, -2.2, 2.2), active: true,
  });
}

function burst(world, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const angle = world.rng() * Math.PI * 2;
    const v = range(world.rng, speed * 0.3, speed);
    world.state.particles.push({
      x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 40,
      life: range(world.rng, 0.35, 0.8), maxLife: 0.8, color, size: range(world.rng, 2, 4.5),
    });
  }
}

function floater(world, x, y, text, color) {
  world.state.floaters.push({ x, y, text, color, life: 1.0 });
}

function multiplierFor(combo) {
  return Math.min(MAX_MULTIPLIER, 1 + Math.floor(combo / COMBO_STEP));
}

function catchShard(world, entity) {
  const state = world.state;
  state.combo += 1;
  const mult = multiplierFor(state.combo);
  const base = entity.kind === 'gold' ? SHARD.goldPoints : SHARD.basePoints;
  const points = base * mult;
  state.score += points;
  const label = mult > 1 ? `+${points} x${mult}` : `+${points}`;
  floater(world, entity.x, entity.y, label, entity.kind === 'gold' ? COLORS.gold : COLORS.shard);
  burst(world, entity.x, entity.y, entity.kind === 'gold' ? COLORS.gold : COLORS.shard, entity.kind === 'gold' ? 16 : 9, 150);
  entity.active = false;
  return entity.kind === 'gold' ? EVENT_SCORE | EVENT_GOLD : EVENT_SCORE;
}

function hitShip(world, entity) {
  const state = world.state;
  entity.active = false;
  burst(world, entity.x, entity.y, COLORS.danger, 22, 260);
  burst(world, state.ship.x, SHIP.y + SHIP.height / 2, '#ffb347', 14, 200);
  if (state.ship.shieldT > 0) {
    state.ship.shieldT = 0;
    floater(world, state.ship.x, SHIP.y - 26, 'SHIELD DOWN', COLORS.shield);
    return EVENT_SHIELD_BLOCK;
  }
  state.lives -= 1;
  state.combo = 0;
  state.ship.invuln = 2.0;
  state.shake = 16;
  floater(world, state.ship.x, SHIP.y - 26, entity.kind === 'mine' ? 'MINE HIT!' : 'HULL HIT!', COLORS.danger);
  if (state.lives <= 0) {
    state.over = true;
    state.overReason = entity.kind === 'mine' ? 'mine' : 'asteroid';
    burst(world, state.ship.x, SHIP.y + 12, '#ffffff', 40, 340);
    return EVENT_HIT | EVENT_OVER;
  }
  return EVENT_HIT;
}

function moveShip(world, dt, input) {
  const ship = world.state.ship;
  if (input.mouseX !== null && input.mouseX !== undefined) {
    const target = Math.max(SHIP_HALF, Math.min(FIELD.width - SHIP_HALF, input.mouseX));
    const diff = target - ship.x;
    const step = SHIP.mouseSpeed * dt;
    ship.x += Math.max(-step, Math.min(step, diff));
    ship.vx = diff === 0 ? 0 : Math.sign(diff) * SHIP.mouseSpeed;
    return;
  }
  const axis = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (axis !== 0) {
    ship.vx += axis * SHIP.accel * dt;
    ship.vx = Math.max(-SHIP.speed, Math.min(SHIP.speed, ship.vx));
  } else if (ship.vx !== 0) {
    const slow = SHIP.friction * dt;
    ship.vx = Math.abs(ship.vx) <= slow ? 0 : ship.vx - Math.sign(ship.vx) * slow;
  }
  ship.x += ship.vx * dt;
  if (ship.x < SHIP_HALF) { ship.x = SHIP_HALF; ship.vx = 0; }
  if (ship.x > FIELD.width - SHIP_HALF) { ship.x = FIELD.width - SHIP_HALF; ship.vx = 0; }
}

function stepEntities(world, dt) {
  const state = world.state;
  const ship = state.ship;
  let events = EVENT_NONE;
  for (const entity of state.entities) {
    if (!entity.active) continue;
    entity.y += entity.vy * dt;
    entity.rot += entity.vr * dt;
    if (entity.kind === 'mine') {
      entity.x = entity.baseX + Math.sin(state.time * 1.6 + entity.swayPhase) * MINE.sway;
    }
    if ((entity.kind === 'shard' || entity.kind === 'gold') && state.ship.magnetT > 0) {
      const dx = ship.x - entity.x;
      const dy = (SHIP.y - entity.y);
      const dist = Math.hypot(dx, dy);
      if (dist < POWERUP.magnetRadius && dist > 1) {
        entity.x += (dx / dist) * 260 * dt;
        entity.y += (dy / dist) * 120 * dt;
      }
    }
    const inCatchRow = entity.y + entity.radius >= SHIP.y - CATCH_PAD
      && entity.y - entity.radius <= SHIP.y + SHIP.height;
    const overShip = Math.abs(entity.x - ship.x) < SHIP_HALF + entity.radius * 0.7;
    if (inCatchRow && overShip) {
      if (entity.kind === 'shard' || entity.kind === 'gold') {
        events |= catchShard(world, entity);
      } else if (entity.kind === 'shield' || entity.kind === 'magnet') {
        if (entity.kind === 'shield') {
          ship.shieldT = POWERUP.shieldSeconds;
          floater(world, ship.x, SHIP.y - 26, 'SHIELD UP', COLORS.shield);
        } else {
          ship.magnetT = POWERUP.magnetSeconds;
          floater(world, ship.x, SHIP.y - 26, 'MAGNET ON', COLORS.magnet);
        }
        burst(world, entity.x, entity.y, entity.kind === 'shield' ? COLORS.shield : COLORS.magnet, 12, 140);
        entity.active = false;
        events |= EVENT_POWER;
      } else if (ship.invuln <= 0) {
        events |= hitShip(world, entity);
      }
      continue;
    }
    if (entity.y - entity.radius > FIELD.floorY) {
      entity.active = false;
      if (entity.kind === 'shard' || entity.kind === 'gold') {
        if (state.combo > 0) floater(world, entity.x, FIELD.floorY - 14, 'MISS', COLORS.hudDim);
        state.combo = 0;
      }
    }
  }
  state.entities = state.entities.filter((e) => e.active && e.y < FIELD.height + 60);
  return events;
}

function stepParticles(world, dt) {
  const state = world.state;
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 260 * dt;
    p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const f of state.floaters) {
    f.y -= 42 * dt;
    f.life -= dt * 0.9;
  }
  state.floaters = state.floaters.filter((f) => f.life > 0);
  if (state.shake > 0) state.shake = Math.max(0, state.shake - 40 * dt);
}

/** Build a fresh world. `seed` fixes the rain; real play passes a clock seed. */
export function createWorld(seed) {
  const rng = makeRng(seed >>> 0 || 1);
  const world = {
    rng,
    seed: seed >>> 0 || 1,
    stars: makeStars(rng),
    nebulae: makeNebulae(rng),
    state: null,
  };
  resetWorld(world);
  return world;
}

export function resetWorld(world) {
  world.state = {
    time: 0,
    wave: 1,
    waveClock: 0,
    score: 0,
    combo: 0,
    lives: START_LIVES,
    over: false,
    overReason: '',
    entities: [],
    particles: [],
    floaters: [],
    spawnT: 0.6,
    shake: 0,
    banner: '',
    bannerT: 0,
    ship: {
      x: FIELD.width / 2, vx: 0, invuln: 0,
      shieldT: 0, magnetT: 0,
    },
  };
}

/** Advance the world one frame. `input` is { left, right, mouseX }. */
export function stepWorld(world, dt, input) {
  const state = world.state;
  if (state.over) {
    stepParticles(world, dt);
    return EVENT_NONE;
  }
  const clamped = Math.min(dt, 0.05);
  state.time += clamped;
  state.waveClock += clamped;
  let events = EVENT_NONE;
  if (state.waveClock >= WAVE_SECONDS) {
    state.waveClock -= WAVE_SECONDS;
    state.wave += 1;
    state.banner = `WAVE ${state.wave}`;
    state.bannerT = 2.2;
    state.score += 25;
    events |= EVENT_WAVE;
  }
  if (state.bannerT > 0) state.bannerT -= clamped;
  if (state.ship.invuln > 0) state.ship.invuln -= clamped;
  if (state.ship.shieldT > 0) state.ship.shieldT -= clamped;
  if (state.ship.magnetT > 0) state.ship.magnetT -= clamped;

  moveShip(world, clamped, input);
  state.spawnT -= clamped;
  if (state.spawnT <= 0) {
    state.spawnT = spawnInterval(state.wave) * range(world.rng, 0.75, 1.25);
    spawnEntity(world);
  }
  events |= stepEntities(world, clamped);
  stepParticles(world, clamped);
  return events;
}

/** The fixed step the screenshot stager uses (1/60 s). */
export function stepFixed(world, input) {
  return stepWorld(world, STEP, input);
}

export function currentMultiplier(state) {
  return multiplierFor(state.combo);
}
