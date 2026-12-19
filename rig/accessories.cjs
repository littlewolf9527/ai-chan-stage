// Local cut lines on B02. The hat crest, earring and tassel are distinct
// attachments; only the free pendants receive the charm spring.
const path = require('node:path');
const { loadImage, Path2D } = require('@napi-rs/canvas');
async function accessories({ id, model, base, parts, layer, cx, chin, save, surface, clearDust }) {
  const isWhale = id === 'deepseek';
  if (id === 'gpt') return;
  const raw = await loadImage(path.join(__dirname, '../raw_sources', id, 'items/B02_表情_平静.png'));
  const [bx, by, factor] = isWhale ? [605.5, 830.5, 0.952] : [576.5, 760, 1.008];
  const cut = (key, x, y, w, h, d, ox = 0, oy = 0) => {
    const m = surface([0, 0, w * factor, h * factor], 1.5);
    m.c.scale(factor, factor);
    m.c.clip(new Path2D(d));
    m.c.drawImage(raw, -x, -y);
    // Flood only from outside. The crest and the recessed gold settings
    // have genuine white brush glints that must remain opaque.
    const { width: tw, height: th } = m.canvas;
    const buf = m.c.getImageData(0, 0, tw, th).data;
    const outer = new Uint8Array(tw * th);
    const stack = [0];
    outer[0] = 1;
    for (let j = 0; j < stack.length; j++) {
      const i = stack[j];
      for (const k of [i - 1, i + 1, i - tw, i + tw]) {
        if (k < 0 || k >= tw * th || outer[k]) continue;
        if (buf[4 * k + 3] < 128 || Math.min(buf[4 * k], buf[4 * k + 1], buf[4 * k + 2]) > 202) {
          outer[k] = 1;
          stack.push(k);
        }
      }
    }
    m.pixels((u, v, a, i) => {
      const brightness = Math.min(a[i], a[i + 1], a[i + 2]);
      const hatEdge =
        (v < 120 || u < 170 || (u < 247 && v < 171)) && !(u > 451 && u < 583 && v > 58) && !(u > 94 && v > 251);
      if (isWhale || (outer[i / 4] && (key === 'silk_drop' || (key === 'beret_hat' && hatEdge)))) {
        const coverage = Math.max(0, Math.min(1, (249 - brightness) / (isWhale ? 142 : 68)));
        a[i + 3] *= coverage;
        for (let k = 0; k < 3; k++) a[i + k] = 255 - (255 - a[i + k]) / Math.max(0.01, coverage);
      }
      if (key.startsWith('earring') && a[i + 2] > a[i] + 37) a[i + 3] *= 0.08;
    });
    if (key !== 'beret_hat') clearDust(m.canvas);
    save(key, m, 380 + (x - bx) * factor + ox, 560 + (y - by) * factor + oy);
  };
  if (isWhale) {
    cut(
      'ahoge',
      200,
      0,
      393,
      260,
      'M40 215 C74 109 197 32 263 26 C344 11 391 71 374 145 L367 145 C326 9 115 121 106 209 Q111 246 158 209 C129 268 77 275 40 215 Z',
      -3,
      11,
    );
    Object.assign(layer('ahoge_spring'), { pivot: [935, 249], rootAt: [0.94, 0.55], gain: 0.22, depthZ: 0.31 });
    // The illustration already includes the blue ribbon on each fin.
    // Keep both on the same mesh, with a stiff root and a flexible fin tip.
    model.layers = model.layers.filter((l) => !l.tex?.startsWith('ear_bow_'));
    delete parts.ear_bow_L;
    delete parts.ear_bow_R;
    for (const l of model.layers.filter((l) => l.type === 'soft_ear')) {
      Object.assign(l, { depthZ: 0.39, rootIn: 3, rootOut: 72, flatGain: 0.85 });
    }
    return;
  }
  cut(
    'beret_hat',
    120,
    0,
    585,
    606,
    'M157 261 Q161 244 173 244 Q145 201 206 171 L218 150 L217 129 L231 104 L247 133 Q322 44 448 67 Q491 45 521 78 Q590 106 561 165 Q538 156 518 159 Q495 171 473 193 Q421 212 360 267 Q295 326 218 378 Q217 406 217 432 Q216 464 184 454 L177 484 L184 501 L168 587 Q148 583 128 569 L143 501 L113 485 L117 473 L86 455 Q105 421 133 394 Q112 387 118 363 C78 321 90 265 157 261 Z',
  );
  cut(
    'silk_drop',
    195,
    454,
    71,
    247,
    'M39 8 Q25 26 38 43 L14 79 L28 103 Q17 112 22 123 Q11 144 7 231 Q31 245 58 236 Q52 146 43 123 Q53 110 39 103 L55 80 L41 52 L48 42 L37 33 L47 17 Z',
  );
  model.layers = model.layers.filter((l) => l.tex !== 'silk_drop');
  const hat = model.layers.find((l) => l.tex === 'beret_hat');
  Object.assign(hat, { type: 'head_accessory', depthZ: 0.49, grid: [24, 30] });
  for (const key of ['spring', 'swingGain', 'freeStartV', 'pivot']) delete hat[key];
  const tassel = parts.silk_drop;
  model.layers.splice(model.layers.indexOf(hat), 0, {
    type: 'dangling_charm',
    tex: 'silk_drop',
    grid: [8, 18],
    pivot: [tassel.x + 19, tassel.y + 6],
    spring: 'charmR',
    swingGain: 0.67,
    freeStartV: 0,
    depthZ: 0.49,
  });
  const pendant =
    'M42 13 Q49 15 44 28 L47 40 L45 56 Q58 58 65 79 L55 95 L61 116 L48 138 L46 173 Q42 190 36 164 L33 139 L25 113 L31 96 Q7 86 31 61 L40 53 L38 41 L39 24 Q34 17 42 13 Z';
  for (const side of ['L', 'R']) {
    const key = 'earring_' + side;
    cut(key, 720, 610, 84, 190, pendant);
    const part = parts[key];
    if (side === 'R') {
      part.x = cx - 98;
      part.y = chin - 82;
    }
    const e = model.layers.find((l) => l.tex === key);
    Object.assign(e, { pivot: [part.x + 21, part.y + 10], freeStartV: 0.15, depthZ: 0.225 });
  }
}
module.exports = accessories;
