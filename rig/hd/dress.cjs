const path = require('node:path');
const sharp = require('sharp');
const { atlas } = require('./cut.cjs');
const targets = require('./targets.json');
const smooth = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const raw = (data, width, height) => sharp(data, { raw: { width, height, channels: 4 } });
// One point inside each connected silhouette, in native painted pixels.
// Do not rely on connected component area or split a bounding box in half.
const anchors = {
  deepseek: [null, null],
  qwen: [
    [410, 270],
    [769, 270],
  ],
  glm: [
    [477, 319],
    [809, 319],
  ],
  kimi: [
    [332, 472],
    [947, 472],
  ],
  gpt: [
    [360, 459],
    [679, 459],
  ],
};
const picks = {
  deepseek: { hair_front: [934, 620], tail: [1140, 1080] },
  gpt: { hair_front: [709, 905], wing_R: [1145, 187], wing_L: [1145, 187], tail: [1095, 966] },
  qwen: { hair_front: [790, 800], braid_front_L: [1174, 877], beret_hat: [1200, 127] },
  glm: { hair_front: [842, 501], tail: [870, 1305] },
  kimi: { hair_front: [860, 484], flute: [758, 1221], waist_tag: [947, 1188] },
};

function silhouette(sheet, point, solid, flip = false) {
  const { items, label, data, w, low } = sheet;
  const piece = point ? items.find((c) => c.id === label[point[1] * w + point[0]]) : items[0];
  if (!piece || piece.n < 1000) throw Error('bad seed ' + point);
  const [l, t, r, b] = piece.box,
    width = r - l,
    height = b - t;
  const pixels = Buffer.alloc(4 * width * height);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const s = (t + y) * w + l + (flip ? width - x - 1 : x);
      if (label[s] !== piece.id) continue;
      const dest = (y * width + x) * 4;
      for (let k = 0; k < 3; k++) pixels[dest + k] = data[4 * s + k];
      pixels[dest + 3] = Math.round(255 * smooth(low, low === 143 ? 203 : 169, data[4 * s + 3]));
    }
  if (solid) {
    // A completely enclosed matte is ink, not background. Flood only the
    // exterior. A protected calf cutout is applied separately at full size.
    const n = width * height,
      q = new Int32Array(n),
      seen = new Uint8Array(n);
    let end = 0;
    function add(i) {
      if (!seen[i] && pixels[4 * i + 3] < 250) {
        seen[i] = 1;
        q[end++] = i;
      }
    }
    for (let x = 0; x < width; x++) {
      add(x);
      add(n - 1 - x);
    }
    for (let y = 0; y < height; y++) {
      add(y * width);
      add(y * width + width - 1);
    }
    for (let i = 0; i < end; i++) {
      const j = q[i];
      if (j % width) add(j - 1);
      if (j % width < width - 1) add(j + 1);
      if (j >= width) add(j - width);
      if (j < n - width) add(j + width);
    }
    for (let i = 0; i < n; i++)
      if (!seen[i] && pixels[i * 4 + 3] < 255) {
        if (pixels[4 * i + 3] === 0) {
          const s = 4 * ((t + Math.floor(i / width)) * w + l + (flip ? width - 1 - (i % width) : i % width));
          for (let k = 0; k < 3; k++) pixels[4 * i + k] = data[s + k] || pixels[4 * i - 4 + k];
        }
        pixels[i * 4 + 3] = 255;
      }
  }
  return raw(pixels, width, height);
}

// Preserve the original negative space and contact point of the two
// shoes. Feather only across the fabric and stockings, never across air.
async function feet(pixels, w) {
  const old = await sharp(path.join(__dirname, 'art/calves.png')).raw().toBuffer();
  for (let y = 2860; y < 4029; y++)
    for (let x = 983; x < 1777; x++) {
      const i = (y * w + x) * 4,
        k = ((y - 2860) * 794 + x - 983) * 4;
      const s = smooth(2880, 3050, y) * smooth(0, 90, Math.min(x - 983, 1776 - x));
      if (!s) continue;
      const t = s >= 1 || (y > 3110 && s > 0.3) ? 1 : s;
      for (let c = 0; c < 4; c++) pixels[i + c] = Math.round((1 - t) * pixels[i + c] + t * old[k + c]);
    }
}
async function save(image, dir, p) {
  const file = path.join(dir, p.file);
  await image.png({ compressionLevel: 6 }).toFile(file);
}
async function mount(sheet, point, model, dir, key) {
  const { id, parts } = model,
    p = parts[key],
    w = p.texW,
    h = p.texH;
  const rect = targets[id][key].slice();
  if (id === 'deepseek' && key === 'torso_legs') rect[3] = h - 11;
  const [l, t, r, b] = rect;
  const img = silhouette(
    sheet,
    point,
    model.solidInteriorParts.includes(key),
    key === 'wing_L' || (id === 'deepseek' && key === 'arm_std_L'),
  );
  const data = await img
    .resize(r - l, b - t, { fit: 'fill', kernel: 'cubic' })
    .sharpen({ sigma: 1.3, m1: 0.4, m2: 1.05 })
    .extend({ left: l, top: t, right: w - r, bottom: h - b, background: '#00000000' })
    .raw()
    .toBuffer();
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = 4 * (y * w + x) + 3;
      if (data[i] < 12) {
        data[i] = 0;
        continue;
      }
      if (data[i] > 235) data[i] = 255;
      if (key === 'hair_back') data[i] *= smooth(t, t + 173, y);
      if (key === 'hair_front') data[i] *= smooth(b, b - h * 0.105, y);
      if (id === 'kimi' && key.startsWith('arm_std_')) data[i] *= smooth(t, t + 60, y);
    }
  if (id === 'kimi' && key === 'torso_legs') await feet(data, w);
  await save(raw(data, w, h), dir, p);
  if (key === 'torso_legs') await overlay(data, p, parts.bodice_collar_overlay, dir, false, id === 'glm');
  if (id === 'glm' && key.startsWith('arm_std_'))
    await overlay(data, p, parts['book_sleeve_' + key.at(-1)], dir, true);
}

// Cut collar and alternate shoulders from the registered body, so an
// overlapping seam cannot accidentally double a brooch or a cuff.
async function overlay(pixels, p, o, dir, arm = false, frilled = false) {
  const width = o.texW,
    height = o.texH,
    data = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const sx = Math.round(((o.x - p.x + (o.w * x) / width) * p.texW) / p.w);
      const sy = Math.round(((o.y - p.y + (o.h * y) / height) * p.texH) / p.h);
      if (sx < 0 || sy < 0 || sx >= p.texW || sy >= p.texH) continue;
      const i = (y * width + x) * 4,
        j = (sy * p.texW + sx) * 4;
      const weight = arm
        ? smooth(0.99, 0.82, y / height)
        : smooth(0.94, 0.66, y / height) * smooth(0.49, 0.27, Math.abs(x / width - 0.5));
      for (let c = 0; c < 3; c++) data[i + c] = pixels[j + c];
      data[i + 3] = pixels[j + 3] * weight;
    }
  // The fox's standing ruff is attached to the throat. Preserve the
  // exact scallops at its top and feather it into the painted tie knot.
  if (frilled) {
    const frill = await sharp(path.join(__dirname, 'art/frill.png')).raw().toBuffer();
    for (let y = 0; y < 172; y++)
      for (let x = 0; x < width; x++) {
        const i = 4 * (width * y + x),
          a = (frill[i + 3] / 255) * smooth(168, 92, y),
          b = ((1 - a) * data[i + 3]) / 255;
        if (a === 0) continue;
        for (let j = 0; j < 3; j++) data[i + j] = Math.round((a * frill[i + j] + b * data[i + j]) / (a + b));
        data[i + 3] = Math.round((a + b) * 255);
      }
  }
  await save(raw(data, width, height), dir, o);
}

module.exports = async function dress(model, dir) {
  const { id } = model,
    sheet = await atlas(id);
  for (const [key, point] of Object.entries(picks[id])) await mount(sheet, point, model, dir, key);
  const sleeves = await atlas(id === 'deepseek' ? 'whale' : id + '-armsHD');
  for (const [index, side] of ['R', 'L'].entries()) {
    await mount(sleeves, anchors[id][index], model, dir, 'arm_std_' + side);
  }
  const rear = id === 'glm' || id === 'kimi' ? '-art1HD' : '-rearHD';
  await mount(await atlas(id + rear), null, model, dir, 'hair_back');
  for (const k of id === 'glm' ? ['torso_legs', 'book_grip', 'book_rest'] : ['torso_legs']) {
    await mount(await atlas(id + '-' + k + 'HD'), null, model, dir, k);
  }
};
