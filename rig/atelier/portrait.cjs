// Front registration from front-ref.png. At 768px wide the pupils are
// (308,373) and (464,373), lips y=476, chin y=543. Keep the B02 eyelid
// design but use the frontal midline and a single aperture on both sides.
async function kimi(model, fit) {
  const { parts, layers } = model;
  const face = layers.find(l => l.type === 'face_stack');
  const cx = 960, cy = 422;
  // The new blank plate includes transparent margins (chin at row 1125).
  await fit('face_base', 'face', false, { x: cx - 130, y: 253.58, w: 260, h: 300 });
  Object.assign(face, {
    domeCenter: [cx, cy], mouthCenter: [cx, 497],
    blushR: [cx - 65, 458], blushL: [cx + 65, 458],
    poutBandV: 0.75, poutWidth: 22,
  });
  // Each expression came from a differently tilted head. Register the
  // corner line per plate, before any vertical talking/smiling stretch.
  const rotation = { smile: 0.16, calm: 0.05, shy: 0.15, pout: 0.11, laugh: 0.23, serious: 0.09, sad: 0.13 };
  registerLips(parts, face, rotation);
  Object.assign(parts.mouth_serious, { widthScale: 0.9, cornerDrop: 1.8 });
  Object.assign(parts.nose, { x: cx - 14, y: 447, w: 28, h: 23 });
  registerEyes(parts, face, cx, cy, 57);
}

// GLM's expression sheets are tilted relative to the hat and shirt.
// The Sunburst front study puts the pupils, nose, lips and chin on a
// common axis. Match the existing chin height to preserve neck clearance.
async function glm(model, fit) {
  const { parts, layers } = model;
  const face = layers.find(l => l.type === 'face_stack');
  const cx = 955, cy = 410;
  // The boots and skirt share one texture. The hem ends at y=2190,
  // below which both boots should remain rigid through torso motion.
  model.skeleton.plantY = 2190;
  model.skeleton.foxHead = {
    eyes: [cx, cy], yaw: 15, up: 7, down: 10,
    // Reduction of yaw and pitch at upper left/right, then lower left/right.
    corners: [[.15, .18], [.21, .18], [.18, .28], [.23, .28]],
  };
  model.physics.foxMotion = {
    headRate: 6.9, gazeReturn: [0.44, 0.36], pointerRoll: 0.132,
  };
  await fit('face_base', 'face', false, { x: cx - 118, y: 248.5, w: 236, h: 285.5 });
  Object.assign(face, {
    domeCenter: [cx, cy], mouthCenter: [cx, 472],
    blushR: [cx - 56, 436], blushL: [cx + 56, 436],
  });
  parts.nose.x = cx - parts.nose.w / 2;
  parts.nose.y = 437 - parts.nose.h / 2;
  registerLips(parts, face, {
    smile: 0.19, calm: 0.067, surprised: 0.045, shy: 0.25, pout: 0.11,
    laugh: 0.22, open: 0.22, serious: 0.01,
  });
  // The old sad plate has a hook on one side even after levelling it.
  // Use GLM's own closed lip line and bend both corners on the sad mesh only.
  parts.mouth_sad = {
    ...parts.mouth_serious, widthScale: 0.96, heightScale: 1.2, cornerDrop: 6,
    // Widen her rounded vowel so lip sync doesn't turn the frown into a grin.
    speech: { texture: 'mouth_surprised', widthScale: 1.32 },
  };
  registerEyes(parts, face, cx, cy, 49);
  face.eyes.upwardLift = .10;
  // Let the upper lashes rest over the iris in the two neutral poses.
  model.physics.expressions.smile.eyeOpen = 0.91;
  model.physics.expressions.calm.eyeOpen = 0.93;
}

function registerLips(parts, face, rotation) {
  const cx = face.mouthCenter[0];
  for (const [key, part] of Object.entries(parts)) {
    if (key.startsWith('mouth_')) {
      part.roll = rotation[key.slice(6)] ?? 0;
      part.x = cx - part.w / 2;
      part.y = face.mouthCenter[1] - part.h / 2;
    }
  }
}

function registerEyes(parts, face, cx, cy, offset) {
  face.eyes.restLidY = cy;
  for (const side of ['R', 'L']) {
    const x = cx + (side === 'R' ? -offset : offset);
    face.eyes['center' + side] = [x, cy];
    face.eyes.socket[side] = { ...face.eyes.socket.L, cy };
    for (const name of ['iris_', 'lash_smile_']) {
      const part = parts[name + side];
      part.x = x - part.w / 2;
      part.y = cy - part.h / 2;
    }
  }
}
// The third face has the cleanest cheek contour. Its ear, however, is
// clipped close to the lobe. Keep the complete ear from the first take.
// Both islands are separated by a transparent channel at the temple.
async function qwen(model, source, replace) {
  // Keep the painted chin at the collar and the earlobe on its pin.
  // A01/B01/B02 put the chin about 1.09 pupil spacings below the eyes.
  // Translate the entire socket after tracing, including the closed ink.
  const eyeDrop = 1, lipDrop = 1;
  const face = model.layers.find(l => l.type === 'face_stack');
  for (const side of ['R', 'L']) {
    for (const key of ['sclera', 'iris', 'tear', 'lash_open', 'lash_smile', 'lower_lid'])
      model.parts[key + '_' + side].y += eyeDrop;
    face.eyes['center' + side][1] += eyeDrop;
    face['blush' + side][1] += 1.75;
  }
  face.jaw = { top: 471, bottom: 557, fullness: .068, lift: 0, ear: 89 };
  face.eyes.restLidY += eyeDrop;
  face.domeCenter[1] += eyeDrop;
  model.parts.nose.y += 1.5;
  face.mouthCenter[1] += lipDrop;
  for (const [key, part] of Object.entries(model.parts))
    if (key.startsWith('mouth_')) part.y += lipDrop;

  const sharp = require('sharp');
  const read = name => sharp(source(name)).ensureAlpha().raw().toBuffer();
  const [base, ear] = await Promise.all(['face', 'ear'].map(read));
  const width = 864, height = 1152;
  for (let y = 628; y < 914; y++) {
    const channel = Math.round(770 - (y - 675) * 0.24);
    for (let x = channel; x < width; x++) {
      const k = 4 * (y * width + x);
      const src = k - 5 * width * 4;
      ear.copy(base, k, src, src + 4);
    }
  }
  // Give the temples clearance under the long outer lash at full yaw.
  // Expand the upper plate only. Keep the ear, jaw and chin registered.
  const stride = width + 48;
  const fitted = Buffer.alloc(stride * height * 4);
  for (let y = 0; y < height; y++) {
    const t = Math.max(0, Math.min(1, (757 - y) / 115));
    const scale = 1 + 0.045 * t * t * (3 - 2 * t);
    for (let x = -23; x < width; x++) {
      const u = x < 780 ? 382 + (x - 382) / scale : x;
      if (u < 0) continue;
      const k = 4 * (y * width + Math.floor(u)), f = u % 1;
      const i = 4 * (y * stride + x + 24);
      if (f === 0) base.copy(fitted, i, k, k + 4);
      else for (let c = 0; c < 4; c++)
        fitted[i + c] = Math.round(base[k + c] * (1 - f) + base[k + 4 + c] * f);
    }
  }
  await replace('face_base', sharp(fitted, { raw: { width: stride, height, channels: 4 } }), {
    x: 961.3 - 406 * 206 / width, y: 556.6 - 1144 * 283 / height, w: 206 * stride / width, h: 283,
  });
}
module.exports = { kimi, glm, qwen };
