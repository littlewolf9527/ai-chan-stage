const sharp = require('sharp');
const fs = require('node:fs'),
  path = require('node:path');
const ids = ['deepseek', 'qwen', 'glm', 'kimi'];
async function build(id) {
  if (!ids.includes(id)) throw Error('Unsupported model ' + id);
  const dir = path.resolve(__dirname, '../../characters', id);
  const source = (name) => path.join(__dirname, 'art', id, name + '.png');
  const model = JSON.parse(fs.readFileSync(path.join(dir, 'round.json')));
  const { parts } = model;
  model.edition = 'restored';
  // The outstretched hand crosses the old portrait edge in 鲸尾拍浪.
  if (id === 'deepseek') model.camera.fullWorldW = 2120;
  async function replace(key, art, box = {}) {
    const part = parts[key],
      file = 'parts/restored_' + key + '.png';
    Object.assign(part, box);
    const { width: texW, height: texH } = await art.png().toFile(path.join(dir, file));
    Object.assign(part, { texW, texH, file });
  }
  async function fit(key, name, mirror = false, box = {}) {
    const art = sharp(source(name));
    const { width, height } = await art.metadata(),
      p = { ...parts[key], ...box };
    const enlarge = width / p.w < 1.92 || height / p.h < 1.92;
    if (!mirror && !enlarge) {
      // Keep an unmodified layer byte-identical to the master in Git.
      const file = 'parts/restored_' + key + '.png';
      fs.copyFileSync(source(name), path.join(dir, file));
      Object.assign(parts[key], box, { file, texW: width, texH: height });
      return;
    }
    if (mirror) art.flop();
    if (enlarge) art.resize(Math.round(p.w * 1.96), Math.round(p.h * 1.96), { fit: 'fill' });
    await replace(key, art, box);
  }
  if (id === 'kimi' || id === 'glm') await require('./portrait.cjs')[id](model, fit);
  await require('./eyes.cjs')(model, source, replace);
  if (id === 'qwen') await require('./portrait.cjs').qwen(model, source, replace);
  await require('./brows.cjs')(model, replace);
  // The fringe and the moving temple strands overlap below the cheeks.
  // Taper the join only where the source panel ends with a horizontal cut.
  if (id === 'deepseek' || id === 'qwen') {
    const { data, info } = await sharp(source('fringe'))
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const { width, height } = info;
    // Qwen's outer left lock ends at the panel boundary. Her two cheek
    // wisps have intact tapered tips and should not fade with that lock.
    const endX = id === 'qwen' ? Math.round(width * 0.27) : width;
    for (let y = Math.floor(height * 0.82); y < height; y++) {
      // Fade only the cut end below the earring hook.
      const fade = id === 'qwen' ? 0.069 : 0.145;
      const t = Math.max(0, Math.min(1, (0.985 - y / height) / fade));
      for (let x = 0; x < endX; x++) {
        const strength = id === 'qwen' ? Math.min(1, (endX - x) / 112) : 1;
        data[4 * (y * width + x) + 3] *= 1 - strength * (1 - t * t * (3 - 2 * t));
      }
    }
    await replace('hair_front', sharp(data, { raw: { width, height, channels: 4 } }));
  } else if (id === 'glm') {
    // A strip of headband was painted into the fringe, across the white
    // ear tufts. Replace the small area including its transparent gaps.
    const fringe = sharp(source('fringe')).ensureAlpha();
    const { data, info } = await fringe.raw().toBuffer({ resolveWithObject: true });
    // The old bell cutout also contained a disc of pinstriped dress.
    // Copy alpha as well as colour to open the gaps between ribbon ends.
    for (const [name, left, top] of [['temple', 0, 660], ['ribbon', 1600, 1308]]) {
      const patch = await sharp(source(name)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      const stride = patch.info.width * 4;
      for (let row = 0; row < patch.info.height; row++)
        patch.data.copy(data, ((top + row) * info.width + left) * 4, row * stride, (row + 1) * stride);
    }
    await replace('hair_front', sharp(data, { raw: info }));
  } else await fit('hair_front', 'fringe');
  const back = parts.hair_back;
  const cap = id === 'glm' ? 110 : id === 'kimi' ? 142 : 0;
  if (id === 'deepseek') {
    // Add depth behind the fins without replacing the full-resolution curls.
    const width = 2637, height = 3944;
    const under = await sharp(source('underhair')).resize(width, height, { fit: 'fill' })
      .ensureAlpha().raw().toBuffer();
    for (let y = 0; y < height; y++) {
      const fade = Math.min(1, Math.max(0, (0.44 - y / height) / 0.16));
      for (let x = 0; x < width; x++) under[(y * width + x) * 4 + 3] *= fade;
    }
    const curls = await sharp(source('rear')).resize(width, height, { fit: 'fill' }).png().toBuffer();
    await replace('hair_back', sharp(under, { raw: { width, height, channels: 4 } }).composite([{ input: curls }]));
  } else await fit('hair_back', 'rear', false, { y: back.y - cap, h: back.h + cap });
  // The rear painting now reaches the crown. The old rectangular patch
  // carried the old collar and hid the shadows between the new locks.
  model.layers = model.layers.filter((l) => l.tex !== 'nape');
  delete parts.nape;
  if (id === 'kimi') delete model.allowedLargeCutouts;
  const bangs = model.layers.find((l) => l.type === 'front_bangs');
  // Preserve the painted strand opacity at the outer corners of the eyes.
  Object.assign(bangs, { grid: [54, 44], softShadow: 0.1, lashVeil: 0 });
  if (id === 'deepseek') {
    // Lift the crown with the headband while keeping the fringe tips by the eyes.
    parts.hair_front.y -= 9;
    parts.hair_front.h += 11;
    parts.maid_headband.y -= 9;
    parts.ahoge.y -= 9;
  }
  if (id === 'qwen') {
    // Remove the old placeholder arcs. Their squared-off roots stuck
    // out behind the painted side locks when the head rolled.
    model.layers = model.layers.filter(l => l.tex !== 'temple_locks');
    delete parts.temple_locks;
    const jewels = model.layers.filter(l => l.type === 'dangling_charm' && l.tex.startsWith('earring_'));
    model.layers = model.layers.filter(l => !jewels.includes(l));
    for (const jewel of jewels) {
      const x = jewel.tex === 'earring_L' ? 1057 : 878;
      jewel.pivot = [x, 490];
      jewel.depthZ = 0.22;
      parts[jewel.tex].x = x - parts[jewel.tex].w / 2;
      parts[jewel.tex].y = 480;
    }
    // The left hook goes through the visible earlobe. The opposite
    // hook sits behind the cheek curl, just as on the B02 sheet.
    for (const jewel of jewels)
      model.layers.splice(model.layers.indexOf(bangs) + (jewel.tex === 'earring_L' ? 1 : 0), 0, jewel);
    parts.hair_front.w -= 5;
    parts.hair_front.x += 1;
    parts.hair_front.y -= 11;
    parts.hair_front.h += 13;
    parts.beret_hat.y -= 10;
  }
  if (id === 'glm') {
    parts.hair_front.y -= 8;
    parts.hair_front.h += 9;
  }
  if (id === 'kimi') {
    // Keep the ends under the same cheek line while rounding the crown.
    parts.hair_front.y -= 12;
    parts.hair_front.h += 15;
  }
  // The restored collar, bodice, waist and skirt are one unbroken painting.
  const neck = model.layers.find((l) => l.type === 'neck');
  model.layers = model.layers.filter((l) => l !== neck && l.type !== 'torso_overlay');
  model.layers.splice(
    model.layers.findIndex((l) => l.type === 'torso_dome'),
    0,
    neck,
  );
  delete parts.bodice_collar_overlay;
  await require('./neck.cjs')(model, replace);
  const { tint } = require('./skin.cjs');
  if (id === 'glm') {
    // Both bells need complete silhouettes when the cords swing apart.
    for (const side of ['L', 'R']) await fit('bell_' + side, 'bell_' + side);
    const bell = key => model.layers.find(l => l.tex === 'bell_' + key);
    Object.assign(bell('L'), { pivot: [1091, 336.45], tassel: [1117, 482], grid: [14, 36] });
    Object.assign(bell('R'), { pivot: [1079, 336.45], tassel: [1091, 486], grid: [14, 36] });
    // The foreground bell now occludes the rear one in their resting pose.
    const rear = bell('L');
    model.layers.splice(model.layers.indexOf(rear), 1);
    model.layers.splice(model.layers.indexOf(bell('R')), 0, rear);
    const book = require('./book.cjs');
    // Tuck the wrist joint behind the ruffle. The other elbow supports
    // the book and its gripping hand together.
    const rest = model.layers.find(l => l.tex === 'book_rest');
    Object.assign(rest, {
      // Contact is on the pad just behind the last opaque fingertip texel.
      elbow: [734, 864], wrist: [865, 625], tip: [961, 519.25], chin: [955, 514.5],
      handScale: 0.91, sleeveBlend: [655, 842], grid: [32, 52],
    });
    model.layers.find(l => l.tex === 'book_grip').elbow = [1190, 875];
    for (const key of ['book_rest', 'book_grip'])
      await replace(key, await book(source, path.join(dir, parts[key].file), key));
  }
  const bodice = require('./bodice.cjs');
  const dress = { glm: { x: 268, y: 442, h: 2080 }, kimi: { y: 490, h: 2024 } }[id];
  if (id === 'deepseek') await replace('torso_legs', await tint(await bodice(source), 0.35));
  else if (id === 'qwen') {
    await replace('torso_legs', await bodice.qwen(source));
    // Keep the standing collar under the natural jaw. The fit tapers
    // out across the shoulders without changing the head or its motion.
    const torso = model.layers.find(l => l.type === 'torso_dome');
    torso.collarFit = [0, -12];
    torso.collarBow = { start: .12, end: .96, turn: .72 };
  } else await require('./collar.cjs')(model, source, replace, dress);
  const { whale, glove, registerHand } = require('./rest.cjs');
  const hand = require('./hands.cjs');
  const sleeve = id === 'deepseek' && await whale(source);
  if (sleeve) sleeve.art = await hand(sleeve.art, sleeve.box, id);
  const cuff = { x: 1090, y: 844, w: 312, h: 555 };
  const rest = id === 'kimi' && await hand(sharp(source('rest')), cuff, id);
  const separated = id === 'qwen' && await glove(source);
  const silk = separated && await tint(separated.cloth, .46);
  const gloves = separated && await tint(separated.glove, .46);
  for (const side of ['R', 'L']) {
    const right = side === 'R';
    if (id === 'glm' || id === 'kimi') {
      const strand = parts['hair_side_' + side];
      const extra = id === 'glm' ? 78 : 57;
      await fit('hair_side_' + side, 'strand' + side, false, { y: strand.y - extra, h: strand.h + extra });
    }
    if (id === 'deepseek') {
      // Place the new sleeve by shoulder and cuff, mirroring about the bodice.
      const arm = model.layers.find(l => l.tex === 'arm_std_' + side);
      const mirrorX = x => right ? 1906 - x : x;
      Object.assign(arm, { elbow: [mirrorX(1195), 925], wristLockY: 1155, grid: [24, 38] });
      const { box, art } = sleeve;
      await replace(arm.tex, art.clone().flop(right), { ...box, x: mirrorX(box.x + (right ? box.w : 0)) });
    } else if (id === 'qwen') {
      const key = 'arm_std_' + side;
      const arm = model.layers.find(l => l.tex === key);
      arm.wristLockY = 1133;
      arm.handTex = 'glove_' + side;
      parts[arm.handTex] = {};
      await replace(arm.handTex, gloves.clone().flop(right), {
        x: right ? 876 - 1290 * 474 / 1344 : 1050 + 720 * 474 / 1344,
        y: 749 + 912 * 1345 / 3424, w: 570 * 474 / 1344, h: 512 * 1345 / 3424,
      });
      await replace(key, silk.clone().flop(right), { x: right ? 402 : 1050, y: 749, w: 474, h: 1345 });
    } else if (id === 'kimi') {
      const key = 'arm_std_' + side;
      const arm = model.layers.find(l => l.tex === key);
      Object.assign(arm, { wristLockY: 1190, elbow: [right ? 690 : 1208, 1078] });
      await replace(key, rest.clone().flop(right), { ...cuff, x: right ? 496 : cuff.x });
    } else if (id === 'glm') {
      // The Z pin belongs on one sleeve only. Locate both new cuffs
      // independently without changing the separate book illustration.
      const key = 'arm_std_' + side;
      const arm = model.layers.find(l => l.tex === key);
      arm.wristLockY = 1176;
      if (right) {
        const box = { x: 484, y: 551, w: 382, h: 823 };
        const { data, info } = await sharp(source('armR')).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
        const wrist = registerHand(data, info.width, info.height, box, [599, 1174], 0.76, -0.025, 52);
        await replace(key, await hand(wrist, box, 'glmR'), box);
      } else {
        const box = { x: 1070, y: 556, w: 405, h: 779 };
        await replace(key, await hand(sharp(source('arm')), box, id), box);
      }
    }
    // The two wrist channels are independent of the sleeve pendulums.
    const wrist = {
      deepseek: [592, 1314, 1150], qwen: [589, 1337, 1139],
      glm: [604, 1317, 1174], kimi: [605, 1293, 1181],
    }[id];
    const sleeveLayer = model.layers.find(l => l.tex === 'arm_std_' + side);
    sleeveLayer.wrist = [wrist[right ? 0 : 1], wrist[2]];
    if (id === 'glm') {
      sleeveLayer.elbow = right ? [735, 860] : [1196, 860];
      sleeveLayer.elbowShare = .36;
      sleeveLayer.grid = [30, 56];
    }
    // Rest angles in radians, from the shoulder and wrist respectively.
    // Keep the existing motion endpoints when either arm is raised.
    const restAngles = {
      qwen: { R: [-.206, -.081], L: [.076, .096] },
      kimi: { R: [.113, -.091], L: [-.077, .048] },
      deepseek: { R: [-.027, -.14], L: [.005, .088] },
    };
    if (restAngles[id]) sleeveLayer.restAngles = restAngles[id][side];
    if (id === 'kimi') {
      sleeveLayer.cuffEase = [153, 28];
      sleeveLayer.grid = [28, 53];
    }
    if (id === 'qwen') sleeveLayer.grid = [46, 94];
    if (id === 'deepseek' || id === 'glm') {
      const key = 'ear_' + side;
      if (id === 'deepseek') {
        const { x, y, w } = parts[key];
        await fit(key, 'ear', right, { y: y - 14, x: x - (right ? 6 : 0), w: w + 6 });
      } else {
        // Bury the pointed inner end under the cap. Mirror the hinge as
        // well as the painting so that flattening cannot pull one root free.
        await fit(key, 'ear', right, { x: right ? 630 : 1012, y: 167, w: 268, h: 169 });
        const ear = model.layers.find(l => l.tex === key);
        ear.pivot = [right ? 827 : 1083, 247];
        ear.span = 183;
        // Spread the bend past the base of the tuft on the drooped pose.
        ear.rootIn = -19;
        ear.rootOut = 126;
      }
    }
  }
  require('./hair.cjs')(model);
  if (id === 'qwen') await fit('braid_front_L', 'braid');
  if (id === 'kimi') await fit('flute', 'flute');
  require('../articulation.cjs')[id]?.(model);
  fs.writeFileSync(path.join(dir, 'character.json'), JSON.stringify(model, null, 2) + '\n');
  console.log('Restored', id);
}
module.exports = build;
if (require.main === module)
  (async () => {
    for (const id of process.argv.length > 2 ? process.argv.slice(2) : ids) await build(id);
  })();
