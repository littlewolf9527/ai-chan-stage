const sharp = require('sharp');
const { createCanvas, loadImage } = require('@napi-rs/canvas');

// Register the new collar, bow and pleats to the top of the original
// corset. Keep every pixel below the waist, including the skirt hem.
async function bodice(source) {
  const width = 2268, height = 3977;
  const canvas = createCanvas(width, 748);
  const ctx = canvas.getContext('2d');
  const top = await loadImage(source('collar'));
  ctx.drawImage(top, 683, 84, 902, 896);
  const base = await sharp(source('dress')).resize(width, height, { fit: 'fill' }).ensureAlpha().raw().toBuffer();
  const { data } = ctx.getImageData(0, 0, width, canvas.height);
  for (let x = 0; x < width; x++) {
    // Follow the original corset edge instead of cutting across the pleats.
    const dx = Math.abs(x - 1134);
    const seam = 683 + 0.00064 * Math.min(163, dx) ** 2 - Math.max(0, dx - 162) * 0.54;
    for (let y = 0; y < seam; y++) {
      const k = (y * width + x) * 4;
      const mix = Math.min(1, (seam - y) / 5);
      for (let c = 0; c < 4; c++)
        base[k + c] = Math.round(data[k + c] * mix + base[k + c] * (1 - mix));
    }
  }
  return sharp(base, { raw: { width, height, channels: 4 } });
}
// Let the actual neck show through the gold trim. The master dress
// included a separate patch of pale skin with a straight top edge.
bodice.qwen = async function (source) {
  const cut = createCanvas(300, 146);
  const ctx = cut.getContext('2d');
  ctx.scale(0.5, 0.5);
  ctx.beginPath();
  // Match the projected width of the neck at y=578.5. Keep the back
  // corners of the collar outside the neck instead of overpainting it.
  ctx.moveTo(158, 0);
  ctx.lineTo(158, 88);
  ctx.bezierCurveTo(230, 104, 275, 111, 289, 185);
  ctx.bezierCurveTo(305, 111, 349, 105, 416, 88);
  ctx.lineTo(416, 0);
  ctx.fill();
  return sharp(source('dress')).resize(2020, 4030, { fit: 'fill' })
    .composite([{ input: cut.toBuffer('image/png'), left: 860, top: 183, blend: 'dest-out' }]);
};

module.exports = bodice;
