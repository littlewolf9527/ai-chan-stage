const sharp = require('sharp');
const path = require('node:path');

// Fit the open, inked edges inside each collar. The centre of the swatch
// has the least curvature. Let it cover the entire chin-to-collar span.
const fit = {
  // centre, width incl. transparent margins, undertone (green, blue), shadow
  deepseek: [953, 109, 0.97, 0.949, 0.43],
  kimi: [960, 125, 1, 0.992, 0.36],
  qwen: [961, 111, 0.987, 0.96, 0.38],
  glm: [955, 116, 0.98, 0.96, 0.42],
  gpt: [961.2, 122, 1, 1, 0.38],
};

module.exports = async function neck(model, replace) {
  const layer = model.layers.find(l => l.type === 'neck');
  const [cx, w, green, blue, alpha] = fit[model.id];
  const skin = sharp(path.join(__dirname, 'art/shared/neck.png'))
    .extract({ left: 0, top: 23, width: 1536, height: 1998 })
    .resize(640, 768, { fit: 'fill' })
    .linear([1, green, blue, 1], [0, 0, 0, 0]);
  const toned = await require('./skin.cjs').tint(skin, 0.23);
  await replace('neck', toned, { x: cx - w / 2, y: layer.chin - 55, w, h: 140 });
  // The old torso shadow could land on nearly transparent dress pixels
  // inside the neckline. The contact pass now owns that shadow entirely.
  model.layers.find(l => l.type === 'torso_dome').chinShadow = { alpha: 0 };
  const jaw = model.layers.find(l => l.type === 'face_stack').jaw;
  layer.contact = { cx, cy: layer.chin - 3 - (jaw?.lift ?? 0), rx: w * 0.56, ry: 26, alpha };
};
