// Rebuild the white dragon's registered pieces and its articulated costume.
// Both editions follow the same controller and blink on one lash.
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const ink = require('./linework.cjs');
const { createCanvas, Path2D, loadImage } = require('@napi-rs/canvas');
const root = path.resolve(__dirname, '../../characters/gpt');
const source = (key) => path.join(__dirname, 'original', key + '-hd.png');
const dataFile = (key) => path.join(root, key + '.json');
const save = (key, model) => fs.writeFileSync(dataFile(key), JSON.stringify(model, null, 2) + '\n');
const face = (model) => model.layers.find((l) => l.type === 'face_stack');
const clamp = (n) => Math.max(0, Math.min(1, n));
function smooth(a, b, x) {
  const v = clamp((x - a) / (b - a));
  return v * v * (3 - 2 * v);
}
const raw = (data, width, height) => sharp(data, { raw: { width, height, channels: 4 } });
async function replace(model, key, image, box = {}) {
  const file = 'parts/restored_' + key + '.png';
  const { width: texW, height: texH } = await image.png().toFile(path.join(root, file));
  Object.assign(model.parts[key], box, { file, texW, texH });
}
function nativeModel() {
  const model = JSON.parse(fs.readFileSync(dataFile('round')));
  Object.assign(model.parts, structuredClone(require('./original/parts.json')));
  model.edition = 'native';
  model.subtitle = '白龙 · 原版';
  const cfg = face(model).eyes;
  const iris = model.parts.iris_R;
  // World space at each of the 33 mesh columns, from the outer tip to the tear duct.
  cfg.lashProfile = [
    -6, -6, -6, -5.5, -5, -4.8, -4.5, -4.3, -4.2, -4.3, -5.6, -6.8, -7.4, -7.8, -8.2, -8.5, -8.7, -8.9, -9,
    -9, -8.8, -8.6, -8.1, -7.55, -6.9, -6, -4.7, -3.1, -1.3, 1, 3.6, 5.2, 6,
  ];
  cfg.paintedSize = [iris.w / 50.5, iris.h / 57.5];
  cfg.hingeY = cfg.restLidY + cfg.hingeOffsetY;
  cfg.maxOpening = 1.45;
  cfg.openGain = 1;
  cfg.smileWeight = 0.51;
  cfg.reflection = [0, 0, 0]; // dots already present in the old iris
  return model;
}
async function eyes(model) {
  const art = await loadImage(source('ink'));
  const cfg = face(model).eyes;
  // The iris is a complete disc with no horizontal lid remnants. Give the specular
  // reflections their own parallax, just above the centre of the original pupil.
  Object.assign(cfg, { reflection: [0.6, -5.6, 0.97], glintSize: 0.66, lidShade: 0.115 });
  const iris = sharp(source('iris'))
    .extract({ left: 13, top: 0, width: 1240, height: 1530 })
    .resize(560, 672, { fit: 'fill' });
  const p = require('../landmarks.cjs').gpt;
  const canvas = createCanvas(1424, 952),
    c = canvas.getContext('2d');
  c.scale(8, 8);
  c.translate(-410, -303);
  c.drawImage(art, 409.6, 302.4, 178.4, 119);
  const lash = canvas.toBuffer('image/png');
  // Trace the same aperture measured on the original B02 drawing, including its flat waterline.
  c.clearRect(410, 303, 178, 119);
  const sky = c.createLinearGradient(476, 338, 475, 375);
  for (const [t, col] of [
    [0, '#b9acc3'],
    [0.58, '#e1dbe8'],
    [0.62, '#fffafa'],
    [1, '#fffefd'],
  ])
    sky.addColorStop(t, col);
  c.fillStyle = sky;
  c.fill(new Path2D(p.aperture));
  c.globalCompositeOperation = 'destination-in';
  const corner = c.createLinearGradient(422, 0, 445, 0);
  corner.addColorStop(0, '#ffffff30');
  corner.addColorStop(1, 'white');
  c.fillStyle = corner;
  c.fillRect(410, 303, 178, 119);
  c.globalCompositeOperation = 'source-over';
  const aperture = canvas.toBuffer('image/png');
  c.clearRect(410, 303, 178, 119);
  c.fillStyle = '#8f535cc9';
  c.fill(new Path2D(p.rim));
  for (const [x, y, xx, yy] of p.ticks)
    c.fill(
      new Path2D(
        'M' + x + ' ' + y + ' Q' + (x + 4) + ' ' + y + ' ' + xx + ' ' + yy + ' L' + (x - 1) + ' ' + (y + 1),
      ),
    );
  const lower = canvas.toBuffer('image/png');
  for (const side of ['R', 'L']) {
    const { x, y, w, h } = model.parts['sclera_' + side];
    const box = { x, y, w, h };
    await replace(model, 'iris_' + side, iris.clone());
    for (const [key, buffer] of [
      ['sclera', aperture],
      ['lash_open', lash],
      ['lower_lid', lower],
    ]) {
      const input = sharp(buffer);
      await replace(model, key + '_' + side, (side === 'R' ? input.flop() : input).resize(1068), box);
    }
  }
}
async function skin(model) {
  const base = model.parts.face_base;
  const { texW: w, texH: h } = base;
  const data = await sharp(path.join(root, base.file)).ensureAlpha().raw().toBuffer();
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = 4 * (y * w + x);
      // Rebuild the thin cheek wash under the eyes. Remove the two stationary hair
      // remnants baked into the old cheeks; mobile locks are separate geometry.
      const wx = base.x + (x * base.w) / w,
        wy = base.y + (y * base.h) / h;
      const d = Math.abs(wx - 961.2);
      const clean = smooth(463, 480, wy) * smooth(521, 501, wy) * smooth(81, 73, d) * smooth(27, 40, d);
      const wash = Math.exp(-(((d - 54) / 23) ** 2 + ((wy - 484) / 13.8) ** 2));
      const shade = Math.exp(-(((d - 52) / 34) ** 2 + ((wy - 447) / 18) ** 2));
      const edge = smooth(53, 90, d) * smooth(414, 462, wy) * smooth(538, 498, wy);
      const stroke =
        0.56 *
        Math.pow((1 + Math.cos((d + (wy - 484) * 0.26) * 1.54)) * 0.5, 7) *
        Math.exp(-(((d - 54) / 17) ** 4 + ((wy - 485) / 7) ** 4));
      for (let k = 0; k < 3; k++) {
        let v = data[i + k] * (1 - clean) + [253, 241, 241][k] * clean;
        v -= [0, 12, 9][k] * wash + [2, 11, 10][k] * shade + [1, 7, 5][k] * edge + [1, 13, 11][k] * stroke;
        data[i + k] = Math.round(Math.max(0, v));
      }
    }
  await replace(model, 'face_base', raw(data, w, h));
}
async function fringe(model) {
  // Retain the native crossfade where the bangs meet the two existing side chains.
  const {
    data,
    info: { width: w, height: h },
  } = await sharp(source('fringe')).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const top = model.parts.hair_front;
  Object.assign(
    model.layers.find((l) => l.type === 'front_bangs'),
    { lashVeil: 0.58, grid: [52, 42], softShadow: 0.11 },
  );
  // Fit the inward edge of the strand to the outer eye corner. The tip above
  // the cheek stays put; the swept lock crossing the iris is left intact.
  const front = Buffer.alloc(data.length);
  const yFactor = h / top.h,
    xFactor = w / top.w;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const wy = top.y + y / yFactor,
        dx = top.x + x / xFactor - 961.2;
      const offset =
        (dx < 0 ? -13 : 3) *
        smooth(60, 88, Math.abs(dx)) *
        smooth(156, 115, Math.abs(dx)) *
        Math.exp(-(((wy - 472) / 34) ** 2));
      const src = clamp((x + offset * xFactor) / (w - 1)) * (w - 1),
        left = Math.floor(src),
        frac = src - left;
      const i = 4 * (y * w + x),
        j = 4 * (y * w + left),
        k = left === w - 1 ? j : j + 4;
      const a = data[j + 3] * (1 - frac),
        b = data[k + 3] * frac;
      if (a + b < 1) continue;
      for (let ch = 0; ch < 3; ch++)
        front[i + ch] = Math.round((data[j + ch] * a + data[k + ch] * b) / (a + b));
      front[i + 3] = Math.round((a + b) * smooth(h, h * 0.938, y));
    }
  ink.tips(front, w);
  await replace(model, 'hair_front', raw(front, w, h));
  // Weld the tips only once. The old side plates duplicate the lower 45 units
  // of the cap; their double outline is particularly noticeable on a turn.
  for (const side of ['L', 'R']) {
    const ear = model.parts['ear_' + side];
    ear.w += 16;
    if (side === 'L') ear.x -= 16;
    const key = 'hair_side_' + side,
      part = model.parts[key];
    // The two loose locks are packed at x 8 and 850 on a 1344 x 912
    // reference sheet. The redraw has sharp cut ends, feather both overlaps.
    const left = side === 'R' ? 10 : 1480;
    const { data: lock, info } = await sharp(source('side'))
      .extract({ left, top: 101, width: Math.round(part.texW * 1.75), height: 1394 })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    for (let y = 0; y < info.height; y++) {
      const v = y / info.height;
      const fade = smooth(0.103, 0.19, v) * smooth(1, 0.91, v);
      for (let x = 0; x < info.width; x++) lock[4 * (y * info.width + x) + 3] *= fade;
    }
    await replace(model, key, raw(lock, info.width, info.height));
    const layer = model.layers.find((l) => l.tex === key);
    layer.headZ = 0.45;
    layer.weldEndV = 0.2;
  }
  const nape = model.parts.nape;
  // Preserve the original feathered contour, including the turns where the
  // neck uncovers the shaded locks. Use only the opaque centre of the swatch.
  const alpha = await sharp(path.join(root, nape.file)).extractChannel('alpha').blur(4).raw().toBuffer();
  const swatch = sharp(source('nape'))
    .extract({ left: 158, top: 122, width: 1220, height: 966 })
    .flatten({ background: '#c5bcdf' })
    .resize(nape.texW, nape.texH, { fit: 'fill' });
  const pixels = await swatch.ensureAlpha().raw().toBuffer();
  for (let i = 0; i < alpha.length; i++) pixels[4 * i + 3] = alpha[i];
  await replace(model, 'nape', raw(pixels, nape.texW, nape.texH));
  for (const side of ['R', 'L']) {
    const wing = sharp(source('wing'));
    await replace(model, 'wing_' + side, side === 'L' ? wing.flop() : wing);
  }
}
async function dress(model) {
  const width = 1792,
    height = 2048;
  const data = await sharp(source('collar')).ensureAlpha().raw().toBuffer();
  ink.fitSeams(data, width);
  const wx = 803.7,
    wy = 516,
    w = 315,
    h = 364;
  await require('../atelier/neck.cjs')(model, (key, image, box) => replace(model, key, image, box));
  // Cut out only the baked-in skin above the silver V. These are points
  // along the trim, measured from the centre every 14 source pixels.
  const rim = [479, 437, 411, 393, 378, 368, 359, 352, 346, 341, 337, 334, 330, 327, 324, 321];
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const a = 4 * (y * width + x) + 3,
        dist = Math.abs(x - 896);
      const k = Math.floor(dist / 14);
      const edge = dist < 207 ? rim[k] + (rim[k + 1] - rim[k]) * (dist / 14 - k) : 290;
      const shoulder = smooth(500, 643, dist) * (1 - smooth(1018, 1138, y));
      data[a] = Math.round(
        data[a] * smooth(edge - 3, edge + 1, y) * (1 - shoulder) * smooth(2025, 1910, y),
      );
    }
  const { lift, tint } = require('../atelier/skin.cjs');
  lift(data, 0.32);
  ink.collar(data, width);
  await replace(model, 'bodice_collar_overlay', raw(data, width, height), { x: wx, y: wy, w, h });
  const overlay = model.layers.find((l) => l.type === 'torso_overlay');
  Object.assign(overlay, { centerX: 961.2, halfW: 136, taperY: [560, 650], grid: [30, 42] });
  const neck = model.layers.find((l) => l.type === 'neck');
  model.layers.splice(model.layers.indexOf(neck), 1);
  model.layers.splice(model.layers.indexOf(overlay), 0, neck);
  // Complete silhouette including the previously missing side folds. The
  // waist is overlapped by the fitted upper panel, the feet stay grounded.
  await replace(model, 'torso_legs', await tint(sharp(source('lower')), 0.32), { x: 486, y: 821, w: 948, h: 1756 });
}

async function limbs(model) {
  // Register one full floating sleeve and one five-finger hand. Both
  // are painted on the viewer's right, mirror around the body centre.
  const armBox = { x: 1005, y: 610, w: 1328 * 0.413, h: 3584 * 0.45 };
  const handBox = { x: 1197, y: 1043, w: 1392 * 0.19, h: 1856 * 0.19 };
  // Fit the hand before cutting the sleeve lip so the seam stays registered
  // to the original silk when the elbow bends.
  const { registerHand } = require('../atelier/rest.cjs');
  const painting = await sharp(source('hand')).ensureAlpha().raw().toBuffer();
  const wrist = registerHand(painting, 1392, 1856, handBox, [1304, 1174], 0.72, -0.12, 85);
  const hand = await require('../atelier/hands.cjs')(wrist, handBox, 'white');
  const pixels = await hand.raw().toBuffer();
  ink.cuff(pixels, 1392, 1856, armBox, handBox);
  const silk = await require('../atelier/skin.cjs').tint(sharp(source('silk')), 0.40);
  const arms = [];
  for (const side of ['R', 'L']) {
    const right = side === 'R',
      key = 'arm_std_' + side,
      handKey = 'forearm_' + side;
    const index = model.layers.findIndex((l) => l.tex === key);
    const [arm] = model.layers.splice(index, 1);
    const box = (b) => (right ? { ...b, x: 1920 - b.x - b.w } : b);
    model.parts[handKey] = {};
    await replace(model, key, silk.clone().flop(right), box(armBox));
    await replace(model, handKey, raw(pixels, 1392, 1856).flop(right), box(handBox));
    arms.push({
      type: 'dragon_arm',
      tex: key,
      mesh: arm.mesh,
      side,
      grid: [30, 92],
      handTex: handKey,
      socket: arm.socket,
      elbow: arm.elbow,
      wrist: [right ? 616 : 1304, 1174],
      weldRange: arm.weldRange,
      shoulderSeamX: arm.shoulderSeamX,
      shoulderSeamY: arm.shoulderSeamY,
      cuff: [right ? 707 : 1213, 1160],
    });
  }
  // The skirt includes the waist ornaments. Let sleeves and hands pass over
  // them while the fitted bodice still covers the shoulder seams.
  const skirt = model.layers.findIndex((l) => l.tex === 'torso_legs');
  model.layers.splice(skirt + 1, 0, ...arms);
}
async function restore() {
  const model = nativeModel();
  save('native', model);
  model.edition = 'restored';
  model.subtitle = '白龙 · 原画精修';
  for (const layer of model.layers) {
    if (layer.type === 'eyebrow') layer.focus = { alpha: 0.88, tilt: -6, drop: 5 };
  }
  await eyes(model);
  await skin(model);
  await fringe(model);
  await dress(model);
  await limbs(model);
  for (const key of ['horn_R', 'horn_L']) {
    const { file, texW: w, texH: h } = model.parts[key];
    const p = await sharp(path.join(root, file)).ensureAlpha().raw().toBuffer();
    await ink.horn(p, w, h);
    await replace(model, key, raw(p, w, h));
  }
  // The root stays inside the opaque pelvis at every swish angle. The last
  // rows carry the painted hook as one piece, including its returning barb.
  const tail = model.layers.findIndex((l) => l.type === 'whip_tail');
  model.layers[tail] = {
    type: 'dragon_tail',
    tex: 'tail',
    grid: [24, 80],
    root: [968, 1240],
    length: 1250,
    width: 486,
    centreline: [
      0.55, 0.55, 0.525, 0.48, 0.43, 0.365, 0.3, 0.25, 0.2, 0.17, 0.19, 0.26, 0.36, 0.465, 0.538, 0.576,
      0.578, 0.56, 0.54, 0.54, 0.54,
    ],
  };
  await require('../atelier/astra.cjs')(model);
  require('../articulation.cjs').gpt(model);
  save('character', model);
}
module.exports = restore;
if (require.main === module)
  restore().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
