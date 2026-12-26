// Everything breakable. Each type draws itself centred on (0, 0) and lists
// the points of its outline; the outline's convex hull is the physics shape.
import { convexHull } from './geometry.js';
import { fitLabel } from './label.js';

export const INK = '#14110f';
const WHITE = '#ddd5c4', COBALT = '#2d4a6b', YOLK = '#c08d26', TOMATO = '#9c2a1f', SKY = '#86a0a3', GREEN = '#36563a';
export const DISPLAY = '"Big Shoulders Stencil", Impact, sans-serif';

const pick = (list) => list[Math.floor(Math.random() * list.length)];

function shape(c, fill, path, line = 5) {
  c.beginPath();
  path(c);
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  if (line) {
    c.lineWidth = line * 0.65;
    c.strokeStyle = INK;
    c.lineJoin = 'miter';
    c.miterLimit = 3;
    c.stroke();
  }
}
const box = (c, fill, x, y, w, h, r = 3, line = 5) => shape(c, fill, (p) => p.roundRect(x, y, w, h, r), line);
const disc = (c, fill, x, y, r, line = 5) => shape(c, fill, (p) => p.arc(x, y, r, 0, Math.PI * 2), line);
const poly = (c, fill, pts, line = 5) => shape(c, fill, (p) => pts.forEach(([x, y]) => p.lineTo(x, y)), line);
const shine = (c, x, y, w, h) => {
  c.fillStyle = 'rgba(255,255,255,.28)';
  c.beginPath();
  c.roundRect(x, y, w, h, Math.min(w, h) / 2);
  c.fill();
};

// Years of neglect: light from above, dirt gathering low, scratches and specks.
function weather(c, w, h) {
  c.save();
  c.globalCompositeOperation = 'source-atop';
  const light = c.createLinearGradient(-w * 0.3, -h / 2, w * 0.3, h / 2);
  light.addColorStop(0, 'rgba(255,240,215,.2)');
  light.addColorStop(0.4, 'rgba(0,0,0,0)');
  light.addColorStop(1, 'rgba(12,8,4,.5)');
  c.fillStyle = light;
  c.fillRect(-w / 2, -h / 2, w, h);
  const between = (a, b) => a + Math.random() * (b - a);
  for (let i = 0; i < (w * h) / 260; i++) {
    c.fillStyle = Math.random() < 0.7 ? 'rgba(20,14,8,.3)' : 'rgba(235,225,205,.22)';
    const s = between(0.8, 2.6);
    c.fillRect(between(-w / 2, w / 2), between(-h / 2, h / 2), s, s);
  }
  for (let i = 0; i < 3 + w / 40; i++) {
    const x = between(-w / 2, w / 2), y = between(-h / 2, h / 2);
    c.strokeStyle = Math.random() < 0.5 ? 'rgba(20,14,8,.35)' : 'rgba(235,225,205,.25)';
    c.lineWidth = between(0.6, 1.6);
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + between(-22, 22), y + between(-9, 9)); c.stroke();
  }
  c.restore();
}

function write(c, text, x, y, w, h, color, max = 40) {
  const measure = (t, size) => {
    c.font = `900 ${size}px ${DISPLAY}`;
    return c.measureText(t).width;
  };
  const { size, lines } = fitLabel(text, w, h, measure, max);
  c.font = `900 ${size}px ${DISPLAY}`;
  c.fillStyle = color;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  lines.forEach((l, i) => c.fillText(l, x, y + (i - (lines.length - 1) / 2) * size * 1.05));
}

const rect = (w, h) => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
const ring = (r, n = 18) => Array.from({ length: n }, (_, i) => [Math.cos((i / n) * Math.PI * 2) * r, Math.sin((i / n) * Math.PI * 2) * r]);

export const TYPES = {
  plate: {
    w: 120, h: 120, hp: 20, value: 12, material: 'ceramic', shards: 13, outline: ring(58),
    draw(c, o) {
      disc(c, o.color, 0, 0, 57);
      disc(c, WHITE, 0, 0, 40, 3);
      if (o.label) write(c, o.label, 0, 0, 66, 50, INK, 26);
      else for (let i = 0; i < 12; i++) disc(c, WHITE, Math.cos(i * Math.PI / 6) * 48.5, Math.sin(i * Math.PI / 6) * 48.5, 3.5, 0);
    },
    colors: [COBALT, TOMATO, SKY],
  },
  mug: {
    w: 100, h: 84, hp: 20, value: 8, material: 'ceramic', shards: 10,
    outline: [[-46, -38], [24, -38], [46, -20], [46, 14], [24, 38], [-46, 38]],
    draw(c, o) {
      c.beginPath();
      c.ellipse(24, -2, 18, 19, 0, -1.5, 1.5);
      c.lineWidth = 17; c.strokeStyle = INK; c.stroke();
      c.lineWidth = 8; c.strokeStyle = o.color; c.stroke();
      box(c, o.color, -46, -38, 70, 76, 9);
      write(c, o.label || pick(['World’s okayest boss', 'Per my last email', 'Live laugh leave', 'Monday']), -11, 0, 58, 60, o.color === YOLK ? INK : WHITE, 18);
    },
    colors: [COBALT, TOMATO, YOLK],
  },
  bottle: {
    w: 60, h: 160, hp: 15, value: 6, material: 'glass', shards: 14,
    outline: [[-12, -76], [12, -76], [25, -22], [25, 77], [-25, 77], [-25, -22]],
    draw(c, o) {
      shape(c, o.color, (p) => {
        p.moveTo(-11, -74); p.lineTo(11, -74); p.lineTo(11, -42);
        p.quadraticCurveTo(25, -30, 25, -8); p.lineTo(25, 76); p.lineTo(-25, 76); p.lineTo(-25, -8);
        p.quadraticCurveTo(-25, -30, -11, -42);
      });
      box(c, YOLK, -13, -77, 26, 12, 3, 4);
      box(c, WHITE, -24, 8, 48, 40, 0, 3);
      disc(c, TOMATO, 0, 28, 11, 0);
      shine(c, -17, -8, 6, 14);
    },
    colors: [GREEN, '#4d2c17', SKY],
  },
  vase: {
    w: 110, h: 150, hp: 22, value: 45, material: 'ceramic', shards: 15,
    outline: [[-24, -72], [24, -72], [51, -10], [46, 30], [24, 72], [-24, 72], [-46, 30], [-51, -10]],
    draw(c, o) {
      shape(c, WHITE, (p) => {
        p.moveTo(-23, -71); p.lineTo(23, -71); p.lineTo(15, -48);
        p.bezierCurveTo(68, -30, 56, 40, 23, 71); p.lineTo(-23, 71);
        p.bezierCurveTo(-56, 40, -68, -30, -15, -48);
      });
      c.save(); c.clip();
      c.fillStyle = o.color;
      c.fillRect(-60, -34, 120, 9);
      c.fillRect(-60, 42, 120, 9);
      if (o.label) write(c, o.label, 0, 9, 80, 54, INK, 24);
      else for (let i = -2; i < 3; i++) poly(c, o.color, [[i * 22, -14], [i * 22 + 9, 9], [i * 22, 32], [i * 22 - 9, 9]], 0);
      c.restore();
    },
    colors: [COBALT, TOMATO],
  },
  clock: {
    w: 110, h: 124, hp: 40, value: 25, material: 'metal', shards: 11,
    outline: [[-44, -48], [-16, -60], [16, -60], [44, -48], [50, 10], [36, 58], [-36, 58], [-50, 10]],
    draw(c, o) {
      poly(c, INK, [[-34, 30], [-20, 42], [-34, 58], [-42, 54]], 3);
      poly(c, INK, [[34, 30], [20, 42], [34, 58], [42, 54]], 3);
      disc(c, YOLK, -27, -41, 17); disc(c, YOLK, 27, -41, 17);
      disc(c, o.color, 0, 5, 47);
      disc(c, WHITE, 0, 5, 34, 3);
      c.lineWidth = 6; c.lineCap = 'round'; c.strokeStyle = INK;
      c.beginPath(); c.moveTo(-12, -10); c.lineTo(0, 5); c.lineTo(0, -19); c.stroke();
    },
    colors: [TOMATO, SKY],
  },
  gnome: {
    w: 100, h: 170, hp: 45, value: 30, material: 'ceramic', shards: 16,
    outline: [[0, -82], [32, -22], [44, 40], [40, 80], [-40, 80], [-44, 40], [-32, -22]],
    draw(c, o) {
      box(c, INK, -38, 62, 34, 18, 8, 3); box(c, INK, 4, 62, 34, 18, 8, 3);
      shape(c, COBALT, (p) => { p.moveTo(-30, -8); p.lineTo(30, -8); p.quadraticCurveTo(46, 30, 40, 68); p.lineTo(-40, 68); p.quadraticCurveTo(-46, 30, -30, -8); });
      box(c, YOLK, -41, 38, 82, 11, 0, 3);
      disc(c, '#b98f74', 0, -16, 25);
      shape(c, WHITE, (p) => { p.moveTo(-27, -14); p.quadraticCurveTo(0, -4, 27, -14); p.quadraticCurveTo(26, 26, 0, 40); p.quadraticCurveTo(-26, 26, -27, -14); }, 4);
      disc(c, '#a4675a', 0, -12, 7, 3);
      disc(c, INK, -10, -22, 3, 0); disc(c, INK, 10, -22, 3, 0);
      shape(c, o.color, (p) => { p.moveTo(-32, -26); p.quadraticCurveTo(-14, -50, 2, -82); p.quadraticCurveTo(18, -52, 32, -26); p.quadraticCurveTo(0, -36, -32, -26); });
    },
    colors: [TOMATO],
  },
  piggy: {
    w: 130, h: 100, hp: 22, value: 60, material: 'ceramic', shards: 14, burst: 'coins',
    outline: [[-60, -14], [-40, -44], [30, -44], [60, -10], [60, 12], [36, 47], [-44, 47], [-60, 14]],
    draw(c) {
      const pig = '#a87d76';
      box(c, pig, -42, 22, 20, 25, 5); box(c, pig, 18, 22, 20, 25, 5);
      shape(c, pig, (p) => p.ellipse(-4, -2, 52, 37, 0, 0, Math.PI * 2));
      poly(c, pig, [[18, -34], [36, -46], [40, -22]]);
      box(c, '#8d615b', 42, -12, 18, 24, 8);
      disc(c, INK, 30, -9, 4, 0);
      c.fillStyle = INK; c.fillRect(-22, -32, 26, 5);
      shine(c, -38, -16, 9, 18);
    },
    colors: ['pink'],
  },
  lamp: {
    w: 130, h: 180, hp: 25, value: 35, material: 'glass', shards: 16,
    outline: [[-34, -86], [34, -86], [60, -4], [38, 86], [-38, 86], [-60, -4]],
    draw(c, o) {
      shape(c, SKY, (p) => { p.moveTo(-9, -4); p.lineTo(9, -4); p.bezierCurveTo(12, 24, 44, 40, 24, 74); p.lineTo(-24, 74); p.bezierCurveTo(-44, 40, -12, 24, -9, -4); });
      box(c, INK, -36, 72, 72, 13, 4, 2);
      poly(c, o.color, [[-33, -84], [33, -84], [59, -4], [-59, -4]]);
      c.fillStyle = WHITE; c.fillRect(-55, -20, 110, 6);
    },
    colors: [YOLK, TOMATO],
  },
  keyboard: {
    w: 210, h: 70, hp: 50, value: 40, material: 'plastic', shards: 16, outline: rect(206, 64),
    draw(c) {
      box(c, '#a89c84', -102, -31, 204, 62, 8);
      for (let r = 0; r < 3; r++) for (let k = 0; k < 11; k++) box(c, r === 1 && k === 10 ? TOMATO : WHITE, -93 + k * 17, -23 + r * 16, 13, 12, 3, 2);
    },
    colors: ['beige'],
  },
  printer: {
    w: 220, h: 170, hp: 110, value: 140, material: 'plastic', shards: 20, burst: 'paper',
    outline: [[-60, -82], [60, -82], [106, -34], [106, 80], [-106, 80], [-106, -34]],
    draw(c, o) {
      poly(c, WHITE, [[-56, -80], [56, -80], [62, -30], [-62, -30]]);
      if (o.label) write(c, o.label, 0, -57, 98, 40, INK, 22);
      box(c, '#a89c84', -104, -36, 208, 115, 12);
      box(c, INK, -74, 18, 148, 18, 4, 0);
      poly(c, WHITE, [[-62, 28], [62, 28], [68, 62], [-68, 62]], 4);
      box(c, COBALT, 30, -22, 60, 26, 4, 4);
      c.font = `900 15px ${DISPLAY}`; c.fillStyle = WHITE; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('Jam', 60, -8);
      disc(c, TOMATO, -84, -14, 7, 3);
    },
    colors: ['beige'],
  },
  tv: {
    w: 270, h: 220, hp: 130, value: 220, material: 'electric', shards: 24, burst: 'sparks', outline: rect(256, 208),
    draw(c, o) {
      box(c, INK, -96, 84, 34, 20, 4, 0); box(c, INK, 62, 84, 34, 20, 4, 0);
      box(c, o.color, -126, -102, 252, 192, 16);
      box(c, INK, -110, -86, 176, 160, 22, 0);
      box(c, o.label ? COBALT : SKY, -103, -79, 162, 146, 20, 0);
      if (o.label) write(c, o.label, -22, -6, 140, 116, WHITE, 44);
      else {
        [YOLK, WHITE, GREEN, TOMATO, COBALT].forEach((f, i) => { c.fillStyle = f; c.fillRect(-103 + i * 32.4, -60, 33, 108); });
      }
      disc(c, WHITE, 95, -56, 14, 4); disc(c, WHITE, 95, -16, 14, 4);
      c.fillStyle = INK;
      for (let i = 0; i < 5; i++) c.fillRect(80, 20 + i * 10, 30, 5);
      shine(c, -92, -66, 10, 40);
    },
    colors: ['#3b3733', '#5b3f28'],
  },
  cabinet: {
    w: 440, h: 150, hp: 260, value: 90, material: 'wood', shards: 22, density: 0.004, outline: rect(434, 144),
    draw(c) {
      box(c, '#4c5450', -217, -72, 434, 144, 2);
      box(c, '#5c6560', -203, -56, 198, 112, 1, 4); box(c, '#5c6560', 5, -56, 198, 112, 1, 4);
      c.fillStyle = INK;
      for (let i = 0; i < 4; i++) { c.fillRect(-170, -40 + i * 9, 60, 3); c.fillRect(110, -40 + i * 9, 60, 3); }
      disc(c, WHITE, -22, 0, 8, 4); disc(c, WHITE, 22, 0, 8, 4);
    },
    colors: ['yellow'],
  },
  shelf: {
    w: 10, h: 26, hp: 150, value: 20, material: 'wood', shards: 12,
    draw(c, o) { box(c, '#7a5a38', -o.w / 2 + 3, -10, o.w - 6, 20, 1);
      c.fillStyle = 'rgba(30,18,8,.4)';
      for (let x = -o.w / 2 + 8; x < o.w / 2 - 50; x += 46) { c.fillRect(x, -4, 38, 1.5); c.fillRect(x + 14, 3, 30, 1.5); } },
    colors: ['white'],
  },
  bomb: {
    w: 70, h: 80, hp: Infinity, value: 0, material: 'metal', shards: 0, density: 0.003, outline: ring(26, 14),
    draw(c) {
      box(c, INK, -9, -34, 18, 14, 3, 0);
      disc(c, INK, 0, 0, 26, 0);
      shine(c, -14, -14, 8, 12);
    },
    colors: ['black'],
  },
};

// Types that a typed grievance can be printed on, in the order they arrive.
export const TARGETS = ['tv', 'plate', 'printer', 'vase'];
export const SMALL = ['plate', 'mug', 'bottle', 'vase', 'clock', 'gnome', 'piggy', 'lamp', 'keyboard', 'plate', 'mug', 'bottle'];

export const SPRITE_SCALE = 2;

// Build the sprite and local outline for one object.
export function build(name, { label = '', width, scale = 1 } = {}) {
  const type = TYPES[name];
  const w = width || type.w, h = type.h;
  const sprite = document.createElement('canvas');
  sprite.width = Math.ceil(w * scale * SPRITE_SCALE);
  sprite.height = Math.ceil(h * scale * SPRITE_SCALE);
  const c = sprite.getContext('2d');
  c.scale(SPRITE_SCALE * scale, SPRITE_SCALE * scale);
  c.translate(w / 2, h / 2);
  type.draw(c, { label, w, color: pick(type.colors) });
  weather(c, w, h);
  const outline = type.outline || rect(w - 4, h - 4);
  const hull = convexHull(outline.map(([x, y]) => ({ x: x * scale, y: y * scale })));
  return { name, type, sprite, hull, w: w * scale, h: h * scale };
}
