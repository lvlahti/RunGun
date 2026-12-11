import { ARENAS, AVATARS, BASE_STATS, CARDS, HEIGHT, MAX_PLAYERS, MIN_PLAYERS, STAT_LIMITS, TICK_RATE, WIDTH, WIN_TARGETS, arenaPlatforms } from '../public/content.js';
import { clamp, movePlayer, traceBullet } from './physics.js';

export const DT = 1 / TICK_RATE;
const TIMING = { countdown: 2, fight: 60, result: 2, draft: 14 };
const BASE_AMMO = BASE_STATS.ammo;
const DEFLECT_WINDOW = .145;

function emptyInput(aimX = 1) {
  return { left: false, right: false, jump: false, shoot: false, shield: false, reload: false, aimX, aimY: 0 };
}

export function buildStats(cards) {
  const stats = { ...BASE_STATS };
  for (const key of cards) {
    const card = CARDS[key];
    for (const [stat, value] of Object.entries(card.add ?? {})) stats[stat] += value;
    for (const [stat, value] of Object.entries(card.multiply ?? {})) stats[stat] *= value;
  }
  for (const [stat, [min, max]] of Object.entries(STAT_LIMITS)) stats[stat] = clamp(stats[stat], min, max);
  return stats;
}

function resetActions(player, aimX = player.input?.aimX ?? 1) {
  player.input = emptyInput(aimX);
  player.jumpBuffer = 0;
  player.shootQueued = false;
  player.shieldQueued = false;
  player.reloadQueued = false;
}

export class Room {
  constructor(code, { random = Math.random, timing = TIMING } = {}) {
    this.code = code;
    this.random = random;
    this.timing = { ...TIMING, ...timing };
    this.players = new Map();
    this.hostId = null;
    this.target = 5;
    this.tick = 0;
    this.phase = 'lobby';
    this.deadline = 0;
    this.round = 0;
    this.arenaIndex = 0;
    this.arenaTick = 0;
    this.rotationStart = 0;
    this.bullets = [];
    this.bulletId = 0;
    this.events = [];
    this.offers = new Map();
    this.result = null;
  }

  get arena() { return ARENAS[this.arenaIndex]; }

  addPlayer(id, name, avatarId) {
    if (this.phase !== 'lobby' || this.players.size >= MAX_PLAYERS) return false;
    const occupied = new Set([...this.players.values()].map(player => player.slot));
    let slot = 0;
    while (occupied.has(slot)) slot++;
    const avatar = AVATARS.find(option => option.id === avatarId)?.id ?? AVATARS[slot].id;
    this.players.set(id, { id, name, slot, avatar, connected: true, wins: 0, cards: [], alive: false, stats: { ...BASE_STATS } });
    this.hostId ??= id;
    return true;
  }

  setConnected(id, connected) {
    const player = this.players.get(id);
    if (!player) return;
    player.connected = connected;
    resetActions(player);
  }

  removePlayer(id) {
    if (!this.players.delete(id)) return;
    this.offers.delete(id);
    this.bullets = this.bullets.filter(bullet => bullet.owner !== id);
    if (id === this.hostId) {
      const remaining = [...this.players.values()];
      this.hostId = remaining.find(player => player.connected)?.id ?? remaining[0]?.id ?? null;
    }
    if (this.phase !== 'lobby' && this.phase !== 'finished' && this.players.size === 1) {
      this.finish(this.players.values().next().value, 'forfeit');
    }
  }

  configure(id, target, arenaId) {
    const arena = ARENAS.findIndex(entry => entry.id === arenaId);
    if (this.phase !== 'lobby' || id !== this.hostId || !WIN_TARGETS.includes(target) || arena < 0) return false;
    this.target = target;
    this.arenaIndex = arena;
    return true;
  }

  start(id) {
    if (id !== this.hostId || this.phase !== 'lobby' || this.players.size < MIN_PLAYERS) return false;
    if ([...this.players.values()].some(player => !player.connected)) return false;
    this.rotationStart = this.arenaIndex;
    this.round = 0;
    for (const player of this.players.values()) {
      player.wins = 0;
      player.cards = [];
    }
    this.beginRound();
    return true;
  }

  returnToLobby(id) {
    if (id !== this.hostId || this.phase !== 'finished') return false;
    this.round = 0;
    this.arenaIndex = this.rotationStart;
    this.arenaTick = 0;
    this.result = null;
    this.bullets = [];
    this.offers.clear();
    for (const player of this.players.values()) {
      player.wins = 0;
      player.cards = [];
      player.stats = { ...BASE_STATS };
      player.alive = false;
    }
    this.setPhase('lobby');
    return true;
  }

  setPhase(phase) {
    this.phase = phase;
    this.deadline = this.tick + Math.round((this.timing[phase] ?? 0) * TICK_RATE);
  }

  beginRound() {
    this.round++;
    this.arenaIndex = (this.rotationStart + this.round - 1) % ARENAS.length;
    this.arenaTick = 0;
    this.platforms = arenaPlatforms(this.arena, this.arenaTick);
    this.result = null;
    this.bullets = [];
    this.offers.clear();
    const players = [...this.players.values()].sort((a, b) => a.slot - b.slot);
    for (const [index, player] of players.entries()) {
      const spawn = this.arena.spawns[(index + this.round - 1) % players.length];
      const stats = buildStats(player.cards);
      Object.assign(player, spawn, {
        vx: 0, vy: 0, knockX: 0, alive: true, hp: stats.health, ammo: stats.ammo, stats,
        grounded: true, support: -1, jumped: false, coyote: 0, shield: 0, shieldCooldown: 0,
        cooldown: 0, reloading: 0,
      });
      resetActions(player, spawn.x < WIDTH / 2 ? 1 : -1);
    }
    this.setPhase('countdown');
  }

  setInput(id, next) {
    const player = this.players.get(id);
    if (this.phase !== 'fight' || !player?.connected || !player.alive) return;
    if (next.jump && !player.input.jump) player.jumpBuffer = 0.120;
    if (next.shoot && !player.input.shoot) player.shootQueued = true;
    if (next.shield && !player.input.shield) player.shieldQueued = true;
    if (next.reload && !player.input.reload) player.reloadQueued = true;
    player.input = next;
  }

  choose(id, card) {
    if (this.phase !== 'draft' || !this.offers.get(id)?.includes(card)) return false;
    this.players.get(id).cards.push(card);
    this.offers.delete(id);
    return true;
  }

  offerCards(player) {
    const pool = Object.keys(CARDS).filter(key => player.cards.filter(card => card === key).length < (CARDS[key].maxCopies ?? 3));
    const offer = [];
    while (offer.length < 3 && pool.length) {
      offer.push(pool.splice(Math.floor(this.random() * pool.length), 1)[0]);
    }
    if (offer.length) this.offers.set(player.id, offer);
  }

  finish(player, reason) {
    this.result = { winnerId: player.id, name: player.name, reason };
    this.bullets = [];
    this.offers.clear();
    this.setPhase('finished');
  }

  endRound(winner) {
    if (winner && ++winner.wins >= this.target) {
      this.finish(winner, 'target');
      return;
    }
    this.result = { winnerId: winner?.id ?? null, name: winner?.name ?? null };
    this.bullets = [];
    this.setPhase('result');
  }

  shoot(player) {
    const { stats, input } = player;
    const aim = Math.atan2(input.aimY, input.aimX);
    const x = player.x;
    const y = player.y - 5;
    player.ammo--;
    player.cooldown = stats.shotDelay;
    player.knockX = clamp(player.knockX - input.aimX * 93, -460, 460);
    for (let index = 0; index < stats.pellets; index++) {
      const angle = aim + (index - (stats.pellets - 1) / 2) * 0.16;
      this.bullets.push({
        id: ++this.bulletId, owner: player.id, slot: player.slot, x, y,
        vx: Math.cos(angle) * stats.bulletSpeed, vy: Math.sin(angle) * stats.bulletSpeed,
        damage: stats.damage, knockback: stats.recoil, bounces: stats.bounce, deflections: 0,
        radius: 3, life: 1.65,
      });
    }
    this.events.push({ type: 'shoot', slot: player.slot, x: x + input.aimX * 33, y: y + input.aimY * 33, angle: aim });
  }

  stepPlayer(player, previousPlatforms) {
    if (!player.alive) return;
    player.shield = Math.max(0, player.shield - DT);
    player.shieldCooldown = Math.max(0, player.shieldCooldown - DT);
    player.cooldown = Math.max(0, player.cooldown - DT);
    if (player.reloading > 0) {
      player.reloading = Math.max(0, player.reloading - DT);
      if (player.reloading === 0) player.ammo = player.stats.ammo;
    }
    if (player.shieldQueued && player.shieldCooldown === 0) {
      player.shield = player.stats.shieldTime;
      player.shieldCooldown = player.stats.shieldDelay;
      this.events.push({ type: 'shield', slot: player.slot, x: player.x, y: player.y });
    }
    player.shieldQueued = false;
    if ((player.reloadQueued || player.ammo === 0) && player.ammo < player.stats.ammo && player.reloading === 0) {
      player.reloading = player.stats.reload;
    }
    player.reloadQueued = false;
    if (!movePlayer(player, this.platforms, previousPlatforms, DT)) {
      this.eliminate(player);
      return;
    }
    if (player.springing) this.events.push({ type: 'spring', slot: player.slot, x: player.x, y: player.y + 18 });
    if ((player.input.shoot || player.shootQueued) && player.cooldown === 0 && player.ammo > 0 && player.reloading === 0) this.shoot(player);
    player.shootQueued = false;
  }

  eliminate(player) {
    player.hp = 0;
    player.alive = false;
    this.events.push({ type: 'out', slot: player.slot, x: player.x, y: Math.min(HEIGHT - 12, player.y) });
  }

  stepBullet(bullet) {
    const dx = bullet.vx * DT;
    const dy = bullet.vy * DT;
    const hit = traceBullet(bullet, this.players.values(), this.platforms, dx, dy);
    bullet.x += dx * (hit?.t ?? 1);
    bullet.y += dy * (hit?.t ?? 1);
    if (hit) {
      const player = hit.player;
      const blocked = player?.shield > 0;
      const deflect = blocked && player.stats.shieldTime - player.shield <= DEFLECT_WINDOW && bullet.deflections < 2 && (hit.nx || hit.ny);
      this.events.push({ type: deflect ? 'deflect' : blocked ? 'blocked' : 'impact', slot: blocked ? player.slot : bullet.slot, x: bullet.x, y: bullet.y });
      if (player && !blocked) {
        player.hp = Math.max(0, player.hp - bullet.damage);
        player.knockX = clamp(player.knockX + Math.sign(bullet.vx) * bullet.knockback, -620, 620);
        player.vy -= bullet.knockback * .55;
        if (player.hp === 0) this.eliminate(player);
      }
      if (deflect) {
        bullet.owner = player.id;
        bullet.slot = player.slot;
        bullet.deflections++;
        bullet.damage *= .8;
        bullet.knockback *= .9;
      } else {
        if (player || bullet.bounces === 0 || (!hit.nx && !hit.ny)) return false;
        bullet.bounces--;
      }
      if (hit.nx) bullet.vx *= -1;
      if (hit.ny) bullet.vy *= -1;
      bullet.x += hit.nx * 0.1;
      bullet.y += hit.ny * 0.1;
    }
    bullet.life -= DT;
    return bullet.life > 0 && bullet.x > -20 && bullet.x < WIDTH + 20 && bullet.y > -20 && bullet.y < HEIGHT + 30;
  }

  step() {
    this.tick++;
    if (this.phase === 'countdown' && this.tick >= this.deadline) this.setPhase('fight');
    if (this.phase === 'fight') {
      const previousPlatforms = this.platforms;
      this.platforms = arenaPlatforms(this.arena, ++this.arenaTick);
      for (const player of this.players.values()) this.stepPlayer(player, previousPlatforms);
      this.bullets = this.bullets.filter(bullet => this.stepBullet(bullet));
      const survivors = [...this.players.values()].filter(player => player.alive);
      if (survivors.length < 2) this.endRound(survivors[0]);
      else if (this.tick >= this.deadline) {
        survivors.sort((a, b) => b.hp / b.stats.health - a.hp / a.stats.health);
        const [leader, runnerUp] = survivors;
        const lead = leader.hp / leader.stats.health - runnerUp.hp / runnerUp.stats.health;
        this.endRound(lead > 0.00001 ? leader : undefined);
      }
      return;
    }
    if (this.phase === 'result' && this.tick >= this.deadline) {
      for (const player of this.players.values()) {
        if (player.id !== this.result.winnerId) this.offerCards(player);
      }
      this.setPhase('draft');
    }
    if (this.phase === 'draft' && (this.offers.size === 0 || this.tick >= this.deadline)) {
      for (const [id, options] of this.offers) this.choose(id, options[0]);
      this.beginRound();
    }
  }

  drainEvents() {
    return this.events.splice(0);
  }

  snapshot() {
    return {
      type: 'state', code: this.code, hostId: this.hostId, phase: this.phase,
      tick: this.tick, round: this.round, remaining: Math.max(0, this.deadline - this.tick) / TICK_RATE,
      arenaId: this.arena.id, arenaTick: this.arenaTick, target: this.target, result: this.result,
      players: [...this.players.values()].map(player => ({
        id: player.id, name: player.name, slot: player.slot, avatar: player.avatar, connected: player.connected,
        wins: player.wins, cards: player.cards, alive: player.alive,
        x: player.x, y: player.y, vx: player.vx === undefined ? undefined : player.vx + player.knockX, vy: player.vy, grounded: player.grounded,
        aimX: player.input?.aimX, aimY: player.input?.aimY, shield: player.shield > 0,
        shieldCharge: 1 - (player.shieldCooldown ?? 0) / player.stats.shieldDelay,
        reload: (player.reloading ?? 0) / player.stats.reload,
        hp: Math.ceil(player.hp ?? player.stats.health), maxHp: Math.ceil(player.stats.health),
        ammo: player.ammo ?? BASE_AMMO, maxAmmo: player.stats.ammo,
      })),
      bullets: this.bullets.map(({ id, slot, x, y, vx, vy }) => ({ id, slot, x, y, vx, vy })),
    };
  }
}
