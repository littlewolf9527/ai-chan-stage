// Read the upstream layout in native coordinates. No resampling or relabelling.
const fs = require('node:fs'),
  path = require('node:path'),
  sharp = require('sharp');
const names = ['01_turnaround', '02_expressions', '03_clothing', '04_props'];
const sourceMap = require('./pair-sources.json');
const crypto = require('node:crypto');
// The optional input is a local checkout of the original sheet repository.
// Validate before importing. Keep any unrelated local originals intact.
function verifyInputs(id, root, checkout) {
  const inputs = [];
  for (const [file, meta] of Object.entries(sourceMap.files[id])) {
    const dest = path.join(root, file);
    const source = checkout ? path.resolve(checkout, meta.path) : dest;
    const bytes = fs.readFileSync(source);
    const hash = crypto
      .createHash('sha1')
      .update('blob ' + bytes.length + '\0')
      .update(bytes)
      .digest('hex');
    if (hash !== meta.sha)
      throw Error('Wrong sheet revision for ' + source + ' (expected ' + sourceMap.revision + ')');
    if (!fs.existsSync(dest)) inputs.push([source, dest]);
    else if (checkout && !bytes.equals(fs.readFileSync(dest)))
      throw Error('Existing local input differs: ' + dest);
  }
  fs.mkdirSync(root, { recursive: true });
  for (const [src, dest] of inputs) fs.copyFileSync(src, dest, fs.constants.COPYFILE_EXCL);
}
async function unpack(id) {
  const root = path.join(__dirname, '../raw_sources', id),
    dest = path.join(root, 'items');
  verifyInputs(id, root, process.argv[2]);
  const layout = JSON.parse(fs.readFileSync(path.join(root, 'layout.json')));
  fs.mkdirSync(dest, { recursive: true });
  for (const [j, sec] of layout.sections.entries()) {
    const source = sharp(path.join(root, names[j] + '.png')),
      { width } = await source.metadata();
    const items = layout.verification.filter((v) => v.id[0] === 'ABCD'[j]);
    const min = Math.min(...items.map((i) => i.x)),
      max = Math.max(...items.map((i) => i.x + i.width));
    let x = Math.floor((layout.board_dimensions[0] - width) / 2);
    if (min < x || max > x + width) x = Math.floor((min + max - width) / 2);
    await Promise.all(
      items.map((v) =>
        source
          .clone()
          .extract({ left: v.x - x, top: v.y - sec.y, width: v.width, height: v.height })
          .png()
          .toFile(path.join(dest, v.id + '.png')),
      ),
    );
  }
}
if (require.main === module)
  Promise.all(['glm', 'kimi'].map(unpack)).catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
