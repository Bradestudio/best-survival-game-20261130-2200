// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// clearing is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Everything is drawn with canvas shapes and text — no image files. A separate
// lightmap canvas carries the night darkness with holes punched out around fires and the
// forager, so the dark feels like light instead of a flat tint.
import { BUILD, FIELD, FONT, PALETTE, WOLF } from './config.js';
import { KIND_BUSH, KIND_ROCK, KIND_TREE } from './world.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const POND = { x: 1010, y: 560, rx: 130, ry: 62 };
const INV_SLOT = 64;
const INV_GAP = 10;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function inventoryGeometry() {
  const total = 4 * INV_SLOT + 3 * INV_GAP;
  const x = (FIELD.width - total) / 2;
  const y = FIELD.height - INV_SLOT - 14;
  return { x, y, slot: INV_SLOT, gap: INV_GAP };
}

export function buildGeometry() {
  return { x: FIELD.width - 268, y: FIELD.height - 78, w: 122, h: 64, gap: 12 };
}

export function createRenderer(canvas, seed) {
  const context = canvas.getContext('2d');
  const lightmap = document.createElement('canvas');
  lightmap.width = FIELD.width;
  lightmap.height = FIELD.height;
  const lightCtx = lightmap.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  let animTime = 0;

  // Deterministic decoration, grown once from the seed.
  const decorRandom = createRandom(seed ^ 0x9e3779b9);
  const tufts = [];
  const flowers = [];
  for (let i = 0; i < 110; i += 1) {
    tufts.push({ x: decorRandom() * FIELD.width, y: 80 + decorRandom() * (FIELD.height - 110), s: 0.7 + decorRandom() * 0.7 });
  }
  for (let i = 0; i < 26; i += 1) {
    flowers.push({ x: decorRandom() * FIELD.width, y: 80 + decorRandom() * (FIELD.height - 110), c: ['#e8c85a', '#d97b9e', '#f2ead8'][i % 3] });
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, baseline) {
    if (!fonts.has(size)) fonts.set(size, `bold ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = baseline || 'alphabetic';
    context.fillText(value, x, y);
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function bar(x, y, w, h, frac, color) {
    context.fillStyle = PALETTE.barBack;
    context.fillRect(x, y, w, h);
    context.fillStyle = color;
    context.fillRect(x + 2, y + 2, Math.max(0, (w - 4) * clamp(frac, 0, 1)), h - 4);
  }

  function drawGround(state) {
    context.fillStyle = PALETTE.grassA;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Mown patches of lighter and darker grass.
    for (let i = 0; i < 14; i += 1) {
      const px = (i * 173) % FIELD.width;
      const py = 90 + ((i * 211) % (FIELD.height - 140));
      context.fillStyle = i % 2 === 0 ? PALETTE.grassB : PALETTE.grassC;
      context.beginPath();
      context.ellipse(px, py, 120 + (i % 3) * 40, 46 + (i % 4) * 12, 0, 0, Math.PI * 2);
      context.fill();
    }
    // A dirt clearing around the middle, where the forager starts.
    context.fillStyle = PALETTE.dirt;
    context.beginPath();
    context.ellipse(FIELD.width / 2, FIELD.height / 2, 118, 68, 0, 0, Math.PI * 2);
    context.fill();
    // The pond, bottom right, with a slow ripple.
    context.fillStyle = PALETTE.pondEdge;
    context.beginPath();
    context.ellipse(POND.x, POND.y, POND.rx + 6, POND.ry + 6, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.pond;
    context.beginPath();
    context.ellipse(POND.x, POND.y, POND.rx, POND.ry, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = 'rgba(255,255,255,0.35)';
    context.lineWidth = 2;
    for (let i = 0; i < 3; i += 1) {
      const rx = 30 + i * 32 + Math.sin(animTime * 0.9 + i * 2) * 5;
      context.beginPath();
      context.ellipse(POND.x, POND.y, rx, rx * 0.42, 0, 0, Math.PI * 2);
      context.stroke();
    }
    // Grass tufts and wildflowers.
    context.strokeStyle = '#35682c';
    context.lineWidth = 2;
    for (const tuft of tufts) {
      context.beginPath();
      context.moveTo(tuft.x - 5 * tuft.s, tuft.y);
      context.lineTo(tuft.x - 7 * tuft.s, tuft.y - 9 * tuft.s);
      context.moveTo(tuft.x, tuft.y);
      context.lineTo(tuft.x, tuft.y - 11 * tuft.s);
      context.moveTo(tuft.x + 5 * tuft.s, tuft.y);
      context.lineTo(tuft.x + 7 * tuft.s, tuft.y - 9 * tuft.s);
      context.stroke();
    }
    for (const flower of flowers) {
      context.fillStyle = flower.c;
      context.beginPath();
      context.arc(flower.x, flower.y, 3, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawNode(node) {
    const sway = Math.sin(animTime * 0.8 + node.sway) * 2;
    if (node.kind === KIND_TREE) {
      if (node.left <= 0) {
        context.fillStyle = PALETTE.trunk;
        context.fillRect(node.x - 9, node.y - 8, 18, 10);
        context.fillStyle = '#7a5a34';
        context.fillRect(node.x - 9, node.y - 8, 18, 3);
        return;
      }
      context.fillStyle = PALETTE.trunk;
      context.fillRect(node.x - 5, node.y - 6, 10, 16);
      const layers = [[34, -52], [28, -34], [21, -16]];
      for (let i = 0; i < layers.length; i += 1) {
        const [half, top] = layers[i];
        context.fillStyle = i === 0 ? PALETTE.pine : PALETTE.pineDark;
        context.beginPath();
        context.moveTo(node.x + sway, node.y + top - 16);
        context.lineTo(node.x - half + sway, node.y + top + 14);
        context.lineTo(node.x + half + sway, node.y + top + 14);
        context.closePath();
        context.fill();
      }
      return;
    }
    if (node.kind === KIND_ROCK) {
      if (node.left <= 0) {
        context.fillStyle = PALETTE.rockDark;
        context.beginPath();
        context.ellipse(node.x, node.y, 20, 9, 0, 0, Math.PI * 2);
        context.fill();
        return;
      }
      context.fillStyle = PALETTE.rockDark;
      context.beginPath();
      context.moveTo(node.x - 24, node.y + 8);
      context.lineTo(node.x - 16, node.y - 18);
      context.lineTo(node.x + 8, node.y - 24);
      context.lineTo(node.x + 26, node.y - 4);
      context.lineTo(node.x + 18, node.y + 10);
      context.closePath();
      context.fill();
      context.fillStyle = PALETTE.rock;
      context.beginPath();
      context.moveTo(node.x - 16, node.y - 16);
      context.lineTo(node.x + 6, node.y - 21);
      context.lineTo(node.x + 20, node.y - 4);
      context.lineTo(node.x - 4, node.y + 2);
      context.closePath();
      context.fill();
      return;
    }
    // Berry bush.
    context.fillStyle = PALETTE.bush;
    context.beginPath();
    context.arc(node.x - 12, node.y - 4, 15, 0, Math.PI * 2);
    context.arc(node.x + 10, node.y - 8, 17, 0, Math.PI * 2);
    context.arc(node.x, node.y + 6, 16, 0, Math.PI * 2);
    context.fill();
    if (node.left > 0) {
      context.fillStyle = PALETTE.berry;
      for (let i = 0; i < 5; i += 1) {
        const bx = node.x - 16 + ((i * 13) % 34);
        const by = node.y - 14 + ((i * 7) % 20);
        context.beginPath();
        context.arc(bx, by, 3.5, 0, Math.PI * 2);
        context.fill();
      }
    }
    // A picked bush shows fewer berries; the count is in the floating text.
  }

  function drawFire(fire) {
    const lit = fire.fuel > 0;
    const flicker = 1 + Math.sin(animTime * 9 + fire.x) * 0.08 + Math.sin(animTime * 23 + fire.y) * 0.05;
    // Stone ring.
    context.fillStyle = PALETTE.rockDark;
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      context.beginPath();
      context.arc(fire.x + Math.cos(a) * 20, fire.y + Math.sin(a) * 12, 6, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = '#2c1f14';
    context.beginPath();
    context.ellipse(fire.x, fire.y, 16, 8, 0, 0, Math.PI * 2);
    context.fill();
    if (!lit) {
      text('out of fuel — press F nearby with wood', fire.x, fire.y - 30, 13, PALETTE.muted, 'center');
      return;
    }
    // Warm glow on the ground.
    const glow = context.createRadialGradient(fire.x, fire.y, 8, fire.x, fire.y, 90 * flicker);
    glow.addColorStop(0, 'rgba(255, 190, 80, 0.5)');
    glow.addColorStop(1, 'rgba(255, 140, 40, 0)');
    context.fillStyle = glow;
    context.beginPath();
    context.arc(fire.x, fire.y, 90 * flicker, 0, Math.PI * 2);
    context.fill();
    // Logs and flame.
    context.strokeStyle = PALETTE.trunk;
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(fire.x - 12, fire.y + 4);
    context.lineTo(fire.x + 12, fire.y - 4);
    context.moveTo(fire.x + 12, fire.y + 4);
    context.lineTo(fire.x - 12, fire.y - 4);
    context.stroke();
    const flameH = 34 * flicker;
    context.fillStyle = PALETTE.fireEdge;
    context.beginPath();
    context.moveTo(fire.x - 11, fire.y);
    context.quadraticCurveTo(fire.x - 6, fire.y - flameH, fire.x, fire.y - flameH - 8);
    context.quadraticCurveTo(fire.x + 6, fire.y - flameH, fire.x + 11, fire.y);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.fireMid;
    context.beginPath();
    context.moveTo(fire.x - 7, fire.y);
    context.quadraticCurveTo(fire.x - 4, fire.y - flameH * 0.62, fire.x, fire.y - flameH * 0.7);
    context.quadraticCurveTo(fire.x + 4, fire.y - flameH * 0.62, fire.x + 7, fire.y);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.fireCore;
    context.beginPath();
    context.ellipse(fire.x, fire.y - 6, 4.5, 8 * flicker, 0, 0, Math.PI * 2);
    context.fill();
    // Fuel bar.
    bar(fire.x - 18, fire.y - 52, 36, 6, fire.fuel / BUILD.campfire.fuel, PALETTE.fireMid);
  }

  function drawSpikes(spike) {
    context.fillStyle = PALETTE.spike;
    for (let i = -1; i <= 1; i += 1) {
      for (let j = -1; j <= 1; j += 1) {
        if ((i + j) % 2 !== 0) continue;
        const x = spike.x + i * 11;
        const y = spike.y + j * 8;
        context.beginPath();
        context.moveTo(x - 5, y + 6);
        context.lineTo(x, y - 12);
        context.lineTo(x + 5, y + 6);
        context.closePath();
        context.fill();
      }
    }
    if (spike.hits < BUILD.spikes.hits) text(`${spike.hits}/${BUILD.spikes.hits}`, spike.x, spike.y - 22, 12, PALETTE.muted, 'center');
  }

  function drawPickup(pickup) {
    const bob = Math.sin(animTime * 3 + pickup.x) * 2;
    context.fillStyle = '#c65a4a';
    context.beginPath();
    context.ellipse(pickup.x, pickup.y + bob, 11, 8, 0.4, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#f2ead8';
    context.beginPath();
    context.ellipse(pickup.x + 8, pickup.y + bob - 4, 4, 3, 0.4, 0, Math.PI * 2);
    context.fill();
  }

  function drawWolf(wolf, isNight) {
    const bob = Math.sin(animTime * 8 + wolf.phase) * 2;
    const dir = wolf.x < FIELD.width / 2 ? 1 : -1;
    context.fillStyle = wolf.hitFlash > 0 ? '#ffffff' : PALETTE.wolf;
    // Tail, body, head, ears.
    context.beginPath();
    context.moveTo(wolf.x - dir * 18, wolf.y - 2 + bob);
    context.lineTo(wolf.x - dir * 32, wolf.y - 10 + bob);
    context.lineTo(wolf.x - dir * 28, wolf.y + 2 + bob);
    context.closePath();
    context.fill();
    context.beginPath();
    context.ellipse(wolf.x, wolf.y + bob, 22, 12, 0, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.arc(wolf.x + dir * 20, wolf.y - 6 + bob, 10, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.moveTo(wolf.x + dir * 14, wolf.y - 13 + bob);
    context.lineTo(wolf.x + dir * 17, wolf.y - 22 + bob);
    context.lineTo(wolf.x + dir * 21, wolf.y - 12 + bob);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(wolf.x + dir * 24, wolf.y - 12 + bob);
    context.lineTo(wolf.x + dir * 28, wolf.y - 21 + bob);
    context.lineTo(wolf.x + dir * 30, wolf.y - 11 + bob);
    context.closePath();
    context.fill();
    // Legs.
    context.strokeStyle = wolf.hitFlash > 0 ? '#ffffff' : PALETTE.wolfDark;
    context.lineWidth = 4;
    for (const leg of [-12, -4, 6, 14]) {
      context.beginPath();
      context.moveTo(wolf.x + leg, wolf.y + 8 + bob);
      context.lineTo(wolf.x + leg + Math.sin(animTime * 8 + leg) * 3, wolf.y + 16);
      context.stroke();
    }
    // Eyes glow at night.
    if (isNight) {
      context.fillStyle = PALETTE.wolfEye;
      context.beginPath();
      context.arc(wolf.x + dir * 24, wolf.y - 8 + bob, 2.2, 0, Math.PI * 2);
      context.arc(wolf.x + dir * 28, wolf.y - 7 + bob, 2.2, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawPlayer(player) {
    const bob = player.moving ? Math.sin(animTime * 11) * 2 : Math.sin(animTime * 2) * 1;
    const blink = player.hurt > 0 && Math.floor(animTime * 12) % 2 === 0;
    if (blink) return;
    const x = player.x;
    const y = player.y + bob * 0.4;
    // Soft shadow.
    context.fillStyle = 'rgba(0,0,0,0.25)';
    context.beginPath();
    context.ellipse(x, player.y + 16, 16, 6, 0, 0, Math.PI * 2);
    context.fill();
    // Cloak.
    context.fillStyle = PALETTE.cloak;
    context.beginPath();
    context.moveTo(x, y - 22);
    context.quadraticCurveTo(x + 16, y - 10, x + 13, y + 14);
    context.lineTo(x - 13, y + 14);
    context.quadraticCurveTo(x - 16, y - 10, x, y - 22);
    context.closePath();
    context.fill();
    // Hood and face.
    context.fillStyle = PALETTE.cloak;
    context.beginPath();
    context.arc(x, y - 18, 11, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#e8c9a0';
    context.beginPath();
    context.arc(x + player.facing * 3, y - 17, 6.5, 0, Math.PI * 2);
    context.fill();
    // Belt and satchel.
    context.fillStyle = PALETTE.player;
    context.fillRect(x - 10, y + 2, 20, 4);
    context.fillStyle = '#7a4a22';
    context.fillRect(x + (player.facing > 0 ? 8 : -14), y - 2, 7, 10);
    // The axe, mid-swing or resting on the shoulder.
    const swing = player.swing > 0 ? 1 - player.swing / 0.28 : 0;
    const angle = player.swing > 0
      ? player.swingAngle - 1.4 + swing * 2.4
      : player.facing > 0 ? 0.5 : Math.PI - 0.5;
    const hx = x + Math.cos(angle) * 22;
    const hy = y - 6 + Math.sin(angle) * 22;
    context.strokeStyle = '#6b4a2a';
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(x + player.facing * 6, y - 4);
    context.lineTo(hx, hy);
    context.stroke();
    context.fillStyle = '#c8ccd2';
    context.beginPath();
    context.arc(hx, hy, 7, 0, Math.PI * 2);
    context.fill();
    if (player.swing > 0) {
      context.strokeStyle = `rgba(255, 240, 180, ${0.8 * (1 - swing)})`;
      context.lineWidth = 5;
      context.beginPath();
      context.arc(x, y - 6, 52, player.swingAngle - 1.1, player.swingAngle + 1.1);
      context.stroke();
    }
  }

  function drawFloats(state) {
    for (const float of state.floats) {
      if (!float.active) continue;
      context.globalAlpha = clamp(float.life, 0, 1);
      text(float.text, float.x, float.y, 16, PALETTE.text, 'center');
      context.globalAlpha = 1;
    }
  }

  function drawNight(state) {
    const darkness = (1 - state.light) * 0.88;
    if (darkness <= 0.01) return;
    lightCtx.setTransform(1, 0, 0, 1, 0, 0);
    lightCtx.globalCompositeOperation = 'source-over';
    lightCtx.clearRect(0, 0, FIELD.width, FIELD.height);
    lightCtx.fillStyle = `rgba(8, 12, 40, ${darkness})`;
    lightCtx.fillRect(0, 0, FIELD.width, FIELD.height);
    lightCtx.globalCompositeOperation = 'destination-out';
    function hole(x, y, radius, strength) {
      const g = lightCtx.createRadialGradient(x, y, 4, x, y, radius);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lightCtx.fillStyle = g;
      lightCtx.beginPath();
      lightCtx.arc(x, y, radius, 0, Math.PI * 2);
      lightCtx.fill();
    }
    // The forager carries a small lantern light.
    hole(state.player.x, state.player.y, 110, 0.75);
    for (const fire of state.fires) {
      if (fire.fuel > 0) hole(fire.x, fire.y, BUILD.campfire.lightRadius + 30, 0.95);
    }
    context.drawImage(lightmap, 0, 0);
    // Stars and fireflies only read once it is dark.
    if (state.light < 0.5) {
      context.fillStyle = 'rgba(255,255,255,0.8)';
      for (let i = 0; i < 40; i += 1) {
        const sx = (i * 317) % FIELD.width;
        const sy = 60 + ((i * 173) % 200);
        const tw = 0.4 + 0.6 * Math.abs(Math.sin(animTime * 0.7 + i));
        context.globalAlpha = tw * (1 - state.light);
        context.fillRect(sx, sy, 2, 2);
      }
      context.globalAlpha = 1;
      for (const fly of state.fireflies) {
        const glow = 0.4 + 0.6 * Math.abs(Math.sin(fly.phase * 2));
        context.fillStyle = `rgba(190, 255, 120, ${glow})`;
        context.beginPath();
        context.arc(fly.x, fly.y, 2.5, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  function drawRain(state) {
    if (!state.raining) return;
    context.strokeStyle = 'rgba(159, 184, 216, 0.45)';
    context.lineWidth = 1.5;
    context.beginPath();
    for (const drop of state.rain) {
      context.moveTo(drop.x, drop.y);
      context.lineTo(drop.x - 6, drop.y + 16);
    }
    context.stroke();
    context.fillStyle = 'rgba(20, 30, 50, 0.12)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  function drawHud(state, placement) {
    const player = state.player;
    // Health and hunger, top left.
    text('♥', 24, 40, 26, PALETTE.health, 'left', 'top');
    bar(52, 22, 190, 18, player.health / 100, PALETTE.health);
    text(`${Math.ceil(player.health)}`, 250, 40, 20, PALETTE.text, 'left', 'top');
    text('🍖', 24, 68, 22, PALETTE.hunger, 'left', 'top');
    bar(52, 50, 190, 18, player.hunger / 100, PALETTE.hunger);
    text(`${Math.ceil(player.hunger)}`, 250, 68, 20, PALETTE.text, 'left', 'top');
    if (player.warm) text('Warm by the fire', 52, 88, 15, PALETTE.fireMid, 'left', 'top');
    else if (player.hunger <= 0) text('Starving!', 52, 88, 15, PALETTE.health, 'left', 'top');

    // Day dial, top centre: the sun crosses by day, the moon by night.
    const cx = FIELD.width / 2;
    const cycleT = (state.time % 114) / 114;
    const angle = Math.PI * (1 - cycleT);
    const ox = cx + Math.cos(angle) * 150;
    const oy = 66 - Math.sin(angle) * 44;
    context.strokeStyle = PALETTE.muted;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(cx, 66, 150, Math.PI, 0);
    context.stroke();
    const orbColor = state.phase === 'night' ? '#e8e4c8' : state.phase === 'dusk' ? '#ff9a4d' : '#ffd23f';
    context.fillStyle = orbColor;
    context.beginPath();
    context.arc(ox, oy, 13, 0, Math.PI * 2);
    context.fill();
    const phaseLabel = state.phase === 'day' ? 'Daylight' : state.phase === 'dusk' ? 'Dusk — night is coming' : 'Night — stay near the fire';
    text(`Day ${state.day}`, cx, 34, 26, PALETTE.text, 'center', 'top');
    text(phaseLabel, cx, 92, 16, state.phase === 'night' ? '#ffb3a0' : PALETTE.muted, 'center', 'top');

    // Score, top right.
    text(`Score ${state.score}`, FIELD.width - 24, 40, 22, PALETTE.text, 'right', 'top');
    text(`Wolves fended ${state.wolvesDown} · Built ${state.built}`, FIELD.width - 24, 66, 15, PALETTE.muted, 'right', 'top');
    if (state.wolves.length > 0) text(`⚠ ${state.wolves.length} ${state.wolves.length === 1 ? 'wolf' : 'wolves'} near`, FIELD.width - 24, 90, 16, PALETTE.wolfEye, 'right', 'top');

    drawInventory(state);
    drawBuildPalette(state, placement);
    // Controls, under the bars at top left.
    text('WASD move · Click swing, gather & attack · 1 campfire · 2 spikes · F feed fire · Q berry · C meat · M mute · P pause', 24, 108, 13, PALETTE.muted, 'left', 'top');
  }

  function drawInventory(state) {
    const geo = inventoryGeometry();
    const items = [
      { key: 'wood', label: 'Wood', count: state.inventory.wood, icon: '🪵' },
      { key: 'stone', label: 'Stone', count: state.inventory.stone, icon: '🪨' },
      { key: 'berry', label: 'Berry', count: state.inventory.berry, icon: '🫐' },
      { key: 'meat', label: 'Meat', count: state.inventory.meat, icon: '🍖' },
    ];
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      const x = geo.x + i * (geo.slot + geo.gap);
      const y = geo.y;
      context.fillStyle = PALETTE.panel;
      context.fillRect(x, y, geo.slot, geo.slot);
      context.strokeStyle = PALETTE.panelEdge;
      context.lineWidth = 2;
      context.strokeRect(x + 1, y + 1, geo.slot - 2, geo.slot - 2);
      text(item.icon, x + geo.slot / 2, y + 28, 24, PALETTE.text, 'center', 'top');
      text(String(item.count), x + geo.slot / 2, y + 50, 17, PALETTE.text, 'center', 'top');
    }
    text('Click Berry / Meat to eat', geo.x + 4 * geo.slot + 3 * geo.gap + 8, geo.y + 26, 13, PALETTE.muted, 'left', 'top');
  }

  function drawBuildPalette(state, placement) {
    const geo = buildGeometry();
    const buttons = [
      { key: 'campfire', label: '🔥 Fire', cost: `${BUILD.campfire.wood}🪵 ${BUILD.campfire.stone}🪨`, afford: state.inventory.wood >= BUILD.campfire.wood && state.inventory.stone >= BUILD.campfire.stone },
      { key: 'spikes', label: '🗡 Spikes', cost: `${BUILD.spikes.wood}🪵`, afford: state.inventory.wood >= BUILD.spikes.wood },
    ];
    for (let i = 0; i < buttons.length; i += 1) {
      const button = buttons[i];
      const x = geo.x + i * (geo.w + geo.gap);
      const selected = placement === button.key;
      context.fillStyle = selected ? '#4a5a34' : PALETTE.panel;
      context.fillRect(x, geo.y, geo.w, geo.h);
      context.strokeStyle = selected ? PALETTE.fireMid : (button.afford ? PALETTE.panelEdge : '#555');
      context.lineWidth = selected ? 3 : 2;
      context.strokeRect(x + 1, geo.y + 1, geo.w - 2, geo.h - 2);
      text(button.label, x + geo.w / 2, geo.y + 26, 17, button.afford || selected ? PALETTE.text : PALETTE.muted, 'center', 'top');
      text(`${i + 1} · ${button.cost}`, x + geo.w / 2, geo.y + 48, 13, PALETTE.muted, 'center', 'top');
    }
    if (placement !== null) {
      text('Click the ground near you to place · Right-click to cancel', FIELD.width / 2, FIELD.height - 96, 15, PALETTE.fireMid, 'center', 'top');
    }
  }

  function drawPlacementGhost(state, placement, mouse) {
    if (placement === null || mouse === null) return;
    const near = Math.hypot(mouse.x - state.player.x, mouse.y - state.player.y) < 170;
    context.globalAlpha = near ? 0.75 : 0.35;
    if (placement === 'campfire') {
      context.fillStyle = PALETTE.fireMid;
      context.beginPath();
      context.arc(mouse.x, mouse.y, 18, 0, Math.PI * 2);
      context.fill();
    } else {
      context.fillStyle = PALETTE.spike;
      for (let i = -1; i <= 1; i += 1) {
        context.beginPath();
        context.moveTo(mouse.x + i * 11 - 5, mouse.y + 6);
        context.lineTo(mouse.x + i * 11, mouse.y - 12);
        context.lineTo(mouse.x + i * 11 + 5, mouse.y + 6);
        context.closePath();
        context.fill();
      }
    }
    context.globalAlpha = 1;
    context.strokeStyle = near ? PALETTE.fireMid : PALETTE.health;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(mouse.x, mouse.y, 26, 0, Math.PI * 2);
    context.stroke();
  }

  function drawPanel(title, lines, prompt, bestLine) {
    const width = 640;
    const height = 150 + lines.length * 34 + (bestLine ? 34 : 0);
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    context.strokeRect(x + 1, y + 1, width - 2, height - 2);
    text(title, FIELD.width / 2, y + 62, 46, PALETTE.text, 'center', 'top');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 108 + i * 34, 20, PALETTE.muted, 'center', 'top');
    }
    if (bestLine) text(bestLine, FIELD.width / 2, y + 108 + lines.length * 34, 20, PALETTE.fireMid, 'center', 'top');
    text(prompt, FIELD.width / 2, y + height - 44, 20, PALETTE.fireMid, 'center', 'top');
  }

  /** Paint one frame: the clearing, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, placement, mouse, dt) {
    animTime += dt;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawGround(state);
    // Draw order: ground objects sorted by y so nearer things overlap farther ones.
    const drawables = [];
    for (const node of state.nodes) drawables.push({ y: node.y, draw: () => drawNode(node) });
    for (const fire of state.fires) drawables.push({ y: fire.y, draw: () => drawFire(fire) });
    for (const spike of state.spikes) drawables.push({ y: spike.y, draw: () => drawSpikes(spike) });
    for (const pickup of state.pickups) if (pickup.active) drawables.push({ y: pickup.y, draw: () => drawPickup(pickup) });
    for (const wolf of state.wolves) drawables.push({ y: wolf.y, draw: () => drawWolf(wolf, state.light < 0.5) });
    drawables.push({ y: state.player.y, draw: () => drawPlayer(state.player) });
    drawables.sort((a, b) => a.y - b.y);
    for (const item of drawables) item.draw();
    drawFloats(state);
    drawNight(state);
    drawRain(state);
    if (screen === SCREEN_TITLE) {
      drawPanel('EMBERHOLLOW', [
        'A forager, a clearing, one long night.',
        'Gather wood, stone and berries by day.',
        'Build a campfire before dusk — wolves fear its light.',
        'Eat to stay alive. Survive as many days as you can.',
      ], 'Press Space or click to start', best > 0 ? `Best score ${best}` : null);
      return;
    }
    drawHud(state, placement);
    drawPlacementGhost(state, placement, mouse);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The clearing waits for you.'], 'Press P or click to carry on', null);
    } else if (screen === SCREEN_OVER) {
      drawPanel('The night took you', [
        `You survived ${state.day - 1} ${state.day - 1 === 1 ? 'day' : 'days'} · ${state.wolvesDown} wolves fended · ${state.gathered} things gathered`,
        `Score ${state.score}`,
      ], 'Press Space or click to try again', best > 0 ? `Best score ${best}` : null);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
