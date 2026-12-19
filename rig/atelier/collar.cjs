const sharp = require('sharp');
const { createCanvas, Path2D } = require('@napi-rs/canvas');

// The two standing collars were painted as closed loops. Follow the inside
// of the front ruffle, in pixels relative to (1180, 0) in the fitted dress.
const edges = {
  kimi: 'M72 0V174 Q91 171 95 175 L99 181 C106 177 125 174 125 193 Q138 188 145 192 C167 190 172 201 171 218 L177 224 L185 218 C190 210 178 204 194 197 Q212 189 226 195 L238 198 Q226 177 249 179 L270 181 L277 174 H284 V0Z',
  glm: 'M70 0V173 L75 179 L98 177 L119 184 Q135 178 147 188 Q164 181 183 181 L195 177 Q210 176 222 180 L234 182 L258 180 L267 174 L281 173 V0Z',
};

module.exports = async function collar(model, source, replace, box) {
  const { id, parts, layers } = model;
  const dress = parts.torso_legs;
  const width = Math.round(dress.w * 1.96), height = Math.round(box.h * 1.96);
  const image = sharp(source('dress')).resize(width, height, { fit: 'fill' }).ensureAlpha();
  const crop = { left: 1180, top: 0, width: 360, height: 240 };
  const canvas = createCanvas(crop.width, crop.height);
  canvas.getContext('2d').fill(new Path2D(edges[id]));
  const mask = canvas.toBuffer('image/png');
  // Overlap by a few pixels inside the fabric so a subpixel shift between
  // grids can't uncover hair along the front seam.
  const back = image.clone().extract(crop);
  // Keep the lining in the shadow of the outer lace.
  if (id === 'glm') back.linear([.91, .91, .95, 1], [0, 0, 0, 0]);
  const stack = [];
  if (id === 'glm') {
    // The very light centre folds have no ink at their upper edge. Shade
    // only the fabric immediately below the cut using the same mask.
    const rim = await sharp(mask).linear([0, 0, 0, .42], [78, 55, 82, 0]).png().toBuffer();
    stack.push({ input: rim, blend: 'atop', left: crop.left, top: 2 });
  }
  stack.push({ input: mask, blend: 'dest-out', left: crop.left, top: crop.top });
  await replace('torso_legs', image.composite(stack), box);
  parts.collar_back = {};
  await replace('collar_back', back, {
    x: dress.x + crop.left * dress.w / width, y: box.y,
    w: crop.width * dress.w / width, h: crop.height * box.h / height,
  });
  const torso = layers.find(l => l.type === 'torso_dome');
  torso.collarFit = id === 'kimi' ? [10, -22] : [-4, -4];
  const neck = layers.find(l => l.type === 'neck');
  neck.collarRim = id === 'kimi' ? [570, 12] : [530, 4];
  neck.grid = [20, 36];
  layers.splice(layers.indexOf(neck), 0, { ...torso, tex: 'collar_back', grid: [12, 8] });
};
