// Texture coverage and placement checks for the portrait rigs.
// All negative controls below use in-memory copies.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const sharp = require('sharp');
const { portraits } = require('./sheets.cjs');
const settings = require('./landmarks.cjs');
const native = require('./portrait-map.cjs');
const { geometry } = require('./plates.cjs');
const ids = [...Object.keys(portraits), ...Object.keys(geometry)];
const root = path.resolve(__dirname, '..', 'characters');
const expressions = ['smile', 'calm', 'surprised', 'shy', 'pout', 'laugh', 'serious', 'sad'];
function checkLayout(model) {
  const { id, parts, layers, physics } = model;
  const g = geometry[id];
  const [cx, chin] = g ? [960, 48 + 1.475 * g.ay] : portraits[id].centre;
  const scale = g ? g.ratio * 1.475 : 0.5;
  const profile = native[id] ?? settings[id],
    face = layers.find((l) => l.type === 'face_stack');
  assert(face.portrait);
  const continuousBack = model.edition === 'restored' && id !== 'gpt';
  assert.equal(layers.filter((l) => l.tex === 'nape').length, continuousBack ? 0 : 1);
  const neck = layers.findIndex((l) => l.type === 'neck');
  const collar = layers.findIndex((l) => l.type === 'torso_overlay');
  if (continuousBack) {
    assert(neck >= 0 && collar === -1 && layers[neck + 1]?.type === 'torso_dome', 'integrated collar');
  } else {
    assert(neck >= 0 && collar >= 0);
    assert(id === 'gpt' && model.edition === 'restored' ? neck + 1 === collar : neck > collar, 'neck layering');
  }
  assert.equal(face.eyes.highlights.length, 0);
  for (const layer of layers) if (layer.tex) assert(parts[layer.tex], layer.tex);
  for (const [i, side] of ['R', 'L'].entries()) {
    for (const key of ['tear', 'brow', 'lash_smile', 'lash_open', 'sclera', 'iris', 'lower_lid'])
      assert(parts[key + '_' + side]);
    const eye = parts[face.eyes['iris' + side]];
    const [x, y, rx, ry] = g ? profile.eyes[i].iris : profile.eyes[i];
    if (id === 'glm' && model.edition === 'restored') {
      const x0 = i ? 1004 : 906;
      assert(Math.abs(eye.x + eye.w / 2 - x0) < 1e-6, 'iris x');
      assert(Math.abs(eye.y + eye.h / 2 - 410) < 1e-6, 'iris y');
      assert.deepEqual(face.eyes['center' + side], [x0, 410]);
      assert.deepEqual(face.mouthCenter, [955, 472]);
      assert.equal(parts.nose.x + parts.nose.w / 2, 955);
      assert.equal(parts.face_base.x + parts.face_base.w / 2, 955);
      assert.deepEqual(face.eyes.lashProfiles.R, face.eyes.lashProfiles.L);
      assert(Math.abs(parts.mouth_smile.roll - Math.atan2(12.5, 65)) < 0.01, 'GLM smile slant');
    } else if (id === 'kimi' && model.edition === 'restored') {
      const x0 = i ? 1017 : 903;
      assert.equal(eye.x + eye.w / 2, x0, 'iris x');
      assert.equal(eye.y + eye.h / 2, 422, 'iris y');
      assert.deepEqual(face.eyes['center' + side], [x0, 422]);
      assert.deepEqual(face.mouthCenter, [960, 497]);
      assert.equal(parts.nose.x + parts.nose.w / 2, 960);
    } else {
      assert(Math.abs((g?.bx ?? 380) + (eye.x + eye.w / 2 - cx) / scale - x) < 0.05, 'iris x');
      const shift = id === 'qwen' && model.edition === 'restored' ? 1 : 0;
      assert(Math.abs((g?.by ?? 560) + (eye.y + eye.h / 2 - chin - shift) / scale - y) < 0.05, 'iris y');
    }
    assert(
      Math.abs(eye.w - (2 * rx + 6) * scale) < 1 && Math.abs(eye.h - (2 * ry + 6) * scale) < 1,
      'iris scale',
    );
    const aperture = parts['sclera_' + side],
      lash = parts['lash_open_' + side];
    for (const k of ['x', 'y', 'w', 'h']) assert.equal(aperture[k], lash[k], 'lid registration');
  }
  for (const k of expressions) {
    const lip = parts['mouth_' + k];
    const glmSad = id === 'glm' && model.edition === 'restored' && k === 'sad';
    const plate = glmSad ? 'serious' : k;
    const i = expressions.indexOf(plate);
    assert.equal(lip.file, 'parts/mouth_' + plate + '.png', 'mouth assignment');
    assert(Math.abs(lip.w - scale * profile.lips[i][2]) < 0.0001, 'mouth width');
    assert(Math.abs(lip.h - scale * profile.lips[i][3]) < 0.0001, 'mouth height');
    if (glmSad) {
      assert.equal(lip.roll, parts.mouth_serious.roll, 'GLM sad lip alignment');
      assert(lip.cornerDrop > 0 && !parts.mouth_serious.cornerDrop, 'GLM sad-only downturn');
    }
    const expected = { ...profile.expressions[k] };
    if (id === 'glm' && model.edition === 'restored') {
      if (k === 'smile') expected.eyeOpen = 0.91;
      if (k === 'calm') expected.eyeOpen = 0.93;
    }
    const brows = model.edition === 'restored' && require('./atelier/brows.cjs').expression[id]?.[k];
    if (brows) [expected.browY, expected.browAngle] = brows;
    assert.deepEqual(physics.expressions[k], expected, 'expression profile');
  }
  assert.equal(face.laughOpening, physics.expressions.laugh.mouthOpen);
}
// Check the only large alpha exclusion in these two rigs independently of
// the general pinhole test. A gap in the skirt must never pass as this gap.
async function checkCalves(file) {
  const {
    data,
    info: { width: w, height: h },
  } = await sharp(file).extractChannel('alpha').raw().toBuffer({ resolveWithObject: true });
  const xScale = w / 941,
    yScale = h / 1390;
  const mid = Math.floor((1510 - 282) * yScale) * w + Math.floor(479 * xScale);
  assert(data[mid] < 10, 'Kimi leg gap missing');
  const q = [mid];
  data[mid] = 255;
  let left = w,
    right = 0,
    top = h,
    bottom = 0;
  for (let i = 0; i < q.length; i++) {
    const p = q[i],
      x = p % w,
      y = Math.floor(p / w);
    assert(x > 0 && x < w - 1 && y > 0 && y < h - 1, 'leg gap reaches exterior');
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
    for (const k of [p - w, p + w, p - 1, p + 1])
      if (data[k] < 248) {
        data[k] = 255;
        q.push(k);
      }
  }
  const bounds = [left / xScale, 282 + top / yScale, right / xScale, 282 + bottom / yScale];
  assert(
    bounds.every((v, i) => Math.abs(v - [456, 1391, 507, 1609][i]) < 2) && Math.abs(q.length - 55700) < 600,
    'Kimi gap changed',
  );
  console.log('Kimi enclosed leg gap', bounds.map(Math.round), q.length, 'pixels OK');
}
function checkGlmMouth(renderer, model) {
  const rig = Object.create(renderer);
  rig.charId = model.id;
  const face = model.layers.find(l => l.type === 'face_stack');
  rig.textures = Object.fromEntries(Object.entries(model.parts).map(([key, entry]) => [key, { entry }]));
  rig._headTransform = (x, y) => [x, y];
  let downturn;
  const draw = (expressionId, speaking, camMouth = false) => {
    const names = [];
    rig._drawMesh = (_, texture, vertex) => {
      names.push(texture);
      const { x, w } = model.parts[texture];
      const y = u => vertex(u, 0.5, x + w * u, face.mouthCenter[1])[1];
      downturn = (y(0) + y(1)) / 2 - y(0.5);
    };
    rig._renderPortraitMouth(face, { expressionId, mouthOpen: 0, speaking, camMouth });
    return names;
  };
  assert.deepEqual(draw('sad', 0), ['mouth_sad']);
  assert.deepEqual(draw('sad', 0.15), ['mouth_sad', 'mouth_surprised']);
  assert(downturn > 0, 'small vowels should keep the downturn');
  assert.deepEqual(draw('sad', 0.8), ['mouth_surprised']);
  assert(Math.abs(downturn) < 1e-6, 'wide vowels should relax the corners');
  assert.deepEqual(draw('sad', 0.5, true), ['mouth_open']);
  assert.deepEqual(draw('serious', 0.5), ['mouth_open']);
}

function checkBookJoints(renderer, model) {
  renderer.charDef = model;
  const hand = model.layers.find(l => l.tex === 'book_rest');
  const grip = model.layers.find(l => l.tex === 'book_grip');
  const distance = ([x, y], [a, b]) => Math.hypot(x - a, y - b);
  for (const angleX of [-1, 0, 1]) for (const angleY of [-1, 0, 1]) {
    for (const reach of [0.33, 0.54, 0.85, 1]) {
      const state = {
        angleX, angleY, angleZ: angleX * 0.85, hipX: 0.3, bodyX: -angleX * 0.7,
        bodyZ: angleY * 0.5, breath: 0.9, shoulderLift: 0.25,
        performance: { bookLift: angleY },
      };
      for (const layer of [hand, grip]) {
        const joint = renderer._bookArm(layer, state, reach);
        const at = (x, y) => joint(0, 0, x, y);
        const anchor = renderer._bodyTransform(...layer.elbow, state, 0.24);
        assert(distance(at(...layer.elbow), anchor) < 1e-6, 'detached elbow');
        if (layer === hand) {
          const finger = at(...layer.tip);
          if (reach === 1) {
            const jaw = renderer._headTransform(...layer.chin, state, 0.22);
            assert(distance(finger, jaw) < 3 && Math.abs(finger[1] - jaw[1]) <= 1.5, 'lost chin contact');
          }
          for (const x of [720, 768, 814]) for (let y = 675; y < 838; y += 12) {
            const [a, b] = at(x, y), [c, d] = at(x + 1, y), [e, f] = at(x, y + 1);
            assert((c - a) * (f - b) - (d - b) * (e - a) > 0.15, 'inverted book sleeve');
          }
          const wrist = [865, 625];
          const length = distance(layer.tip, wrist) * layer.handScale;
          assert(Math.abs(distance(finger, at(...wrist)) - length) < 1e-6, 'palm stretched');
        } else {
          const span = distance(at(765, 900), at(970, 760));
          assert(Math.abs(span - Math.hypot(205, 140)) < 1e-6, 'book sheared in hand');
        }
      }
    }
  }
}

function checkWrist(renderer, model, Controller) {
  const bio = new Controller();
  bio.configure(model.physics, model.id);
  const rig = Object.create(renderer);
  rig.charDef = model;
  rig.textures = model.parts;
  const input = { targetX: 0, targetY: 0, targetZ: 0, gazeX: 0, gazeY: 0,
    bodyPosX: 0, clipBodyVelY: 0, performance: { armLRot: -0.5 } };
  const state = bio.step(input, 1 / 60);
  assert(state.wrist.L > 0 && state.wrist.L <= 0.12 && state.wrist.R === 0, 'coupled wrist springs');
  assert.equal(bio.step(input, 1 / 60, 0).wrist.L, 0, 'wrist physics disabled');
  for (const layer of model.layers.filter(l => l.type === 'bell_arm')) {
    const [x, y] = layer.wrist, sign = layer.side === 'R' ? -1 : 1;
    let at;
    rig._drawMesh = (_, tex, fn) => { at = (dx, dy) => fn(0, 0, x + dx * sign, y + dy); };
    rig._renderLayer(layer, { ...state, armLRot: -0.6, armRRot: 0.6, wrist: { L: 0, R: 0 } });
    const before = at(63, 90);
    if (layer.restAngles) {
      const neutral = { ...layer, restAngles: null };
      const pose = { ...state, armLRot: -0.6, armRRot: 0.6, wrist: { L: 0, R: 0 } };
      rig._renderLayer(neutral, pose);
      assert.deepEqual(at(63, 90), before, 'resting bias changed raised hand');
      const idle = { ...pose, armLRot: 0, armRRot: 0 };
      rig._renderLayer(neutral, idle);
      const [ux, uy] = at(63, 90);
      rig._renderLayer(layer, idle);
      const [px, py] = at(63, 90), [qx, qy] = at(83, 110);
      assert(Math.hypot(px - ux, py - uy) > 3, 'resting pose ignored');
      assert(Math.abs(Math.hypot(px - qx, py - qy) - Math.hypot(20, 20)) < 1e-5, 'resting palm stretched');
    }
    rig._renderLayer(layer, { ...state, armLRot: -0.6, armRRot: 0.6, wrist: { L: -0.1, R: 0.1 } });
    const [ax, ay] = at(63, 90), [bx, by] = at(83, 110);
    assert(Math.hypot(ax - before[0], ay - before[1]) > 9, 'locked wrist');
    assert(Math.abs(Math.hypot(ax - bx, ay - by) - Math.hypot(20, 20)) < 1e-5, 'deformed palm');
  }
}

async function main() {
  const { BioRigController, EXPRESSIONS } = await import('../engine/physics.js');
  const { CharacterRenderer } = await import('../engine/renderer.js');
  // These projection methods only need CSS dimensions and the character sheet.
  const camera = Object.create(CharacterRenderer.prototype);
  for (const id of ['nainai', ...ids]) {
    camera.charDef = JSON.parse(fs.readFileSync(path.join(root, id, 'character.json')));
    if (id === 'nainai' || require('./articulation.cjs')[id]) {
      await require('./articulation-check.cjs')(camera.charDef, BioRigController, CharacterRenderer);
    }
    const { camera: cfg, parts } = camera.charDef;
    for (const [clientWidth, clientHeight] of [
      [395, 846],
      [1440, 900],
    ]) {
      camera.canvas = { clientWidth, clientHeight };
      for (const mode of ['full', 'bust']) {
        camera.setCameraMode(mode, true);
        camera.zoomMul = 1;
        const h = camera.getTargetWorldH();
        const center = cfg[mode + 'Center'];
        if (parts.ahoge) assert(center[1] - h / 2 <= parts.ahoge.y - 65, id + ' headroom');
        if (mode === 'full') {
          assert(
            (h * clientWidth) / clientHeight >= ({ deepseek: 2100, qwen: 2460, glm: 1940, kimi: 1790 }[id] ?? 1960),
            id + ' arm span',
          );
        }
        camera.zoomMul = 1.7;
        camera.depthScale = 1.04;
        const css = camera.worldPerPixel(clientHeight);
        assert(Math.abs(css * clientHeight * 1.7 * 1.04 - h) < 1e-8, 'pointer projection');
      }
    }
  }
  console.log('Six camera profiles, portrait and landscape, pointer projection OK');
  const bio = new BioRigController(),
    base = JSON.stringify(EXPRESSIONS);
  for (const id of ids) {
    const m = JSON.parse(fs.readFileSync(path.join(root, id, 'character.json')));
    checkLayout(m);
    await require('./atelier/check.cjs')(m);
    if (id !== 'gpt') checkWrist(camera, m, BioRigController);
    if (id === 'qwen') assert.deepEqual(m.motions.map(c => c.id), ['lady_curtsy', 'shawl_dance']);
    else if (id === 'kimi') {
      for (const version of [m, require('../characters/kimi/round.json')]) {
        assert.deepEqual(version.motions, []);
        for (const list of [version.partActions, version.hitZones]) {
          assert.deepEqual(list.map(a => a.motion || a.action), ['charm_jingle', 'head_pat']);
        }
      }
    } else assert.equal(m.motions.length, 4);
    if (geometry[id]) {
      assert(m.parts.hair_back && m.parts.hair_side_L && m.parts.hair_side_R);
      if (id === 'glm') {
        assert(
          m.parts.ear_L &&
            m.parts.ear_R &&
            m.parts.bell_L &&
            m.parts.bell_R &&
            m.parts.tail &&
            m.parts.waist_crystal,
        );
        checkGlmMouth(camera, m);
        await require('./atelier/fox-check.cjs')(m);
        checkBookJoints(camera, m);
        assert(!m.allowedLargeCutouts);
        assert.deepEqual(
          m.layers
            .filter((l) => l.armPose === 'book')
            .map((l) => l.tex)
            .sort(),
          ['book_grip', 'book_rest', 'book_sleeve_L', 'book_sleeve_R'],
        );
        assert.equal(m.layers.filter((l) => l.armPose === 'free').length, 2);
      } else {
        assert(m.parts.music_note && m.parts.flute && m.parts.waist_tag);
        const round = require('../characters/kimi/round.json');
        assert.deepEqual(round.allowedLargeCutouts, { torso_legs: 1 });
        await checkCalves(path.join(root, id, round.parts.torso_legs.file));
      }
    }
    const wrong = structuredClone(m);
    wrong.parts.iris_R.x += 40;
    assert.throws(() => checkLayout(wrong), /iris x/);
    const scaled = structuredClone(m);
    scaled.parts.iris_L.w *= 1.4;
    scaled.parts.iris_L.x -= (scaled.parts.iris_L.w - m.parts.iris_L.w) * 0.5;
    assert.throws(() => checkLayout(scaled), /iris scale/);
    const swapped = structuredClone(m);
    swapped.parts.mouth_laugh = swapped.parts.mouth_sad;
    assert.throws(() => checkLayout(swapped), /mouth assignment/);
    for (const [key, p] of Object.entries(m.parts)) {
      const file = path.join(root, id, p.file);
      const { width, height, hasAlpha } = await sharp(file).metadata();
      assert(hasAlpha && width === p.texW && height === p.texH, key + ' texture size');
      assert(Math.min(width / p.w, height / p.h) >= 1.92, key + ' density');
      if (/^(iris|tear|mouth|lash|neck|nape)/.test(key)) {
        const a = await sharp(file).extractChannel('alpha').raw().toBuffer();
        assert(
          a.some((v) => v > 100),
          key + ' empty',
        );
      }
    }
    bio.configure(m.physics);
    for (const k of expressions) {
      bio.setExpression(k);
      for (let i = 0; i < 90; i++) {
        const state = bio.step(
          {
            targetX: Math.cos(i / 10),
            targetY: 0,
            targetZ: 0.04,
            bodyPosX: 0,
            bodyPosY: 0,
            bodyPosZ: 0,
            gazeX: 0,
            gazeY: 0,
            hasCamEyes: true,
            eyeLOpen: i / 90,
            eyeROpen: 1 - i / 90,
            hasCamMouth: true,
            mouthOpen: 0.45,
            mouthSmile: 0.3,
            audioOpen: 0.25,
            clipBodyVelY: 0,
          },
          1 / 60,
        );
        assert.equal(state.expressionId, k);
        assert.equal(state.speaking, 0.45);
        for (const [name, n] of Object.entries(state))
          if (typeof n === 'number') assert(Number.isFinite(n), name);
      }
    }
    console.log(
      id,
      Object.keys(m.parts).length,
      'textures, 8 expressions, 720 input frames, 3 negative controls OK',
    );
  }
  bio.configure();
  assert.equal(JSON.stringify(EXPRESSIONS), base);
  assert.deepEqual(bio.presets, EXPRESSIONS, 'Nainai inherited a different preset');
  console.log('Shared presets unchanged after swaps');
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
