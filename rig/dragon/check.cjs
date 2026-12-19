const assert = require('node:assert/strict');
const path = require('node:path');
const sharp = require('sharp');

module.exports = async function checkDragon({ parts, layers, ...model }, baseline) {
  const resolve = (name) => path.join(__dirname, '../../characters/gpt', parts[name].file);
  const layer = (type) => layers.find((l) => l.type === type);
  for (const field of ['id', 'camera', 'physics', 'skeleton', 'motions', 'partActions', 'hitZones']) {
    assert.deepEqual(model[field], baseline[field], 'A/B diverged on ' + field);
  }
  for (const { tex } of layers) if (tex) assert(parts[tex], tex);
  assert(!layer('sidelock_pendulum'));
  assert(layer('front_bangs').sideFall);
  assert(layers.indexOf(layer('neck')) < layers.indexOf(layer('torso_dome')));
  for (const [name, p] of Object.entries(parts)) {
    const { width, height, hasAlpha } = await sharp(resolve(name)).metadata();
    assert.deepEqual([width, height, hasAlpha], [p.texW, p.texH, true], name);
    if (!p.file.startsWith('sunburst/')) assert.equal(p.file, baseline.parts[name].file, name);
  }
  const { eyes } = layer('face_stack');
  assert.equal(eyes.lashProfile.length, 33);
  for (const side of ['L', 'R']) {
    const iris = parts[eyes['iris' + side]],
      socket = parts['sclera_' + side];
    assert.deepEqual([iris.x + iris.w / 2, iris.y + iris.h / 2], eyes['center' + side]);
    for (const part of ['lower_lid_', 'lash_open_']) {
      const p = parts[part + side];
      for (const k of ['x', 'y', 'w', 'h', 'texW', 'texH'])
        assert.equal(p[k], socket[k], part + side + ' ' + k);
    }
    const alpha = await sharp(resolve('sclera_' + side))
      .extractChannel('alpha')
      .raw()
      .toBuffer();
    const u = Math.round(((iris.x + iris.w / 2 - socket.x) * socket.texW) / socket.w);
    let span = 0;
    for (let y = 0; y < socket.texH; y++) if (alpha[y * socket.texW + u] > 127) span++;
    const height = (span * socket.h) / socket.texH;
    assert(height > 20 && height < 25, 'check almond opening at pupil ' + height);
  }
  // No pinholes across the join with the original skirt.
  const p = parts.torso_legs;
  const a = await sharp(resolve('torso_legs')).extractChannel('alpha').raw().toBuffer();
  for (let y = 879; y < 976; y++)
    for (let x = 895; x < 1030; x++) {
      const i = Math.floor(((y - p.y) * p.texH) / p.h) * p.texW + Math.floor(((x - p.x) * p.texW) / p.w);
      assert(a[i] >= 250, 'waist gap at ' + x + ',' + y);
    }
  console.log('Sunburst dragon: shared motion, eye registration and waist coverage OK');
};
