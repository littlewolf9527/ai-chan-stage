// Offline finishing pass, specific to the white dragon's registered textures.
// All distances here are in source texels. The live mesh and UVs stay unchanged.
const sharp = require('sharp');
const clamp = (x) => Math.min(1, Math.max(0, x));
function fade(a, b, x) {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}
function tint(p, i, rgb, t) {
  for (let c = 0; c < 3; c++) p[i + c] = Math.round(p[i + c] + (rgb[c] - p[i + c]) * t);
}
const grey = (pixels, w, h) => sharp(pixels, { raw: { width: w, height: h, channels: 1 } }).greyscale();

// Recover the two edges of a solid silhouette. The other layers (translucent
// blush, eyes, hair, lace) must not pick up a new outline from this pass.
function bounds(p, w, y) {
  let l = 0,
    r = w - 1;
  while (l < r && p[4 * (w * y + l) + 3] < 110) l++;
  while (r > l && p[4 * (w * y + r) + 3] < 110) r--;
  return [l, r];
}

// Interpolate in local coordinates, measured from the arm's medial edge.
function across(y, points) {
  let j = 1;
  while (j < points.length - 1 && y > points[j][0]) j++;
  const [a, x] = points[j - 1],
    [b, z] = points[j];
  const [prev, px] = points[Math.max(0, j - 2)],
    [next, nx] = points[Math.min(points.length - 1, j + 1)];
  const t = clamp((y - a) / (b - a));
  return (
    x +
    (z - x) * t * t * (3 - 2 * t) +
    (b - a) * t * (1 - t) * (((1 - t) * (z - px)) / (b - prev) - (t * (nx - x)) / (next - a))
  );
}
// The forearm is tucked under the second fabric lip. Transfer its curved
// border into the hand's local coordinates, leaving the entire silk layer
// intact behind it. The two meshes share this transform through the join.
function cuff(p, w, h, arm, hand) {
  const edge = [
    [520, 1250],
    [528, 1235],
    [544, 1209],
    [560, 1190],
    [576, 1174],
    [592, 1161],
    [608, 1150],
    [624, 1141],
    [640, 1134],
    [656, 1127],
    [672, 1122],
    [688, 1118],
    [702, 1117],
    [712, 1120],
    [725, 1135],
  ];
  for (let x = 0; x < w; x++) {
    const u = ((hand.x + (hand.w * x) / w - arm.x) * 1328) / arm.w;
    const top = ((arm.y + ((across(u, edge) + 3) * arm.h) / 3584 - hand.y) * h) / hand.h;
    for (let y = 0; y < Math.min(h, top + 68); y++) {
      const i = 4 * (y * w + x),
        d = y - top;
      p[i + 3] = Math.round(p[i + 3] * fade(-2, 3, d));
      tint(p, i, [123, 88, 125], fade(60, 0, d) * 0.27);
    }
  }
}

// Reduce just the high-contrast ridges in the illuminated plates. The
// silhouette, base shadow and tips retain their original dark accents.
async function horn(p, w, h) {
  const alpha = Buffer.alloc(w * h),
    light = Buffer.alloc(w * h);
  for (let i = 0; i < w * h; i++) {
    alpha[i] = p[4 * i + 3];
    light[i] = p[4 * i + 1];
  }
  const coverage = await grey(alpha, w, h).blur(5).raw().toBuffer();
  const local = await grey(light, w, h).blur(6).raw().toBuffer();
  for (let i = 0; i < w * h; i++) {
    const ridge = fade(5, 28, local[i] - light[i]);
    const weight = fade(249, 255, coverage[i]) * fade(175, 220, local[i]);
    tint(p, 4 * i, [234, 227, 246], ridge * weight * 0.18);
  }
}

function collar(p, w) {
  // Ink is strongest along the edge against the nape. The pale embroidery
  // and the fabric inside the collar have no extra contour.
  for (let y = 277; y < 590; y++) {
    const weight = fade(277, 313, y) * fade(590, 478, y);
    for (const [i, x] of bounds(p, w, y).entries()) {
      const dir = i === 0 ? 1 : -1;
      for (let d = 0; d < 11; d++) {
        const j = 4 * (y * w + x + d * dir);
        tint(p, j, [62, 55, 81], weight * fade(10, 6, d) * 0.88);
      }
    }
  }
}

// A small slice of the bodice had been painted on each arm. Refit the
// matching margins of the fixed Sunburst overlay, so the wing root cannot
// show through the armhole. Only remap the outside band of fabric.
function fitSeams(p, w) {
  const source = Buffer.from(p);
  const outline = [
    [948, 241],
    [1000, 238],
    [1050, 220],
    [1125, 182],
    [1210, 151],
    [1320, 120],
    [1450, 109],
    [1550, 118],
    [1650, 145],
    [1720, 175],
    [1760, 200],
    [1780, 218],
  ];
  const rows = [];
  for (let y = 944; y <= 1784; y++) rows[y] = bounds(source, w, y);
  for (let y = 960; y < 1780; y++)
    for (const side of [0, 1]) {
      const edge = across(y, outline) + side * (2 + 5 * fade(1630, 1750, y));
      const ramp = fade(960, 1060, y) * fade(1780, 1754, y);
      const index = (u, v) => 4 * (w * v + (side ? w - 1 - u : u));
      const rise = 38 * fade(1010, 1170, y) * fade(1450, 1170, y);
      for (let u = Math.floor(edge) - 3; u < edge + 290; u++) {
        const d = u - edge;
        const f = fade(287, 0, d);
        const v = y + rise * f,
          lo = Math.floor(v);
        const border = rows[lo][side] + (rows[lo + 1][side] - rows[lo][side]) * (v - lo);
        const x = u + ((side ? w - 1 - border : border) + 1.5 - edge) * f;
        const left = Math.floor(x);
        const k = index(u, y),
          j = index(left, lo),
          step = side ? -4 : 4;
        const margin = fade(8, 1, d) * ramp;
        for (let c = 0; c < 3; c++) {
          const a = source[j + c] + (source[j + step + c] - source[j + c]) * (x - left);
          const b =
            source[j + 4 * w + c] + (source[j + 4 * w + step + c] - source[j + 4 * w + c]) * (x - left);
          p[k + c] = Math.round(p[k + c] + (a + (b - a) * (v - lo) - p[k + c]) * ramp);
        }
        p[k + 3] = Math.round(p[k + 3] + (255 * fade(-0.6, 1.1, d) - p[k + 3]) * ramp);
        const fabric = fade(1196, 1218, y);
        tint(p, k, [138, 90, 107], margin * (1 - fabric) * 0.87);
        tint(p, k, [87, 74, 109], margin * fabric * 0.95);
      }
    }
}

// With the original iris, keep the contrast concentrated in the lash. Fade
// the cheek ink towards the very ends of the lower locks, not the whole cap.
function tips(p, w) {
  const regions = [
    [1009, 1555, 102, 49],
    [1074, 1647, 156, 60],
    [1070, 1725, 144, 43],
    [1772, 1576, 131, 39],
    [1808, 1630, 127, 42],
    [1746, 1700, 183, 52],
  ];
  for (const [cx, cy, rx, ry] of regions)
    for (let y = cy - ry; y < cy + ry; y++)
      for (let x = cx - rx; x < cx + rx; x++) {
        const i = 4 * (y * w + x);
        if (!p[i + 3]) continue;
        const d = Math.hypot((x - cx) / rx, (y - cy) / ry);
        const amount = fade(1, 0.2, d);
        tint(p, i, [216, 205, 229], amount * 0.47 * fade(223, 135, p[i + 1]));
        p[i + 3] = Math.round(p[i + 3] * (1 - 0.38 * amount));
      }
}
module.exports = { collar, cuff, horn, tips, fitSeams };
