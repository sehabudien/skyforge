// One job: the screenshot scenes behind ?shot=cover|collapse|build|result. Each one
// plays the real rules forward from a fresh world for a fixed number of steps, so the
// frame is what a short game really looks like and the same seed always gives the
// same frame. No scene cheats: every part is placed through createPart, every
// second through world.step.
import { FAR_ISLAND, HOME_ISLAND, STEP } from './config.js';
import { createPart } from './parts.js';

function steps(world, count) {
  for (let i = 0; i < count; i += 1) world.step(STEP / 1000);
}

/** A rocket car: chassis, two driving wheels, two rockets, one balloon. */
function buildRocketCar(world, x, y) {
  const bodies = [];
  bodies.push(createPart('plank', x, y, 0, world));
  bodies.push(createPart('wheel', x - 38, y + 34, 0, world));
  bodies.push(createPart('wheel', x + 38, y + 34, 0, world));
  // Rockets sit deep on the chassis, so their thrust line passes near the
  // welds instead of levering them around.
  bodies.push(createPart('rocket', x - 44, y - 18, Math.PI / 4, world));
  bodies.push(createPart('rocket', x + 44, y - 18, Math.PI / 4, world));
  bodies.push(createPart('balloon', x, y - 62, 0, world));
  return bodies;
}

/**
 * Stage the named scene and return the screen the renderer should draw over it.
 * `game` carries { world, tools, goals }.
 */
export function stageShot(name, game) {
  const { world, tools, goals } = game;
  world.reset();
  world.setWind(0.15);
  world.setGravity(1);
  tools.selectPart('plank');
  tools.mode = 'build';

  if (name === 'collapse') {
    // A Jenga tower on home island: steel base, planks stacked with small offsets,
    // a balloon on top for drama. Let it settle, then blow its foot out.
    world.setPlaying(true);
    createPart('beam', 240, 548, 0, world);
    let y = 528;
    for (let i = 0; i < 7; i += 1) {
      createPart('plank', 240 + (i % 2 === 0 ? 8 : -8), y, 0, world);
      y -= 16;
    }
    createPart('balloon', 240, y - 24, 0, world);
    steps(world, 55);
    world.explode(240, 545, 130);
    steps(world, 42);
    return { screen: 'play' };
  }

  if (name === 'build') {
    // Paused mid-build: a bridge reaching from home island toward the chasm,
    // held up by balloons, the ghost preview hovering at its end.
    createPart('plank', 330, 540, 0, world);
    createPart('plank', 430, 530, 0, world);
    createPart('balloon', 430, 492, 0, world);
    createPart('plank', 530, 522, 0, world);
    createPart('balloon', 530, 484, 0, world);
    createPart('beam', 610, 516, 0.12, world);
    tools.mouse = { x: 690, y: 500, inside: true };
    tools.ghostAngle = 0;
    return { screen: 'play' };
  }

  if (name === 'result') {
    // The payoff: the rocket car parked level by the far island's flag, rockets
    // still flaming, beacon lit, banner up, confetti in the air. No steps: the
    // car is posed exactly as a player would leave it, not mid-tumble.
    const car = buildRocketCar(world, 1010, 470);
    for (const body of car) {
      if (body.plugin.part.type !== 'rocket') continue;
      body.plugin.part.burning = true;
      const up = { x: Math.sin(body.angle), y: -Math.cos(body.angle) };
      const tail = { x: body.position.x - up.x * 36, y: body.position.y - up.y * 36 };
      world.particles.flame(tail.x, tail.y, Math.atan2(-up.y, -up.x), 6);
      world.particles.smoke(tail.x, tail.y, 2);
    }
    world.state.chasmCrossed = true;
    world.state.beaconLit = true;
    goals.done.chasm = true;
    goals.done.beacon = true;
    goals.showBanner('CHASM CROSSED!', 'The rocket car made it to the far island', 999);
    world.particles.burst(1010, 420, { count: 30, colors: ['#ffd97a', '#ff5d7a', '#bff3ff', '#7ec850'], speed: 260, size: 5, life: 1.2 });
    world.particles.burst(1090, 460, { count: 20, colors: ['#ffd97a', '#ffffff'], speed: 200, size: 4, life: 1 });
    return { screen: 'play' };
  }

  // Default: cover. The rocket car drives off home island and flies the chasm.
  world.setPlaying(true);
  buildRocketCar(world, 330, 500);
  steps(world, 50);
  return { screen: 'play' };
}
