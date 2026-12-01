// Wildroot boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer paints what
// is there. The game moves between four screens: title, play, paused and game over.
// Mouse clicks work too: click to start, click a berry in the inventory to eat it.
//
// ?seed=N fixes the world. ?shot=day|night|start|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_HIT, EVENT_OVER } from './world.js';
import {
  ACTION_CONFIRM,
  ACTION_BUILD_FIRE,
  ACTION_BUILD_TRAP,
  ACTION_EAT,
  ACTION_GATHER,
  ACTION_PAUSE,
  ACTION_SWING,
  createInput,
} from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, 0);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  /** One-shot actions pressed this frame; the first simulation step consumes them. */
  let frameActions = 0;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Gather by day, build a fire before dark.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.day > best) {
      best = world.state.day;
      saveBest(best);
    }
    announce(`Game over. You survived ${world.state.day} days. Score ${world.state.score}.`);
  }

  function eatBerry() {
    world.step(0, { mx: 0, my: 0, gather: false, swing: false, buildFire: false, buildTrap: false, eat: true }, false);
  }

  function berrySlotHit(click) {
    if (!click) return false;
    const slotW = 92;
    const totalW = 5 * slotW + 4 * 8;
    const sx = (1280 - totalW) / 2;
    const sy = 720 - 64;
    const berryX = sx + 2 * (slotW + 8);
    return click.x >= berryX && click.x <= berryX + slotW && click.y >= sy && click.y <= sy + 50;
  }

  function handleActions() {
    frameActions = input.takeActions();
    const click = input.takeClick();
    if (click && screen === SCREEN_PLAY && berrySlotHit(click)) {
      eatBerry();
      return;
    }
    if (frameActions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (frameActions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (frameActions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    } else if (click && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
    }
    if ((frameActions & ACTION_EAT) && screen === SCREEN_PLAY) eatBerry();
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { mx: 0, my: 0, gather: false, swing: false, buildFire: false, buildTrap: false, eat: false }, true);
      return;
    }
    const dir = input.direction();
    const actions = frameActions;
    frameActions = 0;
    const events = world.step(STEP, {
      mx: dir.mx,
      my: dir.my,
      gather: Boolean(actions & ACTION_GATHER),
      swing: Boolean(actions & ACTION_SWING),
      buildFire: Boolean(actions & ACTION_BUILD_FIRE),
      buildTrap: Boolean(actions & ACTION_BUILD_TRAP),
      eat: false,
    }, false);
    if (events & EVENT_OVER) endGame();
    else if (events & EVENT_HIT) announce(`Bitten! Health ${Math.ceil(world.state.player.health)}.`);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Wildroot. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
