// Positions in this module are in bread-local canvas units. Both the metal edge
// and the material it deposits use exactly the same pose at every path sample.
export const knifeDuration = 5200;
const settleTime = 240;
const liftTime = 380;
const toolScale = 0.64;
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => x * x * (3 - 2 * x);
const smooth = (x) => ease(clamp01(x));

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w);
  c.height = Math.ceil(h);
  return c;
}

let imprint;
function metalImprint(knife) {
  if (imprint) return imprint;
  const c = canvas(knife.width, knife.height),
    g = c.getContext('2d');
  g.drawImage(knife, 0, 0);
  const im = g.getImageData(0, 0, c.width, c.height),
    data = im.data;
  for (let y = 0; y < c.height; y++)
    for (let x = 0; x < c.width; x++) {
      const i = 4 * (y * c.width + x);
      if (!data[i + 3]) continue;
      // On this photograph the blade runs from the lower-left bolster to the
      // upper-right rounded tip. The wooden handle never deposits material.
      const along = 0.5 * (x / (c.width - 1) + 1 - y / (c.height - 1));
      const contact = smooth((along - 0.472) / 0.105) * smooth((0.981 - along) / 0.072);
      const ridge = (at, width) => Math.exp(-((along - at) ** 2) / (width * width));
      const relief =
        128 +
        27 * ridge(0.54, 0.012) -
        20 * ridge(0.552, 0.01) +
        13 * ridge(0.677, 0.009) -
        10 * ridge(0.693, 0.012) +
        21 * ridge(0.9, 0.014) -
        20 * ridge(0.916, 0.015);
      data[i] = data[i + 1] = data[i + 2] = relief;
      data[i + 3] *= contact * (0.62 - 0.31 * ridge(0.515, 0.005) - 0.23 * ridge(0.935, 0.004));
    }
  g.putImageData(im, 0, 0);
  imprint = c;
  return c;
}

const wetBlades = new WeakMap();
function loadedBlade(knife, material) {
  if (wetBlades.has(material)) return wetBlades.get(material);
  const c = canvas(knife.width, knife.height),
    g = c.getContext('2d');
  g.drawImage(knife, 0, 0);
  const im = g.getImageData(0, 0, c.width, c.height),
    data = im.data;
  const sample = canvas(96, 96),
    sg = sample.getContext('2d');
  sg.drawImage(
    material,
    material.width * 0.25,
    material.height * 0.25,
    material.width * 0.5,
    material.height * 0.5,
    0,
    0,
    96,
    96,
  );
  const tex = sg.getImageData(0, 0, 96, 96).data;
  const min = new Float32Array(96).fill(Infinity),
    max = new Float32Array(96).fill(-Infinity);
  for (let y = 0; y < c.height; y++)
    for (let x = 0; x < c.width; x++) {
      if (data[4 * (y * c.width + x) + 3] < 200) continue;
      const u = x / (c.width - 1),
        v = y / (c.height - 1),
        i = Math.min(95, Math.floor((u + 1 - v) * 48));
      min[i] = Math.min(min[i], u + v);
      max[i] = Math.max(max[i], u + v);
    }
  for (let y = 0; y < c.height; y++)
    for (let x = 0; x < c.width; x++) {
      const i = 4 * (y * c.width + x);
      if (!data[i + 3]) continue;
      const u = x / (c.width - 1),
        v = y / (c.height - 1),
        along = (u + 1 - v) / 2;
      if (along <= 0.56 || along >= 0.94) continue;
      const row = Math.floor(along * 96);
      const cross = (u + v - min[row]) / Math.max(0.002, max[row] - min[row]);
      const lip = 0.71 + 0.11 * Math.sin(along * 62) + 0.045 * Math.sin(along * 143);
      const alpha =
        0.89 *
        smooth((cross - lip) / 0.09) *
        smooth((1.02 - cross) / 0.065) *
        smooth((along - 0.56) / 0.075) *
        smooth((0.94 - along) / 0.055);
      if (!alpha) continue;
      const si =
        4 *
        (Math.min(95, Math.floor(clamp01(cross) * 95)) * 96 +
          Math.floor(((along - 0.56) / 0.38) * 95));
      for (let ch = 0; ch < 3; ch++) data[i + ch] += alpha * (tex[si + ch] - data[i + ch]);
    }
  g.putImageData(im, 0, 0);
  wetBlades.set(material, c);
  return c;
}

function poseTool(g, p, knife, draw, lift = 0) {
  g.save();
  g.translate(p.x + lift * 0.38, p.y - lift);
  g.rotate(p.angle - lift * 0.0035);
  g.scale(toolScale, toolScale * p.pressure);
  g.drawImage(draw, -knife.width * 0.72, -knife.height * 0.28);
  g.restore();
}

// Find the sweep limits from the actual projected condiment. A heart, a ring
// and a narrow baguette each get a different set of strokes.
function materialRows(tile, w, h) {
  const tw = tile.width,
    th = tile.height,
    a = tile.getContext('2d').getImageData(0, 0, tw, th).data;
  const rows = [];
  let first = Infinity,
    last = -Infinity;
  for (let y = 0; y < th; y++) {
    let l = tw,
      r = -1;
    for (let x = 0; x < tw; x++)
      if (a[(y * tw + x) * 4 + 3] > 24) {
        l = Math.min(l, x);
        r = x;
      }
    if (r < l) continue;
    const py = ((y + 0.5) * h) / th;
    rows.push({ y: py, l: (l * w) / tw, r: ((r + 1) * w) / tw });
    first = Math.min(first, py);
    last = py;
  }
  const count = Math.max(2, Math.ceil((last - first) / 77)),
    band = (last - first) / count;
  return Array.from({ length: count }, (_, j) => {
    const y = first + band * (j + 0.5);
    const nearby = rows.filter((r) => Math.abs(r.y - y) <= band * 0.58);
    return {
      y,
      l: Math.min(...nearby.map((r) => r.l)) + 2,
      r: Math.max(...nearby.map((r) => r.r)) - 2,
    };
  });
}

function sampleRoute(tile, w, h, from) {
  const rows = materialRows(tile, w, h);
  if (from.y > (rows[0].y + rows.at(-1).y) / 2) rows.reverse();
  let right = from.x < (rows[0].l + rows[0].r) / 2;
  const raw = [from];
  function cubic(b, c, end) {
    const a = raw.at(-1);
    const length =
      Math.hypot(b.x - a.x, b.y - a.y) +
      Math.hypot(c.x - b.x, c.y - b.y) +
      Math.hypot(end.x - c.x, end.y - c.y);
    const steps = Math.max(2, Math.ceil(length / 3));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps,
        s = 1 - t;
      raw.push({
        x: s * s * s * a.x + 3 * s * s * t * b.x + 3 * s * t * t * c.x + t * t * t * end.x,
        y: s * s * s * a.y + 3 * s * s * t * b.y + 3 * s * t * t * c.y + t * t * t * end.y,
      });
    }
  }
  for (const [rowIndex, row] of rows.entries()) {
    const start = { x: right ? row.l : row.r, y: row.y };
    const end = { x: right ? row.r : row.l, y: row.y + 3 * Math.sin(rowIndex + 1) };
    const prev = raw.at(-1),
      dir = right ? 1 : -1,
      dx = end.x - start.x;
    if (rowIndex === 0) {
      cubic(
        { x: prev.x + (start.x - prev.x) * 0.37, y: prev.y },
        { x: start.x - dir * 4, y: start.y },
        start,
      );
    } else {
      cubic({ x: prev.x - dir * 15, y: prev.y }, { x: start.x - dir * 15, y: start.y }, start);
    }
    cubic(
      { x: start.x + dx * 0.32, y: start.y - 23 + 7 * Math.sin(rowIndex * 2.2) },
      { x: start.x + dx * 0.74, y: end.y + 15 + 5 * Math.cos(rowIndex * 1.8) },
      end,
    );
    right = !right;
  }
  // Resample by length for even hand speed, including across the return turns.
  const points = [raw[0]];
  let remaining = 2.2;
  for (let i = 1; i < raw.length; i++) {
    const a = raw[i - 1],
      b = raw[i],
      dx = b.x - a.x,
      dy = b.y - a.y,
      len = Math.hypot(dx, dy);
    if (!len) continue;
    let d = remaining;
    for (; d <= len; d += 2.2) points.push({ x: a.x + (dx * d) / len, y: a.y + (dy * d) / len });
    remaining = d - len;
  }
  points.push(raw.at(-1));
  return points.map((p, i) => {
    const before = points[Math.max(0, i - 8)],
      after = points[Math.min(points.length - 1, i + 8)];
    const lean = Math.tanh((after.x - before.x) / 18);
    return {
      ...p,
      angle: -1.23 + 0.17 * lean + 0.028 * Math.sin(i * 0.021),
      pressure: 0.98 + 0.035 * Math.sin(i * 0.016),
    };
  });
}

export class KnifeSpread {
  constructor(tile, knife, material, from, left, top, w, h) {
    this.tile = tile;
    this.knife = knife;
    this.left = left;
    this.top = top;
    this.w = w;
    this.h = h;
    this.route = sampleRoute(tile, w, h, { x: from.x - left, y: from.y - top });
    this.imprint = metalImprint(knife);
    this.loadedBlade = loadedBlade(knife, material);
  }
  newTrace() {
    return { mask: canvas(this.w, this.h), color: canvas(this.w, this.h), cursor: 0 };
  }
  advance(trace, index) {
    const g = trace.mask.getContext('2d');
    for (let i = trace.cursor; i <= index; i++) {
      const p = this.route[i];
      // The belly lands first. More of the edge picks up the initial dab
      // as the knife settles flat through the first few centimetres.
      if (i < 30) {
        g.save();
        g.beginPath();
        g.arc(p.x, p.y, 5 + 68 * ease(i / 30), 0, Math.PI * 2);
        g.clip();
      }
      poseTool(g, p, this.knife, this.imprint);
      if (i < 30) g.restore();
    }
    trace.cursor = index + 1;
    const color = trace.color.getContext('2d');
    color.globalCompositeOperation = 'source-over';
    color.clearRect(0, 0, this.w + 1, this.h + 1);
    color.drawImage(this.tile, 0, 0, this.w, this.h);
    color.globalCompositeOperation = 'soft-light';
    color.drawImage(trace.mask, 0, 0);
    color.globalCompositeOperation = 'destination-in';
    color.drawImage(this.tile, 0, 0, this.w, this.h);
    color.drawImage(trace.mask, 0, 0);
    return trace.color;
  }
  draw(g, motion) {
    if (!motion) {
      if (!this.finished) this.finished = this.advance(this.newTrace(), this.route.length - 1);
      g.drawImage(this.finished, this.left, this.top);
      return;
    }
    const elapsed = motion.elapsed ?? performance.now() - motion.start;
    const phase = clamp01((elapsed - settleTime) / (knifeDuration - settleTime - liftTime));
    // Nearly constant speed through the central sweeps, softer pickup and release.
    const travel = phase * 0.64 + ease(phase) * 0.36;
    const index = Math.round(travel * (this.route.length - 1));
    const trace = (motion.trace ||= this.newTrace());
    if (elapsed >= settleTime && trace.cursor <= index) this.advance(trace, index);
    if (trace.cursor) g.drawImage(trace.color, this.left, this.top);
    const inAir =
      1 - smooth(elapsed / settleTime) + smooth((elapsed - knifeDuration + liftTime) / liftTime);
    motion.tool = {
      image: this.loadedBlade,
      ...this.route[index],
      x: this.route[index].x + this.left,
      y: this.route[index].y + this.top,
      lift: inAir * 16,
      alpha: smooth(elapsed / 110) * (1 - smooth((elapsed - knifeDuration + 200) / 200)),
    };
    if (trace.cursor === this.route.length) this.finished = trace.color;
  }
}

export function drawMovingKnife(g, knife, tool) {
  if (!knife || !tool || tool.alpha <= 0) return;
  g.save();
  g.globalAlpha = tool.alpha;
  g.shadowColor = 'rgba(68,42,23,.30)';
  g.shadowBlur = 2 + tool.lift * 0.35;
  g.shadowOffsetX = 1 + tool.lift * 0.16;
  g.shadowOffsetY = 2 + tool.lift * 0.45;
  poseTool(g, tool, knife, tool.image, tool.lift);
  g.restore();
}
