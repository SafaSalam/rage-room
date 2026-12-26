// The physics world: stocking, striking, breaking, sweeping.
import { area, bounds, centroid, distance, fracture } from './geometry.js';
import { SMALL, TARGETS, TYPES, build } from './objects.js';

const { Engine, Composite, Body, Bodies, Constraint, Events, Vertices, Sleeping } = window.Matter;

const MAX_PIECES = 200;
const MAX_SPEED = 42;
const LANDING = { ceramic: 9, glass: 7.5, metal: 15, plastic: 14, electric: 15, wood: 18 };
const TARGET_SCALE = { tv: 1.25, printer: 1.25, plate: 1.9, vase: 1.6 };

export const WEAPONS = {
  bat: { radius: 34, damage: 45, push: 19 },
  hammer: { radius: 26, damage: 130, push: 9 },
  hands: {},
  spray: {},
  bomb: { radius: 330, damage: 320, push: 34 },
};

const rand = (a, b) => a + Math.random() * (b - a);
const shuffle = (list) => list.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);

export class Room {
  // events: smash(piece, x, y), hit(piece, x, y, force), miss(x, y), explode(x, y), poof(piece)
  constructor(events) {
    this.events = events;
    this.engine = Engine.create({ enableSleeping: true });
    this.world = this.engine.world;
    this.clock = 0;
    this.pending = 0;
    this.targetIndex = 0;
    this.broken = [];
    Events.on(this.engine, 'collisionStart', (e) => this.collide(e.pairs));
  }

  get bodies() {
    return this.world.bodies.filter((b) => b.piece);
  }

  get intact() {
    return this.bodies.filter((b) => b.piece.generation === 0 && b.piece.name !== 'shelf' && b.piece.name !== 'bomb').length;
  }

  // World units: 900 tall in landscape, 900 wide in portrait.
  layout(aspect) {
    this.aspect = aspect;
    this.portrait = aspect < 0.95;
    this.W = this.portrait ? 900 : Math.min(2600, 900 * aspect);
    this.H = this.portrait ? 900 / aspect : 900;
    this.floor = this.H - 80;
    const { W, H, floor } = this;
    this.shelves = [];
    if (this.portrait) {
      for (let y = floor - 420; y > 430; y -= 270) this.shelves.push([40, y, W / 2 - 60], [W / 2 + 20, y, W / 2 - 60]);
      const top = this.shelves.length ? this.shelves[this.shelves.length - 1][1] : floor - 200;
      this.sign = { x: W / 2, y: 40 + (top - 210) / 2, w: W - 120, h: top - 210 };
    } else {
      const side = W * 0.31;
      this.shelves.push([50, 340, side - 50], [50, 590, side - 50], [W - side, 300, side - 50], [W - side, 560, side - 50]);
      this.sign = { x: W / 2, y: 220, w: W - side * 2 - 90, h: 330 };
    }
    this.stock();
  }

  stock() {
    this.release();
    Composite.clear(this.world, false);
    const { W, H, floor } = this, solid = { isStatic: true, friction: 0.7 };
    this.rightWall = Bodies.rectangle(W + 150, H / 2 - 1000, 300, H + 3000, solid);
    Composite.add(this.world, [
      Bodies.rectangle(W / 2, floor + 200, W * 4, 400, solid),
      Bodies.rectangle(-150, H / 2 - 1000, 300, H + 3000, solid),
      this.rightWall,
    ]);
    let bag = [];
    const next = () => (bag.length ? bag : (bag = shuffle(SMALL))).pop();
    const row = (x, end, top) => {
      for (let tries = 0; tries < 20; tries++) {
        const name = next();
        if (x + TYPES[name].w > end) continue;
        this.place(name, x + TYPES[name].w / 2, top);
        x += TYPES[name].w + rand(8, 30);
      }
    };
    for (const [x, y, width] of this.shelves) {
      this.place('shelf', x + width / 2, y + 26, { width, isStatic: true });
      row(x + 8, x + width - 8, y);
    }
    const mid = W / 2;
    this.place('cabinet', mid, floor);
    this.place('tv', mid - 60, floor - 146);
    this.place(Math.random() < 0.5 ? 'vase' : 'lamp', mid + 145, floor - 146);
    if (this.portrait) {
      row(20, mid - 230, floor);
      row(mid + 230, W - 20, floor);
    } else {
      this.place('printer', mid - 350, floor);
      row(40, mid - 480, floor);
      row(mid + 240, W - 40, floor);
    }
    this.calmUntil = this.clock + 900;
  }

  // Stand an object with its base on y = top.
  place(name, x, top, { isStatic = false, ...options } = {}) {
    const built = build(name, options);
    const base = bounds(built.hull).y1;
    return this.add({ ...built, poly: built.hull, hp: built.type.hp, generation: 0 }, x, top - base, 0, { isStatic });
  }

  // x, y is where the sprite's centre goes.
  add(piece, x, y, angle = 0, options = {}) {
    const c = centroid(piece.poly);
    piece.c = c;
    piece.area = area(piece.poly);
    piece.born = this.clock;
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const tiny = piece.generation > 0 && piece.area < 700;
    const body = Body.create({
      position: { x: x + c.x * cos - c.y * sin, y: y + c.x * sin + c.y * cos },
      vertices: Vertices.clockwiseSort(piece.poly.map((p) => ({ ...p }))),
      density: piece.type.density || 0.001,
      friction: 0.5,
      frictionAir: 0.008,
      restitution: piece.generation ? 0.25 : 0.1,
      // Tiny shards only touch the room and whole objects, not each other.
      collisionFilter: tiny ? { category: 2, mask: 1 } : { category: 1, mask: 3 },
      ...options,
    });
    if (angle) Body.setAngle(body, angle);
    body.piece = piece;
    Composite.add(this.world, body);
    return body;
  }

  deliver(label) {
    const name = TARGETS[this.targetIndex++ % TARGETS.length];
    const x = this.W / 2 + rand(-90, 90);
    const body = this.place(name, x, -20, { label, scale: TARGET_SCALE[name] });
    // It has to survive its own landing.
    body.piece.hp *= 1.5;
    body.piece.safeUntil = this.clock + 2600;
    this.wake();
    return body;
  }

  local(body, x, y) {
    const cos = Math.cos(-body.angle), sin = Math.sin(-body.angle);
    const dx = x - body.position.x, dy = y - body.position.y, { c } = body.piece;
    return { x: dx * cos - dy * sin + c.x, y: dx * sin + dy * cos + c.y };
  }

  // Everything within reach of a point, with the point in its own coordinates.
  under(x, y, reach) {
    return this.bodies
      .filter(({ bounds: b }) => x > b.min.x - reach && x < b.max.x + reach && y > b.min.y - reach && y < b.max.y + reach)
      .map((body) => ({ piece: body.piece, at: this.local(body, x, y) }));
  }

  // A blow at (x, y). Returns whether it touched anything.
  strike(x, y, { radius, damage, push }, dx = 0, dy = 0, radial = false) {
    let touched = false;
    this.wake();
    for (const body of this.bodies) {
      const d = distance(body.vertices, { x, y });
      if (d > radius) continue;
      touched = true;
      const falloff = radial ? 1 - (d / radius) * 0.8 : 1;
      const kick = push * falloff * Math.min(1, Math.sqrt(14 / body.mass));
      let kx = dx, ky = dy;
      if (radial) {
        const ox = body.position.x - x, oy = body.position.y - y - 40, len = Math.hypot(ox, oy) || 1;
        kx = ox / len;
        ky = oy / len;
      }
      const v = { x: body.velocity.x + kx * kick, y: body.velocity.y + ky * kick };
      if (!body.isStatic) {
        Body.setVelocity(body, v);
        Body.setAngularVelocity(body, body.angularVelocity + rand(-0.012, 0.012) * kick);
      }
      this.hurt(body, damage * falloff, x, y);
    }
    return touched;
  }

  hurt(body, damage, x, y) {
    const { piece } = body;
    if (piece.dead || piece.name === 'bomb') return;
    if (piece.generation > 0) {
      // Big shards can be broken once more.
      if (piece.generation < 2 && piece.area > 2600 && damage > 40) this.queue(body, x, y);
      return;
    }
    piece.hp -= damage;
    if (piece.hp <= 0) this.queue(body, x, y);
    else this.events.hit(piece, x, y, Math.min(1, damage / 60), this.local(body, x, y));
  }

  // Breaking changes the world, so it waits until the physics step is over.
  queue(body, x, y) {
    body.piece.dead = true;
    this.broken.push({ body, x, y });
  }

  collide(pairs) {
    if (this.sweeping || this.clock < this.calmUntil) return;
    for (const { bodyA, bodyB, collision } of pairs) {
      const speed = Math.hypot(bodyA.velocity.x - bodyB.velocity.x, bodyA.velocity.y - bodyB.velocity.y);
      if (speed < 5) continue;
      const at = collision.supports[0] || bodyA.position;
      for (const [body, other] of [[bodyA, bodyB], [bodyB, bodyA]]) {
        const { piece } = body;
        if (!piece || piece.generation || piece.safeUntil > this.clock) continue;
        // Light things do little to heavy ones.
        const weight = other.isStatic ? 1 : Math.min(1.6, Math.sqrt(other.mass / body.mass));
        const over = speed * weight - LANDING[piece.type.material];
        if (over > 0) this.hurt(body, over * 7 + 8, at.x, at.y);
      }
    }
  }

  shatter({ body, x, y }) {
    if (!this.world.bodies.includes(body)) return;
    const { piece } = body;
    if (this.held?.bodyB === body) this.release();
    Composite.remove(this.world, body);
    const count = piece.generation ? 4 : piece.type.shards;
    const cells = fracture(piece.poly, this.local(body, x, y), count);
    const cos = Math.cos(body.angle), sin = Math.sin(body.angle);
    const ox = body.position.x - (piece.c.x * cos - piece.c.y * sin);
    const oy = body.position.y - (piece.c.x * sin + piece.c.y * cos);
    for (const poly of cells) {
      if (area(poly) < 45) continue;
      const shard = this.add({ ...piece, poly, generation: piece.generation + 1, dead: false, image: null }, ox, oy, body.angle);
      const dx = shard.position.x - x, dy = shard.position.y - y, len = Math.hypot(dx, dy) || 1;
      const burst = rand(2, 7);
      Body.setVelocity(shard, {
        x: body.velocity.x * rand(0.5, 1) + (dx / len) * burst,
        y: body.velocity.y * rand(0.5, 1) + (dy / len) * burst - rand(0, 3),
      });
      Body.setAngularVelocity(shard, rand(-0.18, 0.18));
    }
    if (!piece.generation) this.events.smash(piece, x, y);
    this.wake();
  }

  wake() {
    for (const b of this.world.bodies) if (b.isSleeping) Sleeping.set(b, false);
  }

  grab(x, y) {
    const near = this.bodies
      .filter((b) => !b.isStatic)
      .map((body) => ({ body, d: distance(body.vertices, { x, y }) }))
      .filter((o) => o.d < 28)
      .sort((a, b) => a.d - b.d || b.body.mass - a.body.mass)[0];
    if (!near) return false;
    const { body } = near;
    this.wake();
    this.held = Constraint.create({
      pointA: { x, y },
      bodyB: body,
      pointB: near.d ? { x: 0, y: 0 } : { x: x - body.position.x, y: y - body.position.y },
      length: 0.01,
      stiffness: 0.16,
      damping: 0.1,
    });
    Composite.add(this.world, this.held);
    return true;
  }

  drag(x, y) {
    if (!this.held) return;
    this.held.pointA = { x, y };
    this.wake();
  }

  release() {
    if (this.held) Composite.remove(this.world, this.held);
    this.held = null;
  }

  plant(x, y) {
    if (this.bodies.filter((b) => b.piece.name === 'bomb').length >= 5) return false;
    const body = this.place('bomb', x, y + 26);
    body.piece.fuse = this.clock + 1400;
    this.wake();
    return true;
  }

  explode(body, power) {
    Composite.remove(this.world, body);
    if (this.held?.bodyB === body) this.release();
    const { x, y } = body.position;
    this.strike(x, y, { ...WEAPONS.bomb, damage: WEAPONS.bomb.damage * power }, 0, 0, true);
    this.events.explode(x, y);
  }

  startSweep() {
    this.release();
    for (const b of this.bodies) if (b.piece.name === 'bomb') Composite.remove(this.world, b);
    this.sweeping = { x: -160 };
    this.wake();
    Composite.remove(this.world, this.rightWall);
  }

  // Returns true once the broom has crossed the room.
  sweep(dt) {
    const s = this.sweeping;
    s.x += dt * ((this.W + 500) / 2800);
    for (const b of this.bodies) {
      if (b.isStatic) continue;
      if (b.position.x < s.x) {
        Body.setPosition(b, { x: s.x + rand(0, 12), y: b.position.y });
        Body.setVelocity(b, { x: 9, y: b.velocity.y });
      }
      if (b.position.x > this.W + 160) Composite.remove(this.world, b);
    }
    this.wake();
    if (s.x < this.W + 300) return false;
    this.sweeping = null;
    Composite.add(this.world, this.rightWall);
    return true;
  }

  step(dt, timeScale, power) {
    this.pending = Math.min(this.pending + dt, 60);
    const size = 1000 / 60;
    while (this.pending >= size) {
      this.pending -= size;
      this.clock += size * timeScale;
      this.engine.timing.timeScale = timeScale;
      for (const b of this.world.bodies) {
        const speed = Math.hypot(b.velocity.x, b.velocity.y);
        if (speed > MAX_SPEED) Body.setVelocity(b, { x: (b.velocity.x * MAX_SPEED) / speed, y: (b.velocity.y * MAX_SPEED) / speed });
      }
      Engine.update(this.engine, size);
      for (const b of this.bodies) if (b.piece.fuse < this.clock) this.explode(b, power);
      const broken = this.broken;
      this.broken = [];
      broken.forEach((b) => this.shatter(b));
    }
    const shards = this.bodies.filter((b) => b.piece.generation > 0);
    for (const b of shards.slice(0, Math.max(0, shards.length - MAX_PIECES))) {
      Composite.remove(this.world, b);
      this.events.poof(b);
    }
  }
}
