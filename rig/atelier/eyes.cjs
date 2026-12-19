// Use the actual B02 aperture and ink paths. Each side's texture, mesh
// and fold axis share one coordinate frame from open through closed.
const { createCanvas } = require('@napi-rs/canvas');
const { paint, ramp } = require('../plates.cjs');
const maps = require('../portrait-map.cjs');
const style = require('../landmarks.cjs');
const { portraits } = require('../sheets.cjs');
const positions = require('./positions.json');
const path = require('node:path');
const sharp = require('sharp');

function trace(id, side) {
  const p = id === 'deepseek' ? {
    ...style.deepseek,
    // Follow B02's rounded waterline and the fine tapered lash by the nose.
    aperture: 'M432 334 C462 304 508 301 535 328 Q547 339 542 350 C533 377 507 383 476 377 Q439 376 432 334 Z',
    lid: 'M429 336 C447 309 480 295 512 304 Q522 305 530 296 L528 306 Q541 315 554 314 L548 320 Q555 331 563 333 Q552 336 546 348 Q543 355 537 362 Q545 344 534 331 C509 302 462 303 429 336 Z',
    spikes: ['M493 302 Q501 298 502 292 L501 303 Z', 'M535 315 Q544 315 549 307 L546 319 Z'],
    rim: 'M449 366 Q467 378 494 378 Q467 380 449 366',
    fold: 'M434 315 Q470 278 521 300 Q470 282 434 315',
    tint: ['#7e4644', '#44303b', '#2f2031', '#382232', '#542532'],
  } : id === 'qwen' ? {
    ...style.qwen,
    // The B02 opening is round below the iris with a very light waterline.
    // Share the top edge with the lower boundary of the ink. The long tip
    // is translucent, so do not run the white mask out to its point.
    aperture: 'M425 344 C446 315 498 308 529 342 C524 365 504 381 475 379 C445 378 430 364 425 344 Z',
    lid: 'M421 346 C439 320 457 310.6 480 310.6 C499 311 512 320 525 304 Q523 311 516 317 Q533 324 547 318 Q542 323 532 325 Q546 335 554 336 Q540 338 533 345 Q528 354 518 363 Q527 352 529 344 C498 309 446 316 421 346 Z',
    spikes: [
      'M476 312 Q483 308 484 302 L485 313 Z', 'M456 318 Q449 316 445 311 Q452 315 462 315 Z',
      'M436 330 Q451 314 468 311 Q439 319 421 339 Z',
    ],
    fold: 'M426 319 C445 295 494 294 535 316 C489 296 447 299 426 319 Z',
    rim: 'M445 371 Q470 382 495 377 Q467 384 445 371 M495 377 Q518 371 528 348 Q521 372 495 377',
    ticks: [[464,378,466,381],[474,379,478,382],[488,378,493,382],[502,375,507,379],[514,368,518,371],[521,361,525,362]],
  } : style[id],
    i = side === 'R' ? 0 : 1,
    e = maps[id]?.eyes[i];
  const rect = e ? e.rect : [410, portraits[id].eyeY - 60, 178, 119];
  const [left, top, w, h] = rect;
  const [cx, cy] = e ? e.iris : p.eyes[1];
  const canvas = createCanvas(1068, 714),
    c = canvas.getContext('2d');
  c.scale(canvas.width / w, canvas.height / h);
  c.translate(-left, -top);
  if (id === 'glm') {
    // Remove B02's roll before tracing the shared socket and eyelid.
    c.translate(cx, cy);
    c.rotate(Math.atan2(12.213, 97.704));
    c.translate(-cx, -cy);
  }
  const save = () => {
    const img = sharp(canvas.toBuffer('image/png'));
    c.clearRect(left - w, top - h, 3 * w, 3 * h);
    return !e && side === 'R' ? img.flop() : img;
  };
  const shadow = c.createLinearGradient(cx - 10, cy - 29, cx, cy + 11);
  for (const [at, color] of [
    [0, '#b8abbe'],
    [0.57, '#e5deec'],
    [0.63, '#fffaf9'],
    [1, '#fffefd'],
  ])
    shadow.addColorStop(at, color);
  paint(c, e ? e.inner : p.aperture, shadow);
  const sclera = save();
  if (e) {
    paint(c, e.rim, null, '#994e50aa', 1.6);
    for (let j = 0; j < 3; j++)
      paint(
        c,
        'M' + (cx + (i ? 1 : -1) * (19 + j * 10)) + ' ' + (e.bottom - 2 - j * 3) + ' l' + (i ? 5 : -5) + ' 5',
        null,
        '#b558519d',
        1.6,
      );
  } else {
    paint(c, p.rim, id === 'qwen' ? '#a357558c' : '#864549d5');
    for (const [x, y, a, b] of p.ticks)
      paint(
        c,
        'M' + x + ' ' + y + ' Q' + (x + 4) + ' ' + y + ' ' + a + ' ' + b + ' L' + (x - 1) + ' ' + (y + 1),
        id === 'qwen' ? '#ba6d6689' : '#a65250bd',
      );
  }
  const lower_lid = save();
  const palette = {
    qwen: ['#ca7062b3', '#57313c', '#21182d', '#322237', '#ad554cc4'],
    glm: ['#653640', '#382331', '#231724', '#382331', '#60303b'],
    kimi: ['#774855', maps.kimi.ink, '#35232f', maps.kimi.ink, '#744450'],
  };
  const shades = palette[id] ?? p.tint;
  const ink = ramp(c, cx - 64, cy, cx + 64, cy, shades);
  if (e) {
    c.save();
    if (id === 'kimi') {
      c.translate(0, cy * 0.072);
      c.scale(1, 0.928);
    }
    paint(c, e.lash, ink);
    c.restore();
  }
  else for (const d of [p.lid, ...p.spikes]) paint(c, d, ink);
  if (id === 'deepseek') {
    paint(c, 'M450 316 Q487 290 521 310 Q488 297 450 316', '#b5818860');
    paint(c, 'M507 305 Q526 307 536 319 Q526 311 507 305', '#f1abb74d');
  }
  if (id === 'qwen') {
    // Two fine reflected strokes follow the bend in the lash itself.
    // Keep them inside its alpha, including during the smile handoff.
    c.save();
    c.globalCompositeOperation = 'source-atop';
    paint(c, 'M432 332 Q462 304 478 312 Q454 315 432 332', '#b57b8859');
    paint(c, 'M466 316 Q480 309 502 318 Q491 315 491 318 Q482 313 466 316', '#b59fd28c');
    paint(c, 'M497 316 Q517 321 537 340 Q517 326 497 316', '#7760846b');
    c.restore();
  }
  // Estimate the ink centre for all 33 vertices before adding the crease.
  // Keep pointed corners but filter isolated one-column lash spikes.
  const { data, width, height } = c.getImageData(0, 0, canvas.width, canvas.height);
  // Register the smile to the inked corners, not the padded atlas.
  // Record both edges from temple to nose before adding the crease.
  let leftEdge = width, rightEdge = 0;
  for (let x = 0; x < width; x++) {
    for (let y = 0; y < height; y++) {
      if (data[4 * (y * width + x) + 3] <= 144) continue;
      leftEdge = Math.min(leftEdge, x);
      rightEdge = Math.max(rightEdge, x + 1);
      break;
    }
  }
  const corners = e && !i ? [leftEdge / width, rightEdge / width]
    : [1 - rightEdge / width, 1 - leftEdge / width];
  const profile = [];
  for (let j = 0; j <= 32; j++) {
    const x = Math.round(((e && !i ? j : 32 - j) * (width - 1)) / 32);
    let sum = 0,
      n = 0;
    for (let y = 0; y < height; y++)
      if (data[4 * (y * width + x) + 3] > 128) {
        sum += y;
        n++;
      }
    profile.push(n ? sum / n / height : null);
  }
  const first = profile.find((v) => v != null);
  if (first == null) throw Error(id + ' missing eyelid');
  for (let j = 0; j < profile.length; j++) profile[j] ??= profile[j - 1] ?? first;
  if (e) paint(c, e.fold, null, '#c372655b', 2.2);
  else paint(c, p.fold, '#ac58545e');
  return { profile, corners, art: { sclera, lower_lid, lash_open: save() } };
}
// rig/hd/eyes.cjs pads Nana's painted smile on a 96 x 68 canvas.
// The ink spans x=8.125..93.125 and its centre is near y=30.2.
// Keep the fold and wing intact. Distances below are in pupil spacings.
async function fitSmile(model, side, corners, profile) {
  const [height, rise, bend, alpha, tint] = {
    deepseek: [.429, .031, .042, .88, [1, 1.19, 1.06]],
    qwen: [.435, .034, .032, .78, [1.05, 1.18, 1.17]],
    kimi: [.415, .032, .039, .74, [1.09, 1.29, 1.15]],
    glm: [.47, .036, .022, .88, [1.08, 1.27, 1.09]],
  }[model.id];
  const eyes = model.layers.find(l => l.type === 'face_stack').eyes;
  const d = eyes.centerL[0] - eyes.centerR[0];
  const lash = model.parts['lash_open_' + side];
  const [outer, inner] = corners;
  const w = lash.w * (inner - outer) / .884;
  const h = height * d;
  const x = lash.x + (side === 'R' ? outer : 1 - inner) * lash.w;
  const y = eyes['center' + side][1] - d * rise;
  const plate = model.parts['lash_smile_' + side];
  Object.assign(plate, {
    x: +(x - w * (side === 'R' ? .085 : .031)).toFixed(4),
    y: +(y - .444 * h).toFixed(4), w: +w.toFixed(4), h: +h.toFixed(4),
    bend: bend * d, outerDrop: .016 * d, alpha, tint,
  });

  // Follow both ink centres column by column. A generic parabola misses
  // the swept outer wing by several pixels, leaving a fork during closure.
  const { data, info } = await sharp(path.join(__dirname, '../../characters', model.id, plate.file))
    .extractChannel('alpha').raw().toBuffer({ resolveWithObject: true });
  const iris = model.parts['iris_' + side];
  const axis = profile.map((v, j) => {
    const u = j / (profile.length - 1);
    const x = lash.x + (side === 'R' ? u : 1 - u) * lash.w;
    const col = Math.floor((x - plate.x) / plate.w * info.width);
    if (col < 0 || col >= info.width) return null;
    let sum = 0, n = 0;
    for (let row = 0; row < info.height; row++) {
      if (data[row * info.width + col] <= 144) continue;
      sum += row + .5;
      n++;
    }
    if (!n) return null;
    // The runtime rim filters isolated spikes. Retain their residual
    // offset when mapping the unfiltered artwork into the second UV set.
    const rim = iris.y + iris.h / 2 + eyes.lashProfiles[side][j];
    const offset = lash.y + v * lash.h - rim;
    return +(sum / n / info.height - offset / h).toFixed(5);
  });
  const first = axis.find(v => v != null);
  if (first == null) throw Error(model.id + ' missing smile stroke');
  for (let i = 0; i < axis.length; i++) axis[i] ??= axis[i - 1] ?? first;
  plate.inkAxis = axis;
}

module.exports = async function eyes(model, source, replace) {
  const { id, parts } = model,
    cfg = model.layers.find((l) => l.type === 'face_stack').eyes;
  // Centre deflection on closure (positive down), then thickness of
  // the folded lash. The two poses share the painted outer corners.
  const [blink, laugh, weight, laughWeight] = {
    deepseek: [11, 21, .64, 1.13],
    qwen: [12, 22, .56, .995],
    kimi: [12, 20, .62, 1.14],
    glm: [10, 20, .61, 1.12],
  }[id];
  // The outer corner lies farther inside Qwen's padded lash atlas.
  cfg.closure = { blink, laugh, weight, laughWeight, corner: id === 'qwen' ? .395 : .307 };
  if (id === 'kimi') cfg.closure.softenSpikes = .52;
  const iris = sharp(source('iris')).trim({ threshold: 25 }).resize(560, 672, { fit: 'fill' });
  const ir = parts.iris_L;
  Object.assign(cfg, {
    paintedSize: [ir.w / 50.5, ir.h / 57.5],
    roll: 0,
    maxOpening: 1.4,
    openGain: 0.95,
    reflection: id === 'glm' ? [0, -4, 0.75] : [-1.1, -7.2, 0.99],
    lidShade: 0.105,
    glintSize: 0.75,
    smileWeight: 0.43,
    lashProfiles: {},
  });
  if (id === 'deepseek') {
    Object.assign(cfg, {
      lidShade: 0.105, glintSize: 0.76, reflection: [-1.7, -8.9, 0.99], smileSquint: 0.52, taperLash: true,
    });
    iris.linear([0.934, 0.90, 0.919, 1], [14, 8, 12, 0]);
  }
  if (id === 'qwen') {
    Object.assign(cfg, {
      paintedSize: [ir.w * .913 / 50.5, ir.h * .924 / 57.5],
      lidShade: .074, glintSize: 0.72, reflection: [-.7, -9.7, 0.93], smileSquint: 0.44, taperLash: true,
    });
    // Let the warm bounce light turn with the pupil, rather than baking
    // a horizontal cutoff into the lid. The existing source alpha clips it.
    const light = createCanvas(560, 672), ctx = light.getContext('2d');
    const glow = ctx.createRadialGradient(259, 593, 32, 259, 593, 194);
    glow.addColorStop(0, '#fff0f5a8');
    glow.addColorStop(.44, '#ffd8f164');
    glow.addColorStop(1, '#cebff800');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 560, 672);
    iris.linear([0.90, 0.89, 0.88, 1], [17, 15, 16, 0])
      .composite([{ input: light.toBuffer('image/png'), blend: 'atop' }]);
  }
  if (id === 'glm') {
    Object.assign(cfg, {
      paintedSize: [ir.w * 1.055 / 50.5, ir.h * 1.04 / 57.5],
      glintSize: 0.69, reflection: [-1, -6.1, 0.85], smileSquint: 0.32, taperLash: true,
    });
  }
  if (id === 'kimi') {
    Object.assign(cfg, {
      halfBlinkLift: 4.2, dimReflection: 0.58,
      paintedSize: [ir.w * 1.042 / 50.5, ir.h * 1.035 / 57.5],
      glintSize: 0.71, reflection: [-1.4, -8.4, 0.94], smileSquint: 0.45, taperLash: true,
    });
  }
  for (const side of ['R', 'L']) {
    const frontal = id === 'kimi' || id === 'glm';
    const reflect = frontal && side === 'R';
    const { profile, corners, art } = trace(id, reflect ? 'L' : side);
    const [x, y, w, h] = positions[id][side],
      key = 'iris_' + side,
      eye = parts[key];
    cfg.lashProfiles[side] = profile.map((v, j) => {
      const height = ((profile[j - 1] ?? v) + 2 * v + (profile[j + 1] ?? v)) / 4;
      return +(y + height * h - eye.y - eye.h / 2).toFixed(3);
    });
    await replace(key, iris.clone());
    if (frontal) {
      // Tears and the lash share the same UV coordinates during a blink.
      art.tear = sharp(path.join(__dirname, '../../characters', id, 'parts/tear_L.png'))
        .resize(362, 268, { fit: 'fill' });
    }
    for (const [name, img] of Object.entries(art))
      await replace(name + '_' + side, reflect ? img.flop() : img, { x, y, w, h });
    await fitSmile(model, side, corners, profile);
  }
};
