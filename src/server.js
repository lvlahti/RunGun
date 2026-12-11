import { randomBytes, randomInt } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { WebSocket, WebSocketServer } from 'ws';
import { MAX_PLAYERS, TICK_RATE } from '../public/content.js';
import { Room } from './game.js';

const PUBLIC_DIR = new URL('../public/', import.meta.url);
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_PATTERN = /^[A-HJ-NP-Z2-9]{6}$/;
const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.webp': 'image/webp',
};
const STEP_MS = 1000 / TICK_RATE;
const SNAPSHOT_INTERVAL = 2;
const PACKET_RATE = 80;
const PACKET_BURST = 120;

function loadAssets() {
  const assets = new Map();
  for (const entry of readdirSync(PUBLIC_DIR, { withFileTypes: true })) {
    const contentType = CONTENT_TYPES[extname(entry.name)];
    if (!entry.isFile() || entry.name.startsWith('.') || !contentType) continue;
    assets.set(`/${entry.name}`, { contentType, body: readFileSync(new URL(entry.name, PUBLIC_DIR)) });
  }
  assets.set('/', assets.get('/index.html'));
  return assets;
}

function validOrigin(origin, host, publicOrigin) {
  try {
    const url = new URL(origin);
    if (!['http:', 'https:'].includes(url.protocol) || url.origin !== origin) return false;
    return publicOrigin ? url.origin === publicOrigin : url.host === host?.toLowerCase();
  } catch {
    return false;
  }
}

function readName(value) {
  if (typeof value !== 'string') return null;
  const name = value.trim().normalize('NFC');
  if (!name || [...name].length > 20 || /[\p{Cc}\u202A-\u202E\u2066-\u2069]/u.test(name)) return null;
  return name;
}

function readCode(value) {
  if (typeof value !== 'string') return null;
  const code = value.trim().toUpperCase();
  return CODE_PATTERN.test(code) ? code : null;
}

function readInput(message) {
  if (!Number.isFinite(message.aim) || Math.abs(message.aim) > Math.PI + 0.001) return null;
  return {
    left: message.move === -1, right: message.move === 1,
    jump: message.jump === true, crouch: message.crouch === true, shield: message.shield === true,
    shoot: message.shoot === true, reload: message.reload === true,
    aimX: Math.cos(message.aim), aimY: Math.sin(message.aim),
    seq: Number.isSafeInteger(message.seq) && message.seq >= 0 ? message.seq : 0,
  };
}

function send(peer, object) {
  const { socket } = peer;
  if (socket.readyState !== WebSocket.OPEN) return;
  if (socket.bufferedAmount > 128 * 1024) {
    socket.terminate();
    return;
  }
  socket.send(typeof object === 'string' ? object : JSON.stringify(object));
}

function error(peer, code, message) {
  send(peer, { type: 'error', code, message });
}

function broadcast(group) {
  const state = group.game.snapshot();
  const events = group.game.drainEvents();
  // Offers are intentionally public in this casual game; all choices remain server validated.
  const packet = JSON.stringify({ ...state, events });
  for (const seat of group.seats.values()) {
    if (seat.peer) send(seat.peer, packet);
  }
}

export function createGameServer({ maxRooms = 100, publicOrigin, rejoinMs = 20_000, roomOptions } = {}) {
  if (!Number.isInteger(maxRooms) || maxRooms < 1) throw new Error('MAX_ROOMS must be a positive integer.');
  if (publicOrigin && !validOrigin(publicOrigin, undefined, publicOrigin)) throw new Error('PUBLIC_ORIGIN must be an HTTP(S) origin without a path or trailing slash.');
  const assets = loadAssets();
  const rooms = new Map();
  const peers = new Set();
  const wss = new WebSocketServer({ noServer: true, maxPayload: 1024, perMessageDeflate: false });
  let closing = false;

  const server = createServer((request, response) => {
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Referrer-Policy', 'same-origin');
    response.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }
    const path = request.url.split('?')[0];
    if (path === '/healthz') {
      response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      response.end(request.method === 'HEAD' ? undefined : '{"ok":true}');
      return;
    }
    const asset = assets.get(path);
    if (!asset) {
      response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
      return;
    }
    response.writeHead(200, { 'Content-Type': asset.contentType, 'Content-Length': asset.body.length, 'Cache-Control': 'no-cache' });
    response.end(request.method === 'HEAD' ? undefined : asset.body);
  });

  function attach(peer, seat) {
    if (seat.peer) {
      seat.peer.seat = null;
      seat.peer.socket.close(4001, 'Session opened in another tab');
    }
    seat.peer = peer;
    seat.expires = null;
    peer.seat = seat;
    seat.group.game.setConnected(seat.id, true);
    send(peer, { type: 'joined', code: seat.group.game.code, playerId: seat.id, token: seat.token });
    broadcast(seat.group);
  }

  function removeSeat(seat) {
    const { group, id } = seat;
    group.seats.delete(id);
    group.game.removePlayer(id);
    if (group.seats.size === 0) rooms.delete(group.game.code);
    else broadcast(group);
  }

  function enter(peer, message) {
    if (peer.seat) return error(peer, 'already_joined', 'Leave your current room before joining another.');
    if (message.type === 'resume') {
      const group = rooms.get(readCode(message.code));
      const seat = [...(group?.seats.values() ?? [])].find(entry => entry.token === message.token);
      if (!seat || (seat.expires !== null && seat.expires <= performance.now())) {
        return error(peer, 'resume_expired', 'Your seat expired. Join with the room code to play again.');
      }
      attach(peer, seat);
      return;
    }
    const name = readName(message.name);
    if (!name) return error(peer, 'bad_name', 'Enter a callsign of 1–20 characters.');
    let group;
    if (message.type === 'create') {
      if (rooms.size >= maxRooms) return error(peer, 'server_full', 'All rooms are in use. Try again in a moment.');
      let code;
      do {
        code = Array.from({ length: 6 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('');
      } while (rooms.has(code));
      group = { game: new Room(code, roomOptions), seats: new Map() };
      rooms.set(code, group);
    } else {
      const code = readCode(message.code);
      if (!code) return error(peer, 'bad_code', 'Enter the six-character room code.');
      group = rooms.get(code);
      if (!group) return error(peer, 'room_missing', 'Room not found. Check your invite code.');
      if (group.game.phase !== 'lobby') return error(peer, 'match_started', 'A match is in progress. Join after the host returns to the lobby.');
      if (group.seats.size >= MAX_PLAYERS) return error(peer, 'room_full', 'This room already has sixteen players.');
      if ([...group.game.players.values()].some(player => player.name.toLowerCase() === name.toLowerCase())) {
        return error(peer, 'name_taken', 'That callsign is already in use in this room.');
      }
    }
    const id = randomBytes(7).toString('hex');
    const seat = { id, group, token: randomBytes(24).toString('base64url'), peer: null, expires: null };
    group.game.addPlayer(id, name, message.look);
    if (message.type === 'create') group.game.configure(id, group.game.target, message.arenaId, message.mode);
    group.seats.set(id, seat);
    attach(peer, seat);
  }

  function dispatch(peer, message) {
    if (['create', 'join', 'resume'].includes(message.type)) return enter(peer, message);
    if (message.type === 'ping' && Number.isFinite(message.sent)) return send(peer, {type:'pong',sent:message.sent});
    const seat = peer.seat;
    if (!seat) return error(peer, 'not_joined', 'Create or join a room first.');
    const { id, group } = seat;
    const { game } = group;
    switch (message.type) {
      case 'input': {
        const input = readInput(message);
        if (input) game.setInput(id, input);
        break;
      }
      case 'card':
        if(game.choose(id,message.card)) broadcast(group);
        else error(peer,'card_unavailable','Choose one of your offered cards.');
        break;
      case 'configure':
        if (game.configure(id, message.target, message.arenaId, message.mode)) broadcast(group);
        else error(peer, 'settings_unavailable', 'Only the host can change valid settings in the lobby.');
        break;
      case 'start':
        if (game.start(id)) broadcast(group);
        else error(peer, 'start_unavailable', 'At least two connected players and two occupied teams (in team mode) are required.');
        break;
      case 'team':
        if (game.team(id, message.team)) broadcast(group);
        else error(peer, 'team_unavailable', 'Choose a team from 1 to 8 in the lobby.');
        break;
      case 'appearance':
        if (game.appearance(id, message.look)) broadcast(group);
        break;
      case 'rematch':
        if (game.returnToLobby(id)) broadcast(group);
        else error(peer, 'lobby_unavailable', 'The host can return the room to the lobby after the match.');
        break;
      case 'leave':
        peer.seat = null;
        removeSeat(seat);
        send(peer, { type: 'left' });
        break;
      default:
        error(peer, 'unknown_message', 'Unknown request.');
    }
  }

  server.on('upgrade', (request, socket, head) => {
    const allowed = validOrigin(request.headers.origin, request.headers.host, publicOrigin);
    const full = peers.size >= maxRooms * MAX_PLAYERS + 64;
    if (closing || full || request.url !== '/ws' || !allowed) {
      const status = full || closing ? '503 Service Unavailable' : '403 Forbidden';
      socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
      return;
    }
    wss.handleUpgrade(request, socket, head, ws => wss.emit('connection', ws));
  });

  wss.on('connection', socket => {
    const peer = { socket, seat: null, alive: true, credits: PACKET_BURST, refilled: performance.now() };
    peers.add(peer);
    socket.on('pong', () => { peer.alive = true; });
    socket.on('error', () => socket.terminate());
    socket.on('close', () => {
      peers.delete(peer);
      const seat = peer.seat;
      if (!seat || closing) return;
      seat.peer = null;
      seat.expires = performance.now() + rejoinMs;
      seat.group.game.setConnected(seat.id, false);
      broadcast(seat.group);
    });
    socket.on('message', (data, binary) => {
      const now = performance.now();
      peer.credits = Math.min(PACKET_BURST, peer.credits + (now - peer.refilled) * PACKET_RATE / 1000) - 1;
      peer.refilled = now;
      if (peer.credits < 0 || binary) {
        socket.close(1008, 'Unsupported message rate or format');
        return;
      }
      let message;
      try { message = JSON.parse(data.toString('utf8')); } catch {
        return error(peer, 'bad_json', 'Expected a JSON message.');
      }
      if (message && typeof message.type === 'string') dispatch(peer, message);
      else error(peer, 'bad_message', 'Expected a message type.');
    });
  });

  const heartbeat = setInterval(() => {
    for (const peer of peers) {
      if (!peer.alive) peer.socket.terminate();
      else if (peer.socket.readyState === WebSocket.OPEN) {
        peer.alive = false;
        peer.socket.ping();
      }
    }
  }, 10_000);

  let lastTick = performance.now();
  let accumulated = 0;
  const simulation = setInterval(() => {
    const now = performance.now();
    accumulated = Math.min(accumulated + now - lastTick, STEP_MS * 5);
    lastTick = now;
    for (const group of rooms.values()) {
      for (const seat of group.seats.values()) {
        if (seat.expires !== null && seat.expires <= now) removeSeat(seat);
      }
    }
    while (accumulated >= STEP_MS) {
      accumulated -= STEP_MS;
      for (const group of rooms.values()) {
        const { game } = group;
        if (game.phase === 'lobby' || game.phase === 'finished') continue;
        const before = game.phase + ':' + game.roundState + ':' + game.roundNumber;
        game.step();
        if (before !== game.phase + ':' + game.roundState + ':' + game.roundNumber || game.tick % SNAPSHOT_INTERVAL === 0) broadcast(group);
      }
    }
  }, Math.floor(STEP_MS / 2));

  return {
    server,
    close() {
      closing = true;
      clearInterval(heartbeat);
      clearInterval(simulation);
      for (const peer of peers) peer.socket.terminate();
      wss.close();
      return new Promise(resolveClose => server.close(resolveClose));
    },
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const host = process.env.HOST ?? '0.0.0.0';
  const port = Number(process.env.PORT ?? 3000);
  const app = createGameServer({ maxRooms: Number(process.env.MAX_ROOMS ?? 100), publicOrigin: process.env.PUBLIC_ORIGIN });
  app.server.listen(port, host, () => console.log(`RunGun listening on ${host}:${app.server.address().port}`));
  process.once('SIGTERM', () => app.close());
  process.once('SIGINT', () => app.close());
}
