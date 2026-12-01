// The screenshot scenes behind ?shot=day|night|start|end. Each one plays the real rules
// forward from a fresh world for a fixed stretch, steered by a simple autopilot (gather what
// is needed, build a campfire before dark, stay by the fire at night and swing at wolves),
// so each frame is what real play looks like and the same seed always gives the same frame.
import { FIELD, PLAYER, STEP, WORLD } from './config.js';
import { EVENT_OVER } from './world.js';
import { phaseAt } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const DAY_SECONDS = 45;
const END_LIMIT_SECONDS = 420;

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function nearest(list, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const item of list) {
    const d = distance(x, y, item.x, item.y);
    if (d < bestD) { bestD = d; best = item; }
  }
  return best;
}

function idleInput() {
  return { mx: 0, my: 0, gather: false, swing: false, buildFire: false, buildTrap: false, eat: false };
}

function toward(x, y, tx, ty) {
  const dx = tx - x;
  const dy = ty - y;
  const len = Math.hypot(dx, dy) || 1;
  return { mx: dx / len, my: dy / len };
}

/**
 * What the autopilot does this step: gather by day, guard the fire by night.
 * `reckless` walks into the wolves and never swings, for the end scene.
 */
function pilotInput(world, reckless) {
  const s = world.state;
  const p = s.player;
  const phase = phaseAt(s.time);
  const input = idleInput();

  if (s.inv.berry > 0 && p.hunger < 45 && !reckless) input.eat = true;

  const wolf = nearest(s.wolves, p.x, p.y);
  const wolfD = wolf ? distance(p.x, p.y, wolf.x, wolf.y) : Infinity;

  if (reckless) {
    if (wolf) {
      const t = toward(p.x, p.y, wolf.x, wolf.y);
      input.mx = t.mx;
      input.my = t.my;
    }
    return input;
  }

  if ((phase === 'night' || phase === 'dusk') && wolf && wolfD < PLAYER.swingRange + 48) {
    const t = toward(p.x, p.y, wolf.x, wolf.y);
    input.mx = t.mx;
    input.my = t.my;
    input.swing = true;
    return input;
  }

  if (s.fires.length === 0 && s.inv.wood >= 5 && s.inv.stone >= 3) {
    input.buildFire = true;
    return input;
  }

  if ((phase === 'night' || phase === 'dusk') && s.fires.length > 0) {
    const fire = s.fires[0];
    const fd = distance(p.x, p.y, fire.x, fire.y);
    if (fd > 130) {
      const t = toward(p.x, p.y, fire.x, fire.y);
      input.mx = t.mx;
      input.my = t.my;
      return input;
    }
    if (wolf && wolfD < 130) {
      // Step back from the wolf, staying by the fire.
      const t = toward(wolf.x, wolf.y, p.x, p.y);
      input.mx = t.mx * 0.6;
      input.my = t.my * 0.6;
      return input;
    }
    return input;
  }

  if (s.traps.length === 0 && s.fires.length > 0 && s.inv.wood >= 4) {
    input.buildTrap = true;
    return input;
  }

  // Day gathering: wood first until a fire is affordable, then stone, then berries.
  // Once the camp is stocked, stop felling and stand in the clearing.
  if (s.fires.length > 0 && s.inv.wood >= 12 && s.inv.berry >= 4 && s.inv.stone >= 3) {
    const bush = nearest(s.bushes, p.x, p.y);
    if (bush && distance(p.x, p.y, bush.x, bush.y) > 120) {
      const t = toward(p.x, p.y, bush.x, bush.y);
      input.mx = t.mx;
      input.my = t.my;
    }
    return input;
  }
  let target = null;
  let kind = null;
  if (s.fires.length === 0 && s.inv.wood < 5) { target = nearest(s.trees, p.x, p.y); kind = 'tree'; }
  else if (s.fires.length === 0 && s.inv.stone < 3) { target = nearest(s.rocks, p.x, p.y); kind = 'rock'; }
  else if (s.inv.berry < 2) { target = nearest(s.bushes, p.x, p.y); kind = 'bush'; }
  else { target = nearest(s.trees, p.x, p.y); kind = 'tree'; }
  if (!target) return input;
  const d = distance(p.x, p.y, target.x, target.y);
  if (d < PLAYER.gatherRange - 6) {
    input.gather = true;
  } else {
    const t = toward(p.x, p.y, target.x, target.y);
    input.mx = t.mx;
    input.my = t.my;
  }
  return input;
}

function simulate(world, seconds, reckless) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const events = world.step(STEP, pilotInput(world, reckless), false);
    if (events & EVENT_OVER) return true;
  }
  return world.state.over;
}

/** Is any wolf inside the frame the camera would show? */
function wolfInView(world) {
  const s = world.state;
  const p = s.player;
  const camX = Math.min(Math.max(p.x - FIELD.width / 2, 0), WORLD.width - FIELD.width);
  const camY = Math.min(Math.max(p.y - FIELD.height / 2, 0), WORLD.height - FIELD.height);
  return s.wolves.some((w) => {
    const sx = w.x - camX;
    const sy = w.y - camY;
    return sx > 60 && sx < FIELD.width - 60 && sy > 60 && sy < FIELD.height - 60;
  });
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * Any other name stages the title screen.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'day') {
    simulate(world, DAY_SECONDS, false);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'night') {
    simulate(world, 100, false);
    // Keep going a few seconds at a time until a wolf is actually on screen:
    // the threat has to be visible, not just somewhere in the dark.
    for (let t = 100; t < 140; t += 1) {
      if (world.state.over) break;
      if (wolfInView(world)) break;
      simulate(world, 1, false);
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    // Gather by day, then walk into the pack at night until it ends.
    const steps = Math.floor(END_LIMIT_SECONDS / STEP);
    for (let i = 0; i < steps; i += 1) {
      const phase = phaseAt(world.state.time);
      const reckless = phase === 'night' || phase === 'dusk';
      const events = world.step(STEP, pilotInput(world, reckless), false);
      if (events & EVENT_OVER) break;
    }
    return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY };
  }
  // Title: let the clearing drift for a while, then show the title over it.
  for (let i = 0; i < Math.floor(20 / STEP); i += 1) {
    world.step(STEP, idleInput(), true);
  }
  // A fresh day for the title backdrop.
  world.state.time = 8;
  return { screen: SCREEN_TITLE };
}
