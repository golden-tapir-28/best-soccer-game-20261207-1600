// ball.js — the ball: position, velocity, friction, wall bounces and goal
// detection. The ball knows the pitch geometry and nothing about the teams.

import { PITCH, GOAL } from './pitch.js';

export const BALL_R = 10;

export function makeBall(x, y) {
  return { x, y, vx: 0, vy: 0, spin: 0, lastTouch: null };
}

/** Kick the ball in a direction, with a speed in pixels per second. */
export function kickBall(ball, angle, power) {
  ball.vx = Math.cos(angle) * power;
  ball.vy = Math.sin(angle) * power;
  ball.spin = (Math.random() - 0.5) * 6;
}

/**
 * Advance the ball one step (dt seconds). Returns 'left-goal' or
 * 'right-goal' when it fully crosses a goal line inside the mouth, or null.
 */
export function stepBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  // Rolling friction and a little air drag.
  const drag = Math.pow(0.42, dt);
  ball.vx *= drag;
  ball.vy *= drag;
  if (Math.abs(ball.vx) < 2) ball.vx = 0;
  if (Math.abs(ball.vy) < 2) ball.vy = 0;
  ball.spin *= Math.pow(0.5, dt);

  const cy = (PITCH.top + PITCH.bottom) / 2;
  const inMouth = Math.abs(ball.y - cy) < GOAL.mouthHalf - 2;

  // Goal lines: inside the mouth the ball may cross into the net; outside it
  // the line bounces like a wall.
  if (ball.x < PITCH.left) {
    if (inMouth) {
      if (ball.x < PITCH.left - 6) return 'left-goal';
      if (ball.x - BALL_R < PITCH.left - GOAL.depth) {
        ball.x = PITCH.left - GOAL.depth + BALL_R;
        ball.vx = Math.abs(ball.vx) * 0.3;
      }
    } else {
      ball.x = PITCH.left + BALL_R;
      ball.vx = Math.abs(ball.vx) * 0.72;
    }
  }
  if (ball.x > PITCH.right) {
    if (inMouth) {
      if (ball.x > PITCH.right + 6) return 'right-goal';
      if (ball.x + BALL_R > PITCH.right + GOAL.depth) {
        ball.x = PITCH.right + GOAL.depth - BALL_R;
        ball.vx = -Math.abs(ball.vx) * 0.3;
      }
    } else {
      ball.x = PITCH.right - BALL_R;
      ball.vx = -Math.abs(ball.vx) * 0.72;
    }
  }
  // Top and bottom touchlines always bounce.
  if (ball.y - BALL_R < PITCH.top) {
    ball.y = PITCH.top + BALL_R;
    ball.vy = Math.abs(ball.vy) * 0.72;
  }
  if (ball.y + BALL_R > PITCH.bottom) {
    ball.y = PITCH.bottom - BALL_R;
    ball.vy = -Math.abs(ball.vy) * 0.72;
  }
  return null;
}

/** Draw the ball: a white sphere with black patches that spin as it rolls. */
export function drawBall(ctx, ball) {
  const speed = Math.hypot(ball.vx, ball.vy);
  ctx.save();
  ctx.translate(ball.x, ball.y);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(3, 5, BALL_R, BALL_R * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body.
  const grad = ctx.createRadialGradient(-3, -4, 2, 0, 0, BALL_R + 1);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(1, '#cfd6dd');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, BALL_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Patches rotate with the roll.
  ctx.rotate(ball.spin);
  ctx.fillStyle = '#1e293b';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 5.5, Math.sin(a) * 5.5, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  void speed;
}
