// Mouth coordinates in the unprojected face plane. Each painting has its
// own transparent margins and sometimes a baked-in roll. Mark the actual
// upper lip and corners, not the rectangle. Units are web scene pixels.
// [ink centre X, half span, centre seam Y, corner drop, opening, optional
//  double arch]. The last 3 terms describe the incoming ink, not the pose.
const ref = {
  qwen: {
    smile: [-1.5, 15.6, -3.15, -1.38], calm: [-.3, 12.4, -.8, .3],
    shy: [-.4, 9.3, -.1, -.55], pout: [.5, 10.6, -1.8, .9],
    serious: [.6, 12, -1.5, .6], sad: [-.3, 11.6, -2, 1.8],
    laugh: [.1, 15, -5.8, 2.25, 12.5], surprised: [.4, 7.7, -6.2, 4.9, 14.2],
  },
  gpt: {
    smile: [.1, 13.8, .45, -1.6], calm: [.1, 6, -.6, .75],
    shy: [.1, 9.3, .57, -1.3], pout: [0, 6.6, -1, .68],
    serious: [-.1, 7.5, -.55, .52], sad: [.1, 9, -1.87, 2.05],
    laugh: [.1, 12.8, .45, -2.05], surprised: [.1, 7.8, -7, 5.6, 13.5],
  },
  deepseek: {
    smile: [.1, 18.3, .84, -2.5], calm: [.3, 10.1, -.9, .65],
    shy: [.4, 12.8, .1, -1.03], pout: [.5, 15.4, -.4, .5],
    serious: [.1, 8.8, -.45, .65], sad: [.3, 16.6, -2.3, 4.4],
    laugh: [-.3, 19.1, -11.65, 3.3, 24], surprised: [.4, 10.5, -11, 8, 23],
  },
  nainai: {
    smile: [0, 16.9, .42, -2.4, 0, 1.9], calm: [-.1, 10.1, 0, .08],
    shy: [0, 9.4, -1.9, 4], pout: [-.1, 10.9, -1.25, .65],
    open: [.1, 14.5, -9.4, .1, 20], surprised: [0, 7.3, -10.6, 7.3, 21.6],
  },
  kimi: {
    smile: [.3, 19, 2.38, -2.65], calm: [.2, 9.8, -.11, .28],
    shy: [.4, 11.3, -.37, .4], pout: [.6, 12, -1.2, 1.7],
    serious: [-1.3, 10.9, -.96, .65], sad: [-1.1, 14.7, -.67, 3.45],
    laugh: [.1, 19.4, 2.5, -2.8], surprised: [0, 9.5, -8.1, 6.35, 18.7],
  },
  glm: {
    // The fox already shows an opening when smiling. This gap is the
    // starting point for a tilt, even though the voice input is zero.
    smile: [.7, 16.1, -4.8, 2, 11.5], calm: [0, 8.6, -.5, .65],
    shy: [0, 15.3, 2.4, -3.2], pout: [-.4, 10.4, -.15, .87],
    serious: [-.3, 10.4, -1.05, .85], sad: [-.3, 10.4, -1.05, .85],
    laugh: [1, 17.4, -8.55, 2.6, 21], surprised: [0, 10.1, -9.7, 6.8, 18.8],
  },
};

// Target [half span, hinge Y, corner drop, opening, double arch]. Keep
// the seam near one height through a change of emotion. The hinge divides
// jaw motion between the upper lip (31%) and the more mobile lower lip.
export const hinge = .31;
const targets = {
  qwen: {
    smile: [15.6,-1.62,-1.65], calm: [12.4,-.9,.28], shy: [9.35,-.9,-.73],
    pout: [10.6,-1.55,.86], serious: [11.95,-1.33,.75], sad: [11.72,-1.7,1.95],
    surprised: [7.7,-.95,4.9,14.2], laugh: [15,-.82,2.25,12.5],
  },
  gpt: {
    smile: [13.8,.45,-1.6], calm: [6,-.54,.75], shy: [9.3,.55,-1.3],
    pout: [6.6,-.94,.68], serious: [7.5,-.55,.52], sad: [9,-1.7,2.05],
    surprised: [7.8,.14,5.6,13.5], laugh: [12.8,.45,-2.05],
  },
  deepseek: {
    smile: [18.3,.76,-2.5], calm: [10.1,-.62,.65], shy: [12.8,.1,-1.03],
    pout: [15.4,-.4,.54], serious: [8.8,-.45,.65], sad: [16.6,-1.85,4.4],
    surprised: [10.5,.57,8,23], laugh: [19.1,.18,3.3,24],
  },
  nainai: {
    smile: [17.1,.43,-2.4,0,1.9], calm: [10.1,0,.08], shy: [9.4,-1.9,4],
    pout: [10.9,-1.25,.65], serious: [9.4,-1.9,4], sad: [9.4,-1.9,4],
    surprised: [7.3,-1.18,6.7,20], laugh: [13.3,.03,0,13.6],
  },
  kimi: {
    smile: [19,1.88,-2.6], calm: [9.8,.29,.28], shy: [11.3,.12,.43],
    pout: [12,-.88,1.64], serious: [10.9,-.76,.67], sad: [14.7,-.49,3.34],
    surprised: [9.5,.2,6.35,18.7], laugh: [19.4,2.1,-2.8],
  },
  glm: {
    smile: [16.1,-1.15,2,11.5], calm: [8.6,-.46,.65], shy: [15.3,1.8,-3.16],
    pout: [10.4,-.2,.9], serious: [10.4,-1.05,.85], sad: [10,-1.2,3.3],
    surprised: [10.1,-1.58,6.8,18.8], laugh: [17.4,-1.4,2.6,21],
  },
};
const say = {
  // neutral speech width, seat, bend at full voice, maximum aperture
  qwen: [15,-1.16,2.25,14.35], deepseek: [19.1,.22,3.3,25],
  gpt: [8.35,.13,5.6,14.6], nainai: [14.5,.45,.1,20.5],
  kimi: [9.95,.42,6.35,20], glm: [17.4,-1.29,2.6,22.6],
};
const cat = { serious:'shy', sad:'shy', laugh:'open' };
const trim = t => Math.min(1, Math.max(0, t));
const smooth = (a,b,x) => { const t=trim((x-a)/(b-a));return t*t*(3-2*t); };
export function mouthPose(id, emotion) {
  const [span, seat, bend, gap=0, arch=0] = targets[id][emotion];
  const ink = id === 'nainai' ? cat[emotion] || emotion : emotion;
  return {span,seat,bend,gap,arch,ink:{[ink]:1}};
}
export function mouthInk(id, name) {
  const src = ref[id];
  return src[name] ?? (name === 'open' && ['qwen','glm','deepseek'].includes(id) ? src.laugh : src.surprised);
}

export function lipArc(x) {
  return Math.min(x*x,1.2);
}
export function lipArch(x) {
  const t = Math.min(1, Math.abs(x));
  return 4*t*(1-t);
}
export function chart(id, name, part, u, v) {
  const [cx, hw, line, arc, h=0, wave=0] = mouthInk(id, name);
  const roll = part.roll || 0, c = Math.cos(roll), s = Math.sin(roll);
  const dx = (u-.5)*part.w, dy = (v-.5)*part.h;
  const x = (dx*c - dy*s - cx) / hw;
  const y = dx*s + dy*c - line - arc*lipArc(x) - wave*lipArch(x);
  // Leave just enough thickness in the folded painting to avoid zero
  // area triangles when the mouth is completely shut.
  return [x, h ? y*.045 : y, (h ? y*.955/h : 0) - hinge];
}

// Expression, touch and speech use separate controls. A gesture contributes
// a weighted displacement to the existing pose; it never selects a neutral
// pose on entry/exit. The same coefficients are exported to the Cubism rig.
const axes = ['span','seat','bend','gap','arch'];
const empty = () => ({span:0, seat:0, bend:0, gap:0, arch:0, ink:{}});
function addInk(ink, key, amount) {
  if (amount > 0) ink[key] = (ink[key] || 0) + amount;
}
function addPose(target, pose, w) {
  for (const key of axes) target[key] += pose[key] * w;
  for (const [name,a] of Object.entries(pose.ink)) addInk(target.ink, name, w*a);
}

export function mouthGesture(id, voice=0, pat=0, puff=0, form=0) {
  const result = empty();
  const pucker = smooth(id === 'deepseek' ? .38 : .34, id === 'deepseek' ? .72 : .56, puff);
  const smile = smooth(.015, .91, pat) * (1-pucker);
  if (pucker) addPose(result, mouthPose(id, 'pout'), pucker);
  if (smile) addPose(result, mouthPose(id, 'laugh'), smile);
  const t = trim(voice), used = pucker + smile, free = 1 - used;
  // Open the jaw from its present aperture. Roll out the closed drawing
  // while it still lies on the same upper edge as the first sliver of ink.
  const ink = smooth(.012,.236,t);
  const travel = smooth(0,.425,t);
  const opening = id === 'nainai' ? 1 - (1-t)**1.65 : t;
  const [span, seat, bend, gap] = say[id];
  result.span += free * travel * span * (.79 + .24*t);
  result.seat += free * travel * seat;
  result.bend += free * travel * bend * opening;
  result.gap += free * gap * opening;
  addInk(result.ink, 'open', free * ink);
  result.move = used + free * travel;
  result.jaw = used + free * opening;
  result.paint = used + free * ink;
  // Nana's closed cat mouth changes form on the small, voiced accents.
  if (id === 'nainai' && form > 0) {
    const lift = smooth(.05,.43,form);
    const pose = mouthPose(id, 'smile');
    const a = (1-result.move)*lift, b = (1-result.paint)*lift;
    for (const key of ['span','seat','bend','arch']) result[key] += a*pose[key];
    result.move += a;
    result.paint += b;
    addInk(result.ink,'smile',b);
  }
  if (id === 'glm') {
    // Match the curved upper edge of the round speech texture. Fade the
    // sad crease only after its corners have joined the opening.
    const round = 6.8*(.045 + .955*opening*gap/18.8);
    result.round = free*travel*(round - bend*opening);
  }
  return result;
}

export function applyGesture(id, pose, move) {
  const out = empty();
  for (const key of axes) out[key] = move[key] + pose[key]*(1-(key === 'gap' ? move.jaw : move.move));
  for (const [k,w] of Object.entries(pose.ink)) addInk(out.ink,k,w*(1-move.paint));
  for (const [k,w] of Object.entries(move.ink)) addInk(out.ink,k,w);
  // The sad fox has a round vowel without the smiling corners.
  const sad = id === 'glm' ? pose.ink.sad || 0 : 0;
  if (sad && move.ink.open) {
    const round = sad*move.ink.open;
    out.ink.open -= round;
    addInk(out.ink, 'surprised', round);
    out.bend += sad * move.round;
  }
  return out;
}

export function trackedPose(id, form, puff = 0, blush = 0) {
  const pose = empty(), cat = id === 'nainai';
  const pout = smooth(.36,.62,puff);
  const shy = cat ? Math.max(smooth(-.01,-.15,form),smooth(.62,.79,blush)*smooth(.34,.20,form)) : 0;
  // A closed tracked mouth stays closed, including GLM's open smile.
  const smile = id === 'glm' ? 0 : cat ? smooth(.25,.48,form) : smooth(.37,.62,form);
  addPose(pose, mouthPose(id,'pout'), pout);
  addPose(pose, mouthPose(id,'shy'), (1-pout)*shy);
  addPose(pose, mouthPose(id,'smile'), (1-pout)*(1-shy)*smile);
  addPose(pose, mouthPose(id,'calm'), (1-pout)*(1-shy)*(1-smile));
  if (id === 'glm') {
    const grin = smooth(.25,.72,form)*(1-pout);
    pose.span += 4*grin;
    pose.bend -= 2*grin;
  }
  return pose;
}

export function mouthFrame(id, state) {
  const pose = empty();
  const expr = state.expressionId || 'smile', clip = state.performance || {};
  const pat = state.patBlend || 0, mic = state.speaking || 0;
  if (state.camMouth) {
    const base = trackedPose(id,state.mouthForm ?? .15,state.mouthPout || 0,state.blush || 0);
    return applyGesture(id,base,mouthGesture(id,Math.max(mic,clip.mouthOpenAdd || 0),0,clip.poutAdd));
  }
  const weights = state.lipWeights || { [expr]:1 };
  for (const [name,w] of Object.entries(weights)) if (w) addPose(pose,mouthPose(id,name),w);
  // mouthOpen includes a preset's own opening. Only a real extra drive
  // should introduce another drawing. Support raw open-mouth mesh probes.
  const raw = !state.lipWeights && expr === 'smile' && !mic && !clip.mouthOpenAdd ? state.mouthOpen || 0 : 0;
  const voice = Math.max(mic + (clip.mouthOpenAdd || 0),raw);
  return applyGesture(id,pose,mouthGesture(id,voice,pat,clip.poutAdd,clip.mouthFormAdd));
}

export function lipPoint(coords, frame) {
  const [x, y, fall] = coords;
  return [frame.span*x,frame.seat + frame.bend*lipArc(x) + frame.arch*lipArch(x) + y + frame.gap*fall];
}
