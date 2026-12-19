import { performances } from "./performances.js?v=11";

// AI-Chan Live2D Microkernel — Declarative Motion Clip Library & Character-Specific Preset Archetypes

function smoothstep(a, b, x) {
  const d = b - a;
  const denom = Math.abs(d) < 1e-5 ? (d >= 0 ? 1e-5 : -1e-5) : d;
  const t = Math.max(0, Math.min(1, (x - a) / denom));
  return t * t * (3 - 2 * t);
}

function windowPulse(t, start, peak1, peak2, end) {
  if (t <= start || t >= end) return 0;
  if (t < peak1) return smoothstep(start, peak1, t);
  if (t <= peak2) return 1;
  return 1 - smoothstep(peak2, end, t);
}

export const MOTION_ARCHETYPES = {
  ...performances,
  airplane_shy: {
    duration: 4.2,
    onStart(bio) {
      bio.earLSpring.impulse(-7, -5);
      bio.earRSpring.impulse(7, -5);
      bio.bodySpring.impulse(-1.4, -1.8);
    },
    eval(t) {
      const env = windowPulse(t, 0.0, 0.5, 3.45, 4.2);
      const fidget = Math.sin(t * 3.6) * 0.14;
      const peekBack = smoothstep(1.8, 2.6, t);
      return {
        weight: env,
        angleX: (-0.38 * (1 - peekBack * 0.75) + fidget * 0.45) * env,
        angleY: -0.34 * env,
        angleZ: (-0.26 + fidget) * env,
        bodyPosX: (-0.24 * (1 - peekBack * 0.5) + fidget * 0.35) * env,
        bodyPosY: -0.22 * env,
        gazeX: (-0.42 * (1 - peekBack) + 0.08 * peekBack) * env,
        gazeY: (-0.22 * (1 - peekBack) + 0.14 * peekBack) * env,
        bodyY: -8 * env,
        armRRot: -0.18 * env + fidget * 0.16 * env,
        armLRot: 0.18 * env - fidget * 0.16 * env,
        eyeLOpenMul: 1 - .28 * env,
        eyeROpenMul: 1 - .28 * env,
        eyeSmileAdd: 0.38 * env,
        mouthOpenAdd: 0.03 * env,
        mouthFormAdd: 0.15 * env,
        blushAdd: 0.88 * env,
        earFlatAdd: 0.92 * env,
        starBurst: 0.25 * env,
      };
    },
  },

  tail_dance: {
    duration: 4.0,
    onStart(bio) {
      bio.triggerTailWag();
      bio.triggerEarTwitch("both");
      bio.hipSpring.impulse(2.4, 0);
    },
    eval(t) {
      const env = windowPulse(t, 0.0, 0.45, 3.35, 4.0);
      const beat = Math.sin(t * Math.PI * 1.6);
      const bounce = 0.5 - 0.5 * Math.cos(t * Math.PI * 3.2);
      const laughClose = windowPulse(t, 1.6, 1.85, 2.45, 2.75);
      return {
        weight: env,
        angleX: beat * 0.42 * env,
        angleY: (bounce * 0.20 - 0.05) * env,
        angleZ: beat * 0.48 * env,
        bodyPosX: beat * 0.42 * env,
        bodyPosY: (bounce * 0.22 - 0.06) * env,
        gazeX: beat * 0.18 * env,
        gazeY: 0.08 * env,
        bodyY: bounce * 11 * env,
        // Take turns catching the tail's weight instead of mirroring
        // the same arm arc twice per bounce.
        armRRot: (0.20 + bounce * 0.16 - 0.21 * beat) * env,
        armLRot: (-0.20 - bounce * 0.16 - 0.21 * beat) * env,
        eyeLOpenMul: 1 - laughClose,
        eyeROpenMul: 1 - laughClose,
        eyeSmileAdd: (0.4 + 0.6 * laughClose) * env,
        mouthOpenAdd: (0.28 + 0.18 * bounce) * env,
        mouthFormAdd: 0.9 * env,
        blushAdd: 0.35 * env,
        earFlatAdd: -0.14 * bounce * env,
        starBurst: 0.95 * env,
      };
    },
  },

  tsundere_pout: {
    duration: 3.8,
    onStart(bio) {
      bio.tailChain.impulse(-7.5);
      bio.triggerEarTwitch("R");
      bio.bodySpring.impulse(2.0, 0.5);
    },
    eval(t) {
      const env = windowPulse(t, 0.0, 0.32, 3.2, 3.8);
      const glanceBack = smoothstep(2.0, 2.7, t);
      const tailFlick = Math.sin(t * 7.5) * 0.08;
      return {
        weight: env,
        angleX: (0.58 * (1 - glanceBack * 0.45)) * env,
        angleY: 0.12 * env,
        angleZ: (-0.32 + tailFlick) * env,
        bodyPosX: (0.36 * (1 - glanceBack * 0.35)) * env,
        bodyPosY: 0.08 * env,
        gazeX: (0.45 * (1 - glanceBack) - 0.28 * glanceBack) * env,
        gazeY: 0.04 * env,
        bodyY: 0,
        armRRot: 0.22 * env,
        armLRot: -0.22 * env,
        eyeLOpenMul: 1 - .08 * env,
        eyeROpenMul: 1 - .08 * env,
        browAngleAdd: -0.65 * env,
        mouthOpenAdd: 0,
        mouthFormAdd: -0.45 * env,
        poutAdd: 0.95 * env,
        blushAdd: 0.62 * env,
        earFlatAdd: 0.48 * env,
        starBurst: 0.18 * env,
      };
    },
  },

  starlight: {
    duration: 4.6,
    onStart(bio) {
      bio.triggerEarTwitch("both");
      bio.tailChain.impulse(6.5);
      bio.triggerCharmJingle();
    },
    eval(t) {
      const env = windowPulse(t, 0.0, 0.6, 3.8, 4.6);
      const orbit = (t / 4.6) * Math.PI * 2;
      return {
        weight: env,
        angleX: Math.sin(orbit) * 0.68 * env,
        angleY: Math.sin(orbit * 2 - 0.6) * 0.36 * env + 0.12 * env,
        angleZ: Math.sin(orbit) * 0.38 * env,
        bodyPosX: Math.sin(orbit - 0.22) * 0.52 * env,
        bodyPosY: Math.sin(orbit * 2 - 0.4) * 0.25 * env,
        gazeX: Math.sin(orbit + 0.35) * 0.32 * env,
        gazeY: Math.cos(orbit) * 0.16 * env,
        bodyY: (Math.sin(t * 2.2) * 14 + 10) * env,
        armRRot: (0.38 - 0.26 * Math.sin(orbit - .35)) * env,
        armLRot: (-0.38 - 0.26 * Math.sin(orbit - .35)) * env,
        eyeLOpenMul: 1 + .05 * env,
        eyeROpenMul: 1 + .05 * env,
        eyeSmileAdd: 0.25 * env,
        mouthOpenAdd: 0.10 * env,
        mouthFormAdd: 0.6 * env,
        blushAdd: 0.22 * env,
        earFlatAdd: -0.10 * env,
        starBurst: 1.5 * env,
      };
    },
  },

};

export class MotionPlayer {
  constructor() {
    this.clips = [];
    this.activeClip = null;
    this.elapsed = 0;
    this.prevBodyY = 0;
  }

  setClips(clipSpecs = []) {
    this.stop();
    this.clips = clipSpecs.map((spec) => {
      const arch = MOTION_ARCHETYPES[spec.archetype || spec.id];
      if (!arch) throw new Error(`Unknown motion: ${spec.archetype || spec.id}`);
      return {
        id: spec.id,
        label: spec.label,
        duration: arch.duration,
        onStart: arch.onStart,
        eval: arch.eval,
      };
    });
  }

  play(clipId, bio) {
    const clip = this.clips.find((c) => c.id === clipId);
    if (!clip) return;
    // A newly configured rig has no previous pose, even if this player
    // still remembers the last frame of a different model.
    const rig = bio?.presets;
    this.outgoing = rig && rig === this.rig && this.activeClip ? this.lastPose : null;
    this.rig = rig;
    this.lastPose = this.outgoing;
    this.activeClip = clip;
    this.elapsed = 0;
    if (!this.outgoing) this.prevBodyY = 0;
    if (clip.onStart) clip.onStart(bio);
  }

  stop() {
    this.rig = this.lastPose = this.outgoing = null;
    this.activeClip = null;
    this.elapsed = 0;
    this.prevBodyY = 0;
  }

  get isPlaying() {
    return this.activeClip !== null;
  }

  step(dt) {
    if (!this.activeClip) return null;
    this.elapsed += dt;
    if (this.elapsed >= this.activeClip.duration) {
      this.stop();
      return null;
    }
    const pose = this.activeClip.eval(this.elapsed);
    if (this.outgoing) {
      // Crossfade only the authored offsets. A missing eyelid multiplier
      // means fully open. No restart of the secondary-motion integrators.
      const mix = smoothstep(0, .38, this.elapsed);
      for (const key of new Set([...Object.keys(this.outgoing), ...Object.keys(pose)])) {
        const neutral = key === "eyeLOpenMul" || key === "eyeROpenMul" ? 1 : 0;
        pose[key] = (1 - mix) * (this.outgoing[key] ?? neutral) + mix * (pose[key] ?? neutral);
      }
      if (mix >= 1) this.outgoing = null;
    }
    this.lastPose = pose;
    const curY = pose.bodyY || 0;
    const velY = (curY - this.prevBodyY) / Math.max(dt, 0.001);
    this.prevBodyY = curY;
    return {
      id: this.activeClip.id,
      progress: this.elapsed / this.activeClip.duration,
      clipBodyVelY: velY,
      ...pose,
    };
  }
}
