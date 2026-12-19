// Offline texture compiler. Keep the original sheets local. Runtime only needs
// the PNG parts and character.json. Coordinates are measured with sheets.cjs.
const fs = require('node:fs'),
  path = require('node:path');
const { createCanvas, loadImage, Path2D } = require('@napi-rs/canvas');
const { sheet, portraits } = require('./sheets.cjs');
const settings = require('./landmarks.cjs');
const root = path.resolve(__dirname, '..');
const clamp = (x) => Math.max(0, Math.min(1, x));
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const smooth = (a, b, x) => {
  const u = clamp((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};
const bell = (x, y) => Math.exp(-(x * x + y * y));
const at = (cx, cy, w, h) => [cx - w / 2, cy - h / 2, w, h];
function surface(rect, density = 2) {
  const [x, y, w, h] = rect;
  const canvas = createCanvas(Math.round(w * density), Math.round(h * density));
  const c = canvas.getContext('2d');
  c.scale(density, density);
  c.translate(-x, -y);
  c.imageSmoothingQuality = 'high';
  const pixels = (fn) => {
    const im = c.getImageData(0, 0, canvas.width, canvas.height);
    const data = im.data;
    for (let j = 0, i = 0; j < canvas.height; j++)
      for (let k = 0; k < canvas.width; k++, i += 4)
        fn(x + (k + 0.5) / density, y + (j + 0.5) / density, data, i);
    c.save();
    c.resetTransform();
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.putImageData(im, 0, 0);
    c.restore();
  };
  return { canvas, c, rect, pixels };
}
function fill(c, d, color) {
  c.fillStyle = color;
  c.fill(new Path2D(d));
}
function ramp(c, x, y, dx, dy, stops) {
  const g = c.createLinearGradient(x, y, dx, dy);
  stops.forEach(([t, color]) => g.addColorStop(t, color));
  return g;
}
function original(id, filename) {
  return fs.readFileSync(path.join(__dirname, 'base', id, filename));
}
// Remove tiny disconnected antialiasing remnants of tapered folds.
function clearDust(canvas) {
  const c = canvas.getContext('2d'),
    { width: w, height: h } = canvas;
  const im = c.getImageData(0, 0, w, h),
    a = im.data,
    seen = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (seen[i] || a[4 * i + 3] < 15) continue;
    const q = [i];
    seen[i] = 1;
    for (let j = 0; j < q.length; j++)
      for (const n of [q[j] - 1, q[j] + 1, q[j] - w, q[j] + w]) {
        if (!seen[n] && a[4 * n + 3] > 14) {
          q.push(n);
          seen[n] = 1;
        }
      }
    if (q.length < 64) for (const k of q) a[k * 4 + 3] = 0;
  }
  c.resetTransform();
  c.clearRect(0, 0, w, h);
  c.putImageData(im, 0, 0);
}
async function build(id) {
  const profile = portraits[id],
    p = settings[id];
  const [cx, chin] = profile.centre;
  const toWorld = (x, y) => [cx + (x - 380) / 2, chin + (y - 560) / 2].map((x) => +x.toFixed(3));
  const dir = path.join(root, 'characters', id);
  const model = JSON.parse(original(id, 'character.json'));
  // The pendants on the extended sleeves reach well beyond the hands.
  if (id === 'qwen') model.camera.fullWorldW = 2480;
  const layer = (key) => model.layers.find((l) => l.type === key);
  const face = layer('face_stack');
  const parts = model.parts;
  const save = (key, s, x = s.rect[0], y = s.rect[1]) => {
    const {
      canvas,
      rect: [, , w, h],
    } = s;
    const [wx, wy] = toWorld(x, y);
    parts[key] = {
      file: 'parts/' + key + '.png',
      texW: canvas.width,
      texH: canvas.height,
      x: wx,
      y: wy,
      w: w / 2,
      h: h / 2,
    };
    if (key.startsWith('lash_open')) clearDust(canvas);
    fs.writeFileSync(path.join(dir, parts[key].file), canvas.toBuffer('image/png'));
  };
  const B = [];
  for (let n = 1; n <= 8; n++) B[n] = await sheet(id, n, 2);
  const sample = (n, rect, d = 2) => {
    const s = surface(rect, d);
    s.c.drawImage(B[n], 0, 0, 760, 760);
    return s;
  };
  // Keep the brush strokes and glints. Unmatte each island against its own
  // local complexion. Avoid colour fringes as it moves over the cheek.
  function pigment(n, box, contrast = 1) {
    const [x, y, w, h] = box;
    const s = sample(n, at(...box), n === 2 && w <= 36 ? 3 : 2);
    const im = s.c.getImageData(0, 0, s.canvas.width, s.canvas.height);
    const matte = [0, 1, 2].map((k) => {
      let sum = 0;
      for (let i = 0; i < im.width; i++)
        sum += im.data[4 * i + k] + im.data[(im.height - 1) * im.width * 4 + 4 * i + k];
      return sum / (2 * im.width);
    });
    s.pixels((u, v, a, i) => {
      const delta = Math.max(...matte.map((b, k) => Math.abs(a[i + k] - b)));
      const coverage = smooth(0.5, 10, delta) * clamp(delta * 0.052 + 0.28);
      const edge = smooth(1, 0.74, Math.abs((2 * (u - x)) / w)) * smooth(1, 0.69, Math.abs((2 * (v - y)) / h));
      for (let k = 0; k < 3; k++)
        a[i + k] = matte[k] + ((a[i + k] - matte[k]) * contrast) / Math.max(0.01, coverage);
      a[i + 3] = 255 * coverage * edge;
    });
    return s;
  }
  const mouthKeys = ['smile', 'calm', 'surprised', 'shy', 'pout', 'laugh', 'serious', 'sad'];
  p.lips.forEach((box, i) => {
    const s = pigment(i + 1, box, i === 2 || i === 5 ? 1 : 1.05);
    const [, , , h] = box;
    const y = p.lipY + (i === 2 ? h * 0.15 : i === 5 && id !== 'gpt' ? h * 0.14 : 0) - h / 2;
    save('mouth_' + mouthKeys[i], s, 380 - box[2] / 2, y);
    if ((i === 5 && id !== 'gpt') || (i === 2 && id === 'gpt')) save('mouth_open', s, 380 - box[2] / 2, y);
  });
  const nose = pigment(2, p.nose);
  save('nose', nose, 380 - p.nose[2] / 2);
  face.mouthCenter = toWorld(380, p.lipY);
  face.portrait = true;
  face.laughOpening = p.expressions.laugh.mouthOpen;
  face.lipBlushAlpha = 0;
  face.eyes.highlights = [];
  face.eyes.gazeRangeX = id === 'gpt' ? 6.8 : 7.5;
  face.eyes.gazeRangeY = id === 'gpt' ? 3.5 : 4.6;
  face.eyes.hingeOffsetY = id === 'gpt' ? 4 : 6;
  face.eyes.restLidY = toWorld(380, profile.eyeY)[1];
  // Heights (in world units) along the lower margin of the open lash.
  face.eyes.lidProfile =
    id === 'deepseek'
      ? [-3, -13, -16, -14, 2]
      : id === 'qwen'
        ? [-1, -9, -12, -11, -2]
        : [-1, -8, -10, -10, -6];
  model.physics.expressions = p.expressions;
  for (const [idx, side] of ['R', 'L'].entries()) {
    const mirror = side === 'R';
    const [ix, iy, rx, ry] = p.eyes[idx];
    const suffix = '_' + side;
    const eyeRect = [410, profile.eyeY - 60, 178, 119];
    const plane = (rect = eyeRect) => {
      const [x, y, w, h] = rect;
      const s = surface(mirror ? [760 - x - w, y, w, h] : rect);
      if (mirror) {
        s.c.translate(760, 0);
        s.c.scale(-1, 1);
      }
      return s;
    };
    const centreX = mirror ? 760 - ix : ix;
    face.eyes['center' + side] = toWorld(
      mirror ? 380 - profile.halfSpan : 380 + profile.halfSpan,
      profile.eyeY,
    );
    face['blush' + side] = toWorld(mirror ? 267 : 493, profile.eyeY + 59);
    const sc = plane();
    const cy = profile.eyeY;
    const shadow = ramp(sc.c, 440, cy - 29, 447, cy + 10, [
      [0, '#c5b5c6'],
      [0.65, '#ddd5e8'],
      [0.72, '#fffcfa'],
      [1, '#fffffe'],
    ]);
    fill(sc.c, p.aperture, shadow);
    sc.c.globalCompositeOperation = 'source-atop';
    sc.c.fillStyle = ramp(sc.c, centreX + 28, cy, centreX + 63, cy, [
      [0, '#ffa69a00'],
      [1, '#eea79e25'],
    ]);
    sc.c.fillRect(400, cy - 70, 200, 145);
    // Feather the inside canthus into the skin. The shadow runs on a
    // diagonal while the opaque centre keeps the iris coverage unchanged.
    sc.pixels((u, v, a, i) => {
      const x = mirror ? 760 - u : u;
      const inner = id === 'deepseek' ? 430 : id === 'gpt' ? 422 : 426;
      const soften = smooth(inner, inner + 23, x);
      a[i + 3] *= 0.19 + 0.81 * soften;
    });
    save('sclera' + suffix, sc);

    // Sample the original iris, including its pupil, tiny reflections and rim.
    // Only fill pixels concealed by the lids. The iris translates rigidly
    // behind a separate deforming aperture, even in a one-sided wink.
    const ir = sample(2, at(ix, iy, Math.ceil(rx) * 2 + 6, Math.ceil(ry) * 2 + 6));
    ir.pixels((x, y, a, i) => {
      const u = (x - ix) / rx,
        v = (y - iy) / ry,
        r = Math.hypot(u, v);
      const top =
        id === 'gpt'
          ? 342 + (centreX - 475) * 0.1 + u * u * 2
          : id === 'deepseek'
            ? 311 + u * u * 7
            : 324 + u * u * 5;
      const outward = mirror ? -u : u;
      const bottom = id === 'gpt' ? 383 + outward : id === 'deepseek' ? 372 + 4 * outward : 373 + outward;
      const t = smooth(top + 6, top + 1, y);
      const fillColour = mix(p.pupilTone, [217, 212, 244], clamp(0.25 + 0.65 * v));
      const source = [a[i], a[i + 1], a[i + 2]];
      let color = mix(source, p.pupilTone, t * 0.98);
      if (y > bottom - 1)
        color = mix(color, id === 'deepseek' ? [180, 213, 234] : fillColour, smooth(bottom - 1, bottom + 1, y));
      if (r > 0.88 && source[0] > 228 && source[1] > 220) color = mix(color, fillColour, smooth(0.9, 1, r));
      color = mix(color, p.pupilTone, smooth(0.937, 1.04, r) * 0.67);
      for (let j = 0; j < 3; j++) a[i + j] = color[j];
      a[i + 3] = 255 * smooth(1.017, 0.971, r);
    });
    save('iris' + suffix, ir);

    const lash = plane(),
      c = lash.c;
    const ink = ramp(
      c,
      423,
      0,
      566,
      0,
      p.tint.map((color, i) => [[0, 0.23, 0.48, 0.79, 1][i], color]),
    );
    fill(c, p.fold, '#bf696669');
    c.save();
    c.translate(0, 1.3);
    c.shadowColor = '#b15a59b0';
    c.shadowBlur = 7;
    fill(c, p.lid, '#b96c6380');
    c.restore();
    fill(c, p.lid, ink);
    p.spikes.forEach((d) => fill(c, d, ink));
    c.save();
    c.clip(new Path2D(p.lid));
    c.globalAlpha = 0.42;
    // Borrow pigment from the less occluded eye on the sheet.
    c.drawImage(B[2], 0, 0, 760, 760);
    c.restore();
    save('lash_open' + suffix, lash);
    const low = plane([418, cy + 8, 144, 44]);
    fill(low.c, p.rim, '#8a494bcc');
    for (let [x, y, x1, y1] of p.ticks) {
      fill(
        low.c,
        'M' + x + ' ' + y + ' Q' + (x + 4) + ' ' + y + ' ' + x1 + ' ' + y1 + ' L' + (x - 1) + ' ' + (y + 1),
        '#a652509b',
      );
    }
    save('lower_lid' + suffix, low);
    const brow = plane([407, 215, 169, 71]);
    fill(brow.c, p.brow, p.browColor);
    save('brow' + suffix, brow);
    const slit = p.slit[idx];
    const closed = sample(6, at(...slit));
    // The closed eye on B06 is crossed by loose hair. Limit the lash to its
    // curved outline, then extend the ink at the temples UNDER the moving fringe.
    const paths = {
      deepseek: [
        'M0 25 Q11 28 22 18 Q15 19 11 13 Q20 17 30 12 Q24 9 23 3 Q30 13 46 8 Q41 6 41 2 Q46 7 57 6 C78 5 102 18 106 32 Q72 6 25 31 L10 40 L14 33 Z',
        'M5 30 C17 10 41 4 61 6 Q73 8 77 1 Q77 6 73 9 Q82 14 90 7 Q89 12 84 14 Q94 20 105 15 L98 21 Q107 27 118 27 L105 32 L108 38 C72 12 34 7 5 30',
      ],
      gpt: [
        'M0 24 Q20 25 36 17 Q29 15 27 11 Q38 16 52 12 Q75 5 103 17 Q111 21 118 32 C87 14 55 20 21 34 L25 30 Q14 30 0 24',
        'M4 26 C18 10 48 5 70 11 Q90 16 100 11 L94 17 Q116 25 132 25 Q122 29 107 31 L114 36 Q55 11 4 26',
      ],
      qwen: [
        'M0 28 Q14 30 30 18 Q23 18 20 12 Q30 17 44 10 Q40 8 40 4 Q48 10 57 7 Q87 2 113 29 Q66 9 21 38 L25 33 Q12 34 0 28',
        'M4 25 C21 7 38 4 57 8 Q68 9 71 0 Q71 6 69 9 Q82 15 92 8 Q90 13 84 15 Q98 25 117 24 Q111 29 97 29 L102 35 Q60 8 4 25',
      ],
    };
    const clip = surface(at(...slit));
    clip.c.translate(clip.rect[0], clip.rect[1]);
    fill(clip.c, paths[id][idx], '#fff');
    const mask = clip.c.getImageData(0, 0, clip.canvas.width, clip.canvas.height).data;
    closed.pixels((u, v, a, i) => {
      const ink = id === 'gpt' ? [105, 83, 124] : id === 'deepseek' ? [59, 34, 42] : [45, 31, 56];
      const t = smooth(ink[0] + 45, ink[0] + 108, a[i]) * 0.78;
      const x = (u - closed.rect[0]) / slit[2];
      for (let k = 0; k < 3; k++) a[i + k] = a[i + k] * (1 - t) + ink[k] * t;
      a[i + 3] = mask[i + 3] * smooth(0, 0.044, x) * smooth(1, 0.955, x);
    });
    // A fine secondary crease follows the smiling eyelid.
    const resting = surface([0, 0, slit[2], slit[3] + 12]);
    resting.c.drawImage(closed.canvas, 0, 10, slit[2], slit[3]);
    if (mirror) {
      resting.c.translate(slit[2], 0);
      resting.c.scale(-1, 1);
    }
    resting.c.scale(slit[2] / 114, slit[3] / 42);
    fill(resting.c, 'M10 22 Q41 -9 89 16 Q41 -3 10 22', '#be6a646e');
    save(
      'lash_smile' + suffix,
      resting,
      (mirror ? 380 - profile.halfSpan : 380 + profile.halfSpan) - slit[2] / 2,
      cy - slit[3] / 2 - 7,
    );
    const [tx, ty, tw, th] = p.tear;
    const tear = plane([tx - tw - 3, ty - th - 3, tw * 2 + 6, th * 2 + 6]);
    const tc = tear.c;
    tc.translate(tx, ty);
    tc.rotate(0.24);
    tc.scale(tw / 20, th / 14);
    const drop = new Path2D('M-18 -2 C-8 -3 -4 -6 4 -4 C15 -5 18 3 14 9 C9 15 2 8 -5 5 Q-13 1 -18 -2');
    tc.fillStyle = ramp(tc, 0, -4, 0, 12, [
      [0, '#ffffffbd'],
      [0.35, '#bcdaf586'],
      [0.83, '#f2fafcd0'],
      [1, '#c0adc6bf'],
    ]);
    tc.fill(drop);
    tc.strokeStyle = '#9c709264';
    tc.lineWidth = 1.1;
    tc.stroke(drop);
    fill(tc, 'M-15 -1 Q6 -7 10 -1 Q0 -3 -15 -1 M5 8 Q12 11 13 3 Q15 14 5 8', '#ffffff');
    save('tear' + suffix, tear);
  }
  await skinAndHair({ id, p, profile, parts, model, save, sample, layer, face, toWorld, dir, cx, chin });
  fs.writeFileSync(path.join(dir, 'character.json'), JSON.stringify(model, null, 2) + '\n');
  await require('./hd/build.cjs')(id);
  console.log(id, Object.keys(parts).length, 'parts');
}
async function main() {
  const ids = process.argv.slice(2);
  for (const id of ids.length ? ids : Object.keys(settings)) await build(id);
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

async function skinAndHair({
  id,
  p,
  profile,
  parts,
  model,
  save,
  sample,
  layer,
  face,
  toWorld,
  dir,
  cx,
  chin,
}) {
  const base = JSON.parse(original(id, 'character.json')).parts;
  const isWhale = id === 'deepseek',
    isDragon = id === 'gpt';
  const head = base.face_base;
  const frame = [380 + 2 * (head.x - cx), 560 + 2 * (head.y - chin), head.w * 2, head.h * 2];
  const skin = surface(frame);
  const src = await loadImage(original(id, head.file));
  skin.c.drawImage(src, ...frame);
  const blushY = profile.eyeY + (isWhale ? 62 : 55);
  const cheek = sample(2, [230, blushY - 28, 300, 61]);
  const raw = cheek.c.getImageData(0, 0, 600, 122).data;
  const width = skin.canvas.width;
  // Retain the silhouette and ear island from the approved layout. Use the
  // blush pigment and hatch strokes on each cheek from the original sheet.
  const mask = skin.c.getImageData(0, 0, width, skin.canvas.height).data;
  skin.pixels((x, y, a, i) => {
    if (!a[i + 3] || (id === 'qwen' && x > 556 && y > 323)) return;
    const dx = Math.abs(x - 380),
      dy = y - blushY;
    let rgb = mix(p.complexion, [228, 176, 187], 0.36 * smooth(342, 204, y) + 0.12 * smooth(131, 189, dx));
    const flush = bell((dx - 111) / 59, dy / 38);
    rgb = mix(rgb, p.blush, 0.58 * flush);
    if (dx > 44 && dx < 150 && dy >= -28 && dy < 32) {
      const k = (Math.floor((dy + 28) * 2) * 600 + Math.floor(2 * (x - 230))) * 4;
      if (raw[k] > 237 && raw[k + 1] > 173 && raw[k + 2] > 167) {
        rgb = mix(
          rgb,
          [raw[k], raw[k + 1], raw[k + 2]],
          0.94 * smooth(148, 125, dx) * smooth(-27, -8, dy) * smooth(32, 11, dy),
        );
      }
    }
    const edge = (dist) =>
      1 - Math.min(mask[i + 4 * dist] || 0, mask[i - 4 * dist] || 0, mask[i + width * 4 * dist] || 0) / 255;
    a[i + 3] = 255 * smooth(0.24, 0.78, a[i + 3] / 255);
    rgb = mix(rgb, p.outline, 0.045 * edge(12) + 0.06 * edge(6) + 0.88 * smooth(0.24, 0.68, edge(5)));
    for (let k = 0; k < 3; k++) a[i + k] = rgb[k];
  });
  save('face_base', skin);
  // Reproject a band of the painted inner locks from B02 over the rear mesh.
  // Mirrored UV seams only occur in narrow regions hidden by the head/neck.
  const nape = surface([96, 308, 568, 450], 1.5);
  const ref = sample(2, [0, 0, 760, 760], 1).c.getImageData(0, 0, 760, 760).data;
  const band = isWhale ? [254, 293, 548, 580] : isDragon ? [257, 288, 535, 586] : [248, 287, 531, 601];
  const ping = (v) => 1 - Math.abs((((v % 2) + 2) % 2) - 1);
  nape.pixels((x, y, a, i) => {
    const dx = Math.abs(x - 380),
      t = (y - 545) / 100;
    const shift = 3 * t * t + 3 * Math.sin(x / 42 + 1.4 * t);
    const u = band[0] + (band[1] - band[0]) * ping((dx + shift - 83) / 54);
    const v = band[2] + (band[3] - band[2]) * ping((y - 462) / 207);
    const k = (Math.round(v) * 760 + Math.round(u)) * 4;
    const rgb = isWhale ? [54, 65, 112] : isDragon ? [196, 186, 221] : [131, 143, 211];
    const safe = Math.max(...rgb.map((v, j) => Math.abs(ref[k + j] - v))) < 29;
    for (let j = 0; j < 3; j++)
      a[i + j] =
        (safe ? 0.54 * ref[k + j] + 0.46 * rgb[j] : rgb[j]) + 3 * Math.sin((dx + 0.06 * (y - 550)) / 11);
    a[i + 3] = 255 * smooth(310, 450, y) * smooth(760, 633, y) * smooth(276, 132, dx);
  });
  save('nape', nape);
  model.layers = model.layers.filter((l) => l.tex !== 'nape');
  const backIndex = model.layers.findIndex((l) => l.type === 'back_curtain');
  model.layers.splice(backIndex + 1, 0, {
    type: 'back_curtain',
    tex: 'nape',
    grid: [16, 16],
    headZ: 0.16,
    ampX: 8,
    ampY: 5,
    crownRange: [0.28, 0.94],
    rippleX: 1,
    rippleY: 1,
    yawLag: 1,
  });
  require('./temples.cjs')({ id, save, surface, model, ramp, smooth, ref });
  // A separate articulated neck fits underneath the chin and stops just
  // inside the collar lining. Positions are pinned to the torso at its base.
  await require('./collar.cjs')({ id, save, surface, ramp, fill, smooth });
  model.layers = model.layers.filter((l) => l.type !== 'neck');
  model.layers.splice(model.layers.indexOf(layer('torso_overlay')) + 1, 0, {
    type: 'neck',
    tex: 'neck',
    grid: [12, 22],
    chin,
    anchor: chin + (isWhale ? 6 : 15),
  });
  face.poutBandV = 0.726;
  // Front-view proportions. Preserve the source aspect ratio around the
  // temples. Distribute the rest of the length along the outer curls.
  if (isDragon) {
    const hair = layer('back_curtain');
    model.layers.splice(model.layers.indexOf(hair), 1);
    model.layers.unshift(hair);
    for (const l of model.layers.filter((l) => l.type === 'articulated_wing')) {
      const e = base[l.tex],
        pivot = l.pivot[0];
      parts[l.tex] = { ...e, x: pivot + (e.x - pivot) * 1.105 + 42 * l.sign, w: e.w * 1.105 };
      l.span = 644;
    }
    Object.assign(layer('whip_tail'), {
      grid: [18, 52],
      idleRoot: [1150, 1440],
      idleLen: 1060,
      activeLen: 966,
      wagCenter: [960, 1410],
      wagHalfSpan: 159,
      idleWidth: 500,
      activeWidth: 480,
      idleBaseTheta: 0.86,
      idlePowAmp: -2.32,
      idlePowExp: 2.25,
      idleSinAmp: 0.02,
      rigidTipStartT: 0.94,
      maxStepRad: 0.077,
      chainWeight: 0.45,
      centreline: [
        0.55, 0.55, 0.525, 0.48, 0.43, 0.365, 0.3, 0.25, 0.2, 0.17, 0.19, 0.26, 0.36, 0.465, 0.538, 0.576,
        0.578, 0.56, 0.54, 0.52, 0.46,
      ],
    });
    for (const l of model.layers.filter((l) => l.type === 'bell_arm')) {
      l.drapeStart = 1170;
      l.grid = [22, 58];
    }
    for (const h of model.layers.filter((l) => l.type === 'head_accessory')) h.depthZ = 0.28;
  }
  const back = layer('back_curtain');
  const bounds = isWhale
    ? [
        295,
        1475,
        [
          [0, 0.78],
          [0.1, 0.7],
          [0.22, 0.66],
          [0.37, 0.68],
          [0.56, 0.82],
          [1, 0.74],
        ],
      ]
    : isDragon
      ? [
          251,
          1540,
          [
            [0, 0.8],
            [0.1, 0.66],
            [0.22, 0.69],
            [0.36, 0.65],
            [0.65, 0.73],
            [1, 0.69],
          ],
        ]
      : [
          260,
          1345,
          [
            [0, 0.93],
            [0.2, 0.8],
            [0.4, 0.77],
            [0.62, 0.83],
            [1, 0.78],
          ],
        ];
  Object.assign(back, {
    grid: [36, 52],
    crownRange: [0.09, 0.39],
    headZ: 0.12,
    waveStart: 0.13,
    ampX: 46,
    ampY: 18,
    yawLag: 8,
    silhouette: {
      cx,
      top: bounds[0],
      end: bounds[1],
      widths: bounds[2],
      shade: isWhale ? [0.7, 0.7, 0.78] : isDragon ? [0.71, 0.66, 0.84] : [0.7, 0.7, 0.87],
    },
  });
  if (isWhale) {
    Object.assign(layer('whip_tail'), {
      idleWidth: 343,
      activeWidth: 344,
      chainWeight: 0.6,
      idleBaseTheta: 2.24,
      swishCoeffs: [1.03, 0.62, 0.3],
      centreline: [0.56, 0.56],
    });
    layer('head_accessory').depthZ = 0.3;
  } else if (isDragon) {
    parts.ahoge = { ...base.ahoge, y: 178.5, h: 98 };
    Object.assign(layer('ahoge_spring'), { pivot: [949, 273], gain: 0.27, rootAt: [0.46, 0.96] });
    for (const l of model.layers.filter((x) => x.type === 'soft_ear')) {
      parts[l.tex] = { ...base[l.tex], y: base[l.tex].y - 7 };
      l.depthZ = 0.18;
      l.flatGain = 0.48;
    }
  }
  await require('./cuffs.cjs')({ id, dir, parts, original });
  await require('./garments.cjs')({ id, dir, parts, original, cx, chin });
  await require('./accessories.cjs')({ id, model, base, parts, layer, cx, chin, save, surface, clearDust });
  Object.assign(layer('front_bangs'), {
    grid: [38, 34],
    ampX: 16,
    ampY: 8,
    templeX: cx,
    eyeY: face.eyes.restLidY,
    fringeLift: isWhale ? 6 : isDragon ? 3 : 7.8,
    softShadow: isDragon ? 0.085 : 0.12,
  });
  for (const l of model.layers.filter((x) => x.type === 'eyebrow')) {
    Object.assign(l, { alpha: isDragon ? 0.69 : 0.83, tiltRange: isDragon ? 17 : 15, liftRange: 17 });
  }
}
