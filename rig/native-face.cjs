const { surface, paint, ramp, smooth, clamp, mix } = require('./plates.cjs');
const map = require('./portrait-map.cjs');
const names = ['smile', 'calm', 'surprised', 'shy', 'pout', 'laugh', 'serious', 'sad'];
const box = ([x, y, w, h]) => [x - w / 2, y - h / 2, w, h];
function feature(img, bounds) {
  const [cx, cy, w, h] = bounds,
    s = surface(box(bounds), 2);
  s.draw(img);
  const { data, width, height } = s.c.getImageData(0, 0, s.canvas.width, s.canvas.height);
  const matte = [0, 1, 2].map((i) => {
    let sum = 0;
    for (let x = 0; x < width; x++) sum += data[x * 4 + i] + data[4 * ((height - 1) * width + x) + i];
    return sum / (2 * width);
  });
  s.pixels((x, y, a, k) => {
    const dist = Math.max(...matte.map((v, i) => Math.abs(v - a[k + i])));
    const weight = smooth(1, 9, dist) * clamp(0.34 + dist * 0.06);
    for (let i = 0; i < 3; i++) a[k + i] = matte[i] + (a[k + i] - matte[i]) / Math.max(0.01, weight);
    a[k + 3] =
      255 * weight * smooth(1, 0.75, (2 * Math.abs(x - cx)) / w) * smooth(1, 0.7, (2 * Math.abs(y - cy)) / h);
  });
  return s;
}
function eye(t, face, p, i) {
  const { save, fox, B, sheets } = t;
  const e = p.eyes[i],
    side = i ? 'L' : 'R',
    tag = '_' + side;
  const { rect, cy } = e,
    [x, y, rx, ry] = e.iris;
  const ink = fox ? '#432529' : '#774341';
  const white = surface(rect, 2),
    c = white.c;
  paint(c, e.inner, ramp(c, x, cy - 21, x, cy + 14, ['#baadbd', '#d1c2ce', '#e1d4db', '#fffafb', '#fffcfc']));
  save('sclera' + tag, white);
  const iris = surface(box([x, y, 2 * rx + 6, 2 * ry + 6]), 2);
  iris.draw(sheets[2]);
  iris.pixels((u, v, a, k) => {
    const du = (u - x) / rx,
      dv = (v - y) / ry,
      r = Math.hypot(du, dv);
    const top = e.top[1] + (e.top[du < 0 ? 0 : 2] - e.top[1]) * Math.abs(du);
    const pigment = [a[k], a[k + 1], a[k + 2]];
    let color = mix(pigment, p.tone, smooth(top + 4, top - 1, v));
    const light = fox ? [211, 197, 203] : [226, 214, 224];
    color = mix(color, light, smooth(e.bottom - 1, e.bottom + 2, v));
    if (r > 0.83 && a[k] > 219 && a[k + 1] > 212)
      color = mix(color, mix(p.tone, light, clamp(0.4 + dv * 0.6)), smooth(0.83, 0.97, r));
    color = mix(color, p.tone, smooth(0.92, 1.03, r) * 0.82);
    for (let j = 0; j < 3; j++) a[k + j] = color[j];
    a[k + 3] = 255 * smooth(1.017, 0.97, r);
  });
  save('iris' + tag, iris);
  const upper = surface(rect, 2);
  paint(upper.c, e.fold, null, '#c3726549', 2.3);
  paint(
    upper.c,
    e.lash,
    ramp(upper.c, x - 64, cy, x + 64, cy, [ink, p.ink, fox ? '#140f18' : '#211420', p.ink, ink]),
  );
  upper.c.globalCompositeOperation = 'source-atop';
  upper.c.globalAlpha = 0.75;
  upper.draw(sheets[2]);
  upper.c.globalAlpha = 1;
  upper.pixels((u, v, a, k) => {
    if (a[k + 3] > 100 && a[k] > 105) {
      let f = smooth(100, 192, a[k]);
      for (let j = 0; j < 3; j++) a[k + j] += ([93, 47, 47][j] - a[k + j]) * f;
    }
  });
  save('lash_open' + tag, upper);
  const low = surface(rect, 2);
  paint(low.c, e.rim, null, '#994e50a5', 1.55);
  for (let j = 0; j < 3; j++) {
    const dx = i ? 1 : -1,
      tx = x + dx * (19 + 10 * j),
      ty = e.bottom - 2 - j * 3;
    paint(low.c, 'M' + tx + ' ' + ty + ' l' + dx * 5 + ' 5', null, '#bb645a88', 1.35);
  }
  save('lower_lid' + tag, low);
  const shut = surface(e.crease, 2);
  paint(shut.c, e.shut, p.ink);
  shut.c.globalCompositeOperation = 'source-atop';
  shut.c.globalAlpha = 0.73;
  shut.draw(sheets[6]);
  shut.pixels((u, v, a, k) => {
    if (a[k] > 113) for (let j = 0; j < 3; j++) a[k + j] = [90, 42, 46][j];
  });
  save('lash_smile' + tag, shut, B, [x - e.crease[2] / 2, cy - e.crease[3] * 0.48, ...e.crease.slice(2)]);
  const brow = surface([x - 99, 380, 206, 128], 2);
  paint(brow.c, p.brows[i], p.browInk);
  save('brow' + tag, brow);
  const tear = surface(rect, 2),
    tc = tear.c;
  tc.translate(x + (i ? 31 : -31), e.bottom - 4);
  tc.scale(i ? 1 : -1, 1);
  paint(
    tc,
    'M-20 4 Q-3 5 6 -5 Q14 -14 18 -5 C24 4 6 8 -20 4',
    ramp(tc, 0, -10, 1, 6, ['#ecf6ffb9', '#b2bada90', '#babbd6dc', '#fffaf9db']),
    '#91637373',
    1.2,
  );
  paint(tc, 'M-15 4 Q0 3 7 -3 Q3 4 -15 4 M12 -6 Q19 -7 15 -1 Q11 0 12 -6', '#fff');
  save('tear' + tag, tear);
  face.eyes.socket[side] = { cy: B(0, cy)[1], profile: e.profile };
  face.eyes['center' + side] = B(x, y);
  face['blush' + side] = B(x + (i ? 13 : -13), e.bottom + 22);
}
module.exports = function faceParts(t) {
  const { id, fox, B, bx, by, save, layer, model, sheets } = t,
    p = map[id];
  const base = surface([365, 198, 460, 540], 2.2),
    c = base.c;
  paint(c, p.face, '#ffe7da', fox ? '#612e30' : '#97574c', 2.9);
  base.pixels((x, y, a, k) => {
    if (a[k + 3] < 1 || a[k + 1] < 160) return;
    const z = (x - bx) / 190;
    const cheek = Math.exp(-((Math.abs(z) - 0.6) ** 2) * 14 - ((y - 555) / 53) ** 2);
    const edge = smooth(0.75, 1.12, Math.abs(z));
    const rgb = mix(
      mix(p.skin, p.tint, cheek * (fox ? 0.32 : 0.35)),
      [202, 121, 113],
      edge * 0.4 + smooth(451, 312, y) * 0.14,
    );
    for (let i = 0; i < 3; i++) a[k + i] = rgb[i];
  });
  save('face_base', base);
  const face = {
    portrait: true,
    mouthCenter: B(...p.mouth),
    domeCenter: B(bx, 518),
    domeRadii: [117, 106],
    baseBlushAlpha: 0,
    outerBlushAlpha: 0,
    lipBlushAlpha: 0,
    blushRx: 38,
    blushRy: 19,
    poutBandV: 0.69,
    laughOpening: p.expressions.laugh.mouthOpen,
    eyes: {
      socket: {},
      highlights: [],
      irisR: 'iris_R',
      irisL: 'iris_L',
      gazeRangeX: fox ? 6 : 7.4,
      gazeRangeY: fox ? 3.1 : 4.2,
      hingeOffsetY: fox ? 4.5 : 6.3,
      restLidY: B(0, 511)[1],
    },
  };
  layer('face_stack', undefined, face);
  for (let i = 0; i < 2; i++) eye(t, model.layers.at(-1), p, i);
  save('nose', feature(sheets[2], p.nose));
  for (let [i, b] of p.lips.entries()) {
    const s = feature(sheets[i + 1], b),
      pos = box([...p.mouth, ...b.slice(2)]);
    save('mouth_' + names[i], s, B, pos);
    if (i === (fox ? 5 : 2)) save('mouth_open', s, B, pos);
  }
  for (const side of ['R', 'L'])
    layer('eyebrow', 'brow_' + side, {
      side,
      sign: side === 'R' ? -1 : 1,
      tiltRange: fox ? 13 : 15,
      liftRange: 14,
      alpha: fox ? 0.88 : 0.77,
    });
  model.physics.expressions = p.expressions;
};
