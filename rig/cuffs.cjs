// Front view, A01. The previous wrist matte included its white background
// between the fingers. Keep the illustrated bracelet and the dark ink along
// each fingertip. The two forearms have slightly different foreshortening.
const path = require('node:path');
const { createCanvas, loadImage, Path2D } = require('@napi-rs/canvas');
const cuts = {
  arm_std_R: {
    srcX: 119,
    map: [69, 272, 3.9, 3.88],
    clear: 'M-5 42 H131 L115 80 L121 110 L123 148 L113 170 L88 218 L80 231 H-5 Z',
    outline:
      'M138 23 Q148 26 158 33 L159 60 Q140 81 132 94 L134 99 L123 113 L125 150 L122 157 L119 149 L119 118 Q116 148 101 157 Q94 164 91 174 Q84 187 80 188 Q76 187 82 171 Q87 159 86 152 Q67 162 71 186 Q74 202 68 204 L64 187 Q64 212 54 215 L51 181 Q39 206 33 205 L43 175 Q53 158 56 148 Q83 122 92 101 L100 90 L100 85 L108 78 Q130 42 138 23 Z',
  },
  arm_std_L: {
    srcX: 650,
    map: [128, 272, 3.8, 3.88],
    clear: 'M33 34 L76 66 H181 V231 H100 L75 191 L52.8 149 L52.8 111 L52 94 L39 82 L30 54 Z',
    outline:
      'M15 34 Q24 27 36 23 Q48 49 65 75 L70 78 L78 89 L82 100 Q95 119 119 146 L124 158 L132 170 L142 205 Q133 202 123 180 L120 215 Q111 212 111 187 L105 204 Q100 196 103 180 Q104 159 87 152 Q88 163 94 178 Q97 191 91 188 Q85 185 80 173 L74 162 Q62 149 59 135 L56 117 L55 148 L51 157 L48 150 L51 122 L49 110 L41 97 L40 94 Q27 77 14 60 Z',
  },
};
module.exports = async function cuffs({ id, dir, parts, original }) {
  if (id !== 'gpt') return;
  const raw = await loadImage(path.join(__dirname, '../raw_sources/gpt/items/A01_三视图_正面.png'));
  for (let [
    key,
    {
      srcX,
      map: [x, y, sx, sy],
      outline,
      clear,
    },
  ] of Object.entries(cuts)) {
    const { texW, texH, file } = parts[key];
    const src = await loadImage(original(id, file));
    const cv = createCanvas(texW, texH),
      c = cv.getContext('2d');
    c.drawImage(src, 0, 0);
    c.scale(sx, sy);
    c.translate(x, y);
    c.save();
    c.clip(new Path2D(clear));
    c.clearRect(-8, 0, 200, 250);
    c.restore();
    c.clip(new Path2D(outline));
    c.imageSmoothingQuality = 'high';
    c.drawImage(raw, -srcX, -630);
    c.lineWidth = 1.26;
    c.strokeStyle = '#44244991';
    c.stroke(new Path2D(outline));
    const sharp = require('sharp');
    await sharp(cv.toBuffer('image/png')).png({ adaptiveFiltering: true }).toFile(path.join(dir, file));
  }
};
