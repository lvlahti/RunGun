import { ARENAS, AVATARS, CARDS, HEIGHT, MIN_PLAYERS, TEAM_COLORS, WIDTH } from './content.js';
import { ArenaRenderer, drawPortrait } from './renderer.js';

const byId = id => document.getElementById(id);
const canvas = byId('arena');
const renderer = new ArenaRenderer(canvas);
const callsign = byId('callsign');
const invite = byId('invite');
const codePattern = /^[A-HJ-NP-Z2-9]{6}$/;
const initialCode = new URL(location.href).searchParams.get('room')?.toUpperCase();
const inviteCode = codePattern.test(initialCode ?? '') ? initialCode : '';
const keyActions = {
  KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'jump', ArrowUp: 'jump', Space: 'jump',
  KeyJ: 'shoot', KeyK: 'shield', KeyR: 'reload',
};
const keys = new Set();
const touches = new Map();
const roster = byId('roster');
const cards = byId('card-list');
let socket;
let state;
let session = readSession();
let previewIndex = 0;
let reconnectDelay = 300;
let reconnectTimer;
let pending;
let selectedCard;
let rosterKey;
let cardsKey;
let aimPoint;
let cursor;
let aim = 0;
let mouseButtons = 0;
let aimTouch;
let sentInput;
let audio;
let sound = readStored('rungun-sound') !== 'off';
let fighterChoice = AVATARS.find(avatar => avatar.id === readStored('rungun-avatar'))?.id ?? AVATARS[0].id;

function readStored(key, perTab = false) {
  try { return (perTab ? sessionStorage : localStorage).getItem(key); } catch { return null; }
}

function writeStored(key, value, perTab = false) {
  try {
    const storage = perTab ? sessionStorage : localStorage;
    if (value === null) storage.removeItem(key);
    else storage.setItem(key, value);
  } catch { /* Play remains available when storage is disabled. */ }
}

function readSession() {
  try {
    const saved = JSON.parse(readStored('rungun-seat', true));
    if (!saved || !codePattern.test(saved.code) || typeof saved.token !== 'string' || typeof saved.playerId !== 'string') return null;
    return !inviteCode || saved.code === inviteCode ? saved : null;
  } catch { return null; }
}

function banner(message = '', tone = 'error') {
  const element = byId('notice');
  element.textContent = message;
  element.dataset.tone = tone;
  element.hidden = !message;
}

function updateLink(code) {
  const url = new URL(location.href);
  if (code) url.searchParams.set('room', code);
  else url.searchParams.delete('room');
  history.replaceState(null, '', url);
}

function isOnline() { return socket?.readyState === WebSocket.OPEN; }

function send(message) {
  if (!isOnline()) return false;
  socket.send(JSON.stringify(message));
  return true;
}

function resetRoom(clearInvite = true) {
  const code = session?.code ?? state?.code;
  session = null;
  state = null;
  pending = undefined;
  selectedCard = undefined;
  rosterKey = undefined;
  cardsKey = undefined;
  releaseControls();
  writeStored('rungun-seat', null, true);
  renderer.receive(null);
  byId('copy-fallback').hidden = true;
  byId('copy-code').firstChild.textContent = 'Copy invite link ';
  if (clearInvite) {
    invite.value = '';
    updateLink('');
  } else if (code) {
    invite.value = code;
  }
  syncUI();
}

function connect() {
  clearTimeout(reconnectTimer);
  const url = new URL('/ws', location.href);
  url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
  socket = new WebSocket(url);
  socket.addEventListener('open', () => {
    reconnectDelay = 300;
    if (session) {
      pending = 'resume';
      send({ type: 'resume', code: session.code, token: session.token });
    }
    syncUI();
  });
  socket.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    switch (message.type) {
      case 'joined':
        session = { code: message.code, playerId: message.playerId, token: message.token };
        pending = undefined;
        sentInput = undefined;
        writeStored('rungun-seat', JSON.stringify(session), true);
        updateLink(message.code);
        banner();
        break;
      case 'state':
        if (message.code !== session?.code) break;
        acceptState(message);
        break;
      case 'left':
        resetRoom();
        banner();
        break;
      case 'error':
        pending = undefined;
        selectedCard = undefined;
        if (message.code === 'resume_expired') resetRoom(false);
        banner(message.message);
        syncUI();
        break;
    }
  });
  socket.addEventListener('close', event => {
    pending = undefined;
    selectedCard = undefined;
    releaseControls();
    if (event.code === 4001) {
      resetRoom(false);
      banner('This seat is active in another tab.');
    }
    syncUI();
    reconnectTimer = setTimeout(connect, reconnectDelay);
    reconnectDelay = Math.min(3500, reconnectDelay * 1.65);
  });
  syncUI();
}

function acceptState(message) {
  const old = state;
  state = message;
  if (old?.phase !== state.phase) {
    selectedCard = undefined;
    if (state.phase !== 'fight') releaseControls();
    if (state.phase === 'countdown' && old?.phase === 'lobby') {
      banner();
      byId('copy-code').firstChild.textContent = 'Copy invite link ';
    }
    if (state.phase === 'fight' || state.phase === 'finished') playTone(state.phase, .8);
  }
  if (state.round !== old?.round) {
    const me = state.players.find(player => player.id === session.playerId);
    if (!aimPoint && me?.aimX !== undefined) aim = Math.atan2(me.aimY, me.aimX);
    sentInput = undefined;
  }
  for (const event of state.events.slice(0, 8)) playTone(event.type, .55);
  renderer.receive(state);
  syncUI();
}

function activeArena() {
  return state ? ARENAS.find(arena => arena.id === state.arenaId) ?? ARENAS[0] : ARENAS[previewIndex];
}

function updateRoster(players, inLobby, hostId) {
  const signature = JSON.stringify([inLobby, hostId, players.map(player => [player.id, player.name, player.slot, player.avatar, player.connected, player.wins, player.cards])]);
  if (signature === rosterKey) return;
  rosterKey = signature;
  roster.replaceChildren(...players.map(player => {
    const element = document.createElement('li');
    const color = document.createElement('span');
    const name = document.createElement('bdi');
    const note = document.createElement('span');
    const isYou = player.id === session.playerId;
    const isHost = player.id === hostId;
    element.className = 'roster-entry';
    element.dataset.you = isYou;
    element.style.setProperty('--skin', TEAM_COLORS[player.slot]);
    color.className = 'skin';
    color.dataset.avatar = player.avatar;
    color.setAttribute('aria-hidden', 'true');
    name.className = 'callsign';
    name.textContent = player.name;
    note.className = inLobby ? 'seat-status' : 'score';
    if (inLobby) {
      note.textContent = [isYou ? 'You' : '', isHost ? 'Host' : '', player.connected ? '' : 'Rejoining'].filter(Boolean).join(' · ');
    } else {
      note.textContent = player.wins;
      note.setAttribute('aria-label', `${player.wins} rounds won`);
    }
    element.append(color, name, note);
    if (!inLobby && player.cards.length) {
      const build = document.createElement('span');
      build.className = 'build';
      build.textContent = `${player.cards.length} ▤`;
      build.title = player.cards.map(key => CARDS[key].name).join(', ');
      build.setAttribute('aria-label', build.title);
      element.append(build);
    }
    return element;
  }));
}

function updateCards(offer, seconds) {
  byId('draft-panel').hidden = offer.length === 0;
  const signature = JSON.stringify(offer);
  if (signature !== cardsKey) {
    selectedCard = undefined;
    cardsKey = signature;
    cards.replaceChildren(...offer.map(key => {
      const card = CARDS[key];
      const button = document.createElement('button');
      const mark = document.createElement('span');
      const text = document.createElement('span');
      const name = document.createElement('strong');
      const detail = document.createElement('small');
      button.type = 'button';
      button.className = 'card-option';
      button.dataset.color = card.color;
      mark.className = 'card-mark';
      mark.textContent = card.mark;
      mark.setAttribute('aria-hidden', 'true');
      name.textContent = card.name;
      detail.textContent = card.description;
      text.append(name, detail);
      button.append(mark, text);
      button.addEventListener('click', () => {
        if (!selectedCard && send({ type: 'pick', card: key })) {
          selectedCard = key;
          syncUI();
        }
      });
      return button;
    }));
  }
  byId('draft-hint').textContent = selectedCard ? 'Locking in…' : `${seconds}s to choose. Your first option is picked when time runs out.`;
  for (const card of cards.children) card.disabled = Boolean(selectedCard) || !isOnline() || pending === 'resume';
}

function showOverlay(phase, kicker = '', title = '', detail = '') {
  const overlay = byId('overlay');
  overlay.hidden = !phase;
  overlay.dataset.phase = phase;
  byId('overlay-kicker').textContent = kicker;
  byId('overlay-title').textContent = title;
  byId('overlay-detail').textContent = detail;
  byId('overlay-detail').hidden = !detail;
}

function bar(id, amount) { byId(id).style.width = `${Math.round(Math.max(0, Math.min(amount, 1)) * 100)}%`; }

function syncUI() {
  const online = isOnline();
  const status = byId('status');
  const connection = online ? 'online' : socket?.readyState === WebSocket.CONNECTING ? 'connecting' : 'offline';
  if (status.dataset.state !== connection) {
    status.dataset.state = connection;
    status.textContent = { online: 'Server online', connecting: 'Connecting', offline: 'Reconnecting' }[connection];
  }
  byId('create').disabled = !online || Boolean(pending);
  byId('join').disabled = !online || Boolean(pending);
  byId('create').firstChild.textContent = pending === 'create' ? 'Creating… ' : 'Create room ';
  byId('join').firstChild.textContent = pending === 'join' ? 'Joining… ' : 'Join ';

  const arena = activeArena();
  const isLobby = state?.phase === 'lobby';
  const inMatch = state && !isLobby;
  const host = state?.hostId === session?.playerId && Boolean(session);
  document.body.dataset.view = inMatch ? 'match' : state ? 'room' : 'welcome';
  byId('welcome-panel').hidden = Boolean(state);
  byId('room-panel').hidden = !state;
  byId('map-caption').hidden = Boolean(inMatch);
  byId('map-nav').hidden = Boolean(inMatch);
  byId('map-prev').disabled = Boolean(state) && (!host || !online || pending === 'resume');
  byId('map-next').disabled = byId('map-prev').disabled;
  byId('map-index').textContent = `${String(ARENAS.indexOf(arena) + 1).padStart(2, '0')} / ${String(ARENAS.length).padStart(2, '0')}`;
  byId('map-name').textContent = arena.name;
  byId('map-region').textContent = arena.region;
  canvas.setAttribute('aria-label', `${arena.name} arena`);
  byId('stage-mode').textContent = inMatch ? `${arena.name} · Round ${state.round}` : 'Arena preview';
  byId('round-clock').hidden = !inMatch;
  byId('local-hud').hidden = !inMatch;
  if (!state) {
    showOverlay('');
    return;
  }

  const me = state.players.find(player => player.id === session?.playerId);
  const seconds = Math.ceil(state.remaining);
  const fullyConnected = state.players.every(player => player.connected);
  const canAct = online && !pending;
  const isFinished = state.phase === 'finished';
  const draft = state.draft;
  byId('room-mode').textContent = isLobby ? 'Private room' : `First to ${state.target}`;
  byId('room-code').textContent = state.code;
  byId('lobby-settings').hidden = !isLobby;
  byId('win-target').value = state.target;
  byId('win-target').disabled = !host || !canAct;
  byId('start').hidden = !isLobby || !host;
  byId('start').disabled = !canAct || !fullyConnected || state.players.length < MIN_PLAYERS;
  byId('rematch').hidden = !isFinished || !host;
  byId('rematch').disabled = !canAct;
  byId('leave').disabled = pending === 'leave';
  updateRoster(state.players, isLobby, state.hostId);
  updateCards(draft, seconds);
  const roomNote = byId('room-note');
  if (isLobby) {
    roomNote.textContent = !fullyConnected ? 'Waiting for a player to reconnect.' : state.players.length < MIN_PLAYERS ? 'Share the invite to bring a friend in.' : host ? 'Everyone is connected. Start when you’re ready.' : 'Waiting for the host to start.';
  } else if (isFinished) roomNote.textContent = host ? 'Return to the lobby to play again.' : 'Waiting for the host to reopen the lobby.';
  else if (state.phase === 'draft' && draft.length === 0) roomNote.textContent = 'Waiting for players to choose their upgrades.';
  else if (state.phase === 'fight' && !me?.alive) roomNote.textContent = 'Spectating until the next round.';
  else roomNote.textContent = '';
  roomNote.hidden = !roomNote.textContent;

  const clock = byId('round-clock');
  clock.textContent = isFinished ? 'Match complete' : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  clock.dataset.low = state.phase === 'fight' && seconds <= 10;
  if (inMatch && me) {
    byId('health-read').textContent = me.hp;
    byId('ammo-read').textContent = me.reload > 0 ? 'Loading' : `${me.ammo} / ${me.maxAmmo}`;
    byId('shield-read').textContent = me.shield ? 'Active' : me.shieldCharge >= 1 ? 'Ready' : 'Cooling';
    bar('health-meter', me.hp / me.maxHp);
    bar('ammo-meter', me.reload > 0 ? 1 - me.reload : me.ammo / me.maxAmmo);
    bar('shield-meter', me.shieldCharge);
  }
  if (!online || pending === 'resume') {
    showOverlay('offline', 'Connection interrupted', 'Rejoining', 'Your seat is held briefly while you reconnect.');
    return;
  }
  switch (state.phase) {
    case 'countdown': showOverlay('countdown', `Round ${state.round}`, String(Math.max(1, seconds)), arena.name); break;
    case 'result': showOverlay('result', `Round ${state.round} complete`, state.result.name ? `${state.result.name} wins` : 'Draw'); break;
    case 'draft': showOverlay('draft', 'Between rounds', 'Upgrade draft', draft.length ? 'Pick a card from the room panel.' : 'Waiting on card picks.'); break;
    case 'finished': showOverlay('finished', 'Match complete', state.result.winnerId === session.playerId ? 'You win' : `${state.result.name} wins`, state.result.reason === 'forfeit' ? 'Opponent left the match.' : `First to ${state.target} rounds`); break;
    default: showOverlay('');
  }
}

function cycleArena(direction) {
  const next = (ARENAS.indexOf(activeArena()) + direction + ARENAS.length) % ARENAS.length;
  if (state) send({ type: 'configure', target: state.target, arenaId: ARENAS[next].id });
  else {
    previewIndex = next;
    syncUI();
  }
}

byId('map-prev').addEventListener('click', () => cycleArena(-1));
byId('map-next').addEventListener('click', () => cycleArena(1));
byId('win-target').addEventListener('change', event => send({ type: 'configure', target: Number(event.target.value), arenaId: state.arenaId }));
byId('start').addEventListener('click', () => { unlockAudio(); send({ type: 'start' }); });
byId('rematch').addEventListener('click', () => { banner(); send({ type: 'rematch' }); });
byId('leave').addEventListener('click', () => {
  if (send({ type: 'leave' })) {
    pending = 'leave';
    syncUI();
  } else resetRoom();
});
byId('copy-code').addEventListener('click', async () => {
  if (!session) return;
  const url = new URL(location.href);
  url.searchParams.set('room', session.code);
  try {
    await navigator.clipboard.writeText(url.href);
    byId('copy-code').firstChild.textContent = 'Link copied ';
    banner('Invite link copied.', 'info');
  } catch {
    const field = byId('copy-fallback');
    field.hidden = false;
    field.value = url.href;
    field.select();
    banner('Copy the selected link to share your room.', 'info');
  }
});

byId('enter-room').addEventListener('submit', event => {
  event.preventDefault();
  if (pending || !isOnline()) return;
  const type = event.submitter?.value ?? (invite.value ? 'join' : 'create');
  const name = callsign.value.trim();
  const code = invite.value.trim().toUpperCase();
  if (!name) {
    banner('Enter your callsign first.');
    callsign.focus();
    return;
  }
  if (type === 'join' && !codePattern.test(code)) {
    banner('Enter the six-character room code.');
    invite.focus();
    return;
  }
  unlockAudio();
  banner();
  writeStored('rungun-name', name);
  if (send({ type, name, code, arenaId: activeArena().id, avatar: fighterChoice })) {
    pending = type;
    syncUI();
  }
});
invite.addEventListener('input', () => { invite.value = invite.value.toUpperCase().replace(/[^A-Z2-9]/g, '').slice(0, 6); });
invite.addEventListener('keydown', event => {
  if (event.key === 'Enter') {
    event.preventDefault();
    if (!byId('join').disabled) byId('enter-room').requestSubmit(byId('join'));
  }
});

function playable() {
  return isOnline() && !pending && state?.phase === 'fight' && state.players.some(player => player.id === session?.playerId && player.alive);
}

function pushInput() {
  if (!playable()) return;
  const active = new Set([...keys].map(key => keyActions[key]).concat([...touches.values()]));
  const move = Number(active.has('right')) - Number(active.has('left'));
  if (aimPoint) {
    const me = state.players.find(player => player.id === session.playerId);
    aim = Math.atan2(aimPoint.y - me.y + 5, aimPoint.x - me.x);
  } else if (move) aim = move < 0 ? Math.PI : 0;
  const message = {
    type: 'input', move, aim: Math.round(aim * 1000) / 1000,
    jump: active.has('jump'), reload: active.has('reload'),
    shoot: active.has('shoot') || Boolean(mouseButtons & 1) || aimTouch !== undefined,
    shield: active.has('shield') || Boolean(mouseButtons & 2),
  };
  const packet = JSON.stringify(message);
  if (packet !== sentInput && socket.bufferedAmount < 8192) {
    socket.send(packet);
    sentInput = packet;
  }
}

function releaseControls() {
  keys.clear();
  touches.clear();
  aimTouch = undefined;
  mouseButtons = 0;
  cursor = undefined;
  aimPoint = undefined;
  sentInput = undefined;
  pushInput();
}

function pointerAim(event) {
  const rect = canvas.getBoundingClientRect();
  const x = Math.max(0, Math.min(WIDTH, (event.clientX - rect.left) / rect.width * WIDTH));
  const y = Math.max(0, Math.min(HEIGHT, (event.clientY - rect.top) / rect.height * HEIGHT));
  cursor = aimPoint = { x, y };
}

window.addEventListener('keydown', event => {
  if (!keyActions[event.code] || !playable() || event.target.matches?.('input, select, button, [contenteditable]')) return;
  event.preventDefault();
  if (!event.repeat) { keys.add(event.code); pushInput(); }
});
window.addEventListener('keyup', event => { if (keys.delete(event.code)) pushInput(); });
window.addEventListener('blur', releaseControls);
document.addEventListener('visibilitychange', () => { if (document.hidden) releaseControls(); });
canvas.addEventListener('contextmenu', event => { if (state?.phase === 'fight') event.preventDefault(); });
canvas.addEventListener('pointermove', event => {
  if (!playable() || (event.pointerType === 'touch' && event.pointerId !== aimTouch)) return;
  pointerAim(event);
  if (event.pointerType !== 'touch') mouseButtons &= event.buttons;
});
canvas.addEventListener('pointerleave', () => { cursor = undefined; });
canvas.addEventListener('pointerdown', event => {
  if (!playable()) return;
  event.preventDefault();
  unlockAudio();
  canvas.focus({ preventScroll: true });
  if (event.pointerType === 'touch') {
    if (aimTouch !== undefined) return;
    canvas.setPointerCapture(event.pointerId);
    aimTouch = event.pointerId;
  } else mouseButtons = event.buttons;
  pointerAim(event);
  pushInput();
});
function endPointer(event) {
  if (event.pointerId !== aimTouch) return;
  aimTouch = undefined;
  cursor = undefined;
  pushInput();
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('lostpointercapture', endPointer);
window.addEventListener('mouseup', event => { mouseButtons &= event.buttons; pushInput(); });
canvas.addEventListener('mousedown', event => {
  if (playable() && mouseButtons !== event.buttons) { mouseButtons = event.buttons; pushInput(); }
});
for (const button of document.querySelectorAll('[data-input]')) {
  button.addEventListener('pointerdown', event => {
    if (!playable()) return;
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    touches.set(event.pointerId, button.dataset.input);
    pushInput();
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    button.addEventListener(type, event => { if (touches.delete(event.pointerId)) pushInput(); });
  }
}

function unlockAudio() {
  if (!sound || !window.AudioContext) return;
  audio ??= new AudioContext();
  if (audio.state === 'suspended') audio.resume().catch(() => {});
}

function playTone(kind, strength) {
  if (!sound || audio?.state !== 'running') return;
  const [start, end, duration, wave] = {
    shoot: [183, 54, .08, 'triangle'], impact: [136, 77, .05, 'square'], blocked: [650, 370, .13, 'sine'],
    shield: [310, 540, .12, 'sine'], deflect: [450, 1090, .16, 'triangle'], spring: [190, 532, .22, 'sine'],
    out: [260, 50, .22, 'triangle'], fight: [280, 580, .20, 'triangle'], finished: [330, 660, .46, 'sine'],
  }[kind] ?? [230, 110, .07, 'sine'];
  const now = audio.currentTime;
  const oscillator = audio.createOscillator();
  const volume = audio.createGain();
  oscillator.type = wave;
  oscillator.frequency.setValueAtTime(start, now);
  oscillator.frequency.exponentialRampToValueAtTime(end, now + duration);
  volume.gain.setValueAtTime(.13 * strength, now);
  volume.gain.exponentialRampToValueAtTime(.001, now + duration);
  oscillator.connect(volume).connect(audio.destination);
  oscillator.start();
  oscillator.stop(now + duration);
}

function updateSound() {
  const button = byId('sound');
  const label = sound ? 'Sound on' : 'Sound off';
  button.setAttribute('aria-label', label);
  button.setAttribute('aria-pressed', sound);
  byId('sound-text').textContent = label;
}
byId('sound').addEventListener('click', () => {
  sound = !sound;
  writeStored('rungun-sound', sound ? 'on' : 'off');
  updateSound();
  if (sound) unlockAudio();
});

function render(time) {
  renderer.draw(activeArena(), time, session?.playerId, cursor, fighterChoice);
  requestAnimationFrame(render);
}

function mountFighterPicker() {
  const options = byId('avatar-options');
  const buttons = AVATARS.map(avatar => {
    const button = document.createElement('button');
    const portrait = document.createElement('canvas');
    const label = document.createElement('span');
    button.type = 'button';
    button.className = 'avatar-option';
    button.setAttribute('aria-pressed', String(avatar.id === fighterChoice));
    portrait.width = 46;
    portrait.height = 37;
    portrait.setAttribute('aria-hidden', 'true');
    drawPortrait(portrait, avatar);
    label.textContent = avatar.name;
    button.append(portrait, label);
    button.addEventListener('click', () => {
      fighterChoice = avatar.id;
      writeStored('rungun-avatar', fighterChoice);
      for (const choice of buttons) choice.setAttribute('aria-pressed', String(choice === button));
    });
    return button;
  });
  options.replaceChildren(...buttons);
}

callsign.value = readStored('rungun-name') ?? '';
invite.value = session?.code ?? inviteCode;
document.body.dataset.touch = navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches;
mountFighterPicker();
updateSound();
connect();
setInterval(pushInput, 1000 / 30);
requestAnimationFrame(render);
