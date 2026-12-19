const path = require('node:path'),
  fs = require('node:fs');
const ids = ['deepseek', 'gpt', 'qwen', 'glm', 'kimi'];
async function finish(id) {
  if (!ids.includes(id)) throw Error('Invalid character ' + id);
  const dir = path.resolve(__dirname, '../../characters', id);
  const file = path.join(dir, 'character.json');
  const current = JSON.parse(fs.readFileSync(file));
  // Keep the previous HD edition rebuildable without writing over original art.
  const round = path.join(dir, 'round.json');
  const model = current.edition === 'restored' ? JSON.parse(fs.readFileSync(round)) : current;
  const { scores } = await import('../../engine/performances.js');
  model.motions = scores[id].map(([id, label, archetype]) => ({ id, label, archetype }));
  for (const zone of model.hitZones) {
    if (zone.motion && zone.status)
      zone.status = '动作 ' + model.motions.find((m) => m.id === zone.motion).label;
  }
  await require('./eyes.cjs')(model, dir);
  // Back curls have intentional openings between locks. Like the other
  // four, check them against the painted matte (hd/check.cjs).
  if (id === 'gpt') model.solidInteriorParts = model.solidInteriorParts.filter((k) => k !== 'hair_back');
  await require('./dress.cjs')(model, dir);
  // Leave room for the dragon's fully uncoiled tail in portrait mode.
  if (id === 'gpt') model.camera.fullWorldW = 2380;
  if (id === 'qwen') {
    // The trailing ribbons fall independently below the cuffs.
    for (const layer of model.layers.filter((l) => l.type === 'bell_arm')) layer.ribbonSwing = 0.32;
  }
  if (id === 'glm') {
    model.layers = model.layers.filter((l) => !l.behindDress);
    const tail = model.layers.find((l) => l.type === 'brush_tail');
    // Rest centres of cross sections at 1/16 of the registered tail.
    tail.centreline = [
      0.13, 0.21, 0.32, 0.395, 0.443, 0.505, 0.573, 0.64, 0.686, 0.714, 0.72, 0.708, 0.68, 0.635, 0.563, 0.46,
      0.37,
    ];
    const lengths = tail.centreline
      .slice(1)
      .map((u, i) => Math.hypot((u - tail.centreline[i]) * model.parts.tail.w, model.parts.tail.h / 16));
    delete tail.root;
    tail.anchorLength = Math.round(lengths.slice(0, 3).reduce((a, b) => a + b, 0));
    tail.freeLength = Math.round(lengths.slice(3).reduce((a, b) => a + b, 0));
    const index = model.layers.findIndex((l) => l.type === 'torso_dome');
    model.layers.splice(index, 0, { ...tail, mesh: 'tail_base', behindDress: true });
  }
  fs.writeFileSync(round, JSON.stringify(model, null, 2) + '\n');
  if (id === 'gpt') await require('../dragon/restore.cjs')();
  else await require('../atelier/build.cjs')(id);
  console.log('HD', id);
}
module.exports = finish;
if (require.main === module)
  (async () => {
    const args = process.argv.slice(2);
    for (const id of args.length ? args : ids) await finish(id);
  })();
