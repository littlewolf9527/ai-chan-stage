// Front and rear volume are independent. A change at the crown should
// move the band or hat, without pushing the roots through the eyebrows.
const crowns = {
  // cx, lift, full lift above, taper to zero at, temple width gain
  deepseek: [953, 14, 300, 435, .056],
  qwen: [961.3, 11, 277, 430, .054],
  kimi: [960, 16, 212, 388, .039],
  glm: [955, 20, 235, 371, .047],
};
const curtains = {
  // World-space top and hem, then width at consecutive heights.
  deepseek: [280, 1630, [[0,.83],[.10,.79],[.23,.75],[.39,.74],[.57,.80],[1,.74]]],
  qwen: [248, 1460, [[0,.96],[.15,.89],[.34,.81],[.58,.82],[1,.76]]],
  kimi: [195, 1496, [[0,1.02],[.13,1.05],[.29,.99],[.62,.93],[1,.955]]],
  glm: [226, 1530, [[0,.986],[.14,1.025],[.30,1.02],[.57,1],[1,.98]]],
};
module.exports = ({ id, layers, parts }) => {
  const front = layers.find(l => l.type === 'front_bangs');
  const back = layers.find(l => l.type === 'back_curtain');
  const [cx, lift, topY, endY, spread] = crowns[id];
  front.crown = { cx, lift, topY, endY, spread };
  const [top, end, widths] = curtains[id];
  const shade = back.silhouette?.shade ?? [1, 1, 1];
  back.silhouette = { cx, top, end, widths, shade };
  if (id === 'deepseek') {
    parts.maid_headband.y -= lift;
    parts.ahoge.y -= lift;
    layers.find(l => l.tex === 'ahoge').pivot[1] -= lift;
  }
  if (id === 'glm') {
    // Centre the painted crown under the lace, without dragging the
    // pendants or the long temple strands toward the eye.
    front.crown.offsetX = -6;
    parts.hair_back.x -= 19;
  }
  if (id === 'qwen') parts.beret_hat.y -= lift;
};
