// One job: the three challenges, the best-height record, and the banners and toasts
// that tell the player something happened. The world reports events; this file
// decides what they mean and what the HUD should say.
import { BEST_KEY, CHALLENGES, TOWER_TARGET } from './config.js';

export function createGoals(world) {
  const goals = {
    done: { beacon: false, chasm: false, tower: false },
    heightBest: 0,
    banner: null, // { title, sub, until }
    toasts: [], // { text, until }
    time: 0,
  };

  try {
    goals.heightBest = Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    goals.heightBest = 0;
  }

  function saveBest(value) {
    goals.heightBest = value;
    try {
      window.localStorage.setItem(BEST_KEY, String(value));
    } catch {
      // Storage can be off: the best then lasts this visit only.
    }
  }

  goals.showBanner = function showBanner(title, sub, seconds = 3) {
    goals.banner = { title, sub, until: goals.time + seconds };
  };

  goals.toast = function toast(text, seconds = 2.5) {
    goals.toasts.push({ text, until: goals.time + seconds });
    if (goals.toasts.length > 3) goals.toasts.shift();
  };

  goals.handle = function handle(type, data) {
    if (type === 'beacon' && !goals.done.beacon) {
      goals.done.beacon = true;
      goals.showBanner('BEACON TOUCHED!', 'Your build reached the sky crystal', 3.5);
    } else if (type === 'chasm' && !goals.done.chasm) {
      goals.done.chasm = true;
      goals.showBanner('CHASM CROSSED!', 'Your build landed on the far island', 3.5);
    } else if (type === 'lost') {
      goals.toast('A part fell into the clouds…');
    } else if (type === 'explosion') {
      goals.toast('Boom. That weld was not going to hold.');
    }
  };

  /** Called every frame with the frame time in seconds. */
  goals.update = function update(dt) {
    goals.time += dt;
    if (goals.banner && goals.time > goals.banner.until) goals.banner = null;
    goals.toasts = goals.toasts.filter((t) => goals.time < t.until);
    const height = world.state.height;
    if (height > goals.heightBest) saveBest(height);
    if (!goals.done.tower && height >= TOWER_TARGET) {
      goals.done.tower = true;
      goals.showBanner('SKY TOWER!', `Your build rose ${height} px above home island`, 3.5);
    }
  };

  goals.challengeList = function challengeList() {
    return CHALLENGES.map((c) => ({
      ...c,
      done: goals.done[c.id],
      progress: c.id === 'tower' ? Math.min(1, world.state.height / TOWER_TARGET) : null,
    }));
  };

  return goals;
}
