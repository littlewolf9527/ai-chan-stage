// Remove construction tabs that used to show when the performer raised her
// wrists. These paths follow the existing ink on the unposed garment.
const sharp = require('sharp');
const fs = require('node:fs/promises'),
  path = require('node:path');
const { createCanvas, Path2D } = require('@napi-rs/canvas');
const seams = {
  qwen: {
    torso_legs: [
      778,
      64,
      'M0 -65 H778 V143 H548 L545 155 Q498 194 481 263 L478 279 L507 381 L511 400 L510 416 L602 657 L592 665 L695 954 L778 980 V1600 H0 V980 L80 957 L179 663 L174 660 L256 414 L260 383 Q274 321 298 281 L294 259 Q277 195 225 153 H0 Z',
    ],
    arm_std_R: [300, 0, 'M0 0 H300 V69 L120 403 L78 380 V520 H0 Z', 508],
    arm_std_L: [300, 0, 'M0 0 H300 V520 H218 L222 381 L180 406 L0 61 Z', 508],
  },
  gpt: {
    hair_side_R: [507, 0, 'M0 0 H507 V173 H435 Q455 237 507 252 V534 H0 Z', 533],
    torso_legs: [
      575,
      160,
      'M0 -161 H575 V169 H348 L381 237 L395 243 L414 262 H575 V1300 H0 V309 H146 L160 277 L181 232 L210 169 H0 Z',
    ],
  },
};
module.exports = async function trim({ id, dir, parts, original, cx, chin }) {
  const paths = seams[id] || {};
  const panels = new Set(['bodice_collar_overlay', 'torso_legs']);
  for (const name of new Set([...panels, ...Object.keys(paths)])) {
    const { texW, texH, file, x, y, w, h } = parts[name];
    const mask = createCanvas(texW, texH),
      c = mask.getContext('2d');
    c.save();
    if (paths[name]) {
      const [width, top, d, height] = paths[name];
      c.scale(texW / width, height ? texH / height : texW / width);
      c.translate(0, top);
      c.fill(new Path2D(d));
    } else c.fillRect(0, 0, texW, texH);
    c.restore();
    if (panels.has(name)) {
      // The new neck replaces both the flat neck stump and the fabric's
      // rectangular glue tab. Bury the cut inside the raised sides of the band.
      const l = id === 'deepseek' ? 76 : id === 'gpt' ? 74 : 78;
      const base = id === 'deepseek' ? 70 : 82;
      c.globalCompositeOperation = 'destination-out';
      c.beginPath();
      const point = (u, v) => c.lineTo(((cx - x + u / 2) * texW) / w, ((chin - y + v / 2) * texH) / h);
      point(-140, -245);
      point(140, -245);
      point(140, base - 5);
      point(98, base);
      point(l, base - 13);
      point(l - 11, 47);
      point(-l + 11, 47);
      point(-l, base - 13);
      point(-98, base);
      point(-140, base - 5);
      c.closePath();
      c.fill();
    }
    const result = await sharp(original(id, file))
      .composite([{ input: mask.toBuffer('image/png'), blend: 'dest-in' }])
      .png({ adaptiveFiltering: true })
      .toBuffer();
    await fs.writeFile(path.join(dir, file), result);
  }
};
