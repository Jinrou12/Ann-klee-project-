// Online Teacher Application Intake Engine (Supabase Realtime + BroadcastChannel + 4x6 Photo Auto-Crop)
// Strictly isolated rows in `app_state` (`teacher_apply_config_*` and `teacher_apply_sub_*`) — NEVER touches `id='current'`!
import { supabase } from './supabaseClient';
import { getLiveTodayKhmerDates, KHMER_SOLAR_MONTHS } from './khmerCalendar';
import { toKhmerDigits, toArabicDigits } from './khmerNumerals';
import { DEFAULT_SUBSCRIBERS, sendTelegramHtmlMessage } from './telegramService';

export const TEACHER_APPLY_CONFIG_PREFIX = 'teacher_apply_config_';
export const TEACHER_CERT_CONFIG_PREFIX = 'teacher_cert_config_';
export const TEACHER_LEAVE_CONFIG_PREFIX = 'teacher_leave_config_';
export const TEACHER_APPLY_SUB_PREFIX = 'teacher_apply_sub_';
const LOCAL_SUBMISSIONS_FALLBACK_KEY = 'ann_klee_teacher_online_subs_v1';
const LOCAL_CONFIG_FALLBACK_PREFIX = 'ann_klee_teacher_online_cfg_v1_';
const BROADCAST_CHANNEL_NAME = 'ann_klee_teacher_intake_v1';

export const DEFAULT_WORK_UNIT =
  'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង នៃមន្ទីរធម្មការនិងសាសនា ខេត្តកំពង់ចាម';

export function normalizeIntakeFormType(formType = 'application') {
  const t = String(formType || 'application').trim().toLowerCase();
  if (t === 'certificate' || t === 'cert') return 'certificate';
  if (t === 'leave' || t === 'tleave') return 'leave';
  return 'application';
}

export function normalizeIntakeYear(year) {
  const fallbackYear = String(new Date().getFullYear() || 2026);
  const clean = String(year ?? '').replace(/[^0-9]/g, '');
  return clean.length === 4 ? clean : fallbackYear;
}

export function getTeacherHrConfigRowId(formType = 'application', year) {
  const type = normalizeIntakeFormType(formType);
  const y = normalizeIntakeYear(year);
  if (type === 'certificate') return `${TEACHER_CERT_CONFIG_PREFIX}${y}`;
  if (type === 'leave') return `${TEACHER_LEAVE_CONFIG_PREFIX}${y}`;
  return `${TEACHER_APPLY_CONFIG_PREFIX}${y}`;
}

export function getTeacherApplyConfigRowId(year) {
  return getTeacherHrConfigRowId('application', year);
}

export function getTeacherHrReportKeyForYear(year) {
  return `teacher-hr-leave-${normalizeIntakeYear(year)}`;
}

/**
 * Detect whether current browser URL is one of the standalone public teacher online forms:
 * - `/apply/2026`  (or `/apply`)          -> `application` (3 forms: Request + CV + Contract)
 * - `/cert/2026`   (or `/certificate/...`) -> `certificate` (វិញ្ញាបនបត្ររដ្ឋបាលគ្រូ)
 * - `/dayoff/2026` (or `/dayoff`, legacy `/leave`) -> `leave` (ពាក្យសុំច្បាប់ឈប់សម្រាកគ្រូ)
 * - Backward-compatible `?apply=teacher&year=2026`
 */
export function parsePublicTeacherHrRoute() {
  if (typeof window === 'undefined') return null;
  try {
    const pathname = String(window.location.pathname || '').trim();
    const params = new URLSearchParams(window.location.search || '');
    const prefillCode = String(params.get('code') || '').trim();

    const applyMatch = pathname.match(/^\/apply(?:\/(\d{4}))?\/?$/i);
    if (applyMatch) {
      return { formType: 'application', year: normalizeIntakeYear(applyMatch[1] || params.get('year')), prefillCode };
    }

    const certMatch = pathname.match(/^\/(?:cert|certificate)(?:\/(\d{4}))?\/?$/i);
    if (certMatch) {
      return { formType: 'certificate', year: normalizeIntakeYear(certMatch[1] || params.get('year')), prefillCode };
    }

    const leaveMatch = pathname.match(/^\/(?:dayoff|leave)(?:\/(\d{4}))?\/?$/i);
    if (leaveMatch) {
      return { formType: 'leave', year: normalizeIntakeYear(leaveMatch[1] || params.get('year')), prefillCode };
    }

    const mode = String(params.get('apply') || '').trim().toLowerCase();
    if (mode === 'teacher' || mode === '1' || mode === 'hr') {
      return { formType: 'application', year: normalizeIntakeYear(params.get('year')), prefillCode };
    }
    if (mode === 'cert' || mode === 'certificate') {
      return { formType: 'certificate', year: normalizeIntakeYear(params.get('year')), prefillCode };
    }
    if (mode === 'leave' || mode === 'dayoff') {
      return { formType: 'leave', year: normalizeIntakeYear(params.get('year')), prefillCode };
    }
    return null;
  } catch {
    return null;
  }
}

export function parsePublicTeacherApplyRoute() {
  return parsePublicTeacherHrRoute();
}

export function buildPublicTeacherHrUrl(formType = 'application', year, { originOverride = '' } = {}) {
  const type = normalizeIntakeFormType(formType);
  const y = normalizeIntakeYear(year);
  const slug = type === 'certificate' ? 'cert' : type === 'leave' ? 'dayoff' : 'apply';
  const baseOrigin =
    originOverride ||
    (typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '');
  const cleanBase = String(baseOrigin || '').replace(/\/+$/, '');
  return `${cleanBase}/${slug}/${encodeURIComponent(y)}`;
}

export function buildPublicTeacherApplyUrl(year, opts = {}) {
  return buildPublicTeacherHrUrl('application', year, opts);
}

/**
 * Format Khmer DOB specifically for Administrative Certificate (`០១-កុម្ភៈ-២០០០`).
 */
export function formatCertDobFromParts(day, monthIdx1Based, yearNum) {
  const d = parseInt(String(day || ''), 10);
  const m = parseInt(String(monthIdx1Based || ''), 10);
  const y = parseInt(String(yearNum || ''), 10);
  if (!d || !m || !y || m < 1 || m > 12 || d < 1 || d > 31 || y < 1940 || y > 2020) {
    return '';
  }
  const dayPadded = String(d).padStart(2, '0');
  const monthKh = KHMER_SOLAR_MONTHS[m - 1] || String(m).padStart(2, '0');
  return `${toKhmerDigits(dayPadded)}-${monthKh}-${toKhmerDigits(y)}`;
}

/**
 * Format ISO `YYYY-MM-DD` date string into official Khmer leave date (`ថ្ងៃទី១៨ ខែធ្នូ ឆ្នាំ២០២៦`).
 */
export function formatIsoDateToKhmerOfficial(isoDateStr) {
  const m = String(isoDateStr || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return '';
  const y = parseInt(m[1], 10);
  const mo = parseInt(m[2], 10);
  const d = parseInt(m[3], 10);
  if (!y || mo < 1 || mo > 12 || d < 1 || d > 31) return '';
  const monthKh = KHMER_SOLAR_MONTHS[mo - 1] || '';
  return `ថ្ងៃទី${toKhmerDigits(String(d).padStart(2, '0'))} ខែ${monthKh} ឆ្នាំ${toKhmerDigits(y)}`;
}

/**
 * Compute inclusive calendar day count between two ISO `YYYY-MM-DD` dates in Khmer digits (`០១`, `០២`, ...).
 */
export function computeInclusiveDaysKhmer(fromIso, toIso) {
  const m1 = String(fromIso || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const m2 = String(toIso || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m1 || !m2) return '';
  const t1 = Date.UTC(parseInt(m1[1], 10), parseInt(m1[2], 10) - 1, parseInt(m1[3], 10));
  const t2 = Date.UTC(parseInt(m2[1], 10), parseInt(m2[2], 10) - 1, parseInt(m2[3], 10));
  if (Number.isNaN(t1) || Number.isNaN(t2) || t2 < t1) return '';
  const diffDays = Math.round((t2 - t1) / 86400000) + 1;
  if (diffDays <= 0 || diffDays > 366) return '';
  return toKhmerDigits(diffDays < 10 ? `0${diffDays}` : String(diffDays));
}

const KHMER_NUMBER_WORD_MAP = [
  ['ប្រាំបួន', 9],
  ['ប្រាំបី', 8],
  ['ប្រាំពីរ', 7],
  ['ប្រាំមួយ', 6],
  ['ដប់', 10],
  ['ប្រាំ', 5],
  ['បួន', 4],
  ['បី', 3],
  ['ពីរ', 2],
  ['មួយ', 1]
];

function extractKhmerNumberWord(text) {
  for (const [word, val] of KHMER_NUMBER_WORD_MAP) {
    if (text.includes(word)) return val;
  }
  return null;
}

/**
 * Parse flexible Khmer/Latin leave duration strings into a positive numeric day count.
 * Supports: "កន្លះ", "កន្លះថ្ងៃ", "១ថ្ងៃកន្លះ", "1ថ្ងៃកន្លះ", "មួយថ្ងៃកន្លះ", "០.1", "0.5", "1.5", "១.៥", "០៣", "3".
 */
export function parseLeaveDaysNumeric(rawInput) {
  const s = toArabicDigits(String(rawInput ?? ''))
    .trim()
    .replace(/(\d)\s*,\s*(\d)/g, '$1.$2')
    .replace(/\s+/g, ' ');
  if (!s) return null;

  if (s.includes('កន្លះ')) {
    const beforeHalf = s.split('កន្លះ')[0] || '';
    const numMatch = beforeHalf.match(/(\d+(?:\.\d+)?)/);
    if (numMatch) {
      const base = parseFloat(numMatch[1]);
      if (Number.isFinite(base) && base >= 0) return base + 0.5;
    }
    const wordVal = extractKhmerNumberWord(beforeHalf);
    if (wordVal !== null) return wordVal + 0.5;
    return 0.5;
  }

  const numMatch = s.match(/(\d+(?:\.\d+)?)/);
  if (numMatch) {
    const n = parseFloat(numMatch[1]);
    return Number.isFinite(n) && n > 0 ? n : null;
  }

  const wordVal = extractKhmerNumberWord(s);
  return wordVal !== null && wordVal > 0 ? wordVal : null;
}

/**
 * Compute inclusive end ISO date (`YYYY-MM-DD`) from start ISO date and flexible leave duration text.
 * - <= 1 day (e.g. កន្លះថ្ងៃ, 0.5, ០.1, ០១) -> same day (`fromIso`)
 * - 1.5 / ១ថ្ងៃកន្លះ / ០២ -> `fromIso + 1 day`
 * - 2.5 / ២ថ្ងៃកន្លះ / ០៣ -> `fromIso + 2 days`
 */
export function computeToIsoFromStartAndDays(fromIso, daysInput) {
  const m = String(fromIso || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return '';
  const numDays = parseLeaveDaysNumeric(daysInput);
  if (!numDays || numDays <= 0 || numDays > 366) return '';
  const spanCalendarDays = Math.max(1, Math.ceil(numDays));
  const endUtc =
    Date.UTC(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10)) +
    (spanCalendarDays - 1) * 86400000;
  const dt = new Date(endUtc);
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

/**
 * Normalize leave duration text for Khmer administrative display (converts ASCII digits -> Khmer digits).
 */
export function normalizeLeaveDaysDisplay(rawInput) {
  const s = String(rawInput ?? '')
    .trim()
    .replace(/\s+/g, ' ');
  if (!s) return '';
  return toKhmerDigits(s);
}

/**
 * Format leave duration with unit "ថ្ងៃ" without ever duplicating "ថ្ងៃ"
 * (e.g. "កន្លះថ្ងៃ" -> "កន្លះថ្ងៃ", "១ថ្ងៃកន្លះ" -> "១ថ្ងៃកន្លះ", "១.៥" -> "១.៥ ថ្ងៃ", "០៣" -> "០៣ ថ្ងៃ").
 */
export function formatLeaveDaysPhrase(rawInput) {
  const clean = normalizeLeaveDaysDisplay(rawInput);
  if (!clean) return '';
  return /ថ្ងៃ/.test(clean) ? clean : `${clean} ថ្ងៃ`;
}

/**
 * Format Khmer DOB (`១៥ / ឧសភា / ១៩៩៨`) and auto-calculate Khmer age (`២៨`) from numeric day/month/year.
 */
export function formatDobAndAgeFromParts(day, monthIdx1Based, yearNum) {
  const d = parseInt(String(day || ''), 10);
  const m = parseInt(String(monthIdx1Based || ''), 10);
  const y = parseInt(String(yearNum || ''), 10);
  if (!d || !m || !y || m < 1 || m > 12 || d < 1 || d > 31 || y < 1940 || y > 2020) {
    return { dob: '', age: '' };
  }
  const dayPadded = String(d).padStart(2, '0');
  const monthKh = KHMER_SOLAR_MONTHS[m - 1] || String(m).padStart(2, '0');
  const dob = `${toKhmerDigits(dayPadded)} / ${monthKh} / ${toKhmerDigits(y)}`;

  const now = new Date();
  let ageNum = now.getFullYear() - y;
  const nowMonth = now.getMonth() + 1;
  if (nowMonth < m || (nowMonth === m && now.getDate() < d)) {
    ageNum -= 1;
  }
  const age = ageNum > 0 && ageNum < 100 ? toKhmerDigits(ageNum) : '';
  return { dob, age };
}

/**
 * Compose full Khmer current address string from structured parts (omits empty segments gracefully).
 */
export function composeKhmerAddress({ village = '', commune = '', district = '', province = '' } = {}) {
  const clean = (s, prefixes = []) => {
    let t = String(s || '').trim();
    for (const p of prefixes) {
      if (t.startsWith(p)) t = t.slice(p.length).trim();
    }
    return t;
  };
  const v = clean(village, ['ភូមិ']);
  const c = clean(commune, ['ឃុំ/សង្កាត់', 'សង្កាត់', 'ឃុំ']);
  const d = clean(district, ['ស្រុក/ក្រុង', 'ក្រុង', 'ស្រុក', 'ខណ្ឌ']);
  const p = clean(province, ['ខេត្ត/រាជធានី', 'រាជធានី', 'ខេត្ត']);
  const parts = [];
  if (v) parts.push(`ភូមិ${v}`);
  if (c) parts.push(`ឃុំ/សង្កាត់${c}`);
  if (d) parts.push(`ស្រុក/ក្រុង${d}`);
  if (p) parts.push(p === 'ភ្នំពេញ' ? `រាជធានី${p}` : `ខេត្ត${p}`);
  return parts.join(' ');
}

/**
 * Process any uploaded or camera-captured portrait photo into a crisp, lightweight 4x6 portrait JPEG DataURL.
 * Exact aspect ratio matches the CV photoBox (78x96 -> 312x384px @ 4x DPI) with slight top-bias so heads are never clipped.
 */
export async function processPortraitPhoto4x6(fileOrBlob, { targetWidth = 312, targetHeight = 384, quality = 0.84 } = {}) {
  if (!fileOrBlob) {
    throw new Error('មិនមានឯកសាររូបភាពទេ');
  }

  let drawable = null;
  let srcW = 0;
  let srcH = 0;
  let cleanup = () => {};

  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(fileOrBlob, { imageOrientation: 'from-image' });
      drawable = bitmap;
      srcW = bitmap.width;
      srcH = bitmap.height;
      cleanup = () => {
        try {
          bitmap.close();
        } catch {
          // ignore
        }
      };
    } catch {
      drawable = null;
    }
  }

  if (!drawable) {
    const objectUrl = URL.createObjectURL(fileOrBlob);
    cleanup = () => URL.revokeObjectURL(objectUrl);
    drawable = await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('មិនអាចអានរូបភាពនេះបានទេ សូមជ្រើសរូប JPG/PNG ផ្សេងទៀត'));
      img.src = objectUrl;
    });
    srcW = drawable.naturalWidth || drawable.width;
    srcH = drawable.naturalHeight || drawable.height;
  }

  try {
    if (!srcW || !srcH) {
      throw new Error('ទំហំរូបភាពមិនត្រឹមត្រូវទេ');
    }
    const targetAspect = targetWidth / targetHeight;
    const srcAspect = srcW / srcH;

    let cropX = 0;
    let cropY = 0;
    let cropW = srcW;
    let cropH = srcH;

    if (srcAspect > targetAspect) {
      // Source is wider than 4x6 -> crop left/right equally
      cropW = Math.round(srcH * targetAspect);
      cropX = Math.round((srcW - cropW) / 2);
    } else if (srcAspect < targetAspect) {
      // Source is taller than 4x6 -> keep upper bias (20% from top) to preserve head/face
      cropH = Math.round(srcW / targetAspect);
      cropY = Math.round((srcH - cropH) * 0.2);
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Browser មិនគាំទ្រការបង្រួមរូបភាពទេ');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(drawable, cropX, cropY, cropW, cropH, 0, 0, targetWidth, targetHeight);

    return canvas.toDataURL('image/jpeg', quality);
  } finally {
    cleanup();
  }
}

/**
 * Capture a 4x6 portrait JPEG directly from a live HTMLVideoElement (webcam modal).
 */
export function capturePortrait4x6FromVideo(videoEl, { targetWidth = 312, targetHeight = 384, quality = 0.85, mirror = true } = {}) {
  if (!videoEl || !videoEl.videoWidth || !videoEl.videoHeight) {
    throw new Error('កាមេរ៉ាមិនទាន់រួចរាល់ទេ សូមរង់ចាំ ១ វិនាទី');
  }
  const srcW = videoEl.videoWidth;
  const srcH = videoEl.videoHeight;
  const targetAspect = targetWidth / targetHeight;
  const srcAspect = srcW / srcH;

  let cropX = 0;
  let cropY = 0;
  let cropW = srcW;
  let cropH = srcH;

  if (srcAspect > targetAspect) {
    cropW = Math.round(srcH * targetAspect);
    cropX = Math.round((srcW - cropW) / 2);
  } else if (srcAspect < targetAspect) {
    cropH = Math.round(srcW / targetAspect);
    cropY = Math.round((srcH - cropH) * 0.2);
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('មិនអាចថតរូបបានទេ');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.save();
  if (mirror) {
    ctx.translate(targetWidth, 0);
    ctx.scale(-1, 1);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(videoEl, cropX, cropY, cropW, cropH, 0, 0, targetWidth, targetHeight);
  ctx.restore();
  return canvas.toDataURL('image/jpeg', quality);
}

/**
 * Load & Save Online Intake Link Config (Open/Closed + optional short PIN) per formType & year
 */
export function getDefaultTeacherApplyConfig(year, formType = 'application') {
  return {
    formType: normalizeIntakeFormType(formType),
    year: normalizeIntakeYear(year),
    isOpen: true,
    pinCode: '',
    updatedAt: null
  };
}

function getLocalConfigKey(formType, year) {
  const type = normalizeIntakeFormType(formType);
  const y = normalizeIntakeYear(year);
  return type === 'application'
    ? `${LOCAL_CONFIG_FALLBACK_PREFIX}${y}`
    : `${LOCAL_CONFIG_FALLBACK_PREFIX}${type}_${y}`;
}

function readLocalConfigFallback(formType, year) {
  try {
    const raw = localStorage.getItem(getLocalConfigKey(formType, year));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function writeLocalConfigFallback(formType, year, cfg) {
  try {
    localStorage.setItem(getLocalConfigKey(formType, year), JSON.stringify(cfg));
  } catch {
    // ignore storage errors
  }
}

export async function fetchTeacherHrConfig(formType = 'application', year) {
  const type = normalizeIntakeFormType(formType);
  const y = normalizeIntakeYear(year);
  const fallback = { ...getDefaultTeacherApplyConfig(y, type), ...(readLocalConfigFallback(type, y) || {}) };
  if (!supabase) return fallback;
  try {
    const { data, error } = await supabase
      .from('app_state')
      .select('data, updated_at')
      .eq('id', getTeacherHrConfigRowId(type, y))
      .maybeSingle();
    if (error || !data?.data) return fallback;
    const merged = {
      ...getDefaultTeacherApplyConfig(y, type),
      ...data.data,
      formType: type,
      year: y,
      isOpen: data.data.isOpen !== false,
      pinCode: String(data.data.pinCode || '').trim(),
      updatedAt: data.data.updatedAt || data.updated_at || null
    };
    writeLocalConfigFallback(type, y, merged);
    return merged;
  } catch {
    return fallback;
  }
}

export async function saveTeacherHrConfig(formType = 'application', year, patch = {}) {
  const type = normalizeIntakeFormType(formType);
  const y = normalizeIntakeYear(year);
  const current = await fetchTeacherHrConfig(type, y);
  const nextCfg = {
    ...current,
    ...patch,
    formType: type,
    year: y,
    isOpen: patch.isOpen !== undefined ? Boolean(patch.isOpen) : current.isOpen !== false,
    pinCode: patch.pinCode !== undefined ? String(patch.pinCode || '').trim() : String(current.pinCode || '').trim(),
    updatedAt: new Date().toISOString()
  };
  writeLocalConfigFallback(type, y, nextCfg);

  if (supabase) {
    const { error } = await supabase
      .from('app_state')
      .upsert(
        {
          id: getTeacherHrConfigRowId(type, y),
          data: nextCfg,
          updated_at: nextCfg.updatedAt
        },
        { onConflict: 'id' }
      );
    if (error) {
      throw new Error(error.message || 'មិនអាចរក្សាទុកការកំណត់ Link ទៅ Cloud បានទេ');
    }
  }
  return nextCfg;
}

export async function fetchTeacherApplyConfig(year) {
  return fetchTeacherHrConfig('application', year);
}

export async function saveTeacherApplyConfig(year, patch = {}) {
  return saveTeacherHrConfig('application', year, patch);
}

/**
 * Local same-origin fallback cache + BroadcastChannel so local tests & multi-tab admin receive instant updates
 */
function readLocalSubmissionsFallback() {
  try {
    const raw = localStorage.getItem(LOCAL_SUBMISSIONS_FALLBACK_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalSubmissionFallback(entry) {
  try {
    const list = readLocalSubmissionsFallback().filter((x) => x && x.submissionId !== entry.submissionId);
    const next = [entry, ...list].slice(0, 60);
    localStorage.setItem(LOCAL_SUBMISSIONS_FALLBACK_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
}

function markLocalSubmissionDeleted(submissionId) {
  try {
    const list = readLocalSubmissionsFallback().filter((x) => x && x.submissionId !== submissionId);
    localStorage.setItem(LOCAL_SUBMISSIONS_FALLBACK_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

function broadcastIntakeEvent(payload) {
  if (typeof BroadcastChannel === 'undefined') return;
  try {
    const ch = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
    ch.postMessage(payload);
    ch.close();
  } catch {
    // ignore
  }
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Non-blocking Telegram alert to school admins whenever a teacher submits any online HR form.
 */
async function notifyAdminsOnTelegram(record, year, formType = 'application', { isUpdate = false } = {}) {
  try {
    const type = normalizeIntakeFormType(formType);
    const recipients = DEFAULT_SUBSCRIBERS.slice(0, 3);
    const nowTime = new Date().toLocaleString('km-KH', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });

    let lines = [];
    if (type === 'certificate') {
      lines = [
        '📜 <b>មានសំណើសុំលិខិតបញ្ជាក់រដ្ឋបាលគ្រូថ្មី (Online)</b>',
        '🏫 <b>ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង</b>',
        `👤 ឈ្មោះ៖ <b>${escapeHtml(record.nameKh || '—')}</b>${record.nameLatin ? ` (${escapeHtml(record.nameLatin)})` : ''}`,
        `⚧ ភេទ៖ ${escapeHtml(record.gender || '—')} • ថ្ងៃកំណើត៖ ${escapeHtml(record.dob || '—')}`,
        `💼 មុខតំណែង៖ ${escapeHtml(record.position || '—')}`,
        `📄 ស្ថានភាព៖ <b>រត់ចូលក្រដាសលិខិតបញ្ជាក់ស្វ័យប្រវត្តិ (ឆ្នាំ ${escapeHtml(toKhmerDigits(year))})</b>`,
        `🕒 ម៉ោងស្នើសុំ៖ ${escapeHtml(nowTime)}`
      ];
    } else if (type === 'leave') {
      const leaveDaysPhrase = formatLeaveDaysPhrase(record.daysCount) || '—';
      lines = [
        '🗓️ <b>មានពាក្យសុំច្បាប់ឈប់សម្រាកគ្រូថ្មី (Online)</b>',
        '🏫 <b>ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង</b>',
        `👤 គ្រូសុំច្បាប់៖ <b>${escapeHtml(record.teacherName || '—')}</b> (${escapeHtml(record.gender || '—')})`,
        `📚 ថ្នាក់/មុខវិជ្ជា៖ ${escapeHtml(record.subjectOrClass || '—')}`,
        `⏳ រយៈពេល៖ <b>${escapeHtml(leaveDaysPhrase)}</b> (${escapeHtml(record.fromDate || '—')} → ${escapeHtml(record.toDate || '—')})`,
        `📝 មូលហេតុ៖ ${escapeHtml(record.reason || '—')}`,
        ...(record.phone ? [`📞 ទូរស័ព្ទ៖ <code>${escapeHtml(record.phone)}</code>`] : []),
        `📄 ស្ថានភាព៖ <b>រត់ចូលក្រដាសពាក្យសុំច្បាប់គ្រូស្វ័យប្រវត្តិ (ឆ្នាំ ${escapeHtml(toKhmerDigits(year))})</b>`,
        `🕒 ម៉ោងដាក់ពាក្យ៖ ${escapeHtml(nowTime)}`
      ];
    } else {
      lines = [
        isUpdate
          ? '✏️ <b>បានកែសម្រួលពាក្យសុំបម្រើការងារ Online</b>'
          : '📥 <b>មានពាក្យសុំបម្រើការងារថ្មី (Online)</b>',
        '🏫 <b>ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង</b>',
        `👤 ឈ្មោះ៖ <b>${escapeHtml(record.nameKh || '—')}</b>${record.nameLatin ? ` (${escapeHtml(record.nameLatin)})` : ''}`,
        ...(record.roleType ? [`💼 មុខតំណែង៖ <b>${escapeHtml(record.roleType)}</b>`] : []),
        `⚧ ភេទ៖ ${escapeHtml(record.gender || '—')} • អាយុ៖ ${escapeHtml(record.age || '—')}`,
        `🎓 កម្រិតវប្បធម៌៖ ${escapeHtml(record.education || '—')}`,
        `📞 ទូរស័ព្ទ៖ <code>${escapeHtml(record.phone || '—')}</code>`,
        `🖼 រូបថត ៤×៦៖ ${record.photoDataUrl ? '✅ បានភ្ជាប់រួច' : '— មិនបានភ្ជាប់'}`,
        `📄 ស្ថានភាព៖ <b>រត់ចូលក្រដាសទាំង ៣ ស្វ័យប្រវត្តិ (ឆ្នាំ ${escapeHtml(toKhmerDigits(year))})</b>`,
        `🕒 ម៉ោងដាក់ពាក្យ៖ ${escapeHtml(nowTime)}`
      ];
    }

    const text = lines.join('\n');

    await sendTelegramHtmlMessage(recipients, text);
  } catch {
    // Never block applicant submission if Telegram is unavailable
  }
}

async function persistOnlineHrSubmission({ submissionId, formType, year, record, isUpdate = false }) {
  const nowIso = new Date().toISOString();
  const payload = {
    submissionId,
    formType: normalizeIntakeFormType(formType),
    year: normalizeIntakeYear(year),
    submittedAt: record.submittedAt || nowIso,
    updatedAt: record.updatedAt || nowIso,
    isUpdate: Boolean(isUpdate),
    deleted: false,
    record
  };

  let savedToCloud = false;
  if (supabase) {
    const { error } = await supabase.from('app_state').upsert(
      {
        id: submissionId,
        data: payload,
        updated_at: payload.updatedAt
      },
      { onConflict: 'id' }
    );
    if (error) {
      throw new Error(`មិនអាចបញ្ជូនព័ត៌មានទៅប្រព័ន្ធ Cloud បានទេ (${error.message})`);
    }
    savedToCloud = true;
  }

  saveLocalSubmissionFallback(payload);
  broadcastIntakeEvent({ type: 'new_submission', payload });

  notifyAdminsOnTelegram(record, payload.year, payload.formType, { isUpdate }).catch(() => {});

  return { submissionId, formType: payload.formType, record, savedToCloud, isUpdate: Boolean(isUpdate) };
}

/**
 * 1. Submit Online Teacher Employment Application (shared across Request + CV + Contract)
 */
export async function submitOnlineTeacherApplication(
  formInput,
  { year, existingSubmissionId = '', existingRecordId = '' } = {}
) {
  const y = normalizeIntakeYear(year);
  const yKh = toKhmerDigits(y);
  const now = new Date();
  const nowIso = now.toISOString();
  const liveDates = getLiveTodayKhmerDates(now, { useKhmerNumerals: true });
  const rand = Math.random().toString(36).slice(2, 7);
  const isUpdate = Boolean(existingSubmissionId);
  const submissionId = existingSubmissionId || `${TEACHER_APPLY_SUB_PREFIX}${y}_${now.getTime()}_${rand}`;

  const cleanStr = (v) => String(v ?? '').trim();
  const record = {
    id: existingRecordId || `app-online-${now.getTime()}-${rand}`,
    onlineSubmissionId: submissionId,
    submittedVia: 'online',
    submittedAt: formInput.submittedAt || nowIso,
    updatedAt: nowIso,
    yearText: yKh,
    roleType: cleanStr(formInput.roleType || formInput.position),
    nameKh: cleanStr(formInput.nameKh),
    nameLatin: cleanStr(formInput.nameLatin).toUpperCase(),
    gender: cleanStr(formInput.gender),
    age: cleanStr(formInput.age),
    nationality: cleanStr(formInput.nationality) || 'ខ្មែរ',
    dob: cleanStr(formInput.dob),
    birthVillage: cleanStr(formInput.birthVillage),
    birthCommune: cleanStr(formInput.birthCommune),
    birthDistrict: cleanStr(formInput.birthDistrict),
    birthProvince: cleanStr(formInput.birthProvince),
    currentAddress: cleanStr(formInput.currentAddress),
    education: cleanStr(formInput.education),
    idCardNo: cleanStr(formInput.idCardNo),
    phone: cleanStr(formInput.phone),
    email: cleanStr(formInput.email),
    staffStatus: cleanStr(formInput.staffStatus) || 'ថ្មី',
    workUnit: cleanStr(formInput.workUnit) || DEFAULT_WORK_UNIT,
    lunarDate: liveDates.lunarDateText,
    solarDate: liveDates.solarDateMake,
    directorLunarDate: '',
    directorSolarDate: '',
    photoDataUrl:
      typeof formInput.photoDataUrl === 'string' &&
      (formInput.photoDataUrl.startsWith('https://') ||
        formInput.photoDataUrl.startsWith('http://') ||
        formInput.photoDataUrl.startsWith('data:image/'))
        ? formInput.photoDataUrl
        : ''
  };

  return persistOnlineHrSubmission({ submissionId, formType: 'application', year: y, record, isUpdate });
}

/**
 * 2. Submit Online Teacher Administrative Certificate Request (វិញ្ញាបនបត្ររដ្ឋបាលគ្រូ)
 */
export async function submitOnlineTeacherCertificate(
  formInput,
  { year, existingSubmissionId = '', existingRecordId = '' } = {}
) {
  const y = normalizeIntakeYear(year);
  const now = new Date();
  const nowIso = now.toISOString();
  const liveDates = getLiveTodayKhmerDates(now, { useKhmerNumerals: true });
  const rand = Math.random().toString(36).slice(2, 7);
  const isUpdate = Boolean(existingSubmissionId);
  const submissionId = existingSubmissionId || `${TEACHER_APPLY_SUB_PREFIX}${y}_cert_${now.getTime()}_${rand}`;

  const cleanStr = (v) => String(v ?? '').trim();
  const pos = cleanStr(formInput.position) || 'គ្រូបង្រៀនកិច្ចសន្យា';
  const record = {
    id: existingRecordId || `cert-online-${now.getTime()}-${rand}`,
    onlineSubmissionId: submissionId,
    submittedVia: 'online',
    submittedAt: formInput.submittedAt || nowIso,
    updatedAt: nowIso,
    ministryLine: 'មន្ទីរធម្មការនិងសាសនាខេត្តកំពង់ចាម',
    schoolLine: 'ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង',
    districtLine: 'ក្រុងកំពង់ចាម',
    docNoLine: '', // Reserved for school admin official numbering
    certifierLine: 'នាយកសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម',
    nameKh: cleanStr(formInput.nameKh),
    nameLatin: cleanStr(formInput.nameLatin).toUpperCase(),
    gender: cleanStr(formInput.gender),
    dob: cleanStr(formInput.dob),
    birthPlace: cleanStr(formInput.birthPlace),
    currentAddress: cleanStr(formInput.currentAddress),
    position: pos,
    workUnitLine1: 'នៅសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម',
    workUnitLine2: 'នៃមន្ទីរធម្មការនិងសាសនា ខេត្តកំពង់ចាម',
    confirmParagraph: `ពិតជា${pos}របស់មន្ទីរធម្មការនិងសាសនា ខេត្តកំពង់ចាម ពិតប្រាកដមែន។`,
    usageParagraph: 'វិញ្ញាបនបត្ររដ្ឋបាលនេះត្រូវបានចេញជូនសាមីខ្លួនដើម្បីយកទៅប្រើប្រាស់ជាផ្លូវការតាមដែលអាចប្រើបាន។',
    validityParagraph: 'លិខិតបញ្ជាក់នេះមានសុពលភាពរយៈពេល ៣ខែ គិតចាប់ពីថ្ងៃចុះហត្ថលេខានេះតទៅ៕',
    lunarDate: liveDates.lunarDateText,
    solarDate: liveDates.solarDatePlace,
    signerTitle: 'នាយកសាលា'
  };

  return persistOnlineHrSubmission({ submissionId, formType: 'certificate', year: y, record, isUpdate });
}

/**
 * 3. Submit Online Teacher Leave Request (ពាក្យសុំច្បាប់ឈប់សម្រាកគ្រូ)
 */
export async function submitOnlineTeacherLeave(
  formInput,
  { year, existingSubmissionId = '', existingRecordId = '' } = {}
) {
  const y = normalizeIntakeYear(year);
  const now = new Date();
  const nowIso = now.toISOString();
  const liveDates = getLiveTodayKhmerDates(now, { useKhmerNumerals: true });
  const rand = Math.random().toString(36).slice(2, 7);
  const isUpdate = Boolean(existingSubmissionId);
  const submissionId = existingSubmissionId || `${TEACHER_APPLY_SUB_PREFIX}${y}_leave_${now.getTime()}_${rand}`;

  const cleanStr = (v) => String(v ?? '').trim();
  const record = {
    id: existingRecordId || `tleave-online-${now.getTime()}-${rand}`,
    onlineSubmissionId: submissionId,
    submittedVia: 'online',
    submittedAt: formInput.submittedAt || nowIso,
    updatedAt: nowIso,
    ministryLine: 'មន្ទីរធម្មការ និងសាសនាខេត្តកំពង់ចាម',
    schoolLine: 'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង',
    districtLine: 'ក្រុងកំពង់ចាម',
    teacherName: cleanStr(formInput.teacherName),
    gender: cleanStr(formInput.gender),
    position: cleanStr(formInput.position) || 'គ្រូបង្រៀនក្របខណ្ឌ',
    subjectOrClass: cleanStr(formInput.subjectOrClass),
    phone: cleanStr(formInput.phone),
    daysCount: cleanStr(formInput.daysCount),
    fromDate: cleanStr(formInput.fromDate),
    toDate: cleanStr(formInput.toDate),
    reason: cleanStr(formInput.reason),
    approvedDaysText: '', // Reserved for Principal/Director approval
    lunarDate: liveDates.lunarDateText,
    solarDate: liveDates.solarDatePlace
  };

  return persistOnlineHrSubmission({ submissionId, formType: 'leave', year: y, record, isUpdate });
}

/**
 * Fetch all active online teacher submissions from Supabase (plus local same-origin fallback).
 */
export async function fetchOnlineTeacherSubmissions(year = null) {
  const localItems = readLocalSubmissionsFallback().filter((item) => {
    if (!item || item.deleted || !item.record) return false;
    if (year && normalizeIntakeYear(item.year) !== normalizeIntakeYear(year)) return false;
    return true;
  });

  if (!supabase) {
    return localItems.sort((a, b) => new Date(b.submittedAt || 0) - new Date(a.submittedAt || 0));
  }

  try {
    const pattern = year
      ? `${TEACHER_APPLY_SUB_PREFIX}${normalizeIntakeYear(year)}_%`
      : `${TEACHER_APPLY_SUB_PREFIX}%`;
    const { data, error } = await supabase
      .from('app_state')
      .select('id, data, updated_at')
      .like('id', pattern)
      .order('updated_at', { ascending: false })
      .limit(100);

    if (error || !Array.isArray(data)) {
      return localItems;
    }

    const byId = new Map();
    data.forEach((row) => {
      const p = row?.data;
      if (!p || p.deleted || !p.record) return;
      const subId = p.submissionId || row.id;
      const inferredType = p.formType
        ? normalizeIntakeFormType(p.formType)
        : subId.includes('_cert_')
          ? 'certificate'
          : subId.includes('_leave_')
            ? 'leave'
            : 'application';
      byId.set(subId, {
        ...p,
        formType: inferredType,
        submissionId: subId,
        year: normalizeIntakeYear(p.year || subId.slice(TEACHER_APPLY_SUB_PREFIX.length, TEACHER_APPLY_SUB_PREFIX.length + 4)),
        submittedAt: p.submittedAt || row.updated_at || null,
        updatedAt: p.updatedAt || row.updated_at || p.submittedAt || null
      });
    });

    // Include local same-origin items if cloud hasn't echoed yet (unless explicitly marked deleted in cloud)
    const deletedCloudIds = new Set(
      data.filter((row) => row?.data?.deleted).map((row) => row.data?.submissionId || row.id)
    );
    localItems.forEach((item) => {
      if (!byId.has(item.submissionId) && !deletedCloudIds.has(item.submissionId)) {
        byId.set(item.submissionId, item);
      }
    });

    return Array.from(byId.values()).sort(
      (a, b) => new Date(b.submittedAt || 0) - new Date(a.submittedAt || 0)
    );
  } catch {
    return localItems;
  }
}

/**
 * Mark/remove an online submission row when admin deletes that paper in the app so it never re-imports.
 */
export async function deleteOnlineTeacherSubmission(submissionId) {
  if (!submissionId) return;
  markLocalSubmissionDeleted(submissionId);
  if (!supabase) return;
  try {
    const { error: delErr } = await supabase.from('app_state').delete().eq('id', submissionId);
    if (delErr) {
      // Fallback soft-delete tombstone if RLS blocks DELETE
      await supabase.from('app_state').upsert(
        {
          id: submissionId,
          data: { submissionId, deleted: true, deletedAt: new Date().toISOString() },
          updated_at: new Date().toISOString()
        },
        { onConflict: 'id' }
      );
    }
  } catch {
    // Dismissed list in teacher-hr-leave-YYYY still prevents re-import
  }
}

/**
 * Subscribe in real time to new online teacher submissions (Supabase Realtime + BroadcastChannel).
 */
export function subscribeToOnlineTeacherSubmissions(onSubmission) {
  if (typeof onSubmission !== 'function') return () => {};
  const cleanups = [];

  if (supabase) {
    try {
      const channel = supabase
        .channel(`public:teacher_intake_${Math.random().toString(36).slice(2, 7)}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'app_state' },
          (change) => {
            const row = change?.new;
            if (!row || typeof row.id !== 'string' || !row.id.startsWith(TEACHER_APPLY_SUB_PREFIX)) return;
            const p = row.data;
            if (!p || p.deleted || !p.record) return;
            const subId = p.submissionId || row.id;
            const inferredType = p.formType
              ? normalizeIntakeFormType(p.formType)
              : subId.includes('_cert_')
                ? 'certificate'
                : subId.includes('_leave_')
                  ? 'leave'
                  : 'application';
            onSubmission({
              ...p,
              formType: inferredType,
              submissionId: subId,
              year: normalizeIntakeYear(
                p.year || subId.slice(TEACHER_APPLY_SUB_PREFIX.length, TEACHER_APPLY_SUB_PREFIX.length + 4)
              ),
              submittedAt: p.submittedAt || row.updated_at || new Date().toISOString(),
              updatedAt: p.updatedAt || row.updated_at || p.submittedAt || new Date().toISOString()
            });
          }
        )
        .subscribe();
      cleanups.push(() => {
        try {
          supabase.removeChannel(channel);
        } catch {
          // ignore
        }
      });
    } catch {
      // ignore
    }
  }

  if (typeof BroadcastChannel !== 'undefined') {
    try {
      const bc = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
      bc.onmessage = (ev) => {
        if (ev?.data?.type === 'new_submission' && ev.data.payload?.record) {
          onSubmission(ev.data.payload);
        }
      };
      cleanups.push(() => {
        try {
          bc.close();
        } catch {
          // ignore
        }
      });
    } catch {
      // ignore
    }
  }

  return () => {
    cleanups.forEach((fn) => fn());
  };
}
