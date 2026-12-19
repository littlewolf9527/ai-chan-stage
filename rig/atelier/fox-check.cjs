const assert = require('node:assert/strict');
const path = require('node:path');
const sharp = require('sharp');

// A mesh can have positive triangle areas and still cut a hollow into the
// face. Measure the painted silhouette, excluding the transparent margins.
async function checkOutline(model, project) {
  const face = model.parts.face_base;
  const file = path.join(__dirname, '../../characters', model.id, face.file);
  const { data, info } = await sharp(file).extractChannel('alpha').raw().toBuffer({ resolveWithObject: true });
  const edge = (y, side) => {
    const row = Math.floor((y - face.y) * info.height / face.h);
    for (let i = 0; i < info.width; i++) {
      const col = side < 0 ? i : info.width - 1 - i;
      if (data[row * info.width + col] >= 128) return face.x + (col + .5) * face.w / info.width;
    }
    assert.fail('empty GLM face row at ' + y);
  };
  for (const side of [-1, 1]) {
    const contour = Array.from({ length: 25 }, (_, i) => {
      const y = 390 + i * 5;
      return [edge(y, side), y];
    });
    for (const x of [-1, -.8, -.6, -.4, -.2, 0, .2, .4, .6, .8, 1]) {
      for (const y of [-1, -.64, -.32, 0, .32, .64, 1]) {
        const p = project(x, y);
        const outline = contour.map(([a, b]) => p(a, b, 'skin'));
        // Outward distance from the chord across a cheek or jaw segment.
        const bulge = ([a, b], [u, v], [c, d]) =>
          side * ((u - a) * (d - b) - (v - b) * (c - a)) / Math.hypot(c - a, d - b);
        const pose = 'GLM outline ' + [side, x, y].join('/');
        for (let i = 4; i < outline.length - 4; i++) {
          assert(bulge(outline[i-4], outline[i], outline[i+4]) > -.4, pose + ' dent');
        }
        if (side * x > 0) {
          // The painted outer lash tip sits 91.5 units from the midline.
          const cx = model.skeleton.foxHead.eyes[0];
          const tip = p(cx + side * 91.5, 400, 'eye');
          assert(side * (outline[2][0] - tip[0]) > 6, pose + ' lash at edge');
          const chinX = p(cx, 514.5, 'skin')[0];
          const lipX = p(cx, 472, 'mouth')[0];
          assert(Math.abs(chinX - lipX) < 2, pose + ' chin lagging behind mouth');
        }
        if (side * x <= -.8 && y <= -.64) {
          assert(bulge(outline[14], outline[19], outline[24]) > 7, pose + ' flattened jaw');
        }
      }
    }
  }
}

module.exports = async function checkFox(model) {
  const { projectHead: foxHead } = await import('../../engine/head.js');
  const { foxBell, foxArmPhase } = await import('../../engine/fox.js');
  const { BioRigController } = await import('../../engine/physics.js');
  const { CharacterRenderer } = await import('../../engine/renderer.js');
  const rig = Object.create(CharacterRenderer.prototype);
  rig.charDef = model;
  for (const fps of [30, 60, 120]) {
    rig.armPose = 'free';
    rig._bookReach({}, 0);
    rig.armPose = 'book';
    const lift = () => rig._bookReach({}, 1 / fps);
    const partial = Array.from({ length: fps / 2 }, lift).at(-1);
    assert(partial > .55 && partial < .62);
    rig.armPose = 'free';
    const reversed = lift();
    assert(reversed < partial && reversed > partial - .05, 'book reversal skipped the elbow arc');
    assert(rig._bookReach({ performance: { armBook: 1 } }, 1 / fps) > reversed);
    assert.equal(rig._bookReach({}, 0), 0);
    const bio = new BioRigController();
    bio.configure(model.physics, model.id);
    bio.blinkTimer = bio.saccadeTimer = 10;
    const look = x => bio.step({ ...bio.pointerPose(x, 0), clipBodyVelY: 0 }, 1 / fps);
    const motion = Array.from({ length: 2 * fps }, () => look(1));
    const first = motion[fps / 10 - 1], settled = motion.at(-1);
    assert(first.eyeBallX > .69 && first.angleX < .46 && first.bodyX < .05, 'eyes should lead');
    assert(first.eyeBallX > settled.eyeBallX + .08 && settled.eyeBallX > .45, 'gaze return');
    assert(settled.angleX > .72 && Math.abs(settled.angleZ) < .2, 'turn without heavy tilt');
    for (const s of motion) {
      for (const x of [890, 1020]) for (const y of [2220, 2360, 2467, 2486]) {
        assert.deepEqual(rig._bodyTransform(x, y, s, .08), [x,y], 'sliding GLM boot');
      }
    }
    const rest = new BioRigController();
    rest.configure(model.physics, model.id);
    const shoulder = s => rig._bodyTransform(960, 562, s, .08)[0];
    const travel = motion.map(s => shoulder(s) -
      shoulder(rest.step({ ...rest.pointerPose(0, 0), clipBodyVelY: 0 }, 1 / fps)));
    assert(travel.at(-1) > 10 && travel.at(-1) < 24, 'shoulder travel');
    assert(Math.max(...travel) < 1.04 * travel.at(-1), 'shoulder rebound');
    assert(Math.abs(look(-1).eyeBallX) <= 1, 'reversal');
    for (const pose of ['free', 'book']) {
      const pause = new BioRigController();
      pause.configure(model.physics, model.id);
      const input = { ...pause.pointerPose(0, 0), restPose: pose };
      const idle = () => pause.step(input, 1 / fps);
      const rest = Array.from({ length: Math.round(fps * 6.25) }, idle).at(-1);
      if (pose === 'book') assert(rest.angleY < -.17 && rest.eyeBallY < -.39, 'look down at book');
      else assert(rest.angleX > .1 && rest.eyeBallX > .26, 'look towards bell');
      assert.equal(input.gazeX, 0);
      pause.step(pause.pointerPose(-1, 0), 1 / fps);
      assert.equal(pause.restTime, 0);
      pause.step({ ...input, performance: { weight: 1 } }, 1 / fps);
      assert.equal(pause.restTime, 0);
      pause.setExpression('laugh');
      idle();
      assert.equal(pause.restTime, 0);
    }
    bio.configure({}, 'nainai');
    assert.equal(bio.pointerPose(1, 0).targetZ, .36, 'GLM pointer profile leaked');
    assert.equal(bio.bodySpring.zeta, .34, 'GLM damping leaked');
  }
  const cfg = model.skeleton.foxHead;
  const project = (angleX, angleY) => foxHead(cfg, { angleX, angleY, angleZ: 0, bodyZ: 0 }, 0, 0);
  const front = project(0, 0);
  await checkOutline(model, project);
  const part = tex => model.layers.find(l => l.tex === tex);
  for (let i = 0; i <= 100; i++) {
    const phase = tex => foxArmPhase(part(tex), i / 100);
    assert.equal(phase('arm_std_R'), phase('book_sleeve_R'));
    assert.equal(phase('book_rest'), phase('book_sleeve_R'));
    assert.equal(phase('arm_std_L'), phase('book_sleeve_L'));
    assert.equal(phase('book_grip'), phase('book_sleeve_L'));
    if (phase('book_grip') > .32) assert(phase('book_rest') > .75, 'book hid forearm');
  }
  for (const layer of model.layers.filter(l => l.armPose === 'book' && l.elbow)) {
    const p = model.parts[layer.tex], [cols, rows] = layer.grid;
    for (const side of [-1, 1]) for (const angleY of [-1, 1]) {
      const state = { angleX: side, angleY, angleZ: side * .85, hipX: .3, bodyX: -side * .7,
        bodyZ: angleY * .5, breath: .9, shoulderLift: .25, performance: { bookLift: angleY } };
      for (let step = 0; step <= 16; step++) {
        const arm = rig._bookArm(layer, state, .32 + .68 * step / 16);
        if (!step && layer.followChin)
          assert(arm(0, 0, ...layer.tip)[1] > 1150, 'thinking hand must enter from the waist');
        const at = (i, j) => arm(0, 0, p.x + p.w * i / cols, p.y + p.h * j / rows);
        // A rigid palm does not guarantee that the fabric on both sides
        // of the seam stays right-side out. Check both triangles per cell.
        for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) for (const t of [0, 1]) {
          const [a,b] = at(i+t,j+t), [c,d] = at(i+1-t,j+t), [e,f] = at(i+t,j+1-t);
          assert((c-a)*(f-b) - (d-b)*(e-a) > .25 * p.w * p.h / (cols * rows), layer.tex);
        }
      }
    }
  }
  const bells = model.layers.filter(l => l.tassel);
  assert.equal(bells.length, 2);
  for (const layer of bells) for (const sign of [-1, 1]) {
    const anchor = project(.8 * sign, .64)(...layer.pivot, 'fringe');
    const springs = { [layer.spring]: { x: 2 * sign, vx: 7 * sign } };
    const swing = foxBell(layer, { springs }, anchor);
    assert.deepEqual(swing(0, 0, ...layer.pivot), anchor, 'bell left its knot');
    const [x, y] = swing(0, 0, ...layer.tassel);
    const radius = Math.hypot(layer.tassel[0] - layer.pivot[0], layer.tassel[1] - layer.pivot[1]);
    assert(Math.abs(Math.hypot(x - anchor[0], y - anchor[1]) - radius) < 1e-6, 'stretched bell');
  }
  const planes = {
    skin: 'face_base', eye: 'lash_open_R', mouth: 'mouth_smile', nose: 'nose',
    fringe: 'hair_front', ear: 'ear_R', neck: 'neck',
  };
  // Measure parallax after removing head translation and roll. Pure sliding
  // and flat sprite rotations can't satisfy the relative landmark tests.
  for (const sign of [-1, 1]) {
    const turn = project(.8 * sign, 0);
    const eye = side => turn(955 + side * 49, 410, 'eye')[0];
    const mid = (eye(1) + eye(-1)) / 2;
    const lead = sign * (turn(955, 437, 'nose')[0] - mid);
    assert(lead > 8 && lead < 15, 'GLM nose parallax');
    const width = side => Math.abs(turn(955 + side * 78, 410, 'eye')[0] -
      turn(955 + side * 20, 410, 'eye')[0]);
    const ratio = width(sign) / width(-sign);
    assert(ratio > .8 && ratio < .94, 'GLM far eye perspective');
    const earSpan = dir => Math.abs(turn(955 + dir * 307, 247, 'ear')[0] -
      turn(955 + dir * 128, 247, 'ear')[0]);
    assert(earSpan(sign) < .85 * earSpan(-sign), 'GLM far ear perspective');
  }
  for (const x of [-1, -.8, 0, .8, 1]) for (const y of [-1, -.64, 0, .64, 1]) {
    const p = project(x, y);
    const chin = p(955, 514.5, 'skin')[1];
    assert(chin > 510 && chin < 522, 'GLM chin/collar clearance');
    if (y) {
      const lid = p(906, 410, 'eye')[1];
      assert(Math.sign(y) * (chin - lid - 104.5) > 4, 'pitch must change facial proportions');
    }
    for (const [plane, name] of Object.entries(planes)) {
      const part = model.parts[name];
      for (let i = 0; i <= 20; i++) for (let j = 0; j <= 12; j++) {
        const a = part.x + part.w * i / 20, b = part.y + part.h * j / 12;
        const [u,v] = front(a,b,plane);
        assert(Math.hypot(u-a, v-b) < 1e-6, 'neutral portrait drift');
        const [ax,ay] = p(a,b,plane), [bx,by] = p(a+1,b,plane), [cx,cy] = p(a,b+1,plane);
        assert((bx-ax)*(cy-ay) - (by-ay)*(cx-ax) > .3, 'folded GLM ' + plane);
      }
    }
  }
};
