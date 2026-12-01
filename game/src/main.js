// STARFORGE SALVAGE — the shell. It owns the canvas, the frame loop and the
// screen state machine (title -> play -> pause -> game over), and hands the
// simulation in world.js the steering each frame. Screenshot mode (?shot=)
// stages a scene instead of waiting for a player, so the shipped screenshots
// are frames of the real game. A tiny test hook, window.__starforge, exposes
// the live state for headless checks; it changes nothing the player sees.
import { FIELD } from './config.js';
import { seedFromText } from './random.js';
import { SoundBank } from './audio.js';
import { createInput } from './input.js';
import { createWorld, resetWorld, stepWorld } from './world.js';
import {
  EVENT_GOLD, EVENT_HIT, EVENT_OVER, EVENT_POWER, EVENT_SCORE,
  EVENT_SHIELD_BLOCK, EVENT_WAVE,
} from './world.js';
import { SCREEN_OVER, SCREEN_PAUSE, SCREEN_PLAY, SCREEN_TITLE, drawGame } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');
const sounds = new SoundBank();
const input = createInput(canvas);

canvas.width = FIELD.width;
canvas.height = FIELD.height;

const params = new URLSearchParams(window.location.search);
const seedText = params.get('seed') ?? '';
const seedNumber = Number.parseInt(seedText, 10);
const seed = Number.isFinite(seedNumber) ? seedNumber : seedFromText(seedText || String(Date.now()));
const shotName = params.get('shot');
const world = createWorld(seed);

let screen = SCREEN_TITLE;
let best = 0;
let lastStatus = '';

function setStatus(text) {
  if (text === lastStatus) return;
  lastStatus = text;
  statusLine.textContent = text;
}

function startRun() {
  resetWorld(world);
  screen = SCREEN_PLAY;
  sounds.unlock();
  sounds.launch();
  setStatus('Flying. Catch shards, dodge rocks and mines.');
}

function toTitle() {
  resetWorld(world);
  screen = SCREEN_TITLE;
  setStatus('Starforge Salvage. Press Enter or click to launch.');
}

function handleEvents(events) {
  const state = world.state;
  if (events & EVENT_GOLD) sounds.catchGold();
  else if (events & EVENT_SCORE) sounds.catchShard(state.combo);
  if (events & EVENT_HIT) sounds.hit();
  if (events & EVENT_SHIELD_BLOCK) sounds.shieldBlock();
  if (events & EVENT_POWER) sounds.powerUp();
  if (events & EVENT_WAVE) sounds.waveHorn();
  if (events & EVENT_OVER) {
    sounds.gameOver();
    if (state.score > best) best = state.score;
    setStatus(`Game over. Final score ${state.score}. Press Enter to fly again.`);
  }
}

function frame(now, last) {
  const dt = Math.min(0.05, (now - last) / 1000);
  if (input.takePress('mute')) {
    const muted = sounds.toggleMute();
    setStatus(muted ? 'Sound off.' : 'Sound on.');
  }
  if (screen === SCREEN_TITLE) {
    if (input.takePress('confirm') || input.takeClick()) startRun();
  } else if (screen === SCREEN_PLAY) {
    if (input.takePress('pause')) {
      screen = SCREEN_PAUSE;
      setStatus('Paused. Press P to keep flying.');
    } else {
      const events = stepWorld(world, dt, input.steer());
      handleEvents(events);
      if (events & EVENT_OVER) screen = SCREEN_OVER;
    }
  } else if (screen === SCREEN_PAUSE) {
    if (input.takePress('pause') || input.takeClick()) {
      screen = SCREEN_PLAY;
      sounds.unlock();
      setStatus('Flying. Catch shards, dodge rocks and mines.');
    }
  } else if (screen === SCREEN_OVER) {
    if (input.takePress('confirm') || input.takeClick()) toTitle();
  }
  drawGame(ctx, world, screen, best);
  return now;
}

if (shotName) {
  // Screenshot mode: stage the scene once and draw it. No loop, no audio,
  // no input — the frame is the game, frozen at the staged moment.
  const staged = stageShot(shotName, world);
  screen = staged.screen;
  best = staged.best;
  drawGame(ctx, world, screen, best);
  document.title = `Starforge Salvage — ${shotName}`;
} else {
  let last = performance.now();
  const loop = (now) => {
    last = frame(now, last);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  setStatus('Starforge Salvage. Press Enter or click to launch.');
}

// Headless test hook: read-only state for automated checks.
window.__starforge = {
  world,
  get screen() { return screen; },
  get best() { return best; },
  startRun,
  toTitle,
  step(dt, steer) {
    const events = stepWorld(world, dt, steer ?? { left: false, right: false, mouseX: null });
    handleEvents(events);
    if (events & EVENT_OVER) screen = SCREEN_OVER;
    drawGame(ctx, world, screen, best);
    return events;
  },
};
