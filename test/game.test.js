import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS, BASE_STATS, BODY, HEIGHT } from '../public/content.js';
import { Room, buildStats } from '../src/game.js';
import { traceBox } from '../src/physics.js';

const neutral = { left: false, right: false, jump: false, reload: false, shoot: false, shield: false, aimX: 1, aimY: 0 };

function makeRoom(arena = 'kite-lanes', target = 3, timing = {}) {
  const room = new Room('ABC234', { random: () => 0, timing: { countdown: 0, result: 0, draft: 0.20, ...timing } });
  room.addPlayer('alpha', 'Alpha');
  room.addPlayer('bravo', 'Bravo');
  assert.equal(room.configure('alpha', target, arena), true);
  assert.equal(room.start('alpha'), true);
  room.step();
  return room;
}

function advance(room, count) {
  for (let index = 0; index < count; index++) room.step();
}

test('arenas are original data with four valid floor-supported spawns', () => {
  assert.equal(new Set(ARENAS.map(arena => arena.id)).size, ARENAS.length);
  for (const arena of ARENAS) {
    assert.equal(arena.spawns.length, 4);
    for (const spawn of arena.spawns) {
      assert.ok(arena.platforms.some(platform => spawn.x - BODY.halfWidth >= platform.x && spawn.x + BODY.halfWidth <= platform.x + platform.w && spawn.y + BODY.halfHeight === platform.y), `${arena.id} spawn ${spawn.x}`);
    }
  }
});

test('rooms validate host, minimum seats, arena, settings and capacity', () => {
  const room = new Room('ABC234');
  assert.equal(room.addPlayer('alpha', 'Alpha'), true);
  assert.equal(room.start('alpha'), false);
  assert.equal(room.addPlayer('bravo', 'Bravo'), true);
  assert.equal(room.addPlayer('charlie', 'Charlie'), true);
  assert.equal(room.addPlayer('delta', 'Delta'), true);
  assert.equal(room.addPlayer('echo', 'Echo'), false);
  assert.equal(room.configure('alpha', 0, 'kite-lanes'), false);
  assert.equal(room.configure('alpha', 5, 'unknown'), false);
  assert.equal(room.configure('bravo', 7, 'kite-lanes'), false);
  assert.equal(room.start('bravo'), false);
  room.setConnected('charlie', false);
  assert.equal(room.start('alpha'), false);
  room.removePlayer('alpha');
  assert.equal(room.hostId, 'bravo');
  room.setConnected('charlie', true);
  assert.equal(room.start('bravo'), true);
  assert.equal(room.addPlayer('echo', 'Echo'), false);
});

test('movement and buffered jump settle the player on an elevated platform', () => {
  const room = makeRoom();
  const player = room.players.get('alpha');
  room.setInput('alpha', { ...neutral, jump: true, right: true });
  room.setInput('alpha', { ...neutral, right: true });
  advance(room, 14);
  assert.ok(player.x > 230);
  assert.ok(player.y < 420);
  room.setInput('alpha', neutral);
  advance(room, 50);
  assert.equal(player.y, 385 - BODY.halfHeight);
  assert.equal(player.grounded, true);
});

test('vanishing below the arena awards a round and only the loser drafts', () => {
  const room = makeRoom();
  const alpha = room.players.get('alpha');
  const bravo = room.players.get('bravo');
  bravo.x = 1130;
  bravo.y = HEIGHT - 2;
  for (let step = 0; step < 40 && room.phase !== 'draft'; step++) room.step();
  assert.equal(alpha.wins, 1);
  assert.equal(room.result.winnerId, alpha.id);
  assert.equal(bravo.alive, false);
  assert.equal(room.phase, 'draft');
  assert.equal(room.offers.size, 1);
  const [first] = room.offers.get(bravo.id);
  assert.equal(room.choose(alpha.id, first), false);
  assert.equal(room.choose(bravo.id, 'switch'), false);
  assert.equal(room.choose(bravo.id, first), true);
  assert.equal(room.choose(bravo.id, first), false);
  room.step();
  assert.equal(room.round, 2);
  assert.equal(room.arena.id, 'loopwell');
  assert.deepEqual(bravo.stats, buildStats([first]));
  assert.equal(bravo.hp, bravo.stats.health);
});

test('a tap fires once, shields block damage, and both timed and empty reloads restore ammo', () => {
  const room = makeRoom();
  const alpha = room.players.get('alpha');
  const bravo = room.players.get('bravo');
  alpha.x = 810;
  bravo.x = 970;
  room.setInput('bravo', { ...neutral, shield: true });
  room.setInput('bravo', neutral);
  advance(room, 13);
  room.setInput('alpha', { ...neutral, shoot: true });
  room.setInput('alpha', neutral);
  advance(room, 16);
  assert.equal(alpha.ammo, BASE_STATS.ammo - 1);
  assert.equal(bravo.hp, BASE_STATS.health);
  assert.ok(room.drainEvents().some(event => event.type === 'blocked'));
  advance(room, 15);
  room.setInput('alpha', { ...neutral, shoot: true });
  room.setInput('alpha', neutral);
  advance(room, 17);
  assert.equal(bravo.hp, BASE_STATS.health - BASE_STATS.damage);
  room.setInput('alpha', { ...neutral, reload: true });
  room.setInput('alpha', neutral);
  advance(room, 81);
  assert.equal(alpha.ammo, BASE_STATS.ammo);
  alpha.ammo = 0;
  advance(room, 81);
  assert.equal(alpha.ammo, BASE_STATS.ammo);
});

test('swept bullets hit cover and reflect when the loadout has a bounce', () => {
  const room = makeRoom('ribbon-yard');
  const alpha = room.players.get('alpha');
  const bravo = room.players.get('bravo');
  alpha.x = 346;
  bravo.x = 520;
  room.setInput(alpha.id, { ...neutral, shoot: true });
  room.setInput(alpha.id, neutral);
  advance(room, 12);
  assert.equal(bravo.hp, BASE_STATS.health);
  assert.equal(room.bullets.length, 0);
  advance(room, 25);
  alpha.stats = buildStats(['ricochet']);
  room.setInput(alpha.id, { ...neutral, shoot: true });
  room.setInput(alpha.id, neutral);
  advance(room, 12);
  assert.equal(room.bullets.length, 1);
  assert.ok(room.bullets[0].vx < 0);
  assert.equal(room.bullets[0].bounces, 0);
  assert.deepEqual(traceBox(0, 5, 100, 0, { x: 42, y: 4, w: 2, h: 3 }), { t: .42, nx: -1, ny: 0 });
});

test('draws auto-pick on timeout and finishing at the target allows another lobby', () => {
  const room = makeRoom('kite-lanes', 3, { fight: .1, draft: .09 });
  advance(room, 7);
  assert.equal(room.result.winnerId, null);
  assert.equal(room.offers.size, 2);
  advance(room, 8);
  assert.equal(room.round, 2);
  const alpha = room.players.get('alpha');
  const bravo = room.players.get('bravo');
  assert.equal(alpha.cards.length, 1);
  assert.equal(bravo.cards.length, 1);
  alpha.wins = 2;
  bravo.alive = false;
  room.step();
  assert.equal(room.phase, 'finished');
  assert.equal(room.result.winnerId, alpha.id);
  assert.equal(room.returnToLobby(bravo.id), false);
  assert.equal(room.returnToLobby(alpha.id), true);
  assert.equal(room.phase, 'lobby');
  assert.deepEqual(alpha.cards, []);
  assert.equal(alpha.wins, 0);
});

test('a grounded rider follows a platform with horizontal and vertical motion', () => {
  const room = makeRoom();
  const rider = room.players.get('alpha');
  const index = room.platforms.findIndex(platform => platform.tether);
  const start = room.platforms[index];
  Object.assign(rider, { x: start.x + start.w / 2, y: start.y - BODY.halfHeight, support: index });
  advance(room, 67);
  const end = room.platforms[index];
  assert.ok(Math.abs(end.x - start.x) > 6);
  assert.ok(Math.abs(end.y - start.y) > 2);
  assert.ok(Math.abs(rider.x - (end.x + end.w / 2)) < .01);
  assert.ok(Math.abs(rider.y - (end.y - BODY.halfHeight)) < .01);
  assert.equal(rider.support, index);
});

test('spring pads launch a descending player and emit a spring event', () => {
  const room = makeRoom('pinwheel');
  const rider = room.players.get('alpha');
  const pad = room.platforms.find(platform => platform.spring);
  Object.assign(rider, { x: pad.x + pad.w / 2, y: pad.y - BODY.halfHeight - 44, grounded: false });
  advance(room, 19);
  assert.ok(rider.vy < -800);
  assert.equal(rider.grounded, false);
  assert.ok(room.drainEvents().some(event => event.type === 'spring'));
});

test('an early shield redirects a weaker shot and knocks the attacker back', () => {
  const room = makeRoom();
  const alpha = room.players.get('alpha');
  const bravo = room.players.get('bravo');
  alpha.x = 840;
  bravo.x = 966;
  room.setInput(bravo.id, { ...neutral, shield: true });
  room.setInput(alpha.id, { ...neutral, shoot: true });
  room.setInput(alpha.id, neutral);
  advance(room, 25);
  assert.ok(room.drainEvents().some(event => event.type === 'deflect'));
  assert.equal(bravo.hp, BASE_STATS.health);
  assert.equal(alpha.hp, BASE_STATS.health - BASE_STATS.damage * .8);
  assert.ok(alpha.x < 810);
});
