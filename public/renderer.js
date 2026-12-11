import { HEIGHT, TEAM_COLORS, WIDTH } from './content.js';

const TAU = Math.PI * 2;
const REDUCED_MOTION = matchMedia('(prefers-reduced-motion: reduce)');
const backgroundImage = new Image();
backgroundImage.src = '/ember-docks.webp';

function shape(ctx, points, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
  ctx.fill();
}

function noise(seed) {
  const n = Math.sin(seed * 86.183 + 18.766) * 43758.5453;
  return n - Math.floor(n);
}

function landscape(ctx, arena) {
  const { palette } = arena;
  const sky = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  sky.addColorStop(0, palette.sky);
  sky.addColorStop(.72, palette.horizon);
  sky.addColorStop(1, palette.near);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  const center = arena.id === 'saltworks' ? 370 : 785;
  const scale = arena.id === 'night-circuit' ? 78 : 111;
  const glow = ctx.createRadialGradient(center, 224, 20, center, 224, scale * 2.3);
  glow.addColorStop(0, `${palette.sun}80`);
  glow.addColorStop(1, `${palette.sun}00`);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = `${palette.sun}c4`;
  ctx.beginPath();
  ctx.arc(center, 224, scale, 0, TAU);
  ctx.fill();
  for (let i = 0; i < 42; i++) {
    ctx.fillStyle = `${palette.light}45`;
    ctx.fillRect(noise(i + 30) * WIDTH, noise(i + 200) * 280, 1 + noise(i) * 2, 1);
  }
  const ridges = [
    [palette.far, 417, 102, 27, 43],
    [palette.near, 506, 151, 42, 29],
    [`${palette.sky}e0`, 596, 154, 83, 24],
  ];
  for (const [color, base, depth, seed, step] of ridges) {
    const outline = [[0, HEIGHT]];
    for (let x = 0; x <= WIDTH + step; x += step) {
      const wave = .38 + .52 * Math.abs(Math.sin(x / 205 + seed));
      outline.push([x, base - (noise(seed + x / step) * .55 + wave) * depth]);
    }
    outline.push([WIDTH, HEIGHT]);
    shape(ctx, outline, color);
  }

  ctx.strokeStyle = `${palette.sky}b5`;
  ctx.fillStyle = palette.near;
  for (const [x, y, h] of [[57, 504, 305], [135, 520, 167], [1020, 500, 221], [1089, 529, 315]]) {
    ctx.fillRect(x, y - h, 8, h);
    ctx.fillRect(x - 21, y - h + 40, 48, 6);
    ctx.fillRect(x + 3, y - h - 20, 2, 22);
    ctx.beginPath();
    ctx.moveTo(x - 19, y - h + 47);
    ctx.lineTo(x + 5, y - h + 85);
    ctx.lineTo(x + 26, y - h + 47);
    ctx.stroke();
  }
}

function platform(ctx, { x, y, w, h, hazardStripe, oneWay }, palette) {
  ctx.fillStyle = '#110e13a8';
  ctx.fillRect(x + 5, y + 7, w + 1, h + 6);
  const face = ctx.createLinearGradient(0, y, 0, y + h);
  face.addColorStop(0, palette.steel);
  face.addColorStop(1, '#161218');
  shape(ctx, [[x, y], [x + w, y], [x + w, y + h - 5], [x + w - 6, y + h], [x + 6, y + h], [x, y + h - 5]], face);
  ctx.fillStyle = `${palette.edge}b8`;
  ctx.fillRect(x, y, w, 2);
  ctx.fillStyle = `${palette.line}b8`;
  ctx.fillRect(x + 2, y + 5, w - 4, 1);
  ctx.fillStyle = '#0d0b10';
  ctx.fillRect(x + 2, y + h - 3, w - 4, 1);
  for (let i = 15; i < w - 4; i += oneWay ? 28 : 48) {
    ctx.fillStyle = '#140f16';
    ctx.fillRect(x + i, y + 10, 13, 5);
    ctx.fillStyle = palette.line;
    ctx.fillRect(x + i + 2, y + 15, 9, 1);
  }
  if (hazardStripe) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x + 4, y + 20, w - 8, 7);
    ctx.clip();
    ctx.fillStyle = '#120e12';
    ctx.fillRect(x, y + 20, w, 7);
    for (let i = 0; i < w; i += 22) {
      ctx.fillStyle = `${palette.edge}7d`;
      shape(ctx, [[x + i, y + 27], [x + i + 8, y + 27], [x + i + 15, y + 20], [x + i + 7, y + 20]], ctx.fillStyle);
    }
    ctx.restore();
  }
  if (w > 100) {
    ctx.fillStyle = palette.light;
    ctx.fillRect(x + 5, y + 3, 6, 2);
    ctx.fillRect(x + w - 11, y + 3, 6, 2);
  }
}

function scenery(arena) {
  const surface = document.createElement('canvas');
  surface.width = WIDTH;
  surface.height = HEIGHT;
  const ctx = surface.getContext('2d', { alpha: false });
  if (arena.id === 'ember-docks' && backgroundImage.naturalWidth) ctx.drawImage(backgroundImage, 0, 0, WIDTH, HEIGHT);
  else landscape(ctx, arena);

  const shade = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  shade.addColorStop(0, '#170f1726');
  shade.addColorStop(.7, '#170f1710');
  shade.addColorStop(1, '#130f17e5');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  for (const pad of arena.platforms) platform(ctx, pad, arena.palette);

  ctx.strokeStyle = `${arena.palette.light}50`;
  ctx.lineWidth = 1;
  for (const [x, y, sx, sy] of [[20, 21, 1, 1], [WIDTH - 21, 21, -1, 1], [20, HEIGHT - 21, 1, -1], [WIDTH - 21, HEIGHT - 21, -1, -1]]) {
    ctx.beginPath();
    ctx.moveTo(x, y + sy * 12);
    ctx.lineTo(x, y);
    ctx.lineTo(x + sx * 18, y);
    ctx.stroke();
  }
  return surface;
}

function fighter(ctx, player, seconds, isLocal) {
  const { x, y, slot, aimX, aimY, shield } = player;
  const color = TEAM_COLORS[slot];
  const facing = aimX >= 0 ? 1 : -1;
  const running = Math.min(1, Math.abs(player.vx) / 300);
  const gait = Math.abs(player.vy) > 40 ? 3 : Math.sin(seconds * 22 + slot) * 6 * running;
  ctx.save();
  ctx.translate(x, y);
  ctx.lineWidth = 1;
  if (shield) {
    ctx.beginPath();
    ctx.arc(0, 0, 33 + Math.sin(seconds * 26) * 1.5, 0, TAU);
    ctx.fillStyle = `${color}28`;
    ctx.fill();
    ctx.strokeStyle = `${color}e8`;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  if (isLocal) {
    shape(ctx, [[-5, -41], [5, -41], [0, -35]], '#fff0dc');
  }
  ctx.fillStyle = '#130d12ad';
  ctx.beginPath();
  ctx.ellipse(0, 21, 21, 3.5, 0, 0, TAU);
  ctx.fill();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.strokeStyle = side === facing ? '#161218' : '#251c23';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(side * 6, 5);
    ctx.lineTo(side * (7 + gait), 15 + side * gait / 3);
    ctx.lineTo(side * (9 + gait) + 3 * facing, 19);
    ctx.stroke();
    ctx.strokeStyle = side === facing ? `${color}a0` : `${color}53`;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  ctx.scale(facing, 1);
  shape(ctx, [[-15, -11], [2, -13], [12, -5], [9, 5], [1, 10], [-10, 9], [-17, 3]], '#1a141a');
  shape(ctx, [[-15, -10], [2, -12], [8, -7], [7, 0], [-12, 6], [-16, 0]], color);
  shape(ctx, [[-17, -3], [-11, -6], [-11, 6], [-17, 9], [-21, 6], [-21, 0]], '#251c25');
  shape(ctx, [[-12, -23], [3, -25], [13, -21], [17, -15], [15, -8], [9, -3], [-7, -6], [-15, -12]], '#17131c');
  shape(ctx, [[-11, -23], [2, -24], [12, -21], [15, -17], [-1, -17], [-5, -11], [-14, -14]], color);
  shape(ctx, [[-1, -15], [17, -15], [13, -9], [-4, -9]], '#191727');
  shape(ctx, [[3, -14], [15, -14], [12, -11], [2, -11]], '#f8eee2');
  ctx.fillStyle = '#fdf0e18c';
  ctx.fillRect(-8, -21, 7, 1);
  ctx.scale(facing, 1);

  ctx.translate(0, -4);
  ctx.rotate(Math.atan2(aimY, aimX));
  shape(ctx, [[4, -5], [25, -5], [30, -3], [37, -3], [37, 3], [25, 3], [22, 6], [12, 6], [11, 10], [6, 10], [7, 4], [3, 2]], '#1c1822');
  ctx.fillStyle = color;
  ctx.fillRect(12, -4, 12, 2);
  ctx.fillRect(33, -2, 3, 1);
  ctx.restore();

  if (typeof player.hp === 'number') {
    ctx.fillStyle = '#130e17';
    ctx.fillRect(x - 19, y - 31, 38, 3);
    ctx.fillStyle = color;
    ctx.fillRect(x - 19, y - 31, 38 * player.hp / player.maxHp, 2);
  }
}

function projectile(ctx, shot) {
  const magnitude = Math.hypot(shot.vx, shot.vy) || 1;
  const dx = shot.vx / magnitude;
  const dy = shot.vy / magnitude;
  const color = TEAM_COLORS[shot.slot];
  ctx.save();
  ctx.lineCap = 'round';
  const tail = ctx.createLinearGradient(shot.x - dx * 35, shot.y - dy * 35, shot.x, shot.y);
  tail.addColorStop(0, `${color}00`);
  tail.addColorStop(1, color);
  ctx.strokeStyle = tail;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(shot.x - dx * 35, shot.y - dy * 35);
  ctx.lineTo(shot.x, shot.y);
  ctx.stroke();
  ctx.fillStyle = '#fff5d9';
  ctx.beginPath();
  ctx.arc(shot.x, shot.y, 2.8, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function preview(arena, seconds) {
  const [orange, teal] = arena.spawns.slice(2, 4);
  const swing = Math.sin(seconds * 1.15);
  const across = (seconds * 465) % Math.abs(teal.x - orange.x);
  const players = [
    { ...orange, x: orange.x - 13 + swing * 13, slot: 0, aimX: 1, aimY: -.06, vx: 0, vy: 0 },
    { ...teal, x: teal.x + 13 - swing * 10, slot: 1, aimX: -1, aimY: -.15, vx: 0, vy: 0, shield: seconds % 4 > 3.3 },
  ];
  const shots = Math.abs(orange.x - teal.x) < 200 ? [] : [
    { x: orange.x + 17 + across, y: orange.y - 16 - across * .045, slot: 0, vx: 1, vy: -.045 },
    { x: teal.x - 17 - across * .6, y: teal.y - 10 - across * .055, slot: 1, vx: -1, vy: -.055 },
  ];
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
    new ResizeObserver(() => this.resize()).observe(canvas);
    backgroundImage.addEventListener('load', () => this.cache.delete('ember-docks'));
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
        const count = event.type === 'out' ? 23 : event.type === 'shoot' ? 5 : 10;
        for (let i = 0; i < count; i++) {
          const angle = event.type === 'shoot' ? event.angle + (Math.random() - .5) * 1.0 : Math.random() * TAU;
          const speed = 30 + Math.random() * 200;
          this.particles.push({ ...event, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, born: performance.now(), life: 160 + Math.random() * 280 });
        }
      }
      if (this.particles.length > 240) this.particles.splice(0, this.particles.length - 240);
    }
    this.frame = state;
    this.updated = performance.now();
  }

  draw(arena, now, localId, cursor) {
    const ctx = this.ctx;
    const seconds = REDUCED_MOTION.matches ? 0 : now / 1000;
    ctx.setTransform(this.canvas.width / WIDTH, 0, 0, this.canvas.height / HEIGHT, 0, 0);
    if (!this.cache.has(arena.id)) this.cache.set(arena.id, scenery(arena));
    ctx.drawImage(this.cache.get(arena.id), 0, 0);
    ctx.fillStyle = arena.palette.light;
    for (let i = 0; i < 23; i++) {
      const x = (noise(i) * WIDTH + seconds * (5 + noise(i + 90) * 12)) % WIDTH;
      const y = 33 + noise(i + 55) * 474 + Math.sin(i + seconds * .72) * 12;
      ctx.globalAlpha = .14 + noise(i + 47) * .36;
      ctx.fillRect(x, y, 1 + noise(i + 68) * 2, 1.5);
    }
    ctx.globalAlpha = 1;

    const view = this.frame;
    if (!view || view.phase === 'lobby') {
      const { players, shots } = preview(arena, seconds);
      for (const shot of shots) projectile(ctx, shot);
      for (const player of players) fighter(ctx, player, seconds, false);
      return;
    }
    const amount = Math.min(1, Math.max(0, (now - this.updated) / (50 * ((view.tick - (this.previous?.tick ?? view.tick)) / 3 || 1))));
    const lastShots = new Map(this.previous?.bullets.map(shot => [shot.id, shot]));
    for (const shot of view.bullets) projectile(ctx, interp(lastShots.get(shot.id), shot, amount));
    for (const player of view.players) {
      if (player.alive) fighter(ctx, interp(this.previous?.players.find(old => old.id === player.id), player, amount), seconds, player.id === localId);
    }

    this.particles = this.particles.filter(particle => now - particle.born < particle.life);
    for (const particle of this.particles) {
      const age = Math.max(0, now - particle.born);
      const travel = age / 1000;
      const x = particle.x + particle.vx * travel;
      const y = particle.y + particle.vy * travel + 200 * travel * travel;
      ctx.globalAlpha = 1 - age / particle.life;
      ctx.fillStyle = particle.type === 'blocked' ? '#edfff6' : TEAM_COLORS[particle.slot];
      ctx.fillRect(x, y, 3, 2);
    }
    ctx.globalAlpha = 1;
    if (cursor && view.phase === 'fight') {
      ctx.strokeStyle = '#fff2dfbb';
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
