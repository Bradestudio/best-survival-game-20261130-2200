// Emberhollow's rules and state, with no drawing and no browser in it: the forager, the
// clearing's trees, rocks and berry bushes, campfires and spike traps, the wolves that hunt
// at night, hunger and health, the day-night clock and the weather. step() advances one
// fixed step and returns what happened as bit flags, so the caller can react (sounds,
// announcements) without the world knowing about screens or sound. Nothing here allocates
// after createWorld returns, except the short-lived pickup and floating-text slots, which
// are pooled too.
import { BUILD, CYCLE, CYCLE_TOTAL, FIELD, FOOD, NODES, PLAYER, WOLF } from './config.js';
import { intBetween } from './random.js';

export const KIND_TREE = 0;
export const KIND_ROCK = 1;
export const KIND_BUSH = 2;

export const EVENT_GATHER = 1;
export const EVENT_EAT = 2;
export const EVENT_BUILD = 4;
export const EVENT_HURT = 8;
export const EVENT_WOLF_DOWN = 16;
export const EVENT_OVER = 32;
export const EVENT_DAWN = 64;
export const EVENT_DUSK = 128;
export const EVENT_HOWL = 256;

const MARGIN = 46;
const POND = { x: 1010, y: 560, rx: 130, ry: 62 };

function dist(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function createWorld(random) {
  const player = {
    x: FIELD.width / 2, y: FIELD.height / 2, radius: PLAYER.radius,
    facing: 1, swing: 0, swingAngle: 0, hurt: 0,
    health: PLAYER.maxHealth, hunger: PLAYER.maxHunger,
    moving: false, warm: false,
  };
  const inventory = { wood: 0, stone: 0, berry: 0, meat: 0 };
  const nodes = [];
  const fires = [];
  const spikes = [];
  const wolves = [];
  const pickups = [];
  const floats = [];
  const fireflies = [];
  const rain = [];
  for (let i = 0; i < 40; i += 1) {
    pickups.push({ active: false, kind: 'meat', x: 0, y: 0 });
    floats.push({ active: false, text: '', x: 0, y: 0, life: 0 });
  }
  for (let i = 0; i < 26; i += 1) fireflies.push({ x: 0, y: 0, phase: 0, speed: 0 });
  for (let i = 0; i < 90; i += 1) rain.push({ x: 0, y: 0, speed: 0 });

  const state = {
    player, inventory, nodes, fires, spikes, wolves, pickups, floats, fireflies, rain,
    time: 0, day: 1, phase: 'day', light: 1, raining: false, rainTimer: 26,
    gathered: 0, wolvesDown: 0, built: 0, score: 0, over: false,
  };

  function scatter(count, minGap) {
    const placed = [];
    let guard = 0;
    while (placed.length < count && guard < 4000) {
      guard += 1;
      const x = MARGIN + random() * (FIELD.width - MARGIN * 2);
      const y = 90 + random() * (FIELD.height - 90 - MARGIN);
      if (Math.abs(x - FIELD.width / 2) < 90 && Math.abs(y - FIELD.height / 2) < 90) continue;
      if (((x - POND.x) / POND.rx) ** 2 + ((y - POND.y) / POND.ry) ** 2 < 1.25) continue;
      let ok = true;
      for (const other of placed) {
        if (dist(x, y, other.x, other.y) < minGap) { ok = false; break; }
      }
      if (ok) placed.push({ x, y });
    }
    return placed;
  }

  function growNodes() {
    nodes.length = 0;
    for (const spot of scatter(NODES.tree.count, 74)) {
      nodes.push({ kind: KIND_TREE, x: spot.x, y: spot.y, left: NODES.tree.chops, max: NODES.tree.chops, sway: random() * 6.28 });
    }
    for (const spot of scatter(NODES.rock.count, 90)) {
      nodes.push({ kind: KIND_ROCK, x: spot.x, y: spot.y, left: NODES.rock.chops, max: NODES.rock.chops, sway: random() * 6.28 });
    }
    for (const spot of scatter(NODES.bush.count, 80)) {
      nodes.push({ kind: KIND_BUSH, x: spot.x, y: spot.y, left: NODES.bush.chops, max: NODES.bush.chops, sway: random() * 6.28 });
    }
  }

  function reset() {
    player.x = FIELD.width / 2;
    player.y = FIELD.height / 2;
    player.facing = 1;
    player.swing = 0;
    player.hurt = 0;
    player.health = PLAYER.maxHealth;
    player.hunger = PLAYER.maxHunger;
    player.moving = false;
    player.warm = false;
    inventory.wood = 0;
    inventory.stone = 0;
    inventory.berry = 0;
    inventory.meat = 0;
    fires.length = 0;
    spikes.length = 0;
    wolves.length = 0;
    for (const pickup of pickups) pickup.active = false;
    for (const float of floats) float.active = false;
    for (const fly of fireflies) {
      fly.x = random() * FIELD.width;
      fly.y = random() * FIELD.height;
      fly.phase = random() * 6.28;
      fly.speed = 0.4 + random() * 0.8;
    }
    for (const drop of rain) {
      drop.x = random() * FIELD.width;
      drop.y = random() * FIELD.height;
      drop.speed = 520 + random() * 260;
    }
    state.time = 0;
    state.day = 1;
    state.phase = 'day';
    state.light = 1;
    state.raining = false;
    state.rainTimer = 26;
    state.gathered = 0;
    state.wolvesDown = 0;
    state.built = 0;
    state.score = 0;
    state.over = false;
    growNodes();
  }

  function addFloat(text, x, y) {
    for (const float of floats) {
      if (!float.active) {
        float.active = true;
        float.text = text;
        float.x = x;
        float.y = y;
        float.life = 1.1;
        return;
      }
    }
  }

  function phaseAt(time) {
    const t = time % CYCLE_TOTAL;
    if (t < CYCLE.day) return 'day';
    if (t < CYCLE.day + CYCLE.dusk) return 'dusk';
    return 'night';
  }

  function lightAt(time) {
    const t = time % CYCLE_TOTAL;
    if (t < CYCLE.day - 4) return 1;
    if (t < CYCLE.day) return 1 - (0.55 * (t - (CYCLE.day - 4))) / 4;
    if (t < CYCLE.day + CYCLE.dusk) return 0.45 - (0.3 * (t - CYCLE.day)) / CYCLE.dusk;
    if (t < CYCLE_TOTAL - 4) return 0.15;
    return 0.15 + (0.85 * (t - (CYCLE_TOTAL - 4))) / 4;
  }

  function nearFire(x, y) {
    for (const fire of fires) {
      if (fire.fuel > 0 && dist(x, y, fire.x, fire.y) < BUILD.campfire.lightRadius) return true;
    }
    return false;
  }

  function nodeAt(x, y, range) {
    let best = null;
    let bestDist = range;
    for (const node of nodes) {
      if (node.left <= 0) continue;
      const d = dist(x, y, node.x, node.y);
      if (d < bestDist) { bestDist = d; best = node; }
    }
    return best;
  }

  function wolfInSwing(angle) {
    let best = null;
    let bestDist = PLAYER.swingReach;
    for (const wolf of wolves) {
      const d = dist(player.x, player.y, wolf.x, wolf.y);
      if (d > bestDist + WOLF.radius) continue;
      let da = Math.atan2(wolf.y - player.y, wolf.x - player.x) - angle;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      if (Math.abs(da) < PLAYER.swingArc / 2 + 0.35) { bestDist = d; best = wolf; }
    }
    return best;
  }

  function swing(angle) {
    let events = 0;
    player.swing = PLAYER.swingTime;
    player.swingAngle = angle;
    const wolf = wolfInSwing(angle);
    if (wolf !== null) {
      wolf.health -= PLAYER.swingDamage;
      wolf.hitFlash = 0.18;
      const dx = wolf.x - player.x;
      const dy = wolf.y - player.y;
      const d = Math.max(1, Math.sqrt(dx * dx + dy * dy));
      wolf.x += (dx / d) * 26;
      wolf.y += (dy / d) * 26;
      if (wolf.health <= 0) {
        wolves.splice(wolves.indexOf(wolf), 1);
        state.wolvesDown += 1;
        events |= EVENT_WOLF_DOWN;
        for (const pickup of pickups) {
          if (!pickup.active) {
            pickup.active = true;
            pickup.kind = 'meat';
            pickup.x = clamp(wolf.x, 30, FIELD.width - 30);
            pickup.y = clamp(wolf.y, 60, FIELD.height - 30);
            break;
          }
        }
        addFloat('+1 Meat', wolf.x, wolf.y - 20);
      }
      return events;
    }
    const tx = player.x + Math.cos(angle) * 52;
    const ty = player.y + Math.sin(angle) * 52;
    const node = nodeAt(tx, ty, PLAYER.gatherRange);
    if (node === null) return events;
    node.left -= 1;
    state.gathered += 1;
    if (node.kind === KIND_TREE) {
      inventory.wood += NODES.tree.yield;
      addFloat(`+${NODES.tree.yield} Wood`, node.x, node.y - 46);
      events |= EVENT_GATHER;
    } else if (node.kind === KIND_ROCK) {
      inventory.stone += NODES.rock.yield;
      addFloat(`+${NODES.rock.yield} Stone`, node.x, node.y - 40);
      events |= EVENT_GATHER;
    } else {
      inventory.berry += NODES.bush.yield;
      addFloat(`+${NODES.bush.yield} Berry`, node.x, node.y - 34);
      events |= EVENT_GATHER;
    }
    return events;
  }

  function canAfford(kind) {
    const cost = BUILD[kind];
    if (kind === 'campfire') return inventory.wood >= cost.wood && inventory.stone >= cost.stone;
    return inventory.wood >= cost.wood;
  }

  function build(kind, x, y) {
    if (!canAfford(kind)) return 0;
    if (x < 60 || x > FIELD.width - 60 || y < 90 || y > FIELD.height - 50) return 0;
    if (dist(x, y, player.x, player.y) > 170) return 0;
    for (const node of nodes) if (node.left > 0 && dist(x, y, node.x, node.y) < 46) return 0;
    for (const fire of fires) if (dist(x, y, fire.x, fire.y) < 80) return 0;
    for (const spike of spikes) if (dist(x, y, spike.x, spike.y) < 44) return 0;
    if (kind === 'campfire') {
      inventory.wood -= BUILD.campfire.wood;
      inventory.stone -= BUILD.campfire.stone;
      fires.push({ x, y, fuel: BUILD.campfire.fuel });
    } else {
      inventory.wood -= BUILD.spikes.wood;
      spikes.push({ x, y, hits: BUILD.spikes.hits });
    }
    state.built += 1;
    return EVENT_BUILD;
  }

  function feedFire() {
    for (const fire of fires) {
      if (fire.fuel > 0 && dist(player.x, player.y, fire.x, fire.y) < 90 && inventory.wood > 0) {
        inventory.wood -= 1;
        fire.fuel = Math.min(BUILD.campfire.fuel, fire.fuel + BUILD.campfire.fuelPerWood);
        addFloat('+Fuel', fire.x, fire.y - 34);
        return EVENT_BUILD;
      }
    }
    return 0;
  }

  function eat(kind) {
    if (kind === 'berry' && inventory.berry > 0) {
      inventory.berry -= 1;
      player.hunger = Math.min(PLAYER.maxHunger, player.hunger + FOOD.berryHunger);
      player.health = Math.min(PLAYER.maxHealth, player.health + FOOD.berryHealth);
      addFloat('+Berry', player.x, player.y - 34);
      return EVENT_EAT;
    }
    if (kind === 'meat' && inventory.meat > 0) {
      inventory.meat -= 1;
      player.hunger = Math.min(PLAYER.maxHunger, player.hunger + FOOD.meatHunger);
      player.health = Math.min(PLAYER.maxHealth, player.health + FOOD.meatHealth);
      addFloat('+Meat', player.x, player.y - 34);
      return EVENT_EAT;
    }
    return 0;
  }

  function spawnWolves() {
    const want = Math.min(WOLF.maxCount, WOLF.baseCount + (state.day - 1) * WOLF.perDay);
    let guard = 0;
    while (wolves.length < want && guard < 40) {
      guard += 1;
      const side = intBetween(random, 0, 3);
      let x = 0;
      let y = 0;
      if (side === 0) { x = random() * FIELD.width; y = 60; }
      else if (side === 1) { x = random() * FIELD.width; y = FIELD.height - 20; }
      else if (side === 2) { x = 20; y = 80 + random() * (FIELD.height - 120); }
      else { x = FIELD.width - 20; y = 80 + random() * (FIELD.height - 120); }
      if (dist(x, y, player.x, player.y) < 320) continue;
      wolves.push({ x, y, health: WOLF.health, cooldown: 0, hitFlash: 0, growled: false, phase: random() * 6.28 });
    }
    return wolves.length > 0 ? EVENT_HOWL : 0;
  }

  /** One fixed step. `move` is {x, y} normalised; `aim` is the mouse angle or null. */
  function step(dt, move, aim, actions) {
    let events = 0;
    if (state.over) return events;
    const prevPhase = state.phase;
    const prevDay = state.day;
    state.time += dt;
    state.day = 1 + Math.floor(state.time / CYCLE_TOTAL);
    state.phase = phaseAt(state.time);
    state.light = lightAt(state.time);
    if (state.day > prevDay) {
      events |= EVENT_DAWN;
      for (const node of nodes) {
        if (node.kind === KIND_TREE || node.kind === KIND_BUSH) node.left = node.max;
      }
      wolves.length = 0;
    } else if (state.phase === 'dusk' && prevPhase === 'day') {
      events |= EVENT_DUSK;
    }
    if (state.phase === 'night' && prevPhase !== 'night') events |= spawnWolves();

    // Weather: rain comes and goes during the day.
    state.rainTimer -= dt;
    if (state.rainTimer <= 0) {
      state.raining = !state.raining && state.phase === 'day';
      state.rainTimer = state.raining ? 9 + random() * 8 : 24 + random() * 22;
    }
    if (state.raining) {
      for (const drop of rain) {
        drop.y += drop.speed * dt;
        drop.x -= drop.speed * 0.28 * dt;
        if (drop.y > FIELD.height) { drop.y = -12; drop.x = random() * (FIELD.width + 120); }
      }
    }
    for (const fly of fireflies) {
      fly.phase += dt * fly.speed;
      fly.x += Math.sin(fly.phase * 1.7) * 14 * dt;
      fly.y += Math.cos(fly.phase * 1.3) * 10 * dt;
    }

    // Movement, kept inside the clearing and out of the pond's middle.
    const speed = PLAYER.speed * (state.raining ? 0.94 : 1);
    const nx = player.x + move.x * speed * dt;
    const ny = player.y + move.y * speed * dt;
    player.x = clamp(nx, 24, FIELD.width - 24);
    player.y = clamp(ny, 72, FIELD.height - 24);
    if (((player.x - POND.x) / POND.rx) ** 2 + ((player.y - POND.y) / POND.ry) ** 2 < 0.72) {
      player.x = clamp(player.x, 24, FIELD.width - 24);
      player.y = player.y < POND.y ? POND.y - POND.ry * 0.9 : POND.y + POND.ry * 0.9;
    }
    player.moving = move.x !== 0 || move.y !== 0;
    if (move.x !== 0) player.facing = move.x > 0 ? 1 : -1;
    if (player.swing > 0) player.swing -= dt;
    if (player.hurt > 0) player.hurt -= dt;

    // Actions: swing / gather / attack, eat, build, feed a fire.
    if (actions.swing && player.swing <= 0 && aim !== null) events |= swing(aim);
    if (actions.eatBerry) events |= eat('berry');
    if (actions.eatMeat) events |= eat('meat');
    if (actions.build) events |= build(actions.build, actions.buildX, actions.buildY);
    if (actions.feedFire) events |= feedFire();

    // Hunger and health.
    const nearWarmFire = nearFire(player.x, player.y);
    player.warm = nearWarmFire;
    player.hunger = Math.max(0, player.hunger - PLAYER.hungerDrain * dt * (nearWarmFire ? 0.7 : 1));
    if (player.hunger <= 0) player.health -= PLAYER.starveDrain * dt;
    else if (nearWarmFire) player.health = Math.min(PLAYER.maxHealth, player.health + PLAYER.warmRegen * dt);
    else if (player.hunger > PLAYER.fedAbove) player.health = Math.min(PLAYER.maxHealth, player.health + PLAYER.fedRegen * dt);

    // Campfires burn down; spikes wear out.
    for (const fire of fires) fire.fuel = Math.max(0, fire.fuel - BUILD.campfire.fuelDrain * dt);

    // Pickups: walk over meat to pocket it.
    for (const pickup of pickups) {
      if (!pickup.active) continue;
      if (dist(player.x, player.y, pickup.x, pickup.y) < 34) {
        pickup.active = false;
        inventory.meat += 1;
        addFloat('+1 Meat', pickup.x, pickup.y - 20);
        events |= EVENT_GATHER;
      }
    }

    // Wolves hunt, fear the firelight, and bleed on spikes.
    for (let i = wolves.length - 1; i >= 0; i -= 1) {
      const wolf = wolves[i];
      if (wolf.cooldown > 0) wolf.cooldown -= dt;
      if (wolf.hitFlash > 0) wolf.hitFlash -= dt;
      const dx = player.x - wolf.x;
      const dy = player.y - wolf.y;
      const d = Math.max(1, Math.sqrt(dx * dx + dy * dy));
      let vx = (dx / d) * WOLF.speed;
      let vy = (dy / d) * WOLF.speed;
      // A lit campfire between the wolf and the forager turns it aside.
      for (const fire of fires) {
        if (fire.fuel <= 0) continue;
        const fdx = wolf.x - fire.x;
        const fdy = wolf.y - fire.y;
        const fd = Math.max(1, Math.sqrt(fdx * fdx + fdy * fdy));
        if (fd < WOLF.fearRadius) {
          vx += (fdx / fd) * WOLF.speed * 1.4;
          vy += (fdy / fd) * WOLF.speed * 1.4;
        }
      }
      // Spikes: a wolf that blunders onto them takes a hit and the trap wears down.
      for (let s = spikes.length - 1; s >= 0; s -= 1) {
        const spike = spikes[s];
        if (dist(wolf.x, wolf.y, spike.x, spike.y) < 34) {
          wolf.health -= BUILD.spikes.damage;
          wolf.hitFlash = 0.18;
          spike.hits -= 1;
          if (spike.hits <= 0) spikes.splice(s, 1);
          const kx = wolf.x - spike.x;
          const ky = wolf.y - spike.y;
          const kd = Math.max(1, Math.sqrt(kx * kx + ky * ky));
          wolf.x += (kx / kd) * 30;
          wolf.y += (ky / kd) * 30;
          break;
        }
      }
      if (wolf.health <= 0) {
        wolves.splice(i, 1);
        state.wolvesDown += 1;
        events |= EVENT_WOLF_DOWN;
        for (const pickup of pickups) {
          if (!pickup.active) {
            pickup.active = true;
            pickup.kind = 'meat';
            pickup.x = clamp(wolf.x, 30, FIELD.width - 30);
            pickup.y = clamp(wolf.y, 60, FIELD.height - 30);
            break;
          }
        }
        addFloat('+1 Meat', wolf.x, wolf.y - 20);
        continue;
      }
      wolf.x = clamp(wolf.x + vx * dt, 16, FIELD.width - 16);
      wolf.y = clamp(wolf.y + vy * dt, 60, FIELD.height - 16);
      if (!wolf.growled && d < 260) {
        wolf.growled = true;
        events |= EVENT_HOWL;
      }
      if (d < player.radius + WOLF.radius + 2 && wolf.cooldown <= 0 && player.hurt <= 0) {
        wolf.cooldown = WOLF.attackCooldown;
        player.health -= WOLF.damage;
        player.hurt = PLAYER.hurtTime;
        const kx = dx / d;
        const ky = dy / d;
        player.x = clamp(player.x + kx * 22, 24, FIELD.width - 24);
        player.y = clamp(player.y + ky * 22, 72, FIELD.height - 24);
        events |= EVENT_HURT;
      }
    }

    for (const float of floats) {
      if (!float.active) continue;
      float.life -= dt;
      float.y -= 26 * dt;
      if (float.life <= 0) float.active = false;
    }

    state.score = (state.day - 1) * 100 + state.wolvesDown * 15 + state.gathered * 2 + state.built * 10;
    if (player.health <= 0) {
      player.health = 0;
      state.over = true;
      events |= EVENT_OVER;
    }
    return events;
  }

  reset();
  return { state, reset, step, swing, build, eat, feedFire, canAfford, nearFire, nodeAt };
}
