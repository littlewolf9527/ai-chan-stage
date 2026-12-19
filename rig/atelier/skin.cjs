const sharp = require('sharp');
const clamp = v => Math.min(1, Math.max(0, v));

// Lift the pink skin midtones toward the same cool light used on the
// cheeks. Leave the alpha, neutral lace, yellow metal and dark ink alone.
function lift(data, strength) {
  for (let k = 0; k < data.length; k += 4) {
    const r = data[k], g = data[k + 1], b = data[k + 2];
    if (!data[k + 3] || r <= 145 || r <= g + 3 || r <= b || g - b >= 24) continue;
    const weight = strength * clamp((r - 145) / 71) * clamp((r - g - 3) / 12)
      * clamp((r - b) / 10) * clamp((24 + b - g) / 12);
    data[k] += Math.round((255 - r) * weight);
    data[k + 1] += Math.round((247 - g) * weight);
    data[k + 2] += Math.round((249 - b) * weight);
  }
}

async function tint(art, strength) {
  const { data, info } = await art.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  lift(data, strength);
  return sharp(data, { raw: info });
}
module.exports = { lift, tint };
