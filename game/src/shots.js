// shots.js — deterministic setups for the three screenshots. Each one puts
// the match in a real, playable state so the screenshot is a true render of
// the game, not a mock: `start` is the kickoff, `play` is a live second half,
// `end` is the final whistle screen.
//
//   ?shot=start&seed=1   kickoff, 0-0, 00:00
//   ?shot=play&seed=1    second half, Garuda 2-1, 01:24, ball in play
//   ?shot=end&seed=1     full time, Garuda 3-2

import { makeMatch, startMatch, endMatch, resetKickoff, pickControlled } from './match.js';
import { pitchCenter } from './pitch.js';
import { clampToPitch } from './players.js';
import { mulberry32, range } from './rng.js';

export function shotParams() {
  const q = new URLSearchParams(window.location.search);
  const shot = q.get('shot');
  const seed = Number.parseInt(q.get('seed') ?? '1', 10) || 1;
  return { shot, seed };
}

export function applyShot(match, shot, seed) {
  if (shot === 'start') {
    startMatch(match);
    match.clock = 0;
    match.half = 1;
    return match;
  }
  if (shot === 'play') {
    startMatch(match);
    match.score = { home: 2, away: 1 };
    match.half = 2;
    match.clock = 24; // 60 + 24 = 01:24 on the board
    match.shots = { home: 6, away: 4 };
    // Mid-play: ball near the centre with a small scrum around it, the
    // rest of both teams holding their shape with a seeded scatter.
    const rng = mulberry32(seed * 31 + 7);
    const c = pitchCenter();
    const ballX = c.x + 150;
    const ballY = c.y - 110;
    match.ball.x = ballX;
    match.ball.y = ballY;
    match.ball.vx = 260;
    match.ball.vy = 90;
    for (const p of [...match.squads.home, ...match.squads.away]) {
      p.x = p.homeX + range(rng, -70, 70);
      p.y = p.homeY + range(rng, -50, 50);
      clampToPitch(p); // the scatter never pushes anyone off the pitch
      p.hasBall = false;
      p.stamina = 55 + range(rng, 0, 45);
    }
    const striker = match.squads.home.find((p) => p.role === 'FW');
    striker.x = ballX - 34;
    striker.y = ballY + 8;
    striker.hasBall = true;
    match.ball.x = striker.x + 26;
    match.ball.y = striker.y;
    const defender = match.squads.away.find((p) => p.role === 'DF');
    defender.x = ballX + 40;
    defender.y = ballY - 14;
    pickControlled(match);
    match.message = '';
    match.messageTimer = 0;
    return match;
  }
  if (shot === 'end') {
    startMatch(match);
    match.score = { home: 3, away: 2 };
    match.shots = { home: 9, away: 7 };
    match.half = 2;
    match.clock = 60;
    endMatch(match);
    return match;
  }
  return null;
}

export function makeShotMatch(shot, seed) {
  const match = makeMatch(seed);
  return applyShot(match, shot, seed) ?? match;
}
