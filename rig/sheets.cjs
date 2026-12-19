// Control points in the supplied B01–B08 expression sheets. Each pair is the
// centre of the character's right and left eye, in original texture pixels.
const fs = require('node:fs');
const path = require('node:path');
const { createCanvas, loadImage } = require('@napi-rs/canvas');
const portraits = {
  deepseek: {
    centre: [953, 573],
    halfSpan: 101,
    eyeY: 341,
    landmarks: [
      [437, 633, 650, 592],
      [499, 609, 711, 594],
      [457, 619, 670, 604],
      [465, 680, 694, 636],
      [482, 621, 695, 594],
      [449, 629, 690, 582],
      [462, 612, 671, 600],
      [488, 627, 709, 590],
    ],
  },
  gpt: {
    centre: [961.2, 561.8],
    halfSpan: 93,
    eyeY: 363,
    landmarks: [
      [522, 689, 742, 660],
      [526, 677, 730, 661],
      [520, 657, 733, 628],
      [509, 700, 728, 657],
      [508, 670, 731, 648],
      [480, 673, 703, 631],
      [532, 644, 737, 629],
      [519, 677, 725, 644],
    ],
  },
  qwen: {
    centre: [961.3, 556.6],
    halfSpan: 94,
    eyeY: 348,
    landmarks: [
      [495, 559, 681, 523],
      [495, 556, 682, 553],
      [493, 568, 684, 541],
      [501, 617, 697, 575],
      [479, 590, 677, 561],
      [495, 562, 695, 518],
      [495, 548, 679, 523],
      [481, 581, 684, 548],
    ],
  },
};
async function sheet(id, number, size = 1) {
  const model = portraits[id];
  const [x, y, x1, y1] = model.landmarks[number - 1];
  const folder = path.join(__dirname, '../raw_sources', id, 'items');
  const src = await loadImage(
    path.join(
      folder,
      fs.readdirSync(folder).find((f) => f.startsWith('B0' + number + '_')),
    ),
  );
  const scale = (2 * model.halfSpan) / Math.hypot(x1 - x, y1 - y);
  const canvas = createCanvas(760 * size, 760 * size);
  const ctx = canvas.getContext('2d');
  ctx.scale(size, size);
  ctx.translate(380, model.eyeY);
  ctx.rotate(-Math.atan2(y1 - y, x1 - x));
  ctx.scale(scale, scale);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, -(x + x1) / 2, -(y + y1) / 2);
  return canvas;
}
module.exports = { portraits, sheet };
