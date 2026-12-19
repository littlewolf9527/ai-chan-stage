// AI-Chan Live2D Microkernel — Declarative WebGL2 2.5D Deformable Mesh & Multi-Pendulum Renderer

import { dragonTail, drawDragonArm } from "./dragon.js?v=8";
import { foxBell, foxArmPhase } from "./fox.js?v=7";
import { projectHead } from "./head.js?v=9";
import { chart, lipPoint, mouthFrame } from "./lips.js?v=1";

const unit = value => Math.max(0, Math.min(1, value));

const VS_SRC = `#version 300 es
precision highp float;
layout(location = 0) in vec2 a_pos;
layout(location = 1) in vec2 a_uv;
layout(location = 2) in vec4 a_color;
layout(location = 3) in vec2 a_smileUV;

uniform vec2 u_viewSize;
uniform vec2 u_camCenter;
uniform float u_camScale;

out vec2 v_uv;
out vec4 v_color;
out vec2 v_worldPos;
out vec2 v_smileUV;

void main() {
  vec2 p = (a_pos - u_camCenter) * u_camScale;
  vec2 ndc = vec2(p.x / (u_viewSize.x * 0.5), -p.y / (u_viewSize.y * 0.5));
  gl_Position = vec4(ndc, 0.0, 1.0);
  v_uv = a_uv;
  v_color = a_color;
  v_worldPos = a_pos;
  v_smileUV = a_smileUV;
}
`;

const FS_SRC = `#version 300 es
precision highp float;
in vec2 v_uv;
in vec4 v_color;
in vec2 v_worldPos;
in vec2 v_smileUV;
uniform float u_lashBlend;
uniform vec4 u_lashColor;

uniform sampler2D u_tex;
uniform int u_useTex;
uniform float u_alphaDiscard;

uniform int u_useSoftMask;
uniform sampler2D u_maskTex;
uniform vec2 u_maskOrigin;
uniform vec2 u_maskAxisU;
uniform vec2 u_maskAxisV;
uniform float u_maskAxisULen2;
uniform float u_maskAxisVLen2;
uniform float u_maskArchNorm;
uniform vec4 u_irisUV;
uniform float u_lidTilt;
uniform vec2 u_glintOffset;
uniform float u_lidShade;
uniform float u_glintSize;
uniform vec3 u_reflection; // UV-plane offset and strength; native textures already have highlights.

out vec4 outColor;

void main() {
  vec4 col;
  if (u_useTex == 1) {
    vec4 base = texture(u_tex, v_uv);
    col = vec4(base.rgb * v_color.rgb * v_color.a, base.a * v_color.a);
  } else {
    col = vec4(v_color.rgb * v_color.a, v_color.a);
  }

  if (u_useSoftMask == 3) {
    // Both paintings live on one lid. Mix premultiplied ink once so
    // the overlapping strokes cannot leave a dark seam or double edge.
    vec4 closed = texture(u_maskTex, v_smileUV);
    // The tips sweep in different directions. Shorten their overlap
    // while preserving the continuous weight of the central stroke.
    float edge = min(v_smileUV.x, 1.0 - v_smileUV.x);
    float tip = smoothstep(.355, .50, u_lashBlend);
    float ink = mix(tip, u_lashBlend, smoothstep(.30, .47, edge));
    col = mix(col, vec4(closed.rgb * u_lashColor.rgb, closed.a) * u_lashColor.a, ink);
  }
  if (u_useSoftMask == 2) {
    // The iris lives in socket space. Evaluate both textures in a single
    // fragment to make clipping exact, even on a rolled or foreshortened eye.
    vec2 uv = v_uv * u_irisUV.zw + u_irisUV.xy;
    uv.y += u_maskArchNorm * sin(v_uv.x * 3.14159265) + u_lidTilt * (v_uv.x - .5);
    // The socket is wider than the iris. CLAMP_TO_EDGE otherwise repeats
    // the nontransparent rim of tightly cropped irises across the sclera.
    vec2 border = min(uv, 1.0 - uv);
    vec2 coverage = smoothstep(vec2(0.0), max(fwidth(uv), vec2(1e-5)), border);
    vec4 iris = texture(u_maskTex, uv) * (coverage.x * coverage.y);
    // The upper lid casts a cool shadow in socket space even when the iris looks up.
    float shade = u_lidShade * (1.0 - smoothstep(.41,.66,v_uv.y));
    iris.rgb *= vec3(1.0) - shade * vec3(.96,1.0,.73);
    // Corneal reflections travel more slowly than the pupil. Keep all
    // four inside both painted masks, even on yaw and partial closure.
    vec2 p = (uv - .5) * vec2(49.5,56.0);
    float mainLight = 1.0-smoothstep(.79,1.0,length((p-u_reflection.xy-u_glintOffset)/(vec2(4.4,5.2)*u_glintSize)));
    float glass = .33*(1.0-smoothstep(.62,1.0,length((p-vec2(9.6,-9.6)-u_glintOffset*.87)/vec2(3.6,2.8))));
    float leftEdge = .95*(1.0-smoothstep(.71,1.0,length((p-vec2(-17.4,6.4)-u_glintOffset*.62)/(vec2(2.6,2.4)*u_glintSize))));
    float rightEdge = .8*(1.0-smoothstep(.71,1.0,length((p-vec2(17.4,6.0)-u_glintOffset*.62)/(vec2(2.25,2.1)*u_glintSize))));
    iris.rgb = mix(iris.rgb,vec3(iris.a),u_reflection.z * max(max(mainLight,glass),max(leftEdge,rightEdge)));
    col = vec4(col.rgb * (1.0 - iris.a) + iris.rgb * col.a, col.a);
  }
  if (u_useSoftMask == 1) {
    vec2 rel = v_worldPos - u_maskOrigin;
    float mu = dot(rel, u_maskAxisU) / max(1e-4, u_maskAxisULen2);
    float mv = dot(rel, u_maskAxisV) / max(1e-4, u_maskAxisVLen2);
    mv -= u_maskArchNorm * sin(clamp(mu, 0.0, 1.0) * 3.14159265);
    float inBox = step(0.0, mu) * step(mu, 1.0) * step(0.0, mv) * step(mv, 1.0);
    float maskA = texture(u_maskTex, clamp(vec2(mu, mv), 0.0, 1.0)).a * inBox;
    col *= maskA;
  }

  if (col.a < u_alphaDiscard) discard;
  outColor = col;
}
`;

function compileShader(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    throw new Error("Shader compile error: " + gl.getShaderInfoLog(sh));
  }
  return sh;
}

function smoothstep(a, b, x) {
  const d = b - a;
  const denom = Math.abs(d) < 1e-5 ? (d >= 0 ? 1e-5 : -1e-5) : d;
  const t = Math.max(0, Math.min(1, (x - a) / denom));
  return t * t * (3 - 2 * t);
}

// Both ink profiles run from temple to nose. Use the same coordinates
// to bind the texture at load time and to place its mesh during closure.
function smilePoint(plate, side, x, inkY, column, painted = 1) {
  const u = (x - plate.x) / plate.w;
  const t = unit(((side === "R" ? u : 1 - u) - .085) / .884);
  const v = plate.inkAxis[column] + inkY / plate.h;
  // Let the relaxed lid form a smooth arc. Bring in the fine painted
  // lash tips with their own texture, never as kinks in the open one.
  const arc = .444 + .19 * (2 * t - 1) ** 2;
  const row = v + (1 - painted) * (arc - plate.inkAxis[column]);
  const y = plate.y + row * plate.h + plate.outerDrop * (1 - t) - plate.bend * Math.sin(Math.PI * t);
  return [u, v, y];
}

function rot2D(dx, dy, rad) {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return [dx * c - dy * s, dx * s + dy * c];
}

function rotAround(wx, wy, px, py, rad) {
  const [rx, ry] = rot2D(wx - px, wy - py, rad);
  return [px + rx, py + ry];
}

function evalPolyHorner(coeffs, v) {
  if (!coeffs || coeffs.length === 0) return 0.5;
  let acc = coeffs[0];
  for (let i = 1; i < coeffs.length; i++) {
    acc = acc * v + coeffs[i];
  }
  return acc;
}

export class CharacterRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext("webgl2", {
      alpha: true,
      premultipliedAlpha: true,
      stencil: true,
      antialias: true,
    });
    if (!gl) throw new Error("浏览器不支持 WebGL2");
    this.gl = gl;

    const vs = compileShader(gl, gl.VERTEX_SHADER, VS_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FS_SRC);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error("Program link error: " + gl.getProgramInfoLog(prog));
    }
    this.prog = prog;
    this.uViewSize = gl.getUniformLocation(prog, "u_viewSize");
    this.uCamCenter = gl.getUniformLocation(prog, "u_camCenter");
    this.uCamScale = gl.getUniformLocation(prog, "u_camScale");
    this.uTex = gl.getUniformLocation(prog, "u_tex");
    this.uUseTex = gl.getUniformLocation(prog, "u_useTex");
    this.uAlphaDiscard = gl.getUniformLocation(prog, "u_alphaDiscard");

    this.uUseSoftMask = gl.getUniformLocation(prog, "u_useSoftMask");
    this.uIrisUV = gl.getUniformLocation(prog, "u_irisUV");
    this.uReflection = gl.getUniformLocation(prog, "u_reflection");
    this.uGlintSize = gl.getUniformLocation(prog, "u_glintSize");
    this.uLidShade = gl.getUniformLocation(prog, "u_lidShade");
    this.uGlintOffset = gl.getUniformLocation(prog,"u_glintOffset");
    this.uLidTilt = gl.getUniformLocation(prog, "u_lidTilt");
    this.uLashBlend = gl.getUniformLocation(prog, "u_lashBlend");
    this.uLashColor = gl.getUniformLocation(prog, "u_lashColor");
    this.uMaskTex = gl.getUniformLocation(prog, "u_maskTex");
    this.uMaskOrigin = gl.getUniformLocation(prog, "u_maskOrigin");
    this.uMaskAxisU = gl.getUniformLocation(prog, "u_maskAxisU");
    this.uMaskAxisV = gl.getUniformLocation(prog, "u_maskAxisV");
    this.uMaskAxisULen2 = gl.getUniformLocation(prog, "u_maskAxisULen2");
    this.uMaskAxisVLen2 = gl.getUniformLocation(prog, "u_maskAxisVLen2");
    this.uMaskArchNorm = gl.getUniformLocation(prog, "u_maskArchNorm");

    this.charDef = null;
    this.charId = null;
    this.textures = {};
    this.meshes = {};
    this.ready = false;
    this._loadToken = 0;

    this.cameraMode = "full";
    this.hairStyle = "long";
    this.camCenter = [945, 1285];
    this.camTargetCenter = [945, 1285];
    this.zoomMul = 1.0;
    this.showWireframe = false;

    this.dynVao = gl.createVertexArray();
    this.dynVbo = gl.createBuffer();
    this.dynIbo = gl.createBuffer();
    gl.bindVertexArray(this.dynVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.dynVbo);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 32, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 32, 8);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, 16);
    gl.bindVertexArray(null);

    this.wireCaptures = [];
    this.lashVertices = {};
  }

  _disposeCharacterGL() {
    const gl = this.gl;
    for (const obj of Object.values(this.textures)) {
      if (obj && obj.tex) gl.deleteTexture(obj.tex);
    }
    for (const m of Object.values(this.meshes)) {
      if (!m) continue;
      if (m.vao) gl.deleteVertexArray(m.vao);
      if (m.vbo) gl.deleteBuffer(m.vbo);
      if (m.ibo) gl.deleteBuffer(m.ibo);
      if (m.smileUV) gl.deleteBuffer(m.smileUV);
      if (m.wbo) gl.deleteBuffer(m.wbo);
    }
    this.textures = {};
    this.meshes = {};
  }

  setCameraMode(mode, snap = false) {
    this.cameraMode = mode;
    const cam = this.charDef?.camera || {};
    const fullC = cam.fullCenter || [945, 1285];
    const bustC = cam.bustCenter || [940, 495];
    const next = mode === "bust" ? [...bustC] : [...fullC];
    this.camTargetCenter = next;
    if (snap) this.camCenter = [...next];
  }

  getTargetWorldH() {
    const cam = this.charDef?.camera || {};
    const bust = this.cameraMode === "bust";
    const h = bust ? (cam.bustWorldH || 980) : (cam.fullWorldH || 2580);
    // Keep headroom for the spring-driven tuft even at the top of a bounce.
    // Use its rest bounds so the camera never pumps with the animation.
    const top = this.charDef?.parts?.ahoge?.y;
    const cy = (bust ? cam.bustCenter : cam.fullCenter)?.[1];
    const clearance = top == null || cy == null ? 0 : 2 * (cy - top + (bust ? 78 : 102));
    // The full-body camera also has to fit the extended hands and wings
    // in portrait captures. A close-up only needs to fit the head.
    const w = bust ? (cam.bustWorldW ?? 640) : (cam.fullWorldW ?? 1970);
    return Math.max(h, clearance, w * this.canvas.clientHeight / Math.max(1, this.canvas.clientWidth));
  }

  worldPerPixel(cssHeight) {
    return this.getTargetWorldH() / (Math.max(1, cssHeight) * this.zoomMul * (this.depthScale ?? 1));
  }

  setHairStyle(style) {
    this.hairStyle = style || "long";
  }

  async loadCharacter(charId, onProgress, variant = null) {
    const gl = this.gl;
    const token = ++this._loadToken;
    this.ready = false;

    const bust = Date.now();
    const baseDir = `./characters/${charId}`;
    const edition = (charId === "gpt" && ["native", "sunburst"].includes(variant)) ||
      (variant === "round" && ["gpt", "deepseek", "qwen", "glm", "kimi"].includes(charId));
    const manifest = edition ? variant + ".json" : "character.json";
    const resp = await fetch(`${baseDir}/${manifest}?v=${bust}`);
    if (!resp.ok) throw new Error(`无法加载角色卡带: ${charId}/${manifest}`);
    const charDef = await resp.json();
    if (token !== this._loadToken) return null;

    const parts = charDef.parts || {};
    const keys = Object.keys(parts);
    const anisoExt =
      gl.getExtension("EXT_texture_filter_anisotropic") ||
      gl.getExtension("WEBKIT_EXT_texture_filter_anisotropic");
    const maxAniso = anisoExt ? Math.min(8, gl.getParameter(anisoExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) : 1;
    let loaded = 0;

    const nextTextures = {};
    await Promise.all(
      keys.map(
        (name) =>
          new Promise((resolve, reject) => {
            const entry = parts[name];
            const img = new Image();
            img.onload = () => {
              if (token !== this._loadToken) {
                resolve();
                return;
              }
              const tex = gl.createTexture();
              gl.bindTexture(gl.TEXTURE_2D, tex);
              gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
              gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
              gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
              gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
              gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
              gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
              gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
              if (anisoExt && maxAniso > 1) {
                gl.texParameterf(gl.TEXTURE_2D, anisoExt.TEXTURE_MAX_ANISOTROPY_EXT, maxAniso);
              }
              gl.generateMipmap(gl.TEXTURE_2D);
              nextTextures[name] = { tex, entry };
              loaded++;
              if (onProgress) onProgress(loaded, keys.length);
              resolve();
            };
            img.onerror = () => reject(new Error(`加载图层失败: ${baseDir}/${entry.file}`));
            img.src = `${baseDir}/${entry.file}?v=${bust}`;
          })
      )
    );

    if (token !== this._loadToken) {
      for (const obj of Object.values(nextTextures)) {
        if (obj && obj.tex) gl.deleteTexture(obj.tex);
      }
      return null;
    }

    this._disposeCharacterGL();
    this.charId = charId;
    this.charDef = charDef;
    this.outfit = charDef.outfits?.[0].id;
    this.lashVertices = {};
    this.armPose = "free";
    this.bookReach = null;
    this.textures = nextTextures;
    this._initMeshesForCharacter(charDef);
    this.setCameraMode(this.cameraMode, true);
    this.ready = true;
    return charDef;
  }

  _makeGridMesh(key, cols, rows) {
    if (this.meshes[key]) return;
    const gl = this.gl;
    const vertCount = (cols + 1) * (rows + 1);
    const data = new Float32Array(vertCount * 8);
    let ptr = 0;
    for (let r = 0; r <= rows; r++) {
      const v = r / rows;
      for (let c = 0; c <= cols; c++) {
        const u = c / cols;
        data[ptr + 2] = u;
        data[ptr + 3] = v;
        data[ptr + 4] = 1;
        data[ptr + 5] = 1;
        data[ptr + 6] = 1;
        data[ptr + 7] = 1;
        ptr += 8;
      }
    }

    const triIndices = [];
    const wireIndices = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i0 = r * (cols + 1) + c;
        const i1 = i0 + 1;
        const i2 = i0 + (cols + 1);
        const i3 = i2 + 1;
        triIndices.push(i0, i2, i1, i1, i2, i3);
        wireIndices.push(i0, i1, i0, i2, i1, i2, i1, i3, i2, i3);
      }
    }

    const vao = gl.createVertexArray();
    const vbo = gl.createBuffer();
    const ibo = gl.createBuffer();
    const wbo = gl.createBuffer();

    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);

    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 32, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 32, 8);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, 16);

    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(triIndices), gl.STATIC_DRAW);
    gl.bindVertexArray(null);

    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, wbo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(wireIndices), gl.STATIC_DRAW);

    this.meshes[key] = {
      cols,
      rows,
      data,
      vao,
      vbo,
      ibo,
      wbo,
      triCount: triIndices.length,
      wireCount: wireIndices.length,
    };
  }

  _initSmileUV(side, cfg) {
    const gl = this.gl;
    const m = this.meshes["lash_" + side];
    const plate = this.textures["lash_smile_" + side].entry;
    const lash = this.textures["lash_open_" + side].entry;
    const iris = this.textures[cfg["iris" + side]].entry;
    const profile = cfg.lashProfiles[side];
    const uv = new Float32Array((m.cols + 1) * (m.rows + 1) * 2);
    let ptr = 0;
    for (let r = 0; r <= m.rows; r++) {
      for (let c = 0; c <= m.cols; c++) {
        const x = lash.x + lash.w * c / m.cols;
        const y = lash.y + lash.h * r / m.rows;
        const column = side === "R" ? c : m.cols - c;
        const [u, v] = smilePoint(plate, side, x, y - iris.y - iris.h * .5 - profile[column], column);
        uv[ptr++] = u;
        uv[ptr++] = v;
      }
    }
    m.smileUV = gl.createBuffer();
    gl.bindVertexArray(m.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, m.smileUV);
    gl.bufferData(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
  }

  _initMeshesForCharacter(charDef) {
    // Core face stack meshes
    this._makeGridMesh("face_base", 32, 36);
    this._makeGridMesh("nose", 6, 6);
    this._makeGridMesh("sclera_R", 10, 8);
    this._makeGridMesh("sclera_L", 10, 8);
    this._makeGridMesh("lower_lid_R", 10, 3);
    this._makeGridMesh("lower_lid_L", 10, 3);
    const face = charDef.layers.find(l => l.type === "face_stack");
    for (const side of ["R", "L"]) {
      this._makeGridMesh("lash_" + side, face?.portrait ? 32 : 16, face?.eyes?.closure ? 18 : 5);
      if (charDef.parts["lash_smile_" + side]?.inkAxis) this._initSmileUV(side, face.eyes);
    }
    this._makeGridMesh("mouth_open", 12, 8);
    this._makeGridMesh("mouth_sprite", 14, 6);

    for (const layer of charDef.layers || []) {
      if (layer.type === "face_stack") continue;
      const mKey = layer.mesh || layer.tex;
      if (!mKey) continue;
      const [cols, rows] = layer.grid || this._defaultGridForType(layer.type);
      this._makeGridMesh(mKey, cols, rows);
      if (layer.handTex) this._makeGridMesh(layer.handTex, 12, 26);
    }
  }

  _defaultGridForType(type) {
    switch (type) {
      case "floating_fx": return [2, 2];
      case "back_curtain": return [24, 34];
      case "whip_tail": return [14, 38];
      case "cloth_pendulum": return [12, 28];
      case "torso_dome": return [28, 48];
      case "bell_arm": return [18, 28];
      case "torso_overlay": return [14, 16];
      case "articulated_wing": return [16, 16];
      case "soft_ear": return [16, 16];
      case "head_accessory": return [14, 14];
      case "dangling_charm": return [6, 14];
      case "sidelock_pendulum": return [10, 28];
      case "front_braid": return [10, 30];
      case "front_bangs": return [22, 18];
      case "eyebrow": return [10, 3];
      case "ahoge_spring": return [8, 14];
      default: return [12, 12];
    }
  }

  _headProjection(state) {
    const sk = this.charDef.skeleton;
    const [x, y] = sk.headPivot;
    const [bx, by] = this._bodyTransform(x, y, state, .08);
    return projectHead(sk.headTurn ?? sk.foxHead, state, bx - x, by - y);
  }

  _headTransform(wx, wy, state, depthZ = 0.0, surface = 'skin') {
    const sk = this.charDef.skeleton;
    if (sk.headTurn || sk.foxHead) return (this._projectHead ?? this._headProjection(state))(wx, wy, surface);
    const hpx = sk.headPivot[0];
    const hpy = sk.headPivot[1];
    const [neckBaseX, neckBaseY] = this._bodyTransform(hpx, hpy, state, 0.08);
    let lx = wx - hpx;
    let ly = wy - hpy;

    const yaw = state.angleX;
    const pitch = state.angleY;
    const roll = state.angleZ * 0.24 + state.bodyZ * 0.065;

    const sideFactor = 1.0 - yaw * (lx / 380.0) * 0.125;
    lx = lx * sideFactor + yaw * (24.5 + depthZ * 32.5);
    ly = ly * (1.0 - Math.abs(pitch) * 0.036) - pitch * (18.5 + depthZ * 22.5) + lx * lx * 0.00016 * pitch;

    const [rx, ry] = rot2D(lx, ly, roll);
    return [neckBaseX + rx, neckBaseY + ry];
  }

  _bodyTransform(wx, wy, state, torsoZ = 0.0) {
    const sk = this.charDef.skeleton;
    const hipX0 = sk.hipPivotX;
    const groundY = sk.footGroundY;
    const kneeY = sk.kneeAnchorY ?? 1180.0;
    const waistY = sk.waistPivotY ?? 1085.0;
    const chestTopY = sk.chestTopY ?? 540.0;
    const shoulderBotY = sk.shoulderBotY ?? 820.0;
    const shoulderTopY = sk.shoulderTopY ?? 565.0;

    const grounded = sk.plantY != null;
    if (grounded && wy >= sk.plantY) return [wx, wy];
    const groundFade = smoothstep(sk.plantY ?? groundY, kneeY, wy);
    const hipSwayW = Math.pow(groundFade, 1.32);
    const upperW = smoothstep(waistY + 175.0, waistY - 185.0, wy);
    const chestW = smoothstep(waistY - 25.0, chestTopY, wy);
    const shoulderBand = smoothstep(shoulderBotY, shoulderTopY, wy);

    const breathDelta = state.breath - 0.5;
    const bodyY = state.bodyY || 0;

    const hipShiftX = (state.hipX * 22.0 + state.bodyX * 7.5) * hipSwayW * (1.0 - chestW * 0.35);
    const chestGlideX = state.bodyX * 26.5 * chestW;
    // A planted stance sinks a little when leaning. Looking up can lift
    // the chest but cannot stretch the legs. Keep intentional clip offsets.
    const settle = grounded ? Math.min(0, bodyY * 5) - 5 * state.bodyX ** 2 : bodyY * 10.5;
    const hipBounceY = ((state.bodyOffsetY || 0) + settle) * groundFade;

    let lx = (wx - hipX0) * (1.0 + breathDelta * 0.022 * chestW);
    let ly = (wy - waistY) - (breathDelta * 10.5 + (state.shoulderLift || 0) * 6.5) * chestW - bodyY * 6.5 * chestW;

    const shRoll = (state.shoulderRoll || 0) * 0.045 * shoulderBand;
    ly += (lx / 180.0) * shRoll * 28.0;

    if (grounded) torsoZ *= groundFade;
    if (torsoZ > 0.001) {
      const torsoSide = 1.0 - state.bodyX * (lx / 340.0) * (0.14 * torsoZ);
      lx = lx * torsoSide + state.bodyX * 26.0 * torsoZ;
      ly -= bodyY * 12.0 * torsoZ;
    }

    // A waist bow shortens the projected torso above the belt.
    ly += Math.max(0, waistY - wy) * (state.performance?.bow || 0) * .105 * upperW;
    const lean = (state.bodyZ * 0.088 + state.bodyX * 0.032) * upperW;
    const [rx, ry] = rot2D(lx, ly, lean);
    return [
      hipX0 + rx + hipShiftX + chestGlideX,
      waistY + ry - hipBounceY,
    ];
  }

  _armWorldTransform(localX, localY, sockX, sockY, origWy, weldRange, state) {
    const weldW = smoothstep(weldRange[0], weldRange[1], origWy);
    const torsoTilt = state.bodyZ * 0.088 + state.bodyX * 0.032 + (state.shoulderRoll || 0) * 0.022;
    const [sBx, sBy] = this._bodyTransform(sockX, sockY, state, 0.06);
    const [rTx, rTy] = rot2D(localX - sockX, localY - sockY, torsoTilt);
    const rigX = sBx + rTx;
    const rigY = sBy + rTy;
    if (weldW <= 0.001) return [rigX, rigY];
    const [bTx, bTy] = this._bodyTransform(localX, localY, state, 0.06);
    return [bTx * weldW + rigX * (1.0 - weldW), bTy * weldW + rigY * (1.0 - weldW)];
  }

  _drawMesh(meshKey, texName, vertexFn, alpha = 1.0, tint = [1, 1, 1], recordWire = true) {
    const gl = this.gl;
    const m = this.meshes[meshKey];
    const texObj = this.textures[texName];
    if (!m || !texObj) return;

    const e = texObj.entry;
    const d = m.data;
    let ptr = 0;
    for (let r = 0; r <= m.rows; r++) {
      const v = r / m.rows;
      for (let c = 0; c <= m.cols; c++) {
        const u = c / m.cols;
        const baseWx = e.x + u * e.w;
        const baseWy = e.y + v * e.h;
        const [x, y] = vertexFn(u, v, baseWx, baseWy, e);
        d[ptr] = x;
        d[ptr + 1] = y;
        const color = typeof tint === "function" ? tint(u, v, baseWx, baseWy) : tint;
        d[ptr + 4] = color[0];
        d[ptr + 5] = color[1];
        d[ptr + 6] = color[2];
        d[ptr + 7] = alpha * (color[3] ?? 1);
        ptr += 8;
      }
    }

    gl.bindVertexArray(m.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, m.vbo);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, d);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texObj.tex);
    gl.uniform1i(this.uTex, 0);
    gl.uniform1i(this.uUseTex, 1);

    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ibo);
    gl.drawElements(gl.TRIANGLES, m.triCount, gl.UNSIGNED_SHORT, 0);
    gl.bindVertexArray(null);

    if (this.showWireframe && recordWire) {
      this.wireCaptures.push(m);
    }
  }

  _drawDynamic(verts, indices, texName = null) {
    const gl = this.gl;
    gl.bindVertexArray(this.dynVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.dynVbo);
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STREAM_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.dynIbo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STREAM_DRAW);

    if (texName && this.textures[texName]) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.textures[texName].tex);
      gl.uniform1i(this.uTex, 0);
      gl.uniform1i(this.uUseTex, 1);
    } else {
      gl.uniform1i(this.uUseTex, 0);
    }

    gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
    gl.bindVertexArray(null);
  }

  _drawTailSpine(layer, state) {
    const texName = layer.tex || "tail";
    const mKey = layer.mesh || texName;
    if (!this.textures[texName] || !this.meshes[mKey]) return;

    const angles = state.tailAngles;
    const segCount = angles.length;
    const sq = state.tailSwishQ;
    const sScale = state.tailSwishScale ?? 1.0;
    const dirSign = layer.dirSign ?? 1.0;
    const q0 = sq ? sq[0] * sScale : 0;
    const q1 = sq ? sq[1] * sScale : 0;
    const q2 = sq ? sq[2] * sScale : 0;
    const q3 = sq ? sq[3] * sScale : 0;

    const qRoot = 0.65 * q0 + 0.35 * q1;
    const activeW = smoothstep(0.0, 0.32, -qRoot);
    const posRoot = (1.0 + 2.0 * qRoot) * dirSign;
    const rightFloatRoot = Math.max(0.0, qRoot);

    const idlePivot = layer.idleRoot || [1195, 1215];
    const wagCenter = layer.wagCenter || [940.0, 1165.0];
    const wagHalfSpan = layer.wagHalfSpan ?? 128.0;
    const [idleRootX, idleRootY] = this._bodyTransform(idlePivot[0], idlePivot[1], state, -0.15);
    let rootX = idleRootX;
    let rootY = idleRootY;
    if (activeW > 0.0001 || rightFloatRoot > 0.0001) {
      const clampedPos = Math.max(-1.10, Math.min(1.15, posRoot));
      const [wagRootX, wagRootY] = this._bodyTransform(wagCenter[0] + wagHalfSpan * clampedPos, wagCenter[1], state, -0.15);
      rootX = idleRootX * (1.0 - activeW) + wagRootX * activeW + rightFloatRoot * 26.0 * dirSign;
      rootY = idleRootY * (1.0 - activeW) + wagRootY * activeW - rightFloatRoot * 10.0;
    }

    const idleLen = layer.idleLen ?? 855.0;
    const activeLen = layer.activeLen ?? 1015.0;
    const idleWidth = layer.idleWidth ?? 338.0;
    const activeWidth = layer.activeWidth ?? 342.0;
    const totalLen = idleLen * (1.0 - activeW) + activeLen * activeW;
    const width = idleWidth * (1.0 - activeW) + activeWidth * activeW;

    const idleBaseTheta = (layer.idleBaseTheta ?? 0.34) + (state.performance?.finPitch || 0);
    const idleSinAmp = layer.idleSinAmp ?? 0.14;
    const idleSinFreq = layer.idleSinFreq ?? 2.5;
    const idlePowAmp = layer.idlePowAmp ?? -0.38;
    const idlePowExp = layer.idlePowExp ?? 1.8;
    const swishCoeffs = layer.swishCoeffs || [0.90, 0.58, 0.78];
    const upwardArc = layer.upwardArc === true;
    const maxStepIdle = layer.maxStepRad ?? 0.085;
    const rigidTipStartT = layer.rigidTipStartT ?? 1.0;
    const idleU = layer.idleCenterU ?? 0.44;
    const polyU = layer.centerUPoly || [3.4232, 2.33297, -12.92341, 7.28771, 0.11811, 0.18216];

    const rows = this.meshes[mKey].rows;
    const spineX = new Float32Array(rows + 1);
    const spineY = new Float32Array(rows + 1);
    const normX = new Float32Array(rows + 1);
    const normY = new Float32Array(rows + 1);
    const rowURef = new Float32Array(rows + 1);
    spineX[0] = rootX;
    spineY[0] = rootY;
    const stepLen = totalLen / rows;

    let prevTheta = 0;
    for (let r = 0; r <= rows; r++) {
      const t = r / rows;
      const tFlex = Math.min(t, rigidTipStartT);
      const rigidLockW = rigidTipStartT < 0.999 ? smoothstep(rigidTipStartT - 0.04, rigidTipStartT + 0.04, t) : 0.0;
      const fIdx = Math.min(segCount - 1.001, tFlex * (segCount - 1));
      const i0 = Math.floor(fIdx);
      const frac = fIdx - i0;
      const sFrac = frac * frac * (3 - 2 * frac);
      const chainAng = angles[i0] * (1 - sFrac) + angles[i0 + 1] * sFrac;

      const tipCurl = Math.sin(state.time * 2.45 - tFlex * 3.5) * 0.13 * tFlex * tFlex;
      const thetaIdle = idleBaseTheta + idleSinAmp * Math.sin(tFlex * idleSinFreq) + idlePowAmp * Math.pow(tFlex, idlePowExp) + chainAng * (layer.chainWeight ?? 1) + tipCurl;

      const u = 1.0 - tFlex;
      const qt = u * u * u * q0 + 3.0 * u * u * tFlex * q1 + 3.0 * u * tFlex * tFlex * q2 + tFlex * tFlex * tFlex * q3;
      const actT = smoothstep(0.0, 0.32, -qt);
      const rightFloatT = Math.max(0.0, qt);

      let theta = thetaIdle;
      if (actT > 0.0001 || rightFloatT > 0.0001) {
        const posT = (1.0 + 2.0 * qt) * dirSign;
        const rootOut = Math.pow(1.0 - Math.min(1.0, tFlex / 0.48), 1.2);
        const bellMid = Math.sin(Math.min(1.0, tFlex / 0.88) * Math.PI);
        const tipHook = Math.pow(Math.max(0.0, (tFlex - 0.50) / 0.50), 1.42);
        const deltaMag = swishCoeffs[0] * rootOut + swishCoeffs[1] * bellMid + swishCoeffs[2] * tipHook;
        if (upwardArc) {
          // Sweep across behind waist through theta = PI (straight UP behind opaque skirt)
          // from PI - deltaMag (UP-RIGHT) to PI + deltaMag (UP-LEFT)
          const thetaSwish = Math.PI - deltaMag * posT;
          const thetaRightFloat = thetaIdle - rightFloatT * dirSign * (0.14 + 0.22 * tipHook + 0.10 * bellMid);
          theta = thetaRightFloat * (1.0 - actT) + thetaSwish * actT;
        } else {
          const thetaSwish = deltaMag * posT;
          const thetaRightFloat = thetaIdle + rightFloatT * dirSign * (0.28 + 0.52 * tipHook + 0.22 * bellMid);
          theta = thetaRightFloat * (1.0 - actT) + thetaSwish * actT;
        }
      }

      const baseMaxStep = maxStepIdle * (1.0 - actT) + (maxStepIdle * 0.965) * actT;
      const maxStepRad = baseMaxStep * (1.0 - rigidLockW * 0.96);
      if (r > 0) {
        theta = Math.max(prevTheta - maxStepRad, Math.min(prevTheta + maxStepRad, theta));
      }
      prevTheta = theta;
      rowURef[r] = idleU * (1.0 - actT) + evalPolyHorner(polyU, tFlex) * actT;
      if (layer.centreline) {
        const anchors = layer.centreline;
        const f = t * (anchors.length - 1);
        const j = Math.min(Math.floor(f), anchors.length - 2);
        rowURef[r] = anchors[j] + (anchors[j + 1] - anchors[j]) * (f - j);
      }

      const tx = Math.sin(theta);
      const ty = Math.cos(theta);
      normX[r] = ty;
      normY[r] = -tx;
      if (r < rows) {
        spineX[r + 1] = spineX[r] + tx * stepLen;
        spineY[r + 1] = spineY[r] + ty * stepLen;
      }
    }

    this._drawMesh(mKey, texName, (u, v) => {
      const r = Math.round(v * rows);
      // Keep the UV handedness when the spine crosses vertical. The
      // previous sin(theta) flip pinched the fin to zero width mid-swish.
      const offset = (u - rowURef[r]) * width;
      return [spineX[r] + normX[r] * offset, spineY[r] + normY[r] * offset];
    });
  }

  _renderPortraitEye(side, cfg, opening, state) {
    const gl = this.gl;
    const socket = "sclera_" + side;
    const iris = cfg["iris" + side];
    const sc = this.textures[socket].entry;
    const ir = this.textures[iris].entry;
    const [sx, sy] = cfg.paintedSize;
    const cy = ir.y + ir.h*.5;
    // Shallower original sockets need the full expression range on surprise.
    // A relaxed smile draws the lids together. Scale the existing aperture
    // continuously so a blink still closes at the same hinge and time.
    const smileTex = "lash_smile_" + side;
    const plate = this.textures[smileTex]?.entry;
    // Gestures already animate each eye's aperture. Borrow the curved
    // closing stroke without applying the laugh's extra squeeze to both eyes.
    const laugh = plate?.inkAxis ? state.laughAmount ?? 0 : 0;
    const gesture = Math.max(cfg.patSmile ? state.patBlend ?? 0 : 0, state.performance?.lidSmile ?? 0);
    const action = plate?.inkAxis ? smoothstep(0, .62, gesture) * (1 - laugh) : 0;
    const pose = laugh + action;
    // Ease out of full closure. Keep tracked lids and ordinary blinks
    // directly coupled to the input, including one-eye winks.
    if (laugh && !state.camEyes) opening *= 1 - .36 * smoothstep(.36, 1, laugh);
    opening *= 1 - (cfg.smileSquint ?? 0) * state.eyeSmile;
    // A small upper-lid lift keeps the pupil visible in an upward glance.
    // Leave the tracked eyelids, blink closure and surprised eyes alone.
    if (cfg.upwardLift && !state.camEyes) {
      const glance = smoothstep(.04, .60, state.angleY ?? 0) * smoothstep(0, .44, state.eyeBallY);
      opening += cfg.upwardLift * glance * smoothstep(.45, .86, opening) * (1 - smoothstep(1, 1.3, opening));
    }
    const open = Math.max(0, Math.min(cfg.maxOpening ?? 1.15,
      opening > 1 ? 1 + (cfg.openGain ?? .42) * (opening - 1) : opening));
    // Only the closing side of a wink needs the stronger smile arc.
    const smile = Math.max(state.eyeSmile, .9 * action * smoothstep(.95, .03, open));
    // Close the lower rim against the upper stroke before the iris fades.
    // Shrink the mask, not the pupil. Its UV projection follows the same
    // moving top and height as the socket mesh.
    const seal = smoothstep(.18, .55, pose) * smoothstep(.425, .10, open);
    const gap = open * (1 - .81 * seal);
    const aperture = smoothstep(.07, .24 - .13 * seal, gap);
    const closing = smoothstep(.15, .64, pose) * smoothstep(.62, .10, open);
    const painted = smoothstep(.34, .68, pose) * smoothstep(.252, .117, open);
    // The upper lid moves down to meet the cheek, rather than pulling
    // the whole socket up with the smile. Keep iris and aperture together.
    // On a slow pat or wink the upper lid has time to descend on its own.
    // Lowering its pivot again would overshoot the painted stroke at contact.
    const hinge = (cfg.hingeY ?? (cy + sy * (2.2 + 6 * smile))) + closing * sy * 4 * (1 - action);
    // A half-closed smiling eye also lifts at the lower rim. Use the
    // same arc for the ink, socket and UV correction. Zero at both ends.
    const mid = 4 * open * Math.max(0, 1 - open);
    const cheekLift = ((cfg.smileSquint ?? 0) * open * 27 + mid * (cfg.halfBlinkLift ?? 0)) *
      (1 - closing) * (1 - .46 * gesture * (1 - laugh));
    const fold = cfg.closure;
    // Blend into a relaxed downward arc on a blink, and the opposite
    // curve when smiling. Preserve the authored open and half-open eyes.
    const shut = 1 - smoothstep(0, .67, open);
    const laughing = fold?.laughWeight ? shut * smoothstep(.34, 1, smile) : 0;
    const extra = fold ? shut * ((fold.blink - 5) * (1 - smile) - (fold.laugh - 19) * smile) : 0;
    const arch = sy * ((1 - open) * (5 - 24 * smile + extra) - (1.5 + cheekLift) * smile);
    const tilt = cfg.roll * sc.w * .58 + (side === "R" ? -1 : 1) * state.browAngle * 7.6 * smoothstep(.15, .7, open);
    const bendAt = u => arch * Math.sin(Math.PI * u) + tilt * (u - .5);
    const rimShift = (cy - sy * 16 - hinge) * (open - gap);
    const yTop = hinge + (sc.y - hinge) * gap + rimShift;
    const lidPoint = (x, y) => {
      const u = Math.max(0, Math.min(1, (x - sc.x) / sc.w));
      return this._headTransform(x, hinge + (y - hinge) * gap + rimShift + bendAt(u), state, .44, 'eye');
    };
    if (aperture > 0) {
      const scale = state.pupilScale * (.993 + .007 * Math.sin(state.time * 2.4));
      const w = 50.5 * sx * scale, h = 57.5 * sy * scale;
      const x0 = ir.x + (ir.w - w) * .5 + state.eyeBallX * cfg.gazeRangeX;
      const y0 = ir.y + (ir.h - h) * .5 - state.eyeBallY * cfg.gazeRangeY + (1 - open) * 1.6;
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.textures[iris].tex);
      gl.uniform1i(this.uMaskTex, 1);
      gl.uniform1i(this.uUseSoftMask, 2);
      gl.uniform4f(this.uIrisUV, (sc.x - x0) / w, (yTop - y0) / h, sc.w / w, sc.h * gap / h);
      gl.uniform1f(this.uMaskArchNorm, arch / h);
      gl.uniform1f(this.uLidTilt, tilt / h);
      const [rx, ry, power] = cfg.reflection ?? [-2.2, -9.4, 1];
      const dim = (cfg.dimReflection ?? 0) * (1 - smoothstep(.32, .92, open));
      gl.uniform3f(this.uReflection, rx, ry, power * (1 - dim) * (1 - pose * smoothstep(.48, .25, open)));
      gl.uniform1f(this.uGlintSize, cfg.glintSize ?? 1);
      gl.uniform1f(this.uLidShade, cfg.lidShade ?? 0);
      gl.uniform2f(this.uGlintOffset, -state.eyeBallX*6.6+.26*Math.sin(state.time*4.2),
        state.eyeBallY*4.1 + .20*Math.cos(state.time*3.8) +
        (cfg.smileSquint ? 4.5 * (1 - smoothstep(.35, .82, open)) : 0));
      gl.activeTexture(gl.TEXTURE0);
      this._drawMesh(socket, socket, (_u, _v, x, y) => lidPoint(x, y), aperture);
      gl.uniform1i(this.uUseSoftMask, 0);
      const low = "lower_lid_" + side;
      this._drawMesh(low, low, (_u, _v, x, y) => lidPoint(x, y), smoothstep(.22, .72, open));
      if (state.tears > .01) {
        this._drawMesh(low, "tear_" + side, (_u, _v, x, y) =>
          lidPoint(x, y + .46 * Math.sin(state.time * 3.1)), state.tears * smoothstep(.4, .8, open));
      }
    }
    // The closed plate and open ink share the same painted corners.
    // Guide the final few frames onto the curved stroke before the
    // texture handoff. Work in temple-to-nose coordinates on both eyes.
    const join = closing * smoothstep(.48, .18, open);
    // One strip of ink from fully open through blink and happy squint.
    // The eyelid follows the socket, but its thickness is independent of
    // the aperture. Reuse the painter's outer lashes and their exact x's.
    const compression = Math.max(.46 + (cfg.smileWeight ?? .31) * smile, Math.min(1.06, open)) - open;
    const profile = cfg.lashProfiles?.[side] ?? cfg.lashProfile;
    const lashVertex = (u, _v, x, y) => {
      const t = side === "R" ? u : 1-u;
      const q = Math.min(1, Math.max(0, (t-.085)/.915));
      const column = profile ? Math.round(t * (profile.length - 1)) : 0;
      const rim = profile?.[column] ?? sy * (-3.4 - 18.6 * Math.sin(q * Math.PI));
      const inkY = y - cy - rim;
      const py = hinge + (y - hinge) * open + bendAt(u);
      if (cfg.taperLash) {
        // The long outer wing folds into the closed line. Compress around the
        // ink centre, keeping both tips fixed to the original corner anchors.
        const corner = fold?.corner ?? .26;
        const wing = 1 - smoothstep(corner - .07, corner + .19, t);
        // Preserve the broad upper stroke and its crease as the smile
        // closes. Keep the pointed corner tucked on a normal blink.
        let closed = (.47 + .11 * smile) * (1 - .72 * wing);
        if (fold) {
          const base = fold.weight + .145 * smile;
          const ink = base + laughing * ((fold.laughWeight ?? base) - base);
          closed = ink * (1 - (.64 - .10 * laughing) * wing);
        }
        const thickness = Math.max(closed, Math.min(open, 1.06));
        // The outer lash includes a downward spur on the open eye.
        // Fold it smoothly into the corner without inverting the grid.
        const tuck = fold && inkY > 0 ? shut * (1 - smoothstep(corner, corner + .07, t)) : 0;
        // Ease tall lash tips toward the lid, leaving the main stroke
        // and the anchors of the open eye intact.
        const soft = (fold?.softenSpikes ?? 0) * laughing;
        const foldedY = inkY + tuck * (3.8 * Math.tanh(inkY / 4) - .95 * inkY)
          + soft * Math.max(0, -inkY - 3.2);
        let pos = py + thickness * foldedY - open * inkY;
        if (join) {
          const target = smilePoint(plate, side, x, inkY, column, painted)[2];
          // Move the centre first. Release the tucked wing only as the
          // painted smile takes over, so the open lash can't stick out.
          pos += join * (target - inkY - (py - open * inkY));
          pos += painted * painted * (inkY - thickness * foldedY);
        }
        return this._headTransform(x, pos, state, .44, 'eye');
      }
      // Fold the descending corner into the lash as the waterline closes.
      const tuck = (1 - smoothstep(.12,.68,open)) * smoothstep(5,18,inkY) * (1-smoothstep(.30,.48,t));
      const dx = (side === "R" ? -1 : 1) * tuck * sx * 11;
      return this._headTransform(x + dx, py + compression * inkY * (1 - .56 * tuck), state, .44, 'eye');
    };
    // Let the skin show through the tapered tips of the smiling lash.
    // The upper fold keeps its painted colour and does not turn into a bar.
    const lashTint = laughing ? (u, v) => {
      const t = side === "R" ? u : 1 - u;
      const peak = 1 - smoothstep(.08, .34, Math.abs(t - .55));
      const fade = .065 + .14 * (1 - peak) + .045 * (1 - v);
      return [1 + .09 * laughing, 1 + .04 * laughing, 1 + .16 * laughing, 1 - fade * laughing];
    } : undefined;
    if (painted) {
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.textures[smileTex].tex);
      gl.uniform1i(this.uMaskTex, 1);
      gl.uniform1f(this.uLashBlend, painted);
      gl.uniform4f(this.uLashColor, ...plate.tint, plate.alpha);
      gl.uniform1i(this.uUseSoftMask, 3);
      gl.activeTexture(gl.TEXTURE0);
    }
    this._drawMesh("lash_" + side, "lash_open_" + side, lashVertex, 1, lashTint);
    if (painted) gl.uniform1i(this.uUseSoftMask, 0);
    if (this.lashVertices) this.lashVertices[side] = lashVertex;
  }

  _renderPortraitMouth(face, state) {
    const id = this.charId, frame = mouthFrame(id, state);
    const [cx, cy] = face.mouthCenter;
    for (const [art, amount] of Object.entries(frame.ink)) {
      if (amount < .0001) continue;
      const name = "mouth_" + art;
      const e = this.textures[name].entry;
      const key = id === "nainai" && (art === "open" || art === "surprised") ? "mouth_open" : "mouth_sprite";
      this._drawMesh(key, name, (u, v) => {
        const [x, y] = lipPoint(chart(id, art, e, u, v), frame);
        return this._headTransform(cx + x, cy + y, state, face.portrait ? .535 : .54, 'mouth');
      }, amount);
    }
  }

  // The historical round/native galleries have different UVs. Keep their
  // original coordinate system available when loading an archived edition.
  _renderLegacyMouth(face, state, preset = null, weight = 1) {
    if (!preset && !state.camMouth && (state.lipWeights || state.patBlend > 0 || state.performance?.poutAdd)) {
      const pat = smoothstep(.28, .76, state.patBlend || 0);
      const poses = state.lipWeights || { [state.expressionId || "smile"]: 1 };
      // Blowing bubbles is a temporary pucker, independent of the selected face.
      const push = smoothstep(.38, .72, state.performance?.poutAdd ?? 0);
      const smile = pat * (1 - push);
      const rest = (1 - pat) * (1 - push);
      const layers = { laugh: smile, pout: push };
      for (const [id, w] of Object.entries(poses)) layers[id] = (layers[id] || 0) + rest * w;
      for (const [id, w] of Object.entries(layers)) {
        if (w > .001) this._renderLegacyMouth(face, state, id, w);
      }
      return;
    }
    const [cx, cy] = face.mouthCenter;
    const grin = (state.patBlend ?? 0) > .5;
    const pose = preset || (grin ? "laugh" : state.expressionId || "smile");
    const talk = Math.max(state.speaking || 0, state.camMouth ? 0 : state.mouthOpen, (state.patBlend || 0) * face.laughOpening);
    const laughter = pose === "laugh" && face.laughOpening > 0;
    const passive = pose === "surprised" || laughter;
    const closed = !preset && state.mouthPout > .55 ? "pout" :
      (state.camMouth ? (state.mouthForm > .5 ? "smile" : "calm") : pose);
    const rest = "mouth_" + (passive && !state.camMouth ? "calm" : closed);
    const lip = this.textures[rest].entry;
    const speech = lip.speech;
    const tex = passive ? "mouth_" + pose : (speech?.texture ?? "mouth_open");
    const draw = (name, opacity, sy, sx = 1, residualDrop = 0) => {
      opacity *= weight;
      if (opacity < .004) return;
      const { roll = 0, widthScale = 1, heightScale = 1, cornerDrop = 0 } = this.textures[name].entry;
      const c = Math.cos(roll), s = Math.sin(roll);
      this._drawMesh("mouth_sprite", name, (u, _v, x, y) => {
        const dx = x - cx, dy = (y - cy) * heightScale;
        const drop = (cornerDrop * sy + residualDrop) * (2 * u - 1) ** 2;
        return this._headTransform(cx + (dx*c - dy*s) * sx * widthScale, cy + (dx*s + dy*c) * sy + drop, state, .535, 'mouth');
      }, opacity);
    };
    const amount = smoothstep(.065, .22, talk);
    draw(rest, 1 - amount, 1);
    const height = passive ? Math.min(1.24, talk / (laughter ? face.laughOpening : .58)) : .09 + talk;
    const width = passive ? 1 : (.77 + .26 * talk) * (speech?.widthScale ?? 1);
    // Keep the closed corners through the crossfade, then relax into the vowel.
    const drop = speech && !passive ? (lip.cornerDrop ?? 0) * (1 - smoothstep(0, .55, talk)) : 0;
    draw(tex, amount, Math.max(.15, height), width, drop);
  }

  _renderEye(side, eyeCfg, openVal, state) {
    const gl = this.gl;
    const isRight = side === "R";
    const scleraTex = isRight ? "sclera_R" : "sclera_L";
    const irisTex = isRight ? (eyeCfg.irisR || "iris_R") : (eyeCfg.irisL || "iris_L");
    const lashOpenTex = isRight ? "lash_open_R" : "lash_open_L";
    const lashSmileTex = isRight ? "lash_smile_R" : "lash_smile_L";
    const lowerLidTex = isRight ? "lower_lid_R" : "lower_lid_L";
    const baseCy = isRight ? eyeCfg.centerR[1] : eyeCfg.centerL[1];

    const openClamped = Math.max(0.0, Math.min(1.16, openVal));
    const tOpen = Math.min(1.0, openClamped);
    const smile = state.eyeSmile;
    const wide = state.eyeWide;
    const wideExtra = Math.max(0.0, openClamped - 1.0) + wide * 0.07 * tOpen;
    const scEntry = this.textures[scleraTex]?.entry;
    if (!scEntry || !this.textures[irisTex]) return;

    const closedSmileThresh = smile > 0.60 ? 0.18 : 0.08;
    const useClosedSmile = openClamped <= closedSmileThresh && smile > 0.45 && Boolean(this.textures[lashSmileTex]);
    const meshKey = isRight ? "lash_R" : "lash_L";

    if (useClosedSmile) {
      this._drawMesh(meshKey, lashSmileTex, (u, _v, wx, wy) => {
        const s = u * 2 - 1;
        const prof = Math.max(0, 1 - Math.pow(Math.abs(s), 1.9));
        return this._headTransform(wx, wy + 4.0 - smile * 4.2 * prof, state, 0.50, 'eye');
      });
      return;
    }

    const restTopY = scEntry.y;
    const restBotY = scEntry.y + scEntry.h;
    const hingeY = baseCy + (eyeCfg.hingeOffsetY ?? 2.2) - smile * 3.8 * (1.0 - tOpen);
    const scaleY = Math.max(0.03, Math.min(1.18, tOpen + wideExtra * 0.28));

    const curTopY = hingeY + (restTopY - hingeY) * scaleY;
    const curBotY = hingeY + (restBotY - hingeY) * scaleY - smile * 2.6 * tOpen;
    const curH = Math.max(1.2, curBotY - curTopY);
    const curX0 = scEntry.x;
    const archAmp = -smile * 3.0 * (1.0 - tOpen * 0.35);

    if (openClamped > 0.04) {
      this._drawMesh(scleraTex, scleraTex, (u, v) => {
        const wx = curX0 + u * scEntry.w;
        const wy = curTopY + v * curH + archAmp * Math.sin(u * Math.PI);
        return this._headTransform(wx, wy, state, 0.43, 'eye');
      });

      const p00 = this._headTransform(curX0, curTopY, state, 0.44, 'eye');
      const p10 = this._headTransform(curX0 + scEntry.w, curTopY, state, 0.44, 'eye');
      const p01 = this._headTransform(curX0, curTopY + curH, state, 0.44, 'eye');
      const axUx = p10[0] - p00[0];
      const axUy = p10[1] - p00[1];
      const axVx = p01[0] - p00[0];
      const axVy = p01[1] - p00[1];

      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.textures[scleraTex].tex);
      gl.uniform1i(this.uMaskTex, 1);
      gl.uniform1i(this.uUseSoftMask, 1);
      gl.uniform2f(this.uMaskOrigin, p00[0], p00[1]);
      gl.uniform2f(this.uMaskAxisU, axUx, axUy);
      gl.uniform2f(this.uMaskAxisV, axVx, axVy);
      gl.uniform1f(this.uMaskAxisULen2, axUx * axUx + axUy * axUy);
      gl.uniform1f(this.uMaskAxisVLen2, axVx * axVx + axVy * axVy);
      gl.uniform1f(this.uMaskArchNorm, archAmp / curH);
      gl.activeTexture(gl.TEXTURE0);

      const irEntry = this.textures[irisTex].entry;
      const gazeRangeX = eyeCfg.gazeRangeX ?? 8.2;
      const gazeRangeY = eyeCfg.gazeRangeY ?? 5.2;
      const gazeShiftX = state.eyeBallX * gazeRangeX;
      const gazeShiftY = -state.eyeBallY * gazeRangeY + (1.0 - tOpen) * 2.0;
      const rScale = state.pupilScale * (0.99 + 0.01 * Math.sin(state.time * 2.4));
      const irRx = irEntry.w * 0.5 * rScale;
      const irRy = irEntry.h * 0.5 * rScale;
      const icx = irEntry.x + irEntry.w * 0.5 + gazeShiftX;
      const icy = irEntry.y + irEntry.h * 0.5 + gazeShiftY;

      const corners = [[-irRx, -irRy, 0, 0], [irRx, -irRy, 1, 0], [irRx, irRy, 1, 1], [-irRx, irRy, 0, 1]];
      const qv = new Float32Array(32);
      for (let k = 0; k < 4; k++) {
        const [px, py] = this._headTransform(icx + corners[k][0], icy + corners[k][1], state, 0.44, 'eye');
        const o = k * 8;
        qv[o] = px;
        qv[o + 1] = py;
        qv[o + 2] = corners[k][2];
        qv[o + 3] = corners[k][3];
        qv[o + 4] = 1;
        qv[o + 5] = 1;
        qv[o + 6] = 1;
        qv[o + 7] = 1;
      }
      this._drawDynamic(qv, new Uint16Array([0, 1, 2, 0, 2, 3]), irisTex);

      const irRestCx = irEntry.x + irEntry.w * 0.5;
      const irRestCy = irEntry.y + irEntry.h * 0.5;
      const hlScale = (irEntry.w / 49.5);
      const hlShiftX = (-state.eyeBallX * 1.8 + Math.sin(state.time * 4.2) * 0.25) * hlScale;
      const hlShiftY = (state.eyeBallY * 1.4 + (1.0 - tOpen) * 1.8 + Math.cos(state.time * 3.8) * 0.20) * hlScale;

      if (Array.isArray(eyeCfg.highlights)) {
        for (const h of eyeCfg.highlights) {
          const gf = h.gazeFactor ?? 0.48;
          const sf = h.shiftFactor ?? 0.75;
          const hx = irRestCx + (h.dx ?? 0) * hlScale + gazeShiftX * gf + hlShiftX * sf;
          const hy = irRestCy + (h.dy ?? 0) * hlScale + gazeShiftY * gf + hlShiftY * sf;
          this._drawSoftHighlight(
            hx,
            hy,
            (h.rx ?? 3.6) * hlScale,
            (h.ry ?? 3.8) * hlScale,
            [1, 1, 1, h.alpha ?? 0.85],
            state,
            h.feather ?? 0.22
          );
        }
      } else {
        const mainHlX = irRestCx - 2.2 * hlScale + gazeShiftX * 0.45 + hlShiftX;
        const mainHlY = irRestCy - 9.4 * hlScale + gazeShiftY * 0.45 + hlShiftY;
        const glassHlX = irRestCx + 9.6 * hlScale + gazeShiftX * 0.38 + hlShiftX * 0.6;
        const glassHlY = irRestCy - 9.6 * hlScale + gazeShiftY * 0.38 + hlShiftY * 0.6;
        const rimLX = irRestCx - 17.4 * hlScale + gazeShiftX * 0.55 + hlShiftX * 0.35;
        const rimLY = irRestCy + 6.4 * hlScale + gazeShiftY * 0.55 + hlShiftY * 0.35;
        const rimRX = irRestCx + 17.4 * hlScale + gazeShiftX * 0.55 + hlShiftX * 0.35;
        const rimRY = irRestCy + 6.0 * hlScale + gazeShiftY * 0.55 + hlShiftY * 0.35;

        this._drawSoftHighlight(mainHlX, mainHlY, 4.4 * hlScale, 5.2 * hlScale, [1, 1, 1, 0.99], state, 0.18);
        this._drawSoftHighlight(glassHlX, glassHlY, 3.6 * hlScale, 2.8 * hlScale, [1, 1, 1, 0.30], state, 0.35);
        this._drawSoftHighlight(rimLX, rimLY, 2.5 * hlScale, 2.3 * hlScale, [1, 1, 1, 0.94], state, 0.26);
        this._drawSoftHighlight(rimRX, rimRY, 2.1 * hlScale, 1.9 * hlScale, [1, 1, 1, 0.78], state, 0.26);
      }

      gl.uniform1i(this.uUseSoftMask, 0);

      if (this.textures[lowerLidTex]) {
        const lowKey = isRight ? "lower_lid_R" : "lower_lid_L";
        const botDelta = curBotY - restBotY;
        this._drawMesh(
          lowKey,
          lowerLidTex,
          (u, _v, wx, wy) => this._headTransform(wx, wy + botDelta + archAmp * 0.35 * Math.sin(u * Math.PI), state, 0.47, 'eye'),
          0.84 * Math.min(1, openClamped * 2.0)
        );
      }
    }

    const topThicknessScale = 0.58 + 0.42 * tOpen;
    this._drawMesh(meshKey, lashOpenTex, (_u, _v, wx, wy) => {
      const uSc = Math.max(0.0, Math.min(1.0, (wx - curX0) / scEntry.w));
      const wyBase = wy <= restTopY ? curTopY + (wy - restTopY) * topThicknessScale : hingeY + (wy - hingeY) * scaleY;
      return this._headTransform(wx, wyBase + archAmp * Math.sin(uSc * Math.PI), state, 0.50, 'eye');
    });
  }

  _drawSoftHighlight(cx, cy, rx, ry, col, state, feather = 0.24) {
    const segs = 20;
    const verts = new Float32Array((1 + segs * 2) * 8);
    const idx = new Uint16Array(segs * 9);
    const [cpx, cpy] = this._headTransform(cx, cy, state, 0.46, 'eye');
    verts[0] = cpx;
    verts[1] = cpy;
    verts[4] = col[0];
    verts[5] = col[1];
    verts[6] = col[2];
    verts[7] = col[3];
    const innerScale = Math.max(0.25, 1.0 - feather);
    for (let i = 0; i < segs; i++) {
      const ang = (i / segs) * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const [ix, iy] = this._headTransform(cx + ca * rx * innerScale, cy + sa * ry * innerScale, state, 0.46, 'eye');
      const [ox, oy] = this._headTransform(cx + ca * rx, cy + sa * ry, state, 0.46, 'eye');
      const oi = (1 + i) * 8;
      verts[oi] = ix;
      verts[oi + 1] = iy;
      verts[oi + 4] = col[0];
      verts[oi + 5] = col[1];
      verts[oi + 6] = col[2];
      verts[oi + 7] = col[3];
      const oo = (1 + segs + i) * 8;
      verts[oo] = ox;
      verts[oo + 1] = oy;
      verts[oo + 4] = col[0];
      verts[oo + 5] = col[1];
      verts[oo + 6] = col[2];
      verts[oo + 7] = 0.0;

      const ni = (i + 1) % segs;
      const b = i * 9;
      idx[b] = 0;
      idx[b + 1] = 1 + i;
      idx[b + 2] = 1 + ni;
      idx[b + 3] = 1 + i;
      idx[b + 4] = 1 + segs + i;
      idx[b + 5] = 1 + segs + ni;
      idx[b + 6] = 1 + i;
      idx[b + 7] = 1 + segs + ni;
      idx[b + 8] = 1 + ni;
    }
    this._drawDynamic(verts, idx, null);
  }

  _renderFaceStack(faceCfg, state) {
    // 1. 4x Porcelain Face Base with 3D Ellipsoid Cheek Dome & Pout Deformation
    const domeCenter = faceCfg.domeCenter || [938.8, 418.0];
    const domeRadii = faceCfg.domeRadii || [102.0, 88.0];
    const poutBandV = faceCfg.poutBandV ?? 0.77;
    // Only cast fringe shadows onto skin, never onto the transparent stage.
    const gl = this.gl;
    if (faceCfg.portrait) {
      gl.enable(gl.STENCIL_TEST);
      gl.stencilMask(0xff);
      gl.stencilFunc(gl.ALWAYS, 6, 0xff);
      gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
    }
    this._drawMesh("face_base", "face_base", (u, v, wx, wy) => {
      let px = wx;
      let py = wy;
      if (faceCfg.jaw) {
        const { top, bottom, fullness, lift, ear } = faceCfg.jaw;
        const dx = wx - domeCenter[0];
        const breadth = unit((wy - top) / 53) * unit((bottom + 13 - wy) / 32);
        px += dx * fullness * breadth * unit((ear - Math.abs(dx)) / 15);
        py -= lift * unit((wy - top - 15) / (bottom - top - 15)) ** 2;
      }
      if (state.mouthPout > 0.01) {
        const band = Math.exp(-Math.pow((v - poutBandV) / 0.12, 2));
        px += (u - 0.5) * (faceCfg.poutWidth ?? 16.0) * band * state.mouthPout;
        py += 2.0 * band * state.mouthPout;
      }
      const domeX = Math.max(0.0, 1.0 - Math.pow((px - domeCenter[0]) / domeRadii[0], 2));
      const domeY = Math.max(0.0, 1.0 - Math.pow((py - domeCenter[1]) / domeRadii[1], 2));
      const faceZ = 0.22 + 0.17 * domeX * domeY;
      return this._headTransform(px, py, state, faceZ);
    });

    if (faceCfg.portrait) gl.disable(gl.STENCIL_TEST);

    // 2. Rosy Cheek Blush + Shy Ticks + Under-Lip Pad + 6 Expression Mouths + 6x Independent 2.5D Nose Tip
    const drawRadialBlush = (wx, wy, rxBase, ryBase, alphaVal, zDepth = 0.36) => {
      if (alphaVal <= 0.005) return;
      const segs = 16;
      const verts = new Float32Array((segs + 1) * 8);
      const idx = new Uint16Array(segs * 3);
      const [cx, cy] = this._headTransform(wx, wy, state, zDepth, 'cheek');
      verts[0] = cx;
      verts[1] = cy;
      verts[4] = 1.0;
      verts[5] = 0.49;
      verts[6] = 0.56;
      verts[7] = alphaVal;
      for (let i = 0; i < segs; i++) {
        const ang = (i / segs) * Math.PI * 2;
        const [px, py] = this._headTransform(wx + rxBase * Math.cos(ang), wy + ryBase * Math.sin(ang), state, zDepth, 'cheek');
        const o = (i + 1) * 8;
        verts[o] = px;
        verts[o + 1] = py;
        verts[o + 4] = 1.0;
        verts[o + 5] = 0.52;
        verts[o + 6] = 0.59;
        verts[o + 7] = 0.0;
        idx[i * 3] = 0;
        idx[i * 3 + 1] = i + 1;
        idx[i * 3 + 2] = ((i + 1) % segs) + 1;
      }
      this._drawDynamic(verts, idx, null);
    };

    const blushR = faceCfg.blushR || [861, 425];
    const blushL = faceCfg.blushL || [1017, 425];
    const blushOuterR = faceCfg.blushOuterR || [blushR[0] - 37, blushR[1] - 23];
    const blushOuterL = faceCfg.blushOuterL || [blushL[0] + 37, blushL[1] - 23];
    const blushRx = faceCfg.blushRx ?? 34;
    const blushRy = faceCfg.blushRy ?? 18;

    const baseBlushA = faceCfg.baseBlushAlpha ?? 0.08;
    const outerBaseA = faceCfg.outerBlushAlpha ?? 0.11;
    const cheekA = Math.min(0.42, baseBlushA + Math.max(0, state.blush - (baseBlushA === 0 ? 0.22 : 0)) * 0.34);
    drawRadialBlush(blushR[0], blushR[1], blushRx + state.blush * 10, blushRy + state.blush * 5, cheekA, 0.36);
    drawRadialBlush(blushL[0], blushL[1], blushRx + state.blush * 10, blushRy + state.blush * 5, cheekA, 0.36);
    drawRadialBlush(blushOuterR[0], blushOuterR[1], blushRx * 0.5, blushRy * 0.66, outerBaseA + Math.max(0, state.blush - (outerBaseA === 0 ? 0.22 : 0)) * 0.10, 0.34);
    drawRadialBlush(blushOuterL[0], blushOuterL[1], blushRx * 0.5, blushRy * 0.66, outerBaseA + Math.max(0, state.blush - (outerBaseA === 0 ? 0.22 : 0)) * 0.10, 0.34);

    if (faceCfg.portrait && state.blush > .17) {
      const intensity = smoothstep(.17, 1, state.blush);
      for (const [x, y] of [blushR, blushL]) {
        for (let k = -4; k <= 4; k++) {
          const fade = 1 - k * k * .046;
          const cx = x + k * 3.65, cy = y + (k & 1) * .7 - .8;
          const p0 = this._headTransform(cx + 2.1 * fade, cy - 5.3 * fade, state, .37, 'cheek');
          const p1 = this._headTransform(cx - 2.1 * fade, cy + 5.3 * fade, state, .37, 'cheek');
          this._drawPetiteMouthRibbon([p0, p1], .72, [.88, .36, .39, .28 * intensity * fade]);
        }
      }
    }
    const shyTicksA = faceCfg.portrait ? 0 : smoothstep(0.32, 0.85, state.blush) * 0.36;
    if (shyTicksA > 0.01) {
      for (const baseX of [blushR[0] - 9, blushL[0] - 13]) {
        const tyBase = blushR[1] + 5.5;
        for (let k = 0; k < 4; k++) {
          const tx0 = baseX + k * 6.5;
          const ty0 = tyBase + (k % 2) * 1.2;
          const p0 = this._headTransform(tx0 + 2.6, ty0 - 4.4, state, 0.37, 'cheek');
          const p1 = this._headTransform(tx0 - 2.6, ty0 + 4.4, state, 0.37, 'cheek');
          this._drawPetiteMouthRibbon([p0, p1], 1.35, [0.94, 0.42, 0.49, shyTicksA]);
        }
      }
    }

    const mouthCenter = faceCfg.mouthCenter || [938.8, 469.2];
    const mCx = mouthCenter[0] + state.mouthPout * 1.8;
    const mCy = mouthCenter[1];
    const open = state.mouthOpen;
    const form = state.mouthForm;
    const pout = state.mouthPout;

    const lipBlushA = faceCfg.lipBlushAlpha ?? 0.17;
    drawRadialBlush(mCx, mCy + 4.2 + open * 7.5, 8.5, 3.8, lipBlushA, 0.53);

    if (this.charDef.edition === 'restored' || this.charId === 'nainai') {
      this._renderPortraitMouth(faceCfg, state);
    } else if (faceCfg.portrait) {
      this._renderLegacyMouth(faceCfg, state);
    } else {
      // Nana has separate resting and speaking drawings. Blend the selected
      // inks on their own axes so a change of form can't flash a neutral mouth.
      const ink = {};
      const add = (name, w) => { if (w > .001) ink[name] = (ink[name] || 0) + w; };
      const talk = smoothstep(.105, .175, open);
      const choose = (f, p, b, weight) => {
        const startle = this.textures.mouth_surprised ? smoothstep(.01, -.11, f) : 0;
        add("mouth_open", weight * talk * (1 - startle));
        add("mouth_surprised", weight * talk * startle);
        const push = this.textures.mouth_pout ? smoothstep(.34, .56, p) : 0;
        const shy = this.textures.mouth_shy
          ? Math.max(smoothstep(-.02, -.14, f), smoothstep(.6, .76, b) * smoothstep(.34, .22, f)) : 0;
        const calm = this.textures.mouth_calm ? smoothstep(.43, .29, f) : 0;
        const closed = weight * (1 - talk);
        add("mouth_pout", closed * push);
        add("mouth_shy", closed * (1 - push) * shy);
        add("mouth_calm", closed * (1 - push) * (1 - shy) * calm);
        add(this.textures.mouth_smile ? "mouth_smile" : "mouth_closed",
          closed * (1 - push) * (1 - shy) * (1 - calm));
      };
      if (state.lipSources && state.lipWeights) {
        const pat = state.patBlend || 0;
        for (const [id, weight] of Object.entries(state.lipWeights)) {
          const src = state.lipSources[id];
          choose(src.mouthForm * (1 - pat) + .8 * pat + (state.performance?.mouthFormAdd || 0),
            src.mouthPout * (1 - Math.min(1, open * 1.6)) + (state.performance?.poutAdd || 0),
            Math.max(src.blush, .82 * pat) + (state.performance?.blushAdd || 0), weight);
        }
      } else choose(form, pout, state.blush, 1);
      for (const [tex, opacity] of Object.entries(ink)) {
        const surprised = tex === "mouth_surprised";
        if (surprised || tex === "mouth_open") {
          const sy = surprised ? Math.min(1.12, .55 + open * .65) : Math.min(1.06, .46 + open * .60);
          const sx = surprised ? .92 + open * .12 :
            (.86 + Math.max(0, form) * .12 - pout * .14) * (.90 + open * .10);
          this._drawMesh("mouth_open", tex, (u, v, _wx, _wy, e) =>
            this._headTransform(mCx + (u - .5) * e.w * sx, mCy + (v - .46) * e.h * sy + 1, state, .54, 'mouth'), opacity);
        } else {
          const sx = tex === "mouth_smile" ? .94 + Math.max(0, form) * .08 : 1;
          const lift = tex === "mouth_smile" ? (form - .75) * 1.5 : 0;
          this._drawMesh("mouth_sprite", tex, (u, v, _wx, _wy, e) =>
            this._headTransform(mCx + (u - .5) * e.w * sx, mCy + (v - .5) * e.h - lift * (2 * u - 1) ** 2, state, .54, 'mouth'), opacity);
        }
      }
    }

    if (this.textures.nose) {
      this._drawMesh("nose", "nose", (_u, v, wx, wy) => {
        const tipLead = 1.0 - smoothstep(0.28, 0.65, v);
        const zNose = 0.575 + 0.035 * tipLead;
        return this._headTransform(wx + state.angleX * 0.55 * tipLead, wy, state, zNose, 'nose');
      });
    }

    // 3. Curved-Eyelid Masked Eyes & 5-Layer Watercolor Petal Irises
    const eyeCfg = faceCfg.eyes;
    if (faceCfg.portrait) {
      this._renderPortraitEye("R", eyeCfg, state.eyeLOpen, state);
      this._renderPortraitEye("L", eyeCfg, state.eyeROpen, state);
      return;
    }
    this._renderEye("R", eyeCfg, state.eyeLOpen, state);
    this._renderEye("L", eyeCfg, state.eyeROpen, state);
  }

  _drawPetiteMouthRibbon(pts, thickness, col) {
    const n = pts.length;
    if (n < 2) return;
    const verts = new Float32Array(n * 2 * 8);
    const idx = new Uint16Array((n - 1) * 6);
    let vp = 0;
    for (let i = 0; i < n; i++) {
      const pPrev = pts[Math.max(0, i - 1)];
      const pNext = pts[Math.min(n - 1, i + 1)];
      let tx = pNext[0] - pPrev[0];
      let ty = pNext[1] - pPrev[1];
      const len = Math.hypot(tx, ty) || 1;
      tx /= len;
      ty /= len;
      const nx = -ty;
      const ny = tx;
      const u = i / (n - 1);
      const absS = Math.abs(u * 2 - 1);
      const endTaper = Math.sin(u * Math.PI) * 0.76 + 0.24;
      const centerSoft = 0.72 + 0.28 * Math.sin(absS * Math.PI);
      const hw = thickness * 0.5 * endTaper;
      const a = col[3] * centerSoft * Math.min(1, Math.sin(u * Math.PI) * 2.4 + 0.15);
      for (const s of [-1, 1]) {
        verts[vp] = pts[i][0] + nx * hw * s;
        verts[vp + 1] = pts[i][1] + ny * hw * s;
        verts[vp + 4] = col[0];
        verts[vp + 5] = col[1];
        verts[vp + 6] = col[2];
        verts[vp + 7] = a;
        vp += 8;
      }
    }
    let ip = 0;
    for (let i = 0; i < n - 1; i++) {
      const a = i * 2;
      idx[ip++] = a;
      idx[ip++] = a + 1;
      idx[ip++] = a + 2;
      idx[ip++] = a + 2;
      idx[ip++] = a + 1;
      idx[ip++] = a + 3;
    }
    this._drawDynamic(verts, idx, null);
  }

  _drawChinNeckShadow(shadowCfg, state) {
    const segs = 16;
    const verts = new Float32Array((segs + 1) * 8);
    const idx = new Uint16Array(segs * 3);
    const blendPt = (wx, wy) => {
      const [hx, hy] = this._headTransform(wx, wy, state, 0.14);
      const [bx, by] = this._bodyTransform(wx, wy, state, 0.08);
      const follow = shadowCfg?.follow ?? 0.62;
      return [bx + (hx - bx) * follow, by + (hy - by) * follow];
    };
    const scx = shadowCfg?.cx ?? this.charDef.skeleton.headPivot[0];
    const scy = shadowCfg?.cy ?? (this.charDef.skeleton.headPivot[1] - 6.0);
    const srx = shadowCfg?.rx ?? 38.0;
    const sry = shadowCfg?.ry ?? 16.0;
    const sAlpha = shadowCfg?.alpha ?? 0.16;

    const [cx, cy] = blendPt(scx, scy);
    verts[0] = cx;
    verts[1] = cy;
    verts[4] = 0.76;
    verts[5] = 0.44;
    verts[6] = 0.48;
    verts[7] = sAlpha;
    for (let i = 0; i < segs; i++) {
      const ang = (i / segs) * Math.PI * 2;
      const [px, py] = blendPt(scx + Math.cos(ang) * srx, scy + Math.sin(ang) * sry);
      const o = (i + 1) * 8;
      verts[o] = px;
      verts[o + 1] = py;
      verts[o + 4] = 0.76;
      verts[o + 5] = 0.44;
      verts[o + 6] = 0.48;
      verts[o + 7] = 0.0;
      idx[i * 3] = 0;
      idx[i * 3 + 1] = i + 1;
      idx[i * 3 + 2] = ((i + 1) % segs) + 1;
    }
    this._drawDynamic(verts, idx, null);
  }

  // Draw bubbles and musical notes in the same premultiplied WebGL pass.
  // This also keeps them in transparent captures and at both camera scales.
  _drawAccents(state) {
    const { bubbles, notes, progress } = state.performance;
    const vertices = [], indices = [];
    const [cx, cy] = this._headTransform(...this.charDef.skeleton.headPivot, state, .2);
    const point = (x,y,color,alpha) => {
      const index = vertices.length / 8;
      vertices.push(x,y,0,0,...color,alpha);
      return index;
    };
    const ellipse = (x,y,rx,ry,color,a,inner=0) => {
      for (let i=0; i<=32; i++) {
        const u = i*Math.PI/16, dx = rx*Math.cos(u), dy = ry*Math.sin(u);
        const j = point(x+dx,y+dy,color,a);
        point(x+dx*inner,y+dy*inner,color,inner?a:a*.6);
        if(i)indices.push(j-2,j-1,j,j,j-1,j+1);
      }
    };
    const quad = (points,color,a) => {
      const j=vertices.length/8;
      for (const p of points)point(...p,color,a);
      indices.push(j,j+1,j+2,j+2,j+3,j);
    };
    for(let i=0;i<6;i++){
      const t=(progress*1.85+i*.21)%1;
      const side=i%2?-1:1;
      const x=cx+side*(212+65*t+26*Math.sin(i+5*t));
      const y=cy+69-346*t+23*Math.sin(i*7);
      const a=Math.sin(t*Math.PI)*(bubbles || notes);
      if(bubbles){
        const r=8+(i%3)*5;
        ellipse(x,y,r,r,[.36,.72,1],a*.2);
        ellipse(x,y,r,r,[.57,.89,1],a*.94,1-1.7/r);
        ellipse(x-r*.37,y-r*.46,r*.21,r*.16,[1,1,1],a);
      }else{
        const color=i%3?[.78,.73,1]:[1,.83,.52];
        ellipse(x,y,9,6,color,a);
        quad([[x+5,y],[x+9,y],[x+13,y-34],[x+9,y-34]],color,a);
        quad([[x+9,y-34],[x+25,y-25],[x+24,y-19],[x+8,y-26]],color,a);
      }
    }
    this._drawDynamic(new Float32Array(vertices),new Uint16Array(indices));
  }

  // The elbow rides the torso. The grip and cover share one rigid
  // forearm, while the other hand has its own target under the jaw.
  _bookArm(layer, state, reach) {
    const [ex, ey] = layer.elbow;
    const [ax, ay] = this._bodyTransform(ex, ey, state, .24);
    const gather = 1 - smoothstep(.27, .98, reach);
    const lean = state.bodyZ * .088 + state.bodyX * .032;
    if (!layer.followChin) {
      const clearance = Math.max(0, -state.angleY) * .023;
      const angle = -1.05 * gather + .145 * (state.performance?.bookLift || 0) - clearance;
      return (_u, _v, x, y) => {
        // Keep the lace band on the upper sleeve. Blend by radius around
        // the seam so neither the grip nor any corner of the book warps.
        const flex = smoothstep(48, 192, Math.hypot(x - ex, y - ey));
        const [dx, dy] = rot2D(x - ex, y - ey, lean + angle * flex);
        return [ax + dx, ay + dy];
      };
    }

    const [fx, fy] = layer.tip;
    const [wx, wy] = layer.wrist;
    const span = Math.hypot(fx - ex, fy - ey);
    const ux = (fx - ex) / span, uy = (fy - ey) / span;
    const [hx, hy] = this._headTransform(...layer.chin, state, .22);
    // Enter from the gathered wrist at the waist. Rotate the entire
    // forearm around the planted elbow so the palm never telescopes.
    const tx = hx, ty = hy - .75;
    const wristAngle = Math.atan2(ty - ay, tx - ax) - Math.atan2(fy - ey, fx - ex);
    const swing = (2.29 + lean - wristAngle) * gather;
    const [rx, ry] = rot2D(tx - ax, ty - ay, swing);
    const px = ax + rx * (1 - .47 * gather * (1 - gather)), py = ay + ry;
    const lift = 4 * gather * (1 - gather);
    const puff = smoothstep(0, .21, gather);
    const [cuff, elbow] = layer.sleeveBlend;
    return (_u, _v, x, y) => {
      // No head/body interpolation across the fingers. The change in
      // length is absorbed by the fabric between the cuff and the elbow.
      // Limit the peak compression of the cloth at full downward pitch.
      const along = (x - ex) * ux + (y - ey) * uy;
      const normal = (y - ey) * ux - (x - ex) * uy;
      const t = unit((ey - cuff - along) / (elbow - cuff));
      const w = .65 * t + .35 * smoothstep(0, 1, t);
      // The painted sleeve disappears behind the cover in the final pose.
      // Restore its volume across the forearm while it is exposed.
      const centre = 26 * smoothstep(0, 88, along);
      const width = .64 + 1.18 * smoothstep(56, 132, along);
      const pad = (64 * Math.tanh((normal + centre) / 64) * width + centre) *
        puff * (1 - smoothstep(122, 211, along));
      x -= pad * uy;
      y += pad * ux;
      const curl = -.28 * lift * smoothstep(128, 257, along) * (1 - smoothstep(60, 255, Math.abs(normal)));
      if (curl) [x, y] = rotAround(x, y, wx, wy, curl);
      const [dx, dy] = rot2D(x - fx, y - fy, wristAngle + swing);
      const [sx, sy] = rot2D(x - ex, y - ey, lean + swing);
      return [
        (px + layer.handScale * dx) * (1 - w) + (ax + sx) * w,
        (py + layer.handScale * dy) * (1 - w) + (ay + sy) * w,
      ];
    };
  }

  _bookReach(state, dt) {
    const target = this.armPose === "book" ? 1 : state.performance?.armBook || 0;
    // A restored URL and still-frame exports start in the requested pose.
    // Reversing the button or interrupting a clip continues from this frame.
    if (!dt || this.bookReach == null) return this.bookReach = target;
    const step = dt / .86;
    this.bookReach += Math.max(-step, Math.min(step, target - this.bookReach));
    return this.bookReach;
  }

  _renderLayer(layer, state, reach = this.armPose === "book" ? 1 : state.performance?.armBook || 0) {
    if (layer.outfit && layer.outfit !== this.outfit) return;
    const cue = state.performance;
    if (layer.armPose && this.charDef.skeleton.foxHead) reach = foxArmPhase(layer, reach);
    const armPose = reach > .32 ? "book" : "free";
    if (layer.armPose && layer.armPose !== armPose) return;
    if (layer.hairStyle && layer.hairStyle !== this.hairStyle) {
      // Fallback to "long" if short texture doesn't exist
      const hasAlt = layer.altTex && Boolean(this.textures[layer.altTex]);
      if (!hasAlt) return;
    }
    const chn = state.chains;
    const sp = state.springs;
    const texName = layer.tex;
    const mKey = layer.mesh || texName;

    switch (layer.type) {
      case "floating_fx": {
        if (!this.textures[texName]) return;
        const ph = layer.phase ?? 0.0;
        const rotSign = layer.rotSign ?? 1;
        const starBoost = 1 + (state.starBurst || 0) * 0.45;
        this._drawMesh(
          mKey,
          texName,
          (_u, _v, wx, wy, e) => {
            const cx = e.x + e.w * 0.5;
            const cy = e.y + e.h * 0.5;
            const pulse = starBoost * (0.94 + 0.06 * Math.sin(state.time * 2.6 + ph));
            const rot = Math.sin(state.time * 1.25 + ph) * 0.16 + rotSign * ((state.starBurst || 0) * 0.35 + state.bodyZ * 0.25);
            const [rx, ry] = rot2D((wx - cx) * pulse, (wy - cy) * pulse, rot);
            return [
              cx - state.angleX * 22 - state.bodyX * 14 + rx,
              cy + Math.sin(state.time * 1.85 + ph) * 18 - state.bodyY * 10 + ry,
            ];
          },
          layer.alpha ?? 0.90
        );
        break;
      }

      case "articulated_wing": {
        if (!this.textures[texName]) return;
        const sign = layer.sign ?? -1; // -1 for Right wing (viewer left), +1 for Left wing (viewer right)
        const pivX = layer.pivot[0];
        const pivY = layer.pivot[1];
        const spr = sign < 0 ? sp.wingL : sp.wingR;
        const span = layer.span ?? 320.0;
        // Only the far wing recedes with the shoulder, leaving the
        // established membrane and wingbeat animation at full range.
        const tuck = (layer.turnTuck ?? 0) * Math.max(0, sign * state.bodyX);
        this._drawMesh(mKey, texName, (_u, _v, wx, wy) => {
          const dx = wx - pivX;
          const dy = wy - pivY;
          const outward = Math.max(0.0, sign * dx);
          const rootW = smoothstep(-20.0, 55.0, sign * dx);
          const tipT = Math.min(1.25, outward / span) * rootW;
          const wing = (cue?.wingLift || 0) * sign + (cue?.wingBank || 0);
          const flapAng = spr.x * 0.26 * rootW + spr.y * 0.12 * tipT * sign - .45 * wing * rootW;
          const foldScaleX = 1 - ((state.wingFold || 0) * .24 + (cue?.wingTuck || 0) * .29 + tuck) * rootW;
          const [rx, ry] = rot2D(dx * foldScaleX, dy, flapAng);
          const tipLift = -spr.y * 18.0 * tipT * tipT + Math.sin(state.time * 2.1 - tipT * 1.8) * 4.5 * tipT;
          return this._bodyTransform(pivX + rx, pivY + ry + tipLift, state, layer.torsoZ ?? -0.18);
        });
        break;
      }

      case "back_curtain": {
        if (!this.textures[texName]) return;
        const isShortMode = layer.shortMode === true;
        const ampX = layer.ampX ?? (isShortMode ? 28.0 : 86.0);
        const ampY = layer.ampY ?? (isShortMode ? 12.0 : 38.0);
        const headDepth = layer.headZ ?? -0.62;
        const bodyDepth = layer.bodyZ ?? -0.22;
        if (isShortMode) {
          this._drawMesh(mKey, texName, (u, v, wx, wy) => {
            const crownW = 1.0 - smoothstep(0.54, 0.96, v) * 0.22;
            const bobTipT = smoothstep(0.42, 1.0, v);
            const bobW = Math.pow(bobTipT, 1.35);
            const wL = Math.max(0, 1.0 - u * 2.0);
            const wR = Math.max(0, u * 2.0 - 1.0);
            const wC = 1.0 - wL - wR;
            const [dxL, dyL] = chn.hairBackL.sample(bobTipT * 0.72);
            const [dxC, dyC] = chn.hairBackC.sample(bobTipT * 0.72);
            const [dxR, dyR] = chn.hairBackR.sample(bobTipT * 0.72);
            const chainX = (dxL * wL + dxC * wC + dxR * wR) * ampX * bobW;
            const chainY = (dyL * wL + dyC * wC + dyR * wR) * ampY * bobW;
            const flareOut = (u - 0.5) * ((state.breath - 0.5) * 4.5) * bobW;
            const bundlePhase = Math.sin(u * Math.PI * 3.0) * 1.1;
            const curlWave = Math.sin(state.time * 2.4 - v * 2.6 + bundlePhase) * 4.2 * bobW;
            const curlLift = Math.cos(state.time * 1.95 - v * 2.2 + bundlePhase) * 2.0 * bobW;
            const [hx, hy] = this._headTransform(wx, wy, state, headDepth, 'rear');
            const [bx, by] = this._bodyTransform(wx, wy, state, bodyDepth);
            return [
              hx * crownW + bx * (1 - crownW) + chainX + flareOut + curlWave,
              hy * crownW + by * (1 - crownW) + chainY + curlLift,
            ];
          });
        } else {
          const crownRange = layer.crownRange || [0.03, 0.36];
          const waveStart = layer.waveStart ?? 0.06;
          const yawLag = layer.yawLag ?? 20.0;
          const bodyAnchorOnly = layer.bodyOnly === true;
          const shape = layer.silhouette;
          const tone = !shape ? [1, 1, 1] : (u, v) => {
            const inner = (1 - smoothstep(.055, .24, Math.abs(u - .5))) *
              smoothstep(.04, .16, v) * (1 - smoothstep(.36, .67, v));
            return shape.shade.map(k => 1 - (1 - k) * inner);
          };
          this._drawMesh(mKey, texName, (u, v, wx, wy) => {
            if (shape) {
              const widths = shape.widths;
              let k = 1;
              while (v > widths[k][0]) k++;
              const [a, wa] = widths[k-1], [b, wb] = widths[k];
              const span = wa + (wb - wa) * smoothstep(a, b, v);
              wx = shape.cx + (wx - shape.cx) * span;
              wy = shape.top + (shape.end - shape.top) * v;
            }
            const crownW = bodyAnchorOnly ? 0.0 : 1.0 - smoothstep(crownRange[0], crownRange[1], v);
            const waveT = smoothstep(waveStart, 1.0, v);
            const wL = Math.max(0, 1.0 - u * 2.0);
            const wR = Math.max(0, u * 2.0 - 1.0);
            const wC = 1.0 - wL - wR;
            const [dxL, dyL] = chn.hairBackL.sample(waveT);
            const [dxC, dyC] = chn.hairBackC.sample(waveT);
            const [dxR, dyR] = chn.hairBackR.sample(waveT);
            const chainX = (dxL * wL + dxC * wC + dxR * wR) * ampX + (cue?.trail || 0) * waveT * 62;
            const chainY = (dyL * wL + dyC * wC + dyR * wR) * ampY;
            const flareOut = (u - 0.5) * ((state.breath - 0.5) * 8.0) * waveT;
            const bundlePhase = Math.sin(u * Math.PI * 3.0) * 1.15;
            const curlWave = Math.sin(state.time * 2.15 - v * 4.4 + bundlePhase) * (layer.rippleX ?? 13.5) * Math.pow(waveT, 1.25);
            const curlLift = Math.cos(state.time * 1.75 - v * 3.4 + bundlePhase) * (layer.rippleY ?? 5.2) * Math.pow(waveT, 1.25);
            const [bx, by] = this._bodyTransform(wx, wy, state, bodyDepth);
            if (bodyAnchorOnly) {
              return [bx + chainX + flareOut + curlWave, by + chainY + curlLift];
            }
            const [hx, hy] = this._headTransform(wx, wy, state, headDepth, 'rear');
            return [
              hx * crownW + bx * (1 - crownW) - state.angleX * yawLag * (1 - crownW) + chainX + flareOut + curlWave,
              hy * crownW + by * (1 - crownW) + chainY + curlLift,
            ];
          }, 1, tone);
        }
        break;
      }

      case "held_prop": {
        if (layer.elbow) {
          this._drawMesh(mKey, texName, this._bookArm(layer, state, reach));
          break;
        }
        // Upper sleeves and the archived pose retain their original weights.
        this._drawMesh(mKey, texName, (_u, v, x, y) => {
          // Enter on a bent elbow and keep the book and gripping fingers
          // on one rigid transform. The two poses never draw extra hands.
          const gather = 1 - smoothstep(.27, .98, reach);
          if (gather && layer.tex === "book_grip") {
            [x, y] = rotAround(x, y, 1202, 921, -1.18 * gather);
          } else if (gather && layer.followChin) {
            [x, y] = rotAround(x, y, 744, 864, 2.40 * gather * gather);
          }
          if (layer.tex === "book_grip") {
            const lift = (cue?.bookLift || 0) * (1 - smoothstep(1050, 1250, x));
            y -= 46 * lift;
            x += 15 * lift;
          }
          if (layer.followChin) y -= 15 * (1 - smoothstep(.0, .45, v));
          const [bx, by] = this._bodyTransform(x, y, state, .24);
          if (!layer.followChin) return [bx, by];
          const follow = .67 * (1 - smoothstep(.04, .45, v));
          const [hx, hy] = this._headTransform(x, y, state, .17);
          return [bx + (hx - bx) * follow, by + (hy - by) * follow];
        });
        break;
      }

      case "brush_tail": {
        // The tuft curls back towards the skirt. Integrate rotations of the
        // *rest segments*, then carry the cross-sections along the spine.
        // Rotating each row around the hip would stretch the white tip.
        const entry = this.textures[texName].entry;
        const spine = layer.centreline;
        const rows = layer.grid[1];
        const q = state.tailSwishQ;
        const bones = state.tailAngles;
        const sample = (curve, t) => {
          const f = t * (curve.length - 1);
          const i = Math.min(curve.length - 2, Math.floor(f));
          return curve[i] + (curve[i+1] - curve[i]) * (f-i);
        };
        const frames = [];
        let x = entry.x + spine[0] * entry.w, y = entry.y, arc = 0;
        for (let row=0; row<=rows; row++) {
          const v = row / rows;
          const ref = entry.x + sample(spine,v) * entry.w;
          const dx = row ? ref - frames[row-1].ref : 0;
          const dy = row ? entry.h / rows : 0;
          arc += Math.hypot(dx,dy);
          const t = Math.min(1, Math.max(0, (arc - layer.anchorLength) / layer.freeLength));
          const flex = smoothstep(0, .78, t);
          const sway = .074 * Math.sin(state.time * 1.42 - 2.3*t)
                     + .031 * Math.sin(state.time * 2.16 - 3.7*t);
          const response = .065 * Math.tanh(sample(bones,t) - bones[0]);
          const sweep = .42 * sample(q, t) * state.tailSwishScale;
          const curl = (cue?.plumeCurl || 0) * (.55 + .45*t);
          const angle = flex * (sway + response) + smoothstep(0,.55,t)*(sweep + curl);
          const cos = Math.cos(angle), sin = Math.sin(angle);
          x += dx*cos - dy*sin;
          y += dx*sin + dy*cos;
          frames.push({ref,x,y,cos,sin});
        }
        this._drawMesh(mKey,texName,(_u,v,wx) => {
          const f=frames[Math.round(v*rows)];
          const offset=wx-f.ref;
          return this._bodyTransform(f.x+offset*f.cos,f.y+offset*f.sin,state,.09);
        },1,(_u,v)=>[1,1,1, layer.behindDress ? 1-smoothstep(.42,.52,v) : smoothstep(.23,.39,v)]);
        break;
      }

      case "dragon_arm": {
        drawDragonArm(this, layer, state);
        break;
      }
      case "dragon_tail": {
        const root = this._bodyTransform(...layer.root, state, -0.15);
        const frames = dragonTail(layer, state, root);
        this._drawMesh(mKey, texName, (u, v) => {
          const p = frames[Math.round(v * (frames.length - 1))];
          const off = (u - p.u) * layer.width;
          return [p.x + p.c * off, p.y - p.s * off];
        });
        break;
      }
      case "whip_tail": {
        this._drawTailSpine(layer, state);
        break;
      }

      case "cloth_pendulum": {
        if (!this.textures[texName]) return;
        const pivX = layer.pivot[0];
        const pivY = layer.pivot[1];
        const chain = chn[layer.chain || "coatTailR"] || chn.coatTailR;
        const swingGain = layer.swingGain ?? 0.24;
        const rippleAmp = layer.rippleAmp ?? 0.032;
        const rigidStartV = layer.rigidTipStartV ?? 1.0;
        const freeStartV = layer.freeStartV ?? 0.0;
        const torsoZ = layer.torsoZ ?? -0.05;
        this._drawMesh(mKey, texName, (_u, v, wx, wy) => {
          const vActive = Math.max(0.0, (v - freeStartV) / Math.max(0.05, 1.0 - freeStartV));
          const vCap = Math.min(rigidStartV, vActive);
          const normT = vCap / Math.max(0.05, rigidStartV);
          const [cx] = chain.sample(normT);
          const swing = cx * swingGain * Math.pow(normT, 1.06) + Math.sin(state.time * 2.2 - vCap * 2.4) * rippleAmp * vCap;
          const [rx, ry] = rotAround(wx, wy, pivX, pivY, -swing);
          return this._bodyTransform(rx, ry, state, torsoZ);
        });
        break;
      }

      case "torso_dome": {
        if (!this.textures[texName]) return;
        const gl = this.gl;
        const domeX0 = layer.domeCenterX ?? this.charDef.skeleton.headPivot[0];
        const domeHalfW = layer.domeHalfW ?? 145.0;
        const domeYRange = layer.domeYRange || [520.0, 610.0, 940.0, 1080.0];
        // A bowed chin reaches the raised corners of the V earlier on a
        // turn. Let the collar return to its painted height at full bow.
        const bow = layer.collarBow;
        const settle = bow ? smoothstep(bow.start, bow.end, -state.angleY * (1 + bow.turn * Math.abs(state.angleX))) : 0;
        gl.enable(gl.STENCIL_TEST);
        gl.stencilFunc(gl.ALWAYS, 5, 0xff);
        gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
        gl.stencilMask(0xff);
        this._drawMesh(mKey, texName, (_u, _v, wx, wy) => {
          if (layer.collarFit) {
            // Register the two halves together and ease out before the shoulders.
            const fit = (1 - smoothstep(52, 177, Math.abs(wx - domeX0))) * (1 - smoothstep(605, 738, wy));
            wx += layer.collarFit[0] * fit;
            wy += layer.collarFit[1] * fit * (1 - settle);
          }
          if (cue?.hemWave) {
            const cloth = smoothstep(1000, 1560, wy) * (1 - smoothstep(1830, 2020, wy));
            const d = (wx - domeX0) / 505;
            // Leave the legs and the centre front seam at rest.
            const wave = cue.hemWave * cloth * smoothstep(.16, .65, Math.abs(d));
            wx += 24 * wave;
            wy -= 27 * wave * Math.sin(d * 4 + (wy-1600)*.005);
          }
          const centerTorsoX = Math.max(0.0, 1.0 - Math.pow((wx - domeX0) / domeHalfW, 2));
          const torsoDomeY = smoothstep(domeYRange[0], domeYRange[1], wy) * (1.0 - smoothstep(domeYRange[2], domeYRange[3], wy));
          const torsoZ = 0.08 + 0.34 * centerTorsoX * torsoDomeY;
          return this._bodyTransform(wx, wy, state, torsoZ);
        });
        gl.stencilFunc(gl.EQUAL, 5, 0xff);
        gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
        gl.stencilMask(0x00);
        if (layer.chinShadow?.alpha !== 0) this._drawChinNeckShadow(layer.chinShadow, state);
        gl.disable(gl.STENCIL_TEST);
        break;
      }

      case "bell_arm": {
        if (!this.textures[texName]) return;
        const isR = layer.side === "R";
        const sockX = layer.socket[0];
        const sockY = layer.socket[1];
        const elbX = layer.elbow[0];
        const elbY = layer.elbow[1];
        const wristLockY = layer.wristLockY ?? 1065.0;
        const sleeveStartY = layer.sleeveStartY ?? 720.0;
        const weldRange = layer.weldRange || [780.0, 675.0];
        const floorWeldRange = layer.floorWeldRange || null;
        const shSeamX = layer.shoulderSeamX || (isR ? [798.0, 730.0] : [1082.0, 1150.0]);
        const shSeamY = layer.shoulderSeamY || [690.0, 755.0];
        const pendGain = layer.pendGain ?? 0.14;
        const slChain = chn[layer.chain || (isR ? "sleeveR" : "sleeveL")];

        const breathArm = (state.breath - 0.5) * 0.052;
        const gesture = (isR ? state.armRRot : state.armLRot) || 0;
        const salute = layer.ribbonSwing && layer.elbowShare ? cue?.salute || 0 : 0;
        const rest = layer.restAngles ? (1 - salute) * (1 - smoothstep(0, .46, Math.abs(gesture))) : 0;
        const bias = rest * (layer.restAngles?.[0] ?? 0);
        const wristBias = rest * (layer.restAngles?.[1] ?? 0);
        const share = layer.elbowShare ?? 0;
        const fold = (isR ? -1 : 1) * salute;
        const bend = .42 * fold + share * (gesture + (state.elbowLag?.[layer.side] || 0)) * (layer.rotationGain ?? 1);
        // A formal bow both raises and turns the wide silk sleeves.
        // Spread the bend across the fabric, ending before the gloves.
        const bendReach = (layer.bendReach ?? 62) + 118 * salute;
        const baseRot = .06 * fold + gesture * (1 - share) + (isR ? breathArm : -breathArm) +
          (state.shoulderRoll || 0) * 0.045;
        const lift = layer.silkPivot ? smoothstep(.02, .32, gesture * (isR ? 1 : -1)) : 0;
        const centre = salute ? this._bodyTransform(963, wristLockY, state, .06)[0] : 0;

        const deform = hand => (_u, _v, wx, wy) => {
          const floorWeldW = floorWeldRange ? smoothstep(floorWeldRange[0], floorWeldRange[1], wy) : 0.0;
          const floorFree = 1.0 - floorWeldW;
          const shW = Math.max(
            smoothstep(shSeamX[0], shSeamX[1], wx),
            smoothstep(shSeamY[0], shSeamY[1], wy)
          ) * floorFree;
          const wyClamped = Math.min(wristLockY, wy);
          const tSleeve = smoothstep(sleeveStartY, wristLockY, wyClamped);
          const [slX, slY] = slChain.sample(tSleeve);
          const bellClothOnly =
            smoothstep(sleeveStartY + 35.0, wristLockY - 105.0, wy) *
            (1.0 - smoothstep(wristLockY - 25.0, wristLockY + 15.0, wy));
          const pendAng = (slX * pendGain + Math.sin(state.time * 1.95 - tSleeve * 1.8) * 0.020 * tSleeve) * tSleeve * floorFree;
          let ex = wx, ey = wy + slY * 6.0 * bellClothOnly;
          // The hand rotates as one piece about the cuff. On Qwen the
          // trailing silk shares its texture, but not the wrist weights.
          let palm = 0;
          if (layer.wrist) {
            const [x, y] = layer.wrist;
            const outward = (isR ? -1 : 1) * (wx - x);
            palm = layer.handTex ? Number(hand) : layer.ribbonSwing
              ? smoothstep(-24, 0, outward - .40 * (wy - y)) * (1 - smoothstep(1280, 1320, wy))
              : layer.cuffWidth ? smoothstep(-layer.cuffWidth, -38, outward) : 1;
            const flex = smoothstep(y - (layer.flexReach ?? 22) + 12 * salute, y + 15 + 28 * salute, wy) * palm;
            // On a gathered sleeve, let the tied bow and frill turn
            // with the resting wrist. Dynamic flex stays at the joint.
            const cuff = layer.cuffEase
              ? smoothstep(y - layer.cuffEase[0], y - layer.cuffEase[1], wy) : flex;
            const droop = (layer.wristDrop ?? 0) * gesture * smoothstep(.17, .82, Math.abs(gesture));
            [ex, ey] = rotAround(ex, ey, x, y, ((state.wrist?.[layer.side] || 0) - droop + (isR ? .78 : .81) * fold) * flex + wristBias * cuff);
          }
          if (layer.ribbonSwing && wy > wristLockY && !hand) {
            // Counter-rotate about the cuff. The trailing ribbon hangs
            // down instead of extending the hand by another arm length.
            const free = smoothstep(0, 195, wy - wristLockY);
            // Turn each hanging cross-section as a whole around the cuff
            // during a bow, so the embroidered border can fall vertically.
            const pivot = salute ? wx + (layer.wrist[0] - wx) * salute : wx;
            [ex, ey] = rotAround(ex, ey, pivot, wristLockY, (layer.ribbonSwing - 1) * (baseRot + bias + bend) * free * (1 - palm));
          }
          const gather = layer.armPose === "free" ?
            (isR ? -1 : 1) * .82 * smoothstep(0, .4, reach) * smoothstep(elbY - 90, elbY + 98, wy) : 0;
          // Only the sleeve bends across the joint. Beyond the cuff the
          // palm inherits the whole forearm rotation plus its own wrist.
          const flexion = bend * smoothstep(elbY - bendReach, elbY + bendReach, wy);
          const [eRx, eRy] = rotAround(ex, ey, elbX, elbY, pendAng + gather + flexion);
          const angle = baseRot * (layer.rotationGain ?? 1) + bias;
          let upperX = eRx, upperY = eRy;
          const fit = layer.shoulderFit;
          if (fit) {
            // Adjust perpendicular to the humerus, tapering into the
            // gathered cuff. The bodice edge and forearm stay attached.
            const out = isR ? -1 : 1;
            const y = eRy - sockY;
            const lift = smoothstep(.055, .42, -out * angle);
            const band = smoothstep(-48, 8, y) * (1 - smoothstep(60, fit.end, y));
            const across = out * (eRx - sockX) - fit.offset - fit.slope * y;
            const press = fit.taper * lift * band * shW * across / (1 + fit.slope ** 2);
            upperX -= out * press;
            upperY += fit.slope * press;
          }
          let [sRx, sRy] = rotAround(upperX, upperY, sockX, sockY, angle * shW);
          if (lift) {
            // The gold shoulder trim is painted on the bodice. Release
            // the outer sleeve below the seam as the arm swings out.
            const [x, y] = rotAround(eRx, eRy, ...layer.silkPivot, baseRot * smoothstep(778, 974, wy));
            sRx += (x - sRx) * lift;
            sRy += (y - sRy) * lift;
          }
          const [ax, armY] = this._armWorldTransform(sRx, sRy, sockX, sockY, wy, weldRange, state);
          const ay = armY - salute * (isR ? 108 : 115) * smoothstep(730, 1125, wy);
          if (layer.silkPivot && !hand) {
            // Gather the inner edges after the travelling wave, keeping
            // some width even at the tightest fold. The glove stays free.
            const t = smoothstep(wristLockY, 2010, wy);
            const billow = (cue?.silkWave || 0) * Math.sin(4.5 * t) + slX;
            const hang = smoothstep(wristLockY, 1710, wy);
            const x = ax + t * 76 * billow + (22 * hang - 33 * t) * fold;
            const inward = Math.max(0, 90 + (x - centre) * (isR ? 1 : -1));
            const tuck = .88 * (inward - 65 * Math.tanh(inward / 65));
            return [x + fold * tuck, ay - 42 * t * billow ** 2];
          }
          if (layer.drapeStart && wy > layer.drapeStart) {
            // Let the hanging silk follow the cuff's displacement. Applying
            // the full shoulder rotation down to the hem bends it into a kink.
            const fall = smoothstep(layer.drapeStart, floorWeldRange[1], wy);
            const blend = smoothstep(layer.drapeStart, wristLockY + 220, wy);
            const [cx, cy] = rotAround(wx, wristLockY, sockX, sockY, baseRot);
            const [hx, hy] = this._armWorldTransform(cx, cy, sockX, sockY, wristLockY, weldRange, state);
            const [fx, fy] = this._bodyTransform(wx, wristLockY, state, .06);
            const [bx, by] = this._bodyTransform(wx, wy, state, .06);
            const wave = 24 * slX * Math.sin(Math.PI * fall);
            const dx = (hx - fx) * (1 - fall) + wave;
            const dy = (hy - fy) * (1 - fall);
            return [ax + (bx + dx - ax) * blend, ay + (by + dy - ay) * blend];
          }
          if (floorWeldW <= 0.001) return [ax, ay];
          const [bx, by] = this._bodyTransform(wx, wy, state, 0.06);
          return [ax * floorFree + bx * floorWeldW, ay * floorFree + by * floorWeldW];
        };
        this._drawMesh(mKey, texName, deform(false));
        if (layer.handTex) {
          const hand = deform(true);
          if (this._gloves) this._gloves.push([layer.handTex, hand]);
          else this._drawMesh(layer.handTex, layer.handTex, hand);
        }
        break;
      }

      case "neck": {
        const gl = this.gl;
        if (layer.contact) {
          gl.enable(gl.STENCIL_TEST);
          gl.stencilMask(0xff);
          // Exclude sub-percent paint noise from the contact mask.
          gl.uniform1f(this.uAlphaDiscard, 0.04);
          gl.stencilFunc(gl.ALWAYS, 4, 0xff);
          gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
        }
        const occlusion = layer.collarRim && ((u, _v, _x, y) => {
          const [edge, depth] = layer.collarRim;
          const rim = edge + depth * (1 - smoothstep(0, .25, Math.abs(u - .5)));
          const shade = smoothstep(rim - 9, rim + 1, y);
          return [1 - .034 * shade, 1 - .13 * shade, 1 - .103 * shade];
        });
        this._drawMesh(mKey, texName, (_u, _v, wx, wy) => {
          const w = 1 - smoothstep(layer.chin - 62, layer.anchor, wy);
          const [hx, hy] = this._headTransform(wx, wy, state, .10, 'neck');
          const [bx, by] = this._bodyTransform(wx, wy, state, .08);
          return [bx + (hx - bx) * w, by + (hy - by) * w];
        }, 1, occlusion);
        if (layer.contact) {
          // Follow chin movement on the neck alone. Lifting the head
          // opens the contact shadow without staining hair or cloth.
          gl.uniform1f(this.uAlphaDiscard, 0.003);
          gl.stencilFunc(gl.EQUAL, 4, 0xff);
          gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
          const lift = smoothstep(0, 0.85, state.angleY);
          this._drawChinNeckShadow({ ...layer.contact, follow: 0.93, alpha: layer.contact.alpha * (1 - 0.55 * lift + 0.33 * smoothstep(0, 0.8, -state.angleY)) }, state);
          gl.disable(gl.STENCIL_TEST);
        }
        break;
      }

      case "torso_overlay": {
        if (!this.textures[texName]) return;
        const cx0 = layer.centerX ?? this.charDef.skeleton.headPivot[0];
        const halfW = layer.halfW ?? 145.0;
        const taperY = layer.taperY || [515.0, 585.0];
        this._drawMesh(mKey, texName, (_u, _v, wx, wy) => {
          const centerChest = Math.max(0.0, 1.0 - Math.pow((wx - cx0) / halfW, 2));
          const collarTaper = smoothstep(taperY[0], taperY[1], wy);
          const ovZ = (layer.baseZ ?? 0.08) + 0.34 * centerChest * collarTaper;
          return this._bodyTransform(wx, wy, state, ovZ);
        });
        break;
      }

      case "head_accessory": {
        if (!this.textures[texName]) return;
        const depthZ = layer.depthZ ?? -0.25;
        const chain = layer.chain ? chn[layer.chain] : null;
        const chainSampleT = layer.chainSampleT ?? 0.28;
        const chainGain = layer.chainGain || [14.0, 8.0];
        this._drawMesh(mKey, texName, (_u, _v, wx, wy) => {
          if (chain) {
            const [bx, by] = chain.sample(chainSampleT);
            return this._headTransform(wx + bx * chainGain[0], wy + by * chainGain[1], state, depthZ, layer.surface);
          }
          return this._headTransform(wx, wy, state, depthZ, layer.surface);
        });
        break;
      }

      case "soft_ear": {
        if (!this.textures[texName]) return;
        const sign = layer.sign ?? -1;
        const pivX = layer.pivot[0];
        const pivY = layer.pivot[1];
        const spr = sign < 0 ? sp.earL : sp.earR;
        const span = layer.span ?? 185.0;
        const flatGain = layer.flatGain ?? 1.0;
        const twitchGain = layer.twitchGain ?? 1.0;
        const depthZ = layer.depthZ ?? -0.15;
        this._drawMesh(mKey, texName, (_u, _v, wx, wy) => {
          const dx = wx - pivX;
          const dy = wy - pivY;
          const outward = sign * dx;
          const rootW = smoothstep(layer.rootIn ?? -28.0, layer.rootOut ?? 58.0, outward);
          const tipDist = Math.min(1.30, Math.hypot(dx, dy) / span) * rootW;
          const flat = (state.earFlat + sign * (cue?.earBias || 0)) * flatGain;
          const ang = sign * flat * (0.62 * rootW + 0.26 * tipDist) + spr.x * 0.145 * twitchGain * tipDist;
          const dyScaled = dy * (1.0 - Math.max(0, flat) * 0.12 * tipDist);
          const [rx, ry] = rot2D(dx, dyScaled, ang);
          const droopY = Math.max(0, flat) * 26.0 * tipDist * tipDist + spr.y * 12.0 * twitchGain * tipDist;
          return this._headTransform(pivX + rx, pivY + ry + droopY, state, depthZ, layer.surface ?? 'ear');
        });
        break;
      }

      case "dangling_charm": {
        if (!this.textures[texName]) return;
        const pivX = layer.pivot[0];
        const pivY = layer.pivot[1];
        const attach = layer.attach || "head";
        const depthZ = layer.depthZ ?? 0.05;
        const swingGain = layer.swingGain ?? 0.52;
        const freeStartV = layer.freeStartV ?? 0.0;
        const chain = layer.chain ? chn[layer.chain] : null;
        const spr = sp[layer.spring || "charmL"];
        if (layer.hinge) {
          // The projection moves the hook only. A rigid pendant hangs in
          // world space, so perspective and head roll cannot stretch it.
          const [ax, ay] = layer.hinge === 'body'
            ? this._bodyTransform(pivX, pivY, state, depthZ)
            : this._headTransform(pivX, pivY, state, depthZ, layer.hinge);
          const beat = (texName === 'music_note' ? cue?.noteBeat
            : texName === 'flute' ? cue?.fluteBeat : 0) || 0;
          const angle = .31 * Math.tanh((beat - spr.x * swingGain) / .31);
          const c = Math.cos(angle), s = Math.sin(angle);
          this._drawMesh(mKey, texName, (_u, _v, x, y) => {
            if (layer.fixedTop && y < pivY)
              return this._headTransform(x, y, state, depthZ, layer.hinge);
            return [ax + (x - pivX) * c - (y - pivY) * s,
              ay + (x - pivX) * s + (y - pivY) * c];
          });
          break;
        }
        if (layer.tassel) {
          const anchor = this._headTransform(pivX, pivY, state, depthZ, 'fringe');
          this._drawMesh(mKey, texName, foxBell(layer, state, anchor));
          break;
        }
        this._drawMesh(mKey, texName, (_u, v, wx, wy) => {
          const wFree = smoothstep(freeStartV, Math.min(1.0, freeStartV + 0.35), v);
          let rawVal = 0;
          if (chain) {
            rawVal = chain.sample(0.45)[0];
          } else if (spr) {
            rawVal = spr.x * 0.12;
          }
          const tilt = attach === "head" ? state.angleZ * 0.24 : state.bodyZ * 0.18;
          const accent = texName === "flute" ? cue?.fluteBeat : texName === "music_note" ? cue?.noteBeat :
            texName.startsWith("bell_") ? cue?.bellBeat : 0;
          const swing = ((accent || 0) + rawVal * swingGain + (layer.rollGain ?? 1) * tilt) * (layer.pivotAll ? 1.0 : wFree);
          const [rx, ry] = rotAround(wx, wy, pivX, pivY, swing);
          if (attach === "body") {
            return this._bodyTransform(rx, ry, state, depthZ);
          }
          return this._headTransform(rx, ry, state, depthZ, 'fringe');
        });
        break;
      }

      case "face_stack": {
        this._renderFaceStack(layer, state);
        break;
      }

      case "front_braid":
      case "sidelock_pendulum": {
        if (!this.textures[texName]) return;
        const chain = chn[layer.chain || "hairSideL"] || chn.hairSideL;
        const weldV = layer.weldEndV ?? 0.07;
        const followRange = layer.headFollowRange || [0.08, 0.56];
        const followMaxDrop = layer.headFollowDrop ?? 1.0;
        const sampleScale = layer.sampleScale ?? 1.0;
        const ampX = layer.ampX ?? 56.0;
        const ampY = layer.ampY ?? 22.0;
        const rippleAmp = layer.rippleAmp ?? 5.2;
        const liftFactor = layer.liftFactor ?? 6.0;
        const headZ = layer.headZ ?? 0.63;
        const bodyZ = layer.bodyZ ?? 0.36;

        this._drawMesh(mKey, texName, (_u, v, wx, wy) => {
          const headFollow = 1.0 - smoothstep(followRange[0], followRange[1], v) * followMaxDrop;
          const sWaveT = smoothstep(weldV, 1.0, v);
          const physW = Math.pow(sWaveT, 1.28);
          const [cx, cy] = chain.sample(sWaveT * sampleScale);
          const fan = layer.type === "front_braid" ? (cue?.braidFan || 0) : 0;
          const ripple = (Math.sin(state.time * 2.25 - v * 3.1) * rippleAmp + fan * (layer.fanRange ?? 113)) * physW;

          const [hx, hy] = this._headTransform(wx, wy, state, headZ, 'locks');
          const [bx, by] = this._bodyTransform(wx, wy, state, bodyZ);
          return [
            hx * headFollow + bx * (1 - headFollow) + cx * ampX * physW + ripple,
            hy * headFollow + by * (1 - headFollow) + cy * ampY * physW - (Math.abs(cx) * liftFactor + 24 * fan * fan) * physW,
          ];
        });
        break;
      }

      case "front_bangs": {
        if (!this.textures[texName]) return;
        const weldLeftU = layer.weldLeftU ?? 0.18;
        const weldSpanU = layer.weldSpanU ?? 0.64;
        const tipRangeV = layer.tipRangeV || [0.24, 0.90];
        const ampX = layer.ampX ?? 30.0;
        const ampY = layer.ampY ?? 14.0;
        const bangs = (u, v, wx, wy) => {
          if (layer.crown) {
            const { cx, lift, topY, endY, spread } = layer.crown;
            const height = 1 - smoothstep(topY, endY, wy);
            const width = 1 - smoothstep(endY - 55, endY + 26, wy);
            wx += (wx - cx) * width * spread + (layer.crown.offsetX ?? 0) * height;
            wy -= lift * height;
          }
          if (layer.fringeLift) {
            const t = (wx - layer.templeX) / 72;
            wy -= layer.fringeLift * Math.exp(-((t + .62) ** 2) - ((wy - layer.eyeY) / 35) ** 2);
          }
          const centerMask = Math.sin(Math.max(0, Math.min(1, (u - weldLeftU) / weldSpanU)) * Math.PI);
          const tipT = smoothstep(tipRangeV[0], tipRangeV[1], v);
          const tipW = Math.pow(tipT, 1.32) * centerMask;
          const [fx, fy] = chn.hairFront.sample(tipT);
          const strandWave = Math.sin(u * Math.PI * 2.5 + state.time * 2.45 - v * 1.6) * 2.4 * tipW;
          const frontZ = layer.depthZ ?? (0.46 + 0.17 * smoothstep(0.0, 0.45, v));
          const head = this._headTransform(
            wx + fx * ampX * tipW + strandWave,
            wy + fy * ampY * tipW,
            state,
            layer.softShadow ? frontZ - .115 : frontZ, 'fringe'
          );
          // A continuous fringe sheet can also include both trailing locks.
          // Blend each lock into its own chain below the jaw, without a cut edge.
          if (!layer.sideFall || wy <= layer.sideFall[0]) return head;
          const t = smoothstep(layer.sideFall[0], layer.sideFall[1], wy);
          const chain = wx < this.charDef.skeleton.headPivot[0] ? chn.hairSideL : chn.hairSideR;
          const [sx, sy] = chain.sample(t);
          const [bx, by] = this._bodyTransform(wx, wy, state, .36);
          return [
            head[0] + t * (.90 * (bx - head[0]) + sx * 32 + 3 * Math.sin(state.time * 2.25 - v * 3.1)),
            head[1] + t * (.90 * (by - head[1]) + sy * 12 - Math.abs(sx) * 4),
          ];
        };
        if (layer.softShadow) {
          const gl = this.gl;
          gl.enable(gl.STENCIL_TEST);
          gl.stencilFunc(gl.EQUAL, 6, 0xff);
          gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
          this._drawMesh(mKey, texName, (u,v,x,y) => {
            const [hx,hy] = bangs(u,v,x,y);
            return [hx + .7, hy + 3.2 * smoothstep(.2, .55, v)];
          }, layer.softShadow, [.85, .27, .34], false);
          gl.disable(gl.STENCIL_TEST);
        }
        if (layer.lashVeil) {
          // In the dragon sheets the lash tips remain visible through fine silver
          // strands. Reuse the actual lid deformer, only where hair covered it.
          const gl = this.gl;
          gl.enable(gl.STENCIL_TEST);
          gl.stencilMask(0xff);
          gl.stencilFunc(gl.ALWAYS, 7, 0xff);
          gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
          this._drawMesh(mKey, texName, bangs);
          gl.stencilFunc(gl.EQUAL, 7, 0xff);
          gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
          for (const side of ["R", "L"]) {
            this._drawMesh("lash_" + side, "lash_open_" + side, this.lashVertices[side],
              layer.lashVeil, [1, 1, 1], false);
          }
          gl.disable(gl.STENCIL_TEST);
        } else {
          this._drawMesh(mKey, texName, bangs);
        }
        break;
      }

      case "eyebrow": {
        if (!this.textures[texName]) return;
        const sign = layer.sign ?? -1;
        const focus = layer.focus;
        const weight = focus ? smoothstep(.54, .78, -state.browAngle) : 0;
        const tilt = (layer.tiltRange ?? 8) + weight * (focus?.tilt ?? 0);
        const drop = weight * (focus?.drop ?? 0) - state.browY * (layer.liftRange ?? 13);
        const alpha = layer.alpha ?? .82;
        const brush = this.textures[texName].entry;
        const laugh = brush.laughGain ? smoothstep(.34, 1, state.eyeSmile) : 0;
        const tint = layer.tint ?? [1, 1, 1];
        const wash = laugh ? u => {
          const edge = smoothstep(.16, .5, Math.abs(u - .5));
          return [tint[0], tint[1], tint[2], 1 - laugh * (.055 + .26 * edge)];
        } : tint;
        this._drawMesh(
          mKey,
          texName,
          (u, v, wx, wy) => {
            const s = (u - 0.5) * 2;
            if (laugh) {
              const centre = brush.inkAxis[Math.round(u * (brush.inkAxis.length - 1))];
              wy += (v - centre) * brush.h * laugh * brush.laughGain;
            }
            const innerDir = sign * -s;
            const tiltY = -innerDir * state.browAngle * tilt;
            const archY = -Math.abs(state.browAngle) * 2.2 * (1 - s * s);
            return this._headTransform(wx, wy + drop + tiltY + archY, state, 0.52, 'eye');
          },
          alpha + weight * ((focus?.alpha ?? alpha) - alpha), wash, !layer.overFringe
        );
        break;
      }

      case "ahoge_spring": {
        if (!this.textures[texName]) return;
        const pivX = layer.pivot[0];
        const pivY = layer.pivot[1];
        const gain = layer.gain ?? 0.44;
        this._drawMesh(mKey, texName, (u, v, wx, wy) => {
          const tipW = layer.rootAt ? smoothstep(.13, 1, Math.hypot(u - layer.rootAt[0], v - layer.rootAt[1])) :
            Math.pow(1 - v, 1.15);
          const bounceAng = sp.ahoge.x * gain * tipW + Math.sin(state.time * 2.9 - (1 - v) * 1.4) * 0.08 * tipW;
          const [rx, ry] = rotAround(wx, wy, pivX, pivY, bounceAng);
          return this._headTransform(rx, ry + sp.ahoge.y * 12 * tipW, state, layer.depthZ ?? 0.46, layer.surface);
        });
        break;
      }
    }
  }

  render(state, dt) {
    if (!this.ready || !this.charDef) return;
    const gl = this.gl;

    const camSmooth = 1 - Math.exp(-8 * dt);
    this.camCenter[0] += (this.camTargetCenter[0] - this.camCenter[0]) * camSmooth;
    this.camCenter[1] += (this.camTargetCenter[1] - this.camCenter[1]) * camSmooth;

    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const cw = Math.max(1, Math.floor(this.canvas.clientWidth * dpr));
    const ch = Math.max(1, Math.floor(this.canvas.clientHeight * dpr));
    if (this.canvas.width !== cw || this.canvas.height !== ch) {
      this.canvas.width = cw;
      this.canvas.height = ch;
    }

    gl.viewport(0, 0, cw, ch);
    gl.clearColor(0, 0, 0, 0);
    gl.stencilMask(0xff);
    gl.clearStencil(0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);

    gl.useProgram(this.prog);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.STENCIL_TEST);
    gl.uniform1i(this.uUseSoftMask, 0);
    gl.uniform1f(this.uAlphaDiscard, 0.003);

    this.depthScale = 1 + (state.bodyDepth || 0) * .055;
    const fitScale = 1 / this.worldPerPixel(ch);
    gl.uniform2f(this.uViewSize, cw, ch);
    gl.uniform2f(this.uCamCenter, this.camCenter[0], this.camCenter[1]);
    gl.uniform1f(this.uCamScale, fitScale);

    this.wireCaptures.length = 0;

    const sk = this.charDef.skeleton;
    this._projectHead = sk.headTurn || sk.foxHead ? this._headProjection(state) : null;
    const reach = sk.foxHead ? this._bookReach(state, dt) : undefined;
    // Qwen's gloved hands cross above both hanging sleeves, below her braid.
    this._gloves = this.charDef.parts.glove_R ? [] : null;
    for (const layer of this.charDef.layers) {
      if (this._gloves?.length && layer.type !== 'bell_arm') {
        for (const [key, draw] of this._gloves) this._drawMesh(key, key, draw);
        this._gloves = null;
      }
      this._renderLayer(layer, state, reach);
    }

    if (state.performance?.bubbles || state.performance?.notes) this._drawAccents(state);
    this._projectHead = null;

    if (this.showWireframe && this.wireCaptures.length > 0) {
      gl.uniform1i(this.uUseTex, 0);
      gl.uniform1f(this.uAlphaDiscard, 0.0);
      for (const m of this.wireCaptures) {
        const wd = m.data;
        for (let i = 0; i < wd.length; i += 8) {
          wd[i + 4] = 0.30;
          wd[i + 5] = 0.88;
          wd[i + 6] = 1.0;
          wd[i + 7] = 0.32;
        }
        gl.bindVertexArray(m.vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, m.vbo);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, wd);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.wbo);
        gl.drawElements(gl.LINES, m.wireCount, gl.UNSIGNED_SHORT, 0);
      }
      gl.bindVertexArray(null);
    }
  }
}
