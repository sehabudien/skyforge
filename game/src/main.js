// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game has two states: paused (build) and playing.
//
// ?seed=N fixes the cloud layout. ?shot=cover|collapse|build|result (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, PART_DEFS, STEP, VIEW } from './config.js';
import { createRandom } from './random.js';
import { createSounds } from './audio.js';
import { createParticles } from './particles.js';
import { createWorld } from './world.js';
import { createPart, updateSpecials } from './parts.js';
import { createTools } from './tools.js';
import { createGoals } from './goals.js';
import { createRenderer } from './render.js';
import { stageShot } from './demo.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const random = createRandom(seed);
const sounds = createSounds();
const particles = createParticles();
const world = createWorld(random, sounds, particles);
const goals = createGoals(world);
const tools = createTools(canvas, world, sounds);
const renderer = createRenderer(canvas, createRandom(seed + 1));

world.beforeStep = (w, dt) => updateSpecials(w, dt);
world.onEvent = (type, data) => goals.handle(type, data);

// ---- HUD: the DOM panels around the canvas ---------------------------------
const toolbar = document.getElementById('toolbar');
const challengeList = document.getElementById('challenges');
const statParts = document.getElementById('stat-parts');
const statHeight = document.getElementById('stat-height');
const statBest = document.getElementById('stat-best');
const windSlider = document.getElementById('wind');
const windValue = document.getElementById('wind-value');
const gravitySlider = document.getElementById('gravity');
const gravityValue = document.getElementById('gravity-value');
const playButton = document.getElementById('play');
const resetButton = document.getElementById('reset');
const clearButton = document.getElementById('clear');
const muteButton = document.getElementById('mute');

function buildToolbar() {
  toolbar.innerHTML = '';
  for (const def of PART_DEFS) {
    const button = document.createElement('button');
    button.className = 'part';
    button.dataset.part = def.id;
    button.innerHTML = `<span class="key">${def.key}</span><span class="name">${def.name}</span><span class="tip">${def.tip}</span>`;
    button.addEventListener('click', () => {
      sounds.ensure();
      tools.selectPart(def.id);
    });
    toolbar.appendChild(button);
  }
  const erase = document.createElement('button');
  erase.className = 'part erase';
  erase.dataset.part = 'erase';
  erase.innerHTML = '<span class="key">E</span><span class="name">Erase</span><span class="tip">Click a part to remove it</span>';
  erase.addEventListener('click', () => tools.toggleErase());
  toolbar.appendChild(erase);
}

function syncToolbar(selected) {
  for (const button of toolbar.querySelectorAll('button')) {
    button.classList.toggle('active', button.dataset.part === selected);
  }
}

function syncPlayButton() {
  playButton.textContent = world.state.playing ? '⏸ Pause (Space)' : '▶ Run (Space)';
}

function togglePlay() {
  sounds.ensure();
  world.setPlaying(!world.state.playing);
  syncPlayButton();
}

function resetWorld() {
  world.reset();
  goals.done.beacon = false;
  goals.done.chasm = false;
  goals.done.tower = false;
  goals.banner = null;
  world.setPlaying(false);
  syncPlayButton();
}

tools.onSelect = syncToolbar;
tools.onTogglePlay = togglePlay;
tools.onReset = resetWorld;

windSlider.addEventListener('input', () => {
  const value = Number(windSlider.value);
  world.setWind(value);
  windValue.textContent = value > 0 ? `→ ${value.toFixed(2)}` : value < 0 ? `← ${Math.abs(value).toFixed(2)}` : 'calm';
});
gravitySlider.addEventListener('input', () => {
  const value = Number(gravitySlider.value);
  world.setGravity(value);
  gravityValue.textContent = `${value.toFixed(2)}×`;
});
playButton.addEventListener('click', togglePlay);
resetButton.addEventListener('click', resetWorld);
clearButton.addEventListener('click', () => {
  resetWorld();
  goals.toast('Cleared — a fresh sky to build in.');
});
muteButton.addEventListener('click', () => {
  sounds.ensure();
  muteButton.textContent = sounds.toggleMute() ? '🔇 Muted' : '🔊 Sound';
});

buildToolbar();
syncToolbar(tools.selected);
syncPlayButton();

function syncHud() {
  // Parts standing now (cannon balls are shots, not construction).
  statParts.textContent = String(world.playerBodies.filter((b) => b.plugin.part?.type !== 'ball').length);
  statHeight.textContent = `${world.state.height} px`;
  statBest.textContent = `${goals.heightBest} px`;
  const items = goals.challengeList();
  challengeList.innerHTML = items
    .map((c) => {
      const bar = c.progress === null ? '' : `<span class="bar"><span style="width:${Math.round(c.progress * 100)}%"></span></span>`;
      return `<li class="${c.done ? 'done' : ''}"><span class="check">${c.done ? '✓' : '○'}</span><span><b>${c.name}</b><i>${c.detail}</i></span>${bar}</li>`;
    })
    .join('');
}

function runShot(name) {
  const scene = stageShot(name, { world, tools, goals });
  goals.update(0.016);
  syncHud();
  let painted = 0;
  function paint() {
    renderer.draw({ world, tools, goals, particles, screen: scene.screen });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = 'paused';
  let accumulator = 0;
  let last = performance.now();
  let frameCount = 0;
  goals.toast('Pick a part, click to build, Space to run it.');

  function frame(now) {
    const dt = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    frameCount += 1;
    screen = world.state.playing ? 'play' : 'paused';
    accumulator += dt;
    while (accumulator >= STEP / 1000) {
      world.step(STEP / 1000);
      accumulator -= STEP / 1000;
    }
    particles.update(dt);
    goals.update(dt);
    if (frameCount % 15 === 0) syncHud();
    renderer.draw({ world, tools, goals, particles, screen });
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

// A handle for debugging and play-testing from a console or a script.
window.__skyforge = { world, goals, tools, stageShot, createPart };
