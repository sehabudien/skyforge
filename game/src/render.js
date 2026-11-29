// One job: painting — the sunset sky, the islands, every part with its own texture,
// the ghost preview, the banners. Nothing here simulates; it only shows the world.
import { BEACON, FAR_ISLAND, FLAG, HOME_ISLAND, PART_BY_ID, SKY, TOWER_TARGET, VIEW } from './config.js';

function anchorWorld(body, point) {
  const cos = Math.cos(body.angle);
  const sin = Math.sin(body.angle);
  return {
    x: body.position.x + point.x * cos - point.y * sin,
    y: body.position.y + point.x * sin + point.y * cos,
  };
}

export function createRenderer(canvas, random) {
  const ctx = canvas.getContext('2d');

  // Clouds are placed once from the seeded stream, then drift forever.
  const clouds = [];
  for (let i = 0; i < 9; i += 1) {
    clouds.push({
      x: random() * VIEW.width,
      y: 40 + random() * 260,
      s: 0.6 + random() * 1.1,
      speed: 4 + random() * 9,
      far: i % 3 === 0,
    });
  }
  const streaks = [];
  for (let i = 0; i < 6; i += 1) {
    streaks.push({ x: random() * VIEW.width, y: 90 + random() * 420, len: 26 + random() * 40 });
  }

  function drawSky(time) {
    const gradient = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    gradient.addColorStop(0, SKY.top);
    gradient.addColorStop(0.45, SKY.mid);
    gradient.addColorStop(0.75, SKY.low);
    gradient.addColorStop(1, SKY.horizon);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    // Sun, low and warm, with a soft halo.
    const sunX = 230;
    const sunY = 118;
    const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 150);
    halo.addColorStop(0, 'rgba(255, 243, 196, 0.9)');
    halo.addColorStop(0.35, 'rgba(255, 217, 122, 0.45)');
    halo.addColorStop(1, 'rgba(255, 217, 122, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(sunX - 150, sunY - 150, 300, 300);
    ctx.fillStyle = SKY.sunCore;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
    ctx.fill();

    // Clouds drift with the wind; far ones are fainter and slower.
    for (const cloud of clouds) {
      const x = ((cloud.x + time * cloud.speed) % (VIEW.width + 260)) - 130;
      ctx.fillStyle = cloud.far ? SKY.cloudFar : SKY.cloud;
      ctx.beginPath();
      ctx.ellipse(x, cloud.y, 52 * cloud.s, 15 * cloud.s, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 34 * cloud.s, cloud.y + 5, 38 * cloud.s, 12 * cloud.s, 0, 0, Math.PI * 2);
      ctx.ellipse(x - 36 * cloud.s, cloud.y + 6, 32 * cloud.s, 11 * cloud.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Distant islands, just silhouettes in the haze.
    ctx.fillStyle = 'rgba(74, 48, 73, 0.5)';
    islandSilhouette(620, 300, 190, 26);
    islandSilhouette(1060, 380, 150, 22);
    islandSilhouette(120, 330, 130, 20);
  }

  function islandSilhouette(x, y, w, h) {
    ctx.beginPath();
    ctx.moveTo(x - w / 2, y);
    ctx.lineTo(x + w / 2, y);
    ctx.lineTo(x + w / 5, y + h * 2.4);
    ctx.lineTo(x - w / 5, y + h * 2.4);
    ctx.closePath();
    ctx.fill();
  }

  function drawIsland(island, isHome) {
    const { x, y, w, h } = island;
    // Rock underside, tapering down to a point.
    ctx.fillStyle = SKY.rock;
    ctx.beginPath();
    ctx.moveTo(x, y + 8);
    ctx.lineTo(x + w, y + 8);
    ctx.lineTo(x + w * 0.68, y + h + 58);
    ctx.lineTo(x + w * 0.32, y + h + 58);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = SKY.rockDark;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.32, y + h + 58);
    ctx.lineTo(x + w * 0.68, y + h + 58);
    ctx.lineTo(x + w * 0.5, y + h + 96);
    ctx.closePath();
    ctx.fill();
    // Grass cap.
    ctx.fillStyle = SKY.grassDark;
    ctx.fillRect(x - 4, y - 2, w + 8, 14);
    ctx.fillStyle = SKY.grass;
    ctx.fillRect(x - 4, y - 6, w + 8, 10);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(x - 4, y - 6, w + 8, 3);
    if (isHome) {
      // The workshop sign.
      ctx.fillStyle = '#5d3a1a';
      ctx.fillRect(x + 26, y - 52, 6, 48);
      ctx.fillStyle = '#c98f4e';
      ctx.strokeStyle = '#5d3a1a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(x - 8, y - 86, 132, 38, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#2b1a08';
      ctx.font = 'bold 19px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SKYFORGE', x + 58, y - 61);
    } else {
      // The far island's flag.
      ctx.strokeStyle = '#3a2a1a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(FLAG.x, FLAG.y - 64);
      ctx.lineTo(FLAG.x, FLAG.y);
      ctx.stroke();
      ctx.fillStyle = '#ffd97a';
      ctx.beginPath();
      ctx.moveTo(FLAG.x, FLAG.y - 64);
      ctx.lineTo(FLAG.x + 44, FLAG.y - 52);
      ctx.lineTo(FLAG.x, FLAG.y - 40);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawBeacon(time, lit) {
    const pulse = 0.75 + 0.25 * Math.sin(time * 2.4);
    const glowR = (lit ? 95 : 70) * pulse;
    const glow = ctx.createRadialGradient(BEACON.x, BEACON.y, 6, BEACON.x, BEACON.y, glowR);
    glow.addColorStop(0, lit ? 'rgba(191, 243, 255, 0.95)' : 'rgba(191, 243, 255, 0.6)');
    glow.addColorStop(1, 'rgba(191, 243, 255, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(BEACON.x - glowR, BEACON.y - glowR, glowR * 2, glowR * 2);
    // The crystal: two crossed diamonds.
    ctx.save();
    ctx.translate(BEACON.x, BEACON.y);
    ctx.rotate(Math.sin(time * 0.8) * 0.08);
    ctx.fillStyle = lit ? '#dff8ff' : '#9fdcf0';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -30);
    ctx.lineTo(16, 0);
    ctx.lineTo(0, 30);
    ctx.lineTo(-16, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.moveTo(0, -30);
    ctx.lineTo(7, -4);
    ctx.lineTo(0, 6);
    ctx.lineTo(-7, -4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawPart(body) {
    const part = body.plugin.part;
    if (!part) return;
    const def = PART_BY_ID[part.type];
    ctx.save();
    ctx.translate(body.position.x, body.position.y);
    ctx.rotate(body.angle);
    if (part.type === 'plank' || part.type === 'beam') {
      const w = def.w;
      const h = def.h;
      ctx.fillStyle = def.dark;
      ctx.fillRect(-w / 2 - 1, -h / 2 - 1, w + 2, h + 2);
      ctx.fillStyle = def.color;
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-w / 2 + 6, -h / 4);
      ctx.lineTo(w / 2 - 6, -h / 4);
      ctx.moveTo(-w / 2 + 6, h / 4);
      ctx.lineTo(w / 2 - 6, h / 4);
      ctx.stroke();
      ctx.fillStyle = def.dark;
      ctx.beginPath();
      ctx.arc(-w / 2 + 8, 0, 2, 0, Math.PI * 2);
      ctx.arc(w / 2 - 8, 0, 2, 0, Math.PI * 2);
      ctx.fill();
      if (part.type === 'beam') {
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.fillRect(-w / 2, -h / 2, w, 3);
      }
    } else if (part.type === 'wheel') {
      ctx.fillStyle = def.dark;
      ctx.beginPath();
      ctx.arc(0, 0, def.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#565064';
      ctx.beginPath();
      ctx.arc(0, 0, def.r - 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#c9c2d4';
      ctx.lineWidth = 4;
      for (let i = 0; i < 3; i += 1) {
        const a = (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * (def.r - 6), Math.sin(a) * (def.r - 6));
        ctx.stroke();
      }
      ctx.fillStyle = '#ffd97a';
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.fill();
    } else if (part.type === 'balloon') {
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.arc(0, 0, def.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(-8, -12, 12, 7, -0.4, 0, Math.PI * 2);
      ctx.ellipse(10, 6, 14, 6, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = def.dark;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, def.r - 2);
      ctx.lineTo(-7, def.r + 10);
      ctx.moveTo(0, def.r - 2);
      ctx.lineTo(7, def.r + 10);
      ctx.stroke();
    } else if (part.type === 'rocket') {
      ctx.fillStyle = '#d23b2e';
      ctx.beginPath();
      ctx.moveTo(0, -def.h / 2 - 12);
      ctx.lineTo(11, -def.h / 2 + 4);
      ctx.lineTo(-11, -def.h / 2 + 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.roundRect(-def.w / 2, -def.h / 2, def.w, def.h, 8);
      ctx.fill();
      ctx.strokeStyle = def.dark;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#2b2b33';
      ctx.beginPath();
      ctx.moveTo(-def.w / 2, def.h / 2 - 10);
      ctx.lineTo(-def.w / 2 - 10, def.h / 2 + 8);
      ctx.lineTo(-def.w / 2, def.h / 2 + 2);
      ctx.closePath();
      ctx.moveTo(def.w / 2, def.h / 2 - 10);
      ctx.lineTo(def.w / 2 + 10, def.h / 2 + 8);
      ctx.lineTo(def.w / 2, def.h / 2 + 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#7ec8e8';
      ctx.beginPath();
      ctx.arc(0, -8, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = def.dark;
      ctx.lineWidth = 2;
      ctx.stroke();
      if (part.burning && part.fuel > 0) {
        ctx.fillStyle = '#ffb13d';
        ctx.beginPath();
        ctx.moveTo(-8, def.h / 2 + 2);
        ctx.lineTo(0, def.h / 2 + 22 + Math.random() * 10);
        ctx.lineTo(8, def.h / 2 + 2);
        ctx.closePath();
        ctx.fill();
      }
      // Fuel gauge.
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(-14, -def.h / 2 - 22, 28, 5);
      ctx.fillStyle = part.fuel > 0 ? '#ffb13d' : '#777';
      ctx.fillRect(-14, -def.h / 2 - 22, 28 * Math.max(0, part.fuel / 4), 5);
    } else if (part.type === 'cannon') {
      ctx.fillStyle = def.dark;
      ctx.beginPath();
      ctx.roundRect(-def.w / 2, -def.h / 2, def.w, def.h, 6);
      ctx.fill();
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.roundRect(-def.w / 2 + 4, -def.h / 2 + 4, def.w - 8, def.h - 8, 4);
      ctx.fill();
      ctx.fillStyle = '#232030';
      ctx.fillRect(0, -7, def.w / 2 + 16, 14);
      ctx.fillStyle = '#ffd97a';
      ctx.fillRect(def.w / 2 + 12, -7, 5, 14);
    } else if (part.type === 'bomb') {
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.arc(0, 0, def.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#5a3a1a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -def.r + 2);
      ctx.quadraticCurveTo(8, -def.r - 10, 14, -def.r - 6);
      ctx.stroke();
      ctx.fillStyle = '#ffb13d';
      ctx.beginPath();
      ctx.arc(14, -def.r - 6, 3 + Math.random() * 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (part.type === 'anchor') {
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.arc(0, 0, def.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = def.dark;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, def.r - 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -def.r + 3);
      ctx.lineTo(0, def.r - 3);
      ctx.moveTo(-6, -2);
      ctx.lineTo(6, -2);
      ctx.stroke();
    } else if (part.type === 'ball') {
      ctx.fillStyle = '#232030';
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.arc(-3, -3, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawGhost(tools) {
    if (!tools.mouse.inside || tools.mode !== 'build' || tools.dragging) return;
    const def = PART_BY_ID[tools.selected];
    const { x, y } = tools.mouse;
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.translate(x, y);
    ctx.rotate(tools.ghostAngle);
    ctx.fillStyle = def.color;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    if (def.shape === 'circle') {
      ctx.beginPath();
      ctx.arc(0, 0, def.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.roundRect(-def.w / 2, -def.h / 2, def.w, def.h, 4);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = '#fff3c4';
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${def.name} — click to place, wheel to turn`, x, y - (def.h ? def.h / 2 : def.r) - 12);
    ctx.restore();
  }

  function drawRuler(goals) {
    ctx.save();
    ctx.font = '11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    for (let h = 100; h <= 400; h += 100) {
      const y = HOME_ISLAND.y - h;
      ctx.strokeStyle = 'rgba(255, 243, 196, 0.3)';
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.moveTo(14, y);
      ctx.lineTo(120, y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(255, 243, 196, 0.75)';
      ctx.fillText(`${h}`, 16, y - 4);
    }
    const targetY = HOME_ISLAND.y - TOWER_TARGET;
    ctx.strokeStyle = 'rgba(255, 217, 122, 0.9)';
    ctx.setLineDash([8, 5]);
    ctx.beginPath();
    ctx.moveTo(0, targetY);
    ctx.lineTo(VIEW.width, targetY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffd97a';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('SKY TOWER 420', 14, targetY - 6);
    ctx.restore();
  }

  return {
    /** Paint one frame. `view` carries the live game objects. */
    draw(view) {
      const { world, tools, goals, particles, screen } = view;
      const time = world.state.time;
      const shake = particles.shakeOffset();
      ctx.save();
      ctx.clearRect(0, 0, VIEW.width, VIEW.height);
      ctx.translate(shake.x, shake.y);

      drawSky(world.state.playing ? time : time);
      // Wind streaks show the wind the player set.
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 2;
      for (const s of streaks) {
        const x = ((s.x + time * world.state.wind * 260) % (VIEW.width + 120)) - 60;
        ctx.beginPath();
        ctx.moveTo(x, s.y);
        ctx.lineTo(x + s.len * Math.sign(world.state.wind || 1), s.y);
        ctx.stroke();
      }

      drawIsland(HOME_ISLAND, true);
      drawIsland(FAR_ISLAND, false);
      drawBeacon(time, world.state.beaconLit);
      drawRuler(goals);

      // Welds read as thin ropes between parts.
      ctx.strokeStyle = 'rgba(30, 20, 40, 0.55)';
      ctx.lineWidth = 2;
      for (const joint of world.joints) {
        const a = anchorWorld(joint.bodyA, joint.constraint.pointA);
        const b = anchorWorld(joint.bodyB, joint.constraint.pointB);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }

      for (const body of world.playerBodies) drawPart(body);
      particles.draw(ctx);
      drawGhost(tools);

      // Banner: a challenge just completed.
      if (goals.banner) {
        const remain = goals.banner.until - goals.time;
        const alpha = Math.min(1, remain);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.textAlign = 'center';
        ctx.font = 'bold 44px system-ui, sans-serif';
        ctx.fillStyle = '#ffd97a';
        ctx.strokeStyle = 'rgba(20, 10, 40, 0.85)';
        ctx.lineWidth = 8;
        ctx.strokeText(goals.banner.title, VIEW.width / 2, 190);
        ctx.fillText(goals.banner.title, VIEW.width / 2, 190);
        ctx.font = '20px system-ui, sans-serif';
        ctx.fillStyle = '#fff3c4';
        ctx.strokeText(goals.banner.sub, VIEW.width / 2, 224);
        ctx.fillText(goals.banner.sub, VIEW.width / 2, 224);
        ctx.restore();
      }

      // Toasts, bottom-left.
      ctx.save();
      ctx.textAlign = 'left';
      ctx.font = '15px system-ui, sans-serif';
      let toastY = VIEW.height - 16;
      for (const toast of [...goals.toasts].reverse()) {
        const alpha = Math.min(1, toast.until - goals.time);
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.fillStyle = 'rgba(20, 10, 40, 0.65)';
        const w = ctx.measureText(toast.text).width + 20;
        ctx.beginPath();
        ctx.roundRect(14, toastY - 20, w, 26, 6);
        ctx.fill();
        ctx.fillStyle = '#fff3c4';
        ctx.fillText(toast.text, 24, toastY - 2);
        toastY -= 32;
      }
      ctx.restore();

      if (screen === 'paused') {
        ctx.save();
        ctx.fillStyle = 'rgba(20, 10, 40, 0.35)';
        ctx.fillRect(0, 0, VIEW.width, VIEW.height);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fff3c4';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.fillText('PAUSED — build away', VIEW.width / 2, VIEW.height / 2 - 8);
        ctx.font = '17px system-ui, sans-serif';
        ctx.fillText('Space to run the simulation', VIEW.width / 2, VIEW.height / 2 + 24);
        ctx.restore();
      }
      if (screen === 'title') {
        ctx.save();
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fff3c4';
        ctx.font = 'bold 52px system-ui, sans-serif';
        ctx.strokeStyle = 'rgba(20, 10, 40, 0.8)';
        ctx.lineWidth = 8;
        ctx.strokeText('SKYFORGE', VIEW.width / 2, 150);
        ctx.fillText('SKYFORGE', VIEW.width / 2, 150);
        ctx.font = '21px system-ui, sans-serif';
        ctx.fillText('Build it. Break it. Fly it across the chasm.', VIEW.width / 2, 188);
        ctx.restore();
      }
      ctx.restore();
    },
  };
}
