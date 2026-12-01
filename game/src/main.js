// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the clearing's layout. ?shot=start|day|night|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets window.__shotReady for
// a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_DAWN, EVENT_DUSK, EVENT_EAT, EVENT_GATHER, EVENT_HOWL, EVENT_HURT, EVENT_OVER, EVENT_WOLF_DOWN } from './world.js';
import { ACTION_BUILD_FIRE, ACTION_BUILD_SPIKES, ACTION_CANCEL, ACTION_CONFIRM, ACTION_EAT_BERRY, ACTION_EAT_MEAT, ACTION_FEED_FIRE, ACTION_MUTE, ACTION_PAUSE, ACTION_SWING, createInput } from './input.js';
import { buildGeometry, createRenderer, inventoryGeometry, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { createAudio } from './audio.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const audio = createAudio();
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas, seed);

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
    renderer.draw(world.state, scene.screen, scene.best, null, null, STEP);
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
  let placement = null;
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    placement = null;
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Gather wood, stone and berries before dusk.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    audio.gameOver();
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`The night took you. Score ${world.state.score}. Best ${best}.`);
  }

  function swingAngle() {
    const mouse = input.mousePosition();
    return Math.atan2(mouse.y - world.state.player.y, mouse.x - world.state.player.x);
  }

  function slotAt(x, y) {
    const geo = inventoryGeometry();
    if (y < geo.y || y > geo.y + geo.slot) return null;
    const index = Math.floor((x - geo.x) / (geo.slot + geo.gap));
    if (index < 0 || index > 3) return null;
    const within = x - geo.x - index * (geo.slot + geo.gap);
    if (within < 0 || within > geo.slot) return null;
    return ['wood', 'stone', 'berry', 'meat'][index];
  }

  function buildButtonAt(x, y) {
    const geo = buildGeometry();
    if (y < geo.y || y > geo.y + geo.h) return null;
    if (x >= geo.x && x <= geo.x + geo.w) return 'campfire';
    if (x >= geo.x + geo.w + geo.gap && x <= geo.x + geo.w * 2 + geo.gap) return 'spikes';
    return null;
  }

  function handleClick() {
    const mouse = input.mousePosition();
    const button = buildButtonAt(mouse.x, mouse.y);
    if (button !== null) {
      placement = placement === button ? null : button;
      return true;
    }
    const slot = slotAt(mouse.x, mouse.y);
    if (slot === 'berry' || slot === 'meat') {
      const events = slot === 'berry' ? world.eat('berry') : world.eat('meat');
      if (events) audio.eat();
      return true;
    }
    return false;
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      audio.unlock();
      startGame();
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    if (actions & ACTION_PAUSE) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    if (actions & ACTION_CANCEL) {
      placement = null;
      return;
    }
    if (actions & ACTION_MUTE) {
      audio.toggleMute();
      return;
    }
    if (actions & ACTION_BUILD_FIRE) {
      placement = placement === 'campfire' ? null : 'campfire';
      return;
    }
    if (actions & ACTION_BUILD_SPIKES) {
      placement = placement === 'spikes' ? null : 'spikes';
      return;
    }
    if (actions & ACTION_FEED_FIRE) {
      if (world.feedFire()) audio.build();
      return;
    }
    if (actions & ACTION_EAT_BERRY) {
      if (world.eat('berry')) audio.eat();
      return;
    }
    if (actions & ACTION_EAT_MEAT) {
      if (world.eat('meat')) audio.eat();
      return;
    }
    if (actions & ACTION_SWING) {
      audio.unlock();
      if (handleClick()) return;
      if (placement !== null) {
        const mouse = input.mousePosition();
        const events = world.build(placement, mouse.x, mouse.y);
        if (events) {
          audio.build();
          if (placement === 'campfire') audio.fireLit();
          placement = null;
        }
        return;
      }
      const events = world.swing(swingAngle());
      if (events & EVENT_GATHER) audio.chop();
      else if (events & EVENT_WOLF_DOWN) audio.wolfHit();
      else audio.chop();
    }
  }

  function react(events) {
    if (events & EVENT_DAWN) {
      audio.dawn();
      announce(`Day ${world.state.day}. The wolves are gone — for now.`);
    }
    if (events & EVENT_DUSK) {
      audio.dusk();
      announce('Dusk. Night is coming — get to your fire.');
    }
    if (events & EVENT_HOWL) audio.howl();
    if (events & EVENT_GATHER) audio.pickup();
    if (events & EVENT_HURT) {
      audio.hurt();
      announce(`A wolf bit you. Health ${Math.ceil(world.state.player.health)}.`);
    }
    if (events & EVENT_WOLF_DOWN) announce('Wolf fended off.');
    if (events & EVENT_OVER) endGame();
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      // The clearing idles behind the title: the clock runs, nothing can hurt you.
      world.step(STEP, { x: 0, y: 0 }, null, {});
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const events = world.step(STEP, input.move(), swingAngle(), {});
    react(events);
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
    const mouse = screen === SCREEN_PLAY ? input.mousePosition() : null;
    renderer.draw(world.state, screen, best, placement, mouse, STEP);
    audio.music(STEP, world.state.phase === 'night');
  }

  // Leaving the tab pauses a running game rather than letting wolves hunt unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });
  // Clicking the canvas also wakes the audio on the title screen.
  canvas.addEventListener('pointerdown', () => audio.unlock(), { once: true });

  // A read-only handle for play-testing (and for the maker): the live world state.
  window.__emberhollow = world;
  announce('Emberhollow. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
