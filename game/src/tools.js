// One job: hands on the game — the mouse, the keyboard and the ghost preview.
// Click places a part, drag moves one, E erases, wheel or [ ] turns the ghost,
// Space runs or pauses the world. The DOM toolbar talks to this file through the
// same selectPart() the keyboard uses, so both stay in sync.
import { PART_BY_ID, PART_DEFS } from './config.js';
import { createPart, removePartAt } from './parts.js';

const Matter = window.Matter;

export function createTools(canvas, world, sounds) {
  const tools = {
    selected: 'plank',
    mode: 'build', // 'build' | 'erase'
    mouse: { x: -100, y: -100, inside: false },
    ghostAngle: 0,
    dragging: null, // { body, constraint } while playing, or { body } while paused
    onSelect: () => {},
    onTogglePlay: () => {},
    onReset: () => {},
  };

  function toCanvas(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  tools.selectPart = function selectPart(id) {
    if (!PART_BY_ID[id]) return;
    tools.selected = id;
    tools.mode = 'build';
    tools.onSelect(id);
  };

  tools.toggleErase = function toggleErase() {
    tools.mode = tools.mode === 'erase' ? 'build' : 'erase';
    tools.onSelect(tools.mode === 'erase' ? 'erase' : tools.selected);
  };

  function startDrag(point) {
    const body = world.bodyAt(point.x, point.y);
    if (!body || body.isStatic) return false;
    if (world.state.playing) {
      const constraint = Matter.Constraint.create({
        pointA: point,
        bodyB: body,
        pointB: { x: 0, y: 0 },
        stiffness: 0.06,
        damping: 0.12,
        length: 0,
      });
      Matter.Composite.add(world.engine.world, constraint);
      tools.dragging = { body, constraint };
    } else {
      tools.dragging = { body, offset: { x: body.position.x - point.x, y: body.position.y - point.y } };
    }
    return true;
  }

  function moveDrag(point) {
    if (!tools.dragging) return;
    if (tools.dragging.constraint) {
      tools.dragging.constraint.pointA = point;
    } else {
      Matter.Body.setPosition(tools.dragging.body, {
        x: point.x + tools.dragging.offset.x,
        y: point.y + tools.dragging.offset.y,
      });
      Matter.Body.setVelocity(tools.dragging.body, { x: 0, y: 0 });
      Matter.Body.setAngularVelocity(tools.dragging.body, 0);
    }
  }

  function endDrag() {
    if (!tools.dragging) return;
    if (tools.dragging.constraint) Matter.Composite.remove(world.engine.world, tools.dragging.constraint);
    tools.dragging = null;
  }

  canvas.addEventListener('pointerdown', (event) => {
    sounds.ensure();
    const point = toCanvas(event);
    tools.mouse = { ...point, inside: true };
    canvas.setPointerCapture(event.pointerId);
    if (tools.mode === 'erase') {
      removePartAt(world, point.x, point.y);
      return;
    }
    // A drag on an existing part moves it; a click on empty sky places a new one.
    if (startDrag(point)) return;
    const body = createPart(tools.selected, point.x, point.y, tools.ghostAngle, world);
    if (body) {
      sounds.thunk(0.35);
      world.particles.burst(point.x, point.y, { count: 5, speed: 90, size: 3, life: 0.4 });
    }
  });

  canvas.addEventListener('pointermove', (event) => {
    const point = toCanvas(event);
    tools.mouse = { ...point, inside: true };
    if (tools.dragging) moveDrag(point);
  });

  canvas.addEventListener('pointerup', () => endDrag());
  canvas.addEventListener('pointercancel', () => endDrag());
  canvas.addEventListener('pointerleave', () => {
    tools.mouse.inside = false;
    endDrag();
  });

  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    tools.ghostAngle += (event.deltaY > 0 ? 1 : -1) * (Math.PI / 12);
  }, { passive: false });

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const def = PART_DEFS.find((d) => d.key === event.key);
    if (def) {
      tools.selectPart(def.id);
      return;
    }
    if (event.code === 'Space') {
      event.preventDefault();
      tools.onTogglePlay();
    } else if (event.key === 'e' || event.key === 'E') {
      tools.toggleErase();
    } else if (event.key === 'r' || event.key === 'R') {
      tools.onReset();
    } else if (event.key === '[') {
      tools.ghostAngle -= Math.PI / 12;
    } else if (event.key === ']') {
      tools.ghostAngle += Math.PI / 12;
    }
  });

  return tools;
}
