/**
 * Pure HTML5 2D Canvas Living Cambodian Countryside Engine for the Mobile Top Header (/mobile ONLY).
 * - 10 unique Daytime countryside scenes (matching all 10 appMode IDs)
 * - 10 completely distinct Nighttime scenes (0 repeats)
 * - Gentle breeze physics (swaying palms, bamboo, rice stalks, drifting clouds, mist, fireflies, doves, oxcart, relaxed herder)
 * - Embedded interactive Sun / Moon celestial orb at exact (sunX, sunY) for one-tap Day <-> Night switching
 * - Zero external images, zero network dependencies, battery-friendly 30fps throttled loop
 */

export const HEADER_SKY_THEME = {
  main: {
    dayTop: '#451a3e',
    nightTop: '#0e1326',
    dayBg: 'linear-gradient(155deg, #451a3e 0%, #9e3810 52%, #ea8f18 100%)',
    nightBg: 'linear-gradient(160deg, #0e1326 0%, #1d243d 58%, #362825 100%)',
    dayRing: '#fde68a',
    nightRing: '#fbbf24'
  },
  school_classroom_admin: {
    dayTop: '#113c36',
    nightTop: '#071a16',
    dayBg: 'linear-gradient(155deg, #113c36 0%, #1e6456 54%, #3d9179 100%)',
    nightBg: 'linear-gradient(160deg, #071a16 0%, #0e2d25 58%, #164236 100%)',
    dayRing: '#a7f3d0',
    nightRing: '#34d399'
  },
  meeting_minutes: {
    dayTop: '#07486b',
    nightTop: '#071429',
    dayBg: 'linear-gradient(155deg, #07486b 0%, #0c749e 56%, #0e6c7d 100%)',
    nightBg: 'linear-gradient(160deg, #071429 0%, #0f284d 58%, #081b33 100%)',
    dayRing: '#bae6fd',
    nightRing: '#7dd3fc'
  },
  hourly_teacher_report: {
    dayTop: '#0e4f4c',
    nightTop: '#061b1e',
    dayBg: 'linear-gradient(155deg, #0e4f4c 0%, #147c75 56%, #0f6965 100%)',
    nightBg: 'linear-gradient(160deg, #061b1e 0%, #0d3136 58%, #061c20 100%)',
    dayRing: '#99f6e4',
    nightRing: '#2dd4bf'
  },
  notice_invitation: {
    dayTop: '#461e80',
    nightTop: '#130a29',
    dayBg: 'linear-gradient(150deg, #461e80 0%, #8545ba 50%, #d9777f 85%, #f2b279 100%)',
    nightBg: 'linear-gradient(160deg, #130a29 0%, #27154f 58%, #3c1f6e 100%)',
    dayRing: '#fde68a',
    nightRing: '#facc15'
  },
  history_profile: {
    dayTop: '#2b3d54',
    nightTop: '#141c28',
    dayBg: 'linear-gradient(155deg, #2b3d54 0%, #46607d 56%, #718ca8 100%)',
    nightBg: 'linear-gradient(160deg, #141c28 0%, #1f2c3d 58%, #2a3b52 100%)',
    dayRing: '#e2e8f0',
    nightRing: '#93c5fd'
  },
  teacher_hr_leave: {
    dayTop: '#7c1a3c',
    nightTop: '#210d18',
    dayBg: 'linear-gradient(150deg, #7c1a3c 0%, #be2d5b 56%, #e8786d 100%)',
    nightBg: 'linear-gradient(160deg, #210d18 0%, #3d172b 58%, #542039 100%)',
    dayRing: '#fecdd3',
    nightRing: '#fda4af'
  },
  exam_application: {
    dayTop: '#26256e',
    nightTop: '#0e1029',
    dayBg: 'linear-gradient(155deg, #26256e 0%, #4341a8 56%, #6774d4 100%)',
    nightBg: 'linear-gradient(160deg, #0e1029 0%, #191c45 58%, #24275c 100%)',
    dayRing: '#c7d2fe',
    nightRing: '#a5b4fc'
  },
  award_ceremony: {
    dayTop: '#6e3307',
    nightTop: '#1c1309',
    dayBg: 'linear-gradient(150deg, #6e3307 0%, #b8630a 54%, #e5a117 100%)',
    nightBg: 'linear-gradient(160deg, #1c1309 0%, #332210 58%, #4a3014 100%)',
    dayRing: '#fde047',
    nightRing: '#fbbf24'
  },
  admin_report: {
    dayTop: '#163775',
    nightTop: '#091024',
    dayBg: 'linear-gradient(155deg, #163775 0%, #245ab3 56%, #388c72 100%)',
    nightBg: 'linear-gradient(160deg, #091024 0%, #122147 58%, #1b3166 100%)',
    dayRing: '#bfdbfe',
    nightRing: '#fde047'
  }
};

export function getHeaderSkyTheme(appMode) {
  return HEADER_SKY_THEME[appMode] || HEADER_SKY_THEME.main;
}

function rrect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function fillGrad(ctx, w, h, stops) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  stops.forEach(([p, c]) => g.addColorStop(p, c));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

// Interactive Sun / Moon Celestial Orb painted at exact button coordinates (cx, cy)
function drawCelestialOrb(ctx, w, h, cx, cy, t, isNight, options = {}) {
  const { crescent = true, warmTint = '#fef08a', moonTint = '#fef9c3' } = options;
  ctx.save();
  if (!isNight) {
    // Diagonal warm sunbeam
    const ba = 0.1 + 0.05 * Math.sin(t * 0.9);
    const bg = ctx.createLinearGradient(cx, 0, cx - 125, h);
    bg.addColorStop(0, `rgba(255,251,235,${ba * 1.7})`);
    bg.addColorStop(1, 'rgba(255,251,235,0)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(cx - 10, 0);
    ctx.lineTo(cx + 18, 0);
    ctx.lineTo(cx - 100, h);
    ctx.lineTo(cx - 145, h);
    ctx.closePath();
    ctx.fill();

    // Soft breathing solar halo
    const pulse = 1 + 0.08 * Math.sin(t * 1.5);
    const rg = ctx.createRadialGradient(cx, cy, 2, cx, cy, 30 * pulse);
    rg.addColorStop(0, 'rgba(255,253,242,0.96)');
    rg.addColorStop(0.32, `${warmTint}99`);
    rg.addColorStop(0.65, 'rgba(253,230,138,0.16)');
    rg.addColorStop(1, 'rgba(253,230,138,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(cx, cy, 30 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Subtle tap-hint expanding solar ripple
    const rip = (t * 0.38) % 1;
    ctx.strokeStyle = `rgba(255,255,255,${(1 - rip) * 0.48})`;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(cx, cy, 8.8 + rip * 7.5, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#fffef0';
    ctx.beginPath();
    ctx.arc(cx, cy, 8.4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Twinkling stars across the sky
    const stars = [
      [0.14, 0.16], [0.27, 0.12], [0.39, 0.22], [0.51, 0.14],
      [0.62, 0.26], [0.71, 0.14], [0.79, 0.3], [0.46, 0.36], [0.66, 0.42]
    ];
    stars.forEach(([px, py], i) => {
      const a = 0.24 + 0.72 * (0.5 + 0.5 * Math.sin(t * 1.45 + i * 1.6));
      ctx.fillStyle = `rgba(254,249,195,${a})`;
      ctx.beginPath();
      ctx.arc(w * px, h * py, i % 3 === 0 ? 1.25 : 0.85, 0, Math.PI * 2);
      ctx.fill();
    });

    // Moon aura
    const rg = ctx.createRadialGradient(cx, cy, 2, cx, cy, 25);
    rg.addColorStop(0, 'rgba(254,249,195,0.52)');
    rg.addColorStop(0.45, 'rgba(147,197,253,0.16)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(cx, cy, 25, 0, Math.PI * 2);
    ctx.fill();

    // Gentle tap-hint ripple
    const rip = (t * 0.38) % 1;
    ctx.strokeStyle = `rgba(254,240,138,${(1 - rip) * 0.45})`;
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.arc(cx, cy, 8.6 + rip * 7.2, 0, Math.PI * 2);
    ctx.stroke();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = moonTint;
    if (crescent) {
      ctx.rotate(-0.35);
      ctx.beginPath();
      ctx.arc(0, 0, 8.4, 0.52, Math.PI * 2 - 0.52, false);
      ctx.quadraticCurveTo(-2.4, 0, Math.cos(0.52) * 8.4, Math.sin(0.52) * 8.4);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, 8.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
}

function drawSoftClouds(ctx, w, h, t, speed, color = 'rgba(255,255,255,0.22)', count = 2) {
  for (let i = 0; i < count; i++) {
    const span = w + 150;
    const x = ((t * (4.6 + i * 2.1) * speed + i * 145) % span) - 75;
    const y = 14 + i * 14 + Math.sin(t * 0.5 + i) * 1.4;
    const sc = 0.68 + (i % 2) * 0.24;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sc, sc);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(26, 12, 27, 8, 0, 0, Math.PI * 2);
    ctx.ellipse(14, 9, 14, 7.5, 0, 0, Math.PI * 2);
    ctx.ellipse(38, 10, 13, 6.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawMistBand(ctx, w, h, yBase, t, speed, color = 'rgba(255,255,255,0.16)') {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 22) {
    const y = yBase + Math.sin(x * 0.02 + t * 0.55 * speed) * 3.8 + Math.cos(x * 0.011 - t * 0.35 * speed) * 2.4;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawHills(ctx, w, h, yBase, amp, freq, phase, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 18) {
    const y = yBase - Math.sin(x * freq + phase) * amp - Math.cos(x * freq * 0.55 + phase * 1.7) * (amp * 0.45);
    ctx.lineTo(x, y);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
}

function drawSugarPalm(ctx, baseX, baseY, trunkH, lean, t, breeze, color) {
  const sway = Math.sin(t * 1.4 * breeze + baseX * 0.05) * (3.6 * breeze);
  const topX = baseX + lean + sway;
  const topY = baseY - trunkH;
  const midX = baseX + lean * 0.45 + sway * 0.4;
  const midY = baseY - trunkH * 0.52;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2, trunkH * 0.052);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(baseX, baseY);
  ctx.quadraticCurveTo(midX, midY, topX, topY);
  ctx.stroke();

  const angles = [-2.6, -2.05, -1.45, -0.85, -0.25, 0.35, 0.85];
  const frondLen = trunkH * 0.32;
  angles.forEach((ang, idx) => {
    const flutter = Math.sin(t * 2.0 * breeze + idx * 0.9 + baseX) * 0.075 * breeze;
    const a = ang + flutter;
    const ex = topX + Math.cos(a) * frondLen;
    const ey = topY + Math.sin(a) * frondLen + 3.2;
    const cx = topX + Math.cos(a) * frondLen * 0.55;
    const cy = topY + Math.sin(a) * frondLen * 0.55 - 3.2;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(topX, topY);
    ctx.quadraticCurveTo(cx, cy, ex, ey);
    ctx.quadraticCurveTo(cx + 1.4, cy + 4, topX, topY);
    ctx.fill();
  });
  ctx.restore();
}

function drawBamboo(ctx, baseX, baseY, height, t, breeze, color) {
  const sway = Math.sin(t * 1.28 * breeze + baseX * 0.08) * 4.2 * breeze;
  const topX = baseX + sway;
  const topY = baseY - height;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(baseX, baseY);
  ctx.quadraticCurveTo(baseX + sway * 0.4, baseY - height * 0.5, topX, topY);
  ctx.stroke();
  ctx.fillStyle = color;
  for (let i = 1; i <= 4; i++) {
    const frac = i / 4.4;
    const lx = baseX + sway * frac * frac;
    const ly = baseY - height * frac;
    const dir = i % 2 === 0 ? 1 : -1;
    const lf = Math.sin(t * 2.1 * breeze + i) * 1.9 * breeze;
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.quadraticCurveTo(lx + dir * 9, ly - 3.6 + lf, lx + dir * 16, ly + 1.8 + lf);
    ctx.quadraticCurveTo(lx + dir * 8.5, ly + 1.8 + lf, lx, ly);
    ctx.fill();
  }
  ctx.restore();
}

function drawBirds(ctx, w, h, t, breeze, color = 'rgba(255,248,225,0.68)') {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.2;
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const bx = w - ((t * (10 + i * 2) * breeze + i * 95) % (w + 90)) + 45;
    const by = 22 + i * 8 + Math.sin(t * 1.7 + i * 2) * 2.4;
    const flap = Math.sin(t * 5.0 + i * 1.9) * 2.8;
    ctx.beginPath();
    ctx.moveTo(bx - 4.8, by + flap);
    ctx.quadraticCurveTo(bx - 1.8, by - 2.2, bx, by);
    ctx.quadraticCurveTo(bx + 1.8, by - 2.2, bx + 4.8, by + flap);
    ctx.stroke();
  }
  ctx.restore();
}

function drawFireflies(ctx, w, h, t, breeze, rgb = '254, 240, 138', count = 8) {
  for (let i = 0; i < count; i++) {
    const fx = w * (0.24 + ((i * 0.088) % 0.7)) + Math.sin(t * 0.85 * breeze + i * 2.1) * 12;
    const fy = h * (0.3 + ((i * 0.14) % 0.6)) + Math.cos(t * 1.05 * breeze + i * 1.7) * 5.5;
    const glow = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * 2.2 + i * 2.4));
    const rg = ctx.createRadialGradient(fx, fy, 0.5, fx, fy, 6.2);
    rg.addColorStop(0, `rgba(${rgb},${glow})`);
    rg.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(fx, fy, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(255,255,240,${glow})`;
    ctx.beginPath();
    ctx.arc(fx, fy, 1.15, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFloatingParticles(ctx, w, h, t, breeze, color, count = 9, shape = 'petal') {
  ctx.save();
  for (let i = 0; i < count; i++) {
    const px = ((t * (9 + (i % 4) * 3.5) * breeze + i * 47) % (w + 30)) - 15;
    const py = ((i * 18 + t * (4 + (i % 3) * 1.8) * breeze) % Math.max(24, h - 18)) + 10 + Math.sin(t * 1.9 + i) * 3.5;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(t * 1.15 * breeze + i);
    ctx.fillStyle = color;
    if (shape === 'petal') {
      ctx.beginPath();
      ctx.ellipse(0, 0, 3.0, 1.5, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, 1.45, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
}

function drawSoftRain(ctx, w, h, t, breeze, color = 'rgba(220,252,245,0.26)') {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 0.85;
  ctx.lineCap = 'round';
  for (let i = 0; i < 16; i++) {
    const rx = (((i * 25 + t * -16 * breeze) % (w + 40)) + (w + 40)) % (w + 40) - 20;
    const ry = ((i * 16 + t * 52 * breeze) % (h + 20)) - 10;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - 3.8 * breeze, ry + 9.5);
    ctx.stroke();
  }
  ctx.restore();
}

function drawWaterRipples(ctx, w, yTop, h, t, breeze, color = 'rgba(255,255,255,0.24)') {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.05;
  ctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const rx = w * (0.44 + ((i * 0.09) % 0.5)) + Math.sin(t * 1.25 * breeze + i) * 6.5;
    const ry = yTop + 3 + (i % 4) * ((h - yTop - 5) / 4);
    const rw = 15 + (i % 3) * 10;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx + rw, ry);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPagoda(ctx, x, baseY, scale, color) {
  ctx.save();
  ctx.translate(x, baseY);
  ctx.scale(scale, scale);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -48);
  ctx.lineTo(3, -36);
  ctx.lineTo(14, -26);
  ctx.quadraticCurveTo(22, -20, 27, -23);
  ctx.quadraticCurveTo(21, -16, 15, -16);
  ctx.lineTo(24, -7);
  ctx.quadraticCurveTo(32, -2, 36, -5);
  ctx.quadraticCurveTo(29, 2, 22, 1);
  ctx.lineTo(24, 14);
  ctx.lineTo(-24, 14);
  ctx.lineTo(-22, 1);
  ctx.quadraticCurveTo(-29, 2, -36, -5);
  ctx.quadraticCurveTo(-32, -2, -24, -7);
  ctx.lineTo(-15, -16);
  ctx.quadraticCurveTo(-21, -16, -27, -23);
  ctx.quadraticCurveTo(-22, -20, -14, -26);
  ctx.lineTo(-3, -36);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawVillageHut(ctx, x, baseY, isNight, t, silColor) {
  ctx.save();
  ctx.translate(x, baseY);
  ctx.fillStyle = silColor;
  ctx.beginPath();
  ctx.moveTo(-20, -15);
  ctx.lineTo(0, -28);
  ctx.lineTo(20, -15);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(-14, -15, 28, 11);
  ctx.fillRect(-12, -4, 2.4, 7);
  ctx.fillRect(9.6, -4, 2.4, 7);
  if (isNight) {
    const fl = 0.78 + 0.22 * Math.sin(t * 4.2 + x);
    const rg = ctx.createRadialGradient(0, -10, 1, 0, -10, 17);
    rg.addColorStop(0, `rgba(253,224,71,${0.55 * fl})`);
    rg.addColorStop(1, 'rgba(253,224,71,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(0, -10, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(254,240,138,${fl})`;
    ctx.fillRect(-3.8, -12.5, 7.6, 5.5);
  }
  ctx.restore();
}

function drawRiceField(ctx, w, h, t, breeze, color1, color2) {
  ctx.save();
  ctx.strokeStyle = color1;
  ctx.lineWidth = 1.2;
  for (let x = 5; x < w; x += 9) {
    const wave = Math.sin(x * 0.045 - t * 2.1 * breeze) * (4.6 * breeze);
    const sh = 12 + (x % 3) * 2.8;
    ctx.beginPath();
    ctx.moveTo(x, h);
    ctx.quadraticCurveTo(x + wave * 0.4, h - sh * 0.55, x + wave, h - sh);
    ctx.stroke();
    if (color2) {
      ctx.fillStyle = color2;
      ctx.beginPath();
      ctx.ellipse(x + wave + 1.4, h - sh, 2.3, 1.1, 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawLotusFlower(ctx, x, y, sc, t, breeze, isNight) {
  const bob = Math.sin(t * 1.45 * breeze + x * 0.1) * 1.5;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(sc, sc);
  ctx.fillStyle = isNight ? 'rgba(20,83,45,0.75)' : 'rgba(22,163,74,0.62)';
  ctx.beginPath();
  ctx.ellipse(0, 3, 13, 3.8, 0, 0, Math.PI * 2);
  ctx.fill();
  if (isNight) {
    const g = ctx.createRadialGradient(0, -3, 1, 0, -3, 16);
    g.addColorStop(0, 'rgba(254,240,138,0.85)');
    g.addColorStop(0.5, 'rgba(251,146,60,0.28)');
    g.addColorStop(1, 'rgba(251,146,60,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, -3, 16, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = isNight ? '#fde68a' : '#f9a8d4';
  ctx.beginPath();
  ctx.ellipse(-4.8, -1, 5.2, 2.5, -0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(4.8, -1, 5.2, 2.5, 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = isNight ? '#fef9c3' : '#fbcfe8';
  ctx.beginPath();
  ctx.ellipse(0, -3, 3.4, 5.6, 0, 0, Math.PI * 2);
  ctx.fill();
  if (isNight) {
    ctx.fillStyle = `rgba(255,255,255,${0.8 + 0.2 * Math.sin(t * 6 + x)})`;
    ctx.beginPath();
    ctx.arc(0, -5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Messenger Dove carrying sealed golden letter (ព្រាបសពាំសារលិខិត)
function drawMessengerDove(ctx, x, y, sc, t, breeze, isNight) {
  const flap = Math.sin(t * 6.2 * breeze + x * 0.05) * 5.5;
  const glide = Math.sin(t * 2.0 + x * 0.04) * 2.0;
  ctx.save();
  ctx.translate(x, y + glide);
  ctx.scale(sc, sc);
  if (isNight) {
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 16);
    g.addColorStop(0, 'rgba(254,249,195,0.45)');
    g.addColorStop(1, 'rgba(254,249,195,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = isNight ? 'rgba(253,224,71,0.72)' : 'rgba(254,240,138,0.85)';
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.moveTo(-6, 4.5);
  ctx.quadraticCurveTo(-14, 5.5 + Math.sin(t * 4.8) * 2.2, -22, 3.8 - Math.sin(t * 4.8) * 1.8);
  ctx.stroke();

  ctx.fillStyle = isNight ? '#e2e8f0' : '#f1f5f9';
  ctx.beginPath();
  ctx.moveTo(-2, -1);
  ctx.quadraticCurveTo(-5, -9.5 - flap * 0.7, -11.5, -6.5 - flap);
  ctx.quadraticCurveTo(-7.5, -1, -2, 0);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(0, 0, 8, 3.6, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-6.5, 1);
  ctx.lineTo(-13, 3.8);
  ctx.lineTo(-11, -1.5);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(7, -2.3, 3.0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.moveTo(9.8, -2.6);
  ctx.lineTo(12.6, -1.8);
  ctx.lineTo(9.8, -1.0);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(1, 0);
  ctx.quadraticCurveTo(2, -10.5 - flap, -6.5, -8.5 - flap * 1.05);
  ctx.quadraticCurveTo(-4, -1, 1, 1);
  ctx.fill();

  ctx.save();
  ctx.translate(5.6, 4.2);
  ctx.rotate(Math.sin(t * 3.8) * 0.12);
  ctx.fillStyle = '#fffbeb';
  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 0.85;
  rrect(ctx, -4.6, -3, 9.2, 6, 1);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-4.4, -2.8);
  ctx.lineTo(0, 0.4);
  ctx.lineTo(4.4, -2.8);
  ctx.stroke();
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(0, 0.4, 1.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

// Village wooden notice board kiosk with fluttering papers (ក្ដារជូនដំណឹងភូមិ)
function drawVillageNoticeBoard(ctx, x, baseY, sc, t, breeze, isNight) {
  ctx.save();
  ctx.translate(x, baseY);
  ctx.scale(sc, sc);
  ctx.fillStyle = isNight ? '#3b2416' : '#6b3a1e';
  ctx.fillRect(-15, -24, 3.2, 26);
  ctx.fillRect(11.8, -24, 3.2, 26);
  ctx.fillStyle = isNight ? '#4a2e1d' : '#92400e';
  rrect(ctx, -17, -26, 34, 16, 2);
  ctx.fill();
  ctx.fillStyle = isNight ? '#2b1b12' : '#78350f';
  rrect(ctx, -15, -24, 30, 12, 1.4);
  ctx.fill();

  const fl1 = Math.sin(t * 3.0 * breeze) * 1.3;
  const fl2 = Math.sin(t * 2.6 * breeze + 1.2) * 1.2;
  ctx.fillStyle = isNight ? '#fef9c3' : '#ffffff';
  ctx.beginPath();
  ctx.moveTo(-11.5, -22.5);
  ctx.lineTo(-3, -22.5);
  ctx.lineTo(-3 + fl1, -14);
  ctx.lineTo(-11.5 + fl1 * 0.7, -14);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(2, -22.5);
  ctx.lineTo(10.5, -22.5);
  ctx.lineTo(10.5 + fl2, -15);
  ctx.lineTo(2 + fl2 * 0.7, -15);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(-7.2, -21.8, 1.0, 0, Math.PI * 2);
  ctx.arc(6.2, -21.8, 1.0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = isNight ? '#581c87' : '#b45309';
  ctx.beginPath();
  ctx.moveTo(-22, -25.5);
  ctx.quadraticCurveTo(0, -37.5, 22, -25.5);
  ctx.lineTo(18.5, -23.8);
  ctx.quadraticCurveTo(0, -33, -18.5, -23.8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.moveTo(0, -37.5);
  ctx.lineTo(2, -32);
  ctx.lineTo(-2, -32);
  ctx.closePath();
  ctx.fill();

  if (isNight) {
    const sw = Math.sin(t * 2.1 * breeze) * 1.1;
    const lg = ctx.createRadialGradient(sw, -22, 1, sw, -22, 22);
    lg.addColorStop(0, 'rgba(254,240,138,0.85)');
    lg.addColorStop(0.5, 'rgba(251,146,60,0.28)');
    lg.addColorStop(1, 'rgba(251,146,60,0)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.arc(sw, -22, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(sw, -24.5, 2.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Village messenger on bicycle delivering letters (អ្នកជិះកង់នាំលិខិតជូនដំណឹង)
function drawMessengerCyclist(ctx, x, baseY, sc, t, isNight) {
  const wsp = t * 5.0;
  const bob = Math.sin(t * 5.0) * 0.55;
  ctx.save();
  ctx.translate(x, baseY + bob);
  ctx.scale(sc, sc);

  if (isNight) {
    const bg = ctx.createLinearGradient(13, -13, 52, -4);
    bg.addColorStop(0, 'rgba(254,249,195,0.62)');
    bg.addColorStop(1, 'rgba(254,249,195,0)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(13, -13);
    ctx.lineTo(52, -20);
    ctx.lineTo(52, 2);
    ctx.closePath();
    ctx.fill();
  }

  [-10.5, 10.5].forEach((wx) => {
    ctx.strokeStyle = isNight ? '#cbd5e1' : '#334155';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(wx, -6, 5.8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(wx + Math.cos(wsp) * 5, -6 + Math.sin(wsp) * 5);
    ctx.lineTo(wx - Math.cos(wsp) * 5, -6 - Math.sin(wsp) * 5);
    ctx.stroke();
  });

  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-10.5, -6);
  ctx.lineTo(-2, -13.5);
  ctx.lineTo(7.5, -13.5);
  ctx.lineTo(10.5, -6);
  ctx.moveTo(-2, -13.5);
  ctx.lineTo(-1, -6);
  ctx.lineTo(-10.5, -6);
  ctx.moveTo(7.5, -13.5);
  ctx.lineTo(6.5, -17.5);
  ctx.lineTo(10, -18.5);
  ctx.stroke();

  ctx.fillStyle = '#92400e';
  rrect(ctx, -16, -16.5, 8.5, 6, 1.1);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-14.8, -19.2, 3, 3.8);
  ctx.fillRect(-11, -20, 3.2, 4.6);

  const ped = Math.sin(wsp) * 2.2;
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(-2, -14.5);
  ctx.lineTo(-1 + ped, -6.5);
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  rrect(ctx, -4.8, -23.5, 8, 9.5, 2.3);
  ctx.fill();
  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-3.8, -22.5);
  ctx.lineTo(2.4, -15.5);
  ctx.stroke();
  ctx.strokeStyle = '#d69e74';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(2, -21);
  ctx.lineTo(9, -18);
  ctx.stroke();

  ctx.fillStyle = '#d69e74';
  ctx.beginPath();
  ctx.arc(0, -26.5, 2.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fcd34d';
  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  ctx.moveTo(-6.6, -27.2);
  ctx.lineTo(0.2, -31.8);
  ctx.lineTo(7, -27.2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

// Grazing buffalo + Relaxed buffalo herder ("ដេកគងអន្ទាក់ខ្លា")
function drawBuffaloMini(ctx, x, y, t, sc = 0.65) {
  const headDip = Math.sin(t * 1.4 + x) * 1.4;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sc, sc);
  ctx.fillStyle = '#334155';
  ctx.fillRect(-8.5, -5.5, 2.5, 7.5);
  ctx.fillRect(-4, -5, 2.3, 7);
  ctx.fillRect(3.8, -5.5, 2.5, 7.5);
  ctx.fillRect(7.5, -5, 2.3, 7);
  ctx.fillStyle = '#475569';
  ctx.beginPath();
  ctx.ellipse(0, -10, 11, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(11, -10.5 + headDip);
  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.ellipse(2, 1, 4.5, 3.4, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -1.6);
  ctx.quadraticCurveTo(-3, -6, -5.5, -4.2);
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}

function drawRelaxedHerderMini(ctx, x, y, sc, t, breeze) {
  const footBob = Math.sin(t * 2.5 * breeze) * 2.4;
  const breath = Math.sin(t * 1.4) * 0.4;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sc, sc);

  ctx.fillStyle = '#e7d3a3';
  ctx.strokeStyle = '#a16207';
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  ctx.ellipse(-1, 2, 20, 3.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-4, -1.5);
  ctx.lineTo(-11, -12);
  ctx.lineTo(-17, 0.5);
  ctx.stroke();

  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3.1;
  ctx.beginPath();
  ctx.moveTo(-4, -2);
  ctx.lineTo(-11, -12.3);
  ctx.lineTo(-21.5, -16 + footBob);
  ctx.stroke();
  ctx.fillStyle = '#d69e74';
  ctx.beginPath();
  ctx.ellipse(-22.8, -17 + footBob, 2.5, 1.4, -0.5 + footBob * 0.06, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(4, -2.5 + breath);
  ctx.rotate(-0.22);
  ctx.fillStyle = '#f8fafc';
  rrect(ctx, -8.5, -4, 15.5, 7.2, 3);
  ctx.fill();
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(-8, -3.8, 4, 6.8);
  ctx.restore();

  ctx.strokeStyle = '#d69e74';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(8.5, -4.8 + breath);
  ctx.lineTo(14, -11 + breath);
  ctx.lineTo(16.5, -6.2 + breath);
  ctx.stroke();

  ctx.fillStyle = '#d69e74';
  ctx.beginPath();
  ctx.arc(14, -6.5 + breath, 3.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(11.8, -9.8 + breath);
  ctx.rotate(-0.42);
  ctx.fillStyle = '#fde047';
  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(-7, 1.4);
  ctx.lineTo(0, -5);
  ctx.lineTo(7, 1.4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}

// Traditional Khmer Oxcart with Pair of Oxen & Owner Riding on Top
function drawKhmerOxcartMini(ctx, x, baseY, sc, t) {
  const wsp = t * 2.6;
  const bob = Math.abs(Math.sin(t * 4.2)) * 0.85;
  ctx.save();
  ctx.translate(x, baseY);
  ctx.scale(sc, sc);

  const drawOx = (oxX, oxY, bodyCol, hornCol, phase) => {
    const leg = Math.sin(t * 4.2 + phase) * 3.5;
    ctx.save();
    ctx.translate(oxX, oxY);
    ctx.strokeStyle = bodyCol;
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-7, -7); ctx.lineTo(-7 + leg, 0);
    ctx.moveTo(-4, -7); ctx.lineTo(-4 - leg, 0);
    ctx.moveTo(6, -7); ctx.lineTo(6 - leg, 0);
    ctx.moveTo(9, -7); ctx.lineTo(9 + leg, 0);
    ctx.stroke();
    ctx.fillStyle = bodyCol;
    ctx.beginPath(); ctx.ellipse(0, -11, 10, 5.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(5, -15.5, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(11.8, -13, 4.4, 3, 0.28, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = hornCol; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(10.6, -15.5); ctx.quadraticCurveTo(9.8, -20.2, 13.5, -19.8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(12.6, -15.2); ctx.quadraticCurveTo(15, -19.8, 16.5, -18); ctx.stroke();
    ctx.restore();
  };
  drawOx(30, -2, '#d6c2a1', '#78350f', 1.4);
  drawOx(26, 0, '#fef3c7', '#5c2d16', 0);

  ctx.strokeStyle = '#5c2d16'; ctx.lineWidth = 2.0; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-4, -10 - bob * 0.4);
  ctx.quadraticCurveTo(13, -10.5, 30, -16);
  ctx.stroke();

  ctx.save();
  ctx.translate(-15, -bob * 0.5);
  ctx.fillStyle = '#facc15';
  ctx.beginPath(); ctx.ellipse(-5, -19, 12, 6, -0.08, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#78350f'; ctx.strokeStyle = '#451a03'; ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-18, -17.5); ctx.lineTo(12.5, -17.5);
  ctx.quadraticCurveTo(20, -19.5, 22, -26);
  ctx.lineTo(19.5, -26.5);
  ctx.quadraticCurveTo(17, -21, 10.5, -10.5);
  ctx.lineTo(-16, -10.5);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  // Owner riding on top
  ctx.save();
  ctx.translate(9, -17.5 + Math.sin(t * 4.2) * 0.65);
  ctx.fillStyle = '#1e293b'; ctx.fillRect(-2, -2, 5.5, 4);
  ctx.fillStyle = '#fffbeb'; rrect(ctx, -4.2, -11, 7.4, 9.5, 2.3); ctx.fill();
  ctx.fillStyle = '#dc2626'; ctx.fillRect(-3.6, -10.5, 2.5, 7.6);
  ctx.fillStyle = '#d69e74'; ctx.beginPath(); ctx.arc(-0.5, -13.6, 3.0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fde047'; ctx.strokeStyle = '#b45309'; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(-6.8, -14.4); ctx.lineTo(-0.5, -19.6); ctx.lineTo(6.2, -14.4); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#d69e74'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(2, -9); ctx.lineTo(8, -6.5); ctx.stroke();
  ctx.strokeStyle = 'rgba(69,26,3,0.75)'; ctx.lineWidth = 0.85;
  ctx.beginPath(); ctx.moveTo(8, -6.5); ctx.quadraticCurveTo(17, -3, 30, -1.5); ctx.stroke();
  ctx.restore();

  // Rotating spoked wooden wheel
  const wx = -2, wy = -10, wr = 10;
  ctx.strokeStyle = '#451a03'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.arc(wx, wy, wr, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#92400e'; ctx.lineWidth = 1.1;
  for (let sp = 0; sp < 4; sp++) {
    const ang = wsp + (sp * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(wx + Math.cos(ang) * (wr - 1), wy + Math.sin(ang) * (wr - 1));
    ctx.lineTo(wx - Math.cos(ang) * (wr - 1), wy - Math.sin(ang) * (wr - 1));
    ctx.stroke();
  }
  ctx.fillStyle = '#fde68a';
  ctx.beginPath(); ctx.arc(wx, wy, 2.1, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.restore();
}

export function paintMobileCountrysideHeader(ctx, w, h, cfg) {
  const { appMode = 'main', isNight = false, t = 0, sunX = w - 26, sunY = 23, breeze = 1.0 } = cfg || {};
  ctx.clearRect(0, 0, w, h);

  if (appMode === 'main') {
    if (!isNight) {
      fillGrad(ctx, w, h, [[0, '#451a3e'], [0.48, '#9e3810'], [1, '#ea8f18']]);
      drawCelestialOrb(ctx, w, h, sunX, sunY, t, false, { warmTint: '#fef08a' });
      drawSoftClouds(ctx, w, h, t, breeze, 'rgba(255,237,213,0.22)', 2);
      drawHills(ctx, w, h, h * 0.84, 8, 0.015, 0.4, 'rgba(92,28,12,0.34)');
      drawPagoda(ctx, w * 0.72, h * 0.88, 0.56, 'rgba(69,16,8,0.44)');
      drawSugarPalm(ctx, w * 0.91, h, 58, -4, t, breeze, 'rgba(67,20,7,0.52)');
      drawSugarPalm(ctx, w * 0.83, h, 42, 3, t, breeze, 'rgba(67,20,7,0.42)');
      drawBirds(ctx, w, h, t, breeze, 'rgba(255,244,214,0.72)');
    } else {
      fillGrad(ctx, w, h, [[0, '#0e1326'], [0.55, '#1d243d'], [1, '#362825']]);
      drawCelestialOrb(ctx, w, h, sunX, sunY, t, true, { crescent: false });
      drawHills(ctx, w, h, h * 0.86, 7.5, 0.016, 1.2, 'rgba(15,18,30,0.6)');
      drawVillageHut(ctx, w * 0.73, h * 0.94, true, t, 'rgba(20,16,22,0.78)');
      drawSugarPalm(ctx, w * 0.92, h, 56, -5, t, breeze, 'rgba(12,16,26,0.75)');
      drawFireflies(ctx, w, h, t, breeze, '253,224,71', 8);
    }
  } else if (appMode === 'school_classroom_admin') {
    if (!isNight) {
      fillGrad(ctx, w, h, [[0, '#113c36'], [0.52, '#1e6456'], [1, '#3d9179']]);
      drawCelestialOrb(ctx, w, h, sunX, sunY, t, false, { warmTint: '#d1fae5' });
      drawSoftClouds(ctx, w, h, t, breeze, 'rgba(236,253,245,0.22)', 3);
      drawHills(ctx, w, h, h * 0.68, 11, 0.014, 0.8, 'rgba(209,250,229,0.16)');
      drawMistBand(ctx, w, h, h * 0.73, t, breeze, 'rgba(236,253,245,0.18)');
      drawHills(ctx, w, h, h * 0.84, 7.5, 0.018, 2.1, 'rgba(6,78,59,0.4)');
      drawRiceField(ctx, w, h, t, breeze, 'rgba(167,243,208,0.34)', null);
      drawSoftRain(ctx, w, h, t, breeze, 'rgba(220,252,245,0.26)');
    } else {
      fillGrad(ctx, w, h, [[0, '#071a16'], [0.55, '#0e2d25'], [1, '#164236']]);
      drawCelestialOrb(ctx, w, h, sunX, sunY, t, true, { crescent: true });
      drawMistBand(ctx, w, h, h * 0.78, t, breeze, 'rgba(167,243,208,0.1)');
      drawBamboo(ctx, w * 0.93, h, 68, t, breeze, 'rgba(6,40,30,0.72)');
      drawBamboo(ctx, w * 0.86, h, 54, t, breeze, 'rgba(6,40,30,0.58)');
      drawVillageHut(ctx, w * 0.71, h * 0.95, true, t, 'rgba(8,28,22,0.82)');
      drawSoftRain(ctx, w, h, t, breeze, 'rgba(167,243,208,0.16)');
      drawFireflies(ctx, w, h, t, breeze, '110,231,183', 7);
    }
  } else if (appMode === 'meeting_minutes') {
    if (!isNight) {
      fillGrad(ctx, w, h, [[0, '#07486b'], [0.52, '#0c749e'], [0.74, '#229ec2'], [1, '#0e6c7d']]);
      drawCelestialOrb(ctx, w, h, sunX, sunY, t, false, { warmTint: '#e0f2fe' });
      drawSoftClouds(ctx, w, h, t, breeze, 'rgba(255,255,255,0.25)', 2);
      drawHills(ctx, w, h, h * 0.74, 7, 0.015, 0.3, 'rgba(12,74,110,0.28)');
      drawWaterRipples(ctx, w, h * 0.74, h, t, breeze, 'rgba(224,242,254,0.28)');
      drawLotusFlower(ctx, w * 0.74, h * 0.88, 0.88, t, breeze, false);
      drawLotusFlower(ctx, w * 0.89, h * 0.84, 0.74, t, breeze, false);
    } else {
      fillGrad(ctx, w, h, [[0, '#071429'], [0.56, '#0f284d'], [0.74, '#143561'], [1, '#081b33']]);
      drawCelestialOrb(ctx, w, h, sunX, sunY, t, true, { crescent: false });
      drawWaterRipples(ctx, w, h * 0.74, h, t, breeze, 'rgba(254,240,138,0.22)');
      drawLotusFlower(ctx, w * 0.73, h * 0.88, 0.88, t, breeze, true);
      drawLotusFlower(ctx, w * 0.88, h * 0.85, 0.76, t, breeze, true);
    }
  } else if (appMode === 'hourly_teacher_report') {
    if (!isNight) {
      fillGrad(ctx, w, h, [[0, '#0e4f4c'], [0.52, '#147c75'], [0.72, '#249c91'], [1, '#0f6965']]);
      drawCelestialOrb(ctx, w, h, sunX, sunY, t, false, { warmTint: '#ccfbf1' });
      drawSoftClouds(ctx, w, h, t, breeze, 'rgba(240,253,250,0.22)', 2);
      drawHills(ctx, w, h, h * 0.72, 8.5, 0.017, 1.5, 'rgba(13,66,62,0.34)');
      drawWaterRipples(ctx, w, h * 0.72, h, t, breeze, 'rgba(204,251,241,0.32)');
      const bx = w * 0.77 + Math.sin(t * 0.65 * breeze) * 16;
      const by = h * 0.86 + Math.sin(t * 1.9 * breeze) * 1.3;
      ctx.fillStyle = 'rgba(40,22,12,0.68)';
      ctx.beginPath();
      ctx.moveTo(bx - 20, by);
      ctx.quadraticCurveTo(bx, by + 6.5, bx + 20, by);
      ctx.closePath();
      ctx.fill();
      drawBamboo(ctx, w * 0.94, h * 0.84, 50, t, breeze, 'rgba(10,55,50,0.52)');
    } else {
      fillGrad(ctx, w, h, [[0, '#061b1e'], [0.54, '#0d3136'], [0.74, '#103b40'], [1, '#061c20']]);
      drawCelestialOrb(ctx, w, h, sunX, sunY, t, true, { crescent: true });
      drawMistBand(ctx, w, h, h * 0.72, t, breeze, 'rgba(153,246,228,0.09)');
      drawWaterRipples(ctx, w, h * 0.74, h, t, breeze, 'rgba(45,212,191,0.2)');
      const bx = w * 0.77 + Math.sin(t * 0.55 * breeze) * 15;
      const by = h * 0.86 + Math.sin(t * 1.6 * breeze) * 1.2;
      const lg = ctx.createRadialGradient(bx + 13, by - 4, 1, bx + 13, by - 4, 17);
      lg.addColorStop(0, 'rgba(253,224,71,0.85)');
      lg.addColorStop(1, 'rgba(253,224,71,0)');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.arc(bx + 13, by - 4, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(bx + 13, by - 4, 1.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(8,22,25,0.85)';
      ctx.beginPath();
      ctx.moveTo(bx - 20, by);
      ctx.quadraticCurveTo(bx, by + 6.5, bx + 20, by);
      ctx.closePath();
      ctx.fill();
    }
  } else if (appMode === 'notice_invitation') {
    // Messenger Cyclist + Village Notice Board + White Messenger Doves (ZERO pagoda!)
    if (!isNight) {
      fillGrad(ctx, w, h, [[0, '#461e80'], [0.48, '#8545ba'], [0.82, '#d9777f'], [1, '#f2b279']]);
      drawCelestialOrb(ctx, w, h, sunX, sunY, t, false, { warmTint: '#fde68a' });
      drawSoftClouds(ctx, w, h, t, breeze, 'rgba(255,243,230,0.26)', 2);
      drawHills(ctx, w, h, h * 0.82, 7.5, 0.015, 0.7, 'rgba(67,22,110,0.34)');
      drawSugarPalm(ctx, w * 0.94, h, 48, -3, t, breeze, 'rgba(46,16,74,0.48)');
      drawVillageNoticeBoard(ctx, w * 0.84, h * 0.97, 0.82, t, breeze, false);
      const cx = w * 0.4 + ((t * 18 * breeze) % (w * 0.68));
      drawMessengerCyclist(ctx, cx > w + 22 ? cx - w * 0.68 : cx, h * 0.98, 0.68, t, false);
      const dx1 = ((t * 20 * breeze + 90) % (w + 90)) - 45;
      const dx2 = ((t * 16 * breeze + 230) % (w + 90)) - 45;
      drawMessengerDove(ctx, dx1, h * 0.4, 0.8, t, breeze, false);
      drawMessengerDove(ctx, dx2, h * 0.25, 0.58, t + 1.3, breeze, false);
      drawFloatingParticles(ctx, w, h, t, breeze, 'rgba(254,240,138,0.52)', 6, 'petal');
    } else {
      fillGrad(ctx, w, h, [[0, '#130a29'], [0.55, '#27154f'], [1, '#3c1f6e']]);
      drawCelestialOrb(ctx, w, h, sunX, sunY, t, true, { crescent: false });
      drawHills(ctx, w, h, h * 0.84, 7, 0.016, 0.7, 'rgba(18,9,40,0.55)');
      drawVillageNoticeBoard(ctx, w * 0.84, h * 0.97, 0.82, t, breeze, true);
      const cx = w * 0.42 + ((t * 16 * breeze) % (w * 0.65));
      drawMessengerCyclist(ctx, cx > w + 22 ? cx - w * 0.65 : cx, h * 0.98, 0.68, t, true);
      const dx1 = ((t * 18 * breeze + 120) % (w + 90)) - 45;
      drawMessengerDove(ctx, dx1, h * 0.38, 0.8, t, breeze, true);
      drawFireflies(ctx, w, h, t, breeze, '253,224,71', 7);
    }
  } else if (appMode === 'history_profile') {
    if (!isNight) {
      fillGrad(ctx, w, h, [[0, '#2b3d54'], [0.52, '#46607d'], [1, '#718ca8']]);
      drawCelestialOrb(ctx, w, h, sunX, sunY, t, false, { warmTint: '#f1f5f9' });
      drawSoftClouds(ctx, w, h, t, breeze, 'rgba(255,255,255,0.28)', 3);
      drawHills(ctx, w, h, h * 0.8, 9, 0.014, 1.9, 'rgba(30,41,59,0.32)');
      drawSugarPalm(ctx, w * 0.89, h, 52, 4, t, breeze, 'rgba(30,41,59,0.48)');
      drawBirds(ctx, w, h, t, breeze, 'rgba(241,245,249,0.68)');
    } else {
      fillGrad(ctx, w, h, [[0, '#141c28'], [0.55, '#1f2c3d'], [1, '#2a3b52']]);
      drawCelestialOrb(ctx, w, h, sunX, sunY, t, true, { crescent: true });
      drawMistBand(ctx, w, h, h * 0.82, t, breeze, 'rgba(148,163,184,0.12)');
      drawSugarPalm(ctx, w * 0.91, h, 50, -4, t, breeze, 'rgba(15,23,42,0.72)');
      drawVillageHut(ctx, w * 0.76, h * 0.95, true, t, 'rgba(15,23,42,0.82)');
    }
  } else if (appMode === 'teacher_hr_leave') {
    if (!isNight) {
      fillGrad(ctx, w, h, [[0, '#7c1a3c'], [0.52, '#be2d5b'], [1, '#e8786d']]);
      drawCelestialOrb(ctx, w, h, sunX, sunY, t, false, { warmTint: '#ffe4e6' });
      drawSoftClouds(ctx, w, h, t, breeze, 'rgba(255,241,242,0.22)', 2);
      drawHills(ctx, w, h, h * 0.84, 7.5, 0.016, 0.5, 'rgba(90,15,40,0.28)');
      drawFloatingParticles(ctx, w, h, t, breeze, 'rgba(255,228,236,0.72)', 10, 'petal');
    } else {
      fillGrad(ctx, w, h, [[0, '#210d18'], [0.55, '#3d172b'], [1, '#542039']]);
      drawCelestialOrb(ctx, w, h, sunX, sunY, t, true, { crescent: true, moonTint: '#ffe4e6' });
      drawVillageHut(ctx, w * 0.78, h * 0.94, true, t, 'rgba(24,8,18,0.82)');
      drawFloatingParticles(ctx, w, h, t, breeze, 'rgba(253,164,175,0.45)', 8, 'petal');
      drawFireflies(ctx, w, h, t, breeze, '253,164,175', 7);
    }
  } else if (appMode === 'exam_application') {
    if (!isNight) {
      fillGrad(ctx, w, h, [[0, '#26256e'], [0.52, '#4341a8'], [1, '#6774d4']]);
      drawCelestialOrb(ctx, w, h, sunX, sunY, t, false, { warmTint: '#e0e7ff' });
      drawHills(ctx, w, h, h * 0.85, 7.5, 0.015, 2.5, 'rgba(30,27,75,0.34)');
      drawBamboo(ctx, w * 0.93, h, 64, t, breeze, 'rgba(30,27,75,0.48)');
      drawFloatingParticles(ctx, w, h, t, breeze, 'rgba(224,231,255,0.55)', 8, 'dot');
    } else {
      fillGrad(ctx, w, h, [[0, '#0e1029'], [0.55, '#191c45'], [1, '#24275c']]);
      drawCelestialOrb(ctx, w, h, sunX, sunY, t, true, { crescent: true });
      drawVillageHut(ctx, w * 0.77, h * 0.94, true, t, 'rgba(12,13,34,0.84)');
      drawFireflies(ctx, w, h, t, breeze, '199,210,254', 7);
    }
  } else if (appMode === 'award_ceremony') {
    if (!isNight) {
      fillGrad(ctx, w, h, [[0, '#6e3307'], [0.5, '#b8630a'], [1, '#e5a117']]);
      drawCelestialOrb(ctx, w, h, sunX, sunY, t, false, { warmTint: '#fef08a' });
      drawSoftClouds(ctx, w, h, t, breeze, 'rgba(254,249,195,0.22)', 2);
      drawHills(ctx, w, h, h * 0.82, 6, 0.014, 0.2, 'rgba(120,53,15,0.26)');
      drawRiceField(ctx, w, h, t, breeze, 'rgba(254,240,138,0.42)', 'rgba(254,249,195,0.68)');
      const ox = ((t * 13 * breeze + 180) % (w + 110)) - 55;
      drawKhmerOxcartMini(ctx, ox, h * 0.97, 0.66, t);
    } else {
      fillGrad(ctx, w, h, [[0, '#1c1309'], [0.55, '#332210'], [1, '#4a3014']]);
      drawCelestialOrb(ctx, w, h, sunX, sunY, t, true, { crescent: false });
      drawRiceField(ctx, w, h, t, breeze, 'rgba(245,158,11,0.24)', 'rgba(251,191,36,0.38)');
      drawFireflies(ctx, w, h, t, breeze, '251,191,36', 10);
    }
  } else {
    // admin_report
    if (!isNight) {
      fillGrad(ctx, w, h, [[0, '#163775'], [0.5, '#245ab3'], [1, '#388c72']]);
      drawCelestialOrb(ctx, w, h, sunX, sunY, t, false, { warmTint: '#dbeafe' });
      drawSoftClouds(ctx, w, h, t, breeze, 'rgba(255,255,255,0.26)', 3);
      drawHills(ctx, w, h, h * 0.68, 11, 0.013, 0.6, 'rgba(30,58,138,0.28)');
      drawMistBand(ctx, w, h, h * 0.74, t, breeze, 'rgba(239,246,255,0.22)');
      drawHills(ctx, w, h, h * 0.84, 7, 0.017, 2.3, 'rgba(21,128,61,0.52)');
      drawSugarPalm(ctx, w * 0.91, h, 42, -3, t, breeze, 'rgba(20,83,45,0.58)');
      drawBuffaloMini(ctx, w * 0.64 + Math.sin(t * 0.3) * 8, h * 0.96, t, 0.6);
      drawRelaxedHerderMini(ctx, w * 0.83, h * 0.95, 0.72, t, breeze);
    } else {
      fillGrad(ctx, w, h, [[0, '#091024'], [0.55, '#122147'], [1, '#1b3166']]);
      drawCelestialOrb(ctx, w, h, sunX, sunY, t, true, { crescent: true });
      const cyc = (t * 0.28) % 1;
      if (cyc < 0.25) {
        const p = cyc / 0.25;
        const sx = w * (0.76 - p * 0.28);
        const sy = h * (0.14 + p * 0.22);
        ctx.strokeStyle = `rgba(254,249,195,${Math.sin(p * Math.PI) * 0.85})`;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + 16, sy - 9);
        ctx.stroke();
      }
      drawHills(ctx, w, h, h * 0.74, 10, 0.014, 0.6, 'rgba(15,23,42,0.52)');
      drawWaterRipples(ctx, w, h * 0.86, h, t, breeze, 'rgba(254,240,138,0.22)');
    }
  }

  // Gentle left-side readability scrim so Khmer Moul title is always razor-sharp
  const scrim = ctx.createLinearGradient(0, 0, w * 0.76, 0);
  scrim.addColorStop(0, isNight ? 'rgba(6, 10, 20, 0.36)' : 'rgba(12, 10, 18, 0.28)');
  scrim.addColorStop(0.65, isNight ? 'rgba(6, 10, 20, 0.14)' : 'rgba(12, 10, 18, 0.1)');
  scrim.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, w, h);
}
