// Pure polygon maths. Polygons are arrays of {x, y} and are always convex.

export function area(poly) {
  let sum = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) / 2;
}

export function centroid(poly) {
  let x = 0, y = 0, sum = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const cross = a.x * b.y - b.x * a.y;
    sum += cross;
    x += (a.x + b.x) * cross;
    y += (a.y + b.y) * cross;
  }
  return { x: x / (3 * sum), y: y / (3 * sum) };
}

export function bounds(poly) {
  const xs = poly.map((p) => p.x), ys = poly.map((p) => p.y);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

export function convexHull(points) {
  const pts = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  const turn = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const half = (list) => {
    const out = [];
    for (const p of list) {
      while (out.length > 1 && turn(out[out.length - 2], out[out.length - 1], p) <= 0) out.pop();
      out.push(p);
    }
    out.pop();
    return out;
  };
  return [...half(pts), ...half(pts.reverse())];
}

// Keep the part of the polygon where n . p <= d.
export function clip(poly, nx, ny, d) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const da = a.x * nx + a.y * ny - d, db = b.x * nx + b.y * ny - d;
    if (da <= 0) out.push(a);
    if (da * db < 0) {
      const t = da / (da - db);
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
  }
  return out;
}

// Distance from a point to a convex polygon; 0 when the point is inside.
export function distance(poly, p) {
  let best = Infinity, pos = 0, neg = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const ex = b.x - a.x, ey = b.y - a.y;
    const cross = ex * (p.y - a.y) - ey * (p.x - a.x);
    if (cross > 0) pos++;
    if (cross < 0) neg++;
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * ex + (p.y - a.y) * ey) / (ex * ex + ey * ey || 1)));
    best = Math.min(best, Math.hypot(a.x + ex * t - p.x, a.y + ey * t - p.y));
  }
  return pos && neg ? best : 0;
}

// Break a polygon into Voronoi cells. Seeds crowd around the impact, so
// pieces are small where the blow landed and large further away.
export function fracture(poly, impact, count, random = Math.random) {
  const b = bounds(poly), w = b.x1 - b.x0, h = b.y1 - b.y0;
  const seeds = [];
  for (let i = 0; i < count; i++) {
    if (i % 2) {
      const angle = random() * Math.PI * 2, r = random() * 0.3;
      seeds.push({ x: impact.x + Math.cos(angle) * r * w, y: impact.y + Math.sin(angle) * r * h });
    } else {
      seeds.push({ x: b.x0 + random() * w, y: b.y0 + random() * h });
    }
  }
  const cells = [];
  for (const s of seeds) {
    let cell = poly;
    for (const o of seeds) {
      if (o === s || cell.length < 3) continue;
      const nx = o.x - s.x, ny = o.y - s.y;
      cell = clip(cell, nx, ny, (o.x * o.x + o.y * o.y - s.x * s.x - s.y * s.y) / 2);
    }
    if (cell.length >= 3 && area(cell) > 1) cells.push(cell);
  }
  return cells;
}
