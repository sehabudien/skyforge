// One job: the parts themselves — building each body from its definition, and the
// per-tick behaviours that make them special: rockets burn, balloons lift, wheels
// drive, cannons fire, kegs wait for a knock.
import { CANNON_PERIOD, FAR_ISLAND, PART_BY_ID, ROCKET_FUEL } from './config.js';

const Matter = window.Matter;

/** All non-static bodies jointed to `body` (directly or through others). */
function connectedAssembly(world, body) {
  const seen = new Set([body]);
  const bodies = [body];
  let anchored = false;
  const queue = [body];
  while (queue.length > 0) {
    const current = queue.pop();
    for (const joint of world.joints) {
      const other = joint.bodyA === current ? joint.bodyB : joint.bodyB === current ? joint.bodyA : null;
      if (!other) continue;
      if (other.isStatic) {
        anchored = true;
        continue;
      }
      if (!seen.has(other)) {
        seen.add(other);
        bodies.push(other);
        queue.push(other);
      }
    }
  }
  return { bodies, anchored };
}

/** Build one part at (x, y, angle) and hand it to the world (which welds it). */
export function createPart(typeId, x, y, angle, world) {
  const def = PART_BY_ID[typeId];
  if (!def) return null;
  const common = {
    label: typeId,
    angle,
    friction: 0.6,
    frictionStatic: 0.9,
    restitution: 0.15,
    density: def.density,
    plugin: {
      part: {
        type: typeId,
        joint: def.joint,
        fuel: ROCKET_FUEL,
        timer: 0.4 + world.random() * 1.2,
        burning: false,
        born: world.state.time,
      },
    },
  };
  let body;
  if (def.shape === 'circle') {
    body = Matter.Bodies.circle(x, y, def.r, {
      ...common,
      friction: typeId === 'wheel' ? 0.9 : 0.4,
      restitution: typeId === 'balloon' ? 0.4 : 0.2,
    });
  } else {
    body = Matter.Bodies.rectangle(x, y, def.w, def.h, common);
  }
  if (typeId === 'anchor') body.isStatic = true;
  if (typeId === 'balloon') body.frictionAir = 0.02;
  if (typeId === 'rocket') {
    // A rocket holds its aim: infinite rotational inertia, so its own thrust
    // never levers it around its welds. It still translates with its build.
    Matter.Body.setInertia(body, Infinity);
  }
  world.addPlayerBody(body);
  return body;
}

/** A cannon ball: not a toolbar part, so goals ignore it. */
function fireBall(world, cannon) {
  const def = PART_BY_ID.cannon;
  const facing = { x: Math.cos(cannon.angle), y: Math.sin(cannon.angle) };
  const muzzle = {
    x: cannon.position.x + facing.x * (def.w / 2 + 14),
    y: cannon.position.y + facing.y * (def.w / 2 + 14),
  };
  const ball = Matter.Bodies.circle(muzzle.x, muzzle.y, 10, {
    label: 'ball',
    density: 0.003,
    friction: 0.4,
    restitution: 0.3,
    plugin: { part: { type: 'ball', joint: 0, born: world.state.time } },
  });
  Matter.Body.setVelocity(ball, { x: facing.x * 15, y: facing.y * 15 - 2 });
  Matter.Body.applyForce(cannon, cannon.position, { x: -facing.x * cannon.mass * 0.02, y: -facing.y * cannon.mass * 0.02 });
  // A shot is a projectile, not construction: no weld, no parts-built count.
  world.addPlayerBody(ball, false);
  world.state.partsBuilt -= 1; // a shot is not construction
  world.sounds.fire();
  world.particles.smoke(muzzle.x, muzzle.y, 4);
}

/**
 * Per-tick special behaviour, called by the loop before the engine steps.
 * Only runs while the simulation plays.
 */
export function updateSpecials(world, dt) {
  const gravity = world.engine.gravity.y;
  for (const body of [...world.playerBodies]) {
    const part = body.plugin.part;
    if (!part || body.isStatic) continue;
    if (part.type === 'rocket' && part.fuel > 0) {
      part.fuel -= dt;
      part.burning = true;
      const up = { x: Math.sin(body.angle), y: -Math.cos(body.angle) };
      Matter.Body.applyForce(body, body.position, {
        x: up.x * body.mass * 0.001 * gravity * 2.6,
        y: up.y * body.mass * 0.001 * gravity * 2.6,
      });
      const tail = {
        x: body.position.x - up.x * 36,
        y: body.position.y - up.y * 36,
      };
      world.particles.flame(tail.x, tail.y, Math.atan2(-up.y, -up.x), 3);
      if (part.fuel <= 0) world.particles.smoke(tail.x, tail.y, 3);
    } else if (part.type === 'balloon') {
      // Lift is shared across everything the balloon is welded to, but capped
      // at one balloon's strength: a lone balloon drifts up gently, one
      // balloon lifts about one plank, and a whole car barely notices it.
      // Anchored assemblies get no lift.
      const assembly = connectedAssembly(world, body);
      if (assembly.anchored) continue;
      const totalMass = assembly.bodies.reduce((sum, b) => sum + b.mass, 0);
      const weight = totalMass * 0.001 * gravity;
      const lift = Math.min(weight * 1.15, 0.0024 * gravity);
      for (const member of assembly.bodies) {
        Matter.Body.applyForce(member, member.position, {
          x: 0,
          y: (-lift * member.mass) / totalMass,
        });
      }
    } else if (part.type === 'wheel') {
      // Drive right, toward the chasm.
      body.torque = body.mass * 0.04;
    } else if (part.type === 'cannon') {
      part.timer -= dt;
      if (part.timer <= 0) {
        part.timer = CANNON_PERIOD;
        fireBall(world, body);
      }
    } else if (part.type === 'ball') {
      if (world.state.time - part.born > 4) world.removePlayerBody(body, true);
    }
  }
}

/** Remove the topmost player part under a point (the erase tool). */
export function removePartAt(world, x, y) {
  const body = world.bodyAt(x, y);
  if (!body) return null;
  world.particles.debris(body.position.x, body.position.y, '#9aa7b5', 6);
  world.removePlayerBody(body);
  return body;
}
