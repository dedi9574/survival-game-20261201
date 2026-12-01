// Wildroot's world: the forest, its resources, the wolves, the day-night clock and every
// rule that turns an input into a new state. Nothing here draws anything.
import {
  BUSH,
  COST,
  DAY_LENGTH,
  DAY_PHASES,
  FIRE,
  PLAYER,
  ROCK,
  SCORE,
  STEP,
  TRAP,
  TREE,
  WOLF,
  WORLD,
} from './config.js';
import { randomInt, randomRange } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_GATHER = 1;
export const EVENT_BUILT = 2;
export const EVENT_HIT = 4;
export const EVENT_KILL = 8;
export const EVENT_OVER = 16;
export const EVENT_DAY = 32;
export const EVENT_WOLVES = 64;

const SPAWN_CLEAR = 260;

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/** Where in the day-night cycle a clock time falls. */
export function phaseAt(time) {
  if (time < DAY_PHASES.day) return 'day';
  if (time < DAY_PHASES.dusk) return 'dusk';
  if (time < DAY_PHASES.night) return 'night';
  return 'dawn';
}

/** How dark the world is at a clock time, 0 for noon and 1 for deep night. */
export function darknessAt(time) {
  if (time < DAY_PHASES.day) return 0;
  if (time < DAY_PHASES.dusk) return (time - DAY_PHASES.day) / (DAY_PHASES.dusk - DAY_PHASES.day) * 0.55;
  if (time < DAY_PHASES.night) return 0.55 + ((time - DAY_PHASES.dusk) / (DAY_PHASES.night - DAY_PHASES.dusk)) * 0.45;
  return 1 - ((time - DAY_PHASES.night) / (DAY_PHASES.dawn - DAY_PHASES.night)) * 0.7;
}

function scatter(rng, count, margin, keepClear) {
  const points = [];
  let guard = 0;
  while (points.length < count && guard < count * 40) {
    guard += 1;
    const x = randomRange(rng, margin, WORLD.width - margin);
    const y = randomRange(rng, margin, WORLD.height - margin);
    if (keepClear && distance(x, y, WORLD.width / 2, WORLD.height / 2) < keepClear) continue;
    if (points.some((p) => distance(p.x, p.y, x, y) < 90)) continue;
    points.push({ x, y });
  }
  return points;
}

/** Build a fresh world from the generator. */
export function createWorld(rng) {
  const world = {
    rng,
    state: null,
    reset() {
      const trees = scatter(rng, TREE.count, 80, SPAWN_CLEAR).map((p) => ({
        ...p, hits: TREE.hits, sway: rng() * Math.PI * 2, size: randomRange(rng, 0.85, 1.25),
      }));
      const bushes = scatter(rng, BUSH.count, 80, SPAWN_CLEAR).map((p) => ({
        ...p, charges: BUSH.charges, size: randomRange(rng, 0.85, 1.2),
      }));
      const rocks = scatter(rng, ROCK.count, 80, SPAWN_CLEAR).map((p) => ({
        ...p, hits: ROCK.hits, size: randomRange(rng, 0.85, 1.25), rot: rng() * Math.PI,
      }));
      const flowers = scatter(rng, 40, 60, 0).map((p) => ({ ...p, color: rng() < 0.5 ? '#e8a0b4' : '#f2e394' }));
      const tufts = scatter(rng, 90, 40, 0).map((p) => ({ ...p, lean: randomRange(rng, -0.4, 0.4) }));
      world.state = {
        day: 1,
        time: 12,
        player: {
          x: WORLD.width / 2, y: WORLD.height / 2, facing: -Math.PI / 2,
          health: PLAYER.maxHealth, hunger: PLAYER.maxHunger,
          swing: 0, swingTimer: 0, invulnerable: 0, moving: false, chopTimer: 0,
        },
        inv: { wood: 0, stone: 0, berry: 0, fires: 0, traps: 0 },
        trees, bushes, rocks, flowers, tufts,
        wolves: [],
        fires: [],
        traps: [],
        toasts: [],
        score: 0,
        kills: 0,
        gathered: { wood: 0, stone: 0, berry: 0 },
        built: 0,
        lastWolfSpawn: -999,
        wolvesAnnounced: false,
        over: false,
        elapsed: 0,
      };
    },
    /** Advance the world one fixed step. `input` is {mx, my, gather, swing, buildFire, buildTrap, eat}. */
    step(dt, input, attract) {
      const s = world.state;
      if (s.over) return EVENT_OVER;
      let events = EVENT_NONE;
      s.elapsed += dt;
      const phase = phaseAt(s.time);

      // --- the clock ---
      s.time += dt;
      if (s.time >= DAY_LENGTH) {
        s.time -= DAY_LENGTH;
        s.day += 1;
        s.lastWolfSpawn = -999;
        s.wolvesAnnounced = false;
        s.bushes.forEach((b) => { b.charges = BUSH.charges; });
        // A few fresh saplings and stones each morning.
        for (let i = 0; i < 2; i += 1) {
          const p = scatter(rng, 1, 80, SPAWN_CLEAR)[0];
          if (p) s.trees.push({ ...p, hits: TREE.hits, sway: rng() * Math.PI * 2, size: randomRange(rng, 0.85, 1.25) });
        }
        events |= EVENT_DAY;
        world.toast(s, `Day ${s.day} — the forest wakes.`);
      }

      const p = s.player;
      if (attract) {
        // Title drift: the camera wanders the clearing, nothing drains, nothing hunts.
        p.x = WORLD.width / 2 + Math.sin(s.elapsed * 0.05) * 320;
        p.y = WORLD.height / 2 + Math.cos(s.elapsed * 0.04) * 200;
        p.facing = -Math.PI / 2 + Math.sin(s.elapsed * 0.05) * 0.4;
        return EVENT_NONE;
      }

      // --- movement ---
      const len = Math.hypot(input.mx, input.my);
      p.moving = len > 0.01;
      if (p.moving) {
        const nx = input.mx / len;
        const ny = input.my / len;
        p.x = clamp(p.x + nx * PLAYER.speed * dt, 40, WORLD.width - 40);
        p.y = clamp(p.y + ny * PLAYER.speed * dt, 40, WORLD.height - 40);
        p.facing = Math.atan2(ny, nx);
      }

      // --- timers ---
      p.swingTimer = Math.max(0, p.swingTimer - dt);
      p.invulnerable = Math.max(0, p.invulnerable - dt);
      p.swing = Math.max(0, p.swing - dt);
      p.chopTimer = Math.max(0, p.chopTimer - dt);

      // --- hunger and health ---
      s.player.hunger = Math.max(0, s.player.hunger - PLAYER.hungerDrain * dt);
      const nearFire = s.fires.some((f) => distance(p.x, p.y, f.x, f.y) < FIRE.lightRadius);
      if (s.player.hunger <= 0) {
        s.player.health -= PLAYER.starveDrain * dt;
      } else if (phase === 'day' && s.player.hunger > 40) {
        s.player.health = Math.min(PLAYER.maxHealth, s.player.health + PLAYER.dayRegen * dt);
      }
      if (nearFire) {
        s.player.health = Math.min(PLAYER.maxHealth, s.player.health + PLAYER.fireRegen * dt);
      }

      // --- eating ---
      if (input.eat && s.inv.berry > 0 && s.player.hunger < PLAYER.maxHunger) {
        s.inv.berry -= 1;
        s.player.hunger = Math.min(PLAYER.maxHunger, s.player.hunger + COST.berryHunger);
        world.toast(s, 'Ate a berry. (+30 hunger)');
      }

      // --- gathering: chop, pick, mine ---
      if (input.gather && p.chopTimer <= 0) {
        const hit = world.nearestResource(s, p.x, p.y);
        if (hit) {
          p.chopTimer = 0.4;
          p.swing = 0.3;
          p.facing = Math.atan2(hit.y - p.y, hit.x - p.x);
          if (hit.kind === 'tree') {
            hit.hits -= 1;
            s.inv.wood += TREE.woodPerHit;
            s.gathered.wood += TREE.woodPerHit;
            s.score += SCORE.perWood;
            world.toast(s, `+${TREE.woodPerHit} wood`);
            if (hit.hits <= 0) {
              s.trees.splice(s.trees.indexOf(hit), 1);
              s.inv.wood += TREE.bonusWood;
              s.gathered.wood += TREE.bonusWood;
              s.score += SCORE.perWood * TREE.bonusWood;
              world.toast(s, `Tree felled! +${TREE.bonusWood} wood`);
            }
            events |= EVENT_GATHER;
          } else if (hit.kind === 'bush') {
            hit.charges -= 1;
            s.inv.berry += BUSH.berriesPerGather;
            s.gathered.berry += BUSH.berriesPerGather;
            s.score += SCORE.perBerry * BUSH.berriesPerGather;
            world.toast(s, `+${BUSH.berriesPerGather} berries`);
            if (hit.charges <= 0) s.bushes.splice(s.bushes.indexOf(hit), 1);
            events |= EVENT_GATHER;
          } else {
            hit.hits -= 1;
            s.inv.stone += ROCK.stonePerHit;
            s.gathered.stone += ROCK.stonePerHit;
            s.score += SCORE.perStone;
            world.toast(s, `+${ROCK.stonePerHit} stone`);
            if (hit.hits <= 0) s.rocks.splice(s.rocks.indexOf(hit), 1);
            events |= EVENT_GATHER;
          }
        }
      }

      // --- axe swing: hurts wolves and chops the nearest tree in reach ---
      if (input.swing && p.swingTimer <= 0) {
        p.swingTimer = PLAYER.swingCooldown;
        p.swing = 0.3;
        let struck = false;
        for (const w of [...s.wolves]) {
          const d = distance(p.x, p.y, w.x, w.y);
          if (d < PLAYER.swingRange + WOLF.radius) {
            const angle = Math.atan2(w.y - p.y, w.x - p.x);
            let diff = Math.abs(angle - p.facing);
            if (diff > Math.PI) diff = Math.PI * 2 - diff;
            // Point blank, the axe connects whatever way the forager faces.
            if (d < 50 || diff < 1.2) {
              w.hp -= PLAYER.swingDamage;
              struck = true;
              if (w.hp <= 0) {
                s.wolves.splice(s.wolves.indexOf(w), 1);
                s.kills += 1;
                s.score += SCORE.perKill;
                world.toast(s, 'Wolf driven off! (+15)');
                events |= EVENT_KILL;
              }
            }
          }
        }
        if (!struck) {
          const tree = s.trees.find((t) => distance(p.x, p.y, t.x, t.y) < PLAYER.swingRange + 20);
          if (tree) {
            tree.hits -= 1;
            s.inv.wood += TREE.woodPerHit;
            s.gathered.wood += TREE.woodPerHit;
            s.score += SCORE.perWood;
            if (tree.hits <= 0) {
              s.trees.splice(s.trees.indexOf(tree), 1);
              s.inv.wood += TREE.bonusWood;
              s.gathered.wood += TREE.bonusWood;
              s.score += SCORE.perWood * TREE.bonusWood;
            }
            events |= EVENT_GATHER;
          }
        }
      }

      // --- building ---
      if (input.buildFire && s.inv.wood >= COST.campfireWood && s.inv.stone >= COST.campfireStone) {
        s.inv.wood -= COST.campfireWood;
        s.inv.stone -= COST.campfireStone;
        const fx = p.x + Math.cos(p.facing) * 46;
        const fy = p.y + Math.sin(p.facing) * 46;
        s.fires.push({ x: clamp(fx, 60, WORLD.width - 60), y: clamp(fy, 60, WORLD.height - 60), born: s.elapsed });
        s.inv.fires += 1;
        s.built += 1;
        s.score += SCORE.perBuilt;
        world.toast(s, 'Campfire built! Wolves fear its light.');
        events |= EVENT_BUILT;
      } else if (input.buildFire) {
        world.toast(s, `Campfire needs ${COST.campfireWood} wood and ${COST.campfireStone} stone.`);
      }
      if (input.buildTrap && s.inv.wood >= COST.trapWood) {
        s.inv.wood -= COST.trapWood;
        const tx = p.x + Math.cos(p.facing) * 46;
        const ty = p.y + Math.sin(p.facing) * 46;
        s.traps.push({ x: clamp(tx, 60, WORLD.width - 60), y: clamp(ty, 60, WORLD.height - 60) });
        s.inv.traps += 1;
        s.built += 1;
        s.score += SCORE.perBuilt;
        world.toast(s, 'Spike trap set!');
        events |= EVENT_BUILT;
      } else if (input.buildTrap) {
        world.toast(s, `A trap needs ${COST.trapWood} wood.`);
      }

      // --- wolves: a slow trickle all night, up to a few at once, hunt, fear fire, bite ---
      if (phase === 'night' || phase === 'dusk') {
        const cap = Math.min(WOLF.baseNight + (s.day - 1) * WOLF.perDay, WOLF.maxNight);
        const interval = Math.max(4, WOLF.spawnInterval - (s.day - 1));
        if (s.wolves.length < cap && s.elapsed - s.lastWolfSpawn >= interval) {
          const edge = randomInt(rng, 0, 3);
          const wx = edge === 0 ? 60 : edge === 1 ? WORLD.width - 60 : randomRange(rng, 60, WORLD.width - 60);
          const wy = edge === 2 ? 60 : edge === 3 ? WORLD.height - 60 : randomRange(rng, 60, WORLD.height - 60);
          if (distance(wx, wy, p.x, p.y) > 500) {
            s.wolves.push({ x: wx, y: wy, hp: WOLF.hp, biteTimer: 0, retreat: 0, seed: rng() * Math.PI * 2 });
            s.lastWolfSpawn = s.elapsed;
            if (!s.wolvesAnnounced) {
              s.wolvesAnnounced = true;
              world.toast(s, 'Eyes in the dark — wolves are near!');
              events |= EVENT_WOLVES;
            }
          }
        }
      } else if (phase === 'day' || phase === 'dawn') {
        // Dawn scatters the pack.
        if (s.wolves.length > 0) {
          s.wolves = [];
          s.score += SCORE.perDay;
          world.toast(s, `Survived the night! Day ${s.day} (+${SCORE.perDay})`);
        }
      }

      for (const w of [...s.wolves]) {
        w.biteTimer = Math.max(0, w.biteTimer - dt);
        w.retreat = Math.max(0, (w.retreat ?? 0) - dt);
        const d = distance(w.x, w.y, p.x, p.y);
        const fire = s.fires.find((f) => distance(w.x, w.y, f.x, f.y) < FIRE.wolfKeepOut);
        let tx = p.x;
        let ty = p.y;
        if (w.retreat > 0) {
          // A wolf that just bit darts back out of axe range before circling again.
          const a = Math.atan2(w.y - p.y, w.x - p.x);
          tx = w.x + Math.cos(a) * 200;
          ty = w.y + Math.sin(a) * 200;
        } else if (fire && d > 140) {
          // Circle the firelight's edge instead of charging in — until the forager
          // is close enough to lunge at, then test the fire with a dash in.
          const a = Math.atan2(w.y - fire.y, w.x - fire.x) + dt * 0.5;
          tx = fire.x + Math.cos(a) * (FIRE.wolfKeepOut + 10);
          ty = fire.y + Math.sin(a) * (FIRE.wolfKeepOut + 10);
        }
        const dx = tx - w.x;
        const dy = ty - w.y;
        const dl = Math.hypot(dx, dy) || 1;
        const speed = fire ? WOLF.speed * 0.55 : WOLF.speed;
        w.x = clamp(w.x + (dx / dl) * speed * dt, 30, WORLD.width - 30);
        w.y = clamp(w.y + (dy / dl) * speed * dt, 30, WORLD.height - 30);
        // Traps bite back.
        for (const t of [...s.traps]) {
          if (distance(w.x, w.y, t.x, t.y) < TRAP.radius) {
            s.traps.splice(s.traps.indexOf(t), 1);
            w.hp -= TRAP.damage;
            world.toast(s, 'A trap snaps shut!');
            if (w.hp <= 0) {
              s.wolves.splice(s.wolves.indexOf(w), 1);
              s.kills += 1;
              s.score += SCORE.perKill;
              events |= EVENT_KILL;
            }
            break;
          }
        }
        if (s.wolves.includes(w) && d < PLAYER.radius + WOLF.radius + 4 && w.biteTimer <= 0 && p.invulnerable <= 0) {
          w.biteTimer = WOLF.biteCooldown;
          w.retreat = 1.2;
          p.health -= WOLF.bite;
          p.invulnerable = PLAYER.invulnerable;
          world.toast(s, `Bitten! -${WOLF.bite} health`);
          events |= EVENT_HIT;
        }
      }

      // --- toasts fade ---
      for (const t of [...s.toasts]) {
        t.life -= dt;
        if (t.life <= 0) s.toasts.splice(s.toasts.indexOf(t), 1);
      }

      if (s.player.health <= 0) {
        s.player.health = 0;
        s.over = true;
        return events | EVENT_OVER;
      }
      return events;
    },
    /** The nearest gatherable resource inside reach, or null. */
    nearestResource(s, x, y) {
      let best = null;
      let bestD = PLAYER.gatherRange;
      const consider = (list, kind) => {
        for (const r of list) {
          const d = distance(x, y, r.x, r.y);
          // The resource itself carries its kind for the gather step below.
          if (d < bestD) { bestD = d; best = r; best.kind = kind; }
        }
      };
      consider(s.trees, 'tree');
      consider(s.bushes, 'bush');
      consider(s.rocks, 'rock');
      return best;
    },
    toast(s, text) {
      if (s.toasts.length > 4) s.toasts.shift();
      s.toasts.push({ text, life: 2.6 });
    },
  };
  world.reset();
  return world;
}
