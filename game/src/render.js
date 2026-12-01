// Wildroot's renderer: paints the world, the day-night light, the HUD and the screens
// onto a 1280x720 logical canvas scaled to the window.
import { DAY_LENGTH, DAY_PHASES, FIELD, FIRE, PALETTE, PLAYER, WORLD } from './config.js';
import { darknessAt, phaseAt } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** Linear interpolation between two numbers. */
function lerp(a, b, t) {
  return a + (b - a) * t;
}

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixColor(a, b, t) {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  return `rgb(${Math.round(lerp(ca[0], cb[0], t))}, ${Math.round(lerp(ca[1], cb[1], t))}, ${Math.round(lerp(ca[2], cb[2], t))})`;
}

/** Create the renderer for a canvas. */
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const dark = document.createElement('canvas');
  dark.width = FIELD.width;
  dark.height = FIELD.height;
  const dctx = dark.getContext('2d');

  function fitCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(canvas.clientWidth * dpr);
    canvas.height = Math.floor(canvas.clientHeight * dpr);
  }

  function camera(state) {
    const p = state.player;
    const x = Math.min(Math.max(p.x - FIELD.width / 2, 0), WORLD.width - FIELD.width);
    const y = Math.min(Math.max(p.y - FIELD.height / 2, 0), WORLD.height - FIELD.height);
    return { x, y };
  }

  function drawGround(state, cam, darkLevel) {
    ctx.fillStyle = mixColor(PALETTE.grassDay, PALETTE.grassNight, darkLevel * 0.85);
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Dirt clearings.
    ctx.fillStyle = mixColor(PALETTE.dirt, PALETTE.dirtNight, darkLevel * 0.85);
    for (let i = 0; i < 7; i += 1) {
      const cx = ((i * 397) % WORLD.width) - cam.x;
      const cy = ((i * 631) % WORLD.height) - cam.y;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 150 + (i % 3) * 40, 90 + (i % 2) * 30, (i % 5) * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Flowers and grass tufts.
    for (const f of state.flowers) {
      const x = f.x - cam.x;
      const y = f.y - cam.y;
      if (x < -10 || x > FIELD.width + 10 || y < -10 || y > FIELD.height + 10) continue;
      ctx.fillStyle = f.color;
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(40, 90, 40, 0.6)';
    ctx.lineWidth = 2;
    for (const t of state.tufts) {
      const x = t.x - cam.x;
      const y = t.y - cam.y;
      if (x < -10 || x > FIELD.width + 10 || y < -10 || y > FIELD.height + 10) continue;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + t.lean * 10, y - 9);
      ctx.moveTo(x + 4, y);
      ctx.lineTo(x + 4 + t.lean * 10, y - 7);
      ctx.stroke();
    }
  }

  function drawTree(t, cam, time) {
    const x = t.x - cam.x;
    const y = t.y - cam.y;
    if (x < -80 || x > FIELD.width + 80 || y < -120 || y > FIELD.height + 80) return;
    const sway = Math.sin(time * 0.8 + t.sway) * 3;
    const s = t.size;
    ctx.fillStyle = PALETTE.treeTrunk;
    ctx.fillRect(x - 5 * s, y - 18 * s, 10 * s, 20 * s);
    ctx.fillStyle = PALETTE.treeTop;
    for (let layer = 0; layer < 3; layer += 1) {
      const w = (46 - layer * 12) * s;
      const h = 34 * s;
      const ty = y - 16 * s - layer * 24 * s;
      ctx.beginPath();
      ctx.moveTo(x + sway * (layer + 1) * 0.4 - w / 2, ty);
      ctx.lineTo(x + sway * (layer + 1) * 0.4, ty - h);
      ctx.lineTo(x + sway * (layer + 1) * 0.4 + w / 2, ty);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawBush(b, cam) {
    const x = b.x - cam.x;
    const y = b.y - cam.y;
    if (x < -60 || x > FIELD.width + 60 || y < -60 || y > FIELD.height + 60) return;
    ctx.fillStyle = PALETTE.bush;
    for (const [dx, dy, r] of [[-12, 2, 14], [10, 4, 13], [0, -8, 15]]) {
      ctx.beginPath();
      ctx.arc(x + dx * b.size, y + dy * b.size, r * b.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.berry;
    for (let i = 0; i < b.charges; i += 1) {
      const bx = x + (i - 1) * 11 * b.size;
      const by = y - 6 * b.size + (i % 2) * 7;
      ctx.beginPath();
      ctx.arc(bx, by, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawRock(r, cam) {
    const x = r.x - cam.x;
    const y = r.y - cam.y;
    if (x < -50 || x > FIELD.width + 50 || y < -50 || y > FIELD.height + 50) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(r.rot);
    ctx.fillStyle = PALETTE.rock;
    ctx.beginPath();
    ctx.moveTo(-18 * r.size, 8 * r.size);
    ctx.lineTo(-10 * r.size, -12 * r.size);
    ctx.lineTo(12 * r.size, -10 * r.size);
    ctx.lineTo(18 * r.size, 8 * r.size);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.rockDark;
    ctx.beginPath();
    ctx.moveTo(-8 * r.size, 8 * r.size);
    ctx.lineTo(-2 * r.size, -6 * r.size);
    ctx.lineTo(10 * r.size, 6 * r.size);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawFire(f, cam, time) {
    const x = f.x - cam.x;
    const y = f.y - cam.y;
    if (x < -260 || x > FIELD.width + 260 || y < -260 || y > FIELD.height + 260) return;
    const glow = ctx.createRadialGradient(x, y, 10, x, y, FIRE.lightRadius);
    glow.addColorStop(0, PALETTE.fireGlow);
    glow.addColorStop(1, 'rgba(255, 140, 40, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - FIRE.lightRadius, y - FIRE.lightRadius, FIRE.lightRadius * 2, FIRE.lightRadius * 2);
    // Stone ring.
    ctx.fillStyle = PALETTE.rockDark;
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * 20, y + Math.sin(a) * 20, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Logs.
    ctx.strokeStyle = PALETTE.treeTrunk;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x - 12, y + 6);
    ctx.lineTo(x + 12, y - 4);
    ctx.moveTo(x + 12, y + 6);
    ctx.lineTo(x - 12, y - 4);
    ctx.stroke();
    // Flame, flickering with time.
    const flick = Math.sin(time * 9) * 3 + Math.sin(time * 23) * 2;
    const flame = (color, w, h) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x - w / 2, y + 4);
      ctx.quadraticCurveTo(x - w / 2, y - h * 0.5, x + flick * 0.3, y - h);
      ctx.quadraticCurveTo(x + w / 2, y - h * 0.5, x + w / 2, y + 4);
      ctx.closePath();
      ctx.fill();
    };
    flame(PALETTE.fireOuter, 22, 30 + flick);
    flame(PALETTE.fireMid, 15, 22 + flick * 0.7);
    flame(PALETTE.fireCore, 8, 14 + flick * 0.5);
  }

  function drawTrap(t, cam) {
    const x = t.x - cam.x;
    const y = t.y - cam.y;
    if (x < -50 || x > FIELD.width + 50 || y < -50 || y > FIELD.height + 50) return;
    ctx.strokeStyle = PALETTE.trapWood;
    ctx.lineWidth = 4;
    ctx.strokeRect(x - 16, y - 12, 32, 24);
    ctx.fillStyle = PALETTE.trapSpike;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x + i * 10 - 4, y + 8);
      ctx.lineTo(x + i * 10, y - 10);
      ctx.lineTo(x + i * 10 + 4, y + 8);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawWolf(w, cam, time, darkLevel) {
    const x = w.x - cam.x;
    const y = w.y - cam.y;
    if (x < -60 || x > FIELD.width + 60 || y < -60 || y > FIELD.height + 60) return;
    const run = Math.sin(time * 10 + w.seed) * 4;
    ctx.fillStyle = PALETTE.wolf;
    ctx.beginPath();
    ctx.ellipse(x, y, 24, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    // Head toward the player: wolves always face their prey.
    ctx.beginPath();
    ctx.arc(x + 20, y - 4, 10, 0, Math.PI * 2);
    ctx.fill();
    // Ears.
    ctx.beginPath();
    ctx.moveTo(x + 14, y - 12);
    ctx.lineTo(x + 18, y - 20);
    ctx.lineTo(x + 22, y - 12);
    ctx.closePath();
    ctx.fill();
    // Tail.
    ctx.beginPath();
    ctx.moveTo(x - 22, y - 2);
    ctx.quadraticCurveTo(x - 34, y - 8 + run, x - 30, y + 6);
    ctx.lineTo(x - 22, y + 4);
    ctx.closePath();
    ctx.fill();
    // Legs.
    ctx.strokeStyle = PALETTE.wolf;
    ctx.lineWidth = 4;
    for (const lx of [-12, 10]) {
      ctx.beginPath();
      ctx.moveTo(x + lx, y + 8);
      ctx.lineTo(x + lx + run * 0.4, y + 16);
      ctx.stroke();
    }
    // Eyes glow in the dark.
    ctx.fillStyle = darkLevel > 0.3 ? PALETTE.wolfEye : '#7a1a12';
    ctx.beginPath();
    ctx.arc(x + 24, y - 7, 2.5, 0, Math.PI * 2);
    ctx.arc(x + 24, y - 1, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPlayer(p, cam, time) {
    const x = p.x - cam.x;
    const y = p.y - cam.y;
    const bob = p.moving ? Math.sin(time * 12) * 2 : Math.sin(time * 2) * 1;
    const blink = p.invulnerable > 0 && Math.floor(time * 12) % 2 === 0;
    if (blink) ctx.globalAlpha = 0.45;
    // Shadow.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.beginPath();
    ctx.ellipse(x, y + 14, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Cloak.
    ctx.fillStyle = PALETTE.playerCloak;
    ctx.beginPath();
    ctx.arc(x, y + bob * 0.4, PLAYER.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.playerHood;
    ctx.beginPath();
    ctx.arc(x, y - 4 + bob * 0.4, 10, 0, Math.PI * 2);
    ctx.fill();
    // Face toward the facing direction.
    const fx = Math.cos(p.facing);
    const fy = Math.sin(p.facing);
    ctx.fillStyle = PALETTE.playerSkin;
    ctx.beginPath();
    ctx.arc(x + fx * 4, y - 4 + fy * 4 + bob * 0.4, 6, 0, Math.PI * 2);
    ctx.fill();
    // Axe: held out while swinging.
    if (p.swing > 0) {
      const ang = p.facing + (0.3 - p.swing) * 6;
      const ax = x + Math.cos(ang) * 26;
      const ay = y + Math.sin(ang) * 26;
      ctx.strokeStyle = '#8a6b46';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(p.facing) * 10, y + Math.sin(p.facing) * 10);
      ctx.lineTo(ax, ay);
      ctx.stroke();
      ctx.fillStyle = '#cfd2d8';
      ctx.beginPath();
      ctx.arc(ax, ay, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawNight(state, cam, darkLevel, time) {
    if (darkLevel <= 0.01) return;
    dctx.clearRect(0, 0, FIELD.width, FIELD.height);
    dctx.fillStyle = `rgba(8, 12, 32, ${darkLevel * 0.82})`;
    dctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Punch light holes around the player and each campfire.
    dctx.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r, strength) => {
      const g = dctx.createRadialGradient(x, y, r * 0.15, x, y, r);
      g.addColorStop(0, `rgba(0, 0, 0, ${strength})`);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      dctx.fillStyle = g;
      dctx.beginPath();
      dctx.arc(x, y, r, 0, Math.PI * 2);
      dctx.fill();
    };
    const p = state.player;
    hole(p.x - cam.x, p.y - cam.y, 150, 0.9);
    for (const f of state.fires) hole(f.x - cam.x, f.y - cam.y, FIRE.lightRadius, 0.95);
    dctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(dark, 0, 0);
    // Stars and the moon.
    if (darkLevel > 0.3) {
      ctx.fillStyle = PALETTE.star;
      for (let i = 0; i < 70; i += 1) {
        const sx = (i * 173 + 41) % FIELD.width;
        const sy = (i * 269 + 13) % 300;
        const tw = 0.4 + 0.6 * Math.abs(Math.sin(time * 0.7 + i));
        ctx.globalAlpha = tw * darkLevel;
        ctx.fillRect(sx, sy, 2, 2);
      }
      ctx.globalAlpha = darkLevel;
      ctx.fillStyle = PALETTE.moon;
      ctx.beginPath();
      ctx.arc(FIELD.width - 110, 74, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(200, 190, 160, 0.5)';
      ctx.beginPath();
      ctx.arc(FIELD.width - 118, 68, 5, 0, Math.PI * 2);
      ctx.arc(FIELD.width - 102, 82, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      // Fireflies drift near the player.
      ctx.fillStyle = '#d8f79a';
      for (let i = 0; i < 12; i += 1) {
        const fx = ((i * 211 + Math.sin(time * 0.4 + i * 2) * 60) % FIELD.width + FIELD.width) % FIELD.width;
        const fy = ((i * 137 + Math.cos(time * 0.3 + i) * 40) % 420 + 420) % 420 + 120;
        ctx.globalAlpha = (0.4 + 0.6 * Math.abs(Math.sin(time * 1.3 + i * 3))) * darkLevel;
        ctx.beginPath();
        ctx.arc(fx, fy, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  function bar(x, y, w, h, ratio, color, label) {
    ctx.fillStyle = PALETTE.barBack;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x + 2, y + 2, Math.max(0, (w - 4) * Math.min(1, Math.max(0, ratio))), h - 4);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 13px ' + "'system-ui', sans-serif";
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 8, y + h / 2 + 0.5);
  }

  function drawHud(state, screen) {
    const p = state.player;
    const phase = phaseAt(state.time);
    ctx.textBaseline = 'middle';
    // Top-left panel: day, clock, health, hunger.
    ctx.fillStyle = PALETTE.hudPanel;
    ctx.beginPath();
    ctx.roundRect(14, 14, 300, 108, 10);
    ctx.fill();
    const icon = phase === 'day' ? '☀' : phase === 'night' ? '☾' : '◐';
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 20px ' + "'system-ui', sans-serif";
    ctx.textAlign = 'left';
    ctx.fillText(`${icon}  Day ${state.day}`, 28, 36);
    // Day progress: sun arc across the bar.
    const progress = state.time / DAY_LENGTH;
    ctx.fillStyle = PALETTE.barBack;
    ctx.fillRect(28, 52, 272, 8);
    ctx.fillStyle = phase === 'night' ? '#7a86c9' : '#f2c94c';
    ctx.fillRect(28, 52, 272 * progress, 8);
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = '13px ' + "'system-ui', sans-serif";
    ctx.fillText(phase === 'day' ? 'Daylight — gather and build' : phase === 'dusk' ? 'Dusk — get to your fire' : phase === 'night' ? 'Night — the wolves hunt' : 'Dawn — you survived', 28, 70);
    bar(28, 82, 272, 16, p.health / PLAYER.maxHealth, PALETTE.health, `♥ ${Math.ceil(p.health)}`);
    bar(28, 102, 272, 16, p.hunger / PLAYER.maxHunger, PALETTE.hunger, `🍖 ${Math.ceil(p.hunger)}`);
    // Top-right panel: score and kills.
    ctx.fillStyle = PALETTE.hudPanel;
    ctx.beginPath();
    ctx.roundRect(FIELD.width - 214, 14, 200, 64, 10);
    ctx.fill();
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 20px ' + "'system-ui', sans-serif";
    ctx.textAlign = 'right';
    ctx.fillText(`Score ${state.score}`, FIELD.width - 28, 36);
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = '14px ' + "'system-ui', sans-serif";
    ctx.fillText(`Wolves driven off: ${state.kills}`, FIELD.width - 28, 60);
    // Bottom inventory.
    const slots = [
      { label: 'Wood', value: state.inv.wood, kind: 'wood' },
      { label: 'Stone', value: state.inv.stone, kind: 'stone' },
      { label: 'Berry', value: state.inv.berry, kind: 'berry' },
      { label: 'Fire', value: state.inv.fires, kind: 'fire' },
      { label: 'Trap', value: state.inv.traps, kind: 'trap' },
    ];
    const slotW = 92;
    const totalW = slots.length * slotW + (slots.length - 1) * 8;
    let sx = (FIELD.width - totalW) / 2;
    const sy = FIELD.height - 64;
    ctx.textAlign = 'center';
    for (const slot of slots) {
      ctx.fillStyle = PALETTE.hudPanel;
      ctx.beginPath();
      ctx.roundRect(sx, sy, slotW, 50, 8);
      ctx.fill();
      drawSlotIcon(slot.kind, sx + slotW / 2, sy + 17);
      ctx.fillStyle = PALETTE.hudText;
      ctx.font = 'bold 15px ' + "'system-ui', sans-serif";
      ctx.fillText(`${slot.label} ×${slot.value}`, sx + slotW / 2, sy + 40);
      sx += slotW + 8;
    }
    // Hints.
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = '13px ' + "'system-ui', sans-serif";
    ctx.textAlign = 'center';
    ctx.fillText('WASD move · E gather · Space swing axe · B campfire (5 wood + 3 stone) · T trap (4 wood) · 1 eat berry · P pause', FIELD.width / 2, FIELD.height - 10);
    // Toasts.
    ctx.font = 'bold 15px ' + "'system-ui', sans-serif";
    let ty = FIELD.height - 110;
    for (const t of state.toasts) {
      ctx.globalAlpha = Math.min(1, t.life);
      ctx.fillStyle = PALETTE.hudText;
      ctx.fillText(t.text, FIELD.width / 2, ty);
      ty -= 22;
    }
    ctx.globalAlpha = 1;
    if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(8, 10, 8, 0.6)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      ctx.fillStyle = PALETTE.hudText;
      ctx.font = 'bold 44px ' + "'system-ui', sans-serif";
      ctx.fillText('Paused', FIELD.width / 2, FIELD.height / 2 - 10);
      ctx.font = '18px ' + "'system-ui', sans-serif";
      ctx.fillText('Press P or Space to keep surviving', FIELD.width / 2, FIELD.height / 2 + 30);
    }
  }

  function drawSlotIcon(kind, x, y) {
    if (kind === 'wood') {
      ctx.fillStyle = '#8a6b46';
      ctx.fillRect(x - 11, y - 5, 22, 10);
      ctx.fillStyle = '#c9a06a';
      ctx.beginPath();
      ctx.arc(x + 11, y, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'stone') {
      ctx.fillStyle = PALETTE.rock;
      ctx.beginPath();
      ctx.moveTo(x - 10, y + 5);
      ctx.lineTo(x - 4, y - 7);
      ctx.lineTo(x + 8, y - 5);
      ctx.lineTo(x + 11, y + 5);
      ctx.closePath();
      ctx.fill();
    } else if (kind === 'berry') {
      ctx.fillStyle = PALETTE.berry;
      ctx.beginPath();
      ctx.arc(x - 5, y + 2, 5, 0, Math.PI * 2);
      ctx.arc(x + 5, y + 2, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#3f7a34';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y - 2);
      ctx.lineTo(x + 4, y - 8);
      ctx.stroke();
    } else if (kind === 'fire') {
      ctx.fillStyle = PALETTE.fireMid;
      ctx.beginPath();
      ctx.moveTo(x - 7, y + 6);
      ctx.quadraticCurveTo(x - 7, y - 6, x, y - 10);
      ctx.quadraticCurveTo(x + 7, y - 6, x + 7, y + 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = PALETTE.fireCore;
      ctx.beginPath();
      ctx.arc(x, y + 3, 4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = PALETTE.trapWood;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - 9, y - 6);
      ctx.lineTo(x + 9, y + 6);
      ctx.moveTo(x + 9, y - 6);
      ctx.lineTo(x - 9, y + 6);
      ctx.stroke();
      ctx.fillStyle = PALETTE.trapSpike;
      ctx.beginPath();
      ctx.moveTo(x - 2, y + 8);
      ctx.lineTo(x, y - 4);
      ctx.lineTo(x + 2, y + 8);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(8, 12, 20, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.title;
    ctx.font = 'bold 88px ' + "'system-ui', sans-serif";
    ctx.fillText('WILDROOT', FIELD.width / 2, 210);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '26px ' + "'system-ui', sans-serif";
    ctx.fillText('Survive the Long Night', FIELD.width / 2, 256);
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = '17px ' + "'system-ui', sans-serif";
    const lines = [
      'Gather wood, stone and berries by day. Build a campfire before dark.',
      'When night falls the wolves come — your fire keeps them back, your axe keeps them off.',
      'Eat berries to stay fed. Survive as many days as you can.',
      '',
      'WASD move · E gather · Space swing · B campfire · T trap · 1 eat berry · Click to start',
    ];
    lines.forEach((line, i) => ctx.fillText(line, FIELD.width / 2, 320 + i * 28));
    ctx.fillStyle = PALETTE.fireCore;
    ctx.font = 'bold 22px ' + "'system-ui', sans-serif";
    ctx.fillText('Click or press Space to start', FIELD.width / 2, 540);
    if (best > 0) {
      ctx.fillStyle = PALETTE.hudMuted;
      ctx.font = '16px ' + "'system-ui', sans-serif";
      ctx.fillText(`Best: ${best} days`, FIELD.width / 2, 576);
    }
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(10, 6, 8, 0.66)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff9a8a';
    ctx.font = 'bold 58px ' + "'system-ui', sans-serif";
    ctx.fillText('The night took you…', FIELD.width / 2, 250);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '24px ' + "'system-ui', sans-serif";
    ctx.fillText(`You survived ${state.day} ${state.day === 1 ? 'day' : 'days'} — score ${state.score}`, FIELD.width / 2, 310);
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = '17px ' + "'system-ui', sans-serif";
    ctx.fillText(`Wolves driven off: ${state.kills} · Wood gathered: ${state.gathered.wood} · Campfires built: ${state.inv.fires}`, FIELD.width / 2, 348);
    if (best > 0) ctx.fillText(`Best: ${best} days`, FIELD.width / 2, 380);
    ctx.fillStyle = PALETTE.fireCore;
    ctx.font = 'bold 22px ' + "'system-ui', sans-serif";
    ctx.fillText('Press Space or click to try again', FIELD.width / 2, 450);
  }

  return {
    draw(state, screen, best) {
      fitCanvas();
      const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
      ctx.setTransform(scale, 0, 0, scale, (canvas.width - FIELD.width * scale) / 2, (canvas.height - FIELD.height * scale) / 2);
      const cam = camera(state);
      const darkLevel = darknessAt(state.time);
      const time = state.elapsed;
      drawGround(state, cam, darkLevel);
      const depth = [
        ...state.trees.map((o) => ({ y: o.y, draw: () => drawTree(o, cam, time) })),
        ...state.bushes.map((o) => ({ y: o.y, draw: () => drawBush(o, cam) })),
        ...state.rocks.map((o) => ({ y: o.y, draw: () => drawRock(o, cam) })),
        ...state.traps.map((o) => ({ y: o.y, draw: () => drawTrap(o, cam) })),
        ...state.fires.map((o) => ({ y: o.y, draw: () => drawFire(o, cam, time) })),
      ].sort((a, b) => a.y - b.y);
      for (const d of depth) d.draw();
      // The actors come after the scenery, so the forager and the wolves are never
      // hidden behind a bush or a tree: they are what the eye needs to find.
      const actors = [
        ...state.wolves.map((o) => ({ y: o.y, draw: () => drawWolf(o, cam, time, darkLevel) })),
        { y: state.player.y, draw: () => drawPlayer(state.player, cam, time) },
      ].sort((a, b) => a.y - b.y);
      for (const d of actors) d.draw();
      drawNight(state, cam, darkLevel, time);
      if (screen === SCREEN_TITLE) {
        drawTitle(state, best);
      } else if (screen === SCREEN_OVER) {
        drawHud(state, screen);
        drawOver(state, best);
      } else {
        drawHud(state, screen);
      }
    },
  };
}
