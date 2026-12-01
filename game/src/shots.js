// The screenshot scenes behind ?shot=start|day|night|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot
// (walk to the nearest thing worth gathering, swing when close, build a campfire before
// dusk, huddle by the fire at night), so the frame is what a real game looks like and the
// same seed always gives the same frame.
import { FIELD, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const DAY_SECONDS = 26;
const NIGHT_EXTRA_SECONDS = 14;
const END_LIMIT_SECONDS = 600;

function angleTo(state, x, y) {
  return Math.atan2(y - state.player.y, x - state.player.x);
}

function nearestNode(state) {
  let best = null;
  let bestDist = Infinity;
  for (const node of state.nodes) {
    if (node.left <= 0) continue;
    const dx = node.x - state.player.x;
    const dy = node.y - state.player.y;
    const d = dx * dx + dy * dy;
    if (d < bestDist) { bestDist = d; best = node; }
  }
  return best;
}

function nearestFire(state) {
  let best = null;
  let bestDist = Infinity;
  for (const fire of state.fires) {
    if (fire.fuel <= 0) continue;
    const dx = fire.x - state.player.x;
    const dy = fire.y - state.player.y;
    const d = dx * dx + dy * dy;
    if (d < bestDist) { bestDist = d; best = fire; }
  }
  return best;
}

/** Where the autopilot wants to walk, and what it wants to do when it gets there. */
function autopilot(world) {
  const state = world.state;
  const player = state.player;
  if (state.phase === 'night') {
    const fire = nearestFire(state);
    if (fire !== null) {
      const d = Math.hypot(fire.x - player.x, fire.y - player.y);
      if (d > 60) return { move: toward(player, fire.x, fire.y), aim: angleTo(state, fire.x, fire.y), actions: {} };
      const wolf = nearestWolf(state);
      if (wolf !== null) return { move: { x: 0, y: 0 }, aim: angleTo(state, wolf.x, wolf.y), actions: { swing: true } };
      return { move: { x: 0, y: 0 }, aim: 0, actions: {} };
    }
    const wolf = nearestWolf(state);
    if (wolf !== null) return { move: toward(player, wolf.x, wolf.y), aim: angleTo(state, wolf.x, wolf.y), actions: { swing: true } };
  }
  // Before dusk, build a campfire the moment we can afford one.
  if (state.phase === 'day' && state.time > 40 && world.canAfford('campfire')) {
    return {
      move: { x: 0, y: 0 },
      aim: 0,
      actions: { build: 'campfire', buildX: player.x + 40, buildY: player.y + 30 },
    };
  }
  const node = nearestNode(state);
  if (node === null) return { move: { x: 0, y: 0 }, aim: 0, actions: {} };
  const d = Math.hypot(node.x - player.x, node.y - player.y);
  if (d < 62) {
    return { move: { x: 0, y: 0 }, aim: angleTo(state, node.x, node.y), actions: { swing: true } };
  }
  return { move: toward(player, node.x, node.y), aim: angleTo(state, node.x, node.y), actions: {} };
}

function nearestWolf(state) {
  let best = null;
  let bestDist = Infinity;
  for (const wolf of state.wolves) {
    const dx = wolf.x - state.player.x;
    const dy = wolf.y - state.player.y;
    const d = dx * dx + dy * dy;
    if (d < bestDist) { bestDist = d; best = wolf; }
  }
  return best;
}

function toward(player, x, y) {
  const dx = x - player.x;
  const dy = y - player.y;
  const len = Math.hypot(dx, dy) || 1;
  return { x: dx / len, y: dy / len };
}

/** The night scene's pilot: walk to the campfire and huddle there, axe down, so the
 * wolves that gather at the edge of the light stay on screen as the threat. */
function huddlePilot(world) {
  const state = world.state;
  const fire = nearestFire(state);
  if (fire === null) return { move: { x: 0, y: 0 }, aim: 0, actions: {} };
  const d = Math.hypot(fire.x - state.player.x, fire.y - state.player.y);
  if (d > 55) return { move: toward(state.player, fire.x, fire.y), aim: 0, actions: {} };
  return { move: { x: 0, y: 0 }, aim: 0, actions: {} };
}

/** A careless pilot for the end scene: it gathers a little, never eats, never builds. */
function lazyPilot(world) {
  const state = world.state;
  if (state.phase === 'night') return { move: { x: 0, y: 0 }, aim: 0, actions: {} };
  const node = nearestNode(state);
  if (node === null) return { move: { x: 0, y: 0 }, aim: 0, actions: {} };
  const d = Math.hypot(node.x - state.player.x, node.y - state.player.y);
  if (d < 62) return { move: { x: 0, y: 0 }, aim: angleTo(state, node.x, node.y), actions: { swing: true } };
  return { move: toward(state.player, node.x, node.y), aim: angleTo(state, node.x, node.y), actions: {} };
}

function runFor(world, seconds, pilot) {
  for (let i = 0; i < seconds / STEP; i += 1) {
    const plan = pilot(world);
    const events = world.step(STEP, plan.move, plan.aim, plan.actions);
    if (events & EVENT_OVER) return true;
  }
  return false;
}

/**
 * Set `world` to the named scene (start, day, night or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'day') {
    runFor(world, DAY_SECONDS, autopilot);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'night') {
    runFor(world, 62 + 10, autopilot);
    runFor(world, NIGHT_EXTRA_SECONDS, huddlePilot);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'end') {
    runFor(world, END_LIMIT_SECONDS, lazyPilot);
    return { screen: SCREEN_OVER, best: world.state.score };
  }
  runFor(world, START_SECONDS, () => ({ move: { x: 0, y: 0 }, aim: 0, actions: {} }));
  return { screen: SCREEN_TITLE, best: 0 };
}
