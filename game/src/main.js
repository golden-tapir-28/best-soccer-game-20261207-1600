// main.js — the game loop: it reads the input, steps the match, and asks the
// renderer to paint one frame. Nothing here draws directly.

import { STAGE_W, STAGE_H, PITCH } from './pitch.js';
import { stepBall } from './ball.js';
import {
  allPlayers,
  stepAI,
  touchBall,
  passBall,
  shootBall,
  runToward,
  clampToPitch,
  topSpeed,
  drainStamina,
} from './players.js';
import {
  makeMatch,
  startMatch,
  startSecondHalf,
  resetKickoff,
  awardGoal,
  tickClock,
  pickControlled,
} from './match.js';
import { makeInput, moveVector, isSprinting, consumeClick, consumePressed } from './input.js';
import { ensureAudio, playKick, playWhistle, playCheer, playClick } from './audio.js';
import { drawGame, burstConfetti, stepConfetti } from './render.js';
import { shotParams, makeShotMatch } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = makeInput(canvas);

const { shot, seed } = shotParams();
const match = shot ? makeShotMatch(shot, seed) : makeMatch(seed);

// A handle for automated play-tests (and curious players): the live match.
window.__garudaCup = match;

let lastTime = performance.now();
let time = 0;
let pressedCodes = new Set();

/** True only on the frame a key goes down (edge trigger). */
function keyPressed(code) {
  return pressedCodes.has(code);
}

function startButtonHit(x, y) {
  return x >= STAGE_W / 2 - 170 && x <= STAGE_W / 2 + 170 && y >= 386 && y <= 454;
}

function playAgainHit(x, y) {
  return x >= STAGE_W / 2 - 150 && x <= STAGE_W / 2 + 150 && y >= 470 && y <= 532;
}

function onGoal(side) {
  const goalX = side === 'left-goal' ? PITCH.left : PITCH.right;
  awardGoal(match, side);
  burstConfetti(goalX, (PITCH.top + PITCH.bottom) / 2);
  playCheer();
  playWhistle();
}

function stepPlaying(dt) {
  // The whistle at the end of a half or the match.
  const whistle = tickClock(match, dt);
  if (whistle === 'halftime') {
    playWhistle();
    return;
  }
  if (whistle === 'fulltime') {
    playWhistle(true);
    return;
  }

  const ball = match.ball;
  const controlled = match.controlled;

  // --- The human's player -----------------------------------------------
  const vec = moveVector(input);
  const sprinting = isSprinting(input) && (vec.x !== 0 || vec.y !== 0);
  if (controlled) {
    if (vec.x !== 0 || vec.y !== 0) {
      input.moveTarget = null;
      const speed = topSpeed(controlled, sprinting);
      controlled.vx = vec.x * speed;
      controlled.vy = vec.y * speed;
      controlled.face = vec.x >= 0 ? 1 : -1;
      controlled.x += controlled.vx * dt;
      controlled.y += controlled.vy * dt;
      clampToPitch(controlled);
    } else if (input.moveTarget) {
      const t = input.moveTarget;
      runToward(controlled, t.x, t.y, topSpeed(controlled, false), dt);
      if (Math.hypot(controlled.x - t.x, controlled.y - t.y) < 8) input.moveTarget = null;
    } else {
      controlled.vx *= 0.85;
      controlled.vy *= 0.85;
    }
    drainStamina(controlled, sprinting, dt);

    // Shoot or pass with the ball; lunge at it without.
    if (keyPressed('Space')) {
      if (controlled.hasBall) {
        shootBall(controlled, ball, input.mouse.y);
        match.shots.home += 1;
        playKick();
      } else {
        // A little burst toward the ball: a sliding tackle.
        const a = Math.atan2(ball.y - controlled.y, ball.x - controlled.x);
        controlled.vx = Math.cos(a) * 420;
        controlled.vy = Math.sin(a) * 420;
      }
    }
    if (keyPressed('KeyX') && controlled.hasBall) {
      passBall(controlled, match.squads, ball);
      playKick();
    }
  }

  // --- Everyone else ------------------------------------------------------
  for (const p of allPlayers(match.squads)) {
    if (p === controlled) continue;
    stepAI(p, match.squads, ball, dt);
    drainStamina(p, false, dt);
  }
  // Count shots the computer takes, for the end screen's stats.
  if (ball.shotBy) {
    match.shots[ball.shotBy] += 1;
    ball.shotBy = null;
  }

  // --- The ball -----------------------------------------------------------
  for (const p of allPlayers(match.squads)) {
    if (p.kickCooldown > 0) p.kickCooldown -= dt;
    if (p.hasBall) {
      // The carrier drags the ball along.
      ball.x = p.x + p.face * 24;
      ball.y = p.y;
    }
  }
  for (const p of allPlayers(match.squads)) touchBall(p, ball, match.squads);
  const goal = stepBall(ball, dt);
  if (goal) onGoal(goal);

  // Control follows the ball: the carrier when Garuda has it, else the
  // nearest Garuda player to the ball.
  const carrier = allPlayers(match.squads).find((p) => p.hasBall) ?? null;
  if (carrier && carrier.team === 'home') match.controlled = carrier;
  else if (!carrier || carrier.team === 'away') pickControlled(match);

  if (match.messageTimer > 0) match.messageTimer -= dt;
}

function step(dt) {
  stepConfetti(dt);
  if (match.state === 'playing') {
    stepPlaying(dt);
  } else if (match.state === 'goal') {
    match.goalTimer -= dt;
    match.messageTimer -= dt;
    if (match.goalTimer <= 0) {
      const conceded = match.scorer && match.scorer.team === 'home' ? 'away' : 'home';
      match.state = 'playing';
      match.message = '';
      resetKickoff(match, conceded);
    }
  } else if (match.state === 'halftime') {
    match.halfTimer -= dt;
    if (match.halfTimer <= 0) startSecondHalf(match);
  }

  // Clicks: menu start, play again, or a move order on the pitch.
  const click = consumeClick(input);
  if (click) {
    ensureAudio();
    if (match.state === 'menu') {
      playClick();
      startMatch(match);
    } else if (match.state === 'ended') {
      if (playAgainHit(click.x, click.y)) {
        playClick();
        startMatch(match);
      }
    } else if (match.state === 'playing') {
      if (click.y > PITCH.top && click.y < PITCH.bottom) {
        input.moveTarget = { x: click.x, y: click.y };
      }
    }
  }
  if (match.state === 'menu' && (keyPressed('Enter') || keyPressed('Space'))) {
    ensureAudio();
    playClick();
    startMatch(match);
  }
  if (match.state === 'ended' && keyPressed('KeyR')) {
    ensureAudio();
    playClick();
    startMatch(match);
  }
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  time += dt;
  pressedCodes = consumePressed(input);
  // A deterministic screenshot mode shows its staged state as-is: the frame
  // is a real render of the game's own code, frozen at kickoff, mid-play or
  // full time, so the screenshot always shows the moment it names.
  if (!shot) step(dt);
  drawGame(ctx, match, time);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
