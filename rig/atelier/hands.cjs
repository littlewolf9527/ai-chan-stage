const path = require('node:path');
const sharp = require('sharp');
const { lift } = require('./skin.cjs');
const { sample } = require('./rest.cjs');

// Wrist centres, rotation away from vertical, scale, end of the cuff,
// width at the join and final outward angle. Keep the tips rigid and ease only the wrist.
const pose = {
  deepseek: [1314, 1150, 24, 0.203, 21, 1.05, 5],
  glm: [1317, 1174, 22, 0.188, 11, 1.29, 3],
  glmR: [604, 1174, 18, 0.188, 8, 1.22, 7],
  kimi: [1293, 1181, 13, 0.192, 18, 1.06, 3],
  white: [1305, 1174, 34, 0.188, 15, 0.99, 0],
  astra: [1316, 1160, 25, 0.188, 11, 1.02, 15],
};
const clamp = v => Math.max(0, Math.min(1, v));
const rad = Math.PI / 180;
const c = Math.cos(36 * rad), s = Math.sin(36 * rad);

async function hand(art, box, id) {
  const { data, info } = await art.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  lift(data, id === 'deepseek' || id === 'astra' ? 0.43 : 0.36);
  const palm = await sharp(path.join(__dirname, 'art/shared/hand.png')).ensureAlpha().raw().toBuffer();
  const [wx, wy, tilt, scale, start, join, bend] = pose[id];
  const cos = Math.cos(tilt * rad), sin = Math.sin(tilt * rad);
  const sign = id === 'glmR' ? -1 : 1;
  const dragon = id === 'white' || id === 'astra';
  const fox = id.startsWith('glm');
  const curl = id === 'kimi' ? 0.126 : fox ? 0.065 : id === 'deepseek' ? 0.035 : 0;
  const pixel = Buffer.alloc(4);
  for (let j = 0; j < height; j++) {
    const dy = box.y + (j + 0.5) * box.h / height - wy;
    if (dy < 0) continue;
    for (let i = 0; i < width; i++) {
      const k = (j * width + i) * 4;
      const dx = sign * (box.x + (i + 0.5) * box.w / width - wx);
      const t = dx * sin + dy * cos, x = dx * cos - dy * sin;
      // Leave the scalloped edge of each cuff and the hanging crystal intact.
      if (id === 'white' && t > 9 && t < 51 && x < -17 - 0.35 * (t - 15)) continue;
      const cloth = data[k + 2] >= data[k] - 6;
      if (t < 50 && Math.abs(x) > 13 && cloth && (id === 'deepseek' || id === 'kimi')) continue;
      // A little occlusion just below the lace keeps a pale wrist
      // distinct from the white frill. Fade it out over the heel of the hand.
      if (!cloth && t < start + 14 && t > 0) {
        const shadow = clamp(t / 10) * clamp(1 - (t - start + 8) / 22);
        data[k] = Math.max(0, data[k] - Math.round(5 * shadow));
        data[k + 1] = Math.max(0, data[k + 1] - Math.round(14 * shadow));
        data[k + 2] = Math.max(0, data[k + 2] - Math.round(10 * shadow));
      }
      if (t < start) continue;
      if (fox && t < 28 && Math.abs(x) > 18 && cloth) continue;
      const edge = clamp((t - start) / 42);
      const ease = (1 - edge) ** 1.25;
      const w = 1 + (join - 1) * ease - curl * clamp((t - 56) / 68);
      const a = bend * rad * (1 - ease);
      const local = (x * Math.cos(a) - (t - start) * Math.sin(a) - (fox ? 1.5 * ease : 0)) / w;
      // Slide the palm under Kimi’s double lace without resizing the fingers.
      const inset = id === 'kimi' ? 8 * (1 - ease) : 0;
      const along = start + (t - start) * Math.cos(a) + x * Math.sin(a) + inset;
      const u = 488 + (along * s + local * c) / scale;
      const v = 330 + (along * c - local * s) / scale;
      sample(palm, 1024, 1024, u, v, pixel, 0);
      pixel[2] += Math.round((dragon ? 0.35 : 0.22) * (pixel[0] - pixel[2]));
      pixel[1] += Math.round(0.10 * (pixel[0] - pixel[1]));
      const feather = fox ? 8 - 4 * clamp((Math.abs(x) - 12) / 9) : 12;
      const f = clamp((t - start) / feather);
      const old = (1 - f) * data[k + 3], fresh = f * pixel[3];
      if (old + fresh > 0) {
        for (let n = 0; n < 3; n++)
          data[k + n] = Math.round((data[k + n] * old + pixel[n] * fresh) / (old + fresh));
      }
      data[k + 3] = Math.round(old + fresh);
    }
  }
  return sharp(data, { raw: info });
}
module.exports = hand;
