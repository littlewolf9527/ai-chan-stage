const assert = require('node:assert/strict');

module.exports = async function checkArticulation(model, Controller, Renderer) {
  const { id, skeleton, physics } = model;
  const cfg = skeleton.headTurn;
  const { projectHead } = await import('../engine/head.js');
  const face = model.layers.find(l => l.type === 'face_stack');
  const [cx, cy] = cfg.eyes;
  assert(Math.abs((face.eyes.centerR[0] + face.eyes.centerL[0]) / 2 - cx) < 1, id + ' eye centre');
  const [sx, sy] = cfg.scale;
  const rig = Object.create(Renderer.prototype);
  rig.charDef = model;
  rig.textures = model.parts;
  if (model.layers.some(l => l.type === 'bell_arm')) await checkSleeves(rig, Controller);
  assert(skeleton.kneeAnchorY < skeleton.plantY && skeleton.plantY < skeleton.footGroundY);
  for (const x of [-1.2, -.8, -.4, 0, .4, .8, 1.2]) {
    for (const y of [-1, -.64, -.32, 0, .32, .64, 1]) {
      const p = projectHead(cfg, { angleX: x, angleY: y, angleZ: 0, bodyZ: 0 }, 0, 0);
      const nx = p(cx, cy + 28 * sy, 'nose')[0];
      const lip = p(cx, face.mouthCenter[1], 'mouth')[0];
      const chin = p(cx, cy + 104 * sy, 'skin')[0];
      const ear = p(cx, cy, 'rear')[0];
      if (id === 'kimi') {
        // Trace the painted ends of the two low curls against the jaw at
        // the same height. The higher right curl should still overlap it.
        for (const [tip, edge, height] of [[881, 876, 495], [1031, 1041, 500]]) {
          const clearance = (p(tip, height, 'fringe')[0] - p(edge, height, 'skin')[0]) * Math.sign(tip - cx);
          assert(clearance > 0 && clearance < 12, 'Kimi curl cut the jaw or detached');
        }
        const overlap = p(1052, 480, 'skin')[0] - p(1026, 480, 'fringe')[0];
        assert(overlap > 2 && overlap < 20, 'Kimi right cheek occlusion');
        if (x > 0) {
          // Sample the painted right edge halfway from the eye to the jaw.
          // Hair clearance alone can pass even with a flattened cheek.
          const temple = p(1078, 415, 'skin')[0];
          const curve = p(1061, 460, 'skin')[0] - (temple + p(1037, 505, 'skin')[0]) / 2;
          assert(curve > (x >= .8 ? 7 : 4.5) && curve < 12, 'Kimi right cheek curvature');
          assert(temple - p(1066.36, 415, 'eye')[0] > 10, 'Kimi right lash crowded the temple');
          const puff = projectHead(cfg, { angleX: x, angleY: y, angleZ: 0, bodyZ: 0, mouthPout: 1 }, 0, 0);
          assert(puff(1057, 480, 'locks')[0] - puff(1060, 482, 'skin')[0] > 1, 'Kimi long lock crossed pout');
        }
        // The painted outer lash tips sit just above the wisps.
        for (const [tip, lock] of [[853.56, 858], [1066.36, 1052]]) {
          const gap = (p(lock, 420, 'fringe')[0] - p(tip, 415, 'eye')[0]) * Math.sign(tip - cx);
          assert(gap > 1, 'Kimi fringe crossed the outer lash');
        }
        for (let a = 800; a <= 1120; a += 5) for (let b = 375; b <= 520; b += 5) {
          const [i,j] = p(a,b,'fringe'), [u,v] = p(a+1,b,'fringe'), [w,z] = p(a,b+1,'fringe');
          assert((u-i)*(z-j) - (v-j)*(w-i) > .4, 'Kimi fringe folded over cheek');
        }
      }
      if (id === 'nainai') {
        // The original dual-colour iris shader inverts a rectangular
        // basis. Check its axes and the centre of a nearly closed eye.
        for (const side of ['R', 'L']) {
          const { x: left, w } = model.parts['sclera_' + side];
          const [a,b] = p(left, cy, 'eye'), [u,v] = p(left + w, cy, 'eye');
          const [j,k] = p(left, cy + 3, 'eye'), [m,n] = p(left + w/2, cy + 1.5, 'eye');
          assert(Math.abs((u-a)*(j-a) + (v-b)*(k-b)) < 1e-6, 'skewed iris mask');
          assert(Math.hypot(m - (u+j)/2, n - (v+k)/2) < 1e-6, 'iris mask slipped');
        }
      }
      assert(Math.abs(lip - chin) < 2.5, id + ' mouth & chin separation');
      if (Math.abs(x) >= .8) assert((nx - ear) * Math.sign(x) > 22 * sx, id + ' insufficient turn');
      if (Math.abs(y) >= .64) {
        const dy = p(cx, cy, 'eye')[1] - p(cx, cy, 'rear')[1];
        assert(dy * Math.sign(y) < -8 * sy, id + ' insufficient nod');
      }
      // Check the Jacobian at both cheeks and through the jaw, including
      // overdriven diagonals from camera and motion playback combined.
      for (let a = -100; a <= 100; a += 5) for (let b = -25; b <= 105; b += 5) {
        const X = cx + a * sx, Y = cy + b * sy;
        const [i, j] = p(X, Y, 'skin'), [u, v] = p(X + 1, Y, 'skin'), [w, z] = p(X, Y + 1, 'skin');
        assert((u-i)*(z-j) - (v-j)*(w-i) > .5, id + ' face mesh fold');
      }
    }
  }
  for (const fps of [30, 60, 120]) {
    const bio = new Controller();
    bio.configure(physics, id);
    bio.saccadeTimer = bio.blinkTimer = 40;
    const step = input => bio.step(input, 1 / fps, 1, 1);
    const motion = Array.from({ length: fps * 2 }, () => step(bio.pointerPose(1, 0)));
    const first = motion[fps / 10 - 1], last = motion.at(-1);
    for (const l of model.layers.filter(l => l.surface === 'horn')) {
      const { x, y, w, h } = model.parts[l.tex];
      for (const state of motion) {
        const [a,b] = rig._headTransform(x, y, state, l.depthZ, l.surface);
        const [u,v] = rig._headTransform(x+w, y+h, state, l.depthZ, l.surface);
        assert(Math.abs(Math.hypot(u-a,v-b) - Math.hypot(w,h)) < 1e-6, l.tex + ' bent');
      }
    }
    for (const layer of model.layers.filter(l => l.type === 'bell_arm' && l.handTex)) {
      const [x, y] = layer.wrist;
      for (const salute of [0, .25, .5, .75, 1]) {
        const state = { ...first, performance: { salute, bow: salute },
          armRRot: -.25 * salute, armLRot: .25 * salute };
        const joints = [];
        rig._drawMesh = (_, tex, draw) => joints.push(draw(.5, .5, x, y));
        rig._renderLayer(layer, state);
        const [[ax, ay], [bx, by]] = joints;
        assert(Math.hypot(ax - bx, ay - by) < .1, 'glove detached at cuff');
      }
    }
    for (const layer of model.layers.filter(l => l.hinge)) {
      const [x, y] = layer.pivot;
      for (const state of [first, last]) {
        const anchor = layer.hinge === 'body' ? rig._bodyTransform(x, y, state, layer.depthZ)
          : rig._headTransform(x, y, state, layer.depthZ, layer.hinge);
        let transform;
        rig._drawMesh = (_, tex, draw) => { transform = draw; };
        rig._renderLayer(layer, state);
        assert.deepEqual(transform(0, 0, x, y), anchor, layer.tex + ' detached hook');
        const [tx, ty] = transform(.5, 1, x, y + 64);
        assert(Math.abs(Math.hypot(tx - anchor[0], ty - anchor[1]) - 64) < 1e-6, layer.tex + ' stretched');
      }
    }
    assert(first.eyeBallX > .64 && first.angleX < .51 && first.bodyX < .06, id + ' gaze lag');
    assert(last.eyeBallX < first.eyeBallX - .05 && last.angleX > .7, id + ' sustained gaze');
    assert(Math.abs(last.angleZ) < .23 && last.bodyX > .13 && last.bodyX < .44, id + ' lean');
    for (const s of motion) {
      for (const x of [cx - 82, cx + 82]) {
        const y = skeleton.plantY + 10;
        assert.deepEqual(rig._bodyTransform(x, y, s, .08), [x, y], id + ' foot drift');
      }
    }
    const idle = { ...bio.pointerPose(0, 0), restPose: 'free' };
    const { delay, duration, gaze } = physics.follow.idle;
    const count = Math.round(fps * (delay + .72 * duration));
    for (let i = 1; i < count; i++) step(idle);
    const rest = step(idle);
    assert(rest.eyeBallX * gaze[0] + rest.eyeBallY * gaze[1] > .07, id + ' idle glance missing');
    for (const input of [bio.pointerPose(.9, 0), { ...idle, performance: { weight: 1 } },
      { ...idle, audioOpen: .5 }, { ...idle, pointer: false, hasCamEyes: true, eyeLOpen: 1, eyeROpen: 0 }]) {
      step(idle);
      step(input);
      assert.equal(bio.restTime, 0, id + ' idle not cancelled');
    }
  }
};

// Sample the painted sleeve, not the empty corners outside its silhouette.
async function checkSleeves(rig, Controller) {
  const { MotionPlayer } = await import('../engine/motions.js');
  const { id, parts, layers, motions, physics } = rig.charDef;
  const arms = layers.filter(l => l.type === 'bell_arm');
  const samples = {};
  for (const l of arms) {
    const [nx, ny] = l.grid, p = parts[l.tex];
    const alpha = await require('sharp')(require('node:path').join(__dirname, '../characters', id, p.file))
      .extractChannel('alpha').resize(nx, ny, { fit: 'fill' }).raw().toBuffer();
    const triangles = samples[l.tex] = [];
    for (let i = 0; i < nx * ny; i++) if (alpha[i] >= 32) {
      // Use the same diagonal as _makeGridMesh. Both triangles must
      // keep their winding, including along a partially covered hem.
      const u = i % nx / nx, v = Math.floor(i / nx) / ny;
      const x = p.x + u * p.w, y = p.y + v * p.h;
      triangles.push([x, y, p.w / nx, p.h / ny]);
    }
  }
  const bio = new Controller(), player = new MotionPlayer();
  bio.configure(physics, id);
  player.setClips(motions);
  const clips = id === 'kimi' ? rig.charDef.partActions : player.clips;
  for (const clip of clips) {
    if (clip.action === 'head_pat') bio.triggerHeadPat();
    else if (clip.action === 'charm_jingle') bio.triggerCharmJingle();
    else player.play(clip.id, bio);
    for (let frame = 0; clip.action ? frame < 60 : player.isPlaying; frame++) {
      const pose = player.step(1 / 30);
      if (!pose && !clip.action) break;
      const s = bio.step(pose ? { ...pose, targetX: pose.angleX, targetY: pose.angleY, targetZ: pose.angleZ,
        performance: pose } : bio.pointerPose(0, 0), 1 / 30);
      if (pose) Object.assign(s, { performance: pose, armRRot: pose.armRRot, armLRot: pose.armLRot, bodyOffsetY: pose.bodyY });
      rig._drawMesh = (_, tex, at) => {
        if (id === 'qwen' && tex.startsWith('arm_std_')) {
          const right = tex === 'arm_std_R';
          const mirror = x => right ? x : 1926 - x;
          if (pose.salute > .98) {
            const [tip] = at(0, 0, mirror(510), 2050);
            const [cuff] = at(0, 0, mirror(589), 1139);
            // Allow each tassel to swing across its own wrist, but
            // never let the two hems collapse onto the centre line.
            const [centre] = rig._bodyTransform(963, 2050, s, .06);
            assert((tip - centre) * (right ? -1 : 1) > 45, 'embroidered hem crossed beneath hands');
            assert(Math.abs(tip - cuff) < 130, 'hem swung out of the hanging pose');
            const [midline] = rig._bodyTransform(963, 1133, s, .06);
            // The tips can separate while the cloth under the palms
            // still crosses. Probe the inner trim from cuff to mid-skirt.
            for (const [x,y] of [[817,1140], [795,1240], [776,1300], [737,1425], [670,1600]]) {
              const [edge] = at(0, 0, mirror(x), y);
              assert((edge - midline) * (right ? -1 : 1) > 0, 'inner silk crossed centre');
            }
          }
          if ((right ? pose.armRRot : -pose.armLRot) > .32) {
            // The painted shoulder seam has only a narrow overlap.
            const [x, y] = at(0, 0, mirror(790), 785);
            const [u, v] = rig._bodyTransform(mirror(790), 785, s, .06);
            assert(Math.hypot(x - u, y - v) < 10, 'silk separated from gold trim');
          }
        }
        for (const [x, y, dx, dy] of samples[tex] ?? []) {
          const [a,b] = at(0,0,x,y), [u,v] = at(0,0,x+dx,y);
          const [w,z] = at(0,0,x,y+dy), [h,k] = at(0,0,x+dx,y+dy);
          const area = Math.min((u-a)*(z-b) - (v-b)*(w-a), (w-h)*(v-k) - (z-k)*(u-h));
          assert(area > 0, id + ' folded ' + tex + ' in ' + clip.label + ' at ' + x + ', ' + y);
        }
      };
      for (const arm of arms) rig._renderLayer(arm, s);
    }
  }
}
