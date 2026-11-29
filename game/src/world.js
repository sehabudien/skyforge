// One job: the simulated world — the Matter engine, the two islands, the beacon,
// the wind, and the rules that break things: welds that snap, kegs that blow,
// balloons that pop, parts that fall into the clouds.
import { BEACON, BOMB_JOINT_BREAK, BOMB_RADIUS, FAR_ISLAND, HOME_ISLAND, PART_BY_ID } from './config.js';

const Matter = window.Matter;

/** World-space point of a constraint anchor (a body-local offset). */
function anchorWorld(body, point) {
  const cos = Math.cos(body.angle);
  const sin = Math.sin(body.angle);
  return {
    x: body.position.x + point.x * cos - point.y * sin,
    y: body.position.y + point.x * sin + point.y * cos,
  };
}

/** Body-local offset of a world-space point. */
function toLocal(body, p) {
  const dx = p.x - body.position.x;
  const dy = p.y - body.position.y;
  const cos = Math.cos(-body.angle);
  const sin = Math.sin(-body.angle);
  return { x: dx * cos - dy * sin, y: dx * sin + dy * cos };
}

function overlapRect(a, b) {
  return {
    min: { x: Math.max(a.min.x, b.min.x), y: Math.max(a.min.y, b.min.y) },
    max: { x: Math.min(a.max.x, b.max.x), y: Math.min(a.max.y, b.max.y) },
  };
}

function overlapCentre(a, b) {
  const r = overlapRect(a, b);
  return { x: (r.min.x + r.max.x) / 2, y: (r.min.y + r.max.y) / 2 };
}

/** Two anchors across an overlap, so a rigid weld locks the relative angle. */
function weldAnchors(rect) {
  const w = rect.max.x - rect.min.x;
  const h = rect.max.y - rect.min.y;
  if (w >= h) {
    const cy = (rect.min.y + rect.max.y) / 2;
    return [
      { x: rect.min.x + w * 0.15, y: cy },
      { x: rect.min.x + w * 0.85, y: cy },
    ];
  }
  const cx = (rect.min.x + rect.max.x) / 2;
  return [
    { x: cx, y: rect.min.y + h * 0.15 },
    { x: cx, y: rect.min.y + h * 0.85 },
  ];
}

/** True for bodies that weld rigidly (rectangles); wheels, balloons and kegs pin. */
function isRigid(body) {
  const type = body.plugin.part?.type;
  if (type === 'island') return true;
  const def = type ? PART_BY_ID[type] : null;
  return def ? def.shape === 'rect' : true;
}

export function createWorld(random, sounds, particles) {
  const engine = Matter.Engine.create({ enableSleeping: false });
  engine.gravity.y = 1;
  // More solver passes than Matter's defaults: welds between player parts
  // stay rigid instead of sagging and spinning under thrust.
  engine.positionIterations = 10;
  engine.velocityIterations = 8;
  engine.constraintIterations = 4;

  const home = Matter.Bodies.rectangle(
    HOME_ISLAND.x + HOME_ISLAND.w / 2, HOME_ISLAND.y + HOME_ISLAND.h / 2,
    HOME_ISLAND.w, HOME_ISLAND.h,
    { isStatic: true, label: 'island', friction: 0.9, plugin: { part: { type: 'island', joint: 4 } } },
  );
  const far = Matter.Bodies.rectangle(
    FAR_ISLAND.x + FAR_ISLAND.w / 2, FAR_ISLAND.y + FAR_ISLAND.h / 2,
    FAR_ISLAND.w, FAR_ISLAND.h,
    { isStatic: true, label: 'island', friction: 0.9, plugin: { part: { type: 'island', joint: 4 } } },
  );
  Matter.Composite.add(engine.world, [home, far]);

  const world = {
    engine,
    home,
    far,
    random,
    sounds,
    particles,
    playerBodies: [],
    joints: [],
    beforeStep: null,
    onEvent: () => {},
    state: {
      playing: false,
      time: 0,
      wind: 0.15,
      gravity: 1,
      partsBuilt: 0,
      height: 0,
      heightBest: 0,
      beaconLit: false,
      chasmCrossed: false,
      lost: 0,
    },
  };

  function jointStrength(a, b) {
    const ja = a.plugin.part?.joint ?? 1;
    const jb = b.plugin.part?.joint ?? 1;
    return Math.min(ja, jb);
  }

  function addJoint(bodyA, bodyB, anchor, rigid = false) {
    const strength = jointStrength(bodyA, bodyB);
    const constraint = Matter.Constraint.create({
      bodyA,
      pointA: toLocal(bodyA, anchor),
      bodyB,
      pointB: toLocal(bodyB, anchor),
      stiffness: rigid ? 1 : 0.9,
      damping: rigid ? 0.3 : 0.15,
      length: 0,
    });
    const joint = { constraint, strength, bodyA, bodyB, born: world.state.time };
    Matter.Composite.add(engine.world, constraint);
    world.joints.push(joint);
    return joint;
  }

  function jointsOf(body) {
    return world.joints.filter((j) => j.bodyA === body || j.bodyB === body);
  }

  world.breakJoint = function breakJoint(joint, silent = false) {
    const index = world.joints.indexOf(joint);
    if (index === -1) return;
    world.joints.splice(index, 1);
    Matter.Composite.remove(engine.world, joint.constraint);
    if (!silent) {
      const a = anchorWorld(joint.bodyA, joint.constraint.pointA);
      const b = anchorWorld(joint.bodyB, joint.constraint.pointB);
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      particles.debris(mid.x, mid.y, '#c98f4e', 5);
      sounds.crack();
      world.onEvent('jointBreak', { x: mid.x, y: mid.y });
    }
  };

  /** Weld a fresh body to whatever it touches: other parts, islands, anchors.
   *  Two rectangles weld rigidly (two anchors, so the angle holds); a wheel,
   *  balloon or keg pins on one anchor, so it can spin or swing. Circles that
   *  roll or float (wheel, balloon, keg) never weld to an island — a wheel
   *  parked on the grass must still roll. A fresh weld gets half a second to
   *  settle before any knock can snap it, so placing a part never blows the
   *  build apart on its first frames. */
  world.weld = function weld(body) {
    const type = body.plugin.part?.type;
    const singlePin = type === 'wheel' || type === 'balloon' || type === 'bomb';
    const islandWeld = !singlePin;
    const others = [...world.playerBodies, ...(islandWeld ? [home, far] : [])].filter((o) => o !== body);
    let welds = 0;
    for (const other of others) {
      if (welds >= 4 || jointsOf(body).length >= 4) break;
      if (jointsOf(body).some((j) => j.bodyA === other || j.bodyB === other)) continue;
      const expanded = {
        min: { x: other.bounds.min.x - 4, y: other.bounds.min.y - 4 },
        max: { x: other.bounds.max.x + 4, y: other.bounds.max.y + 4 },
      };
      if (!Matter.Bounds.overlaps(body.bounds, expanded)) continue;
      const rect = overlapRect(body.bounds, other.bounds);
      if (isRigid(body) && isRigid(other)) {
        for (const anchor of weldAnchors(rect)) addJoint(body, other, anchor, true);
        welds += 2;
      } else {
        addJoint(body, other, overlapCentre(body.bounds, other.bounds), false);
        welds += 1;
      }
      if (singlePin) break;
    }
    return welds;
  };

  world.addPlayerBody = function addPlayerBody(body, weldIt = true) {
    Matter.Composite.add(engine.world, body);
    world.playerBodies.push(body);
    world.state.partsBuilt += 1;
    if (weldIt) world.weld(body);
    return body;
  };

  world.removePlayerBody = function removePlayerBody(body, silent = false) {
    const index = world.playerBodies.indexOf(body);
    if (index === -1) return false;
    world.playerBodies.splice(index, 1);
    for (const joint of [...jointsOf(body)]) world.breakJoint(joint, true);
    Matter.Composite.remove(engine.world, body);
    if (!silent) world.onEvent('partRemoved', { body });
    return true;
  };

  world.explode = function explode(x, y, radius = BOMB_RADIUS) {
    sounds.boom();
    particles.burst(x, y, { count: 26, colors: ['#ffb13d', '#ff5d3d', '#ffd97a'], speed: 420, size: 6, life: 0.9 });
    particles.smoke(x, y, 12);
    particles.ring(x, y);
    particles.addShake(12);
    for (const body of [...world.playerBodies]) {
      const dx = body.position.x - x;
      const dy = body.position.y - y;
      const d = Math.hypot(dx, dy);
      if (d > radius + 60) continue;
      const push = Math.max(0, 1 - d / (radius + 60));
      Matter.Body.applyForce(body, body.position, {
        x: (dx / (d || 1)) * body.mass * 0.05 * push,
        y: (dy / (d || 1)) * body.mass * 0.05 * push - body.mass * 0.012 * push,
      });
      if (body.plugin.part?.type === 'bomb') {
        world.removePlayerBody(body, true);
        continue;
      }
      if (d < radius) {
        for (const joint of [...jointsOf(body)]) {
          if (joint.strength < BOMB_JOINT_BREAK) world.breakJoint(joint);
        }
      }
    }
    world.onEvent('explosion', { x, y });
  };

  world.setPlaying = function setPlaying(playing) {
    world.state.playing = playing;
    world.onEvent(playing ? 'play' : 'pause', {});
  };

  world.setWind = function setWind(wind) {
    world.state.wind = wind;
  };

  world.setGravity = function setGravity(gravity) {
    world.state.gravity = gravity;
    engine.gravity.y = gravity;
  };

  world.reset = function reset() {
    for (const body of [...world.playerBodies]) {
      Matter.Composite.remove(engine.world, body);
    }
    for (const joint of [...world.joints]) {
      Matter.Composite.remove(engine.world, joint.constraint);
    }
    world.playerBodies.length = 0;
    world.joints.length = 0;
    particles.clear();
    world.state.time = 0;
    world.state.partsBuilt = 0;
    world.state.height = 0;
    world.state.beaconLit = false;
    world.state.chasmCrossed = false;
    world.state.lost = 0;
    world.onEvent('reset', {});
  };

  world.bodyAt = function bodyAt(x, y) {
    const found = Matter.Query.point(world.playerBodies, { x, y });
    return found.length > 0 ? found[found.length - 1] : null;
  };

  /** One fixed step. `dt` is seconds. */
  world.step = function step(dt) {
    if (!world.state.playing) return;
    world.state.time += dt;
    if (world.beforeStep) world.beforeStep(world, dt);
    // Wind: a gentle sideways push on everything the player built.
    if (world.state.wind !== 0) {
      const gust = 1 + 0.35 * Math.sin(world.state.time * 0.7);
      for (const body of world.playerBodies) {
        if (body.isStatic) continue;
        Matter.Body.applyForce(body, body.position, {
          x: body.mass * 0.00012 * world.state.wind * gust,
          y: 0,
        });
      }
    }
    Matter.Engine.update(engine, dt * 1000);

    // Welds snap when their anchors are pulled too far apart — but never in
    // their first half-second, while the solver settles the placement.
    for (const joint of [...world.joints]) {
      if (world.state.time - joint.born < 0.5) continue;
      if (!world.playerBodies.includes(joint.bodyA) && joint.bodyA !== home && joint.bodyA !== far) continue;
      if (!world.playerBodies.includes(joint.bodyB) && joint.bodyB !== home && joint.bodyB !== far) continue;
      const a = anchorWorld(joint.bodyA, joint.constraint.pointA);
      const b = anchorWorld(joint.bodyB, joint.constraint.pointB);
      const stretch = Math.hypot(a.x - b.x, a.y - b.y);
      // Welds hold under sustained thrust; they snap on hard knocks and blasts
      // (collision and explosion breaking), not from being pulled steadily.
      if (stretch > (20 + joint.strength * 12) * 2.0) world.breakJoint(joint);
    }

    // Goals, height and the void.
    let top = HOME_ISLAND.y;
    for (const body of [...world.playerBodies]) {
      const type = body.plugin.part?.type;
      if (type === 'ball') continue;
      if (body.position.y > 980 || body.position.x < -240 || body.position.x > 1560) {
        world.removePlayerBody(body, true);
        world.state.lost += 1;
        world.onEvent('lost', { body });
        continue;
      }
      top = Math.min(top, body.bounds.min.y);
      if (!world.state.beaconLit) {
        const d = Math.hypot(body.position.x - BEACON.x, body.position.y - BEACON.y);
        if (d < BEACON.r + 14) {
          world.state.beaconLit = true;
          particles.ring(BEACON.x, BEACON.y, '#bff3ff');
          particles.burst(BEACON.x, BEACON.y, { count: 24, colors: ['#bff3ff', '#ffffff', '#ffd97a'], speed: 220, size: 4, life: 1 });
          sounds.chime();
          world.onEvent('beacon', { body });
        }
      }
      if (!world.state.chasmCrossed && body.position.x > FAR_ISLAND.x + 40 && body.position.y < FAR_ISLAND.y + 30) {
        world.state.chasmCrossed = true;
        sounds.chime();
        world.onEvent('chasm', { body });
      }
    }
    const height = Math.max(0, Math.round(HOME_ISLAND.y - top));
    world.state.height = height;
    if (height > world.state.heightBest) world.state.heightBest = height;
  };

  // Hard knocks: sparks, thuds, snapped welds, popped balloons, lit kegs.
  // Two bodies already welded to each other are not an impact — their overlap
  // is the weld itself, so their collisions are skipped outright.
  Matter.Events.on(engine, 'collisionStart', (event) => {
    for (const pair of event.pairs) {
      const { bodyA, bodyB } = pair;
      if (world.joints.some((j) => (j.bodyA === bodyA && j.bodyB === bodyB) || (j.bodyA === bodyB && j.bodyB === bodyA))) continue;
      const speed = Math.hypot(
        bodyA.velocity.x - bodyB.velocity.x,
        bodyA.velocity.y - bodyB.velocity.y,
      );
      if (speed < 2.5) continue;
      const x = (bodyA.position.x + bodyB.position.x) / 2;
      const y = (bodyA.position.y + bodyB.position.y) / 2;
      if (speed > 4) {
        particles.burst(x, y, { count: Math.min(16, Math.round(speed)), speed: speed * 22, size: 3, life: 0.5 });
        sounds.thunk(Math.min(1, speed / 12));
      }
      for (const body of [bodyA, bodyB]) {
        const type = body.plugin.part?.type;
        if (!type || !world.playerBodies.includes(body)) continue;
        // A fresh part gets half a second to settle before knocks count.
        if (world.state.time - (body.plugin.part.born ?? -10) < 0.5) continue;
        if (type === 'bomb' && speed > 5.5) {
          world.explode(body.position.x, body.position.y);
          return;
        }
        if (type === 'balloon' && speed > 5.5) {
          particles.burst(body.position.x, body.position.y, { count: 18, colors: ['#ff5d7a', '#ffffff'], speed: 200, size: 4, life: 0.6 });
          sounds.pop();
          world.removePlayerBody(body, true);
          world.onEvent('pop', { body });
          return;
        }
        if (speed > 8) {
          for (const joint of [...jointsOf(body)]) {
            if (joint.strength < 1.6 && random() < 0.4) world.breakJoint(joint);
          }
        }
      }
    }
  });

  return world;
}
