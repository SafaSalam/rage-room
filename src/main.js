import { Room, WEAPONS } from './room.js';
import { Renderer } from './render.js';
import { coolDown, createScore, inFrenzy, multiplier, smash, tick } from './score.js';
import { cleanLabel } from './label.js';
import { sound, setMuted, startHiss, stopHiss, unlock } from './audio.js';

const $ = (id) => document.getElementById(id);
const canvas = $('room');
const money = (n) => `$${n.toLocaleString('en-US')}`;

const store = {
  get(key) { try { return localStorage.getItem(`rage-room:${key}`); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(`rage-room:${key}`, value); } catch { /* private mode */ } },
};

let score = createScore();
let uses = {};
let weapon = 'bat';
let color = '#c4161c';
let pointer = null;
let pressed = false;
let lastSwing = -1000;
let slowUntil = 0;
let last = performance.now();

const render = new Renderer(canvas);
const now = () => performance.now();
const power = () => (inFrenzy(score, now()) ? 3 : 1);
const say = (text) => { $('status').textContent = text; };

const room = new Room({
  smash(piece, x, y) {
    const wasFrenzy = inFrenzy(score, now());
    const amount = smash(score, piece.type.value, now());
    render.burst(piece, x, y);
    render.price(money(amount), x, y - 30);
    sound.break(piece.type.material);
    const big = piece.type.value >= 90;
    render.jolt(big ? 16 : 6);
    if (big) slow(320);
    if (!wasFrenzy && inFrenzy(score, now())) {
      sound.frenzy();
      render.jolt(24);
      slow(450);
      say('Rage mode. Triple damage for seven seconds.');
    }
    $('restock').classList.toggle('wanted', room.intact < 4);
  },
  hit(piece, x, y, force, at) {
    render.crack(piece, at, force);
    sound.hit(piece.type.material, force);
    render.jolt(3);
  },
  explode(x, y) {
    render.boom(x, y);
    render.jolt(30);
    sound.explode();
    slow(420);
  },
  poof(body) {
    render.emit('dust', body.position.x, body.position.y, 1, { size: 16, life: 300 });
  },
});

function slow(ms) {
  if (!render.calm.matches) slowUntil = Math.max(slowUntil, now() + ms);
}

function resize() {
  const { clientWidth: w, clientHeight: h } = canvas;
  if (!w || !h) return;
  const aspect = w / h;
  // Small changes, such as a phone's address bar, only rescale the view.
  if (!room.aspect || Math.abs(Math.log(aspect / room.aspect)) > 0.18) {
    room.layout(aspect);
    $('restock').classList.remove('wanted');
  }
  render.resize(room);
}

function swing(dx, dy) {
  const { radius, damage, push } = WEAPONS[weapon];
  const { x, y } = pointer;
  lastSwing = now();
  uses[weapon] = (uses[weapon] || 0) + 1;
  sound.swing();
  const boost = power();
  const touched = room.strike(x, y, { radius: radius * (boost > 1 ? 1.6 : 1), damage: damage * boost, push }, dx, dy);
  if (!touched && y < room.floor) {
    render.scuff(x, y);
    render.emit('dust', x, y, 3, { size: 18, life: 350 });
    sound.wall();
  }
}

function press() {
  if (room.sweeping) return;
  pressed = true;
  if (weapon === 'hands') {
    if (room.grab(pointer.x, pointer.y)) uses.hands = (uses.hands || 0) + 1;
  } else if (weapon === 'bomb') {
    if (room.plant(pointer.x, Math.min(pointer.y, room.floor - 30))) {
      uses.bomb = (uses.bomb || 0) + 1;
      sound.fuse();
    }
  } else if (weapon === 'spray') {
    uses.spray = (uses.spray || 0) + 1;
    startHiss();
    render.spray(room, color, pointer, pointer);
  } else if (weapon === 'hammer') {
    swing(0, 1);
  } else {
    swing(pointer.x > room.W / 2 ? 0.85 : -0.85, -0.45);
  }
}

function move(x, y) {
  const from = pointer || { x, y };
  pointer = { x: Math.max(0, Math.min(room.W, x)), y: Math.max(0, Math.min(room.H, y)), mid: room.W / 2 };
  if (!pressed) return;
  if (weapon === 'hands') room.drag(pointer.x, pointer.y);
  if (weapon === 'spray') render.spray(room, color, from, pointer);
  // Dragging the bat or hammer through things keeps hitting them.
  const dx = x - from.x, dy = y - from.y, len = Math.hypot(dx, dy);
  if ((weapon === 'bat' || weapon === 'hammer') && len > 5 && now() - lastSwing > (weapon === 'bat' ? 110 : 220)) swing(dx / len, dy / len);
}

function lift() {
  pressed = false;
  stopHiss();
  room.release();
}

canvas.addEventListener('pointerdown', (e) => {
  if (e.button || !e.isPrimary) return;
  unlock();
  $('grievance').blur();
  canvas.setPointerCapture(e.pointerId);
  const p = render.toWorld(e.clientX, e.clientY);
  move(p.x, p.y);
  press();
});
canvas.addEventListener('pointermove', (e) => {
  if (!e.isPrimary) return;
  // Handwriting needs every point the browser merged into this event.
  const merged = weapon === 'spray' && pressed && e.getCoalescedEvents ? e.getCoalescedEvents() : [];
  for (const point of merged.length ? merged : [e]) {
    const p = render.toWorld(point.clientX, point.clientY);
    move(p.x, p.y);
  }
});
for (const type of ['pointerup', 'pointercancel']) {
  canvas.addEventListener(type, (e) => {
    if (!e.isPrimary) return;
    lift();
    if (e.pointerType !== 'mouse') pointer = null;
  });
}
canvas.addEventListener('pointerleave', () => { if (!pressed) pointer = null; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const held = new Set();
const strikeKey = (key) => key === ' ' || key === 'Enter';
canvas.addEventListener('keydown', (e) => {
  if (!arrows[e.key] && !strikeKey(e.key)) return;
  e.preventDefault();
  unlock();
  if (!pointer) move(room.W / 2, room.H / 2);
  if (arrows[e.key]) held.add(e.key);
  else if (!e.repeat) press();
});
canvas.addEventListener('keyup', (e) => {
  held.delete(e.key);
  if (strikeKey(e.key)) lift();
});
canvas.addEventListener('blur', () => { held.clear(); lift(); });

const radios = [...document.querySelectorAll('[name=weapon]')];
function choose(name) {
  weapon = name;
  lift();
  radios.forEach((r) => { r.checked = r.value === name; });
  // The colours take the place of the text box, so the room never resizes.
  $('paints').hidden = name !== 'spray';
  $('target').hidden = name === 'spray';
  if (name === 'spray') sound.rattle();
}
radios.forEach((r) => r.addEventListener('change', () => choose(r.value)));
choose('bat');

for (const r of document.querySelectorAll('[name=paint]')) {
  r.addEventListener('change', () => { color = r.value; });
  if (r.checked) color = r.value;
}
$('wipe').addEventListener('click', () => { render.wipe(); say('Wall wiped.'); });

document.addEventListener('keydown', (e) => {
  if (e.target.id === 'grievance' || e.ctrlKey || e.metaKey || e.altKey || $('receipt').open) return;
  if ('12345'.includes(e.key)) choose(radios[e.key - 1].value);
  if (e.key === 'r') restock();
  if (e.key === 'm') $('mute').click();
});

function restock() {
  if (room.sweeping) return;
  room.stock();
  render.jolt(4);
  sound.drop();
  $('restock').classList.remove('wanted');
  say('Restocked.');
}
$('restock').addEventListener('click', () => { unlock(); restock(); });

$('target').addEventListener('submit', (e) => {
  e.preventDefault();
  const text = cleanLabel($('grievance').value);
  if (!text) { $('grievance').focus(); return; }
  if (room.sweeping) return;
  unlock();
  room.deliver(text);
  sound.drop();
  say(`${text} is in the room.`);
  $('grievance').value = '';
  $('grievance').blur();
  canvas.focus({ preventScroll: true });
});

$('sweep').addEventListener('click', () => {
  if (room.sweeping) return;
  unlock();
  lift();
  room.startSweep();
  sound.sweep();
  if (render.calm.matches) room.sweeping.x = room.W + 300;
});

function showReceipt() {
  const best = Math.max(score.total, Number(store.get('best')) || 0);
  store.set('best', best);
  const favourite = Object.entries(uses).sort((a, b) => b[1] - a[1])[0];
  $('r-total').textContent = money(score.total);
  $('r-broken').textContent = score.broken;
  $('r-combo').textContent = score.bestCombo;
  $('r-weapon').textContent = favourite ? favourite[0] === 'spray' ? 'Spray paint' : favourite[0][0].toUpperCase() + favourite[0].slice(1) : 'Restraint';
  $('r-best').textContent = money(best);
  sound.calm();
  $('receipt').showModal();
  $('receipt').scrollTop = 0;
}
$('again').addEventListener('click', () => $('receipt').close());
$('receipt').addEventListener('close', () => {
  score = createScore();
  uses = {};
  render.wallFor = null;
  render.particles = [];
  render.resize(room);
  restock();
});

function applyMute(muted) {
  setMuted(muted);
  $('mute').textContent = muted ? 'Unmute' : 'Mute';
  store.set('muted', muted ? '1' : '');
}
$('mute').addEventListener('click', () => { unlock(); applyMute($('mute').textContent === 'Mute'); });
applyMute(store.get('muted') === '1');

function sign(t) {
  if (room.sweeping) return { lines: ['And', 'breathe'] };
  if (!score.broken) return { lines: ['Rage', 'room'], note: 'Pick a weapon. Hit something.' };
  let note = `${score.broken} broken`;
  if (inFrenzy(score, t)) note = 'Rage mode: triple damage';
  else if (room.intact === 0) note = 'Nothing left. Restock or sweep up.';
  else if (score.combo > 1) note = `${score.combo} in a row${multiplier(score.combo) > 1 ? `, bill ×${multiplier(score.combo)}` : ''}`;
  return { lines: [money(score.total)], note };
}

const bar = $('rage').firstElementChild;
let shownRage = -1;
function frame(t) {
  const dt = Math.min(50, Math.max(0, t - last));
  last = t;
  if (held.size && pointer) {
    let x = pointer.x, y = pointer.y;
    for (const key of held) { x += arrows[key][0] * dt * 0.75; y += arrows[key][1] * dt * 0.75; }
    move(x, y);
  }
  if (room.sweeping) coolDown(score, dt);
  else if (!$('receipt').open) tick(score, now(), dt);
  const timeScale = now() < slowUntil ? 0.28 : 1;
  room.step(dt, timeScale, power());
  if (room.sweeping) {
    render.wipe(room.sweeping.x);
    if (room.sweep(dt)) showReceipt();
  }
  const rage = Math.round(score.rage * 100);
  if (rage !== shownRage) {
    shownRage = rage;
    bar.style.clipPath = `inset(0 ${100 - rage}% 0 0)`;
    $('rage').setAttribute('aria-valuenow', rage);
  }
  const since = now() - lastSwing;
  render.frame(room, {
    ...sign(now()), rage: score.rage, timeScale, weapon, pointer, color,
    swing: since < 70 ? 1 : Math.max(0, 1 - (since - 70) / 160),
    holding: Boolean(room.held),
  }, dt);
  requestAnimationFrame(frame);
}

// Labels are painted into sprites once, so the lettering has to be ready first.
await Promise.race([
  Promise.all([document.fonts.load('900 40px "Big Shoulders Stencil"'), document.fonts.load('700 36px "Barlow Semi Condensed"')]).catch(() => {}),
  new Promise((done) => setTimeout(done, 2500)),
]);
resize();
new ResizeObserver(resize).observe(canvas);
requestAnimationFrame(frame);
