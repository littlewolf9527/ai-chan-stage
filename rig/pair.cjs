// Build a complete pair without a dependency on the old four-character commit.
const { prepare } = require('./plates.cjs'),
  clothes = require('./costumes.cjs'),
  hair = require('./headdresses.cjs'),
  face = require('./native-face.cjs');
async function build(id) {
  if (!['glm', 'kimi'].includes(id)) throw Error('Unknown character ' + id);
  const model = { id, parts: {}, layers: [], physics: {} };
  const t = await prepare(id, model),
    { A, fox, ay, ax } = t;
  const chin = A(ax, ay)[1];
  const actions = fox
    ? [
        ['抖耳', 'ear_twitch'],
        ['垂耳', 'airplane_toggle'],
        ['摆尾', 'tail_wag'],
        ['摇铃', 'charm_jingle'],
        ['抱书', 'book_toggle'],
      ]
    : [
        ['音符轻摇', 'charm_jingle'],
        ['摸头', 'head_pat'],
      ];
  const motions = (await import('../engine/performances.js')).scores[id];
  const zone = (a, b, c, d, key, motion = false) => ({
    box: [...A(a, b), ...A(c, d)],
    [motion ? 'motion' : 'action']: key,
  });
  Object.assign(model, {
    title: fox ? '智谱 GLM 娘' : 'Kimi 娘',
    subtitle: fox ? '阔耳狐 · 银铃' : '月之暗面 · 星月乐章',
    attribution: '原角色设计 ZipZipPipe（胖次狐） · 设定板 lmy414/ai-chan-sheets · CC BY-NC-SA 4.0',
    accentColor: fox ? '#83b3f9' : '#b4a4f6',
    accentSoft: fox ? '#73a7f92e' : '#ada0ff38',
    accentBorder: fox ? '#79b6ff9c' : '#b4a4f6aa',
    hairStyles: ['long'],
    solidInteriorParts: ['face_base', 'torso_legs'],
    camera: {
      fullCenter: [960, 1318],
      bustCenter: [960, fox ? 553 : 569],
      fullWorldH: 2620,
      bustWorldH: fox ? 991 : 1005,
      fullWorldW: fox ? 1940 : 1790,
      bustWorldW: fox ? 857 : 728,
    },
    skeleton: {
      headPivot: [960, chin - 24],
      hipPivotX: 960,
      waistPivotY: A(0, fox ? 627 : 657)[1],
      kneeAnchorY: 1500,
      footGroundY: A(0, fox ? 1640 : 1663)[1],
      chestTopY: chin + 9,
      shoulderBotY: 820,
      shoulderTopY: chin + 51,
    },
    motions: motions.map(([id, label, archetype]) => ({ id, label, archetype })),
    partActions: actions.map(([label, action]) => ({ label, action, status: label })),
    hitZones: fox
      ? [
          zone(177, 84, 355, 226, 'ear_twitch'),
          zone(542, 80, 710, 205, 'ear_twitch'),
          zone(502, 204, 605, 348, 'charm_jingle'),
          zone(644, 826, 948, 1310, 'tail_wag'),
          zone(ax - 107, 31, ax + 107, 205, 'head_pat'),
          zone(ax - 91, 198, ax + 91, ay + 6, 'face_tilt'),
          zone(ax - 93, ay + 13, ax + 93, ay + 172, motions[0][0], true),
          zone(110, 516, 319, 919, 'sleeve_sweep'),
          zone(604, 529, 809, 870, 'sleeve_sweep'),
        ]
      : [zone(533, 85, 675, 344, 'charm_jingle'), zone(ax - 107, 31, ax + 107, 205, 'head_pat')],
  });
  // Kimi’s shoes touch at the toes, enclosing the space between the calves.
  if (!fox) model.allowedLargeCutouts = { torso_legs: 1 };
  if (fox)
    model.physics.tail = {
      omega: 7.5,
      zeta: 0.58,
      follow: 0.82,
      swishOmega0: 9.8,
      swishZeta0: 0.72,
      swishTimeScale: 1.12,
    };
  clothes.back(t);
  hair.nape(t);
  clothes.torso(t);
  if (fox) clothes.tail(t);
  clothes.arms(t);
  clothes.collar(t);
  hair.ears(t);
  face(t);
  hair.locks(t);
  if (fox) await require('./book.cjs')(t);
  hair.crown(t);
  await t.flush();
  await require('./hd/build.cjs')(id);
  console.log(id, Object.keys(model.parts).length, 'parts', model.layers.length, 'layers');
}
async function run() {
  const ids = process.argv.slice(2);
  for (const id of ids.length ? ids : ['glm', 'kimi']) await build(id);
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
