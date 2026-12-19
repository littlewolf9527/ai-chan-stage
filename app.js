// AI-Chan Live2D Microkernel — Application Controller & Cartridge Router

import { BioRigController, EXPRESSIONS } from "./engine/physics.js?v=17";
import { MotionPlayer } from "./engine/motions.js?v=14";
import { CharacterRenderer } from "./engine/renderer.js?v=42";
import { FaceAndAudioTracker } from "./engine/tracking.js?v=1";

const canvas = document.getElementById("stage-canvas");
const sidebar = document.getElementById("sidebar");
const sidebarToggle = document.getElementById("sidebar-toggle");
const btnCollapse = document.getElementById("btn-collapse");
const statusLine = document.getElementById("status-line");
const charTitleEl = document.getElementById("char-title");
const charSubtitleEl = document.getElementById("char-subtitle");
const rowHairEl = document.getElementById("row-hair");
const camPreviewWrap = document.getElementById("cam-preview-wrap");
const camVideo = document.getElementById("cam-video");

const renderer = new CharacterRenderer(canvas);
const bio = new BioRigController();
const motions = new MotionPlayer();
const tracker = new FaceAndAudioTracker();

const uiState = {
  charId: "nainai",
  registry: [],
  trackMode: "mouse",
  bgMode: "light",
  hairStyle: "long",
  physScale: 1.0,
  flowScale: 1.0,
  autoShowDemo: false,
  idlePerformTimer: 11.5,
  pointerX: 0,
  pointerY: 0,
  pointerActive: false,
  pointerMoved: false,
  isPanning: false,
  poseOverride: null,
};

const urlParams = new URLSearchParams(window.location.search);
if (window.matchMedia("(max-width: 700px)").matches) sidebar.classList.add("collapsed");
if (urlParams.get("transparent") === "1") {
  uiState.bgMode = "transparent";
  document.body.dataset.bg = "transparent";
  sidebar.classList.add("collapsed");
} else if (urlParams.get("bg") === "dark" || urlParams.get("bg") === "light") {
  uiState.bgMode = urlParams.get("bg");
  document.body.dataset.bg = uiState.bgMode;
}
if (urlParams.get("cam") === "bust" || urlParams.get("cam") === "full") {
  renderer.cameraMode = urlParams.get("cam");
}
if (urlParams.get("hair") === "short") {
  uiState.hairStyle = "short";
  renderer.setHairStyle("short");
}
if (urlParams.get("char")) {
  uiState.charId = urlParams.get("char");
}
const poseParam = urlParams.get("pose");
if (poseParam === "center") {
  uiState.poseOverride = { targetX: 0, targetY: 0, targetZ: 0, bodyPosX: 0, bodyPosY: 0, gazeX: 0, gazeY: 0 };
} else if (poseParam === "left") {
  uiState.poseOverride = { targetX: -0.82, targetY: 0.05, targetZ: -0.22, bodyPosX: -0.45, gazeX: -0.75, gazeY: 0 };
} else if (poseParam === "right") {
  uiState.poseOverride = { targetX: 0.82, targetY: 0.05, targetZ: 0.22, bodyPosX: 0.45, gazeX: 0.75, gazeY: 0 };
} else if (poseParam === "blink") {
  uiState.poseOverride = {
    targetX: 0, targetY: 0, targetZ: 0, bodyPosX: 0, bodyPosY: 0, gazeX: 0, gazeY: 0,
    hasCamEyes: true, eyeLOpen: 0.01, eyeROpen: 0.01, eyeSquint: 0,
  };
}

function setStatus(text) {
  statusLine.textContent = text;
}

function markSegment(root, val) {
  if (!root) return;
  for (const b of root.querySelectorAll("button[data-val]")) {
    b.classList.toggle("active", b.dataset.val === val);
  }
}

function bindSegmented(groupId, onSelect) {
  const root = document.getElementById(groupId);
  root.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-val]");
    if (!btn || btn.disabled) return;
    onSelect(btn.dataset.val, root);
  });
}

markSegment(document.getElementById("seg-bg"), uiState.bgMode);
markSegment(document.getElementById("seg-cam"), renderer.cameraMode);

const exprContainer = document.getElementById("expr-grid");
for (const exp of Object.values(EXPRESSIONS)) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "chip-btn" + (exp.id === "smile" ? " active" : "");
  btn.dataset.expr = exp.id;
  btn.title = `快捷键 ${exp.key}`;
  btn.innerHTML = `<span>${exp.label}</span><kbd>${exp.key}</kbd>`;
  btn.addEventListener("click", () => selectExpression(exp.id));
  exprContainer.appendChild(btn);
}

function selectExpression(id) {
  bio.setExpression(id);
  for (const b of exprContainer.querySelectorAll(".chip-btn")) {
    b.classList.toggle("active", b.dataset.expr === id);
  }
}

const motionKeys = ["Q", "W", "E", "R"];
const motionContainer = document.getElementById("motion-grid");
const partActionContainer = document.getElementById("part-action-grid");

function rebuildMotionAndPartButtons(charDef) {
  motionContainer.innerHTML = "";
  motions.setClips(charDef.motions || []);
  btnAutoMotion.closest(".sec-row").hidden = !motions.clips.length;
  motions.clips.forEach((clip, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip-btn motion-btn";
    btn.dataset.motion = clip.id;
    const hk = motionKeys[idx] || "";
    btn.title = hk ? `快捷键 ${hk}` : "";
    btn.innerHTML = `<span>${clip.label}</span>${hk ? `<kbd>${hk}</kbd>` : ""}`;
    btn.addEventListener("click", () => triggerMotion(clip.id));
    motionContainer.appendChild(btn);
  });

  partActionContainer.innerHTML = "";
  for (const act of charDef.partActions || []) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip-btn";
    btn.dataset.act = act.action;
    if (act.action === "book_toggle") {
      btn.classList.toggle("active", renderer.armPose === "book");
      btn.setAttribute("aria-pressed", String(renderer.armPose === "book"));
    }
    btn.title = act.tip || act.label;
    btn.textContent = act.label;
    btn.addEventListener("click", () => invokePartAction(act.action, btn, act.status));
    partActionContainer.appendChild(btn);
  }
}

// A burst of costume or prop switches can exhaust the browser's history
// budget and strand the next character on the previous URL. Update the
// renderer immediately, but coalesce rapid URL writes to the last choice.
let partTimer, partWrites = 0;
function syncPartUrl(key, value) {
  clearTimeout(partTimer);
  const url = new URL(location.href);
  if (value == null) url.searchParams.delete(key);
  else url.searchParams.set(key, value);
  const changed = url.href !== location.href;
  const defer = changed && partWrites >= 8;
  if (changed && !defer) {
    history.replaceState({}, "", url);
    partWrites++;
  }
  partTimer = setTimeout(() => {
    if (defer) history.replaceState({}, "", url);
    partWrites = 0;
  }, 150);
}

function invokePartAction(actionName, btnEl, statusMsg) {
  switch (actionName) {
    case "book_toggle": {
      const held = renderer.armPose !== "book";
      renderer.armPose = held ? "book" : "free";
      btnEl?.classList.toggle("active", held);
      btnEl?.setAttribute("aria-pressed", String(held));
      syncPartUrl("book", held ? "1" : null);
      statusMsg = held ? "抱书思考" : "放下双手";
      break;
    }
    case "ear_twitch":
      bio.triggerEarTwitch("both");
      break;
    case "airplane_toggle":
      bio.airplaneLock = !bio.airplaneLock;
      if (btnEl) btnEl.classList.toggle("active", bio.airplaneLock);
      bio.triggerEarTwitch("both");
      break;
    case "wing_flap":
      bio.triggerWingFlap();
      break;
    case "wing_fold_toggle":
      bio.wingFoldLock = !bio.wingFoldLock;
      if (btnEl) btnEl.classList.toggle("active", bio.wingFoldLock);
      bio.triggerWingFlap();
      break;
    case "tail_wag":
      bio.triggerTailWag();
      break;
    case "charm_jingle":
      bio.triggerCharmJingle();
      break;
    case "braid_sway":
      bio.triggerBraidSway();
      break;
    case "sleeve_sweep":
      bio.triggerSleeveSweep();
      break;
    case "head_pat":
      bio.triggerHeadPat();
      break;
  }
  if (statusMsg) setStatus(statusMsg);
}

function triggerMotion(id) {
  motions.play(id, bio);
  uiState.idlePerformTimer = 14.0;
  syncMotionButtons(id);
  const mDef = renderer.charDef?.motions?.find((m) => m.id === id);
  if (mDef) setStatus(`动作：${mDef.label}`);
}

function syncMotionButtons(activeId) {
  for (const b of motionContainer.querySelectorAll(".motion-btn")) {
    b.classList.toggle("active", b.dataset.motion === activeId);
  }
}

// The textures are resident. Changing a costume must not reset tracking,
// expressions, a playing clip, pan or zoom.
let outfit = urlParams.get("outfit") || "white";
const wardrobe = document.getElementById("seg-outfit");
function selectOutfit(id) {
  const choices = renderer.charDef?.outfits;
  const selected = choices?.find(o => o.id === id) || choices?.[0];
  if (!selected) return;
  renderer.outfit = outfit = selected.id;
  for (const button of wardrobe.children) {
    const active = button.dataset.val === outfit;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  }
  syncPartUrl("outfit", selected === choices[0] ? null : outfit);
}
bindSegmented("seg-outfit", selectOutfit);

function characterLabel(entry, text = entry?.label) {
  return entry?.wip ? `${text} (WIP)` : text;
}

async function switchCharacter(charId, updateUrl = true) {
  const entry = uiState.registry.find((c) => c.id === charId && c.enabled !== false);
  const targetId = entry ? entry.id : (uiState.registry.find((c) => c.enabled !== false)?.id || "nainai");
  clearTimeout(partTimer);
  partWrites = 0;
  uiState.charId = targetId;
  markSegment(document.getElementById("seg-char"), targetId);

  if (updateUrl) {
    const u = new URL(window.location.href);
    u.searchParams.set("char", targetId);
    u.searchParams.delete("book");
    u.searchParams.delete("outfit");
    window.history.replaceState({}, "", u);
  }

  setStatus(`正在加载 ${characterLabel(entry) || targetId} 超清卡带...`);
  const charDef = await renderer.loadCharacter(targetId, (done, total) => {
    setStatus(`加载超清图层 ${done}/${total}`);
  }, urlParams.get("art"));
  if (!charDef) return null;

  wardrobe.replaceChildren();
  document.getElementById("row-outfit").hidden = !charDef.outfits?.length;
  for (const item of charDef.outfits || []) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.val = item.id;
    button.textContent = item.label;
    wardrobe.appendChild(button);
  }
  if (charDef.outfits) selectOutfit(outfit);
  bio.configure(charDef.physics || {}, charDef.id);
  selectExpression("smile");
  if (!updateUrl && charDef.parts.book_grip && new URLSearchParams(location.search).get("book") === "1") {
    renderer.armPose = "book";
  }
  rebuildMotionAndPartButtons(charDef);

  const title = characterLabel(entry, charDef.title || entry?.label || targetId);
  charTitleEl.textContent = title;
  charSubtitleEl.textContent = charDef.subtitle || "";
  charSubtitleEl.title = charDef.attribution || "";
  document.title = `${title} · AI 娘 Live2D`;

  if (charDef.accentColor) {
    document.documentElement.style.setProperty("--accent", charDef.accentColor);
    document.documentElement.style.setProperty("--accent-soft", charDef.accentSoft || "rgba(141, 123, 255, 0.22)");
    document.documentElement.style.setProperty("--accent-border", charDef.accentBorder || "rgba(164, 148, 255, 0.55)");
  }

  const hasMultiHair = Array.isArray(charDef.hairStyles) && charDef.hairStyles.length > 1;
  rowHairEl.hidden = !hasMultiHair;
  if (!hasMultiHair) {
    renderer.setHairStyle("long");
  } else {
    renderer.setHairStyle(uiState.hairStyle);
    markSegment(document.getElementById("seg-hair"), uiState.hairStyle);
  }

  renderer.zoomMul = 1.0;
  renderer.setCameraMode(renderer.cameraMode, true);
  bio.triggerEarTwitch("both");
  setStatus(`就绪 · ${title} 多级摆物理运行中`);
  return charDef;
}

bindSegmented("seg-track", async (val, root) => {
  if (val === "camera") {
    markSegment(root, "camera");
    setStatus("正在初始化 6DOF 面捕与身体联动...");
    try {
      await tracker.startCamera(camVideo);
      uiState.trackMode = "camera";
      camPreviewWrap.hidden = false;
      setStatus("6DOF 面捕与身体联动运行中");
    } catch {
      uiState.trackMode = "mouse";
      markSegment(root, "mouse");
      camPreviewWrap.hidden = true;
      setStatus("摄像头未授权或不可用，已切回鼠标追踪");
    }
  } else {
    tracker.stopCamera();
    camPreviewWrap.hidden = true;
    uiState.trackMode = val;
    markSegment(root, val);
    setStatus(val === "auto" ? "飘逸巡航运行中" : "鼠标灵动追踪运行中");
  }
});

bindSegmented("seg-cam", (val, root) => {
  renderer.setCameraMode(val);
  renderer.zoomMul = 1.0;
  markSegment(root, val);
});

function applyHairStyle(val) {
  if (rowHairEl.hidden) return;
  const next = val === "short" ? "short" : "long";
  uiState.hairStyle = next;
  renderer.setHairStyle(next);
  markSegment(document.getElementById("seg-hair"), next);
  bio.hairFrontChain.impulse(0.45, -0.15);
  bio.hairSideLChain.impulse(-0.65, -0.20);
  bio.hairSideRChain.impulse(0.65, -0.20);
  bio.hairBackLChain.impulse(-0.55, -0.18);
  bio.hairBackCChain.impulse(0.25, -0.22);
  bio.hairBackRChain.impulse(0.55, -0.18);
  bio.ahogeSpring.impulse(3.5, -2.0);
  setStatus(next === "short" ? "发型：俏皮短发" : "发型：星云长发");
}

bindSegmented("seg-hair", (val) => applyHairStyle(val));

bindSegmented("seg-bg", (val, root) => {
  uiState.bgMode = val;
  document.body.dataset.bg = val;
  markSegment(root, val);
});

const btnMic = document.getElementById("toggle-mic");
btnMic.addEventListener("click", async () => {
  try {
    const on = await tracker.toggleMic();
    btnMic.classList.toggle("active", on);
    btnMic.textContent = on ? "已开启" : "关闭";
    setStatus(on ? "麦克风口型与呼吸联动运行中" : "麦克风口型已关闭");
  } catch {
    setStatus("麦克风未授权或不可用");
  }
});

const btnWire = document.getElementById("toggle-wire");
btnWire.addEventListener("click", () => {
  renderer.showWireframe = !renderer.showWireframe;
  btnWire.classList.toggle("active", renderer.showWireframe);
  btnWire.textContent = renderer.showWireframe ? "显示" : "隐藏";
});

const btnAutoMotion = document.getElementById("toggle-automotion");
btnAutoMotion.addEventListener("click", () => {
  uiState.autoShowDemo = !uiState.autoShowDemo;
  btnAutoMotion.classList.toggle("active", uiState.autoShowDemo);
  btnAutoMotion.textContent = uiState.autoShowDemo ? "开启" : "关闭";
});

const physSlider = document.getElementById("phys-slider");
const physVal = document.getElementById("phys-val");
physSlider.addEventListener("input", () => {
  uiState.physScale = parseFloat(physSlider.value);
  physVal.textContent = `${Math.round(uiState.physScale * 100)}%`;
});

const flowSlider = document.getElementById("flow-slider");
const flowVal = document.getElementById("flow-val");
flowSlider.addEventListener("input", () => {
  uiState.flowScale = parseFloat(flowSlider.value);
  flowVal.textContent = `${Math.round(uiState.flowScale * 100)}%`;
});

btnCollapse.addEventListener("click", () => sidebar.classList.add("collapsed"));
sidebarToggle.addEventListener("click", () => sidebar.classList.toggle("collapsed"));

const tapSlop = 6; // CSS pixels
let press = null;

function panStage(e, rect) {
  const dx = e.clientX - press.x;
  const dy = e.clientY - press.y;
  // Keep the original press point until the pointer leaves the tap radius.
  // Once dragging starts, returning to that point must not fire a hit zone.
  if (!uiState.isPanning && Math.hypot(dx, dy) <= tapSlop) return;
  if (!dx && !dy) return;
  uiState.isPanning = true;
  const scale = renderer.worldPerPixel(rect.height);
  // Keep the grabbed point under the cursor, even during a camera transition.
  renderer.camCenter[0] -= dx * scale;
  renderer.camCenter[1] -= dy * scale;
  renderer.camTargetCenter[0] = renderer.camCenter[0];
  renderer.camTargetCenter[1] = renderer.camCenter[1];
  press.x = e.clientX;
  press.y = e.clientY;
}

function cancelPress(e) {
  if (!press || (e.pointerId != null && e.pointerId !== press.id)) return;
  const { id } = press;
  press = null;
  uiState.isPanning = false;
  if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
}

canvas.addEventListener("pointerdown", (e) => {
  if (press || !e.isPrimary || e.button < 0 || e.button > 2) return;
  canvas.setPointerCapture(e.pointerId);
  press = { id: e.pointerId, x: e.clientX, y: e.clientY };
  uiState.isPanning = e.button !== 0 || e.shiftKey;
  if (uiState.isPanning) e.preventDefault();
});
canvas.addEventListener("contextmenu", (e) => e.preventDefault());
canvas.addEventListener("lostpointercapture", cancelPress);
canvas.addEventListener("pointercancel", cancelPress);
window.addEventListener("blur", cancelPress);

window.addEventListener("pointermove", (e) => {
  if (press && press.id !== e.pointerId) return;
  const rect = canvas.getBoundingClientRect();
  const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
  const ny = -(((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1);
  uiState.pointerX = Math.max(-1, Math.min(1, nx));
  uiState.pointerY = Math.max(-1, Math.min(1, ny));
  uiState.pointerActive = true;
  uiState.pointerMoved = true;

  if (press) {
    if (e.buttons === 0) cancelPress(e);
    else panStage(e, rect);
  }
});

canvas.addEventListener(
  "wheel",
  (e) => {
    e.preventDefault();
    const factor = Math.exp(-e.deltaY * 0.0012);
    renderer.zoomMul = Math.max(0.55, Math.min(2.8, renderer.zoomMul * factor));
  },
  { passive: false }
);

window.addEventListener("pointerup", (e) => {
  if (press?.id !== e.pointerId) return;
  const rect = canvas.getBoundingClientRect();
  panStage(e, rect);
  const tapped = !uiState.isPanning && e.button === 0;
  cancelPress(e);
  if (!tapped || !renderer.charDef) return;

  const worldPerCssPx = renderer.worldPerPixel(rect.height);
  const wx = renderer.camCenter[0] + (e.clientX - (rect.left + rect.width * 0.5)) * worldPerCssPx;
  const wy = renderer.camCenter[1] + (e.clientY - (rect.top + rect.height * 0.5)) * worldPerCssPx;

  for (const zone of renderer.charDef.hitZones || []) {
    const [x0, y0, x1, y1] = zone.box;
    if (wx >= x0 && wx <= x1 && wy >= y0 && wy <= y1) {
      if (zone.motion) {
        triggerMotion(zone.motion);
      } else if (zone.action === "face_tilt") {
        bio.triggerNyaTilt();
      } else {
        invokePartAction(zone.action, null, zone.status);
      }
      if (zone.status) setStatus(zone.status);
      break;
    }
  }
});

window.addEventListener("keydown", (e) => {
  if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
  const k = e.key.toUpperCase();
  for (const exp of Object.values(EXPRESSIONS)) {
    if (exp.key === k) {
      selectExpression(exp.id);
      return;
    }
  }
  const mIdx = motionKeys.indexOf(k);
  if (mIdx >= 0 && motions.clips[mIdx]) {
    triggerMotion(motions.clips[mIdx].id);
    return;
  }
  if (k === "F") {
    const toggleBtn = partActionContainer.querySelector('[data-act="airplane_toggle"], [data-act="wing_fold_toggle"]');
    if (toggleBtn) toggleBtn.click();
  }
  if (k === "M") btnWire.click();
  if (k === "H") sidebar.classList.toggle("collapsed");
  if (k === "C" && uiState.trackMode === "camera") {
    tracker.recenterOrigin();
    setStatus("已重新校准面捕居中姿态");
  }
  if (k === "G") {
    applyHairStyle(uiState.hairStyle === "long" ? "short" : "long");
  }
  if (k === "T") {
    const next = uiState.bgMode === "transparent" ? "dark" : "transparent";
    uiState.bgMode = next;
    document.body.dataset.bg = next;
    markSegment(document.getElementById("seg-bg"), next);
  }
});

function setPoseOverride(pose) {
  uiState.poseOverride = pose || null;
}

window.__aichan = {
  renderer,
  bio,
  motions,
  tracker,
  uiState,
  switchCharacter,
  triggerMotion,
  selectExpression,
  applyHairStyle,
  setPoseOverride,
};
window.__nainai = window.__aichan;

let lastTs = performance.now();

function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
  lastTs = now;

  const input = {
    targetX: 0,
    targetY: 0,
    targetZ: 0,
    bodyPosX: 0,
    bodyPosY: 0,
    bodyPosZ: 0,
    gazeX: 0,
    gazeY: 0,
    hasCamEyes: false,
    eyeLOpen: 1,
    eyeROpen: 1,
    eyeSquint: 0,
    hasCamBrows: false,
    browY: 0,
    browAngle: 0,
    hasCamMouth: false,
    mouthOpen: 0,
    mouthSmile: 0,
    cheekPuff: 0,
    clipBodyVelY: 0,
    audioOpen: tracker.pollAudio(dt),
  };

  if (uiState.poseOverride) {
    Object.assign(input, uiState.poseOverride);
  } else if (uiState.trackMode === "camera" && tracker.camActive) {
    const f = tracker.pollFace(dt);
    if (f.detected) {
      input.targetX = f.yaw;
      input.targetY = f.pitch;
      input.targetZ = f.roll;
      input.bodyPosX = f.posX;
      input.bodyPosY = f.posY;
      input.bodyPosZ = f.posZ;
      input.gazeX = f.gazeX * 0.72 + f.yaw * 0.38;
      input.gazeY = f.gazeY * 0.72 + f.pitch * 0.28;
      input.hasCamEyes = true;
      input.eyeLOpen = f.eyeLOpen;
      input.eyeROpen = f.eyeROpen;
      input.eyeSquint = f.eyeSquint;
      input.hasCamBrows = true;
      input.browY = f.browY;
      input.browAngle = f.browAngle;
      input.hasCamMouth = true;
      input.mouthOpen = f.mouthOpen;
      input.mouthSmile = f.mouthSmile;
      input.cheekPuff = f.cheekPuff;
    }
  } else if (uiState.trackMode === "auto") {
    const t = bio.time;
    input.targetX = Math.sin(t * 0.78) * 0.62 + Math.sin(t * 1.85) * 0.16;
    input.targetY = Math.cos(t * 0.64) * 0.30 + 0.05;
    input.targetZ = Math.sin(t * 0.78 - 0.55) * 0.38;
    input.bodyPosX = Math.sin(t * 0.78 - 0.32) * 0.52;
    input.bodyPosY = Math.cos(t * 1.28) * 0.22;
    input.gazeX = Math.sin(t * 1.12) * 0.68;
    input.gazeY = Math.cos(t * 0.92) * 0.36;
  } else {
    const px = uiState.pointerActive ? uiState.pointerX : Math.sin(bio.time * 0.62) * 0.20;
    const py = uiState.pointerActive ? uiState.pointerY : Math.cos(bio.time * 0.52) * 0.12;
    Object.assign(input, bio.pointerPose(px, py));
    if (!uiState.pointerMoved && !uiState.isPanning) input.restPose = renderer.armPose;
    uiState.pointerMoved = false;
  }

  if (uiState.autoShowDemo && motions.clips.length && !motions.isPlaying && uiState.trackMode !== "camera" && !uiState.poseOverride) {
    uiState.idlePerformTimer -= dt;
    if (uiState.idlePerformTimer <= 0) {
      const pick = motions.clips[Math.floor(Math.random() * motions.clips.length)];
      triggerMotion(pick.id);
      uiState.idlePerformTimer = 15 + Math.random() * 8;
    }
  }

  const clipPose = motions.step(dt);
  if (!clipPose) {
    syncMotionButtons(null);
  } else {
    const w = clipPose.weight;
    input.targetX = input.targetX * (1 - w * 0.75) + clipPose.angleX;
    input.targetY = input.targetY * (1 - w * 0.75) + clipPose.angleY;
    input.targetZ = input.targetZ * (1 - w * 0.75) + clipPose.angleZ;
    input.bodyPosX = input.bodyPosX * (1 - w * 0.75) + (clipPose.bodyPosX || 0);
    input.bodyPosY = input.bodyPosY * (1 - w * 0.75) + (clipPose.bodyPosY || 0);
    input.gazeX = input.gazeX * (1 - w * 0.55) + clipPose.gazeX;
    input.gazeY = input.gazeY * (1 - w * 0.55) + clipPose.gazeY;
    input.clipBodyVelY = clipPose.clipBodyVelY || 0;
    input.performance = clipPose;
  }

  const rigState = bio.step(input, dt, uiState.physScale, uiState.flowScale);

  if (clipPose) {
    // Clip-local prop controls never persist into idle or the next model.
    rigState.performance = clipPose;
    rigState.bodyOffsetY = clipPose.bodyY || 0;
    rigState.armRRot = clipPose.armRRot || 0;
    rigState.armLRot = clipPose.armLRot || 0;
    rigState.eyeLOpen *= clipPose.eyeLOpenMul ?? 1;
    rigState.eyeROpen *= clipPose.eyeROpenMul ?? 1;
    rigState.eyeSmile = Math.min(1, rigState.eyeSmile + (clipPose.eyeSmileAdd || 0));
    rigState.browAngle += clipPose.browAngleAdd || 0;
    rigState.mouthOpen = Math.min(1, rigState.mouthOpen + (clipPose.mouthOpenAdd || 0));
    rigState.mouthForm = Math.max(-1, Math.min(1, rigState.mouthForm + (clipPose.mouthFormAdd || 0)));
    rigState.mouthPout = Math.min(1, rigState.mouthPout + (clipPose.poutAdd || 0));
    rigState.blush = Math.min(1, rigState.blush + (clipPose.blushAdd || 0));
    rigState.earFlat = Math.max(-0.25, Math.min(1.05, rigState.earFlat + (clipPose.earFlatAdd || 0)));
    rigState.starBurst = clipPose.starBurst || 0;
  }

  renderer.render(rigState, dt);
  requestAnimationFrame(frame);
}

(async () => {
  try {
    const regResp = await fetch(`./characters/registry.json?v=${Date.now()}`);
    if (!regResp.ok) throw new Error("无法加载角色清单 registry.json");
    uiState.registry = await regResp.json();

    const segChar = document.getElementById("seg-char");
    segChar.innerHTML = "";
    for (const item of uiState.registry) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.dataset.val = item.id;
      btn.textContent = characterLabel(item);
      btn.title = characterLabel(item, item.tip);
      if (item.enabled === false) btn.disabled = true;
      segChar.appendChild(btn);
    }
    bindSegmented("seg-char", (val) => switchCharacter(val, true));

    await switchCharacter(uiState.charId, false);
    requestAnimationFrame((ts) => {
      lastTs = ts;
      frame(ts);
    });
  } catch (err) {
    setStatus(`加载异常: ${err.message}`);
    console.error(err);
  }
})();
