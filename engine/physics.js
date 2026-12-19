// AI-Chan Live2D Microkernel — Multi-Pendulum Chain Engine, Contrapposto Hip Physics, Articulated Wings/Tassels & 8-Bone Whip Tail

export class Spring2D {
  constructor({ omega = 7.5, zeta = 0.28 } = {}) {
    this.omega = omega;
    this.zeta = zeta;
    this.x = 0;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
  }

  reset() {
    this.x = 0;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
  }

  impulse(ix, iy = 0) {
    this.vx += ix;
    this.vy += iy;
  }

  step(targetX, targetY, dt) {
    const subSteps = 3;
    const h = Math.min(dt, 0.05) / subSteps;
    const k = this.omega * this.omega;
    const c = 2.0 * this.zeta * this.omega;
    for (let i = 0; i < subSteps; i++) {
      const ax = -k * (this.x - targetX) - c * this.vx;
      const ay = -k * (this.y - targetY) - c * this.vy;
      this.vx += ax * h;
      this.vy += ay * h;
      this.x += this.vx * h;
      this.y += this.vy * h;
    }
  }
}

function softLimit(v, limit) {
  return limit * Math.tanh(v / limit);
}

function smoothstep01(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / Math.max(1e-5, b - a)));
  return t * t * (3 - 2 * t);
}

// Cheek touch: arrive, listen, then turn back. The mouth follows the roll
// after the same small response delay as the neck spring. A shallow crest
// keeps the held pose alive without replaying the one-shot ear impulse.
const tiltDuration = 2.4;
function listeningTilt(age) {
  const rise = smoothstep01(0, .76, age);
  const release = smoothstep01(1.55, 2.30, age);
  const crest = 1 - .04 * Math.min(1, ((age - 1.14) / .55) ** 2);
  return rise * (1 - release) * crest;
}

function evalSwishDrive(age, timeScale = 1.0) {
  const sAge = age / Math.max(0.5, timeScale);
  if (sAge <= 0.0 || sAge >= 7.2) return 0.0;
  const entryRamp = smoothstep01(0.0, 0.14, sAge);
  const antic = +0.11 * Math.exp(-Math.pow((sAge - 0.20) / 0.16, 2));
  const sweep1L = -1.00 * Math.exp(-Math.pow((sAge - 1.28) / 0.62, 2));
  const float1R = +0.16 * Math.exp(-Math.pow((sAge - 2.64) / 0.54, 2));
  const sweep2L = -0.66 * Math.exp(-Math.pow((sAge - 3.88) / 0.64, 2));
  const sighR = +0.07 * Math.exp(-Math.pow((sAge - 5.08) / 0.54, 2));
  return entryRamp * (antic + sweep1L + float1R + sweep2L + sighR);
}

function clampState(pos, vel, limit) {
  if (pos > limit) return [limit, Math.min(0, vel)];
  if (pos < -limit) return [-limit, Math.max(0, vel)];
  return [pos, vel];
}

export class PendulumChain2D {
  constructor(stages = 4, { omega = 8.0, zeta = 0.42, freqDecay = 0.86, zetaDecay = 0.96, swayGain = 1.08, maxDisp = 0.86 } = {}) {
    this.stages = stages;
    this.omega = omega;
    this.zeta = zeta;
    this.freqDecay = freqDecay;
    this.zetaDecay = zetaDecay;
    this.swayGain = swayGain;
    this.maxDisp = maxDisp;
    this.px = new Float32Array(stages);
    this.py = new Float32Array(stages);
    this.vx = new Float32Array(stages);
    this.vy = new Float32Array(stages);
  }

  reset() {
    this.px.fill(0);
    this.py.fill(0);
    this.vx.fill(0);
    this.vy.fill(0);
  }

  impulse(ix, iy = 0) {
    for (let i = 0; i < this.stages; i++) {
      const w = 0.45 + 0.14 * i;
      this.vx[i] += ix * w;
      this.vy[i] += iy * w;
    }
  }

  step(driveX, driveY, dt) {
    const subSteps = 3;
    const h = Math.min(dt, 0.05) / subSteps;
    const dxClamped = softLimit(driveX, this.maxDisp);
    const dyClamped = softLimit(driveY, this.maxDisp * 0.85);
    const stateLimX = this.maxDisp * 1.18;
    const stateLimY = this.maxDisp * 0.98;
    for (let s = 0; s < subSteps; s++) {
      for (let i = 0; i < this.stages; i++) {
        const wi = this.omega * Math.pow(this.freqDecay, i);
        const zi = Math.max(0.38, this.zeta * Math.pow(this.zetaDecay, i));
        const ki = wi * wi;
        const ci = 2.0 * zi * wi;

        const tx = i === 0 ? dxClamped : this.px[i - 1] * this.swayGain;
        const ty = i === 0 ? dyClamped : this.py[i - 1] * (1.0 + (this.swayGain - 1.0) * 0.7);

        const ax = -ki * (this.px[i] - tx) - ci * this.vx[i];
        const ay = -ki * (this.py[i] - ty) - ci * this.vy[i];
        const [nx, nvx] = clampState(this.px[i] + (this.vx[i] + ax * h) * h, this.vx[i] + ax * h, stateLimX);
        const [ny, nvy] = clampState(this.py[i] + (this.vy[i] + ay * h) * h, this.vy[i] + ay * h, stateLimY);
        this.px[i] = nx;
        this.vx[i] = nvx;
        this.py[i] = ny;
        this.vy[i] = nvy;
      }
    }
  }

  sample(t) {
    if (t <= 0.001) return [0, 0];
    const tc = Math.min(1.0, t);
    const u = 1.0 - tc;
    let x = 0.0;
    let y = 0.0;
    if (this.stages === 3) {
      const b1 = 3.0 * u * u * tc;
      const b2 = 3.0 * u * tc * tc;
      const b3 = tc * tc * tc;
      x = b1 * this.px[0] + b2 * this.px[1] + b3 * this.px[2];
      y = b1 * this.py[0] + b2 * this.py[1] + b3 * this.py[2];
    } else if (this.stages === 4) {
      const u2 = u * u;
      const t2 = tc * tc;
      const b1 = 4.0 * u2 * u * tc;
      const b2 = 6.0 * u2 * t2;
      const b3 = 4.0 * u * t2 * tc;
      const b4 = t2 * t2;
      x = b1 * this.px[0] + b2 * this.px[1] + b3 * this.px[2] + b4 * this.px[3];
      y = b1 * this.py[0] + b2 * this.py[1] + b3 * this.py[2] + b4 * this.py[3];
    } else {
      const pos = tc * this.stages;
      const idx = Math.min(this.stages - 1, Math.floor(pos));
      const frac = pos - idx;
      const x0 = idx === 0 ? 0.0 : this.px[idx - 1];
      const y0 = idx === 0 ? 0.0 : this.py[idx - 1];
      x = x0 + (this.px[idx] - x0) * frac;
      y = y0 + (this.py[idx] - y0) * frac;
    }
    return [softLimit(x, this.maxDisp), softLimit(y, this.maxDisp * 0.85)];
  }
}

// One independent chain per dragon arm. The hand follows the elbow, while
// the two lengths of silk trail the moving cuff with different inertia.
class DragonArm {
  constructor() {
    this.upper = new Spring2D({ omega: 19, zeta: 0.9 });
    this.lower = new Spring2D({ omega: 15, zeta: 0.84 });
    this.fold = new Spring2D({ omega: 9, zeta: 0.66 });
    this.hem = new Spring2D({ omega: 7.4, zeta: 0.62 });
  }

  step(target, dt, scale) {
    const { upper, lower, fold, hem } = this;
    upper.step(target, 0, dt);
    lower.step(upper.x, 0, dt);
    fold.step(lower.x, 0, dt);
    hem.step(fold.x, 0, dt);
    // Limit joint angles even if the user interrupts a full sweep with a
    // second hotkey. Do not amplify the commanded pose with the physics dial.
    return {
      lift: upper.x,
      reach: upper.x + softLimit((lower.x - upper.x) * scale, 0.23),
      wrist: softLimit((fold.x - lower.x) * scale * 0.72, 0.14),
      fold: softLimit((fold.x - lower.x) * scale, 0.42),
      hem: softLimit((hem.x - lower.x) * scale, 0.53),
    };
  }
}

export class WhipTailChain {
  constructor(count = 8, { omega = 8.4, zeta = 0.48, follow = 0.88 } = {}) {
    this.count = count;
    this.omega = omega;
    this.zeta = zeta;
    this.follow = follow;
    this.angles = new Float32Array(count);
    this.vels = new Float32Array(count);
  }

  reset() {
    this.angles.fill(0);
    this.vels.fill(0);
  }

  impulse(v) {
    const vClamped = softLimit(v, 4.2);
    for (let i = 0; i < this.count; i++) {
      this.vels[i] += vClamped * (0.45 + 0.08 * i);
    }
  }

  step(rootTarget, inertialKick, waveTime, waveAmp, waveFreq, dt) {
    const subSteps = 3;
    const h = Math.min(dt, 0.05) / subSteps;
    const kick = softLimit(inertialKick, 0.35);
    for (let s = 0; s < subSteps; s++) {
      const ph0 = waveTime * waveFreq;
      const rootWave = (Math.sin(ph0) + 0.20 * Math.sin(ph0 * 2.0 + 0.6)) * waveAmp * 1.15;
      for (let i = 0; i < this.count; i++) {
        const localTipHarmonic = Math.sin(ph0 - i * 0.52) * waveAmp * (0.10 + 0.025 * i);
        const target =
          i === 0
            ? softLimit(rootTarget + rootWave + kick, 0.55)
            : softLimit(this.angles[i - 1] * this.follow + localTipHarmonic + kick * 0.14, 0.64);

        const wi = this.omega * Math.pow(0.89, i);
        const zi = Math.max(0.42, this.zeta * Math.pow(0.96, i));
        const acc = -(wi * wi) * (this.angles[i] - target) - 2.0 * zi * wi * this.vels[i];
        let [na, nv] = clampState(this.angles[i] + (this.vels[i] + acc * h) * h, this.vels[i] + acc * h, 0.56);
        if (i > 0) {
          const prevA = this.angles[i - 1];
          if (na > prevA + 0.22) { na = prevA + 0.22; nv = Math.min(nv, this.vels[i - 1]); }
          if (na < prevA - 0.22) { na = prevA - 0.22; nv = Math.max(nv, this.vels[i - 1]); }
        }
        this.angles[i] = na;
        this.vels[i] = nv;
      }
    }
  }
}

export const EXPRESSIONS = {
  smile: {
    id: "smile", label: "微笑", key: "1",
    eyeOpen: 1.0, eyeSmile: 0.22, eyeWide: 0.0, pupilScale: 1.0,
    browY: 0.05, browAngle: 0.06, mouthOpen: 0.0, mouthForm: 0.85, mouthPout: 0.0,
    blush: 0.18, earFlat: 0.0, tailAmp: 0.18, tailFreq: 2.35, tailBase: 0.12,
  },
  calm: {
    id: "calm", label: "平静", key: "2",
    eyeOpen: 0.96, eyeSmile: 0.0, eyeWide: 0.0, pupilScale: 1.0,
    browY: 0.0, browAngle: 0.0, mouthOpen: 0.0, mouthForm: 0.15, mouthPout: 0.0,
    blush: 0.08, earFlat: 0.05, tailAmp: 0.11, tailFreq: 1.55, tailBase: 0.05,
  },
  surprised: {
    id: "surprised", label: "惊讶", key: "3",
    eyeOpen: 1.16, eyeSmile: 0.0, eyeWide: 1.0, pupilScale: 0.82,
    browY: 0.55, browAngle: 0.22, mouthOpen: 0.58, mouthForm: -0.25, mouthPout: 0.0,
    blush: 0.16, earFlat: -0.18, tailAmp: 0.25, tailFreq: 3.6, tailBase: 0.25,
  },
  shy: {
    id: "shy", label: "害羞", key: "4",
    eyeOpen: 0.74, eyeSmile: 0.30, eyeWide: 0.0, pupilScale: 1.06,
    browY: -0.10, browAngle: 0.52, mouthOpen: 0.04, mouthForm: 0.20, mouthPout: 0.25,
    blush: 0.95, earFlat: 0.72, tailAmp: 0.09, tailFreq: 1.8, tailBase: -0.16,
  },
  pout: {
    id: "pout", label: "鼓腮", key: "5",
    eyeOpen: 0.92, eyeSmile: 0.0, eyeWide: 0.0, pupilScale: 0.98,
    browY: -0.28, browAngle: -0.58, mouthOpen: 0.0, mouthForm: -0.35, mouthPout: 1.0,
    blush: 0.62, earFlat: 0.42, tailAmp: 0.21, tailFreq: 3.1, tailBase: 0.08,
  },
  laugh: {
    id: "laugh", label: "轻笑", key: "6",
    eyeOpen: 0.0, eyeSmile: 1.0, eyeWide: 0.0, pupilScale: 1.0,
    browY: 0.18, browAngle: 0.25, mouthOpen: 0.36, mouthForm: 1.0, mouthPout: 0.0,
    blush: 0.45, earFlat: 0.12, tailAmp: 0.28, tailFreq: 3.2, tailBase: 0.22,
  },
  serious: {
    id: "serious", label: "认真", key: "7",
    eyeOpen: 0.94, eyeSmile: 0.0, eyeWide: 0.0, pupilScale: 0.93,
    browY: -0.38, browAngle: -0.78, mouthOpen: 0.0, mouthForm: -0.28, mouthPout: 0.0,
    blush: 0.04, earFlat: -0.10, tailAmp: 0.08, tailFreq: 1.4, tailBase: 0.0,
  },
  sad: {
    id: "sad", label: "委屈", key: "8",
    eyeOpen: 0.88, eyeSmile: 0.0, eyeWide: 0.15, pupilScale: 1.08,
    browY: -0.06, browAngle: 0.85, mouthOpen: 0.05, mouthForm: -0.75, mouthPout: 0.15,
    blush: 0.35, earFlat: 0.92, tailAmp: 0.06, tailFreq: 1.05, tailBase: -0.28,
  },
};

export class BioRigController {
  constructor() {
    this.time = 0;
    this.presets = EXPRESSIONS;
    this.expr = EXPRESSIONS.smile;
    this.cur = { ...EXPRESSIONS.smile };
    this.laughAmount = 0;

    this.blinkTimer = 2.4;
    this.blinkPhase = -1;
    this.blinkDuration = 0.17;

    this.twitchTimer = 3.1;
    this.saccadeTimer = 1.1;
    this.saccadeX = 0;
    this.saccadeY = 0;
    this.curSaccadeX = 0;
    this.curSaccadeY = 0;

    this.airplaneLock = false;
    this.airplaneMix = 0;
    this.wingFoldLock = false;
    this.wingFlapTimer = 0;
    this.patTimer = 0;
    this.headTiltPulse = 0;
    this.tailBoostTimer = 0;

    this.tailSwishPulses = [];
    this.tailSwishQ = new Float32Array(4);
    this.tailSwishV = new Float32Array(4);
    this.swishOmega0 = 12.2;
    this.swishZeta0 = 0.66;
    this.swishTimeScale = 1.0;

    this.angleX = 0;
    this.angleY = 0;
    this.angleZ = 0;
    this.eyeBallX = 0;
    this.eyeBallY = 0;
    this.breath = 0;

    this._resetPosture(false);

    this.hairFrontChain = new PendulumChain2D(3, { omega: 10.6, zeta: 0.54, freqDecay: 0.87, swayGain: 1.05, maxDisp: 0.68 });
    this.hairSideLChain = new PendulumChain2D(4, { omega: 8.8, zeta: 0.50, freqDecay: 0.86, swayGain: 1.06, maxDisp: 0.80 });
    this.hairSideRChain = new PendulumChain2D(4, { omega: 8.6, zeta: 0.50, freqDecay: 0.86, swayGain: 1.06, maxDisp: 0.80 });
    this.braidFrontChain = new PendulumChain2D(4, { omega: 8.2, zeta: 0.48, freqDecay: 0.86, swayGain: 1.08, maxDisp: 0.82 });

    this.hairBackLChain = new PendulumChain2D(4, { omega: 7.8, zeta: 0.49, freqDecay: 0.86, swayGain: 1.07, maxDisp: 0.84 });
    this.hairBackCChain = new PendulumChain2D(4, { omega: 7.4, zeta: 0.49, freqDecay: 0.85, swayGain: 1.07, maxDisp: 0.84 });
    this.hairBackRChain = new PendulumChain2D(4, { omega: 7.6, zeta: 0.49, freqDecay: 0.86, swayGain: 1.07, maxDisp: 0.84 });

    this.ahogeSpring = new Spring2D({ omega: 12.0, zeta: 0.30 });
    this.earLSpring = new Spring2D({ omega: 11.5, zeta: 0.30 });
    this.earRSpring = new Spring2D({ omega: 11.5, zeta: 0.30 });
    this.wingLSpring = new Spring2D({ omega: 7.2, zeta: 0.32 });
    this.wingRSpring = new Spring2D({ omega: 7.2, zeta: 0.32 });
    this.charmLSpring = new Spring2D({ omega: 13.6, zeta: 0.22 });
    this.charmRSpring = new Spring2D({ omega: 13.4, zeta: 0.22 });
    this.charmCSpring = new Spring2D({ omega: 12.2, zeta: 0.24 });

    this.ribbonLChain = new PendulumChain2D(4, { omega: 7.8, zeta: 0.48, freqDecay: 0.86, swayGain: 1.07, maxDisp: 0.84 });
    this.ribbonRChain = new PendulumChain2D(4, { omega: 7.6, zeta: 0.48, freqDecay: 0.86, swayGain: 1.07, maxDisp: 0.84 });
    this.coatTailLChain = new PendulumChain2D(3, { omega: 8.6, zeta: 0.50, freqDecay: 0.87, swayGain: 1.06, maxDisp: 0.80 });
    this.coatTailRChain = new PendulumChain2D(3, { omega: 8.4, zeta: 0.50, freqDecay: 0.87, swayGain: 1.06, maxDisp: 0.80 });
    this.sleeveLChain = new PendulumChain2D(3, { omega: 8.6, zeta: 0.50, freqDecay: 0.87, swayGain: 1.06, maxDisp: 0.80 });
    this.sleeveRChain = new PendulumChain2D(3, { omega: 8.4, zeta: 0.50, freqDecay: 0.87, swayGain: 1.06, maxDisp: 0.80 });

    this.tailChain = new WhipTailChain(8, { omega: 8.4, zeta: 0.48, follow: 0.88 });
  }

  _resetPosture(grounded) {
    // The torso absorbs the stop. Leave follow-through to hair and cloth.
    this.bodySpring = new Spring2D(grounded ? { omega: 10, zeta: .96 } : { omega: 5.4, zeta: .34 });
    this.bodyRollSpring = new Spring2D(grounded ? { omega: 9.2, zeta: .98 } : { omega: 4.9, zeta: .31 });
    this.shoulderSpring = new Spring2D(grounded ? { omega: 11, zeta: .86 } : { omega: 6.2, zeta: .28 });
    this.hipSpring = new Spring2D(grounded ? { omega: 8.2, zeta: .96 } : { omega: 3.8, zeta: .28 });
  }

  configure(cfg = {}, characterId) {
    const follow = cfg.follow ?? cfg.foxMotion;
    if (this.follow !== follow) this._resetPosture(!!follow);
    this.follow = follow;
    this.restPose = null;
    this.restTime = 0;
    this.elbows = follow && characterId !== 'gpt' ? new Spring2D({ omega: follow.elbowRate ?? 16, zeta: .9 }) : null;
    this.wrists = ['deepseek', 'glm', 'qwen', 'kimi', 'nainai'].includes(characterId)
      ? new Spring2D({ omega: 15, zeta: .82 }) : null;
    this.dragonArms = characterId === "gpt" ? { R: new DragonArm(), L: new DragonArm() } : null;
    this.dragonPitch = this.dragonArms ? new Spring2D({ omega: 15, zeta: 0.86 }) : null;
    this.airplaneLock = false;
    this.airplaneMix = 0;
    this.wingFoldLock = false;
    this.wingFlapTimer = 0;
    this.patTimer = 0;
    this.headTiltPulse = 0;
    this.tailSwishPulses = [];
    this.tailSwishQ.fill(0);
    this.tailSwishV.fill(0);

    const tCfg = cfg.tail || {};
    this.tailChain.omega = tCfg.omega ?? 8.4;
    this.tailChain.zeta = tCfg.zeta ?? 0.48;
    this.tailChain.follow = tCfg.follow ?? 0.88;
    this.tailChain.reset();

    this.swishOmega0 = tCfg.swishOmega0 ?? 12.2;
    this.swishZeta0 = tCfg.swishZeta0 ?? 0.66;
    this.swishTimeScale = tCfg.swishTimeScale ?? 1.0;

    // Keep the public list (names, hotkeys) immutable across cartridge swaps.
    this.presets = Object.fromEntries(Object.entries(EXPRESSIONS).map(([id, base]) =>
      [id, { ...base, ...cfg.expressions?.[id] }]));
    this.expr = this.presets.smile;
    this.cur = { ...this.expr };
    this.faceFade = null;
    this.lipWeights = null;
    this.laughAmount = 0;
    this.tears = 0;
  }

  pointerPose(x, y) {
    // Leave actual body translation to face capture and authored actions.
    // A pointer is an attention target, not a second torso measurement.
    return {
      pointer: true, targetX: x * .8, targetY: y * .64,
      targetZ: x * (this.follow?.pointerRoll ?? .36),
      bodyPosX: this.follow ? 0 : x * .48,
      bodyPosY: this.follow ? 0 : y * .32,
      gazeX: x * .95, gazeY: y * .85,
    };
  }

  _restGlance(input, dt, flow) {
    // A small, character-specific glance, only during a pause
    // near the centre. Tracking, expressions and clips get first refusal.
    const quiet = input.pointer && input.restPose && !input.performance &&
      !this.headTiltPulse && !this.patTimer && flow > 0 && !(input.audioOpen > .12) &&
      (this.expr === this.presets.smile || this.expr === this.presets.calm) &&
      Math.abs(input.gazeX) < .34 && Math.abs(input.gazeY) < .3;
    if (!quiet || this.restPose !== input.restPose) this.restTime = 0;
    this.restPose = input.restPose;
    if (!quiet) return input;
    this.restTime += dt;
    const idle = this.follow.idle;
    const t = (this.restTime - (idle?.delay ?? 5.5)) / (idle?.duration ?? 1);
    if (t < 0) return input;
    if (t > 1.9) {
      this.restTime = -2 - Math.random() * 5;
      return input;
    }
    const book = input.restPose === 'book';
    const gaze = idle?.gaze ?? (book ? [-.28, -.65] : [.48, .08]);
    const pose = idle?.pose ?? (book ? [-.12, -.29, -.07] : [.22, .08, .15]);
    const pulse = (a, b, c, d) => smoothstep01(a,b,t) * (1 - smoothstep01(c,d,t)) * Math.min(flow, 1);
    const eyes = pulse(0, .18, .87, 1.19);
    const head = pulse(.12, .65, 1, 1.74);
    const tilt = pulse(.22, .8, 1.16, 1.9);
    return {
      ...input,
      gazeX: input.gazeX + eyes * gaze[0],
      gazeY: input.gazeY + eyes * gaze[1],
      targetX: input.targetX + head * pose[0],
      targetY: input.targetY + head * (pose[1] + (idle?.nodBeat ?? 0) * Math.cos(7.06 * t)),
      targetZ: input.targetZ + tilt * pose[2],
    };
  }

  setExpression(id) {
    if (Object.hasOwn(this.presets, id)) {
      if (this.expr === this.presets[id]) return;
      // Start from what is on screen, including an interrupted crossfade.
      // Numeric controls and the actual lip drawings share this clock.
      this.faceFade = { time: 0, from: this.lipWeights || { [this.expr.id]: 1 } };
      this.expr = this.presets[id];
      this.shoulderSpring.impulse(0, 1.4);
      this.hairFrontChain.impulse(0.3, -0.2);
      this.charmLSpring.impulse(2.5, -1.0);
      this.charmRSpring.impulse(-2.5, -1.0);
    }
  }

  triggerEarTwitch(side = "both") {
    if (side === "L" || side === "both") {
      this.earLSpring.impulse(-9.5, 4.0);
    }
    if (side === "R" || side === "both") {
      const source = this.presets;
      setTimeout(() => {
        if (source === this.presets) this.earRSpring.impulse(9.5, 4.0);
      }, side === "both" ? 55 : 0);
    }
    this.ahogeSpring.impulse(3.2, -1.5);
  }

  triggerWingFlap() {
    if (!this.dragonArms || !this.wingFlapTimer) this.wingFlapTimer = 2.4;
    this.wingLSpring.impulse(-6.8, -4.5);
    this.wingRSpring.impulse(6.8, -4.5);
    this.shoulderSpring.impulse(0, 1.8);
  }

  triggerCharmJingle() {
    this.charmLSpring.impulse(-9.2, 2.5);
    this.charmRSpring.impulse(8.8, -2.5);
    this.charmCSpring.impulse(7.4, 2.0);
    this.hairFrontChain.impulse(0.42, -0.18);
  }

  triggerBraidSway() {
    this.braidFrontChain.impulse(1.85, -0.45);
    this.hairSideLChain.impulse(0.95, -0.25);
    this.hairSideRChain.impulse(-0.75, -0.20);
    this.charmCSpring.impulse(4.2, -1.2);
  }

  triggerSleeveSweep() {
    this.sleeveLChain.impulse(1.75, -0.55);
    this.sleeveRChain.impulse(-1.75, -0.55);
    this.ribbonLChain.impulse(1.65, -0.45);
    this.ribbonRChain.impulse(-1.65, -0.45);
    this.coatTailLChain.impulse(1.35, -0.35);
    this.coatTailRChain.impulse(-1.35, -0.35);
    this.bodyRollSpring.impulse(1.6, 0);
  }

  triggerTailWag() {
    const maxWindow = 7.2 * this.swishTimeScale;
    this.tailSwishPulses = this.tailSwishPulses.filter((t0) => this.time - t0 < maxWindow);
    if (this.tailSwishPulses.length === 0) {
      this.tailSwishPulses.push(this.time);
    } else {
      const lastStart = this.tailSwishPulses[this.tailSwishPulses.length - 1];
      if (this.time - lastStart > 2.35 * this.swishTimeScale) {
        this.tailSwishPulses.push(this.time);
      } else if (this.tailSwishPulses.length < 2) {
        this.tailSwishPulses.push(lastStart + 2.62 * this.swishTimeScale);
      }
    }
    this.hipSpring.impulse(-0.55, 0);
  }

  triggerHeadPat() {
    if (!this.patTimer) this.patTimer = 2.0;
    this.earLSpring.impulse(-6.0, -5.0);
    this.earRSpring.impulse(6.0, -5.0);
    this.wingLSpring.impulse(-3.2, -2.0);
    this.wingRSpring.impulse(3.2, -2.0);
    this.ahogeSpring.impulse(7.5, -4.0);
    this.charmLSpring.impulse(-5.0, -2.0);
    this.charmRSpring.impulse(5.0, -2.0);
    this.bodySpring.impulse(0, -2.4);
    this.tailChain.impulse(4.8);
  }

  triggerNyaTilt() {
    if (!this.headTiltPulse) this.headTiltPulse = tiltDuration;
    this.triggerEarTwitch("both");
    this.charmLSpring.impulse(6.2, -1.5);
    this.charmRSpring.impulse(6.2, 1.5);
    this.braidFrontChain.impulse(0.9, -0.2);
    this.tailBoostTimer = 1.8;
    this.bodyRollSpring.impulse(2.2, 0);
    this.tailChain.impulse(5.4);
  }

  step(input, dt, physScale = 1.0, flowScale = 1.0) {
    if (this.follow) input = this._restGlance(input, dt, flowScale);
    this.time += dt;
    let lerpRate = 1 - Math.exp(-8.5 * dt);
    if (this.faceFade) {
      const fade = this.faceFade;
      const prev = smoothstep01(0, .25, fade.time);
      const mix = smoothstep01(0, .25, fade.time += dt);
      lerpRate = (mix - prev) / Math.max(1e-9, 1 - prev);
      const weights = { [this.expr.id]: mix };
      for (const [id, w] of Object.entries(fade.from)) {
        if (w > .0001) weights[id] = (weights[id] || 0) + (1 - mix) * w;
      }
      this.lipWeights = mix < 1 ? weights : null;
      if (mix >= 1) this.faceFade = null;
    }

    this.laughAmount += ((this.expr.id === "laugh" ? 1 : 0) - this.laughAmount) * lerpRate;
    this.tears = (this.tears || 0) + ((this.expr.id === "sad" ? 1 : 0) - (this.tears || 0)) * lerpRate;
    for (const k of Object.keys(this.expr)) {
      if (typeof this.expr[k] === "number") {
        this.cur[k] += (this.expr[k] - this.cur[k]) * lerpRate;
      }
    }

    if (this.patTimer > 0) this.patTimer = Math.max(0, this.patTimer - dt);
    if (this.wingFlapTimer > 0) this.wingFlapTimer = Math.max(0, this.wingFlapTimer - dt);
    if (this.headTiltPulse > 0) this.headTiltPulse = Math.max(0, this.headTiltPulse - dt);
    if (this.tailBoostTimer > 0) this.tailBoostTimer = Math.max(0, this.tailBoostTimer - dt);

    const maxWindow = 7.2 * this.swishTimeScale;
    this.tailSwishPulses = this.tailSwishPulses.filter((t0) => this.time - t0 < maxWindow);
    let swishDrive = 0.0;
    for (const t0 of this.tailSwishPulses) {
      if (this.time >= t0) {
        swishDrive += evalSwishDrive(this.time - t0, this.swishTimeScale);
      }
    }
    swishDrive = Math.max(-1.08, Math.min(0.32, swishDrive));

    const hasSwishEnergy =
      this.tailSwishPulses.length > 0 ||
      Math.abs(this.tailSwishQ[0]) + Math.abs(this.tailSwishQ[3]) + Math.abs(this.tailSwishV[0]) + Math.abs(this.tailSwishV[3]) > 1e-4;

    if (hasSwishEnergy) {
      const subH = Math.min(dt, 0.05) / 3.0;
      const omega0 = this.swishOmega0;
      const freqDecay = 0.88;
      const zeta0 = this.swishZeta0;
      for (let sub = 0; sub < 3; sub++) {
        for (let i = 0; i < 4; i++) {
          const wi = omega0 * Math.pow(freqDecay, i);
          const zi = zeta0 * Math.pow(0.97, i);
          const ki = wi * wi;
          const ci = 2.0 * zi * wi;
          const target = i === 0 ? swishDrive : this.tailSwishQ[i - 1];
          const acc = -ki * (this.tailSwishQ[i] - target) - ci * this.tailSwishV[i];
          this.tailSwishV[i] += acc * subH;
          this.tailSwishQ[i] += this.tailSwishV[i] * subH;
        }
      }
    } else {
      this.tailSwishQ.fill(0);
      this.tailSwishV.fill(0);
    }

    const brRaw = Math.sin(this.time * 1.88);
    this.breath = 0.5 + 0.5 * (brRaw + 0.16 * Math.sin(this.time * 3.76 - 0.4)) / 1.12;

    const poiseX = (Math.sin(this.time * 0.82) * 0.11 + Math.sin(this.time * 0.37 + 1.1) * 0.07) * flowScale;
    const poiseZ = (Math.sin(this.time * 0.82 - 0.65) * 0.09 + Math.cos(this.time * 0.43) * 0.05) * flowScale;

    // Finish a blink already in progress, but avoid scheduling the next
    // one across an authored wink. Never change the user's camera samples.
    if (input.performance?.reserveBlink > 0 && !input.hasCamEyes) {
      this.blinkTimer = Math.max(this.blinkTimer, .32);
    }
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0 && this.blinkPhase < 0) {
      this.blinkPhase = 0;
      this.blinkTimer = 2.2 + Math.random() * 3.6;
      if (Math.random() < 0.18) this.blinkTimer = 0.32;
    }
    let autoBlinkMul = 1.0;
    if (this.blinkPhase >= 0) {
      this.blinkPhase += dt / this.blinkDuration;
      if (this.blinkPhase >= 1) {
        this.blinkPhase = -1;
      } else {
        const p = this.blinkPhase;
        const closeCurve = p < 0.38 ? 1 - p / 0.38 : (p - 0.38) / 0.62;
        autoBlinkMul = Math.max(0, Math.min(1, closeCurve * closeCurve));
      }
    }

    this.twitchTimer -= dt;
    if (this.twitchTimer <= 0) {
      this.twitchTimer = 2.6 + Math.random() * 4.2;
      const r = Math.random();
      this.triggerEarTwitch(r < 0.4 ? "L" : r < 0.8 ? "R" : "both");
    }

    this.saccadeTimer -= dt;
    if (this.saccadeTimer <= 0) {
      this.saccadeTimer = 0.85 + Math.random() * 1.85;
      this.saccadeX = (Math.random() - 0.5) * 0.085;
      this.saccadeY = (Math.random() - 0.5) * 0.065;
    }
    const sacSmooth = 1 - Math.exp(-14.0 * dt);
    this.curSaccadeX += (this.saccadeX - this.curSaccadeX) * sacSmooth;
    this.curSaccadeY += (this.saccadeY - this.curSaccadeY) * sacSmooth;

    const prevX = this.angleX;
    const prevY = this.angleY;
    const prevZ = this.angleZ;
    const prevBodyX = this.bodySpring.x;
    const prevBodyY = this.bodySpring.y;

    const tiltAge = tiltDuration - this.headTiltPulse;
    const tiltExtra = listeningTilt(tiltAge) * .58;
    const patPitch = this.patTimer > 0 ? -Math.sin(Math.min(1, this.patTimer / 2.0) * Math.PI) * 0.26 : 0;

    const follow = this.follow;
    const pointer = follow && input.pointer ? 1 - (input.performance?.weight ?? 0) : 0;
    const headRate = pointer ? 10.5 + (follow.headRate - 10.5) * pointer : 10.5;
    const poseSmooth = 1 - Math.exp(-headRate * dt);
    this.angleX += (input.targetX + poiseX * 0.35 - this.angleX) * poseSmooth;
    this.angleY += (input.targetY + patPitch - this.angleY) * poseSmooth;
    this.angleZ += (input.targetZ + tiltExtra + poiseZ * 0.35 - this.angleZ) * poseSmooth;

    const camBodyX = (input.bodyPosX || 0) * 0.95;
    const camBodyY = (input.bodyPosY || 0) * 0.85;
    const camBodyDepth = (input.bodyPosZ || 0) * 0.65;
    const speechBounce = (input.audioOpen || 0) * 0.14;

    // A glance should barely move the shoulders. Sustained head turns
    // bring the chest along, while short eye movements remain independent.
    const lookX = this.angleX - poiseX * .35;
    const followX = lookX * smoothstep01(.14, .58, Math.abs(lookX));
    const targetBodyX = follow
      ? ((follow.shoulder ?? .34) * followX + .68 * camBodyX) * flowScale + .52 * poiseX
      : (this.angleX * 0.72 + camBodyX) * flowScale + poiseX;
    const targetBodyY = follow
      ? (.09 * this.angleY + .48 * camBodyY + speechBounce * .55) * flowScale
      : (this.angleY * 0.56 + camBodyY + speechBounce) * flowScale;
    const targetBodyZ = follow
      ? (.22 * this.angleZ + .075 * followX + .13 * camBodyX) * flowScale + .46 * poiseZ
      : (this.angleZ * 0.52 + this.angleX * 0.28 + camBodyX * 0.42) * flowScale + poiseZ;

    this.bodySpring.step(targetBodyX, targetBodyY, dt);
    this.bodyRollSpring.step(targetBodyZ, camBodyDepth, dt);

    const bodyVx = softLimit((this.bodySpring.x - prevBodyX) / Math.max(dt, 0.001), 2.4);
    const bodyVy = softLimit((this.bodySpring.y - prevBodyY) / Math.max(dt, 0.001), 2.2);

    this.shoulderSpring.step(
      this.bodyRollSpring.x * 1.15 - bodyVx * 0.08,
      (this.breath - 0.5) * 0.55 + this.bodySpring.y * 0.45 - bodyVy * 0.06,
      dt
    );

    const tailPelvisCounter = -this.tailSwishV[0] * 0.042;
    const targetHipX = follow
      ? .25 * this.bodySpring.x - .18 * this.bodyRollSpring.x - .036 * bodyVx - .18 * poiseX + tailPelvisCounter
      : this.bodySpring.x * 0.36 - this.bodyRollSpring.x * 0.28 - bodyVx * 0.18 - poiseX * 0.45 + tailPelvisCounter;
    this.hipSpring.step(targetHipX, this.bodySpring.y * 0.35, dt);

    const eyeSmooth = 1 - Math.exp(-(18 + 5 * pointer) * dt);
    // Only compensate voluntary mouse tracking. Preserve winks and
    // intentional sideways glances in the four clips and camera input.
    const gazeX = pointer ? Math.max(-1, Math.min(1, input.gazeX - pointer * this.angleX * follow.gazeReturn[0])) : input.gazeX;
    const gazeY = pointer ? Math.max(-1, Math.min(1, input.gazeY - pointer * this.angleY * follow.gazeReturn[1])) : input.gazeY;
    this.eyeBallX += (gazeX + this.curSaccadeX - this.eyeBallX) * eyeSmooth;
    this.eyeBallY += (gazeY + this.curSaccadeY - this.eyeBallY) * eyeSmooth;

    const vx = softLimit((this.angleX - prevX) / Math.max(dt, 0.001), 2.8);
    const vy = softLimit((this.angleY - prevY) / Math.max(dt, 0.001), 2.4);
    const vz = softLimit((this.angleZ - prevZ) / Math.max(dt, 0.001), 2.4);
    const hipVx = softLimit(this.hipSpring.vx, 2.2);

    const breezeBase =
      Math.sin(this.time * 1.25) * 0.11 +
      Math.sin(this.time * 2.35 + 0.8) * 0.055 +
      Math.cos(this.time * 0.68) * 0.045;
    const s = physScale;

    this.hairFrontChain.step(
      (-vx * 0.25 - this.angleZ * 0.48 - bodyVx * 0.10 + breezeBase * 0.95) * s,
      (-vy * 0.18 - bodyVy * 0.10 + (this.breath - 0.5) * 0.06) * s,
      dt
    );
    this.hairSideLChain.step(
      (-vx * 0.33 - this.angleZ * 0.68 - bodyVx * 0.18 + breezeBase * 1.30) * s,
      (-vy * 0.24 - bodyVy * 0.16 + this.breath * 0.10) * s,
      dt
    );
    this.hairSideRChain.step(
      (-vx * 0.33 - this.angleZ * 0.68 - bodyVx * 0.18 + breezeBase * 1.18 + 0.03 * Math.sin(this.time * 1.9)) * s,
      (-vy * 0.24 - bodyVy * 0.16 + this.breath * 0.10) * s,
      dt
    );
    this.braidFrontChain.step(
      (-vx * 0.28 - this.angleZ * 0.54 - bodyVx * 0.28 - this.bodyRollSpring.x * 0.42 + breezeBase * 1.15) * s,
      (-vy * 0.20 - bodyVy * 0.20 + (this.breath - 0.5) * 0.14) * s,
      dt
    );

    const backDriveBase = -vx * 0.34 - bodyVx * 0.32 - this.bodyRollSpring.x * 0.78;
    const backDriveY = -vy * 0.22 - bodyVy * 0.22 + (this.breath - 0.5) * 0.16;
    this.hairBackLChain.step((backDriveBase + breezeBase * 1.45 + 0.05 * Math.sin(this.time * 1.6)) * s, backDriveY * s, dt);
    this.hairBackCChain.step((backDriveBase + breezeBase * 1.30) * s, (backDriveY * 1.08) * s, dt);
    this.hairBackRChain.step((backDriveBase + breezeBase * 1.50 - 0.05 * Math.cos(this.time * 1.5)) * s, backDriveY * s, dt);

    this.ahogeSpring.step((-vx * 0.44 - vz * 0.30 + breezeBase * 1.9) * s, (-vy * 0.34 - bodyVy * 0.15) * s, dt);

    // A listening ear lifts towards a new target, then settles as the head
    // catches up. Static eye offsets shouldn't hold the ears upright.
    const attention = follow ? softLimit(input.gazeX - this.angleX * 1.12, 1) : input.gazeX;
    const response = follow?.earResponse ?? (follow ? -.56 : .24);
    const radarL = Math.max(0, -attention) * response;
    const radarR = Math.max(0, attention) * response;
    this.earLSpring.step((-vx * 0.28 - vz * 0.22 - radarL) * s, (-vy * 0.26 + radarL * 0.5) * s, dt);
    this.earRSpring.step((-vx * 0.28 - vz * 0.22 + radarR) * s, (-vy * 0.26 + radarR * 0.5) * s, dt);

    // Articulated dragon wings (breath + graceful 2-beat flap pulse + fold lock)
    const flapPhase = this.wingFlapTimer > 0 ? Math.sin(((2.4 - this.wingFlapTimer) / 2.4) * Math.PI * 3.0) * Math.sin((this.wingFlapTimer / 2.4) * Math.PI) : 0;
    const wingBaseSpread = (this.wingFoldLock ? -0.42 : 0.0) + (this.breath - 0.5) * 0.18 + flapPhase * 0.58;
    this.wingLSpring.step((wingBaseSpread - bodyVx * 0.18 + breezeBase * 0.45) * s, (-bodyVy * 0.22 + flapPhase * 0.32) * s, dt);
    this.wingRSpring.step((-wingBaseSpread - bodyVx * 0.18 - breezeBase * 0.45) * s, (-bodyVy * 0.22 + flapPhase * 0.32) * s, dt);

    // High-frequency dangling charms / earrings / tassels
    this.charmLSpring.step((-vx * 0.48 - this.angleZ * 0.72 + breezeBase * 1.35) * s, (-vy * 0.30) * s, dt);
    this.charmRSpring.step((-vx * 0.48 - this.angleZ * 0.72 + breezeBase * 1.25 + 0.04 * Math.cos(this.time * 2.7)) * s, (-vy * 0.30) * s, dt);
    this.charmCSpring.step((-bodyVx * 0.44 - hipVx * 0.36 - this.bodyRollSpring.x * 0.65 + breezeBase * 1.15) * s, (-bodyVy * 0.25) * s, dt);

    const hipClothDrive = -this.bodyRollSpring.x * 0.92 - bodyVx * 0.34 - hipVx * 0.28;
    this.ribbonLChain.step((hipClothDrive + breezeBase * 1.75) * s, (-bodyVy * 0.26 + (this.breath - 0.5) * 0.16) * s, dt);
    this.ribbonRChain.step((hipClothDrive + breezeBase * 1.60 + 0.04 * Math.sin(this.time * 2.1)) * s, (-bodyVy * 0.26 + (this.breath - 0.5) * 0.16) * s, dt);

    this.coatTailLChain.step((hipClothDrive * 0.85 + breezeBase * 1.25) * s, (-bodyVy * 0.22) * s, dt);
    this.coatTailRChain.step((hipClothDrive * 0.85 + breezeBase * 1.15) * s, (-bodyVy * 0.22) * s, dt);

    const sleeveDrive = -this.shoulderSpring.x * 0.78 - bodyVx * 0.28 - vx * 0.14;
    this.sleeveLChain.step((sleeveDrive + breezeBase * 1.15) * s, (-bodyVy * 0.24 + (this.breath - 0.5) * 0.22) * s, dt);
    this.sleeveRChain.step((sleeveDrive + breezeBase * 1.05) * s, (-bodyVy * 0.24 + (this.breath - 0.5) * 0.22) * s, dt);

    // Independent lag on either side. The dragon has its own forearm chains.
    const left = input.performance?.armLRot || 0, right = input.performance?.armRRot || 0;
    this.wrists?.step(left, right, dt);
    this.elbows?.step(left, right, dt);
    const boost = this.tailBoostTimer > 0 ? 1 + 1.45 * (this.tailBoostTimer / 2.4) : 1.0;
    const tailAmp = this.cur.tailAmp * boost * Math.max(0.25, s);
    const tailFreq = this.cur.tailFreq * (this.tailBoostTimer > 0 ? 1.55 : 1.0);
    const tailRoot = this.cur.tailBase - this.bodySpring.x * 0.36 + this.hipSpring.x * 0.42;
    const tailKick = (-hipVx * 0.16 - bodyVx * 0.10 - vx * 0.07) * s;
    this.tailChain.step(tailRoot, tailKick, this.time, tailAmp, tailFreq, dt);
    // An interrupted turn must release the tail lift gradually.
    this.dragonPitch?.step(input.performance?.finPitch || 0, 0, dt);

    const patBlend = this.patTimer > 0 ? Math.sin(Math.min(1, this.patTimer / 2.0) * Math.PI) : 0;
    // A pinned ear or fin can be toggled in the middle of a performance.
    this.airplaneMix += Math.max(-dt / .33, Math.min(dt / .33, Number(this.airplaneLock) - this.airplaneMix));
    const earFlat = Math.max(
      -0.25,
      Math.min(1.05, Math.max(this.cur.earFlat, .92 * smoothstep01(0, 1, this.airplaneMix), patBlend * 0.88))
    );

    const baseEyeL = input.hasCamEyes ? input.eyeLOpen : this.cur.eyeOpen * autoBlinkMul;
    const baseEyeR = input.hasCamEyes ? input.eyeROpen : this.cur.eyeOpen * autoBlinkMul;
    const camSquint = input.hasCamEyes ? (input.eyeSquint || 0) * 0.55 : 0;
    const eyeSmile = Math.min(1, Math.max(this.cur.eyeSmile + camSquint, patBlend * 0.95));
    const patSquint = patBlend * patBlend * (3 - 2 * patBlend);
    // Seal both eyelids at contact, including when the underlying pose
    // has wide eyes. Keep the original dragon response and the approach.
    const patOpen = (1 - patSquint * .94) * (this.dragonArms ? 1 : 1 - smoothstep01(.83, .96, patBlend));
    const eyeLOpen = baseEyeL * patOpen;
    const eyeROpen = baseEyeR * patOpen;

    const browY = input.hasCamBrows ? this.cur.browY * 0.45 + input.browY * 0.75 : this.cur.browY;
    const browAngle = input.hasCamBrows ? this.cur.browAngle * 0.45 + input.browAngle * 0.75 : this.cur.browAngle;

    const mouthAudio = input.audioOpen || 0;
    const mouthCam = input.hasCamMouth ? input.mouthOpen : 0;
    const nyaOpen = listeningTilt(tiltAge - .075) * .46;
    const mouthOpen = Math.min(1.0, Math.max(this.cur.mouthOpen, mouthAudio, mouthCam, nyaOpen));
    const mouthForm = input.hasCamMouth
      ? this.cur.mouthForm * 0.5 + input.mouthSmile * 0.65
      : this.cur.mouthForm * (1 - patBlend) + 0.8 * patBlend;
    const rawPout = Math.max(this.cur.mouthPout, input.hasCamMouth ? input.cheekPuff || 0 : 0);

    return {
      time: this.time,
      breath: this.breath,
      angleX: this.angleX,
      angleY: this.angleY,
      angleZ: this.angleZ,
      bodyX: this.bodySpring.x,
      bodyY: this.bodySpring.y,
      bodyZ: this.bodyRollSpring.x,
      bodyDepth: this.bodyRollSpring.y,
      hipX: this.hipSpring.x,
      shoulderRoll: this.shoulderSpring.x,
      shoulderLift: this.shoulderSpring.y,
      eyeBallX: this.eyeBallX,
      eyeBallY: this.eyeBallY,
      eyeLOpen,
      eyeROpen,
      eyeSmile,
      // A blink, squint or motion can lift the cheeks independently of preset 6.
      laughAmount: this.laughAmount,
      eyeWide: this.cur.eyeWide,
      expressionId: this.expr.id,
      lipWeights: this.lipWeights,
      // The original cat uses a shared set of drawings selected by form.
      // During a fade evaluate both source forms, never an unrelated third.
      lipSources: this.lipWeights && !input.hasCamMouth ? this.presets : null,
      tears: this.tears * (1 - patBlend),
      patBlend,
      speaking: Math.max(mouthAudio, mouthCam, nyaOpen),
      camMouth: Boolean(input.hasCamMouth),
      camEyes: Boolean(input.hasCamEyes),
      pupilScale: this.cur.pupilScale,
      browY,
      browAngle,
      mouthOpen,
      mouthForm,
      mouthPout: rawPout * (1 - Math.min(1, mouthOpen * 1.6)),
      blush: Math.min(1, Math.max(this.cur.blush, patBlend * 0.82)),
      earFlat,
      wingFold: this.wingFoldLock ? 1.0 : 0.0,
      chains: {
        hairFront: this.hairFrontChain,
        hairSideL: this.hairSideLChain,
        hairSideR: this.hairSideRChain,
        braidFront: this.braidFrontChain,
        hairBackL: this.hairBackLChain,
        hairBackC: this.hairBackCChain,
        hairBackR: this.hairBackRChain,
        ribbonL: this.ribbonLChain,
        ribbonR: this.ribbonRChain,
        coatTailL: this.coatTailLChain,
        coatTailR: this.coatTailRChain,
        sleeveL: this.sleeveLChain,
        sleeveR: this.sleeveRChain,
      },
      springs: {
        ahoge: this.ahogeSpring,
        earL: this.earLSpring,
        earR: this.earRSpring,
        wingL: this.wingLSpring,
        wingR: this.wingRSpring,
        charmL: this.charmLSpring,
        charmR: this.charmRSpring,
        charmC: this.charmCSpring,
      },
      wrist: this.wrists && {
        L: softLimit((this.wrists.x - left) * .46 * s, .12),
        R: softLimit((this.wrists.y - right) * .46 * s, .12),
      },
      elbowLag: this.elbows && {
        L: softLimit(this.elbows.x - left, .23) * s,
        R: softLimit(this.elbows.y - right, .23) * s,
      },
      dragonPitch: this.dragonPitch?.x,
      dragonArms: this.dragonArms && {
        R: this.dragonArms.R.step(input.performance?.armRRot || 0, dt, s),
        L: this.dragonArms.L.step(-(input.performance?.armLRot || 0), dt, s),
      },
      tailAngles: this.tailChain.angles,
      tailSwishQ: this.tailSwishQ,
      tailSwishScale: Math.min(1.15, Math.max(0.0, 0.72 + 0.28 * s)),
    };
  }
}
