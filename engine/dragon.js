// The dragon's tail and silk have very different constraints. All lengths
// here are measured in the model's rest space, independently of the camera.
function smooth(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
function rotate(x, y, cx, cy, a) {
  const c = Math.cos(a),
    s = Math.sin(a);
  return [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c];
}
function sample(values, t) {
  const f = t * (values.length - 1);
  const j = Math.min(values.length - 2, Math.floor(f));
  return values[j] + (f - j) * (values[j + 1] - values[j]);
}

// Parallel cross sections on an inextensible spine. Only the pelvis sets
// the first point. A pulse travels down the tail and lifts the distal curl
// without sliding the root, mirroring the scales or collapsing its length.
export function dragonTail(layer, state, root) {
  const rows = layer.grid[1],
    step = layer.length / rows;
  const frames = [];
  const lift = state.dragonPitch ?? state.performance?.finPitch ?? 0;
  let [x, y] = root,
    previous = 0;
  for (let i = 0; i <= rows; i++) {
    const t = i / rows,
      free = Math.min(t, 0.88);
    const bend = smooth(0.34, 0.98, free);
    const lag = sample(state.tailAngles, free);
    const q = sample(state.tailSwishQ, free) * (state.tailSwishScale ?? 1);
    const out = smooth(0.04, 0.74, free);
    const sweep = -Math.tanh(q * 1.65);
    const idle = 0.87 + 0.068 * Math.sin(free * 5.7) - 1.91 * bend;
    let angle =
      idle +
      (0.055 + 0.29 * out) * lag +
      (0.13 + 0.35 * out) * lift +
      sweep * (0.16 + 0.76 * out) +
      (0.08 * Math.sin(2.7 * state.time - 6 * free) - 0.25 * sweep * Math.cos(6 * free)) * out * out;
    // Bound curvature at the thick base. Treat the returning hook in the
    // painting as one rigid piece, even as the rest of the tail turns.
    const limit = (((0.028 + 0.05 * out) * 80) / rows) * (1 - smooth(0.82, 0.89, t));
    if (i) angle = Math.max(previous - limit, Math.min(previous + limit, angle));
    const c = Math.cos(angle),
      s = Math.sin(angle);
    const u = sample(layer.centreline, t);
    frames.push({ x, y, c, s, u });
    if (i < rows) {
      x += s * step;
      y += c * step;
    }
    previous = angle;
  }
  return frames;
}

export function drawDragonArm(rig, layer, state) {
  const right = layer.side === "R",
    sign = right ? -1 : 1;
  const [sx, sy] = layer.socket,
    [ex, ey] = layer.elbow,
    [wx, wy] = layer.wrist;
  const drive = state.dragonArms?.[layer.side];
  const target = (right ? state.armRRot : -state.armLRot) || 0;
  const lift = drive?.lift ?? target,
    reach = drive?.reach ?? target;
  const chain = state.chains[right ? "sleeveR" : "sleeveL"];
  const breath = (state.breath - 0.5) * 0.044,
    roll = (state.shoulderRoll || 0) * 0.045;
  // White silk needs clearance around the waist knots. In Astra the
  // elbows hang beside the torso, with a little flex at the wrists.
  // Release both offsets before a wing beat or a protective fold.
  const short = layer.outfit === "astra";
  const rest = short ? 1 - smooth(0, 0.57, Math.abs(lift)) : 1 - smooth(0, 0.54, lift);
  // Roll the right elbow around the low end of the orbit during the
  // shield pose. The opposite forearm passes in front of its upper arc.
  const fold = short && right ? smooth(0, 0.19, -lift) : 0;
  const elbowBias = short ? (right ? -0.022 + 0.222 * fold : -0.122) : 0.11;
  const handBias = short ? (right ? -0.088 + 0.115 * fold : -0.201) : 0.04;
  // At full extension the short sleeve exposes a straight line from
  // shoulder to knuckle. Relax the elbow without reducing wing travel.
  const open = smooth(0.2, 0.72, lift);
  const upper = -sign * (lift * 0.91 + elbowBias * rest + breath - (short ? .032 : -.044) * open) + roll;
  const lower = -sign * (reach * 0.6 + handBias * rest + breath - (short ? .26 : .125) * open) + roll + chain.sample(0.7)[0] * 0.045;
  const wrist = sign * (0.14 * reach - (drive?.wrist || 0) + (short ? (right ? 0.22 : 0.14) * rest : 0));
  // The short sleeve ends just above the elbow. Give its hem a small
  // delayed swing of its own, then turn the exposed forearm below it.
  const drape = sign * (0.072 * lift - 0.16 * (drive?.fold || 0));
  const joint = (x, y, hand = false) => {
    let a = x,
      b = y;
    if (hand) [a, b] = rotate(a, b, wx, wy, wrist * smooth(wy - 36, wy + 38, y));
    const bend = layer.handTex ? smooth(ey - 85, ey + 90, y) : smooth(ey - 15, ey + 26, y);
    const hemAngle = layer.handTex ? 0 : drape * smooth(ey - 145, ey - 64, y) * (1 - bend);
    [a, b] = rotate(a, b, ex, ey, (lower - upper) * bend + hemAngle);
    const [inside, outside] = layer.shoulderSeamX;
    const mid = (inside + outside) * .5;
    // Extend the rotation gradient above the painted shoulder. Otherwise the
    // last rows on the short-sleeve mesh turn inside out at full elevation.
    const span = Math.max(Math.abs(outside - inside), (sy - y) * 1.75 * smooth(.12, .48, -sign * upper));
    const shoulder = Math.max(
      smooth(-span * .5, span * .5, sign * (x - mid)),
      smooth(...layer.shoulderSeamY, y)
    );
    // Let the shoulder roll under the crescent gradually. The raised
    // upper edge otherwise folds into a notch beside the clavicle.
    [a, b] = rotate(a, b, sx, sy, upper * shoulder);
    // Keep the neck edge welded. As the arm lifts, take up the underside
    // of the deltoid, before the costume cuff starts to rotate.
    const driveAngle = -sign * upper - (short ? (right ? -.022 : -.122) : .11);
    // Use material coordinates for the joint and the rigid violet stone.
    // Neither should move through the falloff as the shoulder rotates.
    const dx = sign * (x - sx), dy = y - sy;
    const soft = smooth(0, 27, Math.hypot(dx, dy)) *
      (short ? smooth(21, 54, Math.hypot(dx - 73, dy - 71)) : 1);
    const spread = smooth(.055, short ? .64 : .56, driveAngle) * soft;
    const u = sign * (a - sx), h = b - sy;
    const local = spread * smooth(-29, 18, u) * (1 - smooth(65, 137, u))
      * (1 - smooth(98, 172, h)) * smooth(-129, -63, h);
    if (short) {
      const cap = smooth(.18, .68, lift) * smooth(6, 50, sign * (x - sx));
      b += 10 * cap * (1 - smooth(sy + 117, sy + 234, y));
      // Support the pauldron as a rigid piece. The inner edge stays
      // pinned to the clavicle, and most taper comes from below.
      const ridge = smooth(3, 57, u) * (1 - smooth(62, 126, u));
      const under = smooth(-34, 13, u) * (1 - smooth(42, 119, u));
      const anchor = smooth(-10, 7, u) * (1 - smooth(9, 45, u));
      b += spread * (ridge * 16 * smooth(21, -47, h) - 2.8 * anchor * smooth(1, -20, h)
        - under * 19 * smooth(-6, 73, h) * (1 - smooth(85, 142, h)));
      a += sign * local * 4;
    } else {
      const under = smooth(-42, 3, u) * (1 - smooth(6, 45, u));
      b += local * (.26 * u - h - 6) * .248
        - spread * under * (1.9 + 2.6 * smooth(28, 61, h)) * (1 - smooth(80, 129, h));
    }
    return rig._armWorldTransform(a, b, sx, sy, y, layer.weldRange, state);
  };
  // Astra's short sleeves end at the elbows. Its forearms are part of
  // the same continuous painting and follow the same three joints.
  if (!layer.handTex) {
    rig._drawMesh(layer.tex, layer.tex, (_u, _v, x, y) => joint(x, y, true));
    return;
  }
  const [cx, cy] = layer.cuff;
  // The train belongs to the dress. Integrate the free silk downwards
  // along a tilted rest axis, rotating each cross section without changing
  // its width or its distance from the next. Gravity takes over from the
  // cuff tangent while delayed folds carry the hand's acceleration.
  const [ax, ay] = joint(cx, cy);
  const tilt = state.bodyZ * 0.088 + state.bodyX * 0.032 + (state.shoulderRoll || 0) * 0.022;
  const cuffAngle = lower + tilt;
  const p = rig.textures[layer.tex].entry,
    rows = layer.grid[1];
  const length = p.y + p.h - cy;
  const bands = [];
  let x0 = ax,
    y0 = ay,
    lastY = cy;
  const slope = 0.153 * sign;
  function angleAt(y) {
    const t = (y - cy) / length;
    const free = smooth(0, 0.37 - .09 * open, t);
    const lag = (drive?.fold || 0) * (1 - t) + (drive?.hem || 0) * t;
    const sway = chain.sample(t)[0];
    return cuffAngle * (1 - free) + free * (sign * (0.17 * lift - 0.43 * lag) + sway * 0.105);
  }
  for (let j = 0; j <= rows; j++) {
    const y = p.y + (p.h * j) / rows;
    if (y <= cy) continue;
    const dy = y - lastY;
    const a = angleAt((lastY + y) / 2);
    x0 += (slope * Math.cos(a) - Math.sin(a)) * dy;
    y0 += (Math.cos(a) + slope * Math.sin(a)) * dy;
    const end = angleAt(y);
    bands[j] = { x0, y0, r0: cx + slope * (y - cy), c: Math.cos(end), s: Math.sin(end) };
    lastY = y;
  }
  rig._drawMesh(layer.mesh, layer.tex, (_u, v, x, y) => {
    if (y <= cy) return joint(x, y);
    const b = bands[Math.round(v * rows)];
    return [b.x0 + (x - b.r0) * b.c, b.y0 + (x - b.r0) * b.s];
  });
  rig._drawMesh(layer.handTex, layer.handTex, (_u, _v, x, y) => joint(x, y, true));
}
