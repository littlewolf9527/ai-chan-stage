// Coordinates are measured in each portrait's own part rectangles.
// Turn the skull behind the eyes. Local eye/lip deformations happen before
// this projection, so blinking, tracking, tears and speech share the turn.
const rad = Math.PI / 180;
function ramp(lo, hi, x) {
  const t = Math.min(1, Math.max(0, (x - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
}

// Keep the centre linear. A clip added to live tracking can exceed either stop.
function stop(value, limit) {
  const t = Math.abs(value) / limit;
  return t < .75 ? value / limit : Math.sign(value) * (.75 + .25 * Math.tanh(4 * t - 3));
}

export function projectHead(cfg, state, shiftX, shiftY) {
  const [cx, eyeY] = cfg.eyes;
  const u = stop(state.angleX, .8), v = stop(state.angleY, .64);
  // Corners get separate stops for asymmetric locks, props and collars.
  // Measure curvature in a space with the same temple width and jaw
  // height as GLM, then return to model coordinates BEFORE applying roll.
  const [sx, sy] = cfg.scale ?? [1, 1];
  const corner = cfg.corners[(v < 0 ? 2 : 0) + (u > 0 ? 1 : 0)];
  const yaw = u * (1 - corner[0] * v * v);
  const pitch = v * (1 - corner[1] * u * u);
  const yawRad = cfg.yaw * rad;
  const turn = Math.sin(yaw * yawRad) / Math.sin(15 * rad);
  const rightTurn = cfg.rightCheek ? ramp(0, 1, turn) : 0;
  const cosYaw = Math.cos(yaw * yawRad);
  const up = pitch > 0;
  const nod = Math.sin(pitch * (up ? cfg.up : cfg.down) * rad);
  const roll = stop(state.angleZ * .24 + state.bodyZ * .065, .18) * .18;
  const cos = Math.cos(roll), sin = Math.sin(roll);
  const pivotY = eyeY + 39 * sy;

  return (x, y, surface) => {
    const dx = (x - cx) / sx, dy = (y - eyeY) / sy;
    const temple = Math.min(1, dx * dx / 10500);
    let px = dx, py = (y - pivotY) / sy;
    switch (surface) {
      case 'rear':
        px -= 12 * turn;
        py += 46 * nod;
        break;
      case 'crown':
        // Keep rigid hair ornaments registered with the top of the bangs.
        px += turn * cfg.crown[0];
        py -= nod * cfg.crown[1];
        break;
      case 'horn':
        // The bases sit behind the crown. Move each horn as a solid
        // object, revealing a little more of the near root when nodding.
        px += Math.sign(dx) * 151 * (cosYaw - 1) - 7 * turn;
        py += nod * (34 - 17 * turn * Math.sign(dx));
        break;
      case 'point':
        px = dx * cosYaw - turn * (4 + 9 * ramp(106, 187, Math.abs(dx)));
        py += nod * 16;
        break;
      case 'cat': {
        // Upright ears hinge inside the hairline. The tips stand above
        // the buns and trail the crown as the cat looks up.
        const tip = ramp(105, 239, -dy);
        px = dx * cosYaw + turn * (3 - 18 * tip);
        py += nod * (65 * tip - 13);
        break;
      }
      case 'ear': {
        if (cfg.fin) {
          // The ear fins wrap around the sides just below the headband.
          // Their bows ride the temples, the free tips recede behind them.
          const tip = ramp(139, 254, Math.abs(dx));
          px = dx * cosYaw + turn * (7 - 22 * tip);
          py += nod * (61 * tip - 13);
          break;
        }
        const tip = ramp(135, 298, Math.abs(dx));
        const far = Math.max(0, turn * Math.sign(dx));
        px = dx * cosYaw - turn * (9 + (12 + 12 * far) * tip);
        py += nod * (38 + 75 * tip);
        break;
      }
      case 'locks': {
        // Clear the far eye, then tuck the lock back in over the cheek.
        const lashes = ramp(-75, -12, dy) * (1 - ramp(2, 52, dy));
        px += turn * (9 + 10 * lashes * ramp(0, 68, dx * turn));
        py -= nod * 34;
        break;
      }
      case 'fringe': {
        if (cfg.crown) {
          const root = ramp(-194, -47, dy);
          const clear = ramp(4, 68, dx * turn) * ramp(127, 86, Math.abs(dx));
          const [travel, height] = cfg.crown;
          px += turn * (travel + root * (cfg.fringe - travel - 13 * temple + cfg.clearance * clear));
          py -= nod * (height + root * (102 - height - 43 * temple));
          if (cfg.templeWrap) {
            // The white dragon's inner ear is painted right up to the
            // temple. Keep the white lock in front of it as the eye turns.
            const lock = ramp(49, 97, Math.abs(dx)) * ramp(168, 123, Math.abs(dx));
            px -= turn * cfg.templeWrap * root * lock * (.53 + .47 * ramp(0, 69, dx * turn));
          }
          if (cfg.star) {
            const badge = ramp(91, 123, dx) * ramp(-242, -186, dy);
            px += badge * (dx + turn * 12 - 8 * (state.earFlat || 0) - px);
            py += badge * ((y - pivotY) / sy - 49 * nod - py);
          }
          if (cfg.prism) {
            // Carry the prism and its beam together, easing through the
            // white hair before the crescent rather than bending the ray.
            const pin = ramp(63, 112, dx) * ramp(-233, -168, dy);
            px += pin * (dx + turn * 11 - .063 * (dx - 155) * Math.max(0, turn) ** 2 - px);
            py += pin * ((y - pivotY) / sy - 53 * nod - py);
          }
          if (cfg.cheekLocks) {
            // The short curls are on the fringe sheet. At the jaw they
            // should follow the cheek, not sweep as far as the bangs.
            const side = ramp(35, 61, Math.abs(dx)) * ramp(158, 88, Math.abs(dx));
            const tip = ramp(-39, 46, dy) * side;
            const clearance = cfg.cheekLocks[dx < 0 ? 0 : 1];
            // Only the wisps level with the lash tips need this extra
            // clearance. Keep the centre parting and the note pin fixed.
            const lashes = ramp(-54, -10, dy) * ramp(37, 0, dy) * side;
            px += lashes * ((dx < 0 ? -8 : 10) - turn * 5);
            px += tip * (Math.sign(dx) * clearance - turn * 11 * ramp(0, 42, dy));
          }
          break;
        }
        // The sleep mask, bow and bangs share a sheet. Round the crown
        // into the temples, but let the fringe lead the eyes at the centre.
        const root = ramp(-244, -47, dy);
        const clearLashes = ramp(0, 68, dx * turn) * ramp(106, 79, Math.abs(dx));
        const mask = ramp(-270, -206, dy) * (1 - ramp(-154, -65, dy));
        px += turn * (8 + root * (20 - 14 * temple + 6 * clearLashes) + mask * (9 - 6 * temple));
        // Keep the long tip in front of the near jaw, including the
        // narrow lock by the bells, without moving the mask or the badge.
        const side = ramp(30, 86, -dx * turn) * (1 - ramp(104, 153, Math.abs(dx)));
        px -= turn * 11 * side * ramp(-60, 24, dy);
        // Foreshorten the Z badge about the knot on the far temple.
        const badge = ramp(85, 111, dx) * ramp(-172, -135, dy) * (1 - ramp(-38, 8, dy));
        px -= .06 * Math.max(0, turn) ** 2 * (dx - 135) * badge;
        py -= nod * (110 * ramp(-280, -161, dy) - 25 + root * (23 - 50 * temple));
        break;
      }
      case 'neck':
        px += turn * 6;
        break;
      case 'skin': {
        // One continuous cheek-to-chin profile. The outer contour travels
        // less than the nose but must still clear the far lash at full yaw.
        const chin = ramp(40, 103, dy);
        const cheek = ramp(-115, 55, dy);
        const lower = ramp(-130, -12, dy);
        const radius = dx * dx / Math.hypot(dx, 16);
        const far = ramp(0, 78, dx * turn);
        const taper = .025 * turn * dx - far * (1.2 * ramp(0, .12, -nod) + 2.2 * ramp(-4, 47, dy));
        // Ease the chin towards the projected lip centre only below the
        // eyes. This keeps the two jaw lengths distinct even looking down.
        px += turn * (4 + lower * (18 - .154 * radius + taper) + 3.5 * ramp(8, 104, dy));
        py -= nod * (38 + 30 * cheek - (up ? 32 : 30) * chin);
        // At the down corners the long side of the jaw turns under the
        // cheek. Give it depth while keeping the fingertip anchor fixed.
        const jaw = ramp(10, 64, dy) * ramp(0, 54, -dx * turn);
        py += Math.max(0, -nod) * Math.abs(turn) * 42 * jaw;
        break;
      }
      default: {
        if (surface === 'eye' && cfg.halfEyeSpacing) {
          // Nana's original shader recovers mask UVs from two orthogonal
          // axes. Use a tangent plane per eye so glints and lids agree
          // exactly with that inverse, even during a partial blink.
          const mid = Math.sign(dx) * cfg.halfEyeSpacing / sx;
          px = dx * cosYaw + turn * (23 - cfg.curvature * mid * (2 * dx - mid));
          py -= nod * (102 - 36 * mid * mid / 10500 + .14 * dy);
          break;
        }
        // Eye outlines and lids use exactly the same cylindrical projection.
        // Roll is applied once below, after the depth-dependent parallax.
        const nose = surface === 'nose', mouth = surface === 'mouth';
        const lead = nose ? 34 : mouth ? 27 : 23;
        // Narrower temples need an earlier turn-in at the outer canthus.
        px = dx * cosYaw + turn * (lead - (cfg.curvature ?? .00095) * dx * dx);
        const depth = nose ? 118 : mouth ? 86 : 102 - 36 * temple + .14 * dy;
        py -= nod * depth;
        break;
      }
    }
    if (rightTurn && dx > 0) {
      // Kimi's far cheek turns under the prism. Round the contour below
      // the outer eye and taper back to the original chin. Both sheets
      // of hair must follow it or a pale strand cuts through the outline.
      const arc = rightTurn * cfg.rightCheek.fullness * ramp(-20, 36, dy) * ramp(102, 36, dy);
      if (surface === 'skin') px += arc * ramp(14, 71, dx);
      if (surface === 'locks') {
        // The long strand runs behind the short curl. Give it room
        // for the additional cheek bulge from the pout or face tracking.
        const puff = (state.mouthPout ?? 0) * 8 * ramp(0, .7, turn) * ramp(5, 42, dy) * ramp(95, 55, dy);
        px += (1.15 * arc + puff) * ramp(48, 80, dx) * ramp(195, 135, dx);
      }
      if (surface === 'fringe') px += .8 * arc * ramp(35, 61, dx) * ramp(158, 88, dx);
      if (surface === 'eye') px -= rightTurn * cfg.rightCheek.eyeInset * ramp(54, 93, dx);
    }
    px *= sx;
    py *= sy;
    return [cx + shiftX + px * cos - py * sin, pivotY + shiftY + px * sin + py * cos];
  };
}
