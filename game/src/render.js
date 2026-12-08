// render.js — everything the eye sees: the crowd, the scoreboard, the
// players, the ball, the menu, the goal banner and the final whistle screen.
// It reads the match and draws it; it never changes the match.

import { STAGE_W, STAGE_H, PITCH, drawPitch, pitchCenter } from './pitch.js';
import { drawBall } from './ball.js';
import { TEAMS, PLAYER_R, allPlayers } from './players.js';
import { formatClock, halfLabel, totalClock } from './match.js';
import { mulberry32 } from './rng.js';

// A fixed crowd: the same faces in the same seats every frame.
const CROWD = (() => {
  const rng = mulberry32(20261207);
  const dots = [];
  const palette = ['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#f472b6', '#e2e8f0', '#a78bfa'];
  for (let i = 0; i < 420; i++) {
    dots.push({
      x: rng() * STAGE_W,
      y: rng() * 1,
      c: palette[Math.floor(rng() * palette.length)],
      r: 2 + rng() * 2.4,
      phase: rng() * Math.PI * 2,
    });
  }
  return dots;
})();

// Confetti pieces thrown when a goal goes in.
let confetti = [];

export function burstConfetti(x, y) {
  const rng = mulberry32((Math.random() * 1e9) | 0);
  const colors = ['#f43f5e', '#f59e0b', '#22c55e', '#3b82f6', '#eab308', '#ffffff'];
  for (let i = 0; i < 140; i++) {
    confetti.push({
      x,
      y,
      vx: (rng() - 0.5) * 520,
      vy: -rng() * 420 - 60,
      c: colors[Math.floor(rng() * colors.length)],
      s: 4 + rng() * 5,
      rot: rng() * Math.PI,
      vr: (rng() - 0.5) * 12,
      life: 2.2 + rng() * 0.8,
    });
  }
}

export function stepConfetti(dt) {
  for (const p of confetti) {
    p.vy += 620 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.vr * dt;
    p.life -= dt;
  }
  confetti = confetti.filter((p) => p.life > 0 && p.y < STAGE_H + 20);
}

function drawCrowd(ctx, time, excited) {
  // Stands: dark bands above and below the pitch.
  ctx.fillStyle = '#0f2a1a';
  ctx.fillRect(0, 0, STAGE_W, PITCH.top - 8);
  ctx.fillRect(0, PITCH.bottom + 8, STAGE_W, STAGE_H - PITCH.bottom - 8);
  ctx.fillStyle = '#14351f';
  ctx.fillRect(0, PITCH.top - 8, STAGE_W, 6);
  ctx.fillRect(0, PITCH.bottom + 2, STAGE_W, 6);

  const jump = excited ? 3.2 : 0.8;
  for (const d of CROWD) {
    const topRow = d.y < 0.5;
    const y = topRow
      ? 12 + d.y * (PITCH.top - 30) + Math.sin(time * 6 + d.phase) * jump
      : PITCH.bottom + 18 + d.y * (STAGE_H - PITCH.bottom - 30) + Math.sin(time * 6 + d.phase) * jump;
    ctx.fillStyle = d.c;
    ctx.beginPath();
    ctx.arc(d.x, y, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawScoreboard(ctx, match) {
  const w = 680;
  const h = 62;
  const x = (STAGE_W - w) / 2;
  const y = 12;
  ctx.save();
  ctx.fillStyle = 'rgba(10, 20, 14, 0.88)';
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textBaseline = 'middle';

  // Team names: home left-aligned, away right-aligned with room for the clock.
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fb7185';
  ctx.fillText('GARUDA FC', x + 20, y + h / 2);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#4ade80';
  ctx.fillText('KOMODO UTD', x + w - 138, y + h / 2);

  // Score in the middle.
  ctx.textAlign = 'center';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${match.score.home}  -  ${match.score.away}`, x + w / 2, y + h / 2 - 2);

  // Clock chip at the far right.
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillStyle = '#fde047';
  ctx.textAlign = 'right';
  ctx.fillText(`${formatClock(totalClock(match))}  ${halfLabel(match)}`, x + w - 16, y + h / 2);
  ctx.restore();
}

function drawPlayer(ctx, p, isControlled, time) {
  const team = TEAMS[p.team];
  ctx.save();
  ctx.translate(p.x, p.y);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(2, 9, PLAYER_R, PLAYER_R * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Controlled-player ring, pulsing gently.
  if (isControlled) {
    const pulse = 3 + Math.sin(time * 5) * 1.2;
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, PLAYER_R + 5 + pulse * 0.4, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Kit: a circle with a trim ring and the shirt number.
  const grad = ctx.createRadialGradient(-5, -6, 3, 0, 0, PLAYER_R + 2);
  grad.addColorStop(0, lighten(team.color));
  grad.addColorStop(1, team.color);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, PLAYER_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), 0, 1);

  // Facing tick and a stamina arc when tired.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(p.face * (PLAYER_R - 2), 0);
  ctx.lineTo(p.face * (PLAYER_R + 5), 0);
  ctx.stroke();
  if (p.stamina < 45) {
    ctx.strokeStyle = p.stamina < 20 ? '#f87171' : '#fbbf24';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, PLAYER_R + 9, -Math.PI / 2, -Math.PI / 2 + (p.stamina / 100) * Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Name tag above the controlled player, clear of the ball at their feet.
  if (isControlled) {
    ctx.save();
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    const label = `${p.name}  •  ${p.role}`;
    const tw = ctx.measureText(label).width;
    roundRect(ctx, p.x - tw / 2 - 7, p.y - PLAYER_R - 27, tw + 14, 19, 9);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.fillText(label, p.x, p.y - PLAYER_R - 17);
    ctx.restore();
  }
}

function lighten(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((n >> 16) & 255) + 46);
  const g = Math.min(255, ((n >> 8) & 255) + 46);
  const b = Math.min(255, (n & 255) + 46);
  return `rgb(${r},${g},${b})`;
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawHints(ctx, match) {
  let hints = '';
  if (match.state === 'playing' || match.state === 'goal' || match.state === 'halftime') {
    hints = 'WASD / Panah: gerak   •   Spasi: tembak   •   X: umpan   •   Shift: sprint   •   Klik: arahkan pemain';
  } else if (match.state === 'ended') {
    hints = 'Tekan R atau klik MAIN LAGI untuk bermain lagi';
  } else {
    return; // the menu explains itself
  }
  ctx.save();
  ctx.font = '15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const tw = ctx.measureText(hints).width;
  ctx.fillStyle = 'rgba(6, 20, 12, 0.75)';
  roundRect(ctx, STAGE_W / 2 - tw / 2 - 14, STAGE_H - 30, tw + 28, 24, 12);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.fillText(hints, STAGE_W / 2, STAGE_H - 18);
  ctx.restore();
}

function drawGoalBanner(ctx, match, time) {
  const pop = Math.min(1, (2.6 - match.goalTimer) * 4);
  const scale = 0.7 + 0.3 * pop;
  ctx.save();
  ctx.translate(STAGE_W / 2, 300);
  ctx.scale(scale, scale);
  ctx.globalAlpha = Math.min(1, pop * 1.4);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 84px system-ui, sans-serif';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.strokeText('GOOOL!', 0, 0);
  const grad = ctx.createLinearGradient(0, -40, 0, 40);
  grad.addColorStop(0, '#fde047');
  grad.addColorStop(1, '#f59e0b');
  ctx.fillStyle = grad;
  ctx.fillText('GOOOL!', 0, 0);
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.strokeText(match.message, 0, 62);
  ctx.fillText(match.message, 0, 62);
  ctx.restore();

  // Confetti on top.
  for (const p of confetti) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.c;
    ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
    ctx.restore();
  }
}

function drawMessage(ctx, match) {
  if (!match.message || match.messageTimer <= 0 || match.state === 'goal') return;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  const tw = ctx.measureText(match.message).width;
  roundRect(ctx, STAGE_W / 2 - tw / 2 - 18, 108, tw + 36, 40, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(match.message, STAGE_W / 2, 129);
  ctx.restore();
}

function drawMenu(ctx, time) {
  ctx.save();
  ctx.fillStyle = 'rgba(6, 24, 14, 0.72)';
  ctx.fillRect(0, 0, STAGE_W, STAGE_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = '900 76px system-ui, sans-serif';
  const grad = ctx.createLinearGradient(0, 180, 0, 260);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(1, '#fde047');
  ctx.fillStyle = grad;
  ctx.fillText('GARUDA CUP', STAGE_W / 2, 218);

  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillStyle = '#4ade80';
  ctx.fillText('Garuda FC  vs  Komodo United', STAGE_W / 2, 282);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText('Sepak bola 5 lawan 5  •  2 babak × 60 detik  •  Siapa paling banyak gol, dia menang', STAGE_W / 2, 322);

  // Start button, gently pulsing.
  const pulse = 1 + Math.sin(time * 3) * 0.04;
  ctx.save();
  ctx.translate(STAGE_W / 2, 420);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = '#e11d48';
  roundRect(ctx, -170, -34, 340, 68, 34);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.fillText('▶  MULAI MAIN', 0, 2);
  ctx.restore();

  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText('WASD / Panah untuk bergerak  •  Spasi menembak  •  X mengumpan  •  Shift sprint', STAGE_W / 2, 520);
  ctx.fillText('Klik di lapangan untuk mengarahkan pemain yang kamu kendalikan (lingkar kuning).', STAGE_W / 2, 548);
  ctx.restore();
}

function drawEndScreen(ctx, match) {
  ctx.save();
  ctx.fillStyle = 'rgba(6, 24, 14, 0.78)';
  ctx.fillRect(0, 0, STAGE_W, STAGE_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const title =
    match.winner === 'draw'
      ? 'SERIIII!'
      : match.winner === 'home'
        ? 'GARUDA FC MENANG!'
        : 'KOMODO UNITED MENANG!';
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.fillStyle = match.winner === 'home' ? '#fb7185' : match.winner === 'away' ? '#4ade80' : '#fde047';
  ctx.fillText(title, STAGE_W / 2, 190);

  ctx.font = 'bold 92px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${match.score.home}  -  ${match.score.away}`, STAGE_W / 2, 300);

  ctx.font = '22px system-ui, sans-serif';
  ctx.fillStyle = '#e2e8f0';
  const line =
    match.winner === 'draw'
      ? 'Kedua tim sama kuat — tidak ada yang kalah hari ini.'
      : match.winner === 'home'
        ? 'Garuda FC membawa pulang Garuda Cup!'
        : 'Komodo United mencuri kemenangan di detik akhir.';
  ctx.fillText(line, STAGE_W / 2, 372);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(
    `Tembakan: Garuda ${match.shots.home}  •  Komodo ${match.shots.away}      Skor akhir setelah 2 × 60 detik`,
    STAGE_W / 2,
    412,
  );

  // Play-again button.
  ctx.fillStyle = '#e11d48';
  roundRect(ctx, STAGE_W / 2 - 150, 470, 300, 62, 31);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('↻  MAIN LAGI  (R)', STAGE_W / 2, 502);
  ctx.restore();
}

/** Draw one frame of the match. */
export function drawGame(ctx, match, time) {
  // Stadium backdrop.
  ctx.fillStyle = '#0b1f13';
  ctx.fillRect(0, 0, STAGE_W, STAGE_H);
  drawCrowd(ctx, time, match.state === 'goal');
  drawPitch(ctx, time);

  // Players, sorted so lower ones overlap upper ones.
  const players = allPlayers(match.squads).sort((a, b) => a.y - b.y);
  for (const p of players) drawPlayer(ctx, p, match.controlled === p, time);
  drawBall(ctx, match.ball);

  drawScoreboard(ctx, match);
  drawHints(ctx, match);
  drawMessage(ctx, match);
  if (match.state === 'goal') drawGoalBanner(ctx, match, time);
  if (match.state === 'menu') drawMenu(ctx, time);
  if (match.state === 'ended') drawEndScreen(ctx, match);
  if (match.state === 'halftime') {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '900 52px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.strokeText('JEDA BABAK', STAGE_W / 2, 300);
    ctx.fillText('JEDA BABAK', STAGE_W / 2, 300);
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(`${match.score.home}  -  ${match.score.away}`, STAGE_W / 2, 352);
    ctx.restore();
  }
}
