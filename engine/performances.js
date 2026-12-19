// Clip-local controls, sampled in seconds. The entrance and exit envelope
// is applied once to every offset, including the dedicated prop channels.
function ramp(a, b, t) {
  const p = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return p * p * (3 - 2 * p);
}
function clip(duration, attack, release, play, onStart) {
  return {
    duration,
    onStart,
    eval(t) {
      const weight = ramp(0, attack, t) * ramp(duration, duration - release, t);
      const pulse = (a, b, c, d) => ramp(a, b, t) * ramp(d, c, t);
      const pose = play(t, pulse);
      const {
        head = [0, 0, 0],
        look = [0, 0],
        arms = [0, 0],
        lean = 0,
        rise = 0,
        shut = 0,
        shutR = shut,
        shutL = shut,
        ...controls
      } = pose;
      const result = {
        angleX: head[0],
        angleY: head[1],
        angleZ: head[2],
        gazeX: look[0],
        gazeY: look[1],
        armRRot: arms[0],
        armLRot: arms[1],
        bodyPosX: lean,
        bodyY: rise,
        ...controls,
      };
      for (const k in result) result[k] *= weight;
      return { ...result, weight, eyeROpenMul: 1 - shutR * weight, eyeLOpenMul: 1 - shutL * weight };
    },
  };
}

// Keep the public IDs used by hit zones, saved links and keyboard slots.
// The archetype behind each one belongs to a single character.
export const scores = {
  deepseek: [
    ["airplane_shy", "潜入深蓝", "whale_dive"],
    ["tail_dance", "鲸尾拍浪", "whale_splash"],
    ["deep_think", "深度检索", "whale_search"],
    ["starlight", "吐泡泡", "whale_bubbles"],
  ],
  gpt: [
    ["dragon_wings", "白龙展翼", "dragon_flight"],
    ["tail_dance", "回首卷尾", "dragon_turn"],
    ["airplane_shy", "收翼守护", "dragon_shield"],
    ["starlight", "龙吟", "dragon_song"],
  ],
  qwen: [
    ["lady_curtsy", "揖礼迎客", "silk_bow"],
    ["shawl_dance", "双袖翻花", "silk_fans"],
  ],
  glm: [
    ["fox_hear", "循声听铃", "fox_hear"],
    ["fox_tail", "蓬尾绕身", "fox_curl"],
    ["fox_nap", "困倦垂耳", "fox_nap"],
    ["fox_think", "抱书偷瞄", "fox_read"],
  ],
  kimi: [],
};

const { sin, cos } = Math;
export const performances = {
  whale_dive: clip(
    4.55,
    0.74,
    0.92,
    (t, p) => {
      const dive = p(0.1, 1.35, 1.7, 3.25),
        surface = p(1.84, 2.87, 3.3, 4.48);
      return {
        head: [-0.29 * dive + 0.27 * surface, 0.48 * surface - 0.7 * dive, -0.28 * dive],
        look: [0.18, 0.48 * surface - 0.63 * dive],
        rise: 23 * surface - 30 * dive,
        lean: -0.32 * dive,
        shut: p(0.55, 1.05, 1.92, 2.45),
        earFlatAdd: 0.84 * dive - 0.25 * surface,
        finPitch: 0.29 * dive - 0.37 * surface,
        arms: [-0.35 * dive + 0.68 * surface, 0.35 * dive - 0.68 * surface],
        hemWave: 0.9 * surface,
        mouthOpenAdd: 0.25 * surface,
      };
    },
    (b) => b.triggerEarTwitch("both"),
  ),
  whale_splash: clip(
    3.9,
    0.38,
    0.65,
    (t, p) => {
      const tail = p(0.23, 0.8, 1.08, 1.78),
        splash = p(1.32, 1.81, 2.27, 3.45);
      return {
        head: [0.64 * tail - 0.53 * splash, 0.39 * splash, 0.58 * tail - 0.43 * splash],
        look: [0.9 * tail - 0.66 * splash, -0.31 * tail],
        lean: 0.62 * tail - 0.48 * splash,
        // Lead the splash with the hand, clearing the rising fluke behind it.
        arms: [0.15 + 0.82 * p(.93, 1.59, 2.27, 3.45), -0.15 - 0.63 * tail],
        rise: 16 * splash,
        shutR: p(1.48, 1.68, 2.06, 2.42),
        reserveBlink: p(1.22, 1.28, 2.45, 2.54),
        // Keep the watching eye open through the splash and the release.
        lidSmile: splash,
        eyeSmileAdd: 0.25 * splash,
        hemWave: sin(t * 4.65),
        mouthOpenAdd: 0.42 * splash,
        earFlatAdd: 0.42 * tail,
        bubbles: splash,
      };
    },
    (b) => b.triggerTailWag(),
  ),
  whale_search: clip(
    4.7,
    0.58,
    0.76,
    (t, p) => {
      const find = ramp(2.64, 3.04, t),
        scan = sin(t * 4.41) * (1 - find);
      return {
        head: [-0.4 + 0.68 * find, 0.13 - 0.38 * scan + 0.28 * find, -0.47 + 0.74 * find],
        look: [scan * 0.91 + 0.22 * find, -0.3 + 0.98 * find],
        lean: -0.31 + 0.58 * find,
        arms: [-0.17 + 0.24 * find, 0.14 - 0.81 * find],
        earFlatAdd: 0.55 - 0.76 * find,
        finPitch: -0.2 + 0.28 * find,
        shut: 0.35 * (1 - find) - 0.15 * find,
        browAngleAdd: -0.56 + 0.95 * find,
        mouthOpenAdd: 0.38 * find,
        rise: 14 * find,
      };
    },
    (b) => b.ahogeSpring.impulse(8, -4),
  ),
  whale_bubbles: clip(4.3, 0.57, 0.7, (t, p) => {
    const puff = p(0.5, 0.88, 1.07, 1.38) + p(1.48, 1.79, 2, 2.25) + p(2.3, 2.68, 3, 3.4);
    return {
      head: [0.29, 0.2 + 0.22 * puff, 0.37],
      look: [0.55, 0.19 + 0.43 * puff],
      arms: [-0.27, 0.27],
      rise: 7 * puff,
      shut: 0.38 * puff,
      poutAdd: puff,
      blushAdd: 0.34 * puff,
      mouthOpenAdd: 0.17 * (1 - puff),
      finPitch: 0.19 * sin(3 * t),
      bubbles: p(0.6, 1, 3.4, 4.28),
    };
  }),

  dragon_flight: clip(
    4.65,
    0.45,
    0.92,
    (t, p) => {
      const unfurl = ramp(0.39, 1.36, t),
        beat = p(0.75, 1.34, 1.67, 2.48) + 0.59 * p(2.43, 2.94, 3.11, 3.74);
      // Let the elbows relax between wing beats. Stagger the hands slightly
      // so the second, smaller lift travels through each sleeve in turn.
      const reach = (lag) =>
        0.09 + 0.475 * ramp(0.32 + lag, 1.28 + lag, t) +
        0.165 * p(0.69 + lag, 1.24 + lag, 1.6 + lag, 2.42 + lag) +
        0.115 * p(2.36 + lag, 2.91 + lag, 3.15 + lag, 3.71 + lag);
      return {
        head: [-0.3 + 0.48 * unfurl, 0.55 * beat, 0.22 * sin(2.28 * t)],
        look: [0, 0.46 * beat],
        wingLift: 0.79 * beat - 0.35 * (1 - unfurl),
        wingTuck: 0.74 * (1 - unfurl),
        arms: [reach(0.08), -reach(0)],
        rise: 24 * beat - 6,
        finPitch: 0.31 * beat,
        earFlatAdd: -0.14 * beat,
      };
    },
    (b) => b.triggerWingFlap(),
  ),
  dragon_turn: clip(
    4.05,
    0.52,
    0.87,
    (t, p) => {
      const back = p(0.1, 1, 1.8, 2.95),
        snap = p(1.88, 2.5, 2.8, 3.8);
      return {
        head: [0.93 * back - 0.51 * snap, -0.34 * back + 0.18 * snap, 0.43 * back - 0.31 * snap],
        look: [0.97 * back - 0.67 * snap, -0.53 * back],
        lean: 0.56 * back - 0.26 * snap,
        wingBank: 0.87 * back - 0.44 * snap,
        arms: [0.21 * back, -0.58 * back + 0.16 * snap],
        shutL: p(2.07, 2.28, 2.6, 2.93),
        earFlatAdd: 0.26 * snap,
        finPitch: 0.57 * sin(t * 2.13),
        mouthFormAdd: 0.55 * snap,
      };
    },
    (b) => b.triggerTailWag(),
  ),
  dragon_shield: clip(4.2, 0.52, 0.86, (t, p) => {
    const guard = p(0.07, 0.82, 2.38, 3.49),
      peek = ramp(1.82, 2.45, t);
    return {
      head: [-0.54 + 0.76 * peek, -0.55 * guard, 0.19 * guard],
      look: [-0.65 + 0.9 * peek, 0.21 * peek],
      lean: -0.26 * guard,
      wingTuck: 1.28 * guard,
      wingLift: -0.73 * guard + 0.32 * peek,
      arms: [-0.19 * guard, 0.23 * guard - 0.31 * peek],
      // Close together before the single-eye peek. Keep the other lid sealed.
      shutR: p(0.13, 0.74, 1.82, 2.45),
      shutL: p(0.18, 0.79, 2.59, 3.36),
      earFlatAdd: 0.65 * guard,
      blushAdd: 0.54 * peek,
      rise: -15 * guard,
      finPitch: -0.32 * guard,
    };
  }),
  dragon_song: clip(
    4.85,
    0.74,
    0.9,
    (t, p) => {
      const call = p(0.8, 1.48, 2.87, 3.88),
        vibrato = sin(11 * t) * call;
      return {
        head: [-0.24, 0.88 * call - 0.28, -0.35 * call],
        look: [-0.26, 0.68 * call],
        wingLift: 0.47 * call + 0.045 * vibrato,
        wingTuck: 0.57 * (1 - call),
        finPitch: 0.45 * call,
        shut: p(0.5, 1.22, 2.58, 3.34),
        arms: [0.29 * call, -0.29 * call],
        browAngleAdd: 0.39 * call,
        mouthOpenAdd: 0.69 * call + 0.1 * vibrato,
        rise: 20 * call,
      };
    },
    (b) => b.triggerCharmJingle(),
  ),

  silk_bow: clip(
    4.15,
    0.59,
    0.68,
    (t, p) => {
      const bow = p(0.32, 1.42, 2.03, 3.04),
        welcome = ramp(2.5, 3.41, t);
      return {
        head: [-0.2 + 0.54 * welcome, -0.8 * bow + 0.12 * welcome, 0.15 * bow],
        look: [0.44 * welcome, -0.72 * bow],
        arms: [-0.12 * bow + 0.14 * welcome, 0.12 * bow - 0.66 * welcome],
        braidFan: bow * 0.21,
        salute: p(.12, 1.1, 2.25, 3.15),
        bow,
        shut: bow,
        lidSmile: bow,
        eyeSmileAdd: 0.4 * bow,
        lean: 0.2 * welcome,
        rise: -31 * bow,
        blushAdd: 0.18 * welcome,
      };
    },
    (b) => b.triggerCharmJingle(),
  ),
  silk_fans: clip(
    4.95,
    0.51,
    0.84,
    (t, p) => {
      const sweep = sin(3.06 * t),
        lead = cos(3.06 * t),
        finish = p(2.78, 3.64, 3.97, 4.8);
      return {
        head: [0.54 * sweep, 0.22 * lead, 0.45 * sweep],
        look: [0.76 * lead, 0.11],
        arms: [0.31 + 0.41 * sweep + 0.17 * finish, -0.31 + 0.41 * sweep - 0.17 * finish],
        lean: 0.49 * sweep,
        rise: 11 * lead,
        braidFan: -0.6 * lead,
        silkWave: lead,
        hemWave: -sweep,
        eyeSmileAdd: 0.69 * finish,
        shut: finish,
        lidSmile: finish,
        mouthOpenAdd: 0.19 * finish,
      };
    },
    (b) => {
      b.triggerSleeveSweep();
      b.triggerBraidSway();
    },
  ),
  fox_hear: clip(
    3.8,
    0.43,
    0.63,
    (t, p) => {
      const side = 1 - 2 * ramp(1.06, 1.76, t),
        listen = p(0.26, 0.55, 2.49, 3.54);
      return {
        head: [0.48 * side, 0.19, -0.69 * side],
        look: [0.81 * side, 0.29],
        lean: 0.26 * side,
        earBias: 0.7 * side * listen,
        earFlatAdd: 0.17,
        arms: [0.08, -0.23],
        browAngleAdd: 0.27,
        bellBeat: 0.23 * sin(7 * t) * listen,
        shut: -0.12 * listen,
      };
    },
    (b) => {
      b.triggerEarTwitch("R");
      b.triggerCharmJingle();
    },
  ),
  fox_curl: clip(4.45, 0.65, 0.88, (t, p) => {
    const coil = p(0.12, 1.3, 1.83, 3.62),
      flick = p(1.9, 2.38, 2.64, 3.58);
    return {
      head: [0.71 * coil - 0.41 * flick, -0.33 * coil, 0.41 * flick],
      look: [0.95 * coil, -0.49 * coil],
      lean: -0.33 * coil,
      arms: [0.14, -0.52 * coil],
      plumeCurl: 0.8 * coil - 0.59 * flick,
      earBias: 0.46 * flick,
      shutL: flick,
      reserveBlink: p(1.64, 1.7, 3.59, 3.65),
      blushAdd: 0.27 * coil,
      bookLift: 0.27 * coil,
    };
  }),
  fox_nap: clip(5.2, 1.08, 1.0, (t, p) => {
    const dip = p(0.21, 1.31, 1.63, 2.21) + p(2.01, 2.84, 3.46, 4.19),
      start = p(3.61, 3.94, 4.06, 4.55);
    return {
      head: [-0.17, -0.74 * dip + 0.35 * start, 0.55 * dip],
      look: [-0.33, -0.57 * dip],
      earFlatAdd: 0.39 + 0.61 * dip - 0.51 * start,
      earBias: 0.16 * sin(2 * t),
      rise: -15 * dip,
      shut: p(0.44, 1.26, 3.47, 3.98) - 0.13 * start,
      blushAdd: 0.24,
      plumeCurl: 0.31 * dip,
      mouthOpenAdd: 0.46 * p(1.94, 2.53, 2.92, 3.44),
      bookLift: -0.25 * dip,
    };
  }),
  fox_read: clip(
    4.7,
    0.6,
    0.79,
    (t, p) => {
      const peek = p(1.17, 1.66, 2.78, 3.64),
        scan = sin(5 * t) * (1 - peek);
      return {
        head: [-0.17 + 0.63 * peek, -0.58 + 0.79 * peek, -0.18 - 0.26 * peek],
        look: [0.48 * scan + 0.81 * peek, -0.62 + 0.87 * peek],
        lean: 0.39 * peek,
        shut: 0.31 - 0.41 * peek,
        armBook: 1,
        bookLift: 0.89 - 0.58 * peek,
        earBias: -0.51 * peek,
        earFlatAdd: 0.61 - 0.62 * peek,
        blushAdd: 0.44 * peek,
        plumeCurl: 0.24 * peek,
      };
    },
    (b) => b.triggerEarTwitch("L"),
  ),
};
