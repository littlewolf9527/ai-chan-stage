// All four edited strokes share a sheet. Trim the transparent gutters,
// not the painter's tapered tips. Sizes below are in pupil distances.
const sharp = require('sharp');
const path = require('node:path');
const styles = {
  // row, width, height, distance up, skin opacity, through fringe, lift, tilt
  deepseek: [0, 0.61, 0.131, 0.404, 0.84, 0.46, 10, 8],
  kimi:     [1, 0.58, 0.121, 0.379, 0.83, 0.34, 10, 9],
  qwen:     [2, 0.59, 0.098, 0.417, 0.80, 0.42, 11, 8],
  glm:      [3, 0.57, 0.094, 0.371, 0.86, 0.56, 9, 7],
};

// Brow position and angle are interpolated with the rest of the expression.
// Keep a smaller upward range on a smile than on an alert, wide-eyed look.
const expression = {
  deepseek: { smile: [0, .14], laugh: [-.42, .24], serious: [-.39, -.75], surprised: [.56, .3] },
  kimi: { smile: [.04, .1], laugh: [-.36, .18], serious: [-.36, -.69], surprised: [.46, .33] },
  qwen: { smile: [.04, .14], laugh: [-.445, .24], serious: [-.34, -.74], surprised: [.57, .32] },
  glm: { smile: [.18, .28], laugh: [-.15, .31], serious: [-.02, -.33], surprised: [.46, .3] },
};

// Trace the painted centre of each mesh column once. Thickening about
// this line preserves the arch and the fine tips of the original brush.
async function traceBrow(image, columns) {
  const { data, info: { width, height } } = await image.clone().extractChannel('alpha').raw()
    .toBuffer({ resolveWithObject: true });
  return Array.from({ length: columns + 1 }, (_, i) => {
    const x = Math.round((width - 1) * i / columns);
    let sum = 0, mass = 0;
    for (let y = 0; y < height; y++) {
      const a = data[y * width + x];
      sum += a * (y + .5);
      mass += a;
    }
    return mass ? +(sum / mass / height).toFixed(4) : .5;
  });
}

module.exports = async function brows(model, replace) {
  const { id, layers } = model;
  const [row, width, height, rise, alpha, veil, liftRange, tiltRange] = styles[id];
  for (const [key, [browY, browAngle]] of Object.entries(expression[id]))
    Object.assign(model.physics.expressions[key], { browY, browAngle });
  const sheet = path.join(__dirname, 'art/shared/brows.png');
  const img = await sharp(sheet).extract({ top: row * 288, left: 0, width: 864, height: 288 })
    .png().toBuffer();
  const ink = sharp(img).trim({ threshold: 32 });
  const eyes = layers.find(l => l.type === 'face_stack').eyes;
  const span = eyes.centerL[0] - eyes.centerR[0];
  const bangs = layers.find(l => l.type === 'front_bangs');
  const strokes = layers.filter(l => l.type === 'eyebrow');
  model.layers = layers.filter(l => l.type !== 'eyebrow');

  // Split the opacity on either side of the fringe. Source-over then
  // interpolates continuously with the actual alpha of each moving lock.
  const under = (alpha - veil) / (1 - veil);
  const columns = 16;
  const inkAxis = await traceBrow(ink, columns);
  const laughGain = { deepseek: .32, qwen: .42, glm: .48, kimi: .43 }[id];
  for (const layer of strokes) {
    const right = layer.sign < 0;
    const [cx, cy] = right ? eyes.centerR : eyes.centerL;
    const w = width * span, h = height * span;
    Object.assign(layer, { alpha: under, liftRange, tiltRange, grid: [columns, 4] });
    if (id === 'kimi') layer.tint = [1, .98, 1.06];
    await replace(layer.tex, ink.clone().flop(right), {
      x: cx + layer.sign * span * 0.014 - w / 2,
      y: cy - span * rise - h * 0.2, w, h,
      inkAxis: right ? inkAxis.slice().reverse() : inkAxis, laughGain,
    });
  }
  const overlay = strokes.map(l => ({ ...l, alpha: veil, overFringe: true }));
  // A little reflected mauve keeps the fox's brow legible on black hair.
  if (id === 'glm') for (const stroke of overlay) stroke.tint = [1.88, 2.12, 1.87];
  model.layers.splice(model.layers.indexOf(bangs), 1, ...strokes, bangs, ...overlay);
};
module.exports.expression = expression;
