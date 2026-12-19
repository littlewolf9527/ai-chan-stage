const sharp = require('sharp');
const path = require('node:path');

// Work on the separate alpha plate. White lace is foreground as often as
// black velvet is, so no RGB colour is a valid background key.
function regions(a, w, h, seed, link) {
  const label = new Int32Array(w * h),
    q = new Int32Array(w * h),
    items = [];
  for (let i = 0; i < w * h; i++) {
    if (label[i] || a[4 * i + 3] < seed) continue;
    let n = 1,
      x0 = w,
      y0 = h,
      x1 = 0,
      y1 = 0;
    const id = items.length + 1;
    q[0] = i;
    label[i] = id;
    const add = (j) => {
      if (!label[j] && a[4 * j + 3] >= link) {
        label[j] = id;
        q[n++] = j;
      }
    };
    for (let r = 0; r < n; r++) {
      const j = q[r],
        x = j % w,
        y = Math.floor(j / w);
      x0 = Math.min(x, x0);
      x1 = Math.max(x, x1);
      y0 = Math.min(y, y0);
      y1 = Math.max(y, y1);
      if (x > 0) add(j - 1);
      if (x < w - 1) add(j + 1);
      if (y > 0) add(j - w);
      if (y < h - 1) add(j + w);
    }
    items.push({ id, n, box: [x0, y0, x1 + 1, y1 + 1] });
  }
  return { items: items.sort((a, b) => b.n - a.n), label };
}
async function atlas(file) {
  const {
    data,
    info: { width: w, height: h },
  } = await sharp(path.resolve(__dirname, 'art', file + '.png'))
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const low = file === 'gpt' ? 143 : 72;
  const { items, label } = regions(data, w, h, 190, low);
  if (require.main === module)
    console.log(
      file,
      w,
      h,
      items
        .slice(0, 10)
        .map((c) => c.n + ' ' + c.box.join(','))
        .join(' / '),
    );
  return { items, label, data, w, h, low };
}
module.exports = { atlas, regions };
if (require.main === module)
  (async () => {
    for (const file of require('node:fs').readdirSync(__dirname + '/art')) await atlas(file.slice(0, -4));
  })();
