const assert = require('node:assert/strict');
const path = require('node:path');
const sharp = require('sharp');

async function mask(id, part) {
  const { texW, texH, file } = part;
  const data = await sharp(path.resolve(__dirname, '../../characters', id, file))
    .extractChannel('alpha')
    .raw()
    .toBuffer();
  return (u, v) => {
    if (u < 0 || v < 0 || u >= 1 || v >= 1) return 0;
    return data[Math.floor(v * texH) * texW + Math.floor(u * texW)];
  };
}
function world(read, part, x, y) {
  return read((x - part.x) / part.w, (y - part.y) / part.h);
}

// The flat coordinates are the resting pose, before breathing and sway.
// Check the silhouette itself, including isolated pixels beyond a fingertip.
async function checkHand(model, side, key, wrist, bottom, centre) {
  const part = model.parts[key + side];
  const alpha = await mask(model.id, part);
  const sign = side === 'R' ? -1 : 1;
  const [wx, wy] = wrist;
  const label = model.id + ' ' + key + side;
  assert(Math.abs(wx - centre) > 310 && Math.abs(wx - centre) < 415, label + ' wrist reach');
  assert(world(alpha, part, centre + sign * (wx - centre), wy) > 200, label + ' detached wrist');
  let reach = 0;
  for (let y = wy; y < bottom; y++) {
    for (let x = Math.floor(part.x); x < part.x + part.w; x++) {
      if (world(alpha, part, x, y) < 128) continue;
      const dx = sign * (x - centre) - (wx - centre);
      reach = Math.max(reach, Math.hypot(dx, y - wy));
    }
  }
  assert(reach > 128 && reach < 175, label + ' visible hand length ' + reach);
}

module.exports = async function checkCostume(model) {
  const { id, parts, layers } = model;
  assert.equal(model.edition, 'restored');
  const astra = id === 'gpt';
  const costume = astra ? parts.astra_dress : parts.torso_legs;
  const [dress, skin, hair] = await Promise.all(
    [costume, parts.neck, parts.hair_back].map((part) => mask(id, part)),
  );
  // Look for an unbroken strip of skin down to the collar. Both the old
  // GLM notch and a floating shirt leave a hole on one of these tracks.
  const n = parts.neck;
  const neck = layers.find(l => l.type === 'neck');
  assert(neck.contact?.alpha > 0 && neck.contact.cy < neck.chin, id + ' missing chin contact');
  assert(n.y < neck.chin - 36 && n.y + n.h > neck.chin + 48, id + ' short neck');
  if (astra) {
    for (const x of [940, 960, 980]) {
      assert(world(dress, costume, x, 570) < 10, 'Astra collar covers neck');
      assert(world(dress, costume, x, 615) > 220, 'Astra collar cut too low');
    }
    const collar = parts.bodice_collar_overlay;
    const read = await mask(id, collar);
    assert(world(read, collar, 961, 575) < 10, 'white collar covers neck');
    assert(world(read, collar, 961, 610) > 220, 'white collar missing at V');
  }
  if (id === 'kimi' || id === 'glm') {
    // Both collar halves used to occlude the neck. A continuous skin
    // texture alone cannot catch that. Probe *through* the opening.
    const back = parts.collar_back, rear = await mask(id, back);
    const i = layers.indexOf(neck);
    assert.equal(layers[i - 1].tex, 'collar_back');
    assert.equal(layers[i + 1].tex, 'torso_legs');
    assert.deepEqual(layers[i - 1].collarFit, layers[i + 1].collarFit);
    for (const x of [942, 951, 963]) {
      const y = id === 'kimi' ? 577 : 530;
      assert(world(rear, back, x, y) > 220 && world(dress, costume, x, y) < 10, id + ' closed collar');
      const [dx, dy] = layers[i + 1].collarFit;
      assert(world(skin, n, x + dx, y + dy) > 220, id + ' hollow collar');
      assert(world(dress, costume, x, y + 32) > 220, id + ' missing front ruffle');
    }
  }
  for (const x of [940, 960, 972]) {
    let overlap = 0;
    for (let y = Math.ceil(n.y); y < n.y + n.h; y++) {
      const a = world(skin, n, x, y),
        b = world(dress, costume, x, y);
      assert(Math.max(a, b) > 220, id + ' neck gap at ' + [x, y]);
      if (a > 220 && b > 220) overlap++;
      assert(world(hair, parts.hair_back, x, y) > 220, id + ' uncovered nape');
    }
    assert(overlap >= 24, id + ' shallow collar');
  }
  if (astra) {
    for (const side of ['R', 'L']) {
      await checkHand(model, side, 'forearm_', [1304, 1174], 1396, 960);
      await checkHand(model, side, 'astra_arm_', [1318, 1160], 1431, 960);
    }
    return;
  }
  if (id === 'glm') {
    // The edge of the book must stay solid just above the curled index.
    const grip = parts.book_grip, cover = await mask(id, grip);
    for (let y = 325; y <= 337; y++) {
      for (let x = 90; x <= 97; x++) {
        assert(cover((x + 0.5) / grip.texW, (y + 0.5) / grip.texH) > 240, 'gap in book spine');
      }
    }
    const rearBell = layers.findIndex(l => l.tex === 'bell_L');
    const frontBell = layers.findIndex(l => l.tex === 'bell_R');
    assert(rearBell !== -1 && frontBell > rearBell, 'GLM near bell must cover the far one');
    // The near bell used to be cut out of the far one. Swing them apart
    // and a crescent of missing metal became visible on the inner edge.
    const silver = await mask(id, parts.bell_L);
    for (let x = .095; x <= .515; x += .025)
      for (let y = .535; y <= .60; y += .01)
        assert(silver(x, y) > 224, 'hole in rear bell');
    const tassel = await mask(id, parts.bell_R);
    assert(tassel(.275, .85) < 12 && tassel(.59, .85) > 180, 'stray cloth under bell');
    const fringe = await mask(id, parts.hair_front);
    assert(world(fringe, parts.hair_front, 780, 338) < 20, 'ribbon obscures ear tuft');
    // With the bells swinging apart, only the narrow tails and the white
    // ruffle should obscure the back hair. Sample across the two tails.
    for (const [x, opaque] of [[1760, false], [1816, true], [1920, false], [2072, true]]) {
      const a = fringe(x / parts.hair_front.texW, 1698 / parts.hair_front.texH);
      assert(opaque ? a > 220 : a < 20, 'GLM ribbon gap at ' + x);
    }
    for (const ear of layers.filter(l => l.type === 'soft_ear')) {
      const p = parts[ear.tex], read = await mask(id, p);
      for (const dy of [-16, 0, 16]) {
        const [x, y] = ear.pivot;
        assert(world(read, p, x, y + dy) > 200, ear.tex + ' hinge outside fur');
        assert(world(fringe, parts.hair_front, x, y + dy) > 200, ear.tex + ' exposed hinge');
      }
    }
  }
  const face = layers.find(l => l.type === 'face_stack');
  const eyes = face.eyes;
  const ipd = eyes.centerL[0] - eyes.centerR[0];
  const crown = layers.find(l => l.type === 'front_bangs').crown;
  const fall = layers.find(l => l.type === 'back_curtain').silhouette;
  assert(crown.lift > 0 && crown.topY < crown.endY && crown.endY < eyes.centerL[1], id + ' crown at eye');
  assert(fall.top < crown.topY && fall.end > crown.endY + 900, id + ' compressed back hair');
  assert.equal(fall.widths[0][0], 0);
  assert.equal(fall.widths.at(-1)[0], 1);
  for (const [i, [v, width]] of fall.widths.entries())
    assert((i === 0 || v > fall.widths[i - 1][0]) && width > .65 && width < 1.15, id + ' hair profile');
  for (const side of ['R', 'L']) {
    const fringe = layers.findIndex(l => l.type === 'front_bangs');
    const brow = parts['brow_' + side];
    const strokes = layers.filter(l => l.tex === 'brow_' + side);
    assert.equal(strokes.length, 2, id + ' incomplete eyebrow');
    assert(layers.indexOf(strokes[0]) < fringe && layers.indexOf(strokes[1]) > fringe);
    const [skinStroke, veil] = strokes;
    assert(veil.overFringe && veil.alpha >= 0.3 && veil.alpha <= (id === 'glm' ? .58 : .52));
    assert(veil.alpha + (1 - veil.alpha) * skinStroke.alpha > .7, id + ' faint brow on skin');
    assert.equal(veil.tiltRange, skinStroke.tiltRange);
    assert.equal(veil.liftRange, skinStroke.liftRange);
    const ink = await mask(id, brow);
    let width = 0, centre = 0;
    for (let row = 0; row < brow.texH; row++) {
      const v = (row + 0.5) / brow.texH;
      const a = ink(0.5, v) / 255;
      width += a;
      centre += a * v;
    }
    const weight = width * brow.h / brow.texH / ipd;
    const rise = (eyes['center' + side][1] - brow.y - brow.h * centre / width) / ipd;
    // Compare the ink, not the transparent bounding box. Dark hair
    // needs a gentler stroke, and the fringe should veil it unevenly.
    const [minInk, maxInk, minRise, maxRise] = {
      glm: [.030, .037, .34, .38],
      deepseek: [.038, .046, .37, .41],
      qwen: [.035, .041, .37, .41],
      kimi: [.035, .043, .36, .40],
    }[id];
    assert(weight > minInk && weight < maxInk, id + ' eyebrow weight ' + weight);
    assert(rise > minRise && rise < maxRise, id + ' eyebrow position ' + rise);
    const { smile, laugh, serious, surprised } = model.physics.expressions;
    assert(laugh.browY < smile.browY && smile.browY < surprised.browY, id + ' static smile');
    if (id === 'glm') {
      assert(serious.browAngle > -.45 && serious.browAngle < -.25, 'GLM focus');
      assert(serious.browY > -.1 && veil.tint[0] > 1.5, 'GLM brow hidden in fringe');
    } else assert(serious.browAngle > -.85 && serious.browAngle < -.45, id + ' frown range');
    const profile = eyes.lashProfiles[side];
    assert.equal(profile.length, 33);
    assert(profile.every(Number.isFinite));
    const arm = layers.find((l) => l.tex === 'arm_std_' + side);
    assert(layers.indexOf(arm) > layers.findIndex((l) => l.type === 'torso_dome'), id + ' arm behind skirt');
    if (id === 'glm') await checkHand(model, side, 'arm_std_', [1313, 1174], 1374, 956);
    if (id === 'qwen') await checkHand(model, side, 'glove_', [1344, 1147], 1300, 963);
    if (id === 'kimi') await checkHand(model, side, 'arm_std_', [1292, 1181], 1355, 949);
    if (id === 'deepseek') await checkHand(model, side, 'arm_std_', [1315, 1150], 1356, 953);
  }
  if (id === 'qwen') {
    // Measure the exposed neck at the gold edges just either side of the
    // V. The pointed opening itself runs lower than the apparent neckline.
    const torso = layers.find(l => l.type === 'torso_dome');
    const [dx, dy] = torso.collarFit ?? [0, 0];
    const chin = neck.chin - face.jaw.lift;
    for (const x of [neck.contact.cx - 3, neck.contact.cx + 3]) {
      let edge = chin;
      while (edge < chin + ipd && world(dress, costume, x - dx, edge - dy) < 160) edge++;
      const exposed = (edge - chin) / ipd;
      assert(exposed >= .28 && exposed <= .37, 'Qwen collar clearance / pupil distance: ' + exposed);
      assert(world(skin, n, x, edge - 1) > 220, 'Qwen gap at collar');
    }
    const ear = await mask(id, parts.face_base);
    const charm = layers.find(l => l.tex === 'earring_L');
    assert(world(ear, parts.face_base, ...charm.pivot) > 220, 'Qwen earring detached');
    const silk = layers.find(l => l.tex === 'silk_drop');
    const hat = await mask(id, parts.beret_hat);
    assert(world(hat, parts.beret_hat, ...silk.pivot) > 180, 'Qwen tassel detached from beret');
    const opposite = layers.find(l => l.tex === 'earring_R');
    assert.equal(charm.pivot[1], opposite.pivot[1], 'Qwen hook heights');
    assert(layers.indexOf(charm) > layers.findIndex(l => l.type === 'front_bangs'));
    assert(!parts.temple_locks, 'duplicate temple arcs');
  }
  if (id === 'deepseek') {
    // The new one-piece hem reaches both outer folds before it tapers.
    for (let i = 0; i <= 100; i++) {
      const u = 0.03 + i * 0.0094;
      assert(dress(u, 0.65) > 220, 'missing DeepSeek pleat');
      assert(dress(u, 0.78 - Math.pow(2 * u - 1, 2) * 0.121) > 200, 'cropped DeepSeek hem');
    }
  }
  if (id === 'kimi') {
    // The old stockings enclosed a hole. The new ones stay separate
    // between the skirt and the ground, including at shoe level.
    assert(!model.allowedLargeCutouts);
    for (let i = 0; i <= 60; i++) {
      const v = 0.85 + (0.125 * i) / 60;
      assert(dress(0.466, v) > 220 && dress(0.548, v) > 220, 'Kimi missing stocking');
      let clear = false;
      for (let x = 0.496; x < 0.515; x += 0.0005) if (dress(x, v) < 80) clear = true;
      assert(clear, 'Kimi fused calves at ' + v);
    }
  }
};
