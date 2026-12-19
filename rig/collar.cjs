// A continuous neck and facing. The lower rows are pinned to the existing
// garment. Clip on the *outer* seam of the collar to keep its ink intact.
const path = require('node:path');
const { loadImage, Path2D } = require('@napi-rs/canvas');
const fits = {
  deepseek: {
    src: [605.5, 830.5, 0.952, 216],
    stretch: 1.032,
    collar:
      'M-76 64 Q-74 57 -69 57 L68 56 Q89 58 87 69 L88 101 Q94 123 125 139 L128 155 L-127 155 Q-110 120 -92 117 Q-84 110 -76 98 Z',
    cutoff: [118, 143],
    shade: '#c28b93',
    skin: '#f0cbca',
  },
  gpt: {
    src: [635.5, 879.5, 0.912, 216],
    stretch: 0.98,
    collar:
      'M-85 69 Q-85 59 -75 59 L76 57 Q90 58 87 70 L87 110 Q85 129 110 139 Q128 169 120 217 L-117 221 L-111 136 Q-86 130 -85 107 Z',
    cutoff: [194, 221],
    shade: '#c98da0',
    skin: '#f2d3de',
  },
  qwen: {
    src: [576.5, 760, 1.008, 225],
    stretch: 0.937,
    collar:
      'M-92 74 Q-91 63 -74 63 L77 63 Q95 65 95 71 L95 112 Q98 127 115 130 L112 179 L-105 170 L-113 135 Q-89 130 -91 108 Z',
    cutoff: [115, 158],
    shade: '#c88d98',
    skin: '#f4d4d0',
  },
};
module.exports = async function collar({ id, save, surface, ramp, fill, smooth }) {
  const raw = await loadImage(path.join(__dirname, '../raw_sources', id, 'items/B02_表情_平静.png'));
  const {
    src: [bx, by, k, centre],
    stretch,
    collar,
    cutoff,
    shade,
    skin,
  } = fits[id];
  const s = surface([220, 390, 320, 356]);
  const c = s.c;
  const wall = 'M305 400 Q312 503 308 604 L452 604 Q448 497 455 400 Z';
  fill(
    c,
    wall,
    ramp(c, 0, 465, 0, 611, [
      [0, shade],
      [1, skin],
    ]),
  );
  c.save();
  c.clip(new Path2D(wall));
  // Cast penumbra fall-off runs diagonally toward the hidden side.
  c.fillStyle = ramp(c, 370, 544, 396, 588, [
    [0, '#91415c52'],
    [0.61, '#99415b41'],
    [0.72, '#99415b1c'],
    [1, '#95425c00'],
  ]);
  c.fillRect(300, 400, 160, 215);
  c.lineWidth = 5.8;
  c.strokeStyle = id === 'gpt' ? '#572b45' : '#773a4c';
  c.stroke(new Path2D(wall));
  c.restore();
  const band = surface([-158, 42, 316, 180]);
  band.c.clip(new Path2D(collar));
  band.c.drawImage(raw, 210 - bx * k - centre, 50 - by * k, raw.width * k, raw.height * k);
  band.pixels((x, y, a, i) => {
    const nearSide = smooth(68, 108, Math.abs(x));
    const along = smooth(cutoff[1], cutoff[0], y);
    // Feather only the painted skin. Preserve the two raised seam lines.
    const inner = smooth(78, 63, Math.abs(x * stretch));
    const neckBlend = 1 - inner * (1 - smooth(58, 82, y));
    a[i + 3] *= along * neckBlend * (1 - nearSide * smooth(113, 158, y));
  });
  c.drawImage(band.canvas, 380 - 158 * stretch, 552, 316 * stretch, 180);
  save('neck', s);
};
