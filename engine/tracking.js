// AI-Chan Live2D Microkernel — 6-DOF MediaPipe Webcam Face + 3D Body Translation Tracking & Formant Lip-Sync

const MP_VISION_URL = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs";
const MP_WASM_ROOT = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm";
const MP_MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

export class FaceAndAudioTracker {
  constructor() {
    this.camActive = false;
    this.camLoading = false;
    this.video = null;
    this.stream = null;
    this.landmarker = null;
    this.lastVideoTime = -1;

    this.hasOrigin = false;
    this.originX = 0;
    this.originY = 0;
    this.originZ = -45;

    this.faceData = {
      detected: false,
      yaw: 0,
      pitch: 0,
      roll: 0,
      posX: 0,
      posY: 0,
      posZ: 0,
      eyeLOpen: 1,
      eyeROpen: 1,
      eyeSquint: 0,
      gazeX: 0,
      gazeY: 0,
      browY: 0,
      browAngle: 0,
      mouthOpen: 0,
      mouthSmile: 0.4,
      cheekPuff: 0,
    };

    this.micActive = false;
    this.micStream = null;
    this.audioCtx = null;
    this.analyser = null;
    this.freqBuf = null;
    this.audioOpen = 0;
  }

  async startCamera(videoEl) {
    if (this.camActive || this.camLoading) return;
    this.camLoading = true;
    try {
      if (!this.landmarker) {
        const vision = await import(MP_VISION_URL);
        const fileset = await vision.FilesetResolver.forVisionTasks(MP_WASM_ROOT);
        this.landmarker = await vision.FaceLandmarker.createFromOptions(fileset, {
          baseOptions: {
            modelAssetPath: MP_MODEL_URL,
            delegate: "GPU",
          },
          outputFaceBlendshapes: true,
          outputFacialTransformationMatrixes: true,
          runningMode: "VIDEO",
          numFaces: 1,
        });
      }
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" },
        audio: false,
      });
      this.video = videoEl;
      this.video.srcObject = this.stream;
      await this.video.play();
      this.hasOrigin = false;
      this.camActive = true;
    } finally {
      this.camLoading = false;
    }
  }

  stopCamera() {
    this.camActive = false;
    this.hasOrigin = false;
    this.faceData.detected = false;
    if (this.stream) {
      for (const t of this.stream.getTracks()) t.stop();
      this.stream = null;
    }
    if (this.video) {
      this.video.srcObject = null;
    }
  }

  recenterOrigin() {
    this.hasOrigin = false;
  }

  pollFace(dt = 0.016) {
    if (!this.camActive || !this.landmarker || !this.video || this.video.readyState < 2) {
      this.faceData.detected = false;
      return this.faceData;
    }
    if (this.video.currentTime === this.lastVideoTime) {
      return this.faceData;
    }
    this.lastVideoTime = this.video.currentTime;

    const res = this.landmarker.detectForVideo(this.video, performance.now());
    if (!res.faceBlendshapes || res.faceBlendshapes.length === 0) {
      this.faceData.detected = false;
      return this.faceData;
    }

    this.faceData.detected = true;
    const shapes = {};
    for (const c of res.faceBlendshapes[0].categories) {
      shapes[c.categoryName] = c.score;
    }

    if (res.facialTransformationMatrixes && res.facialTransformationMatrixes.length > 0) {
      const m = res.facialTransformationMatrixes[0].data;
      const yaw = Math.atan2(m[8], m[10]);
      const pitch = Math.atan2(-m[9], Math.hypot(m[8], m[10]));
      const roll = Math.atan2(m[1], m[5]);
      this.faceData.yaw = Math.max(-1, Math.min(1, -yaw * 2.15));
      this.faceData.pitch = Math.max(-1, Math.min(1, pitch * 2.35));
      this.faceData.roll = Math.max(-1, Math.min(1, -roll * 1.95));

      const tx = m[12];
      const ty = m[13];
      const tz = m[14];
      if (!this.hasOrigin) {
        this.originX = tx;
        this.originY = ty;
        this.originZ = tz;
        this.hasOrigin = true;
      } else {
        const drift = 1 - Math.exp(-0.12 * Math.min(0.1, dt));
        this.originX += (tx - this.originX) * drift;
        this.originY += (ty - this.originY) * drift;
        this.originZ += (tz - this.originZ) * drift;
      }
      this.faceData.posX = Math.max(-1.15, Math.min(1.15, -(tx - this.originX) / 11.5));
      this.faceData.posY = Math.max(-1.0, Math.min(1.0, (ty - this.originY) / 8.5));
      this.faceData.posZ = Math.max(-1.0, Math.min(1.0, (tz - this.originZ) / 14.0));
    }

    const blinkUserRight = shapes.eyeBlinkRight || 0;
    const blinkUserLeft = shapes.eyeBlinkLeft || 0;
    const wideRight = shapes.eyeWideRight || 0;
    const wideLeft = shapes.eyeWideLeft || 0;
    this.faceData.eyeLOpen = Math.max(0, Math.min(1.18, 1.04 - blinkUserRight * 1.32 + wideRight * 0.25));
    this.faceData.eyeROpen = Math.max(0, Math.min(1.18, 1.04 - blinkUserLeft * 1.32 + wideLeft * 0.25));
    this.faceData.eyeSquint = Math.min(1, ((shapes.eyeSquintLeft || 0) + (shapes.eyeSquintRight || 0)) * 0.65);

    const lookHoriz =
      ((shapes.eyeLookOutLeft || 0) - (shapes.eyeLookInLeft || 0) +
        (shapes.eyeLookInRight || 0) - (shapes.eyeLookOutRight || 0)) * 0.85;
    const lookVert =
      ((shapes.eyeLookUpLeft || 0) + (shapes.eyeLookUpRight || 0) -
        (shapes.eyeLookDownLeft || 0) - (shapes.eyeLookDownRight || 0)) * 0.85;
    this.faceData.gazeX = Math.max(-1, Math.min(1, -lookHoriz));
    this.faceData.gazeY = Math.max(-1, Math.min(1, lookVert));

    const browUp = (shapes.browInnerUp || 0) * 0.65 + ((shapes.browOuterUpLeft || 0) + (shapes.browOuterUpRight || 0)) * 0.35;
    const browDn = ((shapes.browDownLeft || 0) + (shapes.browDownRight || 0)) * 0.55;
    this.faceData.browY = Math.max(-0.8, Math.min(0.9, (browUp - browDn) * 1.35));
    this.faceData.browAngle = Math.max(-0.9, Math.min(0.9, ((shapes.browInnerUp || 0) - browDn) * 1.1));
    this.faceData.cheekPuff = Math.max(0, Math.min(1, ((shapes.cheekPuff || 0) - 0.04) * 1.8));

    this.faceData.mouthOpen = Math.max(0, Math.min(1, ((shapes.jawOpen || 0) - 0.03) * 1.65));
    const smileScore = ((shapes.mouthSmileLeft || 0) + (shapes.mouthSmileRight || 0)) * 0.5;
    const frownScore = ((shapes.mouthFrownLeft || 0) + (shapes.mouthFrownRight || 0)) * 0.5;
    this.faceData.mouthSmile = Math.max(-1, Math.min(1, (smileScore - frownScore) * 1.6));

    return this.faceData;
  }

  async toggleMic() {
    if (this.micActive) {
      this.stopMic();
      return false;
    }
    this.micStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
    this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const src = this.audioCtx.createMediaStreamSource(this.micStream);
    this.analyser = this.audioCtx.createAnalyser();
    this.analyser.fftSize = 512;
    this.analyser.smoothingTimeConstant = 0.52;
    src.connect(this.analyser);
    this.freqBuf = new Uint8Array(this.analyser.frequencyBinCount);
    this.micActive = true;
    return true;
  }

  stopMic() {
    this.micActive = false;
    this.audioOpen = 0;
    if (this.micStream) {
      for (const t of this.micStream.getTracks()) t.stop();
      this.micStream = null;
    }
    if (this.audioCtx) {
      this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
  }

  pollAudio(dt) {
    if (!this.micActive || !this.analyser || !this.freqBuf) {
      this.audioOpen = 0;
      return 0;
    }
    this.analyser.getByteFrequencyData(this.freqBuf);
    let sum = 0;
    let count = 0;
    for (let i = 3; i <= 36 && i < this.freqBuf.length; i++) {
      sum += this.freqBuf[i];
      count++;
    }
    const avg = count > 0 ? sum / count / 255 : 0;
    const target = Math.max(0, Math.min(1, (avg - 0.075) * 2.55));
    const rate = target > this.audioOpen ? 28 : 11;
    this.audioOpen += (target - this.audioOpen) * (1 - Math.exp(-rate * dt));
    return this.audioOpen;
  }
}
