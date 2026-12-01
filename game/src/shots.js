// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a
// simple autopilot, so the frame is what a short game really looks like and
// the same seed always gives the same frame. The play pilot dodges and
// chases; the end pilot only chases shards and never dodges, so it is caught
// out once the belt speeds up — as a hurried player is.
import { FIELD, SHIP } from './config.js';
import { EVENT_OVER, resetWorld, stepFixed } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 26;
const PLAY2_SECONDS = 45;
const END_WARMUP_SECONDS = 45;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 60;

/** Lowest falling shard or gold piece, the one worth chasing now. */
function lowestShard(state) {
  let best = null;
  for (const e of state.entities) {
    if (!e.active || (e.kind !== 'shard' && e.kind !== 'gold')) continue;
    if (best === null || e.y > best.y) best = e;
  }
  return best;
}

/** The lowest shard whose landing spot is not about to be hit by a hazard. */
function lowestSafeShard(state) {
  let best = null;
  for (const e of state.entities) {
    if (!e.active || (e.kind !== 'shard' && e.kind !== 'gold')) continue;
    if (best !== null && e.y <= best.y) continue;
    if (hazardNear(state, e.x, 0.6) !== null) continue;
    best = e;
  }
  return best;
}

/** True when a hazard will reach the ship's row near `x` within `horizon`. */
function hazardNear(state, x, horizon) {
  for (const e of state.entities) {
    if (!e.active || (e.kind !== 'asteroid' && e.kind !== 'mine')) continue;
    // A hazard already sitting in the ship's row is an immediate threat,
    // not one still falling toward it.
    const inRow = e.y + e.radius > SHIP.y - 10 && e.y - e.radius < SHIP.y + SHIP.height + 10;
    const t = inRow ? 0 : (SHIP.y - e.y) / Math.max(1, e.vy);
    if (t < 0 || t > horizon) continue;
    const px = e.kind === 'mine'
      ? e.baseX + Math.sin((state.time + t) * 1.6 + e.swayPhase) * 46
      : e.x;
    if (Math.abs(px - x) < SHIP.width / 2 + e.radius + 12) return px;
  }
  return null;
}

/** Steer toward `targetX`, unless a hazard is about to land there. */
function carefulPilot(state, targetX, horizon) {
  const ship = state.ship;
  const threat = hazardNear(state, ship.x, horizon);
  if (threat !== null) {
    return ship.x < threat ? -1 : 1;
  }
  const diff = targetX - ship.x;
  if (Math.abs(diff) < 6) return 0;
  // Do not sail into a hazard sitting on the target either.
  if (hazardNear(state, targetX, horizon * 0.6) !== null) return 0;
  return diff > 0 ? 1 : -1;
}

function playPilot(state) {
  const shard = lowestSafeShard(state) ?? lowestShard(state);
  const target = shard === null ? FIELD.width / 2 : shard.x;
  return carefulPilot(state, target, 1.2);
}

/** Chases shards with a stale target and never looks at hazards. */
function carelessPilot(state, memory) {
  memory.age += 1;
  if (memory.age >= 24 || memory.target === null) {
    const shard = lowestShard(state);
    memory.target = shard === null ? FIELD.width / 2 : shard.x;
    memory.age = 0;
  }
  const diff = memory.target - state.ship.x;
  if (Math.abs(diff) < 10) return 0;
  return diff > 0 ? 1 : -1;
}

function runSteps(world, seconds, pilot) {
  let events = 0;
  const steps = Math.floor(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    const axis = pilot(world.state);
    events |= stepFixed(world, { left: axis < 0, right: axis > 0, mouseX: null });
    if (events & EVENT_OVER) break;
  }
  return events;
}

/**
 * Set `world` to the named scene (start, play or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  resetWorld(world);
  if (name !== 'play' && name !== 'play2' && name !== 'end') {
    runSteps(world, START_SECONDS, playPilot);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play' || name === 'play2') {
    runSteps(world, name === 'play2' ? PLAY2_SECONDS : PLAY_SECONDS, playPilot);
    const over = world.state.lives === 0;
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  // end: warm up to a faster wave with the careful pilot, then go careless.
  runSteps(world, END_WARMUP_SECONDS, playPilot);
  const memory = { target: null, age: 99 };
  const limit = END_LIMIT_SECONDS - END_WARMUP_SECONDS;
  runSteps(world, limit, (state) => carelessPilot(state, memory));
  return { screen: SCREEN_OVER, best: world.state.score };
}
