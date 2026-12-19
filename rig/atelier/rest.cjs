// Assemble shoulder and sleeve at the gathered seam. Keep each hand rigid
// in its painted pose, with the same scale along both axes.
const { createCanvas, loadImage } = require('@napi-rs/canvas');
const sharp = require('sharp');

async function whale(source) {
  const box = { x: 1070, y: 576, w: 394, h: 780 };
  const density = 3;
  const canvas = createCanvas(box.w * density, box.h * density);
  const ctx = canvas.getContext('2d');
  ctx.scale(density, density);
  ctx.translate(-box.x, -box.y);
  const [upper, lower] = await Promise.all(['arm', 'rest'].map(key => loadImage(source(key))));
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(1124, 816);
  ctx.lineTo(1212, 816);
  ctx.lineTo(1464, 1180);
  ctx.lineTo(1464, 1356);
  ctx.lineTo(1098, 1356);
  ctx.closePath();
  ctx.clip();
  ctx.translate(1167, 846);
  ctx.rotate(-0.16);
  ctx.drawImage(lower, -183, -271, 469, 774);
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(1070, 576);
  ctx.lineTo(1360, 576);
  ctx.lineTo(1360, 816);
  ctx.lineTo(1236, 841);
  ctx.bezierCurveTo(1197, 825, 1158, 835, 1116, 860);
  ctx.lineTo(1070, 860);
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(upper, 1076, 594, 476, 687);
  ctx.restore();
  return { box, art: sharp(canvas.toBuffer('image/png')) };
}

// The original gold border and long train move as one piece. Only the
// gloved part of the sleeve changes, joined under the folded white cuff.
async function glove(source) {
  const canvas = createCanvas(1344, 3424);
  const ctx = canvas.getContext('2d');
  const [sleeve, hand] = await Promise.all(['arm', 'glove'].map(k => loadImage(source(k))));
  ctx.drawImage(sleeve, 0, 0);
  ctx.save();
  ctx.translate(508, 688);
  ctx.scale(812 / 360, 812 / 360);
  const outline = () => {
    ctx.beginPath();
    ctx.moveTo(137, 161);
    ctx.bezierCurveTo(141, 132, 165, 134, 178, 123);
    ctx.lineTo(368, 126);
    ctx.lineTo(368, 356);
    ctx.lineTo(218, 356);
    ctx.lineTo(165, 221);
    ctx.closePath();
    ctx.clip();
  };
  ctx.save();
  outline();
  ctx.clearRect(0, 0, 370, 365);
  ctx.restore();
  // Keep the same registration, but export the glove separately. A
  // palm can cross the trailing silk without folding its triangles.
  const cloth = sharp(canvas.toBuffer('image/png'));
  ctx.clearRect(-512, -512, 2048, 2304);
  ctx.translate(151, 150);
  ctx.rotate(0.075);
  ctx.scale(0.82, 0.82);
  ctx.translate(-151, -150);
  ctx.beginPath();
  ctx.moveTo(124, 156);
  ctx.bezierCurveTo(124, 140, 153, 119, 173, 120);
  ctx.lineTo(360, 120);
  ctx.lineTo(360, 358);
  ctx.lineTo(229, 358);
  ctx.lineTo(165, 222);
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(hand, 0, 0, 360, 360);
  ctx.restore();
  const glove = sharp(canvas.toBuffer('image/png')).extract({ left: 720, top: 912, width: 570, height: 512 });
  return { cloth, glove };
}

// Resample a cutout in premultiplied alpha to keep its outline clean.
function sample(data, width, height, u, v, result, k) {
  if (u < 0 || v < 0 || u >= width - 1 || v >= height - 1) {
    result[k + 3] = 0;
    return;
  }
  const i = Math.floor(u), j = Math.floor(v);
  let r = 0, g = 0, b = 0, a = 0;
  for (let n = 0; n < 4; n++) {
    const offset = 4 * ((j + (n >> 1)) * width + i + (n & 1));
    const w = (n & 1 ? u - i : 1 - (u - i)) * (n & 2 ? v - j : 1 - (v - j));
    const alpha = data[offset + 3] * w;
    a += alpha;
    r += alpha * data[offset];
    g += alpha * data[offset + 1];
    b += alpha * data[offset + 2];
  }
  result[k + 3] = Math.round(a);
  if (a > 0) {
    result[k] = Math.round(r / a);
    result[k + 1] = Math.round(g / a);
    result[k + 2] = Math.round(b / a);
  }
}

// Re-register the painted hand as a rigid unit around the wrist in
// model coordinates. The transition stays on the forearm, above the
// fingers. Sample in premultiplied alpha to avoid dark edge halos.
function registerHand(data, width, height, box, [wx, wy], scale, angle, blend) {
  const result = Buffer.from(data);
  const cos = Math.cos(angle) / scale, sin = Math.sin(angle) / scale;
  const px = box.w / width, py = box.h / height;
  const x0 = (wx - box.x) / px - 0.5, y0 = (wy - box.y) / py - 0.5;
  for (let y = Math.ceil(y0 - blend / py); y < height; y++) {
    const dy = (y - y0) * py;
    const t = Math.min(1, 1 + dy / blend);
    const f = t * t * (3 - 2 * t);
    for (let x = 0; x < width; x++) {
      const dx = (x - x0) * px;
      const u = x + f * ((cos - 1) * dx + sin * dy) / px;
      const v = y + f * ((cos - 1) * dy - sin * dx) / py;
      sample(data, width, height, u, v, result, (width * y + x) * 4);
    }
  }
  return sharp(result, { raw: { width, height, channels: 4 } });
}

module.exports = { whale, glove, registerHand, sample };
