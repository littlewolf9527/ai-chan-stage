const sharp = require('sharp');
const { sample } = require('./rest.cjs');

// The thumb stays on the cover. Four fingers curl around the spine, with
// their nails hidden. Preserve the rest of the cover, lettering and cuff.
async function book(source, original, key) {
  const { data, info } = await sharp(original).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const grip = key === 'book_grip';
  const [left, top, name] = grip ? [4, 267, 'grip'] : [269, 0, 'thought'];
  const { data: patch, info: size } = await sharp(source(name)).ensureAlpha().raw()
    .toBuffer({ resolveWithObject: true });
  if (grip) {
    // Wrap the four knuckles around the spine. More of the first two
    // joints disappear behind the upper, angled part of the book.
    const cover = Buffer.from(patch);
    // Pin the diagonal from the index to the little finger in the
    // 260×280 patch. Never sample transparent texels across the spine.
    for (let y = 67; y < 214; y++) {
      const spine = 83 - (y - 68) * 0.185;
      const tuck = 18 * Math.min(1, (214 - y) / 116);
      for (let x = 28; x < spine; x++) {
        const k = 4 * (y * size.width + x);
        const u = x - tuck * Math.min(1, (spine - x) / 17);
        sample(cover, size.width, size.height, u, y, patch, k);
      }
    }
  }
  for (let y = 0; y < size.height; y++) {
    for (let x = 0; x < size.width; x++) {
      // Keep the lettering to the right of the thumb, including the G.
      const right = grip ? Math.min(size.width, 138 + y * 0.82) : size.width;
      const d = Math.min(x, right - x, y, size.height - y);
      const w = Math.min(1, d / 14);
      if (w <= 0) continue;
      const i = ((top + y) * info.width + left + x) * 4, j = (y * size.width + x) * 4;
      for (let c = 0; c < 4; c++)
        data[i + c] = Math.round(data[i + c] * (1 - w) + patch[j + c] * w);
    }
  }
  return sharp(data, { raw: info });
}

module.exports = book;
