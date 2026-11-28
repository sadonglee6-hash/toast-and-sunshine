import { KnifeSpread, knifeDuration, drawMovingKnife } from './knife.mjs';
export { knifeDuration };
import { breads, spreads, toppings, seasonings, plates, drinks, props } from './catalog.mjs';
export const W = 768,
  H = 640,
  TW = 600,
  TH = 500;
const TAU = Math.PI * 2,
  rad = (d) => (d * Math.PI) / 180;
export const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const imgCache = new Map(),
  ready = new Set(),
  brushes = new Map();
let onAsset = () => {};
export function watchAssets(fn) {
  onAsset = fn;
}
export function imageAt(path) {
  if (!path) return null;
  if (!imgCache.has(path)) {
    const im = new Image();
    imgCache.set(path, im);
    im.onload = () => {
      ready.add(path);
      onAsset();
    };
    im.src = fileURL(path);
  }
  return ready.has(path) ? imgCache.get(path) : null;
}
const localURLs = new Map();
export function fileURL(path) {
  const packed = globalThis.TOAST_FILES?.[path];
  if (!packed) return path;
  if (!localURLs.has(path)) {
    const bytes = Uint8Array.from(atob(packed), (c) => c.charCodeAt(0));
    localURLs.set(path, URL.createObjectURL(new Blob([bytes], { type: 'image/webp' })));
  }
  return localURLs.get(path);
}
export function loadImages(paths) {
  return Promise.all(
    [...new Set(paths)].map((p) => {
      if (imageAt(p)) return Promise.resolve();
      const im = imgCache.get(p);
      return im
        .decode()
        .then(() => ready.add(p))
        .catch(() => {});
    }),
  );
}
const buffer = (w, h, d = 1) => {
  const c = document.createElement('canvas');
  c.width = w * d;
  c.height = h * d;
  const g = c.getContext('2d');
  g.scale(d, d);
  g.imageSmoothingQuality = 'high';
  return [c, g];
};
function fit(im, w, h) {
  const k = Math.min(w / im.width, h / im.height);
  return [im.width * k, im.height * k];
}
function sprite(g, path, x, y, w, h, angle = 0, shadow = false, flip = false) {
  const im = imageAt(path);
  if (!im) return;
  const [a, b] = fit(im, w, h);
  g.save();
  g.translate(x, y);
  g.rotate(rad(angle));
  if (flip) g.scale(-1, 1);
  if (shadow) {
    g.shadowColor = 'rgba(80,44,17,.22)';
    g.shadowBlur = 4;
    g.shadowOffsetY = 3;
  }
  g.drawImage(im, -a / 2, -b / 2, a, b);
  g.restore();
}
function brush(id) {
  if (brushes.has(id)) return brushes.get(id);
  const im = imageAt(spreads[id]?.image);
  if (!im) return null;
  const tile = 139,
    [c, g] = buffer(tile * 2, tile * 2);
  const sw = im.width * 0.52,
    sh = im.height * 0.5;
  for (let y = 0; y < 2; y++)
    for (let x = 0; x < 2; x++) {
      g.save();
      g.translate(x ? tile * 2 : 0, y ? tile * 2 : 0);
      g.scale(x ? -1 : 1, y ? -1 : 1);
      g.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, 0, 0, tile, tile);
      g.restore();
    }
  brushes.set(id, c);
  return c;
}
const coatCache = new WeakMap();
const viscosity = {
  honey: 0.78,
  butter: 0.87,
  'strawberry-jam': 0.95,
  'blueberry-jam': 0.94,
  pesto: 0.96,
  chocolate: 0.98,
};
function drawSpread(g, s) {
  const tile = brush(s.id);
  if (!tile || !s.points.length) return;
  const melt =
    s.id === 'butter' && s.warm
      ? Math.round(clamp((Date.now() - s.created) / 2100, 0, 1) * 20) / 20
      : 0;
  const density = g.getTransform().a,
    previous = coatCache.get(s);
  if (
    previous &&
    previous.count === s.points.length &&
    previous.density === density &&
    previous.melt === melt
  ) {
    g.save();
    g.globalAlpha = previous.opacity;
    g.drawImage(previous.coat, previous.x0, previous.y0, previous.w, previous.h);
    g.restore();
    return;
  }
  const width = (s.width || 48) * (1 + 0.09 * melt),
    opacity = (viscosity[s.id] ?? 0.98) * (1 - 0.26 * melt);
  const pattern = g.createPattern(tile, 'repeat'),
    matrix = new DOMMatrix().translate(s.seed * 63, s.seed * 37).rotate(s.seed * 33);
  pattern.setTransform(matrix);
  const pts = s.points;
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.fillStyle = pattern;
  g.strokeStyle = pattern;
  g.globalAlpha = opacity;
  // A continuous impression of the photographed spread under a variable-width knife path.
  // Isolate the coat before compositing to keep translucent spreads even at stroke overlaps.
  const pad = width * 0.65,
    xs = pts.map((p) => p.x),
    ys = pts.map((p) => p.y);
  const x0 = Math.floor(xs.reduce((a, v) => Math.min(a, v), Infinity) - pad),
    y0 = Math.floor(ys.reduce((a, v) => Math.min(a, v), Infinity) - pad);
  const w = Math.ceil(xs.reduce((a, v) => Math.max(a, v), -Infinity) + pad - x0),
    h = Math.ceil(ys.reduce((a, v) => Math.max(a, v), -Infinity) + pad - y0);
  const [coat, cg] = buffer(w, h, density);
  cg.translate(-x0, -y0);
  cg.lineCap = 'round';
  cg.lineJoin = 'round';
  cg.strokeStyle = pattern;
  cg.fillStyle = pattern;
  const rails = [[], [], []];
  let length = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i],
      prev = pts[Math.max(0, i - 1)],
      next = pts[Math.min(pts.length - 1, i + 1)];
    length += Math.hypot(p.x - prev.x, p.y - prev.y);
    const diameter =
      width *
      (0.9 +
        0.07 * Math.sin(length * 0.065 + s.seed) +
        0.055 * Math.sin(length * 0.126 + s.seed) +
        0.07 * (p.p || 0.5));
    if (!i) {
      cg.beginPath();
      cg.ellipse(p.x, p.y, diameter * 0.51, diameter * 0.43, s.seed, 0, TAU);
      cg.fill();
    } else {
      cg.lineWidth = diameter;
      cg.beginPath();
      cg.moveTo(prev.x, prev.y);
      cg.lineTo(p.x, p.y);
      cg.stroke();
    }
    const angle = Math.atan2(next.y - prev.y, next.x - prev.x);
    rails.forEach((rail, j) => {
      const off = diameter * ((j - 1) * 0.23 + 0.06 * Math.sin(length * 0.049 + j + s.seed));
      rail.push({ x: p.x - Math.sin(angle) * off, y: p.y + Math.cos(angle) * off });
    });
  }
  rails.forEach((rail, j) => {
    if (rail.length < 3) return;
    cg.beginPath();
    cg.moveTo(rail[0].x, rail[0].y);
    for (let i = 1; i < rail.length - 1; i++)
      cg.quadraticCurveTo(
        rail[i].x,
        rail[i].y,
        (rail[i].x + rail[i + 1].x) / 2,
        (rail[i].y + rail[i + 1].y) / 2,
      );
    cg.strokeStyle = j === 1 ? 'rgba(86,56,21,.075)' : 'rgba(255,251,228,.22)';
    cg.lineWidth = j === 1 ? 0.9 : 1.3;
    cg.stroke();
  });
  coatCache.set(s, { count: pts.length, density, melt, opacity, coat, x0, y0, w, h });
  g.drawImage(coat, x0, y0, w, h);
  g.restore();
}
function drizzle(g, s) {
  if (!s.points.length) return;
  const honey = s.id === 'honey-drizzle';
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(s.points[0].x, s.points[0].y);
  for (const p of s.points) g.lineTo(p.x, p.y);
  g.lineTo(s.points.at(-1).x + 0.1, s.points.at(-1).y);
  const tex = brush(honey ? 'honey' : 'chocolate');
  g.strokeStyle = tex ? g.createPattern(tex, 'repeat') : honey ? '#bf7c20' : '#513022';
  g.lineWidth = honey ? 7 : 8;
  g.shadowColor = '#57362755';
  g.shadowBlur = 2;
  g.shadowOffsetY = 1.4;
  g.stroke();
  g.shadowColor = 'transparent';
  g.translate(-0.55, -1.1);
  g.strokeStyle = honey ? '#f7c258' : '#99694f';
  g.lineWidth = 1.7;
  g.stroke();
  g.restore();
}
function sprinkle(g, s, progress = 1) {
  if (s.id.endsWith('drizzle')) {
    drizzle(g, s);
    return;
  }
  const path = seasonings[s.id]?.image,
    im = imageAt(path);
  if (!im) return;
  for (const p of s.points) {
    const q = p.size;
    g.save();
    g.translate(p.x, p.y - (1 - progress) * 18);
    g.rotate(p.a);
    g.globalAlpha = 0.6 + 0.4 * progress;
    // Sample the seasoning photo at an individual grain, inside its opaque core.
    const sw = Math.max(4, im.width * 0.18),
      sh = Math.max(4, im.height * 0.18),
      cx = im.width * (0.36 + 0.24 * p.u),
      cy = im.height * (0.37 + 0.23 * p.v);
    g.beginPath();
    g.ellipse(0, 0, q, q * (0.44 + 0.4 * p.u), 0, 0, TAU);
    g.clip();
    g.drawImage(im, cx, cy, sw, sh, -q, -q, q * 2, q * 2);
    g.restore();
  }
}
export const breadPath = (r) =>
  r.baked
    ? 'assets/art/toasted-breads/' + r.bread + '-' + r.baked + '.webp'
    : breads[r.bread].image;
const variants = new Set(['strawberry', 'mint', 'salmon', 'avocado']);
export const toppingPath = (t) =>
  t.variant && variants.has(t.id)
    ? 'assets/art/toppings/' + t.id + '-alt.webp'
    : toppings[t.id].image;
function breadOn(g, r, inset = 1) {
  sprite(g, breadPath(r), TW / 2, TH / 2 + (inset < 1 ? -3 : 0), 412 * inset, 364 * inset);
}
export const coatPath = (id) => 'assets/art/coats/' + id + '.webp';
export const surfacePath = (bread) => 'assets/art/surfaces/' + bread + '.webp';
const imagePixels = new WeakMap();
const projectedCoats = new Map();
function pixels(im) {
  if (!imagePixels.has(im)) {
    const [, g] = buffer(im.width, im.height);
    g.drawImage(im, 0, 0);
    imagePixels.set(im, g.getImageData(0, 0, im.width, im.height).data);
  }
  return imagePixels.get(im);
}
// The red/green coordinates follow each photographed bread's cut face. Alpha
// excludes the crust, the lower lip and internal holes while retaining crumb texture.
function projectedCoat(bread, coat) {
  const accent = coat.accent || 0,
    key = [bread, coat.id, accent].join('/');
  if (projectedCoats.has(key)) return projectedCoats.get(key);
  const surface = imageAt(surfacePath(bread)),
    material = imageAt(coatPath(coat.id));
  if (!surface || !material) return null;
  const map = pixels(surface),
    tex = pixels(material),
    w = surface.width,
    h = surface.height;
  const [tile, g] = buffer(w, h),
    out = g.createImageData(w, h),
    data = out.data;
  const transparency =
    {
      honey: 0.69,
      butter: 0.81,
      'garlic-butter': 0.86,
      'strawberry-jam': 0.95,
      'blueberry-jam': 0.95,
    }[coat.id] || 0.99;
  for (let i = 0; i < map.length; i += 4) {
    if (!map[i + 3]) continue;
    let u = map[i] / 255,
      v = map[i + 1] / 255;
    if (accent) {
      u = (u - (accent % 2 ? 0.12 : 0.25)) / 0.66;
      v = (v - (accent % 2 ? 0.13 : 0.2)) / 0.67;
    }
    if (u < 0 || v < 0 || u > 1 || v > 1) continue;
    const x = Math.round(u * (material.width - 1)),
      y = Math.round(v * (material.height - 1)),
      src = (y * material.width + x) * 4;
    const crumb = map[i + 2] / 255;
    for (let c = 0; c < 3; c++) data[i + c] = tex[src + c] * (0.96 + 0.04 * crumb);
    data[i + 3] = tex[src + 3] * (map[i + 3] / 255) * transparency * (0.88 + 0.12 * crumb);
  }
  g.putImageData(out, 0, 0);
  if (projectedCoats.size > 36) projectedCoats.delete(projectedCoats.keys().next().value);
  projectedCoats.set(key, tile);
  return tile;
}
export const spreadDuration = 1450;
function spreadPasses(origin, w, h) {
  const top = TH / 2 - h * 0.48,
    left = TW / 2 - w * 0.51;
  const startAtBottom = origin.y > TH / 2,
    firstRight = origin.x < TW / 2;
  const route = [origin];
  for (let row = 0; row < 5; row++) {
    const acrossRight = row % 2 ? !firstRight : firstRight;
    const y = top + (startAtBottom ? 4 - row : row) * h * 0.2 + h * 0.06;
    for (let j = 0; j <= 12; j++) {
      const t = j / 12,
        x = left + (acrossRight ? t : 1 - t) * w * 1.02;
      route.push({ x, y: y + h * (0.06 * Math.sin(t * Math.PI + 0.45 * row) - 0.035 * t) });
    }
  }
  // Even distances keep the first sweep from jumping from the tap to a corner.
  const samples = [];
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1],
      b = route[i],
      dx = b.x - a.x,
      dy = b.y - a.y;
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 4));
    for (let j = 0; j < n; j++)
      samples.push({ x: a.x + (dx * j) / n, y: a.y + (dy * j) / n, angle: Math.atan2(dy, dx) });
  }
  return samples;
}
let bladeMask;
function blade() {
  if (bladeMask) return bladeMask;
  const [c, g] = buffer(104, 104),
    out = g.createImageData(104, 104);
  for (let y = 0; y < 104; y++)
    for (let x = 0; x < 104; x++) {
      const u = (x - 51.5) / 50,
        v = (y - 51.5) / 50;
      const theta = Math.atan2(v, u),
        radius = Math.hypot(u + 0.16 * v * v, v);
      const edge =
        0.88 +
        0.045 * Math.sin(3 * theta) +
        0.032 * Math.sin(7 * theta + 0.8) +
        0.018 * Math.sin(13 * theta);
      const grain = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
      const coverage = clamp(
        (edge - radius + 0.03 * (grain - Math.floor(grain) - 0.5)) / 0.15,
        0,
        1,
      );
      out.data[(y * 104 + x) * 4 + 3] = Math.round(coverage * 245);
    }
  g.putImageData(out, 0, 0);
  bladeMask = c;
  return c;
}
const knifeSpreads = new WeakMap();
function drawPrepared(g, r, coat, motion) {
  const tile = projectedCoat(r.bread, coat);
  if (!tile) return;
  const [w, h] = fit(tile, 412, 364),
    left = (TW - w) / 2,
    top = (TH - h) / 2;
  if (coat.knifeFrom) {
    const knife = imageAt(props.knife.image);
    if (!knife) return;
    let plan = knifeSpreads.get(coat);
    if (!plan || plan.tile !== tile) {
      plan = new KnifeSpread(
        tile,
        knife,
        imageAt(coatPath(coat.id)),
        coat.knifeFrom,
        left,
        top,
        w,
        h,
      );
      knifeSpreads.set(coat, plan);
    }
    plan.draw(g, motion?.uid === coat.uid ? motion : null);
    return;
  }
  const t =
    motion?.uid === coat.uid ? clamp((performance.now() - motion.start) / spreadDuration, 0, 1) : 1;
  if (t >= 1) {
    g.drawImage(tile, left, top, w, h);
    return;
  }
  const d = g.getTransform().a;
  if (!motion.mask || motion.d !== d) {
    [motion.mask, motion.mg] = buffer(TW, TH, d);
    motion.composite = buffer(TW, TH, d);
    motion.d = d;
    motion.cursor = 0;
    motion.route = spreadPasses(motion.origin, w, h);
  }
  const mg = motion.mg;
  const travel = clamp((t - 0.035) / 0.92, 0, 1),
    ease = travel * travel * (3 - 2 * travel);
  const limit = Math.min(motion.route.length, 1 + Math.floor(ease * motion.route.length));
  const dab = h * 0.21 * clamp(t / 0.13, 0.05, 1);
  mg.drawImage(blade(), motion.origin.x - dab * 0.5, motion.origin.y - dab * 0.5, dab, dab);
  for (let i = motion.cursor; i < limit; i++) {
    const p = motion.route[i],
      press = Math.min(1, 0.3 + i / 19),
      diam = h * (0.32 + 0.026 * Math.sin(i * 0.037)) * press;
    mg.save();
    mg.translate(p.x, p.y);
    mg.rotate(p.angle + 0.1 * Math.sin(i * 0.04));
    mg.drawImage(blade(), -diam * 0.29, -diam * 0.54, diam * 0.58, diam * 1.08);
    mg.restore();
  }
  motion.cursor = limit;
  const [temp, tg] = motion.composite;
  tg.globalCompositeOperation = 'source-over';
  tg.clearRect(0, 0, TW, TH);
  tg.drawImage(motion.mask, 0, 0, TW, TH);
  if (t > 0.86) {
    tg.globalAlpha = (t - 0.86) / 0.14;
    tg.fillRect(0, 0, TW, TH);
    tg.globalAlpha = 1;
  }
  tg.globalCompositeOperation = 'source-in';
  tg.drawImage(tile, left, top, w, h);
  g.drawImage(temp, 0, 0, TW, TH);
}
export function localPoint(p, pose) {
  const a = rad(-pose.angle),
    x = (p.x - pose.x) / pose.scale,
    y = (p.y - pose.y) / pose.scale;
  return {
    x: TW / 2 + x * Math.cos(a) - y * Math.sin(a),
    y: TH / 2 + x * Math.sin(a) + y * Math.cos(a),
  };
}
export function tablePoint(p, pose) {
  const a = rad(pose.angle),
    x = (p.x - TW / 2) * pose.scale,
    y = (p.y - TH / 2) * pose.scale;
  return {
    x: pose.x + x * Math.cos(a) - y * Math.sin(a),
    y: pose.y + x * Math.sin(a) + y * Math.cos(a),
  };
}
export function toppingAt(p, r) {
  for (const t of [...r.toppings].reverse()) {
    const it = toppings[t.id],
      im = imageAt(toppingPath(t));
    const size = it.size * t.scale,
      [w, h] = im ? fit(im, size, size) : [size, size],
      a = rad(-t.angle),
      dx = p.x - t.x,
      dy = p.y - t.y;
    if (
      Math.abs(dx * Math.cos(a) - dy * Math.sin(a)) < w * 0.51 &&
      Math.abs(dx * Math.sin(a) + dy * Math.cos(a)) < h * 0.51
    )
      return t;
  }
}
const alphaMaps = new Map();
export function breadHit(p, r, inset = 1) {
  const im = imageAt(breadPath(r));
  if (!im) return false;
  if (!alphaMaps.has(im)) {
    const [c, g] = buffer(128, 128);
    g.drawImage(im, 0, 0, 128, 128);
    alphaMaps.set(im, g.getImageData(0, 0, 128, 128).data);
  }
  const [w, h] = fit(im, 412 * inset, 364 * inset);
  const x = Math.floor((0.5 + (p.x - TW / 2) / w) * 128),
    y = Math.floor((0.5 + (p.y - TH / 2) / h) * 128);
  return x >= 0 && y >= 0 && x < 128 && y < 128 && alphaMaps.get(im)[(y * 128 + x) * 4 + 3] > 96;
}
function chomp(g, b) {
  g.beginPath();
  for (const l of b.lobes) {
    g.moveTo(b.x + l.x + l.r, b.y + l.y);
    g.arc(b.x + l.x, b.y + l.y, l.r, 0, TAU);
  }
  g.fill();
}
export class KitchenCanvas {
  constructor(el) {
    this.el = el;
    this.fx = [];
    this.selection = null;
    this.tool = null;
    this.cached = null;
    this.dirty = true;
    this.frame = 0;
  }
  point(e) {
    const b = this.el.getBoundingClientRect();
    return { x: ((e.clientX - b.left) * W) / b.width, y: ((e.clientY - b.top) * H) / b.height };
  }
  invalidate() {
    this.dirty = true;
  }
  breadLayer(r, d, animate) {
    if (!this.dirty && this.cached && this.cached.scale === d && !animate)
      return this.cached.bread[0];
    if (this.cached?.scale !== d) this.cached = { scale: d, bread: buffer(TW, TH, d) };
    const [c, g] = this.cached.bread;
    g.clearRect(0, 0, TW, TH);
    breadOn(g, r);
    if (r.strokes.length) {
      const [paint, pg] = (this.cached.paint ||= buffer(TW, TH, d));
      pg.globalCompositeOperation = 'source-over';
      pg.clearRect(0, 0, TW, TH);
      for (const s of r.strokes) {
        if (s.kind === 'coat') drawPrepared(pg, r, s, this.spreading);
        else drawSpread(pg, s);
      }
      pg.globalCompositeOperation = 'destination-in';
      breadOn(pg, r, 0.952);
      breadOn(pg, r);
      g.drawImage(paint, 0, 0, TW, TH);
    }
    for (const t of r.toppings) {
      const item = toppings[t.id],
        size = item.size * t.scale * (t.uid === this.lifted ? 1.035 : 1);
      const fall =
        t.uid === this.drop?.id ? clamp((performance.now() - this.drop.start) / 260, 0, 1) : 1;
      sprite(g, toppingPath(t), t.x, t.y - 12 * (1 - fall) ** 2, size, size, t.angle, true, t.flip);
    }
    for (const s of r.sprinkles) {
      if (s.kind === 'coat') {
        drawPrepared(g, r, s, this.spreading);
        continue;
      }
      sprinkle(
        g,
        s,
        s === r.sprinkles.at(-1) && this.sprinkled
          ? clamp((performance.now() - this.sprinkled) / 220, 0, 1)
          : 1,
      );
    }
    g.save();
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = '#000';
    for (const b of r.bites) chomp(g, b);
    g.restore();
    this.dirty = false;
    return c;
  }
  resize(d) {
    if (this.el.width !== W * d || this.el.height !== H * d) {
      this.el.width = W * d;
      this.el.height = H * d;
    }
  }
  render(r, stage, opts = {}) {
    const d =
      opts.resolution ||
      Math.min(2, Math.max(1, Math.ceil((this.el.clientWidth * devicePixelRatio) / W)));
    this.resize(d);
    const g = this.el.getContext('2d');
    g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, W, H);
    g.imageSmoothingQuality = 'high';
    const now = performance.now(),
      clean = !!opts.clean,
      setting = stage >= 5;
    const melting = stage === 2 && r.strokes.some((s) => s.warm && Date.now() - s.created < 2150);
    if (this.spreading) this.spreading.elapsed = now - this.spreading.start;
    const spreading =
      !!this.spreading && this.spreading.elapsed < (this.spreading.duration ?? spreadDuration);
    if (this.spreading && !spreading) {
      this.spreading = null;
      this.dirty = true;
    }
    const anim =
      !clean &&
      (spreading ||
        melting ||
        (this.drop && now - this.drop.start < 290) ||
        (this.sprinkled && now - this.sprinkled < 240));
    if (setting) {
      const tex = imageAt('assets/cloths/' + r.cloth + '.webp');
      if (tex) g.drawImage(tex, 0, 0, W, H);
      else {
        g.fillStyle = '#f6eee1';
        g.fillRect(0, 0, W, H);
      }
    }
    if (stage === 1 && (!r.baked || (this.doneAt && now - this.doneAt < 900))) {
      this.drawToaster(g, r, now);
    } else {
      sprite(g, plates[r.plate].image, 384, 332, 634, 548, 0, true);
      if (setting && r.drink) this.drawDrink(g, r);
      if (setting)
        for (const p of r.props) {
          const size = p.id === 'note' ? 108 : p.id === 'vase' ? 146 : 167;
          sprite(g, props[p.id].image, p.x, p.y, size, size, p.angle, true);
        }
      const pose = r.toastPose,
        layer = this.breadLayer(r, d, anim);
      const bounce = !clean && this.breadDrop ? clamp((now - this.breadDrop) / 320, 0, 1) : 1;
      g.save();
      g.translate(pose.x, pose.y - 17 * (1 - bounce) ** 2);
      g.rotate(rad(pose.angle));
      g.scale(pose.scale, pose.scale);
      g.shadowColor = 'rgba(66,32,7,.27)';
      g.shadowOffsetY = 5;
      g.shadowBlur = 8;
      g.drawImage(layer, -TW / 2, -TH / 2, TW, TH);
      if (!clean && this.spreading?.tool) {
        g.translate(-TW / 2, -TH / 2);
        drawMovingKnife(g, imageAt(props.knife.image), this.spreading.tool);
      }
      g.restore();
      if (stage === 1 && r.baked && this.doneAt && now - this.doneAt < 2600) this.steam(g, now);
      if (!clean && stage === 3 && this.selection) {
        const t = r.toppings.find((x) => x.uid === this.selection);
        if (t) {
          const pt = tablePoint(t, pose),
            s = toppings[t.id].size * t.scale * pose.scale;
          g.save();
          g.strokeStyle = '#74513b';
          g.lineWidth = 1.3;
          g.setLineDash([4, 5]);
          g.beginPath();
          g.arc(pt.x, pt.y, s * 0.54, 0, TAU);
          g.stroke();
          g.restore();
        }
      }
      if (!clean && this.tool && stage === 4 && !this.liquid) {
        sprite(
          g,
          'assets/art/props/shaker.webp',
          this.tool.x + 24,
          this.tool.y - 38,
          71,
          73,
          151,
          true,
        );
      }
    }
    if (!clean) {
      this.fx = this.fx.filter((f) => now - f.time < 670);
      for (const f of this.fx) {
        const t = (now - f.time) / 670;
        g.save();
        g.globalAlpha = 1 - t;
        g.fillStyle = f.col;
        g.translate(f.x + f.vx * t, f.y + f.vy * t + 56 * t * t);
        g.rotate(f.a + t);
        g.fillRect(-1.8, -1.2, 3.6, 2.4);
        g.restore();
      }
    }
    return (
      !clean &&
      (anim ||
        this.fx.length ||
        (this.breadDrop && now - this.breadDrop < 330) ||
        (stage === 1 && (this.baking || (this.doneAt && now - this.doneAt < 2600))))
    );
  }
  drawToaster(g, r, now) {
    const t = this.baking ? clamp((now - this.baking) / 2200, 0, 1) : 0,
      drag = this.dragBread;
    const travel = this.baking ? Math.min(1, t * 14) : 0;
    sprite(g, 'assets/art/props/toaster-body.webp', 401, 385, 435, 321, 0, true);
    sprite(g, 'assets/art/props/toaster-lever.webp', 401, 385 + travel * 45, 435, 321);
    if (r.loaded || r.baked) {
      const elapsed = this.doneAt ? now - this.doneAt : 0;
      const pop = r.baked ? Math.sin(Math.PI * clamp(elapsed / 560, 0, 1)) * 78 : 0;
      g.save();
      g.beginPath();
      g.rect(260, 18, 250, 326);
      g.clip();
      const breadY = r.baked ? 244 - pop : 275 + travel * 39;
      sprite(g, breadPath(r), 383, breadY, 201, 173, -1, true);
      if (this.baking) {
        const level = clamp(Math.ceil(t * r.level), 1, r.level);
        g.globalAlpha = Math.min(1, t * 2);
        sprite(
          g,
          'assets/art/toasted-breads/' + r.bread + '-' + level + '.webp',
          383,
          breadY,
          201,
          173,
          -1,
        );
      }
      g.restore();
      if (r.baked) this.steam(g, now);
    } else {
      sprite(g, breadPath(r), drag?.x ?? 161, drag?.y ?? 180, 220, 194, -12, true);
    }
    if (this.baking) {
      g.save();
      g.globalAlpha = 0.55;
      g.strokeStyle = '#c77f44';
      g.lineCap = 'round';
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(327, 550);
      g.lineTo(327 + 150 * t, 550);
      g.stroke();
      g.restore();
    }
  }
  steam(g, now) {
    g.save();
    const age = (now - this.doneAt) / 2600;
    g.strokeStyle = 'rgba(255,255,255,' + 0.9 * (1 - age) + ')';
    g.lineWidth = 3;
    for (let j = 0; j < 3; j++) {
      const x = 345 + j * 37,
        y = 205 - age * 35;
      g.beginPath();
      g.moveTo(x, y);
      g.bezierCurveTo(x - 13, y - 20, x + 14, y - 25, x + Math.sin(now / 340 + j) * 8, y - 49);
      g.stroke();
    }
    g.restore();
  }
  drawDrink(g, r) {
    const p = r.drinkPose,
      path = drinks[r.drink].image,
      fraction = clamp(r.sips, 0, 6) / 3;
    const half = path.replace('.webp', '-half.webp'),
      empty = path.replace('.webp', '-empty.webp');
    const from = fraction >= 1 ? half : path,
      to = fraction >= 1 ? empty : half,
      alpha = fraction >= 1 ? fraction - 1 : fraction;
    const im = imageAt(from) || imageAt(path);
    if (!im) return;
    const [w, h] = fit(im, 160, 156),
      next = imageAt(to);
    let drinkImage = im;
    if (next && alpha >= 1) drinkImage = next;
    else if (next && alpha > 0) {
      const key = r.drink + '-' + r.sips;
      if (this.drinkBlend?.key !== key) {
        const [blend, bg] = buffer(im.width, im.height);
        bg.globalAlpha = 1 - alpha;
        bg.drawImage(im, 0, 0);
        bg.globalCompositeOperation = 'lighter';
        bg.globalAlpha = alpha;
        bg.drawImage(next, 0, 0, im.width, im.height);
        this.drinkBlend = { key, blend };
      }
      drinkImage = this.drinkBlend.blend;
    }
    g.save();
    g.shadowColor = 'rgba(80,44,17,.22)';
    g.shadowBlur = 4;
    g.shadowOffsetY = 3;
    g.drawImage(drinkImage, p.x - w / 2, p.y - h / 2, w, h);
    g.restore();
  }
  crumbs(p) {
    for (let i = 0; i < 9; i++)
      this.fx.push({
        x: p.x,
        y: p.y,
        vx: (Math.random() - 0.5) * 64,
        vy: -15 - Math.random() * 44,
        a: Math.random() * 4,
        time: performance.now(),
        col: ['#d89748', '#c6843e', '#e8b464'][i % 3],
      });
  }
  snapshot(r, d = 3) {
    const c = document.createElement('canvas'),
      k = new KitchenCanvas(c);
    k.render(r, 6, { clean: true, resolution: d });
    return c;
  }
}
