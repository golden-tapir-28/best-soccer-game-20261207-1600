// match.js — the match itself: the clock, the two halves, the score, the
// kickoffs after a goal, and the final whistle. It owns no drawing.

import { PITCH, pitchCenter } from './pitch.js';
import { makeBall } from './ball.js';
import { makeSquads, allPlayers } from './players.js';
import { mulberry32 } from './rng.js';

export const HALF_SECONDS = 60;
export const HALVES = 2;

export function makeMatch(seed = 1) {
  const rng = mulberry32(seed);
  const c = pitchCenter();
  const match = {
    seed,
    rng,
    state: 'menu', // menu | playing | goal | halftime | ended
    half: 1,
    clock: 0, // seconds played in the current half
    score: { home: 0, away: 0 },
    squads: makeSquads(rng),
    ball: makeBall(c.x, c.y),
    controlled: null, // the home player the human drives
    scorer: null, // last goal scorer, for the banner
    goalTimer: 0,
    halfTimer: 0,
    message: '',
    messageTimer: 0,
    shots: { home: 0, away: 0 },
    possession: { home: 0, away: 0 },
    winner: null,
    kickoffTeam: 'home',
  };
  pickControlled(match);
  return match;
}

/** The home player nearest the ball becomes the controlled one. */
export function pickControlled(match) {
  const ball = match.ball;
  let best = null;
  let bestD = Infinity;
  for (const p of match.squads.home) {
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  match.controlled = best;
  return best;
}

export function totalClock(match) {
  return (match.half - 1) * HALF_SECONDS + match.clock;
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function halfLabel(match) {
  if (match.state === 'ended') return 'FT';
  return match.half === 1 ? '1st' : '2nd';
}

/** Put everyone back on their formation spots for a kickoff. */
export function resetKickoff(match, teamWithBall) {
  const rng = mulberry32(match.seed + totalClock(match) * 7 + match.score.home * 13 + match.score.away * 17);
  const c = pitchCenter();
  match.squads = makeSquads(rng);
  match.ball = makeBall(c.x, c.y);
  const taker = match.squads[teamWithBall].find((p) => p.role === 'FW');
  taker.x = c.x - (teamWithBall === 'home' ? 26 : -26);
  taker.y = c.y;
  taker.hasBall = true;
  // A kickoff is not a free tackle: the other side holds off for a moment
  // so the taker can play the ball.
  const other = teamWithBall === 'home' ? 'away' : 'home';
  for (const p of match.squads[other]) p.kickCooldown = 1.4;
  // The midfielder stands behind the taker, not on top of them: the
  // formation's centre spot is the kickoff spot.
  const mid = match.squads[teamWithBall].find((p) => p.role === 'MF');
  const dir = teamWithBall === 'home' ? 1 : -1;
  mid.x = c.x - dir * 110;
  mid.y = c.y + 46;
  match.ball.x = taker.x + (teamWithBall === 'home' ? 20 : -20);
  match.ball.y = c.y;
  match.ball.lastTouch = taker;
  match.kickoffTeam = teamWithBall;
  pickControlled(match);
}

/** Record a goal, freeze play for the celebration, then kick off again. */
export function awardGoal(match, side) {
  // side is the goal the ball entered: 'left-goal' means the away team's
  // goal (Garuda attacks right), so the home side scores.
  const scoredTeam = side === 'left-goal' ? 'away' : 'home';
  match.score[scoredTeam] += 1;
  const scorer = match.ball.lastTouch;
  match.scorer = scorer;
  match.state = 'goal';
  match.goalTimer = 2.6;
  // A goal off the other side's last touch is an own goal: name it honestly.
  match.message =
    scorer && scorer.team !== scoredTeam
      ? 'GOOOL! Gol bunuh diri!'
      : scorer
        ? `GOOOL! ${scorer.name} (${scoredTeam === 'home' ? 'Garuda FC' : 'Komodo United'})`
        : 'GOOOL!';
  match.messageTimer = 2.6;
  for (const p of allPlayers(match.squads)) p.hasBall = false;
}

/** Advance the clock; returns 'halftime' | 'fulltime' | null at the whistle. */
export function tickClock(match, dt) {
  if (match.state !== 'playing') return null;
  match.clock += dt;
  if (match.clock >= HALF_SECONDS) {
    match.clock = HALF_SECONDS;
    if (match.half === 1) {
      match.state = 'halftime';
      match.halfTimer = 3;
      match.message = 'Babak pertama selesai — jeda sebentar';
      match.messageTimer = 3;
      return 'halftime';
    }
    endMatch(match);
    return 'fulltime';
  }
  return null;
}

export function startSecondHalf(match) {
  match.half = 2;
  match.clock = 0;
  match.state = 'playing';
  resetKickoff(match, 'away');
  match.message = 'Babak kedua dimulai!';
  match.messageTimer = 2;
}

export function endMatch(match) {
  match.state = 'ended';
  const { home, away } = match.score;
  match.winner = home > away ? 'home' : away > home ? 'away' : 'draw';
  match.message = '';
  for (const p of allPlayers(match.squads)) p.hasBall = false;
}

/** Start a fresh match from the menu. */
export function startMatch(match) {
  match.score = { home: 0, away: 0 };
  match.half = 1;
  match.clock = 0;
  match.shots = { home: 0, away: 0 };
  match.possession = { home: 0, away: 0 };
  match.winner = null;
  match.scorer = null;
  match.state = 'playing';
  resetKickoff(match, 'home');
  match.message = 'Kickoff! Garuda FC memulai pertandingan';
  match.messageTimer = 2.5;
}
