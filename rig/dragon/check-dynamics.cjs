const assert = require('node:assert/strict');
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function near(value, expected, label) {
  assert(Math.abs(value - expected) < 1e-6, label + ' ' + value + ' vs ' + expected);
}

// Inspect the same vertex functions as WebGL. Track the centre of each
// strip separately from its edges so bending can change the outside arc.
function checkSleeve(rig, layer, state) {
  const [cx, cy] = layer.cuff,
    rows = layer.grid[1],
    p = rig.charDef.parts[layer.tex];
  const slope = layer.side === 'R' ? -0.153 : 0.153;
  let hand, hem;
  rig._drawMesh = (key, tex, project) => {
    if (tex === layer.handTex) {
      hand = project(0, 0, ...layer.wrist);
      return;
    }
    assert.equal(tex, layer.tex);
    let prev = project(0, 0, cx, cy),
      last = cy;
    for (let j = 1; j <= rows; j++) {
      const v = j / rows,
        y = p.y + p.h * v;
      if (y <= cy) continue;
      const x = cx + slope * (y - cy),
        mid = project(0.5, v, x, y);
      near(distance(prev, mid), (y - last) * Math.hypot(1, slope), 'silk stretch');
      near(distance(project(0, v, p.x, y), project(1, v, p.x + p.w, y)), p.w, 'silk width');
      assert(mid[1] > prev[1], 'fold inverted');
      last = y;
      prev = mid;
    }
    hem = prev;
  };
  rig._renderLayer(layer, state);
  assert(hand && hem && hem[1] > hand[1] + 650 && hem[1] < rig.charDef.skeleton.footGroundY, 'hanging silk');
  return hand;
}

// Run the actual draw dispatch for both clothing sets. Check the socket
// and two rigid segments independently of the elbow/wrist blend bands.
function checkAstra(rig, state) {
  const order = [];
  rig.outfit = 'astra';
  rig._drawMesh = (key, tex, project) => {
    order.push(tex);
    if (tex === 'astra_dress') return;
    const arm = rig.charDef.layers.find((l) => l.tex === tex);
    const [sx, sy] = arm.socket,
      [wx, wy] = arm.wrist;
    const at = (x, y) => project(0, 0, x, y);
    if (arm.side === 'R' && state.performance.wingTuck > 1.22 && state.dragonArms.R.lift < -.165) {
      const mid = rig._bodyTransform(960, 1150, state, .06)[0];
      assert(mid - at(wx, wy)[0] > 328, 'bracelet touches low orbit in shield pose');
    }
    near(distance(at(sx, sy), rig._bodyTransform(sx, sy, state, 0.06)), 0, 'Astra shoulder drift');
    // Two points on opposite folds of the painted ruffle. Its hem
    // can lag the arm, but elbow rotation must not lengthen this edge.
    const mirror = (x) => (arm.side === 'R' ? 1920 - x : x);
    // Both diameters of the violet stone must stay inside the rigid
    // region, even when the raised shoulder rolls under the crescent.
    near(distance(at(mirror(1135), 726), at(mirror(1175), 726)), 40, 'Astra gem width');
    near(distance(at(mirror(1155), 706), at(mirror(1155), 746)), 40, 'Astra gem height');
    near(distance(at(mirror(1170), 974), at(mirror(1258), 944)), Math.hypot(88, 30), 'Astra ruffle stretch');
    // The inner elbow flexes just below the lace. The exposed forearm
    // must be one rigid segment all the way down to the wrist blend.
    near(
      distance(at(mirror(1240), 1026), at(mirror(1288), 1115)),
      Math.hypot(48, 89),
      'Astra forearm bend below elbow',
    );
    near(distance(at(wx - 30, wy - 55), at(wx + 30, wy - 55)), 60, 'Astra forearm width');
    near(distance(at(wx, wy + 60), at(wx, wy + 210)), 150, 'Astra hand stretch');
  };
  for (const l of rig.charDef.layers) if (l.outfit) rig._renderLayer(l, state);
  assert.deepEqual(order, ['astra_dress', 'astra_arm_R', 'astra_arm_L']);
  rig.outfit = 'white';
  for (const l of rig.charDef.layers) if (l.outfit === 'astra') rig._renderLayer(l, state);
  assert.equal(order.length, 3, 'Astra visible under white gown');
}

function checkTail(rig, layer, state) {
  const rows = layer.grid[1],
    centres = layer.centreline;
  let tip;
  rig._drawMesh = (_key, _tex, project) => {
    for (let j = 0; j <= rows; j++) {
      const v = j / rows,
        t = v * (centres.length - 1),
        n = Math.min(Math.floor(t), centres.length - 2);
      const u = centres[n] + (centres[n + 1] - centres[n]) * (t - n);
      const mid = project(u, v);
      if (j === 0) near(distance(mid, rig._bodyTransform(...layer.root, state, -0.15)), 0, 'tail root drift');
      else near(distance(mid, tip), layer.length / rows, 'tail stretch');
      near(distance(project(0, v), project(1, v)), layer.width, 'tail width');
      tip = mid;
    }
  };
  rig._renderLayer(layer, state);
  return tip;
}

// Verify the span of the projected wrists, not the undeformed texture
// rectangles. The low tip of the tilted orbit passes under the right arm.
function checkIdle(rig, bio) {
  const model = rig.charDef;
  bio.configure(model.physics, model.id);
  bio.setExpression('smile');
  const input = {
    targetX: 0,
    targetY: 0,
    targetZ: 0,
    gazeX: 0,
    gazeY: 0,
    bodyPosX: 0,
    clipBodyVelY: 0,
    performance: {},
  };
  for (let i = 0; i < 720; i++) {
    const state = bio.step(input, 1 / 60, 1, 1);
    state.performance = input.performance;
    state.bodyOffsetY = 0;
    if (i < 120) continue;
    const mid = rig._bodyTransform(960, 1150, state, 0.06)[0];
    for (const outfit of ['astra', 'white']) {
      rig.outfit = outfit;
      const wrists = {};
      for (const l of model.layers) {
        if (l.type !== 'dragon_arm' || l.outfit !== outfit) continue;
        rig._drawMesh = (_key, tex, project) => {
          if (tex === (l.handTex || l.tex)) wrists[l.side] = project(0, 0, ...l.wrist)[0];
        };
        rig._renderLayer(l, state);
      }
      const span = wrists.L - wrists.R;
      if (outfit === 'astra') {
        assert(span > 560 && span < 675, 'Astra resting arm span ' + span);
        assert(mid - wrists.R > 312, 'Astra wrist touches the orbit');
      } else assert(span > 720 && span < 805, 'white silk clearance');
    }
  }
}

module.exports = async function checkDynamics(model) {
  const { CharacterRenderer } = await import('../../engine/renderer.js');
  const { BioRigController } = await import('../../engine/physics.js');
  const { MotionPlayer } = await import('../../engine/motions.js');
  const rig = Object.create(CharacterRenderer.prototype);
  rig.charDef = model;
  rig.outfit = 'white';
  rig.gl = new Proxy({}, { get: () => () => {} });
  rig._drawChinNeckShadow = () => {};
  assert.deepEqual(
    model.outfits.map((o) => o.id),
    ['white', 'astra'],
  );
  rig.textures = Object.fromEntries(Object.entries(model.parts).map(([k, entry]) => [k, { entry }]));
  const tail = model.layers.find((l) => l.type === 'dragon_tail'),
    arms = model.layers.filter((l) => l.type === 'dragon_arm' && l.outfit === rig.outfit);
  assert.equal(arms.length, 2);
  checkIdle(rig, new BioRigController());
  const player = new MotionPlayer();
  player.setClips(model.motions);
  // The protective hold and the peek are separate. Interrupt the hold to
  // verify that the *first* frame of a new clip retains the previous lids.
  const testBio = new BioRigController();
  testBio.configure(model.physics, model.id);
  player.play('airplane_shy', testBio);
  for (let i = 0; i < 105; i++) {
    const pose = player.step(1 / 60);
    if (i >= 59) assert(pose.eyeLOpenMul === 0 && pose.eyeROpenMul === 0, 'incomplete protective hold');
  }
  player.play('dragon_wings', testBio);
  const blend = player.step(1 / 60);
  assert(Math.max(blend.eyeLOpenMul, blend.eyeROpenMul) < .01, 'jump on interrupted guard');
  player.stop();
  player.play('airplane_shy', testBio);
  let peek;
  for (let i = 0; i < 151; i++) peek = player.step(1 / 60);
  assert(peek.eyeLOpenMul === 0 && peek.eyeROpenMul === 1, 'missing delayed peek');
  player.stop();

  const schedule = new Map([
    [0, 0],
    [6, 1],
    [11, 0],
    [12, 1],
    [13, 2],
    [14, 3],
  ]);
  for (const [fps, scale] of [
    [60, 1],
    [30, 1.8],
  ]) {
    const bio = new BioRigController();
    bio.configure(model.physics, model.id);
    let tip,
      lag = 0,
      trail = 0,
      travel = 0;
    const heights = [];
    for (let i = 0; i <= 17 * fps; i++) {
      // A full opening, a turn, then repeat and interrupt both poses.
      const secs = i / fps;
      const index = schedule.get(secs);
      if (index != null) player.play(model.motions[index].id, bio);
      const p = player.step(1 / fps) || {};
      const state = bio.step(
        {
          performance: p,
          targetX: p.angleX || 0,
          targetY: p.angleY || 0,
          targetZ: p.angleZ || 0,
          gazeX: p.gazeX || 0,
          gazeY: p.gazeY || 0,
          bodyPosX: p.bodyPosX || 0,
          clipBodyVelY: p.clipBodyVelY || 0,
        },
        1 / fps,
        scale,
      );
      state.bodyOffsetY = p.bodyY || 0;
      state.performance = p;
      checkAstra(rig, state);
      const next = checkTail(rig, tail, state);
      if (tip) assert(distance(next, tip) * fps < 3000, 'tail jump at ' + secs);
      tip = next;
      if (secs >= 6 && secs < 11) travel = Math.max(travel, tip[0] - tail.root[0]);
      const hands = arms.map((l) => checkSleeve(rig, l, state));
      if (secs < 6) {
        const { lift, reach, hem } = state.dragonArms.R;
        lag = Math.max(lag, Math.abs(lift - reach));
        trail = Math.max(trail, Math.abs(hem));
        heights.push(hands[0][1]);
      }
      if (secs === 6)
        for (const drive of Object.values(state.dragonArms)) {
          assert(
            Object.values(drive).every((v) => Math.abs(v) < 0.01),
            'did not settle after flight',
          );
        }
    }
    assert(lag > 0.05 && trail > 0.1, 'rigid elbow or sleeve');
    const y = (t) => heights[Math.round(fps * t)];
    assert(y(0) - y(1.6) > 175 && y(2.5) - y(1.6) > 35 && y(2.5) - y(3.3) > 20, 'two distinct wing beats');
    assert(travel > 600, 'tail failed to uncurl');
    bio.configure({}, 'kimi');
    assert(!bio.dragonArms && !bio.dragonPitch, 'dragon physics leaked after swap');
  }
  console.log(
    'White dragon in both outfits, wing beats, silk and tail lengths, interrupts at 30 and 60 fps OK',
  );
};
