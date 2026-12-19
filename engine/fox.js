function ramp(lo, hi, x) {
  const t = Math.min(1, Math.max(0, (x - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
}

// Clear the chin hand past the cover before lifting the book. In reverse
// the carrying arm lowers first, even when a clip is interrupted.
export function foxArmPhase(layer, reach) {
  const carrying = layer.side === 'L' || layer.tex === 'book_sleeve_L' || layer.tex === 'book_grip';
  const progress = carrying ? (reach - .33) / .67 : reach / .72;
  return Math.max(0, Math.min(1, progress));
}

// Only the knot rides the cloth. Rotate the cord and silver sphere as
// a rigid pendulum in world space; the silk has a second hinge at the bead.
export function foxBell(layer, state, anchor) {
  const [px, py] = layer.pivot, [tx, ty] = layer.tassel;
  const spring = state.springs[layer.spring];
  const beat = state.performance?.bellBeat || 0;
  const angle = .25 * Math.tanh((beat - spring.x * layer.swingGain * .19) / .25);
  const tip = .32 * Math.tanh((spring.vx * .009 - .46 * angle) / .32);
  const cos = Math.cos(angle), sin = Math.sin(angle);
  return (_u, _v, x, y) => {
    if (y > ty) {
      const a = tip * ramp(ty, ty + 18, y);
      const dx = x - tx, dy = y - ty;
      x = tx + dx * Math.cos(a) - dy * Math.sin(a);
      y = ty + dx * Math.sin(a) + dy * Math.cos(a);
    }
    return [
      anchor[0] + (x-px) * cos - (y-py) * sin,
      anchor[1] + (x-px) * sin + (y-py) * cos,
    ];
  };
}
