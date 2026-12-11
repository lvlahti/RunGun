import { AVATARS, HEIGHT, TEAM_COLORS, TICK_RATE, WIDTH, arenaPlatforms } from './content.js';

const TAU = Math.PI * 2;
const REDUCED_MOTION = matchMedia('(prefers-reduced-motion: reduce)');
const INK = '#201929';

function noise(seed) {
  const value = Math.sin(seed * 86.183 + 18.766) * 43758.5453;
  return value - Math.floor(value);
}

function polygon(ctx, points, color, border) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  if (border) {
    ctx.strokeStyle = border;
    ctx.stroke();
  }
}

function ellipse(ctx, x, y, width, height, fill) {
  ctx.beginPath();
  ctx.ellipse(x, y, width, height, 0, 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
}

function background(arena) {
  const surface = document.createElement('canvas');
  surface.width = WIDTH;
  surface.height = HEIGHT;
  const ctx = surface.getContext('2d', { alpha: false });
  const { palette, motif } = arena;
  ctx.fillStyle = palette.sky;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  const wash = ctx.createRadialGradient(613, 389, 170, 613, 389, 640);
  wash.addColorStop(0, `${palette.glow}ae`);
  wash.addColorStop(1, `${palette.sky}00`);
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  ctx.fillStyle = `${palette.light}11`;
  for (let row = 1; row < 28; row++) {
    for (let column = 1; column < 49; column++) {
      if (noise(row * 31 + column) > .42) ctx.fillRect(column * 24, row * 24, 1.5, 1.5);
    }
  }
  ctx.lineCap = 'round';
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = `${palette.edge}32`;
  ctx.fillStyle = `${palette.glow}5c`;

  switch (motif) {
    case 'loops': {
      ctx.save();
      ctx.translate(571, 350);
      ctx.rotate(-.37);
      for (const [rx, ry] of [[386, 180], [411, 208], [445, 237]]) {
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, Math.PI * 1.04, Math.PI * 2.86);
        if (rx === 386) ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
      break;
    }
    case 'rings':
      for (const x of [384, 915]) {
        for (const radius of [114, 175, 236]) {
          ctx.beginPath();
          ctx.arc(x, 354, radius, 0, TAU);
          if (radius === 114) ctx.fill();
          ctx.stroke();
        }
      }
      break;
    case 'petals':
      ctx.save();
      ctx.translate(583, 390);
      for (let index = 0; index < 5; index++) {
        ctx.rotate(TAU / 5);
        ctx.beginPath();
        ctx.ellipse(0, -139, 83, 224, -.36, 0, TAU);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
      break;
    case 'weave':
      for (let index = 0; index < 6; index++) {
        const y = 154 + index * 29;
        ctx.beginPath();
        ctx.moveTo(-50, y + 165);
        ctx.bezierCurveTo(400, y - 205, 737, y + 369, 1205, y + 77);
        ctx.stroke();
      }
      break;
  }

  const border = 26;
  ctx.strokeStyle = `${palette.light}43`;
  ctx.lineWidth = 2;
  for (const [x, y, dx, dy] of [[border, border, 1, 1], [WIDTH - border, border, -1, 1], [border, HEIGHT - border, 1, -1], [WIDTH - border, HEIGHT - border, -1, -1]]) {
    ctx.beginPath();
    ctx.moveTo(x + dx * 14, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + dy * 14);
    ctx.stroke();
  }
  return surface;
}

function fixtures(ctx, pad, origin, palette) {
  ctx.lineWidth = 1.6;
  if (pad.tether) {
    const { x, y } = pad.tether;
    const shift = pad.x + pad.w / 2 - x;
    ctx.strokeStyle = `${palette.light}7f`;
    for (const side of [-1, 1]) {
      const tie = x + side * pad.w * .18;
      const end = pad.x + pad.w * (.5 + side * .31);
      ctx.beginPath();
      ctx.moveTo(tie, y);
      ctx.quadraticCurveTo(tie + shift * .30, (y + pad.y) / 2, end, pad.y);
      ctx.stroke();
      ellipse(ctx, tie, y, 4.5, 4.5, palette.edge);
      ellipse(ctx, tie, y, 1.7, 1.7, palette.ink);
    }
    return;
  }
  if (!pad.motion) return;
  const x = origin.x + origin.w / 2;
  const y = origin.y + origin.h / 2;
  const travelX = (pad.motion.x ?? 0) * 1.10;
  const travelY = (pad.motion.y ?? 0) * 1.16;
  ctx.strokeStyle = `${palette.light}50`;
  ctx.setLineDash([4, 7]);
  ctx.beginPath();
  ctx.moveTo(x - travelX, y - travelY);
  ctx.lineTo(x + travelX, y + travelY);
  ctx.stroke();
  ctx.setLineDash([]);
  for (const side of [-1, 1]) ellipse(ctx, x + side * travelX, y + side * travelY, 3.8, 3.8, palette.edge);
}

function drawPlatform(ctx, pad, palette) {
  const { x, y, w, h } = pad;
  const lip = Math.min(10, h / 2);
  const shape = [[x, y], [x + w, y], [x + w, y + h - lip], [x + w - lip, y + h], [x + lip, y + h], [x, y + h - lip]];
  polygon(ctx, shape.map(([px, py]) => [px + 4, py + 6]), '#0f0d19ad');
  polygon(ctx, shape, palette.slab);
  polygon(ctx, [[x, y + lip], [x + w, y + lip], [x + w, y + h - lip], [x + w - lip, y + h], [x + lip, y + h], [x, y + h - lip]], `${palette.ink}71`);
  ctx.fillStyle = pad.spring ? palette.accent : palette.edge;
  ctx.fillRect(x, y, w, pad.spring ? 5 : 3);
  ctx.fillStyle = `${palette.light}ac`;
  ctx.fillRect(x + 6, y + 5, 5, 2);
  ctx.fillRect(x + w - 11, y + 5, 5, 2);
  if (pad.motion || pad.spring) {
    ctx.strokeStyle = pad.spring ? palette.accent : `${palette.light}a0`;
    ctx.lineWidth = 1.7;
    const center = x + w / 2;
    for (const offset of [-11, 0, 11]) {
      const sx = center + offset;
      ctx.beginPath();
      ctx.moveTo(sx - 3, y + h - 7);
      ctx.lineTo(sx, y + h - 11);
      ctx.lineTo(sx + 3, y + h - 7);
      ctx.stroke();
    }
  }
}

function avatarFace(ctx, avatar, color, look, blink) {
  const { outline } = avatar;
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  polygon(ctx, outline.map(([x, y]) => [x + 2, y + 3]), INK);
  polygon(ctx, outline, color, INK);
  polygon(ctx, [[-20,-11],[-12,-21],[avatar.id === 'nib' ? -4 : 4,-24],[12,-20],[3,-16],[-10,-15]], '#fff3e94d');
  const eyeHeight = blink ? 1.25 : 4.1;
  ellipse(ctx, -2 + look * 2.5, -6, avatar.id === 'tab' ? 3.8 : 3.1, eyeHeight, INK);
  ellipse(ctx, 9 + look * 2.0, -6, 2.9, eyeHeight, INK);
  if (!blink) ellipse(ctx, 9.4 + look * 2.0, -7.2, 1.08, 1.1, '#fff6ef');
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(1, 3);
  ctx.quadraticCurveTo(4.5, avatar.id === 'bean' ? 7.5 : 4, 9, 2.2);
  ctx.stroke();
  if (avatar.id === 'kite') polygon(ctx, [[-18,1],[-10,3],[-15,7]], '#fff5ec88');
  if (avatar.id === 'nib') ellipse(ctx, -11, 1, 3, 1.5, '#873756a0');
}

export function drawPortrait(canvas, avatar) {
  const ctx = canvas.getContext('2d');
  ctx.translate(canvas.width / 2, canvas.height / 2 + 5);
  ctx.scale(.67, .67);
  avatarFace(ctx, avatar, avatar.color, 1, false);
}

function limb(ctx, start, bend, end, color) {
  ctx.beginPath();
  ctx.moveTo(...start);
  ctx.quadraticCurveTo(...bend, ...end);
  ctx.lineWidth = 5.8;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = color;
  ctx.stroke();
}

function fighter(ctx, player, seconds, isLocal, scale = 1) {
  const { x, y, slot, aimX, aimY, shield, grounded } = player;
  const color = TEAM_COLORS[slot];
  const avatar = AVATARS.find(choice => choice.id === player.avatar) ?? AVATARS[slot];
  const facing = aimX >= 0 ? 1 : -1;
  const pace = Math.min(1, Math.abs(player.vx) / 270);
  const gait = Math.sin(seconds * (12 + 9 * pace) + slot) * 8 * pace;
  const airborne = grounded === false;
  const sway = Math.sin(seconds * 3.5 + slot * 2) * 1.4;
  const motionLean = Math.max(-.24, Math.min(.24, player.vx / 1600));
  const stretch = airborne ? Math.min(.18, Math.abs(player.vy) / 2350) : 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.lineCap = 'round';

  if (shield) {
    const radius = 38 + Math.sin(seconds * 24) * 2;
    ellipse(ctx, 0, 0, radius, radius, `${color}34`);
    ctx.strokeStyle = '#e8ffb9';
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.arc(0, 0, radius, .72, 3.42);
    ctx.arc(0, 0, radius, 3.75, 6.61);
    ctx.stroke();
  }
  if (!airborne) ellipse(ctx, 0, 22, 22, 3.3, '#110f1b8a');
  for (const side of [-1, 1]) {
    const kick = airborne ? -4 + side * (player.vy < 0 ? 2.5 : -2.5) : side * gait;
    const foot = side * 8 + kick;
    limb(ctx, [side * 8, 5], [side * 15 - gait * .25, 15 + kick], [foot, airborne ? 18 + kick * .6 : 21], color);
    ellipse(ctx, foot + facing * 1.7, airborne ? 18 + kick * .6 : 21.5, 4.8, 2.5, color);
  }

  ctx.save();
  ctx.translate(0, sway + (airborne ? -2 : 0));
  ctx.rotate(motionLean + sway * .045);
  ctx.scale(facing * (1 - stretch * .50), 1 + stretch);
  avatarFace(ctx, avatar, color, 1 - Math.abs(aimY) * .45, seconds > 0 && (seconds + slot * 1.69) % 4.4 > 4.26);
  ctx.restore();

  ctx.save();
  ctx.translate(1, 1);
  ctx.rotate(Math.atan2(aimY, aimX));
  limb(ctx, [5, 7], [8, 15], [25, 5], color);
  ctx.lineWidth = 2.4;
  polygon(ctx, [[17,-5],[34,-5],[36,-3],[44,-3],[44,4],[36,4],[33,7],[22,7],[19,12],[14,10],[17,3]], '#382946', INK);
  ctx.fillStyle = color;
  ctx.fillRect(23, -3, 9, 3);
  ctx.fillStyle = '#fff0da';
  ctx.fillRect(39, -1, 4, 1.5);
  ctx.restore();

  if (typeof player.hp === 'number') {
    ctx.fillStyle = '#151222c0';
    ctx.fillRect(-20, -37, 40, 5);
    ctx.fillStyle = color;
    ctx.fillRect(-19, -36, 38 * (player.hp / player.maxHp), 3);
  }
  if (isLocal) {
    polygon(ctx, [[-5,-47],[5,-47],[0,-42]], '#f4ffdd');
  }
  ctx.restore();
}

function projectile(ctx, shot) {
  const magnitude = Math.hypot(shot.vx, shot.vy) || 1;
  const dx = shot.vx / magnitude;
  const dy = shot.vy / magnitude;
  const color = TEAM_COLORS[shot.slot];
  ctx.save();
  ctx.lineCap = 'round';
  const tail = ctx.createLinearGradient(shot.x - dx * 42, shot.y - dy * 42, shot.x, shot.y);
  tail.addColorStop(0, `${color}00`);
  tail.addColorStop(1, color);
  ctx.strokeStyle = tail;
  ctx.lineWidth = 5.3;
  ctx.beginPath();
  ctx.moveTo(shot.x - dx * 42, shot.y - dy * 42);
  ctx.lineTo(shot.x, shot.y);
  ctx.stroke();
  ellipse(ctx, shot.x, shot.y, 3.4, 3.4, '#fff3dc');
  ctx.restore();
}

function preview(arena, seconds, avatar) {
  const [left, right] = arena.spawns.slice(2, 4).sort((a, b) => a.x - b.x);
  const players = [left, right].map((spawn, index) => {
    const time = seconds > 0 ? (seconds + index * 1.86) % 4.7 : 1.6;
    const jump = time > .68 && time < 1.66 ? Math.sin((time - .68) / .98 * Math.PI) : 0;
    return {
      x: spawn.x + Math.sin(seconds * 1.42 + index * Math.PI) * 15,
      y: spawn.y - 65 * jump, slot: index, avatar: index ? 'tab' : avatar,
      vx: Math.cos(seconds * 1.42 + index * Math.PI) * 36, vy: (time - 1.13) * jump * 390,
      grounded: jump === 0, shield: index === 1 && time > 3.45 && time < 3.84,
    };
  });
  const dx = players[1].x - players[0].x;
  const dy = players[1].y - players[0].y;
  const length = Math.hypot(dx, dy) || 1;
  const shots = [];
  for (const [index, player] of players.entries()) {
    const direction = index ? -1 : 1;
    player.aimX = dx / length * direction;
    player.aimY = dy / length * direction;
    const travel = seconds > 0 ? (seconds * 700 + 177 * index) % (length * 1.38) : length * (.45 - index * .07);
    if (travel < 35 || travel > length - 35) continue;
    shots.push({ x: player.x + player.aimX * travel, y: player.y + player.aimY * travel, slot: index, vx: player.aimX, vy: player.aimY });
  }
  return { players, shots };
}

function interp(from, to, amount) {
  return from ? { ...to, x: from.x + (to.x - from.x) * amount, y: from.y + (to.y - from.y) * amount } : to;
}

export class ArenaRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.cache = new Map();
    this.particles = [];
    this.frame = null;
    this.updated = 0;
    this.born = performance.now();
    new ResizeObserver(() => this.resize()).observe(canvas);
  }

  resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.max(1, Math.round(this.canvas.clientWidth * ratio));
    this.canvas.height = Math.max(1, Math.round(this.canvas.clientHeight * ratio));
  }

  receive(state) {
    if (!state || this.frame?.round !== state.round || this.frame?.code !== state.code) this.particles = [];
    this.previous = state && this.frame?.phase === 'fight' && state.phase === 'fight' &&
      this.frame.round === state.round && this.frame.code === state.code && state.tick - this.frame.tick <= 8 ? this.frame : null;
    if (state && !REDUCED_MOTION.matches) {
      for (const event of state.events) {
        const count = event.type === 'out' ? 26 : event.type === 'shoot' ? 6 : 13;
        const born = performance.now();
        for (let i = 0; i < count; i++) {
          const angle = event.type === 'shoot' ? event.angle + (Math.random() - .5) * 1.0 : Math.random() * TAU;
          const speed = 30 + Math.random() * 205;
          this.particles.push({ ...event, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, born, life: 150 + Math.random() * 310 });
        }
      }
      if (this.particles.length > 240) this.particles.splice(0, this.particles.length - 240);
    }
    this.frame = state;
    this.updated = performance.now();
  }

  draw(arena, now, localId, cursor, avatar) {
    const ctx = this.ctx;
    const seconds = REDUCED_MOTION.matches ? 0 : (now - this.born) / 1000;
    const view = this.frame;
    const demo = !view || view.phase === 'lobby';
    const previous = this.previous;
    const elapsed = previous ? (view.tick - previous.tick) * 1000 / TICK_RATE : 1;
    const amount = Math.min(1, Math.max(0, (now - this.updated) / Math.max(elapsed, 1)));
    const arenaTick = demo ? seconds * TICK_RATE : previous ? previous.arenaTick + (view.arenaTick - previous.arenaTick) * amount : view.arenaTick;
    const pads = arenaPlatforms(arena, arenaTick);

    ctx.setTransform(this.canvas.width / WIDTH, 0, 0, this.canvas.height / HEIGHT, 0, 0);
    if (!this.cache.has(arena.id)) this.cache.set(arena.id, background(arena));
    ctx.drawImage(this.cache.get(arena.id), 0, 0);
    ctx.fillStyle = arena.palette.light;
    for (let index = 0; index < 20; index++) {
      const x = (noise(index) * WIDTH + seconds * (4 + noise(index + 90) * 8)) % WIDTH;
      const y = 40 + noise(index + 55) * 507 + Math.sin(index + seconds * .85) * 16;
      ctx.globalAlpha = .11 + noise(index + 47) * .38;
      ctx.fillRect(x, y, 1.1 + noise(index + 68) * 2.1, 1.4);
    }
    ctx.globalAlpha = 1;

    for (const [index, pad] of pads.entries()) fixtures(ctx, pad, arena.platforms[index], arena.palette);
    for (const pad of pads) drawPlatform(ctx, pad, arena.palette);
    if (demo) {
      const { players, shots } = preview(arena, seconds, avatar);
      for (const shot of shots) projectile(ctx, shot);
      for (const player of players) fighter(ctx, player, seconds, false, 1.17);
      return;
    }

    const lastShots = new Map(previous?.bullets.map(shot => [shot.id, shot]));
    for (const shot of view.bullets) projectile(ctx, interp(lastShots.get(shot.id), shot, amount));
    for (const player of view.players) {
      if (player.alive) fighter(ctx, interp(previous?.players.find(old => old.id === player.id), player, amount), seconds, player.id === localId);
    }
    this.particles = this.particles.filter(particle => now - particle.born < particle.life);
    for (const particle of this.particles) {
      const age = Math.max(0, now - particle.born);
      const travel = age / 1000;
      const x = particle.x + particle.vx * travel;
      const y = particle.y + particle.vy * travel + 140 * travel * travel;
      ctx.globalAlpha = 1 - age / particle.life;
      const flash = particle.type === 'blocked' || particle.type === 'deflect' || particle.type === 'spring';
      polygon(ctx, [[x-4,y],[x,y-4],[x+4,y],[x,y+3]], flash ? arena.palette.accent : TEAM_COLORS[particle.slot]);
    }
    ctx.globalAlpha = 1;
    if (cursor && view.phase === 'fight') {
      ctx.strokeStyle = '#fff2dfb8';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cursor.x, cursor.y, 7, 0, TAU);
      ctx.moveTo(cursor.x - 11, cursor.y);
      ctx.lineTo(cursor.x + 11, cursor.y);
      ctx.moveTo(cursor.x, cursor.y - 11);
      ctx.lineTo(cursor.x, cursor.y + 11);
      ctx.stroke();
    }
  }
}
