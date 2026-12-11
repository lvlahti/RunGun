import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { WebSocket } from 'ws';
import { createGameServer } from '../src/server.js';

async function fixture(t, options = {}) {
  const app = createGameServer(options);
  app.server.listen(0, '127.0.0.1');
  t.after(() => app.close());
  await once(app.server, 'listening');
  const origin = `http://127.0.0.1:${app.server.address().port}`;
  const url = origin.replace(/^http/, 'ws') + '/ws';
  return { origin, url, connect: () => connect(url, origin) };
}

async function connect(url, origin) {
  const socket = new WebSocket(url, { origin });
  const messages = [];
  socket.on('message', data => { messages.push(JSON.parse(String(data))); });
  await once(socket, 'open');
  function wait(predicate, from = 0) {
    const found = messages.slice(from).find(predicate);
    if (found) return Promise.resolve(found);
    return new Promise((resolve, reject) => {
      function complete(error, message) {
        clearTimeout(timeout);
        socket.off('message', check);
        socket.off('close', closed);
        if (error) reject(error);
        else resolve(message);
      }
      function check() {
        const message = messages.at(-1);
        if (predicate(message)) complete(null, message);
      }
      function closed() { complete(new Error('Connection closed while waiting for a message.')); }
      const timeout = setTimeout(() => complete(new Error(`Missing message. Recent types: ${messages.slice(-6).map(message => `${message.type}/${message.phase ?? message.code ?? ''}`).join(', ')}`)), 5500);
      socket.on('message', check);
      socket.on('close', closed);
    });
  }
  return {
    socket, wait, count: () => messages.length,
    send: message => socket.send(JSON.stringify(message)),
    state: (predicate, from) => wait(message => message.type === 'state' && predicate(message), from),
    type: (type, from) => wait(message => message.type === type, from),
    error: (code, from) => wait(message => message.type === 'error' && message.code === code, from),
  };
}

test('serves the game, its static assets, and health endpoint from the same HTTP origin', async t => {
  const { origin } = await fixture(t);
  const home = await fetch(`${origin}/?room=ABC234`);
  assert.equal(home.status, 200);
  assert.match(home.headers.get('content-security-policy'), /default-src 'self'/);
  assert.match(await home.text(), /Create room/);
  const module = await fetch(`${origin}/client.js`, { method: 'HEAD' });
  assert.equal(module.status, 200);
  assert.match(module.headers.get('content-type'), /javascript/);
  assert.equal(await module.text(), '');
  assert.deepEqual(await (await fetch(`${origin}/healthz`)).json(), { ok: true });
  for (const path of ['/package.json', '/src/server.js', '/missing']) assert.equal((await fetch(origin + path)).status, 404);
  assert.equal((await fetch(origin, { method: 'POST' })).status, 405);
});

test('origin policy allows the configured HTTPS origin and refuses another site', async t => {
  const { url } = await fixture(t, { publicOrigin: 'https://arena.example' });
  const bad = new WebSocket(url, { origin: 'https://other.example' });
  const [failure] = await once(bad, 'error');
  assert.match(failure.message, /403/);
  await connect(url, 'https://arena.example');
});

test('networked players can fight, draft a private card, rotate arenas, forfeit and rematch', async t => {
  const { connect } = await fixture(t, { roomOptions: { random: () => 0, timing: { countdown: .08, fight: 9, result: .10, draft: 3 } } });
  const alpha = await connect();
  const bravo = await connect();
  const outsider = await connect();
  alpha.send({ type: 'create', name: 'Alpha', avatar: 'nib' });
  const host = await alpha.type('joined');
  assert.match(host.code, /^[A-HJ-NP-Z2-9]{6}$/);
  assert.equal((await alpha.state(state => state.players.length === 1)).hostId, host.playerId);
  alpha.send({ type: 'start' });
  await alpha.error('start_unavailable');
  bravo.send({ type: 'join', code: host.code.toLowerCase(), name: 'Bravo', avatar: 'tab' });
  const guest = await bravo.type('joined');
  assert.notEqual(guest.token, host.token);
  const joined = await alpha.state(state => state.players.length === 2);
  assert.equal(joined.players.find(player => player.id === host.playerId).avatar, 'nib');
  assert.equal(joined.players.find(player => player.id === guest.playerId).avatar, 'tab');
  bravo.send({ type: 'configure', target: 3, arenaId: 'kite-lanes' });
  await bravo.error('settings_unavailable');
  alpha.send({ type: 'configure', target: 3, arenaId: 'kite-lanes' });
  await bravo.state(state => state.target === 3 && state.arenaId === 'kite-lanes');
  const stale = bravo.count();
  bravo.send({ type: 'start' });
  await bravo.error('start_unavailable', stale);
  alpha.send({ type: 'start' });
  const initial = await bravo.state(state => state.phase === 'fight');
  const target = initial.players.find(player => player.id === guest.playerId);
  assert.equal(target.hp, 100);
  assert.equal(Object.hasOwn(target, 'token'), false);
  outsider.send({ type: 'join', name: 'Intruder', code: host.code });
  await outsider.error('match_started');
  alpha.send({ type: 'input', move: 0, aim: 0, shoot: true, hp: 9000, wins: 9, x: target.x });
  const hit = await bravo.state(state => state.players.find(player => player.id === guest.playerId).hp < target.hp);
  assert.equal(hit.players.find(player => player.id === guest.playerId).hp, 75);
  assert.equal(hit.players.find(player => player.id === host.playerId).hp, 100);
  assert.equal(hit.players.find(player => player.id === host.playerId).wins, 0);
  const eliminated = await bravo.state(state => state.phase === 'draft' && state.draft.length === 3);
  assert.equal(eliminated.players.find(player => player.id === host.playerId).wins, 1);
  assert.deepEqual((await alpha.state(state => state.phase === 'draft')).draft, []);
  bravo.send({ type: 'pick', card: 'invented' });
  await bravo.error('pick_unavailable');
  const choice = eliminated.draft[0];
  bravo.send({ type: 'pick', card: choice });
  const next = await alpha.state(state => state.round === 2 && state.phase === 'fight');
  assert.equal(next.arenaId, 'loopwell');
  assert.ok(next.arenaTick > 0);
  assert.deepEqual(next.players.find(player => player.id === guest.playerId).cards, [choice]);
  bravo.send({ type: 'leave' });
  await bravo.type('left');
  const finished = await alpha.state(state => state.phase === 'finished');
  assert.equal(finished.result.reason, 'forfeit');
  assert.equal(finished.result.winnerId, host.playerId);
  alpha.send({ type: 'rematch' });
  const lobby = await alpha.state(state => state.phase === 'lobby' && state.players.length === 1 && state.target === 3);
  assert.equal(lobby.players[0].wins, 0);
});

test('a dropped seat resumes with its token, expires, transfers host and releases room capacity', async t => {
  const { connect } = await fixture(t, { maxRooms: 1, rejoinMs: 420 });
  const alpha = await connect();
  const bravo = await connect();
  alpha.send({ type: 'create', name: 'Alpha' });
  const firstHost = await alpha.type('joined');
  bravo.send({ type: 'create', name: 'Bravo' });
  await bravo.error('server_full');
  bravo.send({ type: 'join', code: firstHost.code, name: 'Bravo' });
  const guest = await bravo.type('joined');
  await bravo.state(state => state.players.length === 2);
  alpha.socket.close();
  await bravo.state(state => state.players.some(player => player.id === firstHost.playerId && !player.connected));
  const returning = await connect();
  returning.send({ type: 'resume', code: firstHost.code, token: 'wrong' });
  await returning.error('resume_expired');
  returning.send({ type: 'resume', code: firstHost.code, token: firstHost.token });
  assert.equal((await returning.type('joined')).playerId, firstHost.playerId);
  await returning.state(state => state.players.every(player => player.connected));
  returning.socket.close();
  await bravo.state(state => state.hostId === guest.playerId && state.players.length === 1);
  const latest = bravo.count();
  bravo.send({ type: 'leave' });
  await bravo.type('left', latest);
  bravo.send({ type: 'create', name: 'Bravo' });
  const replacement = await bravo.type('joined', latest);
  assert.ok(replacement.code);
  assert.notEqual(replacement.playerId, guest.playerId);
});

test('four seats share the same match while each player gets their own draft', async t => {
  const { connect } = await fixture(t, { roomOptions: { timing: { countdown: .06, fight: .64, result: .05, draft: 3 } } });
  const clients = await Promise.all(Array.from({ length: 5 }, () => connect()));
  const [host, ...others] = clients;
  host.send({ type: 'create', name: 'Player 1' });
  const room = await host.type('joined');
  for (const [index, client] of others.slice(0, 3).entries()) {
    client.send({ type: 'join', name: `Player ${index + 2}`, code: room.code });
    await client.type('joined');
  }
  const fourth = await host.state(state => state.players.length === 4);
  assert.equal(new Set(fourth.players.map(player => player.slot)).size, 4);
  others[3].send({ type: 'join', name: 'Player 5', code: room.code });
  await others[3].error('room_full');
  host.send({ type: 'start' });
  const seated = clients.slice(0, 4);
  const offers = await Promise.all(seated.map(client => client.state(state => state.phase === 'draft' && state.draft.length === 3)));
  for (const [index, client] of seated.entries()) client.send({ type: 'pick', card: offers[index].draft[0] });
  const secondRound = await host.state(state => state.round === 2 && state.phase === 'fight');
  assert.equal(secondRound.arenaId, 'loopwell');
  for (const [index, player] of fourth.players.entries()) {
    assert.deepEqual(secondRound.players.find(next => next.id === player.id).cards, [offers[index].draft[0]]);
  }
});
