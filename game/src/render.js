// STARFORGE SALVAGE — every pixel the game draws: the star belt, the
// salvage skiff, falling shards, tumbling rocks, blinking mines, power-ups,
// particles, the HUD and the title / pause / game-over screens. Drawing is
// pure canvas 2D vector art — no image files, so the game loads nothing.
import { COLORS, FIELD, POWERUP, SHARD, SHIP } from './config.js';
import { currentMultiplier } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSE = 'pause';
export const SCREEN_OVER = 'over';

let nebulaCanvas = null;

function buildNebula(world) {
  const off = document.createElement('canvas');
  off.width = FIELD.width;
  off.height = FIELD.height;
  const g = off.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, FIELD.height);
  sky.addColorStop(0, COLORS.skyTop);
  sky.addColorStop(1, COLORS.skyBottom);
  g.fillStyle = sky;
  g.fillRect(0, 0, FIELD.width, FIELD.height);
  for (const n of world.nebulae) {
    const grad = g.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
    grad.addColorStop(0, n.color + 'cc');
    grad.addColorStop(1, n.color + '00');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(n.x, n.y, n.r, 0, Math.PI * 2);
    g.fill();
  }
  nebulaCanvas = off;
}

function drawBackground(ctx, world) {
  if (!nebulaCanvas) buildNebula(world);
  ctx.drawImage(nebulaCanvas, 0, 0);
  const t = world.state.time;
  for (const s of world.stars) {
    const tw = 0.45 + 0.55 * Math.abs(Math.sin(t * s.speed + s.phase));
    ctx.globalAlpha = tw;
    ctx.fillStyle = '#cfe0ff';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // The scrapyard floor: a hazard-striped deck the shards bounce off in spirit.
  ctx.fillStyle = '#1b2340';
  ctx.fillRect(0, FIELD.floorY, FIELD.width, FIELD.height - FIELD.floorY);
  ctx.fillStyle = '#ffb347';
  for (let x = 8; x < FIELD.width; x += 48) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, FIELD.floorY, 24, 5);
    ctx.clip();
    ctx.translate(x + 12, FIELD.floorY + 2.5);
    ctx.rotate(0.5);
    ctx.fillRect(-16, -4, 32, 8);
    ctx.restore();
  }
  ctx.fillStyle = '#2c3a66';
  ctx.fillRect(0, FIELD.floorY, FIELD.width, 2);
}

function drawShard(ctx, e) {
  const gold = e.kind === 'gold';
  const color = gold ? COLORS.gold : COLORS.shard;
  const core = gold ? '#fff6d8' : COLORS.shardCore;
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.rotate(e.rot);
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -e.radius);
  ctx.lineTo(e.radius * 0.72, 0);
  ctx.lineTo(0, e.radius);
  ctx.lineTo(-e.radius * 0.72, 0);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.moveTo(0, -e.radius * 0.45);
  ctx.lineTo(e.radius * 0.32, 0);
  ctx.lineTo(0, e.radius * 0.45);
  ctx.lineTo(-e.radius * 0.32, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawAsteroid(ctx, e) {
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.rotate(e.rot);
  ctx.fillStyle = '#8a7f74';
  ctx.strokeStyle = '#5d534b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(e.verts[0].x, e.verts[0].y);
  for (let i = 1; i < e.verts.length; i += 1) ctx.lineTo(e.verts[i].x, e.verts[i].y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#6b6156';
  ctx.beginPath();
  ctx.arc(-e.radius * 0.3, -e.radius * 0.2, e.radius * 0.22, 0, Math.PI * 2);
  ctx.arc(e.radius * 0.35, e.radius * 0.3, e.radius * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawMine(ctx, e, time) {
  const blink = 0.5 + 0.5 * Math.sin(time * 6 + e.swayPhase);
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.rotate(e.rot);
  ctx.fillStyle = '#3a2b26';
  ctx.strokeStyle = COLORS.mine;
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * e.radius * 0.8, Math.sin(a) * e.radius * 0.8);
    ctx.lineTo(Math.cos(a) * (e.radius + 6), Math.sin(a) * (e.radius + 6));
    ctx.stroke();
  }
  ctx.shadowColor = COLORS.mine;
  ctx.shadowBlur = 10 + blink * 12;
  ctx.beginPath();
  ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = blink > 0.5 ? '#ff2e2e' : '#ff9a5c';
  ctx.beginPath();
  ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPowerUp(ctx, e, time) {
  const shield = e.kind === 'shield';
  const color = shield ? COLORS.shield : COLORS.magnet;
  const bob = Math.sin(time * 3 + e.rot) * 2;
  ctx.save();
  ctx.translate(e.x, e.y + bob);
  ctx.rotate(e.rot * 0.4);
  ctx.shadowColor = color;
  ctx.shadowBlur = 16;
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
    const px = Math.cos(a) * e.radius;
    const py = Math.sin(a) * e.radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#0a1024';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(shield ? 'S' : 'M', 0, 1);
  ctx.restore();
}

function drawShip(ctx, ship, time) {
  const flicker = ship.invuln > 0 && Math.floor(time * 14) % 2 === 0;
  ctx.save();
  ctx.translate(ship.x, SHIP.y + SHIP.height / 2);
  if (flicker) ctx.globalAlpha = 0.35;
  // Magnet aura.
  if (ship.magnetT > 0) {
    ctx.strokeStyle = COLORS.magnet + '66';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 52 + Math.sin(time * 5) * 5, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Shield bubble.
  if (ship.shieldT > 0) {
    ctx.strokeStyle = COLORS.shield;
    ctx.fillStyle = COLORS.shield + '22';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  // Engine flame, flickering with speed.
  const flame = 10 + Math.abs(ship.vx) * 0.012 + Math.sin(time * 31) * 3;
  ctx.fillStyle = '#ff9a3c';
  ctx.beginPath();
  ctx.moveTo(-9, SHIP.height / 2 - 2);
  ctx.lineTo(0, SHIP.height / 2 + flame);
  ctx.lineTo(9, SHIP.height / 2 - 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffe08a';
  ctx.beginPath();
  ctx.moveTo(-5, SHIP.height / 2 - 2);
  ctx.lineTo(0, SHIP.height / 2 + flame * 0.55);
  ctx.lineTo(5, SHIP.height / 2 - 2);
  ctx.closePath();
  ctx.fill();
  // Hull: a salvage skiff with a claw scoop on top.
  ctx.fillStyle = COLORS.shipHull;
  ctx.beginPath();
  ctx.moveTo(-SHIP.width / 2, SHIP.height / 2 - 4);
  ctx.lineTo(-SHIP.width / 2 + 10, -SHIP.height / 2 + 4);
  ctx.lineTo(SHIP.width / 2 - 10, -SHIP.height / 2 + 4);
  ctx.lineTo(SHIP.width / 2, SHIP.height / 2 - 4);
  ctx.lineTo(SHIP.width / 2 - 6, SHIP.height / 2);
  ctx.lineTo(-SHIP.width / 2 + 6, SHIP.height / 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.shipTrim;
  ctx.fillRect(-SHIP.width / 2 + 8, -2, SHIP.width - 16, 4);
  // Claw scoop.
  ctx.strokeStyle = COLORS.shipTrim;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-14, -SHIP.height / 2 + 4);
  ctx.lineTo(-20, -SHIP.height / 2 - 8);
  ctx.moveTo(14, -SHIP.height / 2 + 4);
  ctx.lineTo(20, -SHIP.height / 2 - 8);
  ctx.stroke();
  // Cockpit glass.
  ctx.fillStyle = COLORS.shipGlass;
  ctx.beginPath();
  ctx.ellipse(0, -SHIP.height / 2 + 8, 9, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(ctx, state) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
    ctx.font = 'bold 17px sans-serif';
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

function drawHud(ctx, state, best) {
  const mult = currentMultiplier(state);
  ctx.textBaseline = 'alphabetic';
  // Lives: little skiffs, top left.
  ctx.textAlign = 'left';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillStyle = COLORS.hudDim;
  ctx.fillText('LIVES', 18, 30);
  for (let i = 0; i < state.lives; i += 1) {
    const x = 74 + i * 30;
    ctx.fillStyle = COLORS.shipHull;
    ctx.beginPath();
    ctx.moveTo(x, 22);
    ctx.lineTo(x + 9, 32);
    ctx.lineTo(x + 18, 22);
    ctx.lineTo(x + 9, 26);
    ctx.closePath();
    ctx.fill();
  }
  // Score: big, top centre.
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.hud;
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(String(state.score).padStart(6, '0'), FIELD.width / 2, 38);
  ctx.font = 'bold 12px sans-serif';
  ctx.fillStyle = COLORS.hudDim;
  ctx.fillText('SCORE', FIELD.width / 2, 56);
  // Combo multiplier under the score.
  if (state.combo >= 2) {
    ctx.font = 'bold 15px sans-serif';
    ctx.fillStyle = mult > 1 ? COLORS.gold : COLORS.shard;
    ctx.fillText(`COMBO x${mult}  (${state.combo})`, FIELD.width / 2, 78);
  }
  // Wave: top right.
  ctx.textAlign = 'right';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillStyle = COLORS.hudDim;
  ctx.fillText('WAVE', FIELD.width - 18, 30);
  ctx.font = 'bold 26px sans-serif';
  ctx.fillStyle = COLORS.hud;
  ctx.fillText(String(state.wave), FIELD.width - 18, 56);
  // Active power-up timers, bottom left.
  ctx.textAlign = 'left';
  ctx.font = 'bold 13px sans-serif';
  let py = FIELD.height - 16;
  if (state.ship.shieldT > 0) {
    ctx.fillStyle = COLORS.shield;
    ctx.fillText(`SHIELD ${Math.ceil(state.ship.shieldT)}s`, 18, py);
    py -= 20;
  }
  if (state.ship.magnetT > 0) {
    ctx.fillStyle = COLORS.magnet;
    ctx.fillText(`MAGNET ${Math.ceil(state.ship.magnetT)}s`, 18, py);
  }
  // Best score, bottom right.
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.hudDim;
  ctx.fillText(`BEST ${best}`, FIELD.width - 18, FIELD.height - 16);
  // Wave banner.
  if (state.bannerT > 0) {
    const a = Math.min(1, state.bannerT);
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.font = 'bold 44px sans-serif';
    ctx.fillStyle = COLORS.gold;
    ctx.fillText(state.banner, FIELD.width / 2, 190);
    ctx.font = 'bold 15px sans-serif';
    ctx.fillStyle = COLORS.hud;
    ctx.fillText('THE BELT GETS FASTER', FIELD.width / 2, 216);
    ctx.globalAlpha = 1;
  }
}

function dim(ctx) {
  ctx.fillStyle = 'rgba(4, 7, 18, 0.72)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
}

function drawTitle(ctx, state, best) {
  dim(ctx);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 58px sans-serif';
  ctx.fillText('STARFORGE', FIELD.width / 2, 190);
  ctx.fillStyle = COLORS.shard;
  ctx.fillText('SALVAGE', FIELD.width / 2, 252);
  ctx.fillStyle = COLORS.hud;
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText('Catch the falling star shards. Dodge the rocks and mines.', FIELD.width / 2, 296);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '15px sans-serif';
  ctx.fillText('A new wave every 30 seconds — the belt only gets faster.', FIELD.width / 2, 322);
  ctx.fillStyle = COLORS.hud;
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('MOVE  ← →  or  A / D  or  MOUSE', FIELD.width / 2, 372);
  ctx.fillText('PAUSE  P      MUTE  M', FIELD.width / 2, 398);
  ctx.fillStyle = COLORS.shield;
  ctx.fillText('S = shield   •   M = magnet   •   Gold shard = 50 pts', FIELD.width / 2, 428);
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('PRESS ENTER OR CLICK TO LAUNCH', FIELD.width / 2, 486);
  if (best > 0) {
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = '15px sans-serif';
    ctx.fillText(`BEST SALVAGE ${best}`, FIELD.width / 2, 522);
  }
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '13px sans-serif';
  ctx.fillText('3 lives. A missed shard breaks your combo.', FIELD.width / 2, 560);
}

function drawPause(ctx) {
  dim(ctx);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.hud;
  ctx.font = 'bold 46px sans-serif';
  ctx.fillText('PAUSED', FIELD.width / 2, 300);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '17px sans-serif';
  ctx.fillText('Press P or click to keep flying', FIELD.width / 2, 340);
}

function drawGameOver(ctx, state, best) {
  dim(ctx);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.danger;
  ctx.font = 'bold 50px sans-serif';
  ctx.fillText('SALVAGE RUN OVER', FIELD.width / 2, 200);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '16px sans-serif';
  ctx.fillText(state.overReason === 'mine' ? 'A mine got the skiff.' : 'An asteroid got the skiff.', FIELD.width / 2, 236);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('FINAL SCORE', FIELD.width / 2, 300);
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText(String(state.score), FIELD.width / 2, 368);
  ctx.fillStyle = COLORS.hud;
  ctx.font = 'bold 18px sans-serif';
  const isBest = state.score >= best && state.score > 0;
  ctx.fillText(isBest ? 'NEW BEST SALVAGE!' : `BEST ${best}`, FIELD.width / 2, 408);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '15px sans-serif';
  ctx.fillText(`WAVE ${state.wave} REACHED`, FIELD.width / 2, 446);
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 21px sans-serif';
  ctx.fillText('PRESS ENTER OR CLICK TO FLY AGAIN', FIELD.width / 2, 500);
}

/** Draw one frame. `screen` is one of the SCREEN_* constants. */
export function drawGame(ctx, world, screen, best) {
  const state = world.state;
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }
  drawBackground(ctx, world);
  for (const e of state.entities) {
    if (!e.active) continue;
    if (e.kind === 'shard' || e.kind === 'gold') drawShard(ctx, e);
    else if (e.kind === 'asteroid') drawAsteroid(ctx, e);
    else if (e.kind === 'mine') drawMine(ctx, e, state.time);
    else drawPowerUp(ctx, e, state.time);
  }
  drawParticles(ctx, state);
  if (screen !== SCREEN_OVER) drawShip(ctx, state.ship, state.time);
  drawFloaters(ctx, state);
  ctx.restore();
  drawHud(ctx, state, best);
  if (screen === SCREEN_TITLE) drawTitle(ctx, state, best);
  else if (screen === SCREEN_PAUSE) drawPause(ctx);
  else if (screen === SCREEN_OVER) drawGameOver(ctx, state, best);
}
