// Draws the room. Everything here reads the world and never changes it.
import { bounds } from './geometry.js';
import { INK, SPRITE_SCALE } from './objects.js';

const DISPLAY = '"Dela Gothic One", Impact, sans-serif';
const PINK = '#ff91af';
const rand = (a, b) => a + Math.random() * (b - a);

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.c = canvas.getContext('2d');
    this.particles = [];
    this.drips = [];
    this.stamps = {};
    this.shake = 0;
    this.calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  }

  resize(room) {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.scale = Math.min(w / room.W, h / room.H);
    this.ox = (w - room.W * this.scale) / 2;
    this.oy = h - room.H * this.scale;
    this.dpr = dpr;
    if (this.wallFor !== `${room.W}x${room.H}`) this.paintWall(room);
  }

  toWorld(clientX, clientY) {
    const r = this.canvas.getBoundingClientRect();
    return { x: (clientX - r.left - this.ox) / this.scale, y: (clientY - r.top - this.oy) / this.scale };
  }

  // A padded cell in Baker-Miller pink, the shade once used to calm prisoners.
  paintWall({ W, H, floor }) {
    this.wallFor = `${W}x${H}`;
    const wall = (this.wall = document.createElement('canvas'));
    wall.width = W;
    wall.height = H;
    this.paint = document.createElement('canvas');
    this.paint.width = W;
    this.paint.height = H;
    this.drips = [];
    const c = wall.getContext('2d');
    c.fillStyle = PINK;
    c.fillRect(0, 0, W, H);
    const s = 75;
    for (let row = -1; row * s < floor + s; row++) {
      for (let x = (row & 1) * s; x < W + s; x += s * 2) {
        const y = row * s;
        const g = c.createRadialGradient(x - 14, y - 20, 4, x, y, s);
        g.addColorStop(0, '#ffb1c6');
        g.addColorStop(0.6, '#ff94b1');
        g.addColorStop(1, '#ee7698');
        c.fillStyle = g;
        c.beginPath();
        c.moveTo(x, y - s); c.quadraticCurveTo(x + s * 0.55, y - s * 0.55, x + s, y);
        c.quadraticCurveTo(x + s * 0.55, y + s * 0.55, x, y + s);
        c.quadraticCurveTo(x - s * 0.55, y + s * 0.55, x - s, y);
        c.quadraticCurveTo(x - s * 0.55, y - s * 0.55, x, y - s);
        c.fill();
      }
    }
    c.fillStyle = '#c94f74';
    for (let row = -1; row * s < floor + s; row++) {
      for (let x = ((row + 1) & 1) * s; x < W + s; x += s * 2) {
        c.beginPath();
        c.arc(x, row * s, 6, 0, Math.PI * 2);
        c.fill();
      }
    }
    c.fillStyle = '#7d1836';
    c.fillRect(0, floor, W, H - floor);
    c.fillStyle = '#9c2447';
    c.fillRect(0, floor, W, 10);
  }

  // One puff of paint: a soft blob with a few specks thrown wide.
  puff(c, color, x, y, specks) {
    const r = 20;
    let stamp = this.stamps[color];
    if (!stamp) {
      stamp = this.stamps[color] = document.createElement('canvas');
      stamp.width = stamp.height = r * 4;
      const s = stamp.getContext('2d');
      const g = s.createRadialGradient(r * 2, r * 2, 0, r * 2, r * 2, r * 2);
      g.addColorStop(0, color);
      g.addColorStop(0.35, `${color}cc`);
      g.addColorStop(1, `${color}00`);
      s.fillStyle = g;
      s.fillRect(0, 0, r * 4, r * 4);
    }
    c.drawImage(stamp, x - r, y - r, r * 2, r * 2);
    c.fillStyle = color;
    for (const [dx, dy, size] of specks) c.fillRect(x + dx, y + dy, size, size);
  }

  // Spray from one point to another, over the wall and whatever stands there.
  spray(room, color, from, to) {
    const wall = this.paint.getContext('2d');
    const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 5));
    for (let i = 1; i <= steps; i++) {
      const x = from.x + ((to.x - from.x) * i) / steps, y = from.y + ((to.y - from.y) * i) / steps;
      const specks = Array.from({ length: 3 }, () => {
        const a = rand(0, 6.28), d = rand(10, 34);
        return [Math.cos(a) * d, Math.sin(a) * d, rand(1, 3)];
      });
      this.puff(wall, color, x, y, specks);
      for (const { piece, at } of room.under(x, y, 20)) {
        const image = piece.generation ? this.image(piece) : { canvas: piece.sprite, x: -piece.w / 2, y: -piece.h / 2 };
        const c = image.canvas.getContext('2d');
        c.save();
        c.setTransform(SPRITE_SCALE, 0, 0, SPRITE_SCALE, -image.x * SPRITE_SCALE, -image.y * SPRITE_SCALE);
        c.globalCompositeOperation = 'source-atop';
        this.puff(c, color, at.x, at.y, specks);
        c.restore();
      }
      if (Math.random() < 0.025 && this.drips.length < 40) this.drips.push({ color, x: x + rand(-7, 7), y, end: Math.min(room.floor, y + rand(35, 130)), size: rand(4, 7) });
    }
  }

  runDrips(dt) {
    const c = this.paint.getContext('2d');
    this.drips = this.drips.filter((d) => {
      const next = Math.min(d.end, d.y + dt * 0.06);
      c.strokeStyle = d.color;
      c.lineWidth = d.size;
      c.lineCap = 'round';
      c.beginPath(); c.moveTo(d.x, d.y); c.lineTo(d.x, next); c.stroke();
      d.y = next;
      return next < d.end;
    });
  }

  // Clear the paint, or only the part left of x.
  wipe(x = this.paint.width) {
    this.paint.getContext('2d').clearRect(0, 0, x, this.paint.height);
    this.drips = this.drips.filter((d) => d.x > x);
  }

  scuff(x, y) {
    const c = this.wall.getContext('2d');
    c.save();
    c.translate(x, y);
    c.rotate(rand(0, 6));
    c.fillStyle = 'rgba(125,24,54,.28)';
    c.beginPath();
    c.ellipse(0, 0, rand(16, 26), rand(8, 14), 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(61,7,24,.45)';
    c.lineWidth = 3;
    c.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const a = rand(0, 6.28);
      c.beginPath();
      c.moveTo(Math.cos(a) * 8, Math.sin(a) * 6);
      c.lineTo(Math.cos(a) * rand(18, 38), Math.sin(a) * rand(14, 30));
      c.stroke();
    }
    c.restore();
  }

  // Draw cracks into the object's own sprite, so its shards keep them.
  crack(piece, at, force) {
    const c = piece.sprite.getContext('2d');
    c.save();
    c.setTransform(SPRITE_SCALE, 0, 0, SPRITE_SCALE, piece.sprite.width / 2, piece.sprite.height / 2);
    c.globalCompositeOperation = 'source-atop';
    c.lineCap = c.lineJoin = 'round';
    for (let i = 0; i < 4 + force * 4; i++) {
      let { x, y } = at, a = rand(0, 6.28);
      c.beginPath();
      c.moveTo(x, y);
      for (let k = 0; k < 4; k++) {
        a += rand(-0.7, 0.7);
        const step = rand(8, 14 + force * 16);
        c.lineTo((x += Math.cos(a) * step), (y += Math.sin(a) * step));
      }
      c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 5; c.stroke();
      c.strokeStyle = INK; c.lineWidth = 2.2; c.stroke();
    }
    c.restore();
  }

  emit(kind, x, y, count, options = {}) {
    if (this.particles.length > 260) count = Math.min(count, 2);
    for (let i = 0; i < count; i++) {
      const a = rand(0, 6.28), v = rand(0.1, options.speed || 0.5);
      this.particles.push({ kind, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (options.lift || 0.1), spin: rand(-0.01, 0.01), a, life: 0, max: rand(0.6, 1) * (options.life || 500), size: rand(0.5, 1) * (options.size || 10), ...options.extra });
    }
  }

  burst(piece, x, y) {
    this.emit('dust', x, y, 8, { size: 34, life: 600, speed: 0.25 });
    if (piece.type.burst === 'coins') this.emit('coin', x, y, 22, { size: 13, life: 1500, speed: 0.7, lift: 0.5 });
    if (piece.type.burst === 'paper') this.emit('paper', x, y, 26, { size: 46, life: 3200, speed: 0.9, lift: 0.6 });
    if (piece.type.burst === 'sparks') this.emit('spark', x, y, 40, { size: 5, life: 800, speed: 1.1, lift: 0.3 });
  }

  boom(x, y) {
    this.emit('ring', x, y, 1, { life: 420, size: 330, extra: { vx: 0, vy: 0, max: 420, size: 330 } });
    this.emit('dust', x, y, 22, { size: 90, life: 900, speed: 0.6 });
    this.emit('spark', x, y, 40, { size: 7, life: 700, speed: 1.6 });
  }

  price(text, x, y) {
    this.emit('text', x, y, 1, { extra: { text, vx: 0, vy: -0.09, max: 900, life: 0 } });
  }

  jolt(amount) {
    if (!this.calm.matches) this.shake = Math.min(34, this.shake + amount);
  }

  frame(room, view, dt) {
    const { c } = this, w = this.canvas.width, h = this.canvas.height;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = PINK;
    c.fillRect(0, 0, w, h);
    const floorY = (this.oy + room.floor * this.scale) * this.dpr;
    c.fillStyle = '#7d1836';
    c.fillRect(0, floorY, w, h - floorY);
    const k = this.scale * this.dpr;
    c.setTransform(k, 0, 0, k, this.ox * this.dpr + rand(-1, 1) * this.shake * k, this.oy * this.dpr + rand(-1, 1) * this.shake * k);
    this.shake *= Math.pow(0.9, dt / 16);
    c.drawImage(this.wall, 0, 0);
    if (view.rage > 0.01) {
      c.globalCompositeOperation = 'multiply';
      c.fillStyle = `rgba(255,40,40,${view.rage * 0.75})`;
      c.fillRect(-room.W, -room.H, room.W * 3, room.H * 3);
      c.globalCompositeOperation = 'source-over';
    }
    this.sign(room.sign, view);
    this.runDrips(dt);
    c.drawImage(this.paint, 0, 0);
    for (const b of room.bodies) this.piece(b, room.clock);
    this.drawParticles(dt * view.timeScale, room.floor);
    if (room.sweeping) this.broom(room.sweeping.x, room.floor);
    else if (view.pointer) this.weapon(view);
  }

  // The wall itself carries the title, then the damage bill.
  sign({ x, y, w, h }, { lines, note }) {
    const { c } = this;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = INK;
    c.font = `100px ${DISPLAY}`;
    const widest = Math.max(...lines.map((l) => c.measureText(l).width));
    const room = note ? h - 50 : h;
    const size = Math.min((w / widest) * 100, room / lines.length / 1.02, 210);
    const top = y - (note ? 25 : 0);
    c.font = `${size}px ${DISPLAY}`;
    lines.forEach((l, i) => c.fillText(l, x, top + (i - (lines.length - 1) / 2) * size));
    if (!note) return;
    c.font = '700 34px "Familjen Grotesk", sans-serif';
    const fit = Math.min(34, (34 * w) / c.measureText(note).width);
    c.font = `700 ${fit}px "Familjen Grotesk", sans-serif`;
    c.fillText(note, x, top + (lines.length * size) / 2 + 30);
  }

  // Shards get their own small image the first time they are drawn.
  image(piece) {
    if (piece.image) return piece.image;
    const b = bounds(piece.poly), pad = 2, w = b.x1 - b.x0 + pad * 2, h = b.y1 - b.y0 + pad * 2;
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(w * SPRITE_SCALE);
    canvas.height = Math.ceil(h * SPRITE_SCALE);
    const c = canvas.getContext('2d');
    c.scale(SPRITE_SCALE, SPRITE_SCALE);
    c.translate(pad - b.x0, pad - b.y0);
    c.beginPath();
    piece.poly.forEach((p) => c.lineTo(p.x, p.y));
    c.closePath();
    c.save();
    c.clip();
    c.drawImage(piece.sprite, -piece.w / 2, -piece.h / 2, piece.w, piece.h);
    c.restore();
    c.globalCompositeOperation = 'source-atop';
    c.lineWidth = 3;
    c.strokeStyle = INK;
    c.stroke();
    piece.image = { canvas, x: b.x0 - pad, y: b.y0 - pad, w: canvas.width / SPRITE_SCALE, h: canvas.height / SPRITE_SCALE };
    return piece.image;
  }

  piece(body, clock) {
    const { c } = this, { piece } = body;
    c.save();
    c.translate(body.position.x, body.position.y);
    c.rotate(body.angle);
    c.translate(-piece.c.x, -piece.c.y);
    if (piece.generation) {
      const i = this.image(piece);
      c.drawImage(i.canvas, i.x, i.y, i.w, i.h);
    } else {
      c.drawImage(piece.sprite, -piece.w / 2, -piece.h / 2, piece.w, piece.h);
    }
    if (piece.fuse) {
      const left = Math.max(0, (piece.fuse - clock) / 1400);
      c.strokeStyle = '#fff8f6';
      c.lineWidth = 4;
      c.beginPath(); c.moveTo(0, -32); c.lineTo(10 * left, -34 - 18 * left); c.stroke();
      c.fillStyle = Math.floor(clock / 60) % 2 ? '#ffc629' : '#e5352b';
      c.beginPath(); c.arc(10 * left, -36 - 18 * left, 7, 0, 7); c.fill();
    }
    c.restore();
  }

  drawParticles(dt, floor) {
    const { c } = this;
    this.particles = this.particles.filter((p) => (p.life += dt) < p.max);
    for (const p of this.particles) {
      const t = p.life / p.max;
      if (p.kind === 'coin' || p.kind === 'spark') p.vy += dt * 0.0016;
      if (p.kind === 'paper') {
        p.vx *= Math.pow(0.97, dt / 16);
        p.vy = Math.min(p.vy + dt * 0.001, 0.16);
        p.x += Math.sin(p.life / 200 + p.a) * dt * 0.08;
      }
      if (p.kind === 'dust') { p.vx *= 0.96; p.vy *= 0.96; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.a += p.spin * dt;
      if (p.y > floor - 4 && p.kind !== 'ring') { p.y = floor - 4; p.vy *= -0.4; p.vx *= 0.7; }
      c.save();
      c.translate(p.x, p.y);
      c.globalAlpha = Math.min(1, (1 - t) * 3);
      if (p.kind === 'dust') {
        c.globalAlpha = (1 - t) * 0.6; c.fillStyle = '#fff8f6';
        c.beginPath(); c.arc(0, 0, p.size * (0.4 + t * 0.8), 0, 7); c.fill();
      } else if (p.kind === 'coin') {
        c.scale(Math.cos(p.life / 70), 1);
        c.fillStyle = '#ffc629'; c.strokeStyle = INK; c.lineWidth = 3;
        c.beginPath(); c.arc(0, 0, p.size, 0, 7); c.fill(); c.stroke();
      } else if (p.kind === 'spark') {
        c.fillStyle = t < 0.4 ? '#fff8f6' : '#ffc629';
        c.beginPath(); c.arc(0, 0, p.size * (1 - t), 0, 7); c.fill();
      } else if (p.kind === 'paper') {
        c.rotate(p.a * 0.4 + Math.sin(p.life / 200) * 0.5);
        c.fillStyle = '#fff8f6'; c.strokeStyle = INK; c.lineWidth = 2.5;
        c.beginPath(); c.rect(-p.size * 0.35, -p.size / 2, p.size * 0.7, p.size); c.fill(); c.stroke();
      } else if (p.kind === 'ring') {
        c.globalAlpha = 1 - t; c.strokeStyle = '#fff8f6'; c.lineWidth = 40 * (1 - t);
        c.beginPath(); c.arc(0, 0, p.size * (0.2 + t * 0.8), 0, 7); c.stroke();
      } else {
        c.font = `36px ${DISPLAY}`; c.textAlign = 'center'; c.lineJoin = 'round';
        c.lineWidth = 9; c.strokeStyle = INK; c.strokeText(p.text, 0, 0);
        c.fillStyle = '#fff8f6'; c.fillText(p.text, 0, 0);
      }
      c.restore();
    }
  }

  weapon({ weapon, pointer, swing, holding, color }) {
    const { c } = this;
    c.save();
    c.translate(pointer.x, pointer.y);
    c.strokeStyle = INK;
    c.lineWidth = 5;
    c.lineJoin = c.lineCap = 'round';
    const fill = (color, path) => { c.fillStyle = color; c.beginPath(); path(); c.closePath(); c.fill(); c.stroke(); };
    if (weapon === 'bat' || weapon === 'hammer') {
      // Pivot at the grip; the head reaches the pointer when the swing lands.
      const flip = pointer.x > pointer.mid ? -1 : 1;
      c.scale(-flip, 1);
      c.translate(120, 170);
      c.rotate(0.55 * (1 - swing));
      c.translate(-120, -170);
      c.rotate(-Math.atan2(120, 170));
      if (weapon === 'bat') {
        fill('#f0b463', () => { c.moveTo(-8, 205); c.lineTo(-17, 40); c.quadraticCurveTo(-22, -28, 0, -30); c.quadraticCurveTo(22, -28, 17, 40); c.lineTo(8, 205); });
        fill('#2340e8', () => c.roundRect(-10, 145, 20, 58, 4));
        fill('#2340e8', () => c.roundRect(-15, 200, 30, 12, 5));
      } else {
        fill('#e5352b', () => c.roundRect(-10, 20, 20, 190, 6));
        fill('#c9d2e6', () => c.roundRect(-58, -34, 116, 62, 9));
        fill('#8b97b8', () => c.roundRect(-58, -34, 24, 62, 8));
      }
    } else if (weapon === 'hands') {
      const curl = holding ? 0.45 : 1;
      for (let i = 0; i < 4; i++) fill('#fff8f6', () => c.roundRect(-27 + i * 14, -20 - 26 * curl, 14, 40, 7));
      fill('#fff8f6', () => c.roundRect(-29, -6, 58, 48, 16));
      fill('#fff8f6', () => c.roundRect(-42, holding ? 0 : -8, 18, 34, 9));
      fill('#2340e8', () => c.roundRect(-24, 38, 48, 16, 4));
    } else if (weapon === 'spray') {
      // The nozzle sits on the pointer; the can hangs below and to the right.
      c.rotate(-0.35);
      fill('#fff8f6', () => c.roundRect(6, -9, 24, 20, 4));
      fill('#c9d2e6', () => { c.moveTo(-2, 34); c.quadraticCurveTo(0, 12, 18, 12); c.quadraticCurveTo(36, 12, 38, 34); });
      fill(color, () => c.roundRect(-8, 32, 52, 96, 5));
      fill('#fff8f6', () => c.rect(-8, 62, 52, 26));
      fill('#c9d2e6', () => c.roundRect(-10, 124, 56, 10, 4));
    } else {
      c.globalAlpha = 0.85;
      fill(INK, () => c.arc(0, 0, 26, 0, 7));
      c.strokeStyle = '#fff8f6';
      c.beginPath(); c.moveTo(0, -28); c.quadraticCurveTo(4, -46, 16, -48); c.stroke();
    }
    c.restore();
  }

  broom(x, floor) {
    const { c } = this;
    c.save();
    c.translate(x - 30, floor);
    c.rotate(Math.sin(x / 60) * 0.08 - 0.12);
    c.strokeStyle = INK; c.lineWidth = 6; c.lineJoin = 'round';
    c.fillStyle = '#2340e8';
    c.beginPath(); c.roundRect(-11, -560, 22, 440, 8); c.fill(); c.stroke();
    c.fillStyle = '#ffc629';
    c.beginPath(); c.moveTo(-50, -130); c.lineTo(50, -130); c.lineTo(84, -4); c.lineTo(-84, -4); c.closePath(); c.fill(); c.stroke();
    c.lineWidth = 3;
    for (let i = -2; i < 3; i++) { c.beginPath(); c.moveTo(i * 18, -100); c.lineTo(i * 30, -10); c.stroke(); }
    c.fillStyle = '#e5352b'; c.lineWidth = 6;
    c.beginPath(); c.roundRect(-54, -148, 108, 28, 6); c.fill(); c.stroke();
    c.restore();
  }
}
