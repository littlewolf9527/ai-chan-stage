// All cutting paths use the original sheet coordinates. A01 and B02 meet
// at the chin. The two portraits keep their distinct roll and eye heights.
const fs = require('node:fs'),
  path = require('node:path'),
  sharp = require('sharp');
const { createCanvas, loadImage, Path2D } = require('@napi-rs/canvas');
const clamp = (t) => Math.max(0, Math.min(1, t));
function smooth(lo, hi, v) {
  const t = clamp((v - lo) / (hi - lo));
  return t * t * (3 - 2 * t);
}
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
function ramp(c, x, y, x1, y1, colors) {
  const g = c.createLinearGradient(x, y, x1, y1);
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
  return g;
}
function paint(c, d, color, stroke, width = 1) {
  const p = new Path2D(d);
  if (color) {
    c.fillStyle = color;
    c.fill(p);
  }
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = width;
    c.lineJoin = 'round';
    c.stroke(p);
  }
}
function clip(c, d, draw) {
  c.save();
  c.clip(new Path2D(d));
  draw(c);
  c.restore();
}
function surface([x, y, w, h], density = 1) {
  const canvas = createCanvas(Math.round(w * density), Math.round(h * density)),
    c = canvas.getContext('2d');
  c.scale(canvas.width / w, canvas.height / h);
  c.translate(-x, -y);
  c.imageSmoothingQuality = 'high';
  function pixels(fn) {
    const im = c.getImageData(0, 0, canvas.width, canvas.height);
    const a = im.data;
    for (let v = 0, k = 0; v < im.height; v++)
      for (let u = 0; u < im.width; u++, k += 4)
        fn(x + ((u + 0.5) * w) / im.width, y + ((v + 0.5) * h) / im.height, a, k);
    c.save();
    c.resetTransform();
    c.putImageData(im, 0, 0);
    c.restore();
  }
  function draw(img, d) {
    if (d) clip(c, d, () => c.drawImage(img, 0, 0));
    else c.drawImage(img, 0, 0);
  }
  return { canvas, c, rect: [x, y, w, h], pixels, draw };
}
// Remove white paper at native resolution, retaining isolated highlights and
// lace inside the outline. Evaluate enclosed gaps separately from the border.
function matte(img, isFox, head) {
  const w = img.width,
    h = img.height,
    plate = surface([0, 0, w, h]),
    ctx = plate.c;
  plate.draw(img);
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, w, 32);
  const im = ctx.getImageData(0, 0, w, h),
    a = im.data,
    n = w * h;
  const seen = new Uint8Array(n),
    outside = new Uint8Array(n),
    queue = new Int32Array(n);
  const white = (i) => Math.min(a[4 * i], a[4 * i + 1], a[4 * i + 2]);
  for (let i = 0; i < n; i++) {
    if (seen[i] || white(i) < 246) continue;
    let end = 1;
    queue[0] = i;
    seen[i] = 1;
    let edges = false;
    for (let r = 0; r < end; r++) {
      const k = queue[r],
        x = k % w;
      if (x === 0 || x === w - 1 || k < w || k >= n - w) edges = true;
      for (const j of [k - 1, k + 1, k - w, k + w])
        if (j >= 0 && j < n && !seen[j] && white(j) >= 246) {
          queue[end++] = j;
          seen[j] = 1;
        }
    }
    const x = queue[end >> 1] % w,
      y = Math.floor(queue[end >> 1] / w);
    // Only cut internal paper islands where the reference actually has negative space.
    const side = Math.abs(x - (isFox ? 443 : 478));
    const gap = head
      ? isFox
        ? x < 309 && y > 350
        : (x < 272 && y > 362) || (x > 880 && y > 624)
      : (y > 275 &&
          y < 980 &&
          side > (isFox ? Math.min(330, 119 + 0.36 * (y - 275)) : Math.min(368, 154 + 0.37 * (y - 275)))) ||
        (y > 1440 && y < 1635 && side < 22);
    const curl = !head && !isFox && y > 484 && y < 611 && side > 300 && side < 334 && end < 1200;
    if (edges || (!curl && end > 22 && gap && white(queue[end >> 1]) > 251))
      for (let j = 0; j < end; j++) outside[queue[j]] = 1;
  }
  for (let i = 0; i < n; i++) {
    if (outside[i]) {
      a[4 * i + 3] = 0;
      continue;
    }
    let alpha = 1;
    if (outside[i - 1] || outside[i + 1] || outside[i + w] || outside[i - w]) {
      const d = 255 - white(i);
      const floor = isFox ? 133 : 78;
      alpha = smooth(7, floor, d);
    } else if (outside[i - 2] || outside[i + 2] || outside[i + w * 2] || outside[i - w * 2])
      alpha = smooth(9, isFox ? 79 : 47, 255 - white(i));
    if (!head && i > 1610 * w && white(i) > 210 && (i % w < 380 || i % w > 530 || i > 1642 * w) && isFox)
      alpha *= smooth(245, 210, white(i));
    if (alpha < 1) {
      for (let k = 0; k < 3; k++) a[4 * i + k] = 255 - (255 - a[4 * i + k]) / Math.max(0.14, alpha);
      a[4 * i + 3] = 255 * alpha;
    }
  }
  ctx.putImageData(im, 0, 0);
  return plate.canvas;
}
// Discard only tiny, disconnected fragments produced by supersampled cuts.
function trim(a, w, h, minimum = 56) {
  const n = w * h,
    visited = new Uint8Array(n),
    q = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    if (visited[i] || a[4 * i + 3] < 10) continue;
    q[0] = i;
    visited[i] = 1;
    let end = 1;
    for (let t = 0; t < end; t++) {
      const j = q[t];
      for (let dy = -1; dy < 2; dy++)
        for (let dx = -1; dx < 2; dx++) {
          const k = j + dy * w + dx;
          if (k >= 0 && k < n && !visited[k] && a[4 * k + 3] >= 10) {
            q[end++] = k;
            visited[k] = 1;
          }
        }
    }
    if (end < minimum) for (let t = 0; t < end; t++) a[4 * q[t] + 3] = 0;
  }
}
const geometry = {
  glm: { ax: 445, ay: 314, bx: 612, by: 699, ratio: 0.36 },
  kimi: { ax: 477, ay: 338, bx: 588, by: 724, ratio: 0.396 },
};
async function prepare(id, model) {
  const dir = path.join(__dirname, '..', 'characters', id),
    src = path.join(__dirname, '../raw_sources', id, 'items'),
    files = fs.readdirSync(src);
  const input = (key) =>
    loadImage(
      path.join(
        src,
        files.find((f) => f.startsWith(key + '_')),
      ),
    );
  const fox = id === 'glm',
    { ax, ay, bx, by, ratio } = geometry[id];
  const scale = 1.475,
    headScale = scale * ratio;
  const A = (x, y) => [960 + (x - ax) * scale, 48 + y * scale],
    B = (x, y) => A(ax + (x - bx) * ratio, ay + (y - by) * ratio);
  fs.mkdirSync(path.join(dir, 'parts'), { recursive: true });
  const front = matte(await input('A01'), fox, false);
  const sheets = [null];
  for (let i = 1; i <= 8; i++) sheets.push(await input('B0' + i));
  const portrait = matte(sheets[2], fox, true);
  const jobs = [];
  function save(key, s, plane = B, placement = s.rect) {
    const [px, py, pw, ph] = placement,
      [x, y] = plane(px, py),
      [x1, y1] = plane(px + pw, py + ph),
      w = x1 - x,
      h = y1 - y;
    const density = key === 'nose' ? 5.3 : key === 'face_base' ? 3.67 : 1.965;
    const texW = Math.ceil(w * density),
      texH = Math.ceil(h * density);
    if (Math.max(texW, texH) > 4096) throw Error(key + ' texture too large');
    const file = 'parts/' + key + '.png';
    model.parts[key] = { file, texW, texH, x, y, w, h };
    const buf = s.canvas.toBuffer('image/png');
    jobs.push(async () => {
      const raw = await sharp(buf)
        .ensureAlpha()
        .resize(texW, texH, { fit: 'fill', kernel: sharp.kernel.lanczos3 })
        .raw()
        .toBuffer();
      if (!/^(brow_|mouth_|lower_lid_)/.test(key)) trim(raw, texW, texH);
      await sharp(raw, { raw: { width: texW, height: texH, channels: 4 } })
        .png({ adaptiveFiltering: true })
        .toFile(path.join(dir, file));
    });
  }
  const layer = (type, tex, data = {}) => model.layers.push({ type, tex, ...data });
  const flush = async () => {
    await Promise.all(
      [0, 1, 2].map(async () => {
        while (jobs.length) await jobs.shift()();
      }),
    );
    fs.writeFileSync(
      path.join(dir, 'character.json'),
      JSON.stringify(model, (_, v) => (typeof v === 'number' ? +v.toFixed(5) : v), 2) + '\n',
    );
  };
  return {
    id,
    model,
    fox,
    A,
    B,
    scale,
    headScale,
    save,
    layer,
    front,
    sheets,
    portrait,
    flush,
    ax,
    ay,
    bx,
    by,
  };
}
module.exports = { surface, paint, ramp, clip, smooth, clamp, mix, prepare, geometry };
