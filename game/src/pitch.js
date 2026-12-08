// pitch.js — the field's geometry and how it is painted. All coordinates are
// in canvas pixels for a 1280x720 stage; the match code uses these same
// numbers for walls, goals and kickoff spots, so the drawing and the physics
// can never drift apart.

export const STAGE_W = 1280;
export const STAGE_H = 720;

// The touchlines. The crowd strips live above (y 0..88) and below (y 688..720).
export const PITCH = {
  left: 64,
  right: 1216,
  top: 96,
  bottom: 680,
};

export const GOAL = {
  mouthHalf: 52, // half the height of the goal mouth, in pixels
  depth: 26, // how far the net sticks out past the goal line
};

export function pitchCenter() {
  return {
    x: (PITCH.left + PITCH.right) / 2,
    y: (PITCH.top + PITCH.bottom) / 2,
  };
}

export function pitchWidth() {
  return PITCH.right - PITCH.left;
}

export function pitchHeight() {
  return PITCH.bottom - PITCH.top;
}

/** Paint the grass, its mowing stripes and every white marking. */
export function drawPitch(ctx, time) {
  const { left, right, top, bottom } = PITCH;
  const w = right - left;
  const h = bottom - top;
  const cx = (left + right) / 2;
  const cy = (top + bottom) / 2;

  // Grass with alternating mowing stripes.
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2b8f3e';
    ctx.fillRect(left + (w / stripes) * i, top, w / stripes + 1, h);
  }

  // Subtle light sweep so the grass does not look flat.
  const sheen = ctx.createLinearGradient(left, top, right, bottom);
  sheen.addColorStop(0, 'rgba(255,255,255,0.05)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.08)');
  ctx.fillStyle = sheen;
  ctx.fillRect(left, top, w, h);

  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;

  // Boundary.
  ctx.strokeRect(left, top, w, h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(cx, top);
  ctx.lineTo(cx, bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes, six-yard boxes, penalty spots and arcs, both ends.
  for (const side of [-1, 1]) {
    const gx = side < 0 ? left : right;
    const dir = -side; // boxes reach inward from the goal line
    const boxW = 132;
    const boxH = 250;
    const sixW = 58;
    const sixH = 150;
    ctx.strokeRect(
      dir > 0 ? gx : gx - boxW,
      cy - boxH / 2,
      boxW,
      boxH,
    );
    ctx.strokeRect(
      dir > 0 ? gx : gx - sixW,
      cy - sixH / 2,
      sixW,
      sixH,
    );
    // Penalty spot.
    ctx.beginPath();
    ctx.arc(gx + dir * 92, cy, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc.
    ctx.beginPath();
    ctx.arc(gx + dir * 92, cy, 62, side < 0 ? -0.93 : Math.PI - 0.93, side < 0 ? 0.93 : Math.PI + 0.93);
    ctx.stroke();
  }

  // Corner arcs.
  for (const [x, y, a0, a1] of [
    [left, top, 0, Math.PI / 2],
    [right, top, Math.PI / 2, Math.PI],
    [right, bottom, Math.PI, Math.PI * 1.5],
    [left, bottom, Math.PI * 1.5, Math.PI * 2],
  ]) {
    ctx.beginPath();
    ctx.arc(x, y, 16, a0, a1);
    ctx.stroke();
  }

  drawGoals(ctx, time);
}

/** Paint both goals: white posts and a net that sticks out past the line. */
export function drawGoals(ctx, time) {
  const { left, right } = PITCH;
  const cy = (PITCH.top + PITCH.bottom) / 2;
  const { mouthHalf, depth } = GOAL;

  for (const side of [-1, 1]) {
    const gx = side < 0 ? left : right;
    const outer = gx + side * depth;
    // Net: translucent white with a mesh.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(Math.min(gx, outer), cy - mouthHalf, depth, mouthHalf * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      const y = cy - mouthHalf + (mouthHalf * 2 * i) / 5;
      ctx.beginPath();
      ctx.moveTo(Math.min(gx, outer), y);
      ctx.lineTo(Math.max(gx, outer), y);
      ctx.stroke();
    }
    for (let i = 1; i < 3; i++) {
      const x = Math.min(gx, outer) + (depth * i) / 3;
      ctx.beginPath();
      ctx.moveTo(x, cy - mouthHalf);
      ctx.lineTo(x, cy + mouthHalf);
      ctx.stroke();
    }
    // Frame: two posts and a crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(gx, cy - mouthHalf);
    ctx.lineTo(outer, cy - mouthHalf);
    ctx.lineTo(outer, cy + mouthHalf);
    ctx.lineTo(gx, cy + mouthHalf);
    ctx.stroke();
    // Post caps.
    ctx.fillStyle = '#ffffff';
    for (const y of [cy - mouthHalf, cy + mouthHalf]) {
      ctx.beginPath();
      ctx.arc(gx, y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  void time;
}
