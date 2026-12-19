const assert = require('node:assert/strict');
const path = require('node:path');
const sharp = require('sharp');
const targets = require('./targets.json');
const { atlas } = require('./cut.cjs');

// For sculpted locks both solid white and transparent loops are intentional.
// Check the finished matte against the source inside the ink AND between the
// curls. Skip the feathered crown, edge resampling and soft wisps.
async function checkHair(model) {
  const {
    id,
    parts: { hair_back: p },
  } = model;
  const sheet = await atlas(id + (['glm', 'kimi'].includes(id) ? '-art1HD' : '-rearHD'));
  const { w, data, label, items } = sheet,
    {
      id: piece,
      box: [x0, y0, x1, y1],
    } = items[0];
  const [l, t, r, b] = targets[id].hair_back;
  const file = path.join(__dirname, '../../characters', id, p.file);
  const alpha = await sharp(file).extractChannel('alpha').raw().toBuffer();
  const ink = new Uint8Array(label.length),
    voids = new Uint8Array(label.length);
  for (let i = 0; i < label.length; i++) {
    ink[i] = label[i] === piece && data[i * 4 + 3] >= 210;
    voids[i] = label[i] !== piece && data[i * 4 + 3] < 45;
  }
  let opaque = 0,
    air = 0;
  for (let y = t + 175; y < b - 4; y++) {
    const sy = y0 + Math.floor(((y - t + 0.5) * (y1 - y0)) / (b - t));
    for (let x = l + 4; x < r - 4; x++) {
      const sx = x0 + Math.floor(((x - l + 0.5) * (x1 - x0)) / (r - l));
      const j = sy * w + sx,
        a = alpha[y * p.texW + x];
      const buf = ink[j] ? ink : voids[j] ? voids : null;
      if (
        !buf ||
        !(
          buf[j - 1] &&
          buf[j + 1] &&
          buf[j - w] &&
          buf[j + w] &&
          buf[j - w - 1] &&
          buf[j - w + 1] &&
          buf[j + w - 1] &&
          buf[j + w + 1]
        )
      )
        continue;
      if (buf === ink) {
        opaque++;
        if (a < 245) throw Error(id + ' missing hair at ' + [x, y, a]);
      } else {
        air++;
        if (a > 10) throw Error(id + ' filled hair opening at ' + [x, y, a]);
      }
    }
  }
  assert(opaque > 1e5 && air > 1e5, id + ' missing solid or airy hair');
  console.log(id, opaque, 'strand and', air, 'transparent texels match the painting');
}

function sampleEyes(renderer, model, expectedSize = [448, 540, 768, 544]) {
  const cfg = model.layers.find((l) => l.type === 'face_stack').eyes;
  for (const side of ['L', 'R']) {
    const iris = model.parts[cfg['iris' + side]],
      lash = model.parts['lash_open_' + side];
    assert.deepEqual([iris.texW, iris.texH, lash.texW, lash.texH], expectedSize);
    for (const smile of [0, 1]) {
      let last;
      for (let n = 0; n <= Math.round(100 * (cfg.maxOpening ?? 1.15)); n++) {
        const points = [];
        let lashDraws = 0;
        renderer._drawMesh = (mesh, name, fn) => {
          if (!mesh.startsWith('lash_')) return;
          lashDraws++;
          assert.equal(name, 'lash_open_' + side);
          if (n === 0 && model.edition === 'restored' && model.id !== 'gpt') {
            // Measure the centre of the painted stroke, not the corners
            // of its padded texture. Both poses must retain a curved lid.
            const line = i => {
              const y = iris.y + iris.h / 2 + cfg.lashProfiles[side][side === 'R' ? i : 32 - i];
              return fn(i / 32, (y - lash.y) / lash.h, lash.x + i / 32 * lash.w, y)[1];
            };
            const bend = (line(16) - (line(4) + line(28)) / 2) / cfg.paintedSize[1];
            assert(smile ? bend < -12 : bend > 5, model.id + ' flat closed eyelid');
            // The lowest painted lash at the outer corner should tuck
            // into the stroke even on the wider Qwen atlas.
            const col = model.id === 'qwen' ? 12 : 9, i = side === 'R' ? col : 32 - col;
            const y = iris.y + iris.h / 2 + cfg.lashProfiles[side][col] + 16;
            const tip = fn(i / 32, (y - lash.y) / lash.h, lash.x + i / 32 * lash.w, y);
            assert(tip[1] - line(i) < 3.1, model.id + ' dangling outer eyelash');
          }
          for (let i = 0; i <= 32; i++) {
            const u = i / 32,
              v = (iris.y + iris.h / 2 - lash.y) / lash.h;
            const xy = fn(u, v, lash.x + u * lash.w, lash.y + v * lash.h);
            assert(xy.every(Number.isFinite));
            if (last)
              assert(Math.hypot(xy[0] - last[i][0], xy[1] - last[i][1]) < 1.3, model.id + ' jump at ' + n);
            points.push(xy);
          }
        };
        renderer._renderPortraitEye(side, cfg, n / 100, {
          time: 0,
          browAngle: 0.4,
          eyeSmile: smile,
          tears: 0,
          pupilScale: 1,
          eyeBallX: 1,
          eyeBallY: -1,
        });
        assert.equal(lashDraws, 1, model.id + ' lost/doubled lash');
        last = points;
      }
    }
  }
}

// The two strokes straddling the bangs must coincide while the eyelids
// close. Sample the same painted line as it moves from smile to laugh.
function checkLaughBrows(renderer, model) {
  const { smile, laugh } = model.physics.expressions;
  const eyes = model.layers.find(l => l.type === 'face_stack').eyes;
  const span = eyes.centerL[0] - eyes.centerR[0];
  for (const side of ['L', 'R']) {
    const layers = model.layers.filter(l => l.tex === 'brow_' + side);
    const p = model.parts['brow_' + side];
    assert.equal(p.inkAxis.length, layers[0].grid[0] + 1);
    assert(p.inkAxis.every(v => v >= 0 && v <= 1));
    const y = v => p.y + v * p.h;
    const axis = p.inkAxis[(p.inkAxis.length - 1) / 2];
    const sample = (layer, t) => {
      let at;
      renderer._drawMesh = (_, __, fn) => { at = v => fn(.5, v, p.x + p.w / 2, y(v))[1]; };
      const mix = (a, b) => a + t * (b - a);
      renderer._renderLayer(layer, {
        browY: mix(smile.browY, laugh.browY), browAngle: mix(smile.browAngle, laugh.browAngle),
        eyeSmile: mix(smile.eyeSmile, 1),
      });
      return [at(axis), (at(1) - at(0)) / p.h];
    };
    const start = sample(layers[0], 0);
    let last = start;
    for (let i = 1; i <= 24; i++) {
      const now = sample(layers[0], i / 24);
      assert.deepEqual(now, sample(layers[1], i / 24), 'split brow over bangs');
      assert(Math.abs(now[0] - last[0]) < span * .01 && Math.abs(now[1] - last[1]) < .085, 'brow jump');
      last = now;
    }
    const drop = (last[0] - start[0]) / span;
    // Measure against the laugh stroke. Checking only the movement of
    // the brow let two nearly parallel arches crowd each other.
    const plate = model.parts['lash_smile_' + side];
    assert.equal(plate.inkAxis.length, eyes.lashProfiles[side].length);
    assert(plate.inkAxis.every(v => v > 0 && v < 1), model.id + ' invalid smile UV');
    const apex = plate.y + plate.inkAxis[18] * plate.h - plate.bend + plate.outerDrop / 2;
    const gap = (apex - last[0]) / span;
    assert(drop > .02 && drop < .055 && gap > .27 && gap < .34, model.id + ' laugh brow spacing ' + gap);
    assert(Math.abs(start[1] - 1) < 1e-6 && last[1] >= 1.22 && last[1] < 1.75, model.id + ' laugh brow width');
  }
}

// Follow the actual 1 → 6 → 1 controller track, including the few
// frames between a narrow aperture and a fully painted smile. A blink
// at the same opening must never select the smile texture.
function checkLaughTrack(renderer, model, BioRigController, clips) {
  const r = Object.create(renderer);
  const eyes = model.layers.find(l => l.type === 'face_stack').eyes;
  const ipd = eyes.centerL[0] - eyes.centerR[0];
  const bio = new BioRigController();
  bio.configure(model.physics, model.id);
  bio.blinkTimer = 100;
  const input = { targetX: 0, targetY: 0, targetZ: 0, gazeX: 0, gazeY: 0, bodyPosX: 0, clipBodyVelY: 0 };
  let blend, mode, aperture, stroke, socket;
  r.uLashBlend = 'ink';
  r.uUseSoftMask = 'mode';
  r.gl = Object.create(renderer.gl);
  r.gl.uniform1f = (key, v) => { if (key === 'ink') blend = v; };
  r.gl.uniform1i = (key, v) => { if (key === 'mode') mode = v; };
  r._drawMesh = (mesh, tex, fn, alpha) => {
    if (mesh.startsWith('sclera_')) {
      aperture = alpha;
      socket = fn;
    }
    if (!mesh.startsWith('lash_')) return;
    assert(!stroke, 'second eyelid draw');
    assert.equal(mode, blend ? 3 : 0);
    stroke = fn;
  };
  const previous = {};
  function check(side, state, opening) {
    const lash = model.parts['lash_open_' + side], iris = model.parts[eyes['iris' + side]];
    socket = stroke = null;
    blend = mode = aperture = 0;
    r._renderPortraitEye(side, eyes, opening, state);
    assert(stroke && mode === 0, 'missing stroke or leaked shader mode');
    assert(!(aperture && blend > .5), 'exposed iris beneath painted smile');
    const y = i => {
      const u = (side === 'R' ? i : 32 - i) / 32;
      const h = iris.y + iris.h * .5 + eyes.lashProfiles[side][i];
      return stroke(u, (h - lash.y) / lash.h, lash.x + u * lash.w, h)[1];
    };
    // Transparent gutters differ per character. Probe the ends of the
    // visible line in the registered smile atlas, not fixed grid indices.
    const plate = model.parts['lash_smile_' + side];
    const line = [.055, .55, .945].map(t => {
      const u = .085 + .884 * t;
      const x = plate.x + plate.w * (side === 'R' ? u : 1 - u);
      const column = Math.round(32 * (x - lash.x) / lash.w);
      return y(side === 'R' ? column : 32 - column);
    });
    if (previous[side]) line.forEach((v, j) => {
      assert(Math.abs(v - previous[side][j]) < .06 * ipd, model.id + ' lid jumped at ' + j);
    });
    previous[side] = line;
    if (state.laughAmount > .99) {
      const [outer, top, inner] = line.map(v => (v - eyes['center' + side][1]) / ipd);
      assert.equal(blend, 1);
      assert.equal(aperture, 0);
      assert(top > -.075 && top < -.01 && outer > top + .04 && inner > top + .04,
        model.id + ' smile arch ' + [outer, top, inner]);
    }
    if (state.laughAmount < .01 && !state.patBlend && !state.performance?.lidSmile) assert.equal(blend, 0);
    const column = Math.round(32 * (iris.x + iris.w / 2 - lash.x) / lash.w);
    const x = lash.x + column * lash.w / 32;
    const upper = y(side === 'R' ? column : 32 - column);
    const lower = socket?.(0, 0, x, iris.y + iris.h * .86)[1];
    return { upper, lower, blend, aperture };
  }
  for (const name of ['smile', 'laugh', 'smile']) {
    bio.setExpression(name);
    for (let n = 0; n < 50; n++) {
      const state = bio.step(input, 1 / 60);
      check('R', state, state.eyeLOpen);
      check('L', state, state.eyeROpen);
    }
    assert(Math.abs(bio.laughAmount - (name === 'laugh' ? 1 : 0)) < .002);
    if (name === 'smile') {
      const state = bio.step(input, 1 / 60);
      // A normal blink can close fully without ever using smile ink.
      for (const side of ['L', 'R']) {
        delete previous[side];
        check(side, state, 0);
        assert.equal(aperture, 0);
        delete previous[side];
      }
    }
  }
  if (['deepseek', 'qwen', 'kimi'].includes(model.id))
    assert(eyes.patSmile, model.id + ' missing head pat lid curve');
  if (!eyes.patSmile) return;
  // Let any residual expression easing settle before measuring the return.
  for (let i = 0; i < 60; i++) bio.step(input, 1 / 60);
  const neutral = bio.step(input, 1 / 60);
  const start = check('R', neutral, neutral.eyeLOpen);
  bio.triggerHeadPat();
  const path = [];
  for (let i = 1; i <= 120; i++) {
    const s = bio.step(input, 1 / 60);
    path.push(check('R', s, s.eyeLOpen));
    check('L', s, s.eyeROpen);
  }
  const closed = path[59];
  assert.equal(closed.blend, 1);
  assert.equal(closed.aperture, 0);
  assert(closed.upper - start.upper > .065 * ipd, model.id + ' upper lid stalled on head pat');
  assert(Math.max(...path.map(f => f.upper)) - closed.upper < .015 * ipd, model.id + ' pat rebounded');
  assert(Math.abs(path.at(-1).upper - start.upper) < .01);
  if (model.id === 'qwen') {
    const bow = clips.find(c => c.id === 'lady_curtsy');
    for (let i = 0; i <= 200; i++) {
      const cue = bow.eval(i / 60);
      const state = { ...neutral, performance: cue, eyeSmile: neutral.eyeSmile + cue.eyeSmileAdd };
      const lid = check('R', state, neutral.eyeLOpen * cue.eyeLOpenMul);
      if (i === 101) assert.equal(lid.blend, 1, 'missing curved eyelid in salute');
    }
  }
  if (model.id === 'deepseek') {
    const splash = clips.find(c => c.id === 'tail_dance');
    for (let i = 0; i <= 210; i++) {
      const cue = splash.eval(i / 60);
      const state = { ...neutral, performance: cue, eyeSmile: neutral.eyeSmile + cue.eyeSmileAdd };
      const watch = check('R', state, neutral.eyeLOpen * cue.eyeLOpenMul);
      const wink = check('L', state, neutral.eyeROpen * cue.eyeROpenMul);
      assert(watch.lower - watch.upper > .8 * (start.lower - start.upper), 'watching eye clipped');
      if (i === 114) assert.equal(wink.blend, 1);
      if (i === 148) assert.equal(wink.aperture, 1);
    }
  }
}

function checkTail(renderer, model) {
  const layers = model.layers.filter((l) => l.type === 'brush_tail');
  assert.deepEqual(
    layers.map((l) => !!l.behindDress),
    [true, false],
  );
  const layer = layers[1],
    p = model.parts.tail,
    rows = layer.grid[1];
  const tip = [];
  for (let frame = 0; frame < 240; frame++) {
    const t = frame / 24;
    let previous;
    renderer._drawMesh = (_mesh, _tex, fn) => {
      for (let i = 0; i <= rows; i++) {
        const v = i / rows,
          f = v * (layer.centreline.length - 1),
          j = Math.min(Math.floor(f), layer.centreline.length - 2);
        const u = layer.centreline[j] * (j + 1 - f) + layer.centreline[j + 1] * (f - j);
        const x = p.x + p.w * u,
          y = p.y + p.h * v;
        const [a, b] = fn(u, v, x, y);
        if (i === 0) assert(Math.hypot(a - x, b - y) < 1e-5, 'drifting root');
        else {
          const rest = Math.hypot(x - previous.x, y - previous.y);
          const actual = Math.hypot(a - previous.a, b - previous.b);
          assert(Math.abs(actual - rest) < 1e-5, 'stretching tail at row ' + i);
        }
        if (i === rows && frame < 192) tip.push(a);
        previous = { x, y, a, b };
      }
    };
    const impulse = frame < 192 ? 0 : Math.sin(t * 6);
    renderer._renderLayer(layer, {
      time: t,
      tailAngles: [0, 0.02, 0.04, 0.11],
      tailSwishQ: [0, impulse, impulse, impulse],
      tailSwishScale: 1,
      performance: { plumeCurl: impulse * 0.7 },
    });
  }
  const travel = Math.max(...tip) - Math.min(...tip);
  assert(travel > 10 && travel < 160, 'idle travel ' + travel);
  console.log('Fox tail preserves all segment lengths, idle tip span', travel.toFixed(1));
}

async function main() {
  const { CharacterRenderer } = await import('../../engine/renderer.js');
  const { BioRigController } = await import('../../engine/physics.js');
  const { MotionPlayer } = await import('../../engine/motions.js');
  const { scores } = await import('../../engine/performances.js');
  let clipCount = 0;
  const seen = new Set(),
    labels = new Set();
  for (const id of ['nainai', ...Object.keys(targets)]) {
    const model = require('../../characters/' + id + (id === 'nainai' ? '/character.json' : '/round.json'));
    const player = new MotionPlayer();
    player.setClips(model.motions);
    if (id === 'nainai') assert.equal(player.clips.length, 4);
    else assert.deepEqual(model.motions.map(m => [m.id, m.label, m.archetype]), scores[id]);
    clipCount += player.clips.length;
    for (const z of model.hitZones) if (z.motion) assert(player.clips.some((c) => c.id === z.motion));
    for (const c of player.clips) {
      seen.add(c.eval);
      labels.add(c.label);
      for (let n = 0; n <= 120; n++) {
        const p = c.eval((n * c.duration) / 120);
        assert(Object.values(p).every(Number.isFinite), id + ' ' + c.id);
        if (c.id === 'dragon_wings')
          assert.equal(p.mouthOpenAdd ?? 0, 0, 'wing beats must preserve the current mouth opening');
        if (id !== 'nainai' && (n === 0 || n === 120)) {
          for (const [k, value] of Object.entries(p))
            assert(Math.abs(value - (k.endsWith('OpenMul') ? 1 : 0)) < 1e-5, k + ' did not settle');
        }
      }
    }
    if (id === 'nainai') continue;
    const r = Object.create(CharacterRenderer.prototype);
    r.gl = new Proxy({}, { get: () => () => {} });
    r.textures = Object.fromEntries(Object.entries(model.parts).map(([k, entry]) => [k, { entry }]));
    r._headTransform = r._bodyTransform = (x, y) => [x, y];
    sampleEyes(r, model);
    if (id === 'gpt') {
      const dragon = require('../../characters/gpt/sunburst.json');
      await require('../dragon/check.cjs')(dragon, model);
      r.textures = Object.fromEntries(Object.entries(dragon.parts).map(([k, entry]) => [k, { entry }]));
      sampleEyes(r, dragon, [512, 535, 1024, 450]);
      const restored = require('../../characters/gpt/character.json');
      const native = require('../../characters/gpt/native.json');
      await require('../dragon/check-restored.cjs')(restored, native, model);
      for (const [edition, sizes] of [
        [native, [140, 168, 356, 238]],
        [restored, [560, 672, 1068, 714]],
      ]) {
        r.textures = Object.fromEntries(Object.entries(edition.parts).map(([k, entry]) => [k, { entry }]));
        sampleEyes(r, edition, sizes);
      }
    }
    if (id !== 'gpt') {
      const restored = require('../../characters/' + id + '/character.json');
      assert.deepEqual(restored.motions, model.motions);
      r.textures = Object.fromEntries(Object.entries(restored.parts).map(([k, entry]) => [k, { entry }]));
      sampleEyes(r, restored, [560, 672, 1068, 714]);
      checkLaughBrows(r, restored);
      checkLaughTrack(r, restored, BioRigController, player.clips);
      if (id === 'glm') checkTail(r, restored);
    }
    await checkHair(model);
  }
  assert.equal(seen.size, clipCount);
  assert.equal(labels.size, clipCount);
  console.log(clipCount, 'distinct clips and continuous blink/smile tracks OK');
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
