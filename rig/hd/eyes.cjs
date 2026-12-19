// Use the same painting scale as the original Gemini rig. Measure each
// socket from the character's own reference, including the roll of the head.
const path = require('node:path'),
  sharp = require('sharp');
const { atlas } = require('./cut.cjs');
const master = require('../../characters/nainai/character.json');
const masterDir = path.resolve(__dirname, '../../characters/nainai');
const styles = {
  // petal row and column, eye span, aperture height, liner tint, iris grade
  deepseek: [0, 0, 0.82, 0.805, [0.84, 0.94, 1.13], [1, 1.02, 1.1]],
  gpt: [2, 1, 0.762, 0.66, [1.13, 1.1, 1.41], [1.06, 1.13, 1.08]],
  qwen: [1, 0, 0.762, 0.758, [0.92, 0.95, 1.28], [1.1, 0.95, 1.03]],
  glm: [1, 1, 0.781, 0.721, [0.72, 0.78, 0.79], [0.98, 1.06, 1.09]],
  kimi: [2, 0, 0.897, 0.871, [0.9, 0.98, 1.19], [1.06, 1.08, 1.06]],
};

async function petals(sheet, row, col, grade, flip, output) {
  const { data, w, label, items } = sheet;
  const id = label[(row * 510 + 255) * w + col * 505 + 256];
  const [l, t, r, b] = items.find((c) => c.id === id).box;
  const width = r - l + 6,
    height = b - t + 6,
    buffer = Buffer.alloc(width * height * 4);
  for (let y = t; y < b; y++)
    for (let x = l; x < r; x++) {
      const s = y * w + x;
      if (label[s] !== id) continue;
      const j = ((y - t + 3) * width + 3 + (flip ? r - x - 1 : x - l)) * 4;
      for (let k = 0; k < 3; k++) buffer[j + k] = Math.min(255, Math.round(grade[k] * data[4 * s + k]));
      buffer[j + 3] = Math.min(255, Math.max(0, (data[4 * s + 3] - 84) * 2));
    }
  await sharp(buffer, { raw: { width, height, channels: 4 } })
    .resize(448, 540, { fit: 'fill' })
    .png()
    .toFile(output);
}

// A shared 96 x 68 surface includes the corner wings and lower waterline.
// This registers the aperture, lashes and their shadows in the same UVs.
async function plate(name, side, tint, file) {
  const p = master.parts[name + '_' + side],
    face = master.layers.find((l) => l.type === 'face_stack');
  const [cx, cy] = face.eyes['center' + side];
  const left = Math.round((p.x - cx + (side === 'R' ? 57 : 39)) * 8);
  const top = Math.round((p.y - cy + 38.2) * 8);
  const {
    data,
    info: { width, height },
  } = await sharp(path.join(masterDir, p.file))
    .resize(Math.round(p.w * 8), Math.round(p.h * 8), { fit: 'fill' })
    .raw()
    .toBuffer({ resolveWithObject: true });
  if (name !== 'sclera') {
    for (let i = 0; i < data.length; i += 4) {
      // The master includes a pale rectangular skin patch over the open
      // lid. The portrait shader clips its own whites, so retain ink only.
      if (name === 'lash_open' && data[i] > 170 && data[i + 1] > 120) {
        data[i + 3] *= Math.max(0, Math.min(1, (231 - data[i]) / 61));
      }
      const amount = Math.max(0, Math.min(1, (214 - data[i]) / 76));
      for (let k = 0; k < 3; k++)
        data[i + k] = Math.min(255, Math.round(data[i + k] * (1 + amount * (tint[k] - 1))));
    }
  }
  await sharp(data, { raw: { width, height, channels: 4 } })
    .extend({
      left,
      top,
      right: 768 - left - width,
      bottom: 544 - top - height,
      background: '#0000',
    })
    .png()
    .toFile(file);
}

module.exports = async function eyes(model, dir) {
  const { id, parts, layers } = model;
  const cfg = layers.find((l) => l.type === 'face_stack').eyes;
  const [row, col, sx, sy, tint, grade] = styles[id];
  const sheet = await atlas('petals');
  cfg.paintedSize = [sx, sy];
  // Retain the registered iris centres. Use a shared painted profile for
  // the lashes; the corners are part of this profile through full closure.
  cfg.roll = (cfg.centerL[1] - cfg.centerR[1]) / (cfg.centerL[0] - cfg.centerR[0]);
  for (const side of ['R', 'L']) {
    const eye = parts[cfg['iris' + side]];
    const cx = eye.x + eye.w / 2,
      cy = eye.y + eye.h / 2;
    eye.texW = 448;
    eye.texH = 540;
    await petals(sheet, row, col, grade, side === 'L', path.join(dir, eye.file));
    for (const name of ['sclera', 'lash_open', 'lower_lid', 'lash_smile']) {
      const entry = parts[name + '_' + side];
      Object.assign(entry, {
        texW: 768,
        texH: 544,
        x: +(cx - (side === 'R' ? 57 : 39) * sx).toFixed(4),
        y: +(cy - 38.2 * sy).toFixed(4),
        w: 96 * sx,
        h: 68 * sy,
      });
      await plate(name, side, tint, path.join(dir, entry.file));
    }
  }
};
