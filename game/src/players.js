// players.js — the two teams: who they are, where they stand, how they run,
// how tired they get, and how the computer plays the team you do not control.
//
// Garuda FC (red) is the player's team and attacks to the right.
// Komodo United (green) is the computer's team and attacks to the left.

import { PITCH, pitchCenter } from './pitch.js';
import { BALL_R, kickBall } from './ball.js';
import { range } from './rng.js';

export const PLAYER_R = 15;

export const TEAMS = {
  home: {
    id: 'home',
    name: 'Garuda FC',
    short: 'GRD',
    color: '#e11d48',
    trim: '#ffffff',
    attackDir: 1, // attacks the right-hand goal
  },
  away: {
    id: 'away',
    name: 'Komodo United',
    short: 'KMD',
    color: '#059669',
    trim: '#fde68a',
    attackDir: -1, // attacks the left-hand goal
  },
};

// Formation spots as fractions of the pitch, from the team's own goal
// outwards: goalkeeper, two defenders, midfielder, striker.
const FORMATION = [
  { role: 'GK', fx: 0.04, fy: 0.5 },
  { role: 'DF', fx: 0.24, fy: 0.28 },
  { role: 'DF', fx: 0.24, fy: 0.72 },
  { role: 'MF', fx: 0.48, fy: 0.5 },
  { role: 'FW', fx: 0.68, fy: 0.5 },
];

const NAMES = {
  home: ['Bima', 'Arka', 'Dimas', 'Raka', 'Fajar'],
  away: ['Nusa', 'Tara', 'Saka', 'Wira', 'Gana'],
};

export function makeTeam(teamId, rng) {
  const team = TEAMS[teamId];
  const c = pitchCenter();
  const w = PITCH.right - PITCH.left;
  const h = PITCH.bottom - PITCH.top;
  return FORMATION.map((spot, i) => {
    // The away team mirrors the formation so it defends its own right goal.
    const fx = team.attackDir === 1 ? spot.fx : 1 - spot.fx;
    return {
      id: `${teamId}-${i}`,
      team: teamId,
      num: i + 1,
      name: NAMES[teamId][i],
      role: spot.role,
      homeX: PITCH.left + w * fx,
      homeY: PITCH.top + h * spot.fy,
      x: PITCH.left + w * fx + range(rng, -8, 8),
      y: PITCH.top + h * spot.fy + range(rng, -8, 8),
      vx: 0,
      vy: 0,
      face: team.attackDir,
      stamina: 100,
      hasBall: false,
      kickCooldown: 0,
      targetX: null,
      targetY: null,
    };
  });
}

export function makeSquads(rng) {
  return { home: makeTeam('home', rng), away: makeTeam('away', rng) };
}

export function allPlayers(squads) {
  return [...squads.home, ...squads.away];
}

export function nearestPlayer(players, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

export function teamGoalX(teamId) {
  // The goal the team defends.
  return TEAMS[teamId].attackDir === 1 ? PITCH.left : PITCH.right;
}

export function attackGoalX(teamId) {
  return TEAMS[teamId].attackDir === 1 ? PITCH.right : PITCH.left;
}

/** Move a player toward (tx, ty) at up to `speed` px/s for one step. */
export function runToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) {
    p.vx *= 0.8;
    p.vy *= 0.8;
    return;
  }
  const want = Math.min(speed, d / dt);
  p.vx = (dx / d) * want;
  p.vy = (dy / d) * want;
  p.face = dx >= 0 ? 1 : -1;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  clampToPitch(p);
}

export function clampToPitch(p) {
  const m = PLAYER_R;
  p.x = Math.max(PITCH.left + m, Math.min(PITCH.right - m, p.x));
  p.y = Math.max(PITCH.top + m, Math.min(PITCH.bottom - m, p.y));
}

/** A player's top speed: tired legs run slower. */
export function topSpeed(p, sprinting) {
  const base = p.role === 'FW' ? 235 : p.role === 'GK' ? 200 : 220;
  const tired = 0.72 + 0.28 * (p.stamina / 100);
  return base * tired * (sprinting ? 1.32 : 1);
}

export function drainStamina(p, sprinting, dt) {
  if (sprinting) p.stamina = Math.max(0, p.stamina - 26 * dt);
  else p.stamina = Math.min(100, p.stamina + 9 * dt);
}

/**
 * One AI step for a player who is not controlled by the human. The player
 * either chases the ball, carries it toward the other goal, supports the
 * carrier, or holds a formation spot — whichever its job is right now.
 */
export function stepAI(p, squads, ball, dt) {
  const team = TEAMS[p.team];
  const mates = squads[p.team];
  const foes = squads[p.team === 'home' ? 'away' : 'home'];
  const goalX = attackGoalX(p.team);
  const cy = (PITCH.top + PITCH.bottom) / 2;
  const distBall = Math.hypot(p.x - ball.x, p.y - ball.y);
  const carrier = allPlayers(squads).find((q) => q.hasBall) ?? null;
  const speed = topSpeed(p, false);

  // Goalkeeper: guard the mouth, shuffle with the ball, rush out only when
  // the ball is very close. With the ball, he never chases it — he holds it
  // and launches it upfield (chasing his own ball would walk it into his
  // own net).
  if (p.role === 'GK') {
    if (p.hasBall) {
      if (p.kickCooldown <= 0) {
        // A goalkeeper never holds the ball: launch it upfield.
        const c = pitchCenter();
        const a = Math.atan2(c.y + (Math.random() - 0.5) * 160 - p.y, c.x - p.x);
        kickBall(ball, a, 520);
        ball.lastTouch = p;
        p.hasBall = false;
        p.kickCooldown = 1;
      }
      return;
    }
    const ownX = teamGoalX(p.team);
    const guardX = ownX + team.attackDir * 34;
    const guardY = cy + (ball.y - cy) * 0.32;
    if (distBall < 130 && Math.abs(ball.x - ownX) < 190) {
      runToward(p, ball.x, ball.y, speed, dt);
    } else {
      runToward(p, guardX, guardY, speed * 0.7, dt);
    }
    return;
  }

  // The carrier dribbles at the goal and shoots once in range.
  if (carrier === p) {
    const dGoal = Math.hypot(goalX - p.x, cy - p.y);
    if (dGoal < 250 && p.kickCooldown <= 0) {
      const aim = Math.atan2(cy + (Math.random() - 0.5) * 46 - p.y, goalX - p.x);
      kickBall(ball, aim, 620);
      ball.lastTouch = p;
      ball.shotBy = p.team;
      p.hasBall = false;
      p.kickCooldown = 0.6;
      return;
    }
    // Dribble: push the ball a little ahead while running.
    const a = Math.atan2(cy - p.y, goalX - p.x);
    runToward(p, p.x + Math.cos(a) * 30, p.y + Math.sin(a) * 30, speed * 0.92, dt);
    ball.x = p.x + p.face * (PLAYER_R + BALL_R - 2);
    ball.y = p.y;
    ball.vx = p.vx * 0.9;
    ball.vy = p.vy * 0.9;
    return;
  }

  // No carrier: the nearest outfield player of each side chases the ball.
  const chasers = foes.filter((q) => q.role !== 'GK');
  const nearestFoe = nearestPlayer(foes.filter((q) => q.role !== 'GK'), ball.x, ball.y);
  const nearestMate = nearestPlayer(mates.filter((q) => q.role !== 'GK'), ball.x, ball.y);
  const mySideChases = carrier === null || carrier.team !== p.team;
  if (mySideChases && nearestMate === p) {
    runToward(p, ball.x, ball.y, speed, dt);
    return;
  }
  if (carrier && carrier.team !== p.team && nearestFoe === p) {
    // Press the carrier.
    runToward(p, ball.x, ball.y, speed, dt);
    return;
  }

  // Otherwise hold a supporting spot: near home, shifted toward the ball.
  const shiftX = (ball.x - pitchCenter().x) * 0.28;
  const shiftY = (ball.y - pitchCenter().y) * 0.3;
  runToward(p, p.homeX + shiftX, p.homeY + shiftY, speed * 0.62, dt);
}

/**
 * When a player with the ball is not the carrier any more (a kickoff reset
 * or a goal), drop the ball at their feet.
 */
export function clearBall(p, ball, squads, dt) {
  void squads;
  void dt;
  ball.x = p.x + p.face * (PLAYER_R + BALL_R);
  ball.y = p.y;
  ball.vx = 0;
  ball.vy = 0;
}

/**
 * Ball contact: a player close enough to the ball takes it (a tackle when
 * the other side had it), or nudges it while dribbling past.
 */
export function touchBall(p, ball, squads) {
  const d = Math.hypot(p.x - ball.x, p.y - ball.y);
  if (d > PLAYER_R + BALL_R + 4) return false;
  // A player fresh off a kick or a lost ball cannot touch it again yet:
  // without this, a keeper re-catches his own clearance every frame and
  // the ball never leaves his feet.
  if (p.kickCooldown > 0) return false;
  const carrier = allPlayers(squads).find((q) => q.hasBall) ?? null;
  if (carrier && carrier !== p) {
    // Tackle: win the ball from the carrier.
    if (Math.hypot(ball.vx, ball.vy) > 420) return false;
    carrier.hasBall = false;
    carrier.kickCooldown = 0.8;
  }
  if (!carrier || carrier === p) {
    p.hasBall = true;
    ball.lastTouch = p;
    ball.x = p.x + p.face * (PLAYER_R + BALL_R - 2);
    ball.y = p.y;
    ball.vx = p.vx * 0.85;
    ball.vy = p.vy * 0.85;
    return true;
  }
  return false;
}

/** Pass the ball from `p` toward the most forward open teammate. */
export function passBall(p, squads, ball) {
  const mates = squads[p.team].filter((q) => q !== p);
  if (mates.length === 0) return false;
  const dir = TEAMS[p.team].attackDir;
  const scored = mates.map((m) => ({
    m,
    s: (m.x - p.x) * dir * 2 - Math.hypot(m.x - p.x, m.y - p.y) * 0.5,
  }));
  scored.sort((a, b) => b.s - a.s);
  const target = scored[0].m;
  const a = Math.atan2(target.y - p.y, target.x - p.x);
  kickBall(ball, a, 430);
  ball.lastTouch = p;
  p.hasBall = false;
  p.kickCooldown = 0.45;
  return true;
}

/** Shoot at the opposing goal, aiming a little toward where the player faces. */
export function shootBall(p, ball, aimY) {
  const goalX = attackGoalX(p.team);
  const cy = (PITCH.top + PITCH.bottom) / 2;
  const targetY = aimY === null || aimY === undefined ? cy : aimY;
  const a = Math.atan2(targetY - p.y, goalX - p.x);
  kickBall(ball, a, 640);
  ball.lastTouch = p;
  p.hasBall = false;
  p.kickCooldown = 0.55;
}
