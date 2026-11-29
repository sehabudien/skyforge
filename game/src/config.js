// SKYFORGE — sky-island physics workshop. One job: every number the game agrees on.
export const VIEW = { width: 1280, height: 720 };
export const STEP = 1000 / 60;
export const BEST_KEY = 'skyforge-best-height';

// The two floating islands and the prize floating above the far one.
export const HOME_ISLAND = { x: 60, y: 560, w: 360, h: 64 };
export const FAR_ISLAND = { x: 880, y: 520, w: 340, h: 76 };
export const BEACON = { x: 1030, y: 168, r: 48 };
export const FLAG = { x: 1090, y: 520 };

// Sunset palette. Everything drawn uses these, so the screenshots share one look.
export const SKY = {
  top: '#241a4d',
  mid: '#7a3b6e',
  low: '#e2603f',
  horizon: '#ffc46b',
  sun: '#ffd97a',
  sunCore: '#fff3c4',
  cloud: 'rgba(255, 214, 178, 0.55)',
  cloudFar: 'rgba(190, 150, 220, 0.35)',
  grass: '#7ec850',
  grassDark: '#4f9e3a',
  rock: '#6b4a63',
  rockDark: '#4a3049',
};

// One entry per toolbar slot. `key` is the keyboard shortcut, `w`/`h` the body size in
// pixels, `density` the Matter density, `joint` how much pull a weld to it survives.
export const PART_DEFS = [
  { id: 'plank', key: '1', name: 'Plank', tip: 'Light wood — long spans, weak joints', w: 120, h: 14, shape: 'rect', density: 0.0011, joint: 1.0, color: '#c98f4e', dark: '#8a5a28', cost: 1 },
  { id: 'beam', key: '2', name: 'Steel Beam', tip: 'Heavy and strong — holds towers up', w: 150, h: 16, shape: 'rect', density: 0.0042, joint: 2.6, color: '#9aa7b5', dark: '#5d6b7a', cost: 2 },
  { id: 'wheel', key: '3', name: 'Wheel', tip: 'Motorised — drives while the sim runs', w: 52, h: 52, shape: 'circle', r: 26, density: 0.002, joint: 1.4, color: '#3d3a4d', dark: '#232030', cost: 2 },
  { id: 'balloon', key: '4', name: 'Balloon', tip: 'Lifts anything it is welded to', w: 60, h: 60, shape: 'circle', r: 30, density: 0.00012, joint: 0.8, color: '#ff5d7a', dark: '#c22c4c', cost: 2 },
  { id: 'rocket', key: '5', name: 'Rocket', tip: 'Thrust while the sim runs — 4 s of fuel', w: 40, h: 64, shape: 'rect', density: 0.0016, joint: 1.8, color: '#e8e4da', dark: '#8f8a7c', cost: 3 },
  { id: 'cannon', key: '6', name: 'Cannon', tip: 'Fires a ball every couple of seconds', w: 64, h: 50, shape: 'rect', density: 0.0045, joint: 2.2, color: '#4d5a6b', dark: '#2c3542', cost: 3 },
  { id: 'bomb', key: '7', name: 'Powder Keg', tip: 'Blows on a hard knock — breaks joints', w: 36, h: 36, shape: 'circle', r: 18, density: 0.0028, joint: 1.0, color: '#2b2b33', dark: '#14141a', cost: 2 },
  { id: 'anchor', key: '8', name: 'Anchor Pin', tip: 'Pins whatever it touches to the sky', w: 28, h: 28, shape: 'circle', r: 14, density: 0.0, joint: 4.0, color: '#ffd97a', dark: '#b98a2e', cost: 1 },
];

export const PART_BY_ID = Object.fromEntries(PART_DEFS.map((d) => [d.id, d]));

// The three challenges the HUD tracks. `check` is named here; goals.js owns the logic.
export const CHALLENGES = [
  { id: 'beacon', name: 'Touch the Beacon', detail: 'Get any part into the crystal glow' },
  { id: 'chasm', name: 'Cross the Chasm', detail: 'Land any part on the far island' },
  { id: 'tower', name: 'Sky Tower', detail: 'Raise a part 420 px above home island' },
];

export const TOWER_TARGET = 420;
export const ROCKET_FUEL = 4; // seconds of burn
export const CANNON_PERIOD = 1.7; // seconds between shots
export const BOMB_RADIUS = 150;
export const BOMB_JOINT_BREAK = 2.2; // joint strength a blast overcomes
export const JOINT_STRETCH = 1.9; // length multiple at which a weld snaps
