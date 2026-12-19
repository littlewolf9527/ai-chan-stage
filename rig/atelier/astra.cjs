const path = require('node:path');
const sharp = require('sharp');
const { registerHand, sample } = require('./rest.cjs');
const dir = path.resolve(__dirname, '../../characters/gpt');

function smooth(x) {
  const k = Math.min(1, Math.max(0, x));
  return k * k * (3 - 2 * k);
}

async function dress() {
  const art = (name) => sharp(path.join(__dirname, 'art/gpt/astra-' + name + '.png'));
  const width = 2048,
    height = 3584;
  const body = await art('body').ensureAlpha().raw().toBuffer();
  // Register the shoulders of the edited cutout to the original gem and
  // waist. Lower only the collar, leaving the knot and all lower art intact.
  const piece = await art('yoke').resize(880, 640, { fit: 'fill' }).ensureAlpha().raw().toBuffer();
  const original = Buffer.from(body.subarray(0, 530 * width * 4));
  for (let y = 0; y < 530; y++) {
    for (let x = 0; x < 880; x++) {
      const dx = Math.abs(x - 440);
      // Drop the shoulder line onto the white dress clavicle, preserving
      // the neck opening, centre knot and the armhole below it.
      const drop = 30 * smooth((dx - 67) / 70) * (1 - smooth((y - 282) / 89));
      const sourceY = Math.max(0, 226 + (y - 226) * (y < 226 ? 2.02 : 1) - drop);
      const t = Math.floor(sourceY), f = sourceY - t;
      const old = 4 * (y * width + x + 584);
      const src = 4 * (t * 880 + x);
      const join = smooth((y - 315) / 72);
      // The back edge of the raised stand collar is hidden by the neck.
      const collar = dx < 82 ? smooth((sourceY - 108) / 3) : 1;
      // Follow the dark facing under the arm once it clears the
      // underarm crease. Keep the dress outline when the arm lifts.
      const v = y - 400;
      const rim = 205 + 0.72 * v - 0.0036 * v * v;
      const limit = Math.max(255 - 46 * smooth((y - 327) / 69), rim);
      const seam = 1 - smooth((dx - limit) / 2) * (1 - smooth((y - 441) / 14));
      // Let the crease meet the arm edge as it clears the dress.
      // Keep the navy piping fixed and move just the skin inside it.
      const shift = 6.5 * smooth((y - 362) / 17) * (1 - smooth((y - 392) / 10))
        * smooth((dx - Math.max(187, rim - 2)) / Math.min(22, Math.max(6, 211 - rim)));
      const step = x < 440 ? 4 : -4;
      const j = old + step * Math.floor(shift), tSkin = shift % 1;
      for (let c = 0; c < 4; c++) {
        const skin = (1 - tSkin) * original[j + c] + tSkin * original[j + step + c];
        const value = piece[src + c] * (1 - f) + piece[src + 4 * 880 + c] * f;
        body[old + c] = Math.round(
          ((1 - join) * value + join * skin) * (c === 3 ? collar * seam : 1),
        );
      }
    }
  }
  return sharp(body, { raw: { width, height, channels: 4 } });
}

// Remap only the skin above the crescent. The old arm started with an
// isolated ball. Continue the slope of the clavicle across both plates,
// blending back to the untouched arm before the gold rim.
function shoulder(data, width) {
  const src = Buffer.from(data.subarray(0, width * 540 * 4));
  for (let x = 0; x < 300; x++) {
    const col = Math.round(x + 120 * (1 - smooth(x / 231)));
    let top = 0;
    while (top < 285 && src[4 * (top * width + col) + 3] < 128) top++;
    const edge = 147 + 0.16 * x + 0.00021 * x * x;
    const blend = 1 - smooth((x - 287) / 13);
    const dy = (top - edge) * blend;
    for (let y = 90; y < 520; y++) {
      const fade = 1 - smooth((y - edge - 9) / Math.max(18, 200 - 0.69 * x));
      const boundary = 134 - 63 * smooth((y - 184) / 143);
      const u = Math.max(Math.round(x + (col - x) * fade), Math.round(boundary));
      const v = y + dy * fade;
      const k = 4 * (y * width + x),
        j = 4 * (Math.floor(v) * width + u);
      const f = v - Math.floor(v);
      for (let c = 0; c < 4; c++) data[k + c] = Math.round(src[j + c] * (1 - f) + src[j + 4 * width + c] * f);
      const inner = smooth((y - 351) / 142);
      const margin = smooth((x - 12 - 23 * inner) / 40);
      data[k + 3] = Math.round(margin * ((1 - inner) * data[k + 3] + inner * src[k + 3]));
      if (src[k + 3] > 0)
        for (let c = 0; c < 3; c++) data[k + c] = Math.round((1 - inner) * data[k + c] + inner * src[k + c]);
    }
  }
}

// Match the upper arm to the white sleeve. The crescent and its stone
// scale together. Blend back along the cloth above the elbow so the
// forearm, wrist position and hand scale are independent of the brooch.
function fitShoulder(data, width, height) {
  const src = Buffer.from(data);
  for (let y = 0; y < 1170; y++) {
    const scale = 1 - 0.18 * (1 - smooth((y - 632) / 538));
    const v = 460 + (y - 460) / scale;
    for (let x = 0; x < width; x++) {
      const u = 66 + (x - 66) / scale;
      sample(src, width, height, u, v, data, (y * width + x) * 4);
    }
  }
}

// Only the fitted pieces change. Keep the same neck, head, wings, tail,
// shoulder sockets and running physics state in both costumes.
async function sleeve(box) {
  const {
    data,
    info: { width, height },
  } = await sharp(path.join(__dirname, 'art/gpt/astra-arm.png'))
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  // The colour-matched crops share the original painting's coordinates.
  // Blend into the navy cloth and just below the lace. Retain the original
  // alpha at the fingertips and bracelet to keep the fine gaps intact.
  async function splice(name, left, top, w, h, opacity) {
    const patch = await sharp(path.join(__dirname, 'art/gpt/astra-' + name + '.png'))
      .resize(w, h, { fit: 'fill' }).ensureAlpha().raw().toBuffer();
    for (let y = 0; y < h; y++) {
      const amount = opacity(y);
      for (let x = 0; x < w; x++) {
        const k = 4 * ((y + top) * width + x + left), j = 4 * (y * w + x);
        const t = amount * (patch[j + 3] / 255);
        for (let c = 0; c < 3; c++) data[k + c] = Math.round(patch[j + c] * t + data[k + c] * (1 - t));
      }
    }
  }
  await splice('shoulder', 0, 0, 768, 768, y => 1 - smooth((y - 660) / 108));
  await splice('hand', 360, 1160, 920, 1400, y => 0.76 * smooth(y / 65));
  shoulder(data, width);
  fitShoulder(data, width, height);
  const wrist = registerHand(data, width, height, box, [1318, 1160], 0.755, -0.055, 126);
  return require('./hands.cjs')(wrist, box, 'astra');
}
module.exports = async function astra(model) {
  const { parts, layers } = model;
  model.outfits = [
    { id: 'white', label: '白裙' },
    { id: 'astra', label: 'Astra' },
  ];
  const skirt = layers.find((l) => l.tex === 'torso_legs');
  const arms = layers.filter((l) => l.type === 'dragon_arm');
  for (const l of [skirt, ...arms, layers.find((l) => l.type === 'torso_overlay')]) l.outfit = 'white';
  const armBox = { x: 1058, y: 563, w: 416, h: 868 };
  const armArt = await sleeve(armBox);
  async function add(key, art, box, mirror = false) {
    const file = 'parts/' + key + '.png';
    if (mirror) art.flop();
    if (key === 'astra_dress') art.resize(2240, 4096, { fit: 'fill' });
    const { width: texW, height: texH } = await art.png().toFile(path.join(dir, file));
    const [x, y, w, h] = box;
    parts[key] = { file, texW, texH, x: mirror ? 1920 - x - w : x, y, w, h };
  }
  const body = await require('./skin.cjs').tint(await dress(), 0.39);
  await add('astra_dress', body, [397, 478, 1126, 2122]);
  const outfit = 'astra';
  const costume = [{ ...skirt, tex: 'astra_dress', grid: [38, 76], outfit }];
  for (const arm of arms) {
    const mirror = arm.side === 'R',
      tex = 'astra_arm_' + arm.side;
    await add(tex, armArt.clone(), [armBox.x, armBox.y, armBox.w, armBox.h], mirror);
    const { side, socket, shoulderSeamY } = arm;
    costume.push({
      type: 'dragon_arm',
      outfit,
      tex,
      side,
      socket,
      // End the body blend above the gemstone, even at full roll.
      weldRange: [702, 652],
      shoulderSeamX: mirror ? [844, 796] : [1076, 1124],
      shoulderSeamY,
      grid: [40, 88],
      // The low edge of the painted flounce ends at y=982.
      elbow: [mirror ? 699 : 1221, 997],
      wrist: [mirror ? 602 : 1318, 1160],
    });
  }
  layers.splice(layers.findIndex((l) => l.type === 'torso_overlay') + 1, 0, ...costume);
};
