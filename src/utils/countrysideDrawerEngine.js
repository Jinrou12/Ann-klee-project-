/**
 * Pure HTML5 Canvas + Web Audio API Engine for the Mobile Khmer Countryside Library Drawer.
 * - 10 unique Daytime Cambodian countryside scenes (matching the 10 real appMode IDs)
 * - 10 completely distinct Nighttime unplugged ("គ្មានទូរសព្ទ័") village scenes (0 repeats)
 * - 10 distinct Day card styles + 10 distinct Eye-Care Night card styles
 * - Automatic Cambodian 3-season awareness (Dry / Rainy / Cool) + live weather overlays
 * - Procedural Web Audio API ambient countryside soundscape (0 external MP3s)
 * Strictly scoped to Mobile Drawer (/mobile only).
 */

export const STAGE_W = 335;
export const STAGE_H = 116;

export const KH_MONTHS = [
  'មករា', 'កុម្ភៈ', 'មីនា', 'មេសា', 'ឧសភា', 'មិថុនា',
  'កក្កដា', 'សីហា', 'កញ្ញា', 'តុលា', 'វិច្ឆិកា', 'ធ្នូ'
];

export function detectCambodianSeason(month = new Date().getMonth() + 1) {
  if (month >= 3 && month <= 5) return 'dry';    // មីនា–ឧសភា: រដូវប្រាំង/ក្ដៅ
  if (month >= 6 && month <= 10) return 'rainy'; // មិថុនា–តុលា: រដូវវស្សា
  return 'cool';                                 // វិច្ឆិកា–កុម្ភៈ: រដូវរំហើយ
}

export const SEASON_META = {
  dry:   { icon: '☀️', name: 'រដូវប្រាំង', short: 'ប្រាំង' },
  rainy: { icon: '🌧️', name: 'រដូវវស្សា', short: 'វស្សា' },
  cool:  { icon: '❄️', name: 'រដូវរំហើយ', short: 'រំហើយ' }
};

export const SCENE_SOUND_META = {
  main:                   { day: 'បក្សី-ភូមិ',     night: 'ចង្រិត-ភ្លើងឧស' },
  hourly_teacher_report:  { day: 'ចែវទូក-ស្ទឹង',    night: 'ទឹកស្ទឹង-ចង្កៀង' },
  notice_invitation:      { day: 'ជួងវត្ត-ល្ងាច',   night: 'ជួងវត្ត-គោមយប់' },
  history_profile:        { day: 'កណ្ដឹងកង់-ព្រឹក',  night: 'កង់យប់-ចង្រិត' },
  teacher_hr_leave:       { day: 'ឫស្សី-សួនផ្កា',   night: 'អង្រឹង-ខ្យល់យប់' },
  meeting_minutes:        { day: 'ស្រះឈូក-ទឹក',     night: 'ស្រះឈូក-កង្កែប' },
  school_classroom_admin: { day: 'កណ្ដឹងសាលា',      night: 'ត្រដោកឆ្មាំយប់' },
  exam_application:       { day: 'បើកសៀវភៅ',        night: 'តុរៀន-ស្ងប់ស្ងាត់' },
  award_ceremony:         { day: 'រនាត-ច្រូតកាត់',   night: 'កាំជ្រួច-រាំវង់' },
  admin_report:           { day: 'ខ្យល់ជ្រលងភ្នំ',   night: 'អាចម៍ផ្កាយ-ភ្នំ' }
};

export function getSceneSoundLabel(sceneId, isNight, season) {
  const meta = SCENE_SOUND_META[sceneId] || SCENE_SOUND_META.main;
  const base = isNight ? meta.night : meta.day;
  return season === 'rainy' ? `ភ្លៀង • ${base}` : base;
}

export const COUNTRYSIDE_THEMES = {
  main: {
    id: 'main', num: '០១', color: '#c2410c', dark: '#9a3412', soft: '#fff7ed',
    dayCls: 'agy-kd-d-cloth', dayLabel: 'ភូមិធ្វើការព្រឹក',
    nightCls: 'agy-kd-n-cloth', nightLabel: 'តាយាយនិទានរឿង',
    dayBg: 'linear-gradient(180deg,#faf6ef,#f2f7f1)', dayYearBg: '#efe7d8',
    nightBg: 'linear-gradient(180deg,#1d1917,#29221d)', nightYearBg: '#171311',
    nightCardBg: '#322923', nightActiveBg: '#473628', nightBorder: '#574232', nightAccent: '#f59e0b'
  },
  hourly_teacher_report: {
    id: 'hourly_teacher_report', num: '០២', color: '#0d9488', dark: '#115e59', soft: '#f0fdfa',
    dayCls: 'agy-kd-d-index', dayLabel: 'ដងស្ទឹងទូកចែវ',
    nightCls: 'agy-kd-n-index', nightLabel: 'ទូកចង្កៀងឆ្លុះត្រី',
    dayBg: 'linear-gradient(180deg,#ecfdf5,#f0fdfa)', dayYearBg: '#d8f3ee',
    nightBg: 'linear-gradient(180deg,#0c2224,#132e31)', nightYearBg: '#091b1d',
    nightCardBg: '#16383b', nightActiveBg: '#1d4d51', nightBorder: '#265c61', nightAccent: '#2dd4bf'
  },
  notice_invitation: {
    id: 'notice_invitation', num: '០៣', color: '#7c3aed', dark: '#5b21b6', soft: '#f5f3ff',
    dayCls: 'agy-kd-d-temple', dayLabel: 'អ្នកនាំសារ-ព្រាបស',
    nightCls: 'agy-kd-n-temple', nightLabel: 'សារលិខិតរាត្រី',
    dayBg: 'linear-gradient(180deg,#f9f5ff,#fef9f3)', dayYearBg: '#eee6ff',
    nightBg: 'linear-gradient(180deg,#1a122b,#25193d)', nightYearBg: '#140d21',
    nightCardBg: '#2d1f49', nightActiveBg: '#3f2b66', nightBorder: '#5b3f8c', nightAccent: '#fbbf24'
  },
  history_profile: {
    id: 'history_profile', num: '០៤', color: '#475569', dark: '#1e293b', soft: '#f1f5f9',
    dayCls: 'agy-kd-d-leather', dayLabel: 'សិស្សជិះកង់ព្រឹក',
    nightCls: 'agy-kd-n-leather', nightLabel: 'កង់ភ្លើងឌីណាម៉ូ',
    dayBg: 'linear-gradient(180deg,#f1f5f9,#e8edf3)', dayYearBg: '#dfe6ee',
    nightBg: 'linear-gradient(180deg,#1b2430,#232f3e)', nightYearBg: '#151c26',
    nightCardBg: '#2b394b', nightActiveBg: '#384a61', nightBorder: '#475c77', nightAccent: '#93c5fd'
  },
  teacher_hr_leave: {
    id: 'teacher_hr_leave', num: '០៥', color: '#be123c', dark: '#881337', soft: '#fff1f2',
    dayCls: 'agy-kd-d-folder', dayLabel: 'សួនផ្កាភូមិព្រឹក',
    nightCls: 'agy-kd-n-folder', nightLabel: 'យោលអង្រឹង-តែក្ដៅ',
    dayBg: 'linear-gradient(180deg,#fff5f7,#fdf4f5)', dayYearBg: '#fce7ec',
    nightBg: 'linear-gradient(180deg,#24121b,#331826)', nightYearBg: '#1c0e15',
    nightCardBg: '#3d1e2e', nightActiveBg: '#57283f', nightBorder: '#753754', nightAccent: '#fda4af'
  },
  meeting_minutes: {
    id: 'meeting_minutes', num: '០៦', color: '#0284c7', dark: '#075985', soft: '#f0f9ff',
    dayCls: 'agy-kd-d-glass', dayLabel: 'សាលាឆទានស្រះឈូក',
    nightCls: 'agy-kd-n-glass', nightLabel: 'បណ្ដែតប្រទីបឈូក',
    dayBg: 'radial-gradient(circle at 20% 20%,#dbeafe 0%,#f0f9ff 55%,#ecfdf5 100%)', dayYearBg: '#ddf0fd',
    nightBg: 'radial-gradient(circle at 80% 10%,#1d3a5f 0%,#112238 60%,#0b1726 100%)', nightYearBg: '#0d1b2d',
    nightCardBg: 'rgba(30, 58, 95, 0.56)', nightActiveBg: 'rgba(14, 116, 144, 0.56)', nightBorder: 'rgba(125, 211, 252, 0.3)', nightAccent: '#38bdf8'
  },
  school_classroom_admin: {
    id: 'school_classroom_admin', num: '០៧', color: '#15803d', dark: '#14532d', soft: '#f0fdf4',
    dayCls: 'agy-kd-d-wood', dayLabel: 'ទីធ្លាសាលាឫស្សី',
    nightCls: 'agy-kd-n-wood', nightLabel: 'ឆ្មាំសាលាល្បាតយប់',
    dayBg: 'linear-gradient(180deg,#f3efe6,#eaf4ec)', dayYearBg: '#dcefe0',
    nightBg: 'linear-gradient(180deg,#12241b,#193024)', nightYearBg: '#0d1b14',
    nightCardBg: '#1e3a2b', nightActiveBg: '#274f39', nightBorder: '#33664a', nightAccent: '#4ade80'
  },
  exam_application: {
    id: 'exam_application', num: '០៨', color: '#4f46e5', dark: '#3730a3', soft: '#eef2ff',
    dayCls: 'agy-kd-d-study', dayLabel: 'អានសៀវភៅម្លប់ឈើ',
    nightCls: 'agy-kd-n-study', nightLabel: 'តុរៀនចង្កៀងប្រេងកាត',
    dayBg: 'linear-gradient(180deg,#eef2ff,#f5f7ff)', dayYearBg: '#e0e7ff',
    nightBg: 'linear-gradient(180deg,#151633,#1e2047)', nightYearBg: '#101129',
    nightCardBg: '#262857', nightActiveBg: '#36397a', nightBorder: '#4f52a3', nightAccent: '#a5b4fc'
  },
  award_ceremony: {
    id: 'award_ceremony', num: '០៩', color: '#d97706', dark: '#92400e', soft: '#fffbeb',
    dayCls: 'agy-kd-d-gold', dayLabel: 'ច្រូតកាត់រទេះគោមាស',
    nightCls: 'agy-kd-n-gold', nightLabel: 'រាំវង់ភ្លើងឧស-កាំជ្រួច',
    dayBg: 'linear-gradient(180deg,#fffbeb,#fef3c7)', dayYearBg: '#fde68a',
    nightBg: 'linear-gradient(180deg,#1f160d,#2b1e11)', nightYearBg: '#171009',
    nightCardBg: '#382716', nightActiveBg: '#4f361c', nightBorder: '#785126', nightAccent: '#fbbf24'
  },
  admin_report: {
    id: 'admin_report', num: '១០', color: '#1d4ed8', dark: '#1e3a8a', soft: '#eff6ff',
    dayCls: 'agy-kd-d-spine', dayLabel: 'ជ្រលងភ្នំវាលស្រែ',
    nightCls: 'agy-kd-n-spine', nightLabel: 'អាចម៍ផ្កាយជ្រលងភ្នំ',
    dayBg: 'linear-gradient(180deg,#eff6ff,#e2ecfa)', dayYearBg: '#dbeafe',
    nightBg: 'linear-gradient(180deg,#0f172a,#172554)', nightYearBg: '#0b1121',
    nightCardBg: '#1e293b', nightActiveBg: '#1e3a8a', nightBorder: '#3b82f6', nightAccent: '#fde047'
  }
};

export function getCountrysideTheme(modeId) {
  return COUNTRYSIDE_THEMES[modeId] || COUNTRYSIDE_THEMES.main;
}

// ============================================================================
// SAFE ROUND-RECT HELPER (Works on older iOS Safari < 16 too!)
// ============================================================================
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

// ============================================================================
// CANVAS PRIMITIVES (2x Retina Crisp Watercolor Style)
// ============================================================================
const W = STAGE_W;
const H = STAGE_H;

function skyGradient(ctx, stops) {
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.72);
  stops.forEach(([pos, col]) => g.addColorStop(pos, col));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

// Sun / Crescent Moon orb placed at (W - 62, 22) cleanly left of single top-right Sound button!
function drawCelestial(ctx, t, isNight) {
  const cx = W - 62;
  const cy = 22;
  ctx.save();
  if (!isNight) {
    const ba = 0.14 + 0.08 * Math.sin(t * 0.85);
    const bg = ctx.createLinearGradient(cx, 0, cx - 145, H);
    bg.addColorStop(0, `rgba(255,251,235,${ba * 1.9})`);
    bg.addColorStop(1, 'rgba(255,251,235,0)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(cx - 10, 0); ctx.lineTo(cx + 22, 0);
    ctx.lineTo(cx - 120, H); ctx.lineTo(cx - 170, H);
    ctx.closePath();
    ctx.fill();

    const pulse = 1 + 0.09 * Math.sin(t * 1.6);
    const rg = ctx.createRadialGradient(cx, cy, 2, cx, cy, 36 * pulse);
    rg.addColorStop(0, 'rgba(255,253,242,0.96)');
    rg.addColorStop(0.28, 'rgba(254,240,138,0.62)');
    rg.addColorStop(0.62, 'rgba(253,230,138,0.18)');
    rg.addColorStop(1, 'rgba(253,230,138,0)');
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.arc(cx, cy, 36 * pulse, 0, Math.PI * 2); ctx.fill();

    const rip = (t * 0.42) % 1;
    ctx.strokeStyle = `rgba(255,255,255,${(1 - rip) * 0.5})`;
    ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.arc(cx, cy, 9.2 + rip * 8.5, 0, Math.PI * 2); ctx.stroke();

    ctx.fillStyle = '#fefce8';
    ctx.beginPath(); ctx.arc(cx, cy, 8.8, 0, Math.PI * 2); ctx.fill();
  } else {
    const stars = [[36, 14], [74, 22], [116, 11], [156, 25], [194, 15], [220, 28], [238, 11], [308, 22], [138, 34]];
    stars.forEach(([sx, sy], i) => {
      const a = 0.25 + 0.75 * Math.abs(Math.sin(t * 1.5 + i * 1.3));
      ctx.fillStyle = `rgba(254,249,195,${a})`;
      ctx.beginPath(); ctx.arc(sx, sy, i % 3 === 0 ? 1.2 : 0.85, 0, Math.PI * 2); ctx.fill();
    });

    const rg = ctx.createRadialGradient(cx, cy, 2, cx, cy, 26);
    rg.addColorStop(0, 'rgba(254,249,195,0.48)');
    rg.addColorStop(0.45, 'rgba(253,224,71,0.14)');
    rg.addColorStop(1, 'rgba(253,224,71,0)');
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.arc(cx, cy, 26, 0, Math.PI * 2); ctx.fill();

    const rip = (t * 0.42) % 1;
    ctx.strokeStyle = `rgba(254,240,138,${(1 - rip) * 0.45})`;
    ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.arc(cx, cy, 9.2 + rip * 8, 0, Math.PI * 2); ctx.stroke();

    // True vector crescent path (zero dark cutout blob!)
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.35);
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.arc(0, 0, 8.5, 0.55, Math.PI * 2 - 0.55, false);
    ctx.quadraticCurveTo(-2.4, 0, Math.cos(0.55) * 8.5, Math.sin(0.55) * 8.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawClouds(ctx, t, isNight, tint = '#ffffff') {
  ctx.save();
  [{ y: 22, s: 0.72, sp: 6.5, off: 20 }, { y: 34, s: 0.88, sp: 10.5, off: 170 }].forEach((c) => {
    const x = ((t * c.sp + c.off) % (W + 110)) - 75;
    ctx.save(); ctx.translate(x, c.y); ctx.scale(c.s, c.s);
    ctx.globalAlpha = isNight ? 0.12 : 0.72; ctx.fillStyle = tint;
    ctx.beginPath();
    ctx.moveTo(6, 15); ctx.lineTo(54, 15);
    ctx.bezierCurveTo(60, 15, 62, 10, 58, 7); ctx.bezierCurveTo(54, 4, 48, 4, 44, 6);
    ctx.bezierCurveTo(42, 0, 34, -2, 28, 2); ctx.bezierCurveTo(23, -3, 13, -1, 11, 6);
    ctx.bezierCurveTo(5, 6, 2, 11, 6, 15); ctx.fill();
    ctx.restore();
  });
  ctx.restore();
}

// Active scene render context for Mountain-Depth Title ("លិចចេញពីក្រោយភ្នំ")
let currentDepthTitleCfg = null;

// 10 Paper-Matched Depth Title Styles (Day & Night)
const DEPTH_TITLE_STYLES = {
  main: {
    dayFill: ['#ffffff', '#fef3c7'], dayStroke: 'rgba(124, 45, 18, 0.72)', dayGlow: 'rgba(251, 146, 60, 0.48)', daySub: '#fff7ed', accent: 'sunburst',
    nightFill: ['#fef9c3', '#f59e0b'], nightStroke: 'rgba(28, 25, 23, 0.85)', nightGlow: 'rgba(245, 158, 11, 0.55)', nightSub: '#fde68a'
  },
  hourly_teacher_report: {
    dayFill: ['#ffffff', '#ccfbf1'], dayStroke: 'rgba(17, 94, 89, 0.78)', dayGlow: 'rgba(45, 212, 191, 0.45)', daySub: '#f0fdfa', accent: 'indexline',
    nightFill: ['#ecfeff', '#2dd4bf'], nightStroke: 'rgba(6, 24, 28, 0.88)', nightGlow: 'rgba(45, 212, 191, 0.52)', nightSub: '#99f6e4'
  },
  notice_invitation: {
    dayFill: ['#fefce8', '#f59e0b'], dayStroke: 'rgba(88, 28, 135, 0.82)', dayGlow: 'rgba(251, 191, 36, 0.58)', daySub: '#fef3c7', accent: 'temple',
    nightFill: ['#fef08a', '#fbbf24'], nightStroke: 'rgba(37, 25, 61, 0.9)', nightGlow: 'rgba(251, 191, 36, 0.65)', nightSub: '#fde68a'
  },
  history_profile: {
    dayFill: ['#ffffff', '#e2e8f0'], dayStroke: 'rgba(30, 41, 59, 0.8)', dayGlow: 'rgba(148, 163, 184, 0.42)', daySub: '#f1f5f9', accent: 'leather',
    nightFill: ['#f8fafc', '#93c5fd'], nightStroke: 'rgba(15, 23, 42, 0.9)', nightGlow: 'rgba(147, 197, 253, 0.48)', nightSub: '#dbeafe'
  },
  teacher_hr_leave: {
    dayFill: ['#ffffff', '#ffe4e6'], dayStroke: 'rgba(136, 19, 55, 0.76)', dayGlow: 'rgba(251, 113, 133, 0.45)', daySub: '#fff1f2', accent: 'blossom',
    nightFill: ['#fff1f2', '#fda4af'], nightStroke: 'rgba(36, 18, 27, 0.88)', nightGlow: 'rgba(244, 63, 94, 0.52)', nightSub: '#fecdd3'
  },
  meeting_minutes: {
    dayFill: ['#ffffff', '#e0f2fe'], dayStroke: 'rgba(7, 89, 133, 0.74)', dayGlow: 'rgba(56, 189, 248, 0.52)', daySub: '#f0f9ff', accent: 'glass',
    nightFill: ['#f0f9ff', '#38bdf8'], nightStroke: 'rgba(8, 20, 38, 0.88)', nightGlow: 'rgba(56, 189, 248, 0.56)', nightSub: '#bae6fd'
  },
  school_classroom_admin: {
    dayFill: ['#fefce8', '#dcfce7'], dayStroke: 'rgba(20, 83, 45, 0.82)', dayGlow: 'rgba(74, 222, 128, 0.44)', daySub: '#f0fdf4', accent: 'wood',
    nightFill: ['#ecfdf5', '#4ade80'], nightStroke: 'rgba(7, 28, 18, 0.9)', nightGlow: 'rgba(74, 222, 128, 0.48)', nightSub: '#bbf7d0'
  },
  exam_application: {
    dayFill: ['#ffffff', '#e0e7ff'], dayStroke: 'rgba(49, 46, 129, 0.82)', dayGlow: 'rgba(129, 140, 248, 0.48)', daySub: '#eef2ff', accent: 'study',
    nightFill: ['#fefce8', '#c7d2fe'], nightStroke: 'rgba(15, 16, 43, 0.9)', nightGlow: 'rgba(250, 204, 21, 0.48)', nightSub: '#fde68a'
  },
  award_ceremony: {
    dayFill: ['#fffbeb', '#facc15'], dayStroke: 'rgba(120, 53, 15, 0.88)', dayGlow: 'rgba(251, 191, 36, 0.65)', daySub: '#fef9c3', accent: 'gold',
    nightFill: ['#fef9c3', '#fbbf24'], nightStroke: 'rgba(26, 16, 8, 0.92)', nightGlow: 'rgba(251, 191, 36, 0.7)', nightSub: '#fde047'
  },
  admin_report: {
    dayFill: ['#ffffff', '#dbeafe'], dayStroke: 'rgba(30, 58, 138, 0.84)', dayGlow: 'rgba(96, 165, 250, 0.52)', daySub: '#eff6ff', accent: 'alpine',
    nightFill: ['#fefce8', '#93c5fd'], nightStroke: 'rgba(15, 23, 42, 0.92)', nightGlow: 'rgba(253, 224, 71, 0.52)', nightSub: '#fef08a'
  }
};

function splitSchoolNameTwoLines(text) {
  const clean = String(text || '').trim().replace(/\s+/g, ' ');
  if (!clean) return ['', ''];
  const firstSpace = clean.indexOf(' ');
  if (firstSpace === -1) return [clean, ''];
  // Keep primary school prefix on line 1 (e.g., "ពុទ្ធិកបឋមសិក្សាកម្រង") and proper name on line 2 ("ហ៊ុន ណេង")
  return [clean.slice(0, firstSpace).trim(), clean.slice(firstSpace + 1).trim()];
}

function drawMountainDepthTitle(ctx) {
  const cfg = currentDepthTitleCfg;
  if (!cfg || !cfg.schoolName) return;
  const { appMode, isNight, schoolName, t, sceneAge = 1 } = cfg;
  const st = DEPTH_TITLE_STYLES[appMode] || DEPTH_TITLE_STYLES.main;
  const fillStops = isNight ? st.nightFill : st.dayFill;
  const glowCol = isNight ? st.nightGlow : st.dayGlow;

  const [line1, line2] = splitSchoolNameTwoLines(schoolName);

  // Silky rise-out-from-behind-mountains animation on scene change + gentle breathing float
  const ease = 1 - Math.pow(1 - Math.min(1, sceneAge / 0.78), 3);
  const riseOffset = (1 - ease) * 18;
  const floatY = Math.sin(t * 1.15) * 0.55;
  const startX = 48;
  const maxTextW = 182;
  const line1Y = (line2 ? 24.5 : 37.5) + riseOffset * 0.72 + floatY;
  const line2Y = 45.5 + riseOffset + floatY;

  ctx.save();
  const baseAlpha = Math.min(1, ease * 1.25);

  // Seamless, unclipped atmospheric glow feathered softly across the open sky (ZERO box edges!)
  ctx.save();
  ctx.globalAlpha = baseAlpha * (isNight ? 0.28 : 0.22);
  const auraG = ctx.createRadialGradient(startX + 74, 48, 2, startX + 74, 48, 92);
  auraG.addColorStop(0, glowCol);
  auraG.addColorStop(0.55, glowCol.replace(/[\d.]+\)$/, '0.12)'));
  auraG.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = auraG;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  ctx.globalAlpha = baseAlpha;

  // Delicate style-specific motif peeking softly above the mountain horizon
  if (st.accent === 'indexline') {
    ctx.strokeStyle = isNight ? 'rgba(45,212,191,0.28)' : 'rgba(255,255,255,0.36)';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(startX, line1Y + 4.5); ctx.lineTo(startX + 150, line1Y + 4.5);
    if (line2) {
      ctx.moveTo(startX, line2Y + 4.5); ctx.lineTo(startX + 86, line2Y + 4.5);
    }
    ctx.stroke();
  } else if (st.accent === 'gold' || st.accent === 'temple') {
    const shim = 0.2 + 0.12 * Math.sin(t * 2.2);
    ctx.strokeStyle = `rgba(254, 240, 138, ${shim})`;
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.arc(startX + 76, 66, 42, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  } else if (st.accent === 'leather') {
    ctx.setLineDash([2.5, 3]);
    ctx.strokeStyle = isNight ? 'rgba(251,191,36,0.35)' : 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(startX, (line2 ? line2Y : line1Y) + 4.5);
    ctx.lineTo(startX + 96, (line2 ? line2Y : line1Y) + 4.5);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Ultra-crisp floating Khmer Moul typography (zero muddy cartoon stroke!)
  const paintLine = (txt, y, fontPx) => {
    if (!txt) return;
    ctx.font = `400 ${fontPx}px "Khmer OS Muol Light", "Khmer OS Muol", "Khmer OS Siemreap", serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    const textGrad = ctx.createLinearGradient(0, y - fontPx, 0, y + 2);
    textGrad.addColorStop(0, fillStops[0]);
    textGrad.addColorStop(1, fillStops[1]);

    // Soft natural depth shadow for crisp legibility against bright or dark sky
    ctx.shadowColor = isNight ? 'rgba(2, 6, 23, 0.78)' : 'rgba(15, 23, 42, 0.44)';
    ctx.shadowBlur = isNight ? 5 : 3.5;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 1.25;
    ctx.fillStyle = textGrad;
    ctx.fillText(txt, startX, y, maxTextW);

    // Second razor-sharp pass with subtle colored atmosphere halo
    ctx.shadowColor = glowCol;
    ctx.shadowBlur = isNight ? 6 : 2;
    ctx.shadowOffsetY = 0;
    ctx.fillText(txt, startX, y, maxTextW);
  };

  paintLine(line1, line1Y, line2 ? 11.6 : 12.4);
  if (line2) {
    paintLine(line2, line2Y, 13.0);
  }
  ctx.restore();
}

function drawMountains(ctx, colFar, colNear, mistCol) {
  // Paint the stylized school name BEFORE the mountains so peaks overlap its lower edge (Depth Effect!)
  drawMountainDepthTitle(ctx);

  ctx.fillStyle = colFar;
  ctx.beginPath(); ctx.moveTo(0, 72); ctx.quadraticCurveTo(52, 40, 112, 63);
  ctx.quadraticCurveTo(166, 46, 224, 66); ctx.quadraticCurveTo(282, 52, W, 66);
  ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();

  const mg = ctx.createLinearGradient(0, 50, 0, 76);
  mg.addColorStop(0, 'rgba(255,255,255,0)'); mg.addColorStop(1, mistCol);
  ctx.fillStyle = mg; ctx.fillRect(0, 50, W, 26);

  ctx.fillStyle = colNear;
  ctx.beginPath(); ctx.moveTo(0, 76); ctx.quadraticCurveTo(80, 60, 175, 74);
  ctx.quadraticCurveTo(255, 62, W, 74); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
}

function drawPalm(ctx, x, y, h, t, col, delay = 0) {
  const sw = Math.sin(t * 1.4 + delay) * 2.1;
  ctx.save(); ctx.translate(x, y); ctx.strokeStyle = col; ctx.lineWidth = 2.3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-2 + sw * 0.4, -h * 0.5, 1 + sw, -h); ctx.stroke();
  const tx = 1 + sw; const ty = -h; ctx.lineWidth = 1.5;
  [[-11, 3], [-10, -5], [-4, -9], [4, -9], [10, -4], [11, 3], [6, 7], [-6, 7]].forEach(([fx, fy]) => {
    ctx.beginPath(); ctx.moveTo(tx, ty); ctx.quadraticCurveTo(tx + fx * 0.6, ty + fy * 0.5 - 3, tx + fx, ty + fy); ctx.stroke();
  });
  ctx.restore();
}

function drawShadeTree(ctx, x, y, s, t, trunkCol, leafDark, leafLight) {
  const sw = Math.sin(t * 1.2 + x * 0.05) * 1.1;
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = trunkCol;
  ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(-2.5, -24); ctx.lineTo(2.5, -24); ctx.lineTo(4.5, 0); ctx.closePath(); ctx.fill();
  ctx.translate(sw, 0);
  ctx.fillStyle = leafDark;
  ctx.beginPath(); ctx.arc(0, -28, 16, 0, Math.PI * 2); ctx.arc(-12, -24, 11, 0, Math.PI * 2); ctx.arc(13, -24, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = leafLight;
  ctx.beginPath(); ctx.arc(-4, -32, 11, 0, Math.PI * 2); ctx.arc(7, -30, 9.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawStiltHouse(ctx, x, y, s, isNight, t) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  const wood = isNight ? '#3d2a1c' : '#784824';
  const woodDark = isNight ? '#24170f' : '#523017';
  const thatch = isNight ? '#5c4732' : '#d4a14c';
  const thatchDark = isNight ? '#3f2f1f' : '#a6752b';
  ctx.fillStyle = woodDark; [-24, -8, 10, 26].forEach((px) => ctx.fillRect(px, -16, 2.8, 17));
  ctx.fillStyle = isNight ? '#4f2c1d' : '#9a3412';
  ctx.beginPath(); ctx.ellipse(16, -2.5, 4, 4.6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(23, -2.5, 3.6, 4.2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = wood; ctx.strokeStyle = woodDark; ctx.lineWidth = 0.8;
  ctx.fillRect(-26, -34, 54, 19); ctx.strokeRect(-26, -34, 54, 19);
  if (isNight) {
    const fl = 0.82 + 0.18 * Math.sin(t * 7);
    ctx.fillStyle = `rgba(253,224,71,${fl})`;
    ctx.fillRect(-10, -29, 9, 13); ctx.fillRect(10, -28, 9, 8);
    const lg = ctx.createRadialGradient(-5, -24, 2, -5, -24, 24);
    lg.addColorStop(0, `rgba(251,191,36,${fl * 0.45})`); lg.addColorStop(1, 'rgba(251,191,36,0)');
    ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(-5, -24, 24, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = '#3b2212'; ctx.fillRect(-10, -29, 9, 13); ctx.fillRect(10, -28, 9, 8);
  }
  ctx.strokeStyle = woodDark; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(-16, -15); ctx.lineTo(-22, 1); ctx.moveTo(-10, -15); ctx.lineTo(-16, 1); ctx.stroke();
  for (let stp = 0; stp < 4; stp++) {
    ctx.beginPath(); ctx.moveTo(-16 - stp * 1.5, -12 + stp * 3.5); ctx.lineTo(-10 - stp * 1.5, -12 + stp * 3.5); ctx.stroke();
  }
  ctx.fillStyle = thatch; ctx.strokeStyle = thatchDark; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(-33, -32); ctx.lineTo(-4, -50); ctx.lineTo(28, -50); ctx.lineTo(34, -32); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = woodDark;
  ctx.beginPath(); ctx.moveTo(-26, -34); ctx.lineTo(-4, -48); ctx.lineTo(14, -34); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawSala(ctx, x, y, s, isNight, t) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = isNight ? '#2f2520' : '#78350f'; ctx.fillRect(-28, -5, 56, 5);
  [-23, -8, 8, 23].forEach((px) => ctx.fillRect(px, -24, 2.6, 20));
  ctx.fillStyle = isNight ? '#4a3525' : '#b45309';
  ctx.beginPath(); ctx.moveTo(-34, -22); ctx.lineTo(0, -39); ctx.lineTo(34, -22); ctx.closePath(); ctx.fill();
  if (isNight) {
    const fl = 0.78 + 0.2 * Math.sin(t * 6);
    const lg = ctx.createRadialGradient(0, -18, 2, 0, -18, 34);
    lg.addColorStop(0, `rgba(254,240,138,${fl * 0.65})`); lg.addColorStop(1, 'rgba(245,158,11,0)');
    ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(0, -18, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(0, -19, 2.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawFireflies(ctx, t, col = '#fde047', count = 8) {
  for (let i = 0; i < count; i++) {
    const fx = 24 + ((i * 41) % (W - 48)) + Math.sin(t * (0.9 + (i % 3) * 0.25) + i * 2) * 14;
    const fy = 60 + ((i * 17) % 44) + Math.cos(t * (1.2 + (i % 2) * 0.3) + i) * 7;
    const a = 0.22 + 0.78 * Math.abs(Math.sin(t * 2.1 + i * 1.4));
    ctx.fillStyle = col;
    ctx.globalAlpha = a * 0.28; ctx.beginPath(); ctx.arc(fx, fy, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = a; ctx.beginPath(); ctx.arc(fx, fy, 1.3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawBirds(ctx, t, col = '#ffffff', count = 3) {
  ctx.save(); ctx.strokeStyle = col; ctx.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const bx = ((t * (15 + i * 2) + i * 70) % (W + 50)) - 25;
    const by = 24 + i * 8 + Math.sin(t * 1.4 + i) * 3;
    const fl = Math.sin(t * 5.8 + i * 1.6) * 2.4;
    const s = 0.8 - i * 0.12;
    ctx.lineWidth = 1.2 * s;
    ctx.beginPath();
    ctx.moveTo(bx - 5.5 * s, by + fl * s);
    ctx.quadraticCurveTo(bx - 2 * s, by - 2.2 * s, bx, by);
    ctx.quadraticCurveTo(bx + 2 * s, by - 2.2 * s, bx + 5.5 * s, by + fl * s);
    ctx.stroke();
  }
  ctx.restore();
}

function drawWalker(ctx, x, y, dir, t, style = 'water') {
  const ph = t * 4.8;
  const stride = Math.sin(ph) * 4;
  const bob = Math.abs(Math.sin(ph)) * 1.2;
  ctx.save(); ctx.translate(x, y - bob); ctx.scale(dir, 1);
  ctx.fillStyle = 'rgba(20,15,10,0.22)'; ctx.beginPath(); ctx.ellipse(0, 1 + bob, 6, 2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = style === 'monk' ? '#c88c62' : '#574032'; ctx.lineWidth = 1.9; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-1, -7); ctx.lineTo(-1 + stride, 0); ctx.moveTo(1, -7); ctx.lineTo(1 - stride, 0); ctx.stroke();
  if (style === 'monk') {
    ctx.fillStyle = '#ea580c'; ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 0.7;
    ctx.beginPath(); ctx.moveTo(-3.8, -18); ctx.lineTo(3.8, -18); ctx.lineTo(5, -2.5); ctx.lineTo(-5, -2.5); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#d69e74'; ctx.beginPath(); ctx.arc(0.3, -21, 2.9, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = style === 'teacher' ? '#1e3a8a' : (style === 'patrol' ? '#1e293b' : '#7c3f23');
    ctx.beginPath(); ctx.moveTo(-3.6, -12); ctx.lineTo(3.6, -12); ctx.lineTo(4.6, -4.5); ctx.lineTo(-4.6, -4.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = style === 'teacher' ? '#ffffff' : (style === 'patrol' ? '#475569' : '#fef3c7');
    rrect(ctx, -3.4, -19, 6.8, 7.5, 2); ctx.fill();
    ctx.fillStyle = '#d9a074'; ctx.beginPath(); ctx.arc(0.4, -22, 2.9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1c1917'; ctx.beginPath(); ctx.arc(-0.3, -22.8, 2.7, Math.PI * 0.9, Math.PI * 2.05); ctx.fill();
    if (style === 'water') {
      const sw = Math.sin(ph - 0.7) * 2;
      ctx.strokeStyle = '#92400e'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(-12, -18.5); ctx.lineTo(12, -18.5); ctx.stroke();
      [-11, 11].forEach((bx, idx) => {
        const bs = sw * (idx ? -1 : 1);
        ctx.strokeStyle = '#78350f'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(bx, -18.5); ctx.lineTo(bx + bs, -11); ctx.stroke();
        ctx.fillStyle = '#94a3b8'; ctx.fillRect(bx + bs - 2.2, -11, 4.4, 4.4);
      });
    } else if (style === 'teacher') {
      ctx.fillStyle = '#b45309'; ctx.fillRect(2.5, -14, 4.5, 5.5);
    } else if (style === 'candle' || style === 'patrol') {
      const sw = Math.sin(ph) * 2.2;
      const lx = 7.5 + sw * 0.4; const ly = style === 'patrol' ? -9 : -15;
      ctx.strokeStyle = '#d9a074'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(2, -15); ctx.lineTo(lx, ly); ctx.stroke();
      const lg = ctx.createRadialGradient(lx, ly + 2, 1, lx, ly + 2, style === 'patrol' ? 28 : 16);
      lg.addColorStop(0, 'rgba(254,240,138,0.85)'); lg.addColorStop(0.4, 'rgba(251,191,36,0.28)'); lg.addColorStop(1, 'rgba(251,191,36,0)');
      ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(lx, ly + 2, style === 'patrol' ? 28 : 16, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(lx, ly + 2, 2.1, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

function drawBuffalo(ctx, x, y, t, s = 0.85, col = '#57534e') {
  const chew = Math.sin(t * 1.5) * 1.8;
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = col;
  ctx.fillRect(-6, -5, 2, 5.5); ctx.fillRect(-3, -5, 1.8, 5.5); ctx.fillRect(2.5, -5, 2, 5.5); ctx.fillRect(5.2, -5, 1.8, 5.5);
  ctx.beginPath(); ctx.ellipse(0, -8, 8.5, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(9.5, -7.5 + chew * 0.7, 3.3, 2.3, 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = col; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.moveTo(9, -9.5 + chew * 0.7); ctx.quadraticCurveTo(6.5, -13 + chew * 0.7, 9.5, -13.5 + chew * 0.7); ctx.stroke();
  ctx.restore();
}

function drawDucks(ctx, bx, by, t) {
  [[0, 0, '#fff', 0.7], [18, 4, '#292524', 0.55], [34, -2, '#fef3c7', 0.85]].forEach(([ox, oy, col, sp], i) => {
    const dx = bx + ox + Math.sin(t * sp + i * 2) * 8;
    const dy = by + oy;
    const rip = (t * 0.9 + i * 0.3) % 1;
    ctx.strokeStyle = `rgba(255,255,255,${(1 - rip) * 0.55})`; ctx.lineWidth = 0.7;
    ctx.beginPath(); ctx.ellipse(dx, dy + 1.5, 4 + rip * 6, 1.3 + rip * 1.4, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.ellipse(dx, dy, 4, 2.1, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(dx + 3.5, dy - 2, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f97316'; ctx.fillRect(dx + 5, dy - 2.3, 2.2, 1);
  });
}

function drawCyclist(ctx, x, y, t, withHeadlight = false) {
  const sp = t * 8;
  ctx.save(); ctx.translate(x, y);
  if (withHeadlight) {
    const hg = ctx.createLinearGradient(7, -12, 72, -2);
    hg.addColorStop(0, 'rgba(254,240,138,0.62)'); hg.addColorStop(1, 'rgba(254,240,138,0)');
    ctx.fillStyle = hg;
    ctx.beginPath(); ctx.moveTo(7, -12); ctx.lineTo(72, -19); ctx.lineTo(72, 2); ctx.closePath(); ctx.fill();
  }
  [-7, 7].forEach((wx) => {
    ctx.strokeStyle = withHeadlight ? '#94a3b8' : '#334155'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(wx, -4.5, 4.4, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(wx + Math.cos(sp) * 3.5, -4.5 + Math.sin(sp) * 3.5); ctx.lineTo(wx - Math.cos(sp) * 3.5, -4.5 - Math.sin(sp) * 3.5); ctx.stroke();
  });
  ctx.strokeStyle = withHeadlight ? '#38bdf8' : '#0284c7'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(-7, -4.5); ctx.lineTo(0, -9); ctx.lineTo(7, -4.5); ctx.moveTo(0, -9); ctx.lineTo(4.5, -13); ctx.stroke();
  if (withHeadlight) { ctx.fillStyle = '#fef9c3'; ctx.beginPath(); ctx.arc(6.5, -12, 1.8, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = '#1e3a8a'; ctx.fillRect(-3.5, -13, 5, 4);
  ctx.fillStyle = '#ffffff'; rrect(ctx, -3, -19.5, 6, 6.8, 1.8); ctx.fill();
  ctx.fillStyle = '#d69e74'; ctx.beginPath(); ctx.arc(0.5, -22, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1c1917'; ctx.beginPath(); ctx.arc(0, -22.7, 2.5, Math.PI, Math.PI * 2.1); ctx.fill();
  ctx.restore();
}

function drawStorytellingMat(ctx, cx, cy, t) {
  ctx.fillStyle = '#c4a472'; ctx.strokeStyle = '#785a32'; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(cx - 48, cy + 4); ctx.lineTo(cx + 46, cy + 4); ctx.lineTo(cx + 36, cy - 8); ctx.lineTo(cx - 38, cy - 8); ctx.closePath(); ctx.fill(); ctx.stroke();
  const fx = cx + 38; const fy = cy + 1;
  const fl = 0.65 + 0.18 * Math.sin(t * 8) + 0.08 * Math.cos(t * 14);
  const rg = ctx.createRadialGradient(fx, fy - 4, 2, fx, fy - 4, 68);
  rg.addColorStop(0, `rgba(254,240,138,${fl * 0.72})`); rg.addColorStop(0.45, `rgba(245,158,11,${fl * 0.28})`); rg.addColorStop(1, 'rgba(245,158,11,0)');
  ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(fx, fy - 4, 68, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.moveTo(fx - 5, fy); ctx.quadraticCurveTo(fx, fy - 13 * fl, fx + 5, fy); ctx.fill();
  ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.moveTo(fx - 2.5, fy); ctx.quadraticCurveTo(fx, fy - 8 * fl, fx + 2.5, fy); ctx.fill();
  for (let e = 0; e < 4; e++) {
    const ep = (t * 0.7 + e * 0.25) % 1;
    ctx.fillStyle = `rgba(253,224,71,${1 - ep})`;
    ctx.beginPath(); ctx.arc(fx + Math.sin(t * 3 + e) * 4, fy - 6 - ep * 26, 1.1, 0, Math.PI * 2); ctx.fill();
  }
  const talk = Math.sin(t * 4.2);
  ctx.save(); ctx.translate(cx - 26, cy - 1);
  ctx.fillStyle = '#5c341d'; ctx.beginPath(); ctx.ellipse(0, -1, 8, 3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f5efe6'; rrect(ctx, -5, -13, 10, 11, 3); ctx.fill();
  ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-2.5, -12.5); ctx.lineTo(1, -3); ctx.stroke();
  ctx.fillStyle = '#d69b6c'; ctx.beginPath(); ctx.arc(0.4, -16, 3.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e2e8f0'; ctx.beginPath(); ctx.arc(-0.4, -17, 3.4, Math.PI * 0.9, Math.PI * 2.05); ctx.fill();
  ctx.strokeStyle = '#d69b6c'; ctx.lineWidth = 1.9; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(3, -10); ctx.lineTo(9.5, -11 - talk * 2.8); ctx.moveTo(2, -8); ctx.lineTo(8.5, -7 + talk * 2); ctx.stroke();
  ctx.restore();

  const nod = Math.sin(t * 2.8 + 1) * 0.8;
  ctx.save(); ctx.translate(cx - 8, cy - 2);
  ctx.fillStyle = '#9a3412'; ctx.beginPath(); ctx.ellipse(0, -1, 7.5, 2.8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d6b48a'; rrect(ctx, -4.5, -12, 9, 10, 3); ctx.fill();
  ctx.fillStyle = '#d69b6c'; ctx.beginPath(); ctx.arc(0, -14.8 + nod, 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#cbd5e1'; ctx.beginPath(); ctx.arc(-0.3, -15.6 + nod, 3.1, Math.PI, Math.PI * 2); ctx.fill();
  ctx.restore();

  [[cx + 12, cy - 1, '#fef08a', 0], [cx + 24, cy + 1, '#fca5a5', 1.4], [cx + 5, cy + 4, '#bfdbfe', 2.4]].forEach(([kx, ky, col, ph]) => {
    const sw = Math.sin(t * 2.9 + ph) * 0.08;
    ctx.save(); ctx.translate(kx, ky); ctx.rotate(sw);
    ctx.fillStyle = '#334155'; ctx.beginPath(); ctx.ellipse(0, -1, 5.5, 2.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = col; rrect(ctx, -3.8, -10, 7.6, 8, 2.5); ctx.fill();
    ctx.fillStyle = '#d8a278'; ctx.beginPath(); ctx.arc(-0.4, -12.6, 2.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1c1917'; ctx.beginPath(); ctx.arc(0.3, -13.3, 2.7, Math.PI, Math.PI * 2.1); ctx.fill();
    ctx.restore();
  });

  const br = 1 + 0.08 * Math.sin(t * 2.2);
  ctx.fillStyle = '#c4a484';
  ctx.beginPath(); ctx.ellipse(cx - 46, cy + 2, 5.5, 2.6 * br, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx - 42, cy + 1, 2, 0, Math.PI * 2); ctx.fill();
}

function drawSeasonOverlay(ctx, season, isNight, t) {
  ctx.save();
  if (season === 'rainy') {
    ctx.fillStyle = isNight ? 'rgba(12, 28, 46, 0.22)' : 'rgba(14, 65, 92, 0.14)';
    ctx.fillRect(0, 0, W, H);
    const th = (t * 0.14) % 1;
    if (th > 0.94 && th < 0.97) {
      ctx.fillStyle = 'rgba(224, 242, 254, 0.16)';
      ctx.fillRect(0, 0, W, 40);
    }
    ctx.strokeStyle = isNight ? 'rgba(186, 230, 253, 0.36)' : 'rgba(240, 249, 255, 0.56)';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    for (let r = 0; r < 34; r++) {
      const rx = ((r * 29 + t * (48 + (r % 5) * 8)) % (W + 40)) - 20;
      const ry = ((r * 17 + t * (175 + (r % 4) * 28)) % (H + 20)) - 10;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 3.5, ry + 10.5);
    }
    ctx.stroke();
    for (let s = 0; s < 7; s++) {
      const sp = (t * 1.8 + s * 0.29) % 1;
      const sx = 24 + ((s * 49) % (W - 48));
      const sy = 94 + (s % 3) * 8;
      ctx.strokeStyle = `rgba(224, 242, 254, ${(1 - sp) * 0.48})`;
      ctx.lineWidth = 0.7;
      ctx.beginPath(); ctx.ellipse(sx, sy, 2 + sp * 6.5, 0.7 + sp * 1.8, 0, 0, Math.PI * 2); ctx.stroke();
    }
  } else if (season === 'cool') {
    for (let f = 0; f < 3; f++) {
      const fx = ((t * (7 + f * 3) + f * 125) % (W + 170)) - 95;
      const fy = 64 + f * 14;
      const fg = ctx.createRadialGradient(fx, fy, 4, fx, fy, 58);
      fg.addColorStop(0, isNight ? 'rgba(186, 230, 253, 0.16)' : 'rgba(240, 249, 255, 0.38)');
      fg.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath(); ctx.ellipse(fx, fy, 64, 14, 0, 0, Math.PI * 2); ctx.fill();
    }
    for (let d = 0; d < 8; d++) {
      const dx = (d * 44 + t * 8) % W;
      const dy = 28 + ((d * 19 + Math.sin(t + d) * 6) % 70);
      const da = 0.2 + 0.55 * Math.abs(Math.sin(t * 2 + d));
      ctx.fillStyle = `rgba(224, 242, 254, ${da})`;
      ctx.beginPath(); ctx.arc(dx, dy, 1.05, 0, Math.PI * 2); ctx.fill();
    }
  } else {
    if (!isNight) {
      ctx.fillStyle = 'rgba(254, 240, 138, 0.08)';
      ctx.fillRect(0, 0, W, H);
    }
    for (let p = 0; p < 9; p++) {
      const px = W - ((t * (14 + (p % 4) * 3) + p * 41) % (W + 24));
      const py = (t * (8 + (p % 3) * 2.5) + p * 15) % H;
      ctx.fillStyle = isNight ? 'rgba(253, 224, 71, 0.42)' : 'rgba(250, 204, 21, 0.78)';
      ctx.beginPath(); ctx.ellipse(px, py, 2.2, 1.15, t * 1.4 + p, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

// ============================================================================
// ENHANCED COUNTRYSIDE HERO PROPS (Messenger + Relaxed Herder + Khmer Oxcart)
// ============================================================================
function drawDrawerMessengerDove(ctx, x, y, sc, t, isNight) {
  const flap = Math.sin(t * 6.4 + x * 0.05) * 5.6;
  const glide = Math.sin(t * 2.1 + x * 0.04) * 2.1;
  ctx.save();
  ctx.translate(x, y + glide);
  ctx.scale(sc, sc);
  if (isNight) {
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 17);
    g.addColorStop(0, 'rgba(254,249,195,0.48)');
    g.addColorStop(1, 'rgba(254,249,195,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, 17, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = isNight ? 'rgba(253,224,71,0.72)' : 'rgba(254,240,138,0.88)';
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.moveTo(-6, 4.5);
  ctx.quadraticCurveTo(-14, 5.5 + Math.sin(t * 4.8) * 2.2, -23, 3.8 - Math.sin(t * 4.8) * 1.8);
  ctx.stroke();

  ctx.fillStyle = isNight ? '#e2e8f0' : '#f1f5f9';
  ctx.beginPath();
  ctx.moveTo(-2, -1); ctx.quadraticCurveTo(-5, -9.5 - flap * 0.7, -11.5, -6.5 - flap);
  ctx.quadraticCurveTo(-7.5, -1, -2, 0); ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.ellipse(0, 0, 8.2, 3.6, -0.15, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-6.5, 1); ctx.lineTo(-13.5, 3.8); ctx.lineTo(-11, -1.5); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.arc(7.2, -2.3, 3.0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath(); ctx.moveTo(9.8, -2.6); ctx.lineTo(12.8, -1.8); ctx.lineTo(9.8, -1.0); ctx.closePath(); ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(1, 0); ctx.quadraticCurveTo(2, -10.5 - flap, -6.5, -8.5 - flap * 1.05);
  ctx.quadraticCurveTo(-4, -1, 1, 1); ctx.fill();

  ctx.save();
  ctx.translate(5.8, 4.2);
  ctx.rotate(Math.sin(t * 3.8) * 0.12);
  ctx.fillStyle = '#fffbeb'; ctx.strokeStyle = '#d97706'; ctx.lineWidth = 0.85;
  rrect(ctx, -4.8, -3, 9.6, 6, 1); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-4.6, -2.8); ctx.lineTo(0, 0.4); ctx.lineTo(4.6, -2.8); ctx.stroke();
  ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.arc(0, 0.4, 1.25, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.restore();
}

function drawDrawerVillageNoticeBoard(ctx, x, baseY, sc, t, isNight) {
  ctx.save();
  ctx.translate(x, baseY);
  ctx.scale(sc, sc);
  ctx.fillStyle = isNight ? '#3b2416' : '#6b3a1e';
  ctx.fillRect(-15.5, -25, 3.4, 27);
  ctx.fillRect(12.1, -25, 3.4, 27);
  ctx.fillStyle = isNight ? '#4a2e1d' : '#92400e';
  rrect(ctx, -17.5, -27, 35, 16.5, 2); ctx.fill();
  ctx.fillStyle = isNight ? '#2b1b12' : '#78350f';
  rrect(ctx, -15.5, -25, 31, 12.5, 1.4); ctx.fill();

  const fl1 = Math.sin(t * 3.0) * 1.35;
  const fl2 = Math.sin(t * 2.6 + 1.2) * 1.25;
  ctx.fillStyle = isNight ? '#fef9c3' : '#ffffff';
  ctx.beginPath(); ctx.moveTo(-12, -23.5); ctx.lineTo(-3, -23.5); ctx.lineTo(-3 + fl1, -14.5); ctx.lineTo(-12 + fl1 * 0.7, -14.5); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(2, -23.5); ctx.lineTo(11, -23.5); ctx.lineTo(11 + fl2, -15.5); ctx.lineTo(2 + fl2 * 0.7, -15.5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#dc2626';
  ctx.beginPath(); ctx.arc(-7.5, -22.6, 1.05, 0, Math.PI * 2); ctx.arc(6.5, -22.6, 1.05, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 0.7;
  ctx.beginPath(); ctx.moveTo(-10.5, -20); ctx.lineTo(-4.8, -20); ctx.moveTo(-10.5, -17.8); ctx.lineTo(-5.5, -17.8); ctx.moveTo(3.5, -20); ctx.lineTo(9.2, -20); ctx.stroke();

  ctx.fillStyle = isNight ? '#581c87' : '#b45309';
  ctx.beginPath(); ctx.moveTo(-23, -26.5); ctx.quadraticCurveTo(0, -39, 23, -26.5);
  ctx.lineTo(19, -24.5); ctx.quadraticCurveTo(0, -34, -19, -24.5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#facc15';
  ctx.beginPath(); ctx.moveTo(0, -39); ctx.lineTo(2.1, -33.2); ctx.lineTo(-2.1, -33.2); ctx.closePath(); ctx.fill();

  if (isNight) {
    const sw = Math.sin(t * 2.1) * 1.1;
    const lg = ctx.createRadialGradient(sw, -23, 1, sw, -23, 24);
    lg.addColorStop(0, 'rgba(254,240,138,0.88)'); lg.addColorStop(0.5, 'rgba(251,146,60,0.3)'); lg.addColorStop(1, 'rgba(251,146,60,0)');
    ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(sw, -23, 24, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(sw, -25.5, 2.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawDrawerMessengerCyclist(ctx, x, baseY, sc, t, isNight) {
  const wsp = t * 5.2;
  const bob = Math.sin(t * 5.2) * 0.55;
  ctx.save();
  ctx.translate(x, baseY + bob);
  ctx.scale(sc, sc);

  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath(); ctx.ellipse(0, 1, 17, 2.6, 0, 0, Math.PI * 2); ctx.fill();

  if (isNight) {
    const bg = ctx.createLinearGradient(13, -13, 56, -4);
    bg.addColorStop(0, 'rgba(254,249,195,0.65)'); bg.addColorStop(1, 'rgba(254,249,195,0)');
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.moveTo(13, -13); ctx.lineTo(56, -21); ctx.lineTo(56, 2); ctx.closePath(); ctx.fill();
  }

  [-10.8, 10.8].forEach((wx) => {
    ctx.strokeStyle = isNight ? '#cbd5e1' : '#334155'; ctx.lineWidth = 1.55;
    ctx.beginPath(); ctx.arc(wx, -6.2, 6, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(wx + Math.cos(wsp) * 5.2, -6.2 + Math.sin(wsp) * 5.2);
    ctx.lineTo(wx - Math.cos(wsp) * 5.2, -6.2 - Math.sin(wsp) * 5.2);
    ctx.moveTo(wx + Math.cos(wsp + 1.57) * 5.2, -6.2 + Math.sin(wsp + 1.57) * 5.2);
    ctx.lineTo(wx - Math.cos(wsp + 1.57) * 5.2, -6.2 - Math.sin(wsp + 1.57) * 5.2);
    ctx.stroke();
  });

  ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 1.65; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-10.8, -6.2); ctx.lineTo(-2, -13.8); ctx.lineTo(7.8, -13.8); ctx.lineTo(10.8, -6.2);
  ctx.moveTo(-2, -13.8); ctx.lineTo(-1, -6.2); ctx.lineTo(-10.8, -6.2);
  ctx.moveTo(7.8, -13.8); ctx.lineTo(6.8, -18); ctx.lineTo(10.2, -19);
  ctx.stroke();

  ctx.fillStyle = '#92400e'; rrect(ctx, -16.5, -16.8, 8.8, 6.2, 1.2); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.fillRect(-15.2, -19.6, 3.1, 3.9); ctx.fillRect(-11.4, -20.6, 3.3, 4.8);
  ctx.fillStyle = '#f59e0b'; ctx.fillRect(-11.4, -19.2, 3.3, 0.8);

  const ped = Math.sin(wsp) * 2.4;
  ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2.15;
  ctx.beginPath(); ctx.moveTo(-2, -14.8); ctx.lineTo(-1 + ped, -6.8); ctx.stroke();

  ctx.fillStyle = '#f8fafc'; rrect(ctx, -5, -24, 8.2, 9.8, 2.4); ctx.fill();
  ctx.strokeStyle = '#d97706'; ctx.lineWidth = 1.45;
  ctx.beginPath(); ctx.moveTo(-4, -23); ctx.lineTo(2.4, -15.8); ctx.stroke();
  ctx.strokeStyle = '#d69e74'; ctx.lineWidth = 1.85;
  ctx.beginPath(); ctx.moveTo(2, -21.5); ctx.lineTo(9.2, -18.5); ctx.stroke();

  ctx.fillStyle = '#d69e74'; ctx.beginPath(); ctx.arc(0, -27, 3.0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fcd34d'; ctx.strokeStyle = '#b45309'; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(-6.8, -27.8); ctx.lineTo(0.2, -32.6); ctx.lineTo(7.2, -27.8); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}

// Buffalo Herder relaxing cross-legged ("ម្ចាស់ក្របីកំពុងដេកគងអន្ទាក់ខ្លា")
function drawRelaxedBuffaloHerder(ctx, x, y, sc, t) {
  const footBob = Math.sin(t * 2.6) * 2.5;
  const breath = Math.sin(t * 1.4) * 0.42;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sc, sc);

  // Soft shade + woven bamboo mat on green grass
  ctx.fillStyle = 'rgba(20, 83, 45, 0.32)';
  ctx.beginPath(); ctx.ellipse(0, 3.4, 24, 4.8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e7d3a3'; ctx.strokeStyle = '#a16207'; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.ellipse(-1, 2.1, 20.5, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  // Raised supporting knee (^)
  ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 3.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-4, -1.5);
  ctx.lineTo(-11.2, -12.2);
  ctx.lineTo(-17.2, 0.5);
  ctx.stroke();

  // Crossed top leg resting across knee, foot swinging gently ("ដេកគងអន្ទាក់ខ្លា")
  ctx.strokeStyle = '#334155'; ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(-4, -2);
  ctx.lineTo(-11.2, -12.5);
  ctx.lineTo(-21.8, -16.2 + footBob);
  ctx.stroke();
  ctx.fillStyle = '#d69e74';
  ctx.beginPath();
  ctx.ellipse(-23, -17.2 + footBob, 2.5, 1.45, -0.5 + footBob * 0.06, 0, Math.PI * 2);
  ctx.fill();

  // Reclined torso + iconic red-white Krama
  ctx.save();
  ctx.translate(4, -2.5 + breath);
  ctx.rotate(-0.22);
  ctx.fillStyle = '#f8fafc';
  rrect(ctx, -8.8, -4.1, 15.8, 7.4, 3.1); ctx.fill();
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(-8.3, -3.9, 4.1, 7);
  ctx.fillStyle = 'rgba(255,255,255,0.68)';
  ctx.fillRect(-7.3, -3.9, 1.1, 7); ctx.fillRect(-8.3, -1.2, 4.1, 1.1);
  ctx.restore();

  // Arms propped comfortably behind head
  ctx.strokeStyle = '#d69e74'; ctx.lineWidth = 2.25; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(8.8, -5 + breath);
  ctx.lineTo(14.2, -11.2 + breath);
  ctx.lineTo(16.8, -6.4 + breath);
  ctx.stroke();

  // Head + tilted conical farmer hat (ដួន)
  ctx.fillStyle = '#d69e74';
  ctx.beginPath(); ctx.arc(14.2, -6.6 + breath, 3.7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1c1917';
  ctx.beginPath(); ctx.arc(15, -7 + breath, 3.5, -0.7, 1.6); ctx.fill();

  ctx.save();
  ctx.translate(12, -10 + breath);
  ctx.rotate(-0.42);
  ctx.fillStyle = '#fde047'; ctx.strokeStyle = '#b45309'; ctx.lineWidth = 0.85;
  ctx.beginPath(); ctx.moveTo(-7.3, 1.4); ctx.lineTo(0, -5.1); ctx.lineTo(7.3, 1.4); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();

  // Gentle breeze line above
  ctx.strokeStyle = 'rgba(255,255,255,0.52)'; ctx.lineWidth = 0.95;
  ctx.beginPath(); ctx.moveTo(-2, -16.8); ctx.quadraticCurveTo(5, -19.5 + Math.sin(t * 2) * 1.8, 11, -17.2); ctx.stroke();
  ctx.restore();
}

// Traditional Khmer Oxcart with Pair of Oxen & Owner Riding on Top ("រទេះគោមានម្ចាស់ជិះពីលើ")
function drawKhmerOxcartWithRider(ctx, x, baseY, sc, t) {
  const wsp = t * 2.8;
  const bob = Math.abs(Math.sin(t * 4.4)) * 0.85;
  ctx.save();
  ctx.translate(x, baseY);
  ctx.scale(sc, sc);

  ctx.fillStyle = 'rgba(67,20,7,0.28)';
  ctx.beginPath(); ctx.ellipse(4, 1.4, 43, 3.6, 0, 0, Math.PI * 2); ctx.fill();

  const drawSingleOx = (oxX, oxY, bodyCol, hornCol, phase) => {
    const leg = Math.sin(t * 4.4 + phase) * 3.7;
    ctx.save(); ctx.translate(oxX, oxY);
    ctx.strokeStyle = bodyCol; ctx.lineWidth = 2.25; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-7, -7); ctx.lineTo(-7 + leg, 0);
    ctx.moveTo(-4, -7); ctx.lineTo(-4 - leg, 0);
    ctx.moveTo(6, -7); ctx.lineTo(6 - leg, 0);
    ctx.moveTo(9, -7); ctx.lineTo(9 + leg, 0);
    ctx.stroke();
    const tw = Math.sin(t * 4 + phase) * 2.4;
    ctx.strokeStyle = hornCol; ctx.lineWidth = 1.05;
    ctx.beginPath(); ctx.moveTo(-10, -12); ctx.quadraticCurveTo(-13, -8, -12 + tw, -4); ctx.stroke();
    ctx.fillStyle = bodyCol;
    ctx.beginPath(); ctx.ellipse(0, -11.3, 10.3, 5.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(5.4, -15.8, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(12, -13.3, 4.5, 3.1, 0.28, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = hornCol; ctx.lineWidth = 1.35;
    ctx.beginPath(); ctx.moveTo(10.8, -15.8); ctx.quadraticCurveTo(9.8, -20.8, 13.8, -20.2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(12.8, -15.5); ctx.quadraticCurveTo(15.2, -20.2, 16.8, -18.3); ctx.stroke();
    ctx.restore();
  };
  drawSingleOx(31, -2.2, '#d6c2a1', '#78350f', 1.4);
  drawSingleOx(27, 0, '#fef3c7', '#5c2d16', 0);

  // Curved Khmer wooden drawpole & yoke
  ctx.strokeStyle = '#5c2d16'; ctx.lineWidth = 2.05; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-4, -10.3 - bob * 0.4); ctx.quadraticCurveTo(14, -10.8, 31, -16.3); ctx.stroke();
  ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(29, -19.2); ctx.lineTo(35, -15.3); ctx.stroke();

  ctx.save();
  ctx.translate(-15, -bob * 0.5);
  // Golden harvested rice bundles stacked in cart
  ctx.fillStyle = '#facc15';
  ctx.beginPath(); ctx.ellipse(-5, -19.2, 12.2, 6.2, -0.08, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ca8a04'; ctx.lineWidth = 0.85;
  ctx.beginPath(); ctx.moveTo(-14, -19.8); ctx.lineTo(4, -18.2); ctx.moveTo(-12, -22.2); ctx.lineTo(2, -21.2); ctx.stroke();
  ctx.strokeStyle = '#b91c1c'; ctx.lineWidth = 1.05;
  ctx.beginPath(); ctx.moveTo(-8, -25.2); ctx.lineTo(-8, -14); ctx.moveTo(-1, -25.2); ctx.lineTo(-1, -14); ctx.stroke();

  // Slatted wooden cart bed + curved upturned Khmer prow
  ctx.fillStyle = '#78350f'; ctx.strokeStyle = '#451a03'; ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.moveTo(-19, -17.8); ctx.lineTo(13, -17.8);
  ctx.quadraticCurveTo(20.8, -19.8, 22.8, -26.8);
  ctx.lineTo(20.2, -27.2);
  ctx.quadraticCurveTo(17.8, -21.2, 11, -10.8);
  ctx.lineTo(-17, -10.8);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#92400e'; ctx.lineWidth = 0.95;
  [-13, -7, -1, 5].forEach((sx) => { ctx.beginPath(); ctx.moveTo(sx, -17.8); ctx.lineTo(sx, -10.8); ctx.stroke(); });

  // Owner sitting proudly on top holding reins (ម្ចាស់ជិះពីលើ)
  ctx.save();
  ctx.translate(9.3, -17.8 + Math.sin(t * 4.4) * 0.68);
  ctx.fillStyle = '#1e293b'; ctx.fillRect(-2, -2, 5.8, 4.4);
  ctx.fillStyle = '#fffbeb'; rrect(ctx, -4.4, -11.3, 7.6, 9.8, 2.4); ctx.fill();
  ctx.fillStyle = '#dc2626'; ctx.fillRect(-3.7, -10.8, 2.6, 7.8);
  ctx.fillStyle = '#d69e74'; ctx.beginPath(); ctx.arc(-0.5, -14, 3.1, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fde047'; ctx.strokeStyle = '#b45309'; ctx.lineWidth = 0.85;
  ctx.beginPath(); ctx.moveTo(-7, -14.8); ctx.lineTo(-0.5, -20.2); ctx.lineTo(6.4, -14.8); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#d69e74'; ctx.lineWidth = 1.85; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(2, -9.2); ctx.lineTo(8.3, -6.8); ctx.stroke();
  ctx.strokeStyle = 'rgba(69,26,3,0.75)'; ctx.lineWidth = 0.85;
  ctx.beginPath(); ctx.moveTo(8.3, -6.8); ctx.quadraticCurveTo(18, -3, 31, -1.5); ctx.stroke();
  ctx.strokeStyle = '#92400e'; ctx.lineWidth = 0.95;
  ctx.beginPath(); ctx.moveTo(7.8, -6.8); ctx.lineTo(14.8, -14.8 + Math.sin(t * 3) * 1.4); ctx.stroke();
  ctx.restore();

  // Large rotating 8-spoke wooden wheel
  const wx = -2; const wy = -10.3; const wr = 10.3;
  ctx.strokeStyle = '#451a03'; ctx.lineWidth = 2.3;
  ctx.beginPath(); ctx.arc(wx, wy, wr, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#92400e'; ctx.lineWidth = 1.15;
  for (let sp = 0; sp < 4; sp++) {
    const ang = wsp + (sp * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(wx + Math.cos(ang) * (wr - 1), wy + Math.sin(ang) * (wr - 1));
    ctx.lineTo(wx - Math.cos(ang) * (wr - 1), wy - Math.sin(ang) * (wr - 1));
    ctx.stroke();
  }
  ctx.fillStyle = '#fde68a'; ctx.strokeStyle = '#451a03'; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.arc(wx, wy, 2.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.restore();
}

// ============================================================================
// MASTER 20-SCENE PAINTER (10 DAY + 10 DISTINCT NIGHT + SEASON WEATHER)
// ============================================================================
export function paintCountrysideScene(ctx, appMode, isNight, season, t, titleMeta = null) {
  ctx.clearRect(0, 0, W, H);
  currentDepthTitleCfg = titleMeta
    ? {
        appMode,
        isNight,
        schoolName: titleMeta.schoolName || '',
        subLabel: titleMeta.subLabel || '',
        t,
        sceneAge: typeof titleMeta.sceneAge === 'number' ? titleMeta.sceneAge : 1
      }
    : null;

  switch (appMode) {
    case 'hourly_teacher_report': {
      if (!isNight) {
        skyGradient(ctx, [[0, '#0d9488'], [0.55, '#5eead4'], [1, '#ecfeff']]);
        drawCelestial(ctx, t, false); drawClouds(ctx, t, false); drawBirds(ctx, t, '#ffffff', 3);
        drawMountains(ctx, '#4ea89e', '#2d8a7e', 'rgba(204,251,241,0.5)');
        ctx.fillStyle = '#15803d'; ctx.fillRect(0, 70, W, 16);
        const wg = ctx.createLinearGradient(0, 84, 0, H); wg.addColorStop(0, '#0ea5e9'); wg.addColorStop(1, '#0f766e');
        ctx.fillStyle = wg; ctx.fillRect(0, 84, W, 32);
        drawStiltHouse(ctx, 272, 82, 0.72, false, t); drawPalm(ctx, 224, 78, 30, t, '#115e59', 0.4);
        const bx = ((t * 16) % (W + 60)) - 30;
        const by = 99 + Math.sin(t * 2.5) * 1.4;
        const row = Math.sin(t * 4.5);
        ctx.save(); ctx.translate(bx, by);
        ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(-24, 4); ctx.lineTo(-9, 4); ctx.stroke();
        ctx.fillStyle = '#78350f'; ctx.beginPath(); ctx.moveTo(-16, 0); ctx.quadraticCurveTo(0, 8, 17, -1); ctx.lineTo(12, 5); ctx.quadraticCurveTo(0, 9, -12, 5); ctx.fill();
        ctx.fillStyle = '#fef3c7'; ctx.fillRect(-3, -10, 6, 9);
        ctx.fillStyle = '#eab308'; ctx.beginPath(); ctx.moveTo(-5.5, -10); ctx.lineTo(0, -15); ctx.lineTo(5.5, -10); ctx.fill();
        ctx.strokeStyle = '#d97706'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(1, -6); ctx.lineTo(1 + row * 7, 7); ctx.stroke();
        ctx.restore();
        drawDucks(ctx, 210, 106, t);
      } else {
        skyGradient(ctx, [[0, '#06181c'], [0.6, '#0d2d33'], [1, '#143d45']]);
        drawCelestial(ctx, t, true); drawMountains(ctx, '#0c272b', '#081f22', 'rgba(13,45,51,0.4)');
        ctx.fillStyle = '#071c20'; ctx.fillRect(0, 72, W, 12);
        const nw = ctx.createLinearGradient(0, 82, 0, H); nw.addColorStop(0, '#0c3038'); nw.addColorStop(1, '#061a20');
        ctx.fillStyle = nw; ctx.fillRect(0, 82, W, 34);
        drawStiltHouse(ctx, 278, 82, 0.7, true, t); drawPalm(ctx, 42, 80, 30, t, '#06191a', 0.2);
        for (let m = 0; m < 4; m++) {
          ctx.fillStyle = `rgba(254,249,195,${0.18 + 0.12 * Math.sin(t * 2.5 + m)})`;
          ctx.fillRect(262 + Math.sin(t * 2 + m) * 3, 88 + m * 6, 16 - m * 2, 1.3);
        }
        const bx = ((t * 11 + 80) % (W + 70)) - 35;
        const by = 100 + Math.sin(t * 2.2) * 1.4;
        const lift = Math.sin(t * 2.1);
        ctx.save(); ctx.translate(bx, by);
        const lg = ctx.createRadialGradient(18, -8, 1, 18, -8, 34);
        lg.addColorStop(0, 'rgba(254,240,138,0.88)'); lg.addColorStop(0.4, 'rgba(245,158,11,0.32)'); lg.addColorStop(1, 'rgba(245,158,11,0)');
        ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(18, -8, 34, 0, Math.PI * 2); ctx.fill();
        for (let r = 0; r < 3; r++) {
          ctx.fillStyle = `rgba(251,191,36,${0.4 - r * 0.1})`;
          ctx.fillRect(10 + Math.sin(t * 4 + r) * 2, 7 + r * 3.5, 16 - r * 3, 1.4);
        }
        ctx.fillStyle = '#3b2010'; ctx.beginPath(); ctx.moveTo(-20, 0); ctx.quadraticCurveTo(0, 8, 22, -2); ctx.lineTo(16, 5); ctx.quadraticCurveTo(0, 9, -15, 5); ctx.fill();
        ctx.strokeStyle = '#92400e'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(18, -12); ctx.stroke();
        ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(18, -8, 2.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#cbd5e1'; ctx.fillRect(-5, -10, 6.5, 9);
        ctx.fillStyle = '#d4a14c'; ctx.beginPath(); ctx.moveTo(-7, -10); ctx.lineTo(-1.5, -15); ctx.lineTo(4, -10); ctx.fill();
        ctx.strokeStyle = '#a16207'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(0, -6); ctx.quadraticCurveTo(10, -14 + lift * 4, 24, 2 + lift * 5); ctx.stroke();
        ctx.strokeStyle = 'rgba(186,230,253,0.45)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(20, 1 + lift * 5); ctx.quadraticCurveTo(25, 7 + lift * 4, 30, 1 + lift * 5); ctx.stroke();
        ctx.restore();
        drawFireflies(ctx, t, '#5eead4', 8);
      }
      break;
    }

    case 'notice_invitation': {
      if (!isNight) {
        skyGradient(ctx, [[0, '#4c1d95'], [0.42, '#9354d4'], [0.76, '#f59e8b'], [1, '#fde68a']]);
        drawCelestial(ctx, t, false); drawClouds(ctx, t, false, '#ffedd5');
        drawMountains(ctx, '#6d597a', '#4d7c3f', 'rgba(253,186,116,0.38)');
        ctx.fillStyle = '#4d7c0f'; ctx.fillRect(0, 80, W, 36);
        ctx.fillStyle = '#e7c99b';
        ctx.beginPath(); ctx.moveTo(0, 96); ctx.quadraticCurveTo(W * 0.45, 91, W, 97); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
        [26, 62, 115, 196, 294, 318].forEach((fx, i) => {
          ctx.fillStyle = i % 2 ? '#fbcfe8' : '#fef08a';
          ctx.beginPath(); ctx.arc(fx, 93 + (i % 3), 2, 0, Math.PI * 2); ctx.fill();
        });
        drawPalm(ctx, 294, 86, 38, t, '#3b2838', 0); drawPalm(ctx, 212, 84, 29, t, '#4a3046', 1.2);
        drawDrawerVillageNoticeBoard(ctx, 256, 94, 1.04, t, false);
        const cx = ((t * 24) % (W + 80)) - 40;
        drawDrawerMessengerCyclist(ctx, cx, 108, 0.92, t, false);
        const d1x = ((t * 20 + 40) % (W + 90)) - 45;
        const d2x = ((t * 16 + 190) % (W + 90)) - 45;
        drawDrawerMessengerDove(ctx, d1x, 48, 0.84, t, false);
        drawDrawerMessengerDove(ctx, d2x, 35, 0.64, t + 1.4, false);
      } else {
        skyGradient(ctx, [[0, '#120a29'], [0.55, '#25144d'], [1, '#3b1f6b']]);
        drawCelestial(ctx, t, true);
        drawMountains(ctx, '#21133b', '#170d2b', 'rgba(56,32,97,0.35)');
        ctx.fillStyle = '#151026'; ctx.fillRect(0, 82, W, 34);
        ctx.fillStyle = '#29203d'; ctx.fillRect(0, 96, W, 20);
        drawPalm(ctx, 294, 86, 38, t, '#0e081c', 0);
        drawDrawerVillageNoticeBoard(ctx, 256, 94, 1.04, t, true);
        const cx = ((t * 22) % (W + 80)) - 40;
        drawDrawerMessengerCyclist(ctx, cx, 108, 0.92, t, true);
        const d1x = ((t * 18 + 70) % (W + 90)) - 45;
        drawDrawerMessengerDove(ctx, d1x, 46, 0.84, t, true);
        drawFireflies(ctx, t, '#fde047', 8);
      }
      break;
    }

    case 'history_profile': {
      if (!isNight) {
        skyGradient(ctx, [[0, '#475569'], [0.5, '#94a3b8'], [1, '#e2e8f0']]);
        drawCelestial(ctx, t, false); drawClouds(ctx, t, false); drawBirds(ctx, t, '#f8fafc', 3);
        drawMountains(ctx, '#64748b', '#475569', 'rgba(226,232,240,0.6)');
        ctx.fillStyle = '#4d7c0f'; ctx.fillRect(0, 78, W, 38);
        ctx.fillStyle = '#d6c3a3'; ctx.fillRect(0, 94, W, 18);
        drawPalm(ctx, 42, 82, 32, t, '#334155', 0); drawPalm(ctx, 96, 80, 28, t, '#334155', 1.1);
        drawStiltHouse(ctx, 266, 92, 0.84, false, t);
        drawCyclist(ctx, ((t * 28) % (W + 50)) - 25, 107, t, false);
        drawCyclist(ctx, ((t * 24 + 140) % (W + 50)) - 25, 110, t + 2, false);
      } else {
        skyGradient(ctx, [[0, '#0f172a'], [0.6, '#1e293b'], [1, '#334155']]);
        drawCelestial(ctx, t, true); drawMountains(ctx, '#1e293b', '#111827', 'rgba(51,65,85,0.4)');
        ctx.fillStyle = '#14202b'; ctx.fillRect(0, 78, W, 38);
        ctx.fillStyle = '#242e3b'; ctx.fillRect(0, 95, W, 18);
        drawPalm(ctx, 44, 82, 32, t, '#0b121c', 0); drawPalm(ctx, 112, 80, 28, t, '#0b121c', 1.2);
        drawStiltHouse(ctx, 272, 90, 0.84, true, t);
        drawCyclist(ctx, ((t * 32) % (W + 90)) - 45, 108, t, true);
        drawFireflies(ctx, t, '#93c5fd', 7);
      }
      break;
    }

    case 'teacher_hr_leave': {
      if (!isNight) {
        skyGradient(ctx, [[0, '#be123c'], [0.48, '#fb7185'], [0.85, '#fecdd3'], [1, '#fff1f2']]);
        drawCelestial(ctx, t, false); drawClouds(ctx, t, false, '#fff1f2');
        drawMountains(ctx, '#9f7aea', '#4ade80', 'rgba(255,241,242,0.5)');
        ctx.fillStyle = '#65a30d'; ctx.fillRect(0, 80, W, 36);
        ctx.fillStyle = '#e7c6a5'; ctx.fillRect(0, 96, W, 20);
        drawShadeTree(ctx, 64, 90, 0.86, t, '#6b4226', '#db2777', '#fbcfe8');
        drawShadeTree(ctx, 266, 92, 0.96, t, '#6b4226', '#e11d48', '#fda4af');
        for (let p = 0; p < 12; p++) {
          const px = W - ((t * (16 + p * 2) + p * 38) % (W + 25));
          const py = (t * (11 + (p % 3) * 3) + p * 14) % H;
          ctx.fillStyle = 'rgba(251,207,232,0.9)'; ctx.beginPath(); ctx.ellipse(px, py, 2.3, 1.2, t + p, 0, Math.PI * 2); ctx.fill();
        }
        drawWalker(ctx, 40 + ((t * 16) % 230), 109, 1, t, 'teacher');
        ctx.fillStyle = '#92400e'; ctx.beginPath(); ctx.ellipse(225, 108, 4, 2.6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(234, 109, 1.5, 0, Math.PI * 2); ctx.arc(239, 109, 1.5, 0, Math.PI * 2); ctx.fill();
      } else {
        skyGradient(ctx, [[0, '#210c17'], [0.6, '#3d1429'], [1, '#541b38']]);
        drawCelestial(ctx, t, true); drawMountains(ctx, '#2b1322', '#1a0d16', 'rgba(84,27,56,0.35)');
        ctx.fillStyle = '#1b121a'; ctx.fillRect(0, 84, W, 32);
        drawShadeTree(ctx, 112, 104, 0.92, t, '#2b1818', '#521b38', '#831843');
        drawShadeTree(ctx, 224, 104, 0.96, t, '#2b1818', '#521b38', '#9d174d');
        const sw = Math.sin(t * 1.9) * 3.8;
        ctx.strokeStyle = '#d6b48a'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(114, 84); ctx.quadraticCurveTo(168, 100 + sw, 222, 84); ctx.stroke();
        ctx.fillStyle = '#e11d48';
        ctx.beginPath(); ctx.moveTo(132, 89 + sw * 0.4); ctx.quadraticCurveTo(168, 104 + sw, 204, 89 + sw * 0.4);
        ctx.quadraticCurveTo(168, 95 + sw, 132, 89 + sw * 0.4); ctx.fill();
        ctx.fillStyle = '#d69e74'; ctx.beginPath(); ctx.arc(147, 92 + sw * 0.7, 3, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#1c1917'; ctx.beginPath(); ctx.arc(146, 91.3 + sw * 0.7, 2.8, Math.PI * 0.85, Math.PI * 2.05); ctx.fill();
        ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.ellipse(167, 94.5 + sw * 0.85, 16, 3.2, 0.05, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#d69e74'; ctx.beginPath(); ctx.arc(185, 93 + sw * 0.7, 2, 0, Math.PI * 2); ctx.fill();
        const tx = 258; const ty = 102;
        const sg = ctx.createRadialGradient(tx, ty + 2, 1, tx, ty + 2, 22);
        sg.addColorStop(0, 'rgba(251,146,60,0.65)'); sg.addColorStop(1, 'rgba(251,146,60,0)');
        ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(tx, ty + 2, 22, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#44403c'; ctx.fillRect(tx - 5, ty, 10, 6);
        ctx.fillStyle = '#cbd5e1'; ctx.beginPath(); ctx.arc(tx, ty - 2, 4, 0, Math.PI * 2); ctx.fill();
        for (let s = 0; s < 3; s++) {
          const sp = (t * 0.55 + s * 0.33) % 1;
          ctx.strokeStyle = `rgba(255,255,255,${(1 - sp) * 0.55})`; ctx.lineWidth = 1.1;
          ctx.beginPath(); ctx.arc(tx + Math.sin(t * 3 + s) * 3, ty - 8 - sp * 18, 2 + sp * 2, 0, Math.PI); ctx.stroke();
        }
        for (let p = 0; p < 8; p++) {
          const px = W - ((t * 12 + p * 46) % (W + 20));
          const py = (t * 9 + p * 16) % H;
          ctx.fillStyle = 'rgba(253,164,175,0.65)'; ctx.beginPath(); ctx.ellipse(px, py, 2, 1, t + p, 0, Math.PI * 2); ctx.fill();
        }
        drawFireflies(ctx, t, '#fda4af', 6);
      }
      break;
    }

    case 'meeting_minutes': {
      if (!isNight) {
        skyGradient(ctx, [[0, '#0284c7'], [0.55, '#38bdf8'], [1, '#e0f2fe']]);
        drawCelestial(ctx, t, false); drawClouds(ctx, t, false); drawBirds(ctx, t, '#ffffff', 3);
        drawMountains(ctx, '#60a5fa', '#22c55e', 'rgba(224,242,254,0.55)');
        ctx.fillStyle = '#16a34a'; ctx.fillRect(0, 78, W, 16);
        ctx.fillStyle = '#0ea5e9'; ctx.fillRect(0, 92, W, 24);
        [42, 78, 255, 290].forEach((lx, i) => {
          ctx.fillStyle = '#047857'; ctx.beginPath(); ctx.ellipse(lx, 106 + (i % 2) * 4, 9, 2.4, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#f9a8d4'; ctx.beginPath(); ctx.arc(lx, 103 + (i % 2) * 4, 2.4, 0, Math.PI * 2); ctx.fill();
        });
        drawSala(ctx, 168, 94, 0.98, false, t);
        [152, 168, 184].forEach((tx, i) => {
          const g = Math.sin(t * 3 + i * 1.5) * 1.2;
          ctx.fillStyle = '#334155'; ctx.beginPath(); ctx.ellipse(tx, 89, 5.5, 2.2, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = i === 1 ? '#fef3c7' : '#e0f2fe'; rrect(ctx, tx - 3.5, 81, 7, 8, 2); ctx.fill();
          ctx.fillStyle = '#d69e74'; ctx.beginPath(); ctx.arc(tx, 78.5 + g * 0.3, 2.6, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#1c1917'; ctx.beginPath(); ctx.arc(tx, 77.8 + g * 0.3, 2.5, Math.PI, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#d69e74'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(tx, 84); ctx.lineTo(tx + (i === 2 ? -4 : 4), 83 - g); ctx.stroke();
        });
      } else {
        skyGradient(ctx, [[0, '#081426'], [0.6, '#112a4a'], [1, '#1a3d66']]);
        drawCelestial(ctx, t, true); drawMountains(ctx, '#122945', '#0b1e33', 'rgba(26,61,102,0.35)');
        ctx.fillStyle = '#091f35'; ctx.fillRect(0, 80, W, 36);
        drawSala(ctx, 258, 84, 0.84, true, t);
        [
          { off: 10, y: 94, sp: 5.5, s: 0.78 }, { off: 75, y: 103, sp: 7.2, s: 1.0 },
          { off: 140, y: 97, sp: 6.1, s: 0.85 }, { off: 205, y: 109, sp: 8.4, s: 1.08 },
          { off: 270, y: 101, sp: 6.8, s: 0.92 }, { off: 315, y: 92, sp: 5.0, s: 0.72 }
        ].forEach((k, i) => {
          const kx = ((t * k.sp + k.off) % (W + 40)) - 20;
          const ky = k.y + Math.sin(t * 2 + i) * 1.1;
          const fl = 0.75 + 0.25 * Math.sin(t * 8 + i * 2);
          const kg = ctx.createRadialGradient(kx, ky - 3 * k.s, 1, kx, ky - 3 * k.s, 18 * k.s);
          kg.addColorStop(0, `rgba(254,240,138,${fl * 0.8})`); kg.addColorStop(0.5, `rgba(251,146,60,${fl * 0.25})`); kg.addColorStop(1, 'rgba(251,146,60,0)');
          ctx.fillStyle = kg; ctx.beginPath(); ctx.arc(kx, ky - 3 * k.s, 18 * k.s, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = `rgba(253,224,71,${fl * 0.35})`; ctx.fillRect(kx - 5 * k.s, ky + 3 * k.s, 10 * k.s, 1.3);
          ctx.fillStyle = '#065f46'; ctx.beginPath(); ctx.ellipse(kx, ky + 1, 6.5 * k.s, 2 * k.s, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#f472b6'; ctx.beginPath(); ctx.ellipse(kx, ky - 0.5, 5 * k.s, 2.2 * k.s, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fef9c3'; ctx.beginPath(); ctx.arc(kx, ky - 3.5 * k.s, 1.4 * k.s, 0, Math.PI * 2); ctx.fill();
        });
        drawFireflies(ctx, t, '#7dd3fc', 6);
      }
      break;
    }

    case 'school_classroom_admin': {
      if (!isNight) {
        skyGradient(ctx, [[0, '#15803d'], [0.52, '#4ade80'], [1, '#dcfce7']]);
        drawCelestial(ctx, t, false); drawClouds(ctx, t, false);
        drawMountains(ctx, '#4ade80', '#16a34a', 'rgba(220,252,231,0.55)');
        ctx.fillStyle = '#22c55e'; ctx.fillRect(0, 80, W, 36);
        ctx.fillStyle = '#e5cfa8'; ctx.fillRect(0, 96, W, 20);
        for (let b = 0; b < 6; b++) {
          const bx = 22 + b * 12; const sw = Math.sin(t * 1.6 + b * 0.5) * 2.5;
          ctx.strokeStyle = b % 2 ? '#166534' : '#15803d'; ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.moveTo(bx, 96); ctx.quadraticCurveTo(bx + sw * 0.5, 64, bx + sw, 36 + (b % 3) * 8); ctx.stroke();
        }
        drawStiltHouse(ctx, 255, 94, 0.88, false, t);
        ctx.strokeStyle = '#64748b'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(192, 96); ctx.lineTo(192, 52); ctx.stroke();
        const fw = Math.sin(t * 5) * 2;
        ctx.fillStyle = '#1d4ed8'; ctx.fillRect(192, 53, 16, 3); ctx.fillRect(192, 60, 16, 3);
        ctx.fillStyle = '#dc2626'; ctx.fillRect(192, 56, 16 + fw * 0.3, 4);
        drawCyclist(ctx, ((t * 25) % (W + 40)) - 20, 109, t, false);
      } else {
        skyGradient(ctx, [[0, '#071c12'], [0.6, '#0f3321'], [1, '#16472f']]);
        drawCelestial(ctx, t, true);
        drawMountains(ctx, '#0c2c1d', '#071f14', 'rgba(15,51,33,0.35)');
        for (let b = 0; b < 8; b++) {
          const bx = 14 + b * 14; const sw = Math.sin(t * 1.3 + b) * 2.2;
          ctx.strokeStyle = '#092416'; ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.moveTo(bx, 110); ctx.quadraticCurveTo(bx + sw * 0.5, 66, bx + sw, 28 + (b % 3) * 7); ctx.stroke();
        }
        ctx.fillStyle = '#0b2116'; ctx.fillRect(0, 86, W, 30);
        ctx.fillStyle = '#152e20'; ctx.fillRect(0, 100, W, 16);
        drawStiltHouse(ctx, 262, 94, 0.86, true, t);
        const pcyc = (t * 0.09) % 2;
        const px = 45 + (pcyc < 1 ? pcyc : 2 - pcyc) * 185;
        drawWalker(ctx, px, 110, pcyc < 1 ? 1 : -1, t, 'patrol');
        drawFireflies(ctx, t, '#86efac', 11);
      }
      break;
    }

    case 'exam_application': {
      if (!isNight) {
        skyGradient(ctx, [[0, '#4338ca'], [0.52, '#818cf8'], [1, '#eef2ff']]);
        drawCelestial(ctx, t, false); drawClouds(ctx, t, false);
        drawMountains(ctx, '#6366f1', '#4338ca', 'rgba(238,242,255,0.5)');
        ctx.fillStyle = '#4d7c0f'; ctx.fillRect(0, 82, W, 34);
        drawShadeTree(ctx, 165, 94, 1.15, t, '#5c341d', '#166534', '#4ade80');
        ctx.fillStyle = '#78350f'; ctx.fillRect(126, 96, 78, 4); ctx.fillRect(134, 100, 3, 8); ctx.fillRect(194, 100, 3, 8);
        [140, 164, 186].forEach((sx, i) => {
          const nod = Math.sin(t * 2.2 + i) * 0.7;
          ctx.fillStyle = '#1e3a8a'; ctx.fillRect(sx - 3.5, 94, 7, 4);
          ctx.strokeStyle = '#c88c62'; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(sx - 2, 98); ctx.lineTo(sx - 2.2, 107); ctx.moveTo(sx + 2, 98); ctx.lineTo(sx + 2.2, 107); ctx.stroke();
          ctx.fillStyle = '#ffffff'; rrect(ctx, sx - 4, 84, 8, 11, 2); ctx.fill();
          ctx.fillStyle = '#d69e74'; ctx.beginPath(); ctx.arc(sx, 81 + nod, 3, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#1c1917'; ctx.beginPath(); ctx.arc(sx, 80 + nod, 2.9, Math.PI, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fefce8'; ctx.fillRect(sx - 5, 91, 10, 4);
        });
        drawBirds(ctx, t, '#eef2ff', 2);
      } else {
        skyGradient(ctx, [[0, '#0f102b'], [0.6, '#1e1b4b'], [1, '#312e81']]);
        drawCelestial(ctx, t, true); drawMountains(ctx, '#1e1b4b', '#141336', 'rgba(49,46,129,0.4)');
        ctx.fillStyle = '#1f1629'; ctx.fillRect(0, 94, W, 22);
        ctx.fillStyle = '#5c341d'; ctx.strokeStyle = '#3b1f0f'; ctx.lineWidth = 1;
        ctx.fillRect(102, 90, 134, 8); ctx.strokeRect(102, 90, 134, 8);
        ctx.fillRect(112, 98, 6, 18); ctx.fillRect(220, 98, 6, 18);
        ctx.fillStyle = '#1d4ed8'; ctx.fillRect(112, 85, 18, 5);
        ctx.fillStyle = '#b91c1c'; ctx.fillRect(114, 81, 15, 4);
        const lx = 212; const ly = 81;
        const lf = 0.72 + 0.18 * Math.sin(t * 7.5);
        const lg = ctx.createRadialGradient(lx, ly - 3, 2, lx, ly - 3, 66);
        lg.addColorStop(0, `rgba(254,240,138,${lf * 0.85})`); lg.addColorStop(0.45, `rgba(245,158,11,${lf * 0.3})`); lg.addColorStop(1, 'rgba(245,158,11,0)');
        ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(lx, ly - 3, 66, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#d97706'; ctx.fillRect(lx - 4, ly + 4, 8, 5);
        ctx.fillStyle = 'rgba(254,249,195,0.65)'; ctx.beginPath(); ctx.ellipse(lx, ly - 2, 3.5, 6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(lx, ly - 1, 2, 0, Math.PI * 2); ctx.fill();
        const writeMove = Math.sin(t * 5) * 2.5;
        ctx.fillStyle = '#3b1f0f'; ctx.fillRect(141, 98, 18, 3); ctx.fillRect(144, 101, 3, 13); ctx.fillRect(153, 101, 3, 13);
        ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(152, 97); ctx.lineTo(158, 112); ctx.moveTo(148, 97); ctx.lineTo(152, 112); ctx.stroke();
        ctx.fillStyle = '#fefce8'; ctx.fillRect(158, 86, 26, 4);
        ctx.fillStyle = '#e0e7ff'; rrect(ctx, 142, 70, 16, 20, 4); ctx.fill();
        ctx.fillStyle = '#d69e74'; ctx.beginPath(); ctx.arc(151, 64 + Math.sin(t * 2) * 0.6, 5.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#1c1917'; ctx.beginPath(); ctx.arc(150, 62.5 + Math.sin(t * 2) * 0.6, 5, Math.PI * 0.9, Math.PI * 2.1); ctx.fill();
        ctx.strokeStyle = '#d69e74'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(154, 80); ctx.lineTo(168 + writeMove, 86); ctx.stroke();
        for (let m = 0; m < 2; m++) {
          const mx = lx + Math.cos(t * 3.2 + m * 3) * 14;
          const my = ly - 4 + Math.sin(t * 4.5 + m * 2) * 7;
          ctx.fillStyle = '#fef9c3'; ctx.beginPath(); ctx.arc(mx, my, 1.2, 0, Math.PI * 2); ctx.fill();
        }
      }
      break;
    }

    case 'award_ceremony': {
      if (!isNight) {
        skyGradient(ctx, [[0, '#b45309'], [0.48, '#f59e0b'], [0.85, '#fde68a'], [1, '#fffbeb']]);
        drawCelestial(ctx, t, false); drawClouds(ctx, t, false, '#fef3c7'); drawBirds(ctx, t, '#fef9c3', 3);
        drawMountains(ctx, '#b45309', '#92400e', 'rgba(254,243,199,0.45)');
        ctx.fillStyle = '#eab308'; ctx.fillRect(0, 76, W, 40);
        ctx.strokeStyle = '#ca8a04'; ctx.lineWidth = 1;
        for (let rx = 0; rx < W; rx += 9) {
          const sw = Math.sin(t * 2.5 + rx * 0.08) * 2.5;
          ctx.beginPath(); ctx.moveTo(rx, 102); ctx.lineTo(rx + sw, 90); ctx.stroke();
        }
        ctx.fillStyle = '#b45309'; ctx.fillRect(0, 100, W, 16);
        ctx.fillStyle = '#d97706'; ctx.fillRect(0, 100, W, 2);
        drawPalm(ctx, 56, 80, 34, t, '#78350f', 0); drawPalm(ctx, 278, 80, 32, t, '#78350f', 1.3);
        const ox = ((t * 16 + 110) % (W + 130)) - 65;
        drawKhmerOxcartWithRider(ctx, ox, 111, 0.92, t);
      } else {
        skyGradient(ctx, [[0, '#1a1008'], [0.6, '#331e0e'], [1, '#4a2c14']]);
        drawCelestial(ctx, t, true);
        drawMountains(ctx, '#2b190c', '#1c1007', 'rgba(74,44,20,0.35)');
        [[105, 34, 0], [218, 28, 0.5]].forEach(([fx, fy, ph]) => {
          const fp = (t * 0.45 + ph) % 1;
          if (fp < 0.75) {
            const rad = fp * 22; const a = 1 - fp / 0.75;
            for (let k = 0; k < 10; k++) {
              const ang = (k * Math.PI * 2) / 10;
              ctx.fillStyle = k % 2 ? `rgba(253,224,71,${a})` : `rgba(251,146,60,${a})`;
              ctx.beginPath(); ctx.arc(fx + Math.cos(ang) * rad, fy + Math.sin(ang) * rad, 1.3, 0, Math.PI * 2); ctx.fill();
            }
          }
        });
        ctx.fillStyle = '#24160c'; ctx.fillRect(0, 84, W, 32);
        drawPalm(ctx, 42, 86, 34, t, '#140b05', 0); drawPalm(ctx, 290, 86, 34, t, '#140b05', 1);
        ctx.strokeStyle = 'rgba(253,224,71,0.4)'; ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.moveTo(42, 54); ctx.quadraticCurveTo(166, 70, 290, 54); ctx.stroke();
        for (let g = 1; g <= 6; g++) {
          const gx = 42 + g * 36; const gy = 54 + Math.sin((g / 7) * Math.PI) * 14;
          ctx.fillStyle = 'rgba(251,191,36,0.3)'; ctx.beginPath(); ctx.arc(gx, gy, 5, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(gx, gy, 1.8, 0, Math.PI * 2); ctx.fill();
        }
        const bx = 166; const by = 107;
        const fl = 0.7 + 0.2 * Math.sin(t * 9);
        const bg = ctx.createRadialGradient(bx, by - 8, 2, bx, by - 8, 56);
        bg.addColorStop(0, `rgba(254,240,138,${fl * 0.75})`); bg.addColorStop(0.5, `rgba(249,115,22,${fl * 0.3})`); bg.addColorStop(1, 'rgba(249,115,22,0)');
        ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(bx, by - 8, 56, 0, Math.PI * 2); ctx.fill();

        const danceColors = ['#f43f5e', '#fbbf24', '#34d399', '#38bdf8'];
        const skirtColors = ['#581c87', '#7c2d12', '#1e3a8a', '#065f46'];
        const dancers = [0, 1, 2, 3].map((d) => {
          const ang = t * 1.05 + d * Math.PI * 0.5;
          return { d, x: bx + Math.cos(ang) * 44, y: by - 1 + Math.sin(ang) * 8.5, scale: 0.88 + Math.sin(ang) * 0.14 };
        });
        const drawDancer = (p) => {
          const step = Math.sin(t * 5.2 + p.d * 1.6) * 3.2;
          const bob = Math.abs(Math.sin(t * 5.2 + p.d * 1.6)) * 1.1;
          const arm = Math.sin(t * 4.5 + p.d) * 3.8;
          ctx.save(); ctx.translate(p.x, p.y - bob); ctx.scale(p.scale, p.scale);
          ctx.fillStyle = 'rgba(10,5,2,0.42)'; ctx.beginPath(); ctx.ellipse(0, 1 + bob, 6.5, 2.2, 0, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#c88c62'; ctx.lineWidth = 2.1; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(-1.8, -8); ctx.lineTo(-2 + step, 0.5); ctx.moveTo(1.8, -8); ctx.lineTo(2 - step, 0.5); ctx.stroke();
          ctx.fillStyle = skirtColors[p.d]; ctx.beginPath(); ctx.moveTo(-3.8, -14); ctx.lineTo(3.8, -14); ctx.lineTo(4.8, -6.5); ctx.lineTo(-4.8, -6.5); ctx.closePath(); ctx.fill();
          ctx.fillStyle = danceColors[p.d]; rrect(ctx, -3.6, -21, 7.2, 7.8, 2); ctx.fill();
          ctx.fillStyle = '#d69e74'; ctx.beginPath(); ctx.arc(0, -24.2, 2.9, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#1c1917'; ctx.beginPath(); ctx.arc(0, -25, 2.8, Math.PI * 0.9, Math.PI * 2.1); ctx.fill();
          ctx.strokeStyle = '#d69e74'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(-3.2, -18.5); ctx.quadraticCurveTo(-8.5, -21 + arm, -6.5, -25.5 + arm);
          ctx.moveTo(3.2, -18.5); ctx.quadraticCurveTo(8.5, -21 - arm, 6.5, -25.5 - arm); ctx.stroke();
          ctx.restore();
        };
        dancers.filter((p) => p.y < by - 1).sort((a, b) => a.y - b.y).forEach(drawDancer);
        ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(bx - 7, by + 1); ctx.lineTo(bx + 7, by - 2); ctx.moveTo(bx - 6, by - 2); ctx.lineTo(bx + 7, by + 1); ctx.stroke();
        ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.moveTo(bx - 7, by); ctx.quadraticCurveTo(bx, by - 19 * fl, bx + 7, by); ctx.fill();
        ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.moveTo(bx - 3.5, by); ctx.quadraticCurveTo(bx, by - 11 * fl, bx + 3.5, by); ctx.fill();
        dancers.filter((p) => p.y >= by - 1).sort((a, b) => a.y - b.y).forEach(drawDancer);
      }
      break;
    }

    case 'admin_report': {
      if (!isNight) {
        skyGradient(ctx, [[0, '#1e3a8a'], [0.52, '#3b82f6'], [1, '#dbeafe']]);
        drawCelestial(ctx, t, false); drawClouds(ctx, t, false); drawBirds(ctx, t, '#ffffff', 4);
        drawMountains(ctx, '#3b82f6', '#16a34a', 'rgba(219,234,254,0.5)');
        ctx.fillStyle = '#22c55e'; ctx.fillRect(0, 78, W, 38);
        ctx.fillStyle = '#60a5fa';
        ctx.beginPath(); ctx.moveTo(140, 78); ctx.quadraticCurveTo(210, 94, 120, H); ctx.lineTo(175, H); ctx.quadraticCurveTo(255, 94, 170, 78); ctx.fill();
        drawPalm(ctx, 282, 88, 34, t, '#166534', 0);
        drawBuffalo(ctx, 64 + Math.sin(t * 0.25) * 14, 102, t, 0.85);
        drawBuffalo(ctx, 98 + Math.sin(t * 0.25 + 1) * 11, 106, t + 1, 0.75);
        drawRelaxedBuffaloHerder(ctx, 256, 106, 1.04, t);
      } else {
        skyGradient(ctx, [[0, '#060b1c'], [0.55, '#111e42'], [1, '#1d356b']]);
        drawCelestial(ctx, t, true);
        for (let s = 0; s < 2; s++) {
          const sp = (t * 0.38 + s * 0.52) % 1;
          if (sp < 0.35) {
            const p = sp / 0.35;
            const sx = (s === 0 ? 230 : 160) - p * 120;
            const sy = (s === 0 ? 12 : 20) + p * 44;
            const a = Math.sin(p * Math.PI);
            const sg = ctx.createLinearGradient(sx, sy, sx + 34, sy - 12);
            sg.addColorStop(0, `rgba(255,255,255,${a})`); sg.addColorStop(1, 'rgba(147,197,253,0)');
            ctx.strokeStyle = sg; ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + 34, sy - 12); ctx.stroke();
            ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.beginPath(); ctx.arc(sx, sy, 1.5, 0, Math.PI * 2); ctx.fill();
          }
        }
        drawMountains(ctx, '#172554', '#0e1d3b', 'rgba(30,52,107,0.4)');
        ctx.fillStyle = '#0c1b29'; ctx.fillRect(0, 80, W, 36);
        ctx.fillStyle = 'rgba(147,197,253,0.28)';
        ctx.beginPath(); ctx.moveTo(155, 80); ctx.quadraticCurveTo(220, 96, 140, H); ctx.lineTo(182, H); ctx.quadraticCurveTo(252, 96, 178, 80); ctx.fill();
        [[54, 86], [82, 90], [238, 85], [268, 89], [295, 84]].forEach(([vx, vy], i) => {
          ctx.fillStyle = `rgba(253,224,71,${0.55 + 0.4 * Math.sin(t * 2.8 + i)})`;
          ctx.fillRect(vx, vy, 3, 2.5);
        });
        ctx.fillStyle = '#07111c'; ctx.beginPath(); ctx.moveTo(0, H); ctx.quadraticCurveTo(68, 90, 138, H); ctx.fill();
        const pt = Math.sin(t * 1.5) * 2;
        ctx.fillStyle = '#1e293b';
        ctx.beginPath(); ctx.ellipse(59, 106, 7.5, 3, 0, 0, Math.PI * 2); ctx.fill();
        rrect(ctx, 54, 94, 8, 11, 3); ctx.fill();
        ctx.beginPath(); ctx.arc(58, 91, 3.2, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#475569'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(60, 97); ctx.lineTo(68, 90 + pt * 0.5); ctx.stroke();
        ctx.fillStyle = '#1e293b';
        ctx.beginPath(); ctx.ellipse(74, 107, 6, 2.5, 0, 0, Math.PI * 2); ctx.fill();
        rrect(ctx, 70, 97, 6.5, 9, 2.5); ctx.fill();
        ctx.beginPath(); ctx.arc(73, 94.5, 2.6, 0, Math.PI * 2); ctx.fill();
        drawFireflies(ctx, t, '#93c5fd', 7);
      }
      break;
    }

    case 'main':
    default: {
      if (!isNight) {
        skyGradient(ctx, [[0, '#2b8fd9'], [0.6, '#8cd3f8'], [1, '#fef9e7']]);
        drawCelestial(ctx, t, false); drawClouds(ctx, t, false); drawBirds(ctx, t, '#ffffff', 3);
        drawMountains(ctx, '#7bb8a8', '#52b788', 'rgba(224,242,254,0.55)');
        ctx.fillStyle = '#65a30d'; ctx.fillRect(0, 74, W, 42);
        ctx.fillStyle = '#d6b47c'; ctx.beginPath(); ctx.moveTo(0, 93); ctx.quadraticCurveTo(160, 84, W, 96); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
        ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.ellipse(44, 106, 52, 14, 0, 0, Math.PI * 2); ctx.fill();
        drawPalm(ctx, 28, 76, 32, t, '#166534', 0); drawPalm(ctx, 48, 74, 26, t, '#15803d', 1.4);
        drawShadeTree(ctx, 212, 80, 0.88, t, '#6b4226', '#166534', '#4ade80');
        drawStiltHouse(ctx, 260, 90, 0.9, false, t);
        drawBuffalo(ctx, 118, 84, t, 0.78);
        drawDucks(ctx, 20, 105, t);
        const cyc = (t * 0.08) % 2;
        drawWalker(ctx, 105 + (cyc < 1 ? cyc : 2 - cyc) * 110, 105, cyc < 1 ? 1 : -1, t, 'water');
        ctx.fillStyle = '#15803d'; ctx.fillRect(286, 103, 42, 10);
        for (let d = 0; d < 5; d++) {
          const dp = (t * 2.4 + d * 0.2) % 1;
          ctx.fillStyle = `rgba(224,242,254,${1 - dp * 0.7})`;
          ctx.beginPath(); ctx.arc(285 + dp * 14, 94 + dp * 14, 1, 0, Math.PI * 2); ctx.fill();
        }
      } else {
        skyGradient(ctx, [[0, '#0b1528'], [0.65, '#192d4a'], [1, '#243d59']]);
        drawCelestial(ctx, t, true); drawMountains(ctx, '#132a3e', '#0e2926', 'rgba(15,23,42,0.35)');
        ctx.fillStyle = '#142921'; ctx.fillRect(0, 76, W, 40);
        drawPalm(ctx, 30, 78, 32, t, '#0b1f18', 0); drawPalm(ctx, 50, 76, 26, t, '#0b1f18', 1.4);
        drawStiltHouse(ctx, 266, 88, 0.9, true, t);
        drawBuffalo(ctx, 64, 94, t, 0.8, '#283038');
        drawStorytellingMat(ctx, 178, 108, t);
        drawFireflies(ctx, t, '#fde047', 8);
      }
      break;
    }
  }

  drawSeasonOverlay(ctx, season, isNight, t);
  currentDepthTitleCfg = null;
}

// ============================================================================
// PURE WEB AUDIO API COUNTRYSIDE AMBIENT SOUNDSCAPE (ZERO MP3, iOS & MOBILE READY)
// - Uses singleton AudioContext so closing/reopening the drawer never hits
//   Safari's suspended-context block.
// - Uses navigator.audioSession.type = 'playback' ONLY (NO HTML <audio> element,
//   so iOS Lock Screen NEVER shows a stuck Now-Playing media player!).
// - Auto-suspends & mutes ALL BG + FX audio immediately whenever the user leaves
//   the app / switches tabs / locks screen (even without clearing the app!).
// ============================================================================
let sharedSoundEngine = null;

export function createCountrysideSoundEngine() {
  let ctx = null;
  let master = null;
  let fxBus = null;
  let compressor = null;
  let windGain = null;
  let windLfo = null;
  let rainGain = null;
  let fireGain = null;
  let waterGain = null;
  let noiseBuf = null;
  let enabled = false;
  let active = false;
  let isNight = false;
  let season = detectCambodianSeason();
  let sceneId = 'main';
  let fxTimer = null;
  let suspendTimer = null;
  let isAppHidden = typeof document !== 'undefined' ? !!document.hidden : false;
  let lifecycleBound = false;

  function unlockIOSMediaChannel() {
    if (typeof window === 'undefined') return;
    // iOS 17+ native Web Audio playback session (bypasses silent switch WITHOUT Lock Screen widget!)
    try {
      if (navigator.audioSession && navigator.audioSession.type !== 'playback') {
        navigator.audioSession.type = 'playback';
      }
    } catch {
      // ignore unsupported browsers
    }
  }

  function forceSilenceForBackground() {
    isAppHidden = true;
    clearTimeout(fxTimer);
    fxTimer = null;
    if (ctx) {
      try {
        const now = ctx.currentTime;
        if (master) {
          master.gain.cancelScheduledValues(now);
          master.gain.setValueAtTime(0.0001, now);
        }
        if (fxBus) {
          fxBus.gain.cancelScheduledValues(now);
          fxBus.gain.setValueAtTime(0.0001, now);
        }
        if (ctx.state === 'running') {
          ctx.suspend().catch(() => {});
        }
      } catch {
        // ignore
      }
    }
  }

  function restoreFromForeground() {
    isAppHidden = false;
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      if (fxBus) {
        fxBus.gain.cancelScheduledValues(now);
        fxBus.gain.setValueAtTime(0.62, now);
      }
      if (enabled && active) {
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
        syncMix();
        if (!fxTimer) scheduleFX(4500);
      }
    } catch {
      // ignore
    }
  }

  function bindLifecycleListeners() {
    if (lifecycleBound || typeof window === 'undefined' || typeof document === 'undefined') return;
    lifecycleBound = true;
    const onVisibility = () => {
      if (document.hidden || document.visibilityState === 'hidden') {
        forceSilenceForBackground();
      } else {
        restoreFromForeground();
      }
    };
    const onPageHide = () => forceSilenceForBackground();
    const onBlur = () => forceSilenceForBackground();
    const onFocus = () => {
      if (!document.hidden) restoreFromForeground();
    };
    document.addEventListener('visibilitychange', onVisibility, { passive: true });
    document.addEventListener('freeze', onPageHide, { passive: true });
    window.addEventListener('pagehide', onPageHide, { passive: true });
    window.addEventListener('blur', onBlur, { passive: true });
    window.addEventListener('focus', onFocus, { passive: true });
  }

  bindLifecycleListeners();

  function ensureInit() {
    if (typeof window === 'undefined') return;
    if (ctx && ctx.state === 'closed') {
      ctx = null;
      master = null;
      fxBus = null;
      compressor = null;
      windGain = null;
      windLfo = null;
      rainGain = null;
      fireGain = null;
      waterGain = null;
      noiseBuf = null;
    }
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      ctx = new AC();
      compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -16;
      compressor.knee.value = 18;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.008;
      compressor.release.value = 0.18;
      compressor.connect(ctx.destination);

      // Warm ear-care lowpass filters (eliminate harsh high-frequency hiss & ear fatigue)
      const masterWarmFilter = ctx.createBiquadFilter();
      masterWarmFilter.type = 'lowpass';
      masterWarmFilter.frequency.value = 2300;
      masterWarmFilter.Q.value = 0.6;
      masterWarmFilter.connect(compressor);

      const fxWarmFilter = ctx.createBiquadFilter();
      fxWarmFilter.type = 'lowpass';
      fxWarmFilter.frequency.value = 2900;
      fxWarmFilter.Q.value = 0.65;
      fxWarmFilter.connect(compressor);

      // Ambient BG loop bus (fades down when drawer closes)
      master = ctx.createGain();
      master.gain.value = 0.0001;
      master.connect(masterWarmFilter);

      // Dedicated one-shot Switch FX bus (soft warm level, finishes cleanly even as drawer closes!)
      fxBus = ctx.createGain();
      fxBus.gain.value = 0.62;
      fxBus.connect(fxWarmFilter);

      // Normalized warm pink-ish noise buffer (peak ~0.85 so phone speakers hear it clearly!)
      const sr = ctx.sampleRate;
      const buf = ctx.createBuffer(1, sr * 3, sr);
      const data = buf.getChannelData(0);
      let b0 = 0; let b1 = 0; let b2 = 0;
      let maxAbs = 0.001;
      for (let i = 0; i < data.length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.996 * b0 + white * 0.035;
        b1 = 0.980 * b1 + white * 0.045;
        b2 = 0.935 * b2 + white * 0.065;
        const v = b0 + b1 + b2 + white * 0.05;
        data[i] = v;
        const a = Math.abs(v);
        if (a > maxAbs) maxAbs = a;
      }
      const norm = 0.85 / maxAbs;
      for (let i = 0; i < data.length; i++) data[i] *= norm;
      noiseBuf = buf;

      const makeLayer = (type, freq, q) => {
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const flt = ctx.createBiquadFilter();
        flt.type = type;
        flt.frequency.value = freq;
        flt.Q.value = q;
        const gn = ctx.createGain();
        gn.gain.value = 0;
        src.connect(flt);
        flt.connect(gn);
        gn.connect(master);
        src.start();
        return { gainNode: gn, filterNode: flt };
      };

      // Velvet-soft ambient noise beds (warm & gentle, zero harsh ear hiss)
      const windLayer = makeLayer('bandpass', 420, 0.75);
      windGain = windLayer.gainNode;
      const rainLayer = makeLayer('bandpass', 1120, 0.55);
      rainGain = rainLayer.gainNode;
      const fireLayer = makeLayer('bandpass', 300, 0.85);
      fireGain = fireLayer.gainNode;
      const waterLayer = makeLayer('bandpass', 640, 0.7);
      waterGain = waterLayer.gainNode;

      // Subtle breathing LFO on wind filter frequency so breeze feels organic
      windLfo = ctx.createOscillator();
      const lfoDepth = ctx.createGain();
      windLfo.type = 'sine';
      windLfo.frequency.value = 0.16;
      lfoDepth.gain.value = 140;
      windLfo.connect(lfoDepth);
      lfoDepth.connect(windLayer.filterNode.frequency);
      windLfo.start();
    } catch {
      ctx = null;
    }
  }

  function unlockContextNow() {
    clearTimeout(suspendTimer);
    suspendTimer = null;
    unlockIOSMediaChannel();
    ensureInit();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    try {
      const tiny = ctx.createBuffer(1, 1, ctx.sampleRate);
      const s = ctx.createBufferSource();
      s.buffer = tiny;
      s.connect(ctx.destination);
      s.start(0);
    } catch {
      // ignore
    }
  }

  function syncMix() {
    if (!ctx || !master) return;
    const now = ctx.currentTime;
    const shouldPlay = enabled && active && !isAppHidden;
    if (!shouldPlay) {
      master.gain.cancelScheduledValues(now);
      master.gain.setTargetAtTime(0.0001, now, 0.12);
      return;
    }
    if (fxBus) {
      fxBus.gain.cancelScheduledValues(now);
      fxBus.gain.setValueAtTime(0.62, now);
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const isRain = season === 'rainy';
    const isWaterScene = sceneId === 'hourly_teacher_report' || sceneId === 'meeting_minutes';
    const isWindyScene = sceneId === 'admin_report' || sceneId === 'teacher_hr_leave' || sceneId === 'history_profile';
    const isFireScene = isNight && (sceneId === 'main' || sceneId === 'award_ceremony' || sceneId === 'exam_application');

    master.gain.cancelScheduledValues(now);
    master.gain.setTargetAtTime(0.5, now, 0.18);
    windGain.gain.setTargetAtTime(
      season === 'cool' ? 0.105 : isWindyScene ? 0.09 : isRain ? 0.045 : 0.065,
      now,
      0.3
    );
    rainGain.gain.setTargetAtTime(isRain ? 0.15 : 0.0001, now, 0.3);
    fireGain.gain.setTargetAtTime(isFireScene && !isRain ? 0.08 : isNight && !isRain ? 0.045 : 0.0001, now, 0.3);
    if (waterGain) {
      waterGain.gain.setTargetAtTime(isWaterScene ? 0.085 : 0.0001, now, 0.3);
    }
  }

  // --- REUSABLE SYNTH BUILDING BLOCKS (can target `master` for BG or `fxBus` for Switch FX) ---
  function playNoiseBurst(dest, { startOffset = 0, duration = 0.16, type = 'bandpass', freqStart = 1200, freqEnd = 1200, q = 1, gainPeak = 0.22 }) {
    if (!ctx || !dest) return;
    const now = ctx.currentTime + 0.005 + startOffset;
    const len = Math.max(64, Math.floor(ctx.sampleRate * duration));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const p = i / len;
      const env = Math.sin(p * Math.PI);
      d[i] = (Math.random() * 2 - 1) * env;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const flt = ctx.createBiquadFilter();
    flt.type = type;
    flt.Q.value = q;
    flt.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      flt.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    }
    const g = ctx.createGain();
    g.gain.setValueAtTime(gainPeak, now);
    src.connect(flt);
    flt.connect(g);
    g.connect(dest);
    src.start(now);
  }

  // 01. Warm gentle Cambodian rural songbird (mellow pitch, zero shrillness)
  function playBird(dest = master, vol = 0.09) {
    if (!ctx || !dest) return;
    const now = ctx.currentTime + 0.01;
    const base = 1480 + Math.random() * 440;
    const notes = Math.random() > 0.5 ? [0, 0.16] : [0, 0.15, 0.3];
    notes.forEach((offset, idx) => {
      const t0 = now + offset;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const pitch = base * (idx === 1 ? 1.18 : idx === 2 ? 1.06 : 1);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(pitch, t0);
      osc.frequency.exponentialRampToValueAtTime(pitch * 1.24, t0 + 0.055);
      osc.frequency.exponentialRampToValueAtTime(pitch * 0.94, t0 + 0.13);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(vol, t0 + 0.022);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.145);
      osc.connect(g);
      g.connect(dest);
      osc.start(t0);
      osc.stop(t0 + 0.16);
    });
  }

  // Soft distant evening cricket (warm mellow pitch, 3 gentle pulses)
  function playCricket(dest = master, vol = 0.055) {
    if (!ctx || !dest) return;
    const now = ctx.currentTime + 0.01;
    const freq = 2680 + Math.random() * 260;
    for (let p = 0; p < 3; p++) {
      const t0 = now + p * 0.072;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      osc.frequency.linearRampToValueAtTime(freq + 55, t0 + 0.038);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(vol, t0 + 0.014);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.052);
      osc.connect(g);
      g.connect(dest);
      osc.start(t0);
      osc.stop(t0 + 0.06);
    }
  }

  // Warm campfire crackle pop
  function playCrackle(dest = master, vol = 0.24, delay = 0) {
    if (!ctx || !dest) return;
    const now = ctx.currentTime + 0.005 + delay;
    const len = Math.floor(ctx.sampleRate * 0.028);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.6);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.value = 1850 + Math.random() * 1100;
    flt.Q.value = 1.1;
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(flt);
    flt.connect(g);
    g.connect(dest);
    src.start(now);
  }

  // 02. Boat oar splash in river ("ឆ្លាច់ៗ")
  function playBoatPaddleSplash(dest = fxBus, vol = 0.28) {
    if (!ctx || !dest) return;
    playNoiseBurst(dest, { startOffset: 0, duration: 0.2, type: 'bandpass', freqStart: 560, freqEnd: 1550, q: 1.1, gainPeak: vol });
    playNoiseBurst(dest, { startOffset: 0.14, duration: 0.16, type: 'bandpass', freqStart: 1300, freqEnd: 720, q: 1.4, gainPeak: vol * 0.65 });
    const now = ctx.currentTime + 0.02;
    [390, 520].forEach((f, idx) => {
      const t0 = now + idx * 0.11;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t0);
      osc.frequency.exponentialRampToValueAtTime(f * 1.75, t0 + 0.065);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(vol * 0.45, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.08);
      osc.connect(g);
      g.connect(dest);
      osc.start(t0);
      osc.stop(t0 + 0.09);
    });
  }

  // 03. Monastic bronze temple bell ("តឺង~")
  function playTempleBell(dest = fxBus, vol = 0.2) {
    if (!ctx || !dest) return;
    const now = ctx.currentTime + 0.008;
    const partials = [
      { f: 528, a: 1.0, d: 0.95 },
      { f: 1056, a: 0.42, d: 0.62 },
      { f: 1472, a: 0.22, d: 0.44 }
    ];
    partials.forEach(({ f, a, d }) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(vol * a, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, now + d);
      osc.connect(g);
      g.connect(dest);
      osc.start(now);
      osc.stop(now + d + 0.03);
    });
  }

  // 04. Classic student bicycle bell ("គ្រីង-គ្រីង!")
  function playBicycleBell(dest = fxBus, vol = 0.18) {
    if (!ctx || !dest) return;
    const now = ctx.currentTime + 0.008;
    [0, 0.12].forEach((offset) => {
      [2349, 3520].forEach((f, idx) => {
        const t0 = now + offset;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, t0);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(idx === 0 ? vol : vol * 0.48, t0 + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.24);
        osc.connect(g);
        g.connect(dest);
        osc.start(t0);
        osc.stop(t0 + 0.26);
      });
    });
  }

  // 05. Bamboo garden wind-chime ("តុក-តាក់-តឺង")
  function playBambooChime(dest = fxBus, vol = 0.2) {
    if (!ctx || !dest) return;
    const now = ctx.currentTime + 0.008;
    [587.33, 783.99, 880].forEach((f, idx) => {
      const t0 = now + idx * 0.085;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t0);
      osc.frequency.exponentialRampToValueAtTime(f * 0.98, t0 + 0.18);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(vol * (1 - idx * 0.14), t0 + 0.009);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22);
      osc.connect(g);
      g.connect(dest);
      osc.start(t0);
      osc.stop(t0 + 0.24);
    });
  }

  // 06. Lotus pond crystal water droplets ("ប្លុក~ ប្លិង~") + soft night frog
  function playLotusDroplets(dest = fxBus, vol = 0.2) {
    if (!ctx || !dest) return;
    const now = ctx.currentTime + 0.008;
    [{ o: 0, f1: 620, f2: 1480 }, { o: 0.13, f1: 860, f2: 1920 }].forEach(({ o, f1, f2 }) => {
      const t0 = now + o;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f1, t0);
      osc.frequency.exponentialRampToValueAtTime(f2, t0 + 0.075);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(vol, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.11);
      osc.connect(g);
      g.connect(dest);
      osc.start(t0);
      osc.stop(t0 + 0.12);
    });
  }

  function playFrog(dest = master, vol = 0.1) {
    if (!ctx || !dest) return;
    const now = ctx.currentTime + 0.01;
    [0, 0.18].forEach((offset) => {
      const t0 = now + offset;
      const osc = ctx.createOscillator();
      const flt = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(165, t0);
      osc.frequency.linearRampToValueAtTime(225, t0 + 0.09);
      flt.type = 'bandpass';
      flt.frequency.value = 520;
      flt.Q.value = 3.2;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(vol, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.12);
      osc.connect(flt);
      flt.connect(g);
      g.connect(dest);
      osc.start(t0);
      osc.stop(t0 + 0.13);
    });
  }

  // 07. School bell (Day) / Bamboo watchman clapper "គុក-គុក!" (Night)
  function playSchoolBellOrClapper(dest = fxBus, night = false, vol = 0.22) {
    if (!ctx || !dest) return;
    const now = ctx.currentTime + 0.008;
    if (!night) {
      [0, 0.11].forEach((offset) => {
        [1568, 3136].forEach((f, idx) => {
          const t0 = now + offset;
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(f, t0);
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.linearRampToValueAtTime(idx === 0 ? vol * 0.8 : vol * 0.35, t0 + 0.007);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.28);
          osc.connect(g);
          g.connect(dest);
          osc.start(t0);
          osc.stop(t0 + 0.3);
        });
      });
    } else {
      // Classic Khmer bamboo night-watchman clapper (ត្រដោកឫស្សី)
      [0, 0.15].forEach((offset, idx) => {
        const t0 = now + offset;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        const f = idx === 0 ? 740 : 880;
        osc.frequency.setValueAtTime(f * 1.15, t0);
        osc.frequency.exponentialRampToValueAtTime(f, t0 + 0.025);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(vol, t0 + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.085);
        osc.connect(g);
        g.connect(dest);
        osc.start(t0);
        osc.stop(t0 + 0.095);
      });
    }
  }

  // 08. Crisp book page turn ("ព្រឹប!")
  function playPageTurn(dest = fxBus, vol = 0.26) {
    if (!ctx || !dest) return;
    playNoiseBurst(dest, { startOffset: 0, duration: 0.17, type: 'bandpass', freqStart: 2700, freqEnd: 1250, q: 1.2, gainPeak: vol });
    const now = ctx.currentTime + 0.09;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(698.46, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol * 0.35, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(g);
    g.connect(dest);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  // 09. Khmer Roneat celebration fanfare (Day) / Firework burst (Night)
  function playCelebrationOrFirework(dest = fxBus, night = false, vol = 0.22) {
    if (!ctx || !dest) return;
    const now = ctx.currentTime + 0.008;
    if (!night) {
      // Ascending Khmer pentatonic Roneat xylophone notes (C5 D5 E5 G5)
      [523.25, 587.33, 659.25, 783.99].forEach((f, idx) => {
        const t0 = now + idx * 0.068;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, t0);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(vol, t0 + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.24);
        osc.connect(g);
        g.connect(dest);
        osc.start(t0);
        osc.stop(t0 + 0.26);
      });
    } else {
      // Firework launch whistle -> warm sky pop -> sparkling crackles!
      const wOsc = ctx.createOscillator();
      const wG = ctx.createGain();
      wOsc.type = 'sine';
      wOsc.frequency.setValueAtTime(520, now);
      wOsc.frequency.exponentialRampToValueAtTime(1950, now + 0.15);
      wG.gain.setValueAtTime(0.0001, now);
      wG.gain.linearRampToValueAtTime(vol * 0.45, now + 0.04);
      wG.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      wOsc.connect(wG);
      wG.connect(dest);
      wOsc.start(now);
      wOsc.stop(now + 0.17);

      // Soft warm pop burst
      playNoiseBurst(dest, { startOffset: 0.16, duration: 0.18, type: 'lowpass', freqStart: 950, freqEnd: 240, q: 0.8, gainPeak: vol * 1.25 });
      // Sparkling stars crackle
      [0.2, 0.26, 0.31, 0.37, 0.43].forEach((d) => playCrackle(dest, vol * 1.05, d));
    }
  }

  // 10. Valley mountain breeze (Day) / Shooting star sparkle (Night)
  function playValleyOrShootingStar(dest = fxBus, night = false, vol = 0.2) {
    if (!ctx || !dest) return;
    const now = ctx.currentTime + 0.008;
    if (!night) {
      playNoiseBurst(dest, { startOffset: 0, duration: 0.42, type: 'bandpass', freqStart: 380, freqEnd: 960, q: 1.5, gainPeak: vol * 1.15 });
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(659.25, now + 0.05);
      osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.28);
      g.gain.setValueAtTime(0.0001, now + 0.05);
      g.gain.linearRampToValueAtTime(vol * 0.45, now + 0.14);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
      osc.connect(g);
      g.connect(dest);
      osc.start(now + 0.05);
      osc.stop(now + 0.44);
    } else {
      // Shimmering shooting-star celestial chime
      [1760, 2217.46, 2637.02, 3520].forEach((f, idx) => {
        const t0 = now + idx * 0.062;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, t0);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(vol * (0.75 - idx * 0.1), t0 + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.32);
        osc.connect(g);
        g.connect(dest);
        osc.start(t0);
        osc.stop(t0 + 0.34);
      });
    }
  }

  // Gentle raindrop splash accent during rainy season
  function playRaindrop(dest = master) {
    if (!ctx || !dest) return;
    const now = ctx.currentTime + 0.01;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const startF = 1100 + Math.random() * 600;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startF, now);
    osc.frequency.exponentialRampToValueAtTime(startF * 1.55, now + 0.055);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.075, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
    osc.connect(g);
    g.connect(dest);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  // Calm, sparse nature-only BG accent (never repeats harsh bells/fireworks in loop!)
  function runSceneBGAccent() {
    if (!enabled || !active || isAppHidden || !ctx || !master) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});

    if (season === 'rainy') {
      playRaindrop(master);
      return;
    }

    switch (sceneId) {
      case 'notice_invitation':
        if (Math.random() > 0.65) playTempleBell(master, 0.05);
        else if (isNight) playCricket(master, 0.045);
        else playBird(master, 0.07);
        break;
      case 'teacher_hr_leave':
        if (Math.random() > 0.65) playBambooChime(master, 0.055);
        else if (isNight) playCricket(master, 0.045);
        else playBird(master, 0.07);
        break;
      case 'meeting_minutes':
      case 'hourly_teacher_report':
        if (isNight && Math.random() > 0.55) playFrog(master, 0.05);
        else playLotusDroplets(master, 0.055);
        break;
      case 'award_ceremony':
      case 'main':
        if (isNight) {
          if (Math.random() > 0.45) playCricket(master, 0.05);
          else playCrackle(master, 0.095);
        } else {
          playBird(master, 0.075);
        }
        break;
      default:
        if (isNight) playCricket(master, 0.045);
        else playBird(master, 0.07);
        break;
    }
  }

  function scheduleFX(initialDelay) {
    clearTimeout(fxTimer);
    if (!enabled || !active || isAppHidden) {
      fxTimer = null;
      return;
    }
    // Spacious 7.5s - 13s calm nature intervals (zero ear fatigue!)
    const delay = typeof initialDelay === 'number' ? initialDelay : 7500 + Math.random() * 5500;
    fxTimer = setTimeout(() => {
      if (!enabled || !active || isAppHidden) {
        fxTimer = null;
        return;
      }
      runSceneBGAccent();
      scheduleFX();
    }, delay);
  }

  return {
    unlock() {
      unlockContextNow();
    },
    update({ isEnabled, isVisible, night, currentSeason, currentSceneId, immediate = false }) {
      const prevPlay = enabled && active;
      const nextScene = currentSceneId || sceneId || 'main';
      const modeChanged =
        isNight !== !!night ||
        season !== (currentSeason || detectCambodianSeason()) ||
        sceneId !== nextScene;
      enabled = !!isEnabled;
      active = !!isVisible;
      isNight = !!night;
      season = currentSeason || detectCambodianSeason();
      sceneId = nextScene;
      const shouldPlay = enabled && active && !isAppHidden;

      if (shouldPlay) {
        if (immediate) {
          unlockContextNow();
        } else {
          ensureInit();
        }
        syncMix();
        if (!prevPlay || immediate || modeChanged) {
          // Wait peacefully before first distant nature whisper (don't stack on top of Switch FX!)
          scheduleFX(immediate ? 5500 : 3800);
        } else if (!fxTimer) {
          scheduleFX(5000);
        }
      } else {
        clearTimeout(fxTimer);
        fxTimer = null;
        syncMix();
      }
    },
    // Plays each button's OWN signature Sound FX ONCE cleanly & gently through `fxBus`
    playSceneSwitchFX(targetSceneId, nightOverride) {
      if (!enabled || isAppHidden || (typeof document !== 'undefined' && document.hidden)) return;
      unlockContextNow();
      if (!ctx || !fxBus) return;
      const now = ctx.currentTime;
      fxBus.gain.cancelScheduledValues(now);
      fxBus.gain.setValueAtTime(0.62, now);
      const night = typeof nightOverride === 'boolean' ? nightOverride : isNight;
      const target = targetSceneId || sceneId || 'main';

      switch (target) {
        case 'hourly_teacher_report':
          playBoatPaddleSplash(fxBus, 0.2);
          break;
        case 'notice_invitation':
          playTempleBell(fxBus, 0.15);
          break;
        case 'history_profile':
          playBicycleBell(fxBus, 0.13);
          break;
        case 'teacher_hr_leave':
          playBambooChime(fxBus, 0.15);
          break;
        case 'meeting_minutes':
          playLotusDroplets(fxBus, 0.15);
          break;
        case 'school_classroom_admin':
          playSchoolBellOrClapper(fxBus, night, 0.16);
          break;
        case 'exam_application':
          playPageTurn(fxBus, 0.2);
          break;
        case 'award_ceremony':
          playCelebrationOrFirework(fxBus, night, 0.16);
          break;
        case 'admin_report':
          playValleyOrShootingStar(fxBus, night, 0.15);
          break;
        case 'main':
        default:
          if (night) {
            playCrackle(fxBus, 0.18, 0);
            playCricket(fxBus, 0.08);
          } else {
            playBird(fxBus, 0.12);
          }
          break;
      }
    },
    playTap() {
      if (!enabled || isAppHidden || (typeof document !== 'undefined' && document.hidden)) return;
      unlockContextNow();
      if (!ctx || !fxBus) return;
      const now = ctx.currentTime + 0.005;
      fxBus.gain.cancelScheduledValues(now);
      fxBus.gain.setValueAtTime(0.62, now);
      [523.25, 659.25].forEach((freq, i) => {
        const t0 = now + i * 0.048;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t0);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(i === 0 ? 0.1 : 0.075, t0 + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.12);
        osc.connect(g);
        g.connect(fxBus);
        osc.start(t0);
        osc.stop(t0 + 0.13);
      });
    },
    pause() {
      active = false;
      clearTimeout(fxTimer);
      fxTimer = null;
      syncMix();
      // Auto-suspend Web Audio context cleanly after any one-shot Switch FX finishes
      clearTimeout(suspendTimer);
      suspendTimer = setTimeout(() => {
        if (!active && ctx && ctx.state === 'running') {
          ctx.suspend().catch(() => {});
        }
      }, 1150);
    },
    dispose() {
      active = false;
      clearTimeout(fxTimer);
      fxTimer = null;
      syncMix();
      clearTimeout(suspendTimer);
      suspendTimer = setTimeout(() => {
        if (!active && ctx && ctx.state === 'running') {
          ctx.suspend().catch(() => {});
        }
      }, 1150);
    }
  };
}

export function getSharedCountrysideSoundEngine() {
  if (!sharedSoundEngine) {
    sharedSoundEngine = createCountrysideSoundEngine();
  }
  return sharedSoundEngine;
}

export function unlockCountrysideAudio() {
  try {
    getSharedCountrysideSoundEngine().unlock();
  } catch {
    // ignore
  }
}
