// Calibrate on the finished plates, after the facial and clothing fits.
// Corners are UL, UR, DL, DR. Each pair eases yaw and pitch at that corner.
// Scales reference a 100-unit temple radius and 104-unit eye-to-chin distance.
function deepseek({ skeleton, physics, layers }) {
  skeleton.plantY = 2110;
  skeleton.headTurn = {
    eyes: [953, 463.5], scale: [.955, 1.05], yaw: 15.5, up: 7, down: 9,
    corners: [[.17,.16], [.14,.16], [.19,.23], [.16,.23]],
    crown: [13, 32], fringe: 26, clearance: 8, curvature: .00135, fin: true,
  };
  physics.follow = {
    headRate: 7.6, gazeReturn: [.52, .34], pointerRoll: .146, shoulder: .37,
    earResponse: -.39, elbowRate: 14,
    // A short glance up at the curl, followed by a buoyant head lift.
    idle: { delay: 4.9, duration: .91, gaze: [-.39, .39], pose: [-.175, .18, -.14] },
  };
  for (const l of layers) {
    if (l.type === 'whip_tail') {
      // Let the fluke pass below the open hand as it clears the apron.
      l.wagCenter = [951.9, 1814];
      l.swishCoeffs = [1.12, .78, .38];
      l.activeLen = 956;
    }
    if (l.type === 'face_stack') {
      l.eyes.upwardLift = .065;
      l.eyes.patSmile = true;
    }
    if (l.tex === 'maid_headband' || l.tex === 'ahoge') l.surface = 'crown';
    if (l.type === 'soft_ear') {
      l.span = 139;
      l.rootOut = 87;
      l.twitchGain = .82;
      l.flatGain = .65;
    }
    if (l.type === 'bell_arm') {
      l.elbowShare = .44;
      l.shoulderFit = { slope: .31, offset: 43, taper: .09, end: 136 };
      l.wristDrop = .26;
      l.grid = [30, 54];
    }
  }
}

function qwen({ skeleton, physics, layers, parts }) {
  // Keep the exposed earlobe on the braid side clear of the upper lash.
  skeleton.plantY = 2280;
  skeleton.headTurn = {
    eyes: [961.3, 451.6], scale: [.89, .94], yaw: 14.8, up: 6.8, down: 10,
    corners: [[.18,.17], [.13,.2], [.22,.26], [.15,.23]],
    crown: [10, 42], fringe: 26, clearance: 9, curvature: .00118,
  };
  physics.follow = {
    headRate: 6.45, gazeReturn: [.46, .38], pointerRoll: .106, shoulder: .315,
    elbowRate: 13.8,
    idle: { delay: 5.6, duration: 1.17, gaze: [-.43, -.28], pose: [-.22, -.145, -.085] },
  };
  for (const l of layers) {
    if (l.type === 'face_stack') {
      l.eyes.upwardLift = .075;
      l.eyes.patSmile = true;
    }
    if (l.tex === 'beret_hat') l.surface = 'crown';
    if (l.type === 'dangling_charm') {
      // The gold earrings attach to skin, the blue tassel to the hat.
      if (l.tex === 'silk_drop') {
        // The cap was lifted during hair fitting. Bury the top link
        // behind its sloping bow, including when the tassel swings away.
        parts.silk_drop.x += 6;
        parts.silk_drop.y -= 18;
        l.pivot = [794, 390];
      }
      l.hinge = l.tex === 'silk_drop' ? 'crown' : 'skin';
      l.swingGain = l.tex === 'silk_drop' ? .28 : .14;
    }
    if (l.type === 'front_braid') {
      l.headFollowRange = [.12, .68];
      l.ampX = 44;
      l.fanRange = 178;
      l.rippleAmp = 2;
      l.grid = [20, 42];
    }
    if (l.type === 'bell_arm') {
      l.elbowShare = .29;
      l.wristDrop = .265;
      l.ribbonSwing = .245;
      l.silkPivot = [l.side === 'R' ? 785 : 1141, 860];
    }
  }
}

function kimi({ skeleton, physics, layers }) {
  skeleton.plantY = 2285;
  // The moon, prism and ribbon are painted onto the fringe sheet.
  skeleton.headTurn = {
    eyes: [960, 422], scale: [1.16, 1.19], yaw: 15, up: 7.7, down: 9.6,
    corners: [[.12,.2], [.19,.21], [.15,.26], [.22,.28]],
    crown: [10, 36], fringe: 27, clearance: 7, curvature: .00108, prism: true,
    cheekLocks: [6, 11],
    // Screen right, under the prism. Offsets are in portrait coordinates.
    rightCheek: { fullness: 10.5, eyeInset: 2.2 },
  };
  physics.follow = {
    headRate: 7.05, gazeReturn: [.49, .38], pointerRoll: .158, shoulder: .35, elbowRate: 17,
    idle: { delay: 5.1, duration: 1.08, gaze: [.36, -.19], pose: [.145, -.08, .19], nodBeat: .085 },
  };
  for (const l of layers) {
    if (l.type === 'face_stack') {
      l.eyes.upwardLift = .085;
      l.eyes.patSmile = true;
    }
    if (l.tex === 'flute' || l.tex === 'waist_tag') {
      l.hinge = 'body';
      l.spring = 'charmC';
      l.swingGain = l.tex === 'flute' ? .06 : .13;
    }
    if (l.tex === 'music_note') {
      l.hinge = 'fringe';
      l.swingGain = .21;
    }
    if (l.type === 'back_curtain') {
      l.crownRange = [.045, .36];
      l.ampX = 53;
      l.rippleY = 6.5;
    }
    if (l.type === 'sidelock_pendulum') {
      l.headFollowRange = [.18, .7];
      l.ampX = l.tex === 'hair_side_L' ? 16 : 22;
    }
    if (l.type === 'bell_arm') {
      // The cape hides the upper arms. The cuffs settle at different rates.
      l.elbow = l.side === 'R' ? [703, 1018] : [1203, 1024];
      l.elbowShare = l.side === 'R' ? .46 : .34;
      l.rotationGain = l.side === 'R' ? .78 : .68;
      l.wristDrop = .18;
      l.flexReach = 77;
      l.bendReach = 119;
      l.shoulderSeamY = [896, 1138];
    }
  }
}

function gpt({ skeleton, physics, layers }) {
  skeleton.plantY = 2290;
  // Keep the narrow temples under the long fringe. The rose sits over
  // the left ear and needs more clearance in a downward turn.
  skeleton.headTurn = {
    eyes: [961.2, 463.3], scale: [.9, .94], yaw: 14.2, up: 6.7, down: 9.3,
    corners: [[.13,.17], [.18,.17], [.17,.21], [.23,.25]],
    crown: [9, 35], fringe: 26, clearance: 4, curvature: .00133, templeWrap: 13,
  };
  physics.follow = {
    headRate: 6.15, gazeReturn: [.45, .36], pointerRoll: .112, shoulder: .31,
    earResponse: -.12,
    idle: { delay: 5.9, duration: 1.29, gaze: [.41, .29], pose: [.19, .16, .105] },
  };
  for (const l of layers) {
    if (l.type === 'face_stack') l.eyes.upwardLift = .06;
    if (l.type === 'articulated_wing') l.turnTuck = .14;
    if (l.type === 'soft_ear') {
      l.surface = 'point';
      l.twitchGain = .48;
    }
    if (l.tex === 'ahoge') l.surface = 'crown';
    if (l.tex === 'horn_L' || l.tex === 'horn_R') l.surface = 'horn';
    if (l.tex === 'rose_knot_L') {
      // The logo and chain share a sheet. Hinge at the first metal loop,
      // not the centre of the logo.
      l.pivot = [1101, 429];
      l.hinge = 'fringe';
      l.fixedTop = true;
      l.swingGain = .19;
      l.grid = [12, 36];
    }
    if (l.type === 'sidelock_pendulum') {
      l.ampX = l.tex === 'hair_side_L' ? 26 : 33;
      l.headFollowRange = [.19, .73];
    }
  }
}
module.exports = { deepseek, qwen, kimi, gpt };
