const assert = require('node:assert/strict');
const path = require('node:path');
const sharp = require('sharp');
const originals = require('./original/parts.json');
const image = (p) => sharp(path.join(__dirname, '../../characters/gpt', p.file));
const box = ({ x, y, w, h }) => [x, y, w, h];

async function verticalSpan(part, centre) {
  const { x, y, w, h, texW, texH } = part;
  const alpha = await image(part).extractChannel('alpha').raw().toBuffer();
  const u = Math.floor(((centre - x) * texW) / w);
  const rows = [];
  for (let j = 0; j < texH; j++) if (alpha[j * texW + u] >= 128) rows.push(j);
  assert(rows.length && rows.length === rows.at(-1) - rows[0] + 1, 'interrupted aperture');
  return [rows[0], rows.at(-1) + 1].map((v) => y + (v * h) / texH);
}

// Read a scanline in the orientation of the source painting, returning
// alternating left and right edges of the opaque intervals.
function edges(alpha, width, y, mirrored = false) {
  const runs = [];
  let inside = false;
  for (let x = 0; x < width; x++) {
    const current = alpha[y * width + (mirrored ? width - 1 - x : x)] >= 128;
    if (current !== inside) runs.push(x);
    inside = current;
  }
  assert(!inside && runs[0] !== 0, 'cutout touches its side at ' + y);
  return runs;
}

async function silhouette(part) {
  return image(part).extractChannel('alpha').raw().toBuffer();
}

async function checkDigits(hand, skin, right, rows) {
  // In this pose the thumb lies across the little finger. Check its
  // painted outline separately from the four tips on the silhouette.
  const counts = [1, 2, 3, 4, 4, 3, 2, 1];
  assert.equal(rows.length, counts.length);
  rows.forEach((y, index) => {
    const runs = edges(skin, hand.texW, y, right);
    assert.equal(runs.length, 2 * counts[index], hand.file + ' finger count at ' + y);
    if (counts[index] === 4) {
      for (let i = 2; i < runs.length; i += 2) assert(runs[i] - runs[i - 1] >= 3, 'merged fingers');
    }
  });
  const y = rows[2];
  const [start, end] = edges(skin, hand.texW, y, right);
  const left = right ? hand.texW - end : start;
  const line = await image(hand).extract({ left, top: y, width: end - start, height: 1 })
    .extractChannel('green').raw().toBuffer();
  if (right) line.reverse();
  const thumb = line[Math.floor(line.length * 0.35)];
  const pinky = line[Math.floor(line.length * 0.8)];
  const ink = Math.min(...line.subarray(Math.floor(line.length * 0.55), Math.floor(line.length * 0.73)));
  assert(thumb > pinky + 10 && ink < pinky - 40, hand.file + ' missing thumb overlap');
}

async function checkArm(arm, hand, right) {
  assert.deepEqual([arm.texW, arm.texH, hand.texW, hand.texH], [1328, 3584, 1392, 1856]);
  const [silk, skin] = await Promise.all([silhouette(arm), silhouette(hand)]);
  for (let y = 350; y <= 3450; y++) {
    const runs = edges(silk, arm.texW, y, right);
    assert.equal(runs.length, 2, arm.file + ' seam at ' + y);
    if (y === 1200) assert(runs[0] > 230 && runs[1] > 680, 'cuff contour');
  }
  await checkDigits(hand, skin, right, [1040, 1107, 1142, 1180, 1220, 1246, 1300, 1346]);
  // Every point along the cut edge of the new forearm must land on silk.
  for (let x = 330; x <= 500; x += 5) {
    const u = right ? hand.texW - 1 - x : x;
    let y = 0;
    while (y < hand.texH && skin[y * hand.texW + u] < 128) y++;
    const dstX = Math.floor(((hand.x + ((u + 0.5) * hand.w) / hand.texW - arm.x) * arm.texW) / arm.w);
    const dstY = Math.floor(((hand.y + (y * hand.h) / hand.texH - arm.y) * arm.texH) / arm.h);
    assert(silk[dstY * arm.texW + dstX] > 240, hand.file + ' sleeve gap at ' + x);
  }
}

async function checkDress(part, root) {
  assert.deepEqual([part.texW, part.texH], [2048, 3680]);
  const alpha = await silhouette(part);
  const left = (y) => edges(alpha, part.texW, y)[0];
  // A straight crop through the side ruffles erases these returning folds.
  for (const [peak, valley] of [
    [1440, 1500],
    [1840, 1920],
    [2250, 2370],
  ]) {
    assert(left(valley) - left(peak) > 15, 'missing ruffle at ' + peak);
  }
  for (let y = 120; y < 3200; y += 4) assert.equal(edges(alpha, part.texW, y).length, 2, 'hole at ' + y);
  const [cx, cy] = root.map((v, i) =>
    Math.round((v - (i ? part.y : part.x)) * (i ? part.texH / part.h : part.texW / part.w)),
  );
  const [l, r] = edges(alpha, part.texW, cy);
  assert(l < cx - 350 && r > cx + 350, 'tail attachment must stay inside the dress');
  assert(edges(alpha, part.texW, 3480).length >= 6, 'missing shoes or train');
  assert(!alpha.subarray(-part.texW * 16).some((a) => a > 20), 'cut off at floor');
}

async function checkContour(part, collar) {
  const p = await image(part).raw().toBuffer(),
    w = part.texW;
  for (const y of collar ? [320, 386, 452] : [133, 166, 199, 265]) {
    for (const dir of [1, -1]) {
      let x = dir === 1 ? 0 : w - 1;
      while (x >= 0 && x < w && p[4 * (y * w + x) + 3] < 128) x += dir;
      assert(x >= 0 && x < w, part.file + ' missing silhouette');
      const k = 4 * (y * w + x);
      // Sample the edge colour, then check that it grades into fabric.
      const edge = k + (collar ? 0 : 4 * dir);
      const tone = p[edge + 1];
      assert(tone > 45 && tone < (collar ? 80 : 105) && p[edge + 2] > tone, part.file + ' ink');
      assert(p[k + 4 * dir * (collar ? 12 : 6) + 1] > 145, part.file + ' thick outline');
    }
  }
}

module.exports = async function checkRestored(model, original, round) {
  assert.equal(model.edition, 'restored');
  assert.equal(original.edition, 'native');
  const calibrated = structuredClone(round);
  require('../articulation.cjs').gpt(calibrated);
  for (const field of ['id', 'camera', 'physics', 'skeleton', 'motions', 'partActions', 'hitZones']) {
    assert.deepEqual(original[field], round[field], field);
    assert.deepEqual(model[field], calibrated[field], field);
  }
  for (const [key, part] of Object.entries(originals)) {
    assert.deepEqual(original.parts[key], part, key);
    const { width, height, hasAlpha } = await image(part).metadata();
    assert.deepEqual([width, height, hasAlpha], [part.texW, part.texH, true], key);
  }
  for (const role of [model, original]) {
    const cfg = role.layers.find((l) => l.type === 'face_stack').eyes;
    assert.equal(cfg.lashProfile.length, 33);
    assert.equal(cfg.hingeY, cfg.restLidY + cfg.hingeOffsetY);
    assert.equal(cfg.maxOpening, 1.45);
  }
  for (const side of ['L', 'R']) {
    for (const prefix of ['sclera_', 'iris_', 'lash_open_']) {
      const key = prefix + side;
      assert.deepEqual(box(model.parts[key]), box(originals[key]), key);
      assert(model.parts[key].file.startsWith('parts/restored_'), key);
    }
    const sclera = model.parts['sclera_' + side],
      iris = model.parts['iris_' + side];
    assert.deepEqual(box(model.parts['lower_lid_' + side]), box(sclera));
    const centre = iris.x + iris.w / 2;
    const before = await verticalSpan(originals['sclera_' + side], centre);
    const after = await verticalSpan(sclera, centre);
    assert(
      after.every((y, i) => Math.abs(y - before[i]) < 0.35),
      'changed eye opening',
    );
    const [top, bottom] = await verticalSpan(iris, centre);
    assert(top < after[0] - 10 && bottom > after[1] + 2, 'iris clipped by old lids');
  }
  const tail = model.layers.findIndex((l) => l.type === 'dragon_tail');
  const skirt = model.layers.findIndex((l) => l.tex === 'torso_legs');
  const bodice = model.layers.findIndex((l) => l.type === 'torso_overlay');
  assert(tail >= 0 && tail < skirt, 'tail must stay behind the skirt');
  for (const side of ['L', 'R']) {
    const horn = 'horn_' + side;
    const { file, ...registration } = model.parts[horn];
    assert.deepEqual(original.parts[horn], { ...registration, file: original.parts[horn].file }, horn);
    assert.equal(file, 'parts/restored_' + horn + '.png');
    const arm = model.layers.findIndex((l) => l.type === 'dragon_arm' && l.side === side);
    assert(skirt < arm && arm < bodice, 'arm ' + side + ' must be in front of the skirt and behind the bodice');
    const layer = model.layers[arm];
    await checkArm(model.parts[layer.tex], model.parts[layer.handTex], side === 'R');
    const astra = model.parts['astra_arm_' + side];
    await checkDigits(astra, await silhouette(astra), side === 'R', [1940, 1984, 2011, 2027, 2039, 2060, 2090, 2114]);
    assert((await silhouette(model.parts[horn])).equals(await silhouette(original.parts[horn])), horn);
  }
  await checkDress(model.parts.torso_legs, model.layers[tail].root);
  await checkContour(model.parts.torso_legs, false);
  await checkContour(model.parts.bodice_collar_overlay, true);
  for (let i = 1; i <= 8; i++) {
    const { width, height } = await sharp(path.join(__dirname, 'references', 'B0' + i + '.jpg')).metadata();
    assert.deepEqual([width, height], [1024, 1024]);
  }
  await require('./check-dynamics.cjs')(model);
  console.log('White dragon registration, linework, original aperture and 8 references OK');
};
