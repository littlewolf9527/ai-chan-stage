// Assemble a separate, fully articulated portrait from the Sunburst master and four layer sheets.
// Coordinates in the source paintings are independent. Only their anatomical anchors coincide.
const fs = require('node:fs'),
  path = require('node:path');
const sharp = require('sharp');
const { createCanvas, Path2D, loadImage } = require('@napi-rs/canvas');
const dir = path.resolve(__dirname, '../../characters/gpt');
const def = JSON.parse(fs.readFileSync(path.join(dir, 'round.json')));
const parts = def.parts;
const layer = (type) => def.layers.find((l) => l.type === type);
const cx = 961.2,
  cy = 459;
const clamp = (x) => Math.min(1, Math.max(0, x));
function smooth(a, b, t) {
  const u = clamp((t - a) / (b - a));
  return u * u * (3 - 2 * u);
}
const source = (n) => sharp(path.join(__dirname, n + '.png')).ensureAlpha();
const raw = (data, width, height) => sharp(data, { raw: { width, height, channels: 4 } });
async function save(name, image, x, y, w, h) {
  const file = 'sunburst/' + name + '.png';
  const { width: texW, height: texH } = await image.png().toFile(path.join(dir, file));
  parts[name] = { file, texW, texH, x, y, w, h };
}
async function paintedDetail(name, x, y, w, h, worldY) {
  const data = await source('master').extract({ left: x, top: y, width: w, height: h }).raw().toBuffer();
  for (let i = 0; i < w * h; i++) {
    const r = Math.hypot((2 * ((i % w) + 0.5)) / w - 1, (2 * (Math.floor(i / w) + 0.5)) / h - 1);
    data[i * 4 + 3] = Math.round(255 * smooth(1, 0.65, r));
  }
  await save(name, raw(data, w, h), cx - w * 0.139, worldY - h * 0.139, w * 0.278, h * 0.278);
}
async function face() {
  // Jaw, eye sockets, and the chin / neck joint are the registration marks.
  await save(
    'face_base',
    source('skin').extract({ left: 396, top: 224, width: 1260, height: 1616 }),
    cx - 114,
    259.5,
    228,
    304,
  );
  await paintedDetail('nose', 992, 1114, 68, 99, 489);
  parts.nose.w *= 0.84;
  parts.nose.h *= 0.84;
  parts.nose.x = cx - parts.nose.w / 2;
  parts.nose.y = 488 - parts.nose.h / 2;
  await paintedDetail('mouth_smile', 956, 1237, 172, 82, 521.8);
  Object.assign(layer('face_stack'), {
    blushR: [907, 482.8],
    blushL: [1015.4, 482.8],
    baseBlushAlpha: 0.095,
    outerBlushAlpha: 0.034,
    lipBlushAlpha: 0.065,
  });
  for (const side of ['L', 'R']) {
    parts['brow_' + side].y += 10;
  }
  for (const l of def.layers.filter((l) => l.type === 'eyebrow')) l.alpha = 0.6;
  // Keep the cap and curls in one sheet, with two separate chain influences below the cheeks.
  await save('hair_front', source('fringe'), cx - 291.5, 226.5, 583, 509);
  def.layers = def.layers.filter((l) => !l.tex?.startsWith('hair_side_'));
  delete parts.hair_side_L;
  delete parts.hair_side_R;
  const cap = layer('front_bangs');
  delete cap.fringeLift;
  Object.assign(cap, {
    grid: [56, 70],
    weldLeftU: 0.25,
    weldSpanU: 0.5,
    tipRangeV: [0.14, 0.465],
    ampX: 9,
    ampY: 4,
    depthZ: 0.565,
    softShadow: 0.115,
    sideFall: [500, 710],
  });
}
async function eyes() {
  // The upper stroke, lower stroke and aperture have one shared UV rectangle.
  const W = 2048,
    H = 900,
    w = 86,
    h = 45,
    midX = 1080,
    midY = 534;
  const upper = await source('eyes').extract({ left: 0, top: 0, width: W, height: H }).raw().toBuffer(),
    lower = Buffer.from(upper);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4 + 3;
      const mix = smooth(535, 580, y) * smooth(390, 510, x);
      lower[i] = Math.round(mix * upper[i]);
      upper[i] = Math.round(upper[i] * (1 - mix));
    }
  const cv = createCanvas(W, H),
    c = cv.getContext('2d');
  const white = c.createLinearGradient(0, 309, 0, 767);
  for (const [stop, color] of [
    [0, '#bca3bc'],
    [0.39, '#e5d7e4'],
    [0.7, '#fdfafc'],
    [1, '#fffefe'],
  ])
    white.addColorStop(stop, color);
  c.fillStyle = white;
  c.fill(
    new Path2D(
      'M452 480 C755 342 987 287 1220 307 Q1600 310 1770 510 Q1630 650 1422 718 Q960 833 648 659 Q518 579 452 480 Z',
    ),
  );
  const plate = cv.toBuffer('image/png');
  const iw = 896,
    ih = 936;
  const pigment = await source('eyes')
    .extract({ left: 574, top: 1012, width: iw, height: ih })
    .raw()
    .toBuffer();
  for (let y = 0; y < ih; y++)
    for (let x = 0; x < iw; x++) {
      const i = 4 * (y * iw + x);
      const pupil = smooth(1.04, 0.79, Math.hypot((x - 451) / 57, (y - 456) / 100));
      const gain = 0.97 - 0.12 * smooth(0.75, 0.34, y / ih) - 0.12 * pupil;
      const bounce = 24 * smooth(0.49, 0.8, y / ih) * smooth(1, 0.35, Math.abs((x - 451) / 360));
      for (let k = 0; k < 3; k++)
        pigment[i + k] = Math.max(
          0,
          Math.min(
            255,
            Math.round(pigment[i + k] * gain * (1 - 0.18 * pupil) + (k === 2 ? 8 : k === 0 ? bounce : 0)),
          ),
        );
    }
  // Allow the central oval to read at bust-camera size without enlarging the iris.
  const iris = raw(pigment, iw, ih);
  // Lash ridge sampled on each of the 33 grid columns. Blink around the painted
  // ridge rather than shrinking its ink toward the centre of the iris.
  const profile = [
    490, 497, 506, 502, 493, 478, 450, 424, 400, 380, 357, 337, 325, 313, 303, 296, 292, 289, 288, 290, 295,
    301, 312, 330, 350, 382, 422, 468, 510, 551, 585, 591, 595,
  ];
  const cfg = layer('face_stack').eyes;
  Object.assign(cfg, {
    lidShade: 0.4,
    glintSize: 0.73,
    gazeRangeX: 5.7,
    gazeRangeY: 3.1,
    paintedSize: [0.708, 0.656],
    lashProfile: profile.map((y) => +((h * (y - midY)) / H).toFixed(3)),
  });
  for (const side of ['R', 'L']) {
    const left = side === 'R',
      ix = cx + (left ? -47.5 : 47.5),
      x = ix - w * (left ? midX / W : 1 - midX / W),
      y = cy - (h * midY) / H;
    cfg['center' + side] = [ix, cy];
    for (const [key, im] of [
      ['sclera', sharp(plate)],
      ['lash_open', raw(upper, W, H)],
      ['lower_lid', raw(lower, W, H)],
    ]) {
      await save(key + '_' + side, (left ? im : im.flop()).resize(1024), x, y, w, h);
    }
    // The droplet sits on the outer third of the lower lid, in socket space.
    Object.assign(parts['tear_' + side], { x: ix + (left ? -21 : 4), y: cy + 6.2, w: 17, h: 11.5 });
    delete parts['lash_smile_' + side];
    await save('iris_' + side, iris.clone().resize(512), ix - 18, cy - 19, 36, 38);
  }
}
// Lay the new silk over the original skirt in one continuous mesh. The two paintings have
// different waist widths, ornament spacing and centre lines. Match the perimeter first.
async function outfit() {
  const stride = 3,
    base = parts.torso_legs;
  const top = 548,
    w = Math.round(stride * base.w),
    h = Math.round((base.y + base.h - top) * stride);
  const plate = createCanvas(w, h),
    c = plate.getContext('2d');
  c.imageSmoothingQuality = 'high';
  const old = await loadImage(path.join(dir, base.file));
  const start = (base.y - top) * stride;
  c.drawImage(old, 0, start, w, h - start);
  const topH = (962 - top) * stride;
  const canvas = createCanvas(w, topH),
    a = canvas.getContext('2d');
  const yoke = await loadImage(path.join(__dirname, 'yoke.png'));
  const ref = c.getImageData(0, 0, w, topH);
  for (let y = 0; y < topH; y++) {
    const wy = top + y / stride,
      t = smooth(792, 936, wy);
    const dy = wy - 526,
      sy = dy / 0.255 - Math.max(0, wy - 775) * 0.72;
    let center = cx + 5.2 * t,
      scale = 0.25 * (1 + 0.085 * t);
    if (wy > 900) {
      let lo = 0,
        hi = w - 1;
      while (lo < hi && ref.data[4 * (y * w + lo) + 3] < 110) lo++;
      while (hi > lo && ref.data[4 * (y * w + hi) + 3] < 110) hi--;
      const weight = smooth(900, 932, wy);
      // Width of the yoke at the side embroidery, in the source sheet.
      const r = 335 + Math.max(0, sy - 1465) ** 2 * 0.0022;
      center += weight * (base.x + (lo + hi) / (2 * stride) - center);
      scale += weight * ((hi - lo) / (2 * r * stride) - scale);
    }
    a.drawImage(
      yoke,
      0,
      Math.round(sy),
      2048,
      1,
      (center - base.x - scale * 1024) * stride,
      y,
      2048 * scale * stride,
      1,
    );
  }
  const bodice = a.getImageData(0, 0, w, topH);
  for (let y = 0; y < topH; y++)
    for (let x = 0; x < w; x++) {
      const i = 4 * (y * w + x),
        wy = top + y / stride,
        dist = Math.abs(base.x + x / stride - cx);
      // At the armhole the only foreground pixels should be silk. The cut
      // follows the curved piping instead of leaving a triangular shoulder tab.
      const seam = 80 + 51 * smooth(665, 763, wy);
      const shoulder = smooth(seam + 2, seam + 30 - 24 * smooth(697, 744, wy), dist);
      const fade = smooth(920, 957, wy);
      if (wy < 568) bodice.data[i + 3] *= smooth(549, 566, wy);
      bodice.data[i + 3] *= 1 - shoulder;
      for (let k = 0; k < 4; k++) bodice.data[i + k] += fade * (ref.data[i + k] - bodice.data[i + k]);
    }
  c.putImageData(bodice, 0, 0);
  await save('torso_legs', sharp(plate.toBuffer('image/png')), base.x, top, base.w, h / stride);
  // Extend the neck behind the collar on the neck mesh. Keep the collar in the same
  // mesh as the bodice so neither its ink nor the diamond chain can separate on turns.
  const neck = createCanvas(320, 416),
    n = neck.getContext('2d');
  const contour = new Path2D('M10 0 Q22 171 15 411 L305 411 Q298 171 310 0 Z');
  const light = n.createLinearGradient(95, 252, 162, 411);
  light.addColorStop(0, '#c08b9b');
  light.addColorStop(0.58, '#dfacb0');
  light.addColorStop(1, '#f7d3d0');
  n.fillStyle = light;
  n.fill(contour);
  n.strokeStyle = '#7e5363';
  n.lineWidth = 3.5;
  n.stroke(contour);
  await save('neck', sharp(neck.toBuffer('image/png')), cx - 40, 470, 80, 104);
  const torso = layer('torso_dome');
  torso.grid = [46, 98];
  torso.chinShadow.alpha = 0.16;
  def.layers = def.layers.filter((l) => l.type !== 'torso_overlay');
  delete parts.bodice_collar_overlay;
  const index = def.layers.indexOf(torso);
  const [neckLayer] = def.layers.splice(def.layers.indexOf(layer('neck')), 1);
  def.layers.splice(index, 0, neckLayer);
}
async function build() {
  fs.mkdirSync(path.join(dir, 'sunburst'), { recursive: true });
  await face();
  await eyes();
  await outfit();
  def.subtitle = '白龙 · Sunburst 半身实验';
  fs.writeFileSync(path.join(dir, 'sunburst.json'), JSON.stringify(def, null, 2) + '\n');
}
build().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
