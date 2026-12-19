// The rear sheet omits the short locks behind the ear. Split those out
// from the main curtain so head turns don't expose the stage through it.
const { Path2D } = require('@napi-rs/canvas');
module.exports = function temples({ id, save, surface, model, ramp, smooth, ref }) {
  if (id === 'deepseek') return;
  const dragon = id === 'gpt';
  const s = surface([-110, 78, 980, 625], 1.5),
    c = s.c;
  for (let side = 0; side < 2; side++) {
    c.save();
    if (side) {
      c.translate(760, 0);
      c.scale(-1, 1);
    }
    c.lineJoin = 'round';
    c.lineWidth = dragon ? 2.1 : 1.6;
    c.strokeStyle = dragon ? '#66557eaa' : '#373c79be';
    const ribbon = (shape, colors) => {
      const p = new Path2D(shape);
      c.fillStyle = ramp(
        c,
        0,
        230,
        47,
        620,
        colors.map((color, i) => [i / (colors.length - 1), color]),
      );
      c.fill(p);
      c.stroke(p);
    };
    if (dragon) {
      ribbon(
        'M196 88 C88 146 54 206 37 326 C21 435 7 467 -51 555 C-26 547 10 509 37 462 L17 636 L123 667 L201 292 Z',
        ['#d3c9e6', '#eeebf6', '#d3c9e3', '#fffefe'],
      );
      ribbon(
        'M120 176 C58 264 85 409 -18 517 Q24 504 58 412 C49 482 22 541 -28 598 Q43 571 94 443 L157 232 Z',
        ['#ffffff', '#dedaf1', '#fefcff', '#efedfb'],
      );
    } else {
      const d = side
        ? 'M127 241 C72 338 -10 451 53 531 C3 446 76 339 131 246 Z'
        : 'M118 238 C107 323 49 370 34 470 Q26 531 63 557 C6 470 108 353 125 240 Z';
      ribbon(d, ['#6576bc', '#8899ec', '#aab1ff']);
      ribbon('M106 370 C69 521 -27 626 -92 666 C-22 638 82 532 120 370 Z', ['#5261a8', '#979ff5', '#b7c3fc']);
    }
    c.restore();
  }
  s.pixels((x, y, a, i) => {
    if (!a[i + 3]) return;
    if (dragon) {
      // Reuse the palette and longitudinal strokes of the unoccluded pearl lock.
      const dx = Math.min(x, 760 - x);
      const u = 54 + 44 * Math.sin((dx + Math.sin(y / 92) * 19 + y * 0.18) / 57);
      const v = 532 + 69 * Math.sin((y - 366) / 157);
      const k = (Math.round(v) * 760 + Math.round(u)) * 4;
      if (ref[k] > 171) for (let j = 0; j < 3; j++) a[i + j] = 0.64 * a[i + j] + 0.36 * ref[k + j];
    } else {
      const hue = 7 * Math.sin(Math.min(x, 760 - x) * 0.08 + y * 0.037);
      for (let j = 0; j < 3; j++) a[i + j] += hue;
    }
    a[i + 3] *= smooth(84, 188, y) * smooth(677, dragon ? 499 : 550, y);
  });
  save('temple_locks', s);
  const at = model.layers.findIndex((l) => l.tex === 'nape');
  model.layers.splice(at, 0, {
    type: 'back_curtain',
    tex: 'temple_locks',
    grid: [36, 26],
    headZ: 0.16,
    ampX: 12,
    ampY: 6,
    crownRange: [0.45, 0.98],
    rippleX: 1.8,
    rippleY: 1,
    yawLag: 2,
  });
};
