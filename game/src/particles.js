// One job: everything that flies, fades or shakes — sparks, smoke, flame, debris,
// floating score text — plus the screen shake that sells an impact.
export function createParticles() {
  const parts = [];
  const texts = [];
  let shake = 0;

  function add(part) {
    part.life = part.maxLife;
    parts.push(part);
    if (parts.length > 700) parts.splice(0, parts.length - 700);
  }

  return {
    get count() {
      return parts.length;
    },
    addShake(amount) {
      shake = Math.min(18, shake + amount);
    },
    /** The offset the renderer applies this frame; call once per frame. */
    shakeOffset() {
      if (shake < 0.2) return { x: 0, y: 0 };
      const s = shake;
      shake *= 0.86;
      return { x: (Math.random() * 2 - 1) * s, y: (Math.random() * 2 - 1) * s };
    },
    burst(x, y, { count = 14, colors = ['#ffd97a', '#ff9a5d', '#fff3c4'], speed = 260, size = 4, gravity = 500, life = 0.7 } = {}) {
      for (let i = 0; i < count; i += 1) {
        const angle = Math.random() * Math.PI * 2;
        const v = speed * (0.3 + Math.random() * 0.7);
        add({
          kind: 'spark', x, y,
          vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 60,
          size: size * (0.5 + Math.random()), color: colors[i % colors.length],
          gravity, maxLife: life * (0.6 + Math.random() * 0.6),
        });
      }
    },
    smoke(x, y, count = 6) {
      for (let i = 0; i < count; i += 1) {
        add({
          kind: 'smoke', x: x + (Math.random() * 2 - 1) * 8, y: y + (Math.random() * 2 - 1) * 8,
          vx: (Math.random() * 2 - 1) * 20, vy: -30 - Math.random() * 40,
          size: 8 + Math.random() * 14, color: 'rgba(220, 205, 200, 0.5)',
          gravity: -60, maxLife: 1.1 + Math.random() * 0.8,
        });
      }
    },
    flame(x, y, angle, count = 3) {
      for (let i = 0; i < count; i += 1) {
        const spread = 0.35;
        const a = angle + (Math.random() * 2 - 1) * spread;
        const v = 180 + Math.random() * 160;
        add({
          kind: 'flame', x, y,
          vx: Math.cos(a) * v, vy: Math.sin(a) * v,
          size: 5 + Math.random() * 7, color: Math.random() < 0.5 ? '#ffb13d' : '#ff5d3d',
          gravity: 0, maxLife: 0.25 + Math.random() * 0.25,
        });
      }
    },
    debris(x, y, color, count = 8) {
      for (let i = 0; i < count; i += 1) {
        const angle = Math.random() * Math.PI * 2;
        const v = 80 + Math.random() * 220;
        add({
          kind: 'debris', x, y,
          vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 120,
          size: 3 + Math.random() * 5, color, rotation: Math.random() * Math.PI,
          vr: (Math.random() * 2 - 1) * 9, gravity: 700, maxLife: 0.9 + Math.random() * 0.7,
        });
      }
    },
    ring(x, y, color = '#ffd97a') {
      add({ kind: 'ring', x, y, vx: 0, vy: 0, size: 6, color, gravity: 0, maxLife: 0.6 });
    },
    text(x, y, message, color = '#fff3c4') {
      texts.push({ x, y, message, color, life: 1.6, maxLife: 1.6 });
    },
    update(dt) {
      for (let i = parts.length - 1; i >= 0; i -= 1) {
        const p = parts[i];
        p.life -= dt;
        if (p.life <= 0) {
          parts.splice(i, 1);
          continue;
        }
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.vr !== undefined) p.rotation += p.vr * dt;
      }
      for (let i = texts.length - 1; i >= 0; i -= 1) {
        const t = texts[i];
        t.life -= dt;
        t.y -= 34 * dt;
        if (t.life <= 0) texts.splice(i, 1);
      }
    },
    draw(ctx) {
      for (const p of parts) {
        const a = Math.max(0, p.life / p.maxLife);
        if (p.kind === 'smoke') {
          ctx.globalAlpha = a * 0.5;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (1.6 - a * 0.6), 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === 'ring') {
          ctx.globalAlpha = a;
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size + (1 - a) * 46, 0, Math.PI * 2);
          ctx.stroke();
        } else if (p.kind === 'debris') {
          ctx.globalAlpha = a;
          ctx.fillStyle = p.color;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.7);
          ctx.restore();
        } else {
          ctx.globalAlpha = a;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (0.4 + a * 0.6), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      ctx.textAlign = 'center';
      ctx.font = 'bold 22px system-ui, sans-serif';
      for (const t of texts) {
        const a = Math.max(0, t.life / t.maxLife);
        ctx.globalAlpha = a;
        ctx.fillStyle = t.color;
        ctx.strokeStyle = 'rgba(20, 10, 40, 0.8)';
        ctx.lineWidth = 4;
        ctx.strokeText(t.message, t.x, t.y);
        ctx.fillText(t.message, t.x, t.y);
      }
      ctx.globalAlpha = 1;
    },
    clear() {
      parts.length = 0;
      texts.length = 0;
      shake = 0;
    },
  };
}
