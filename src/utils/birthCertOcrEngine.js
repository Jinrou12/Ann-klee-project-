// Isolated Cambodian Birth Certificate OCR Engine (សំបុត្រកំណើត / សំបុត្របញ្ជាក់កំណើត / សេចក្ដីចម្លង)
// Strictly follows "One Door -> Isolated Rooms" architecture:
// - Reuses transport/resilience/rotation from `ocrCore.js` & `ocrService.js`
// - Zero Leave-Slip or Finance-Receipt prompt rules live here

import {
  callGeminiJsonWithResilience,
  formatKhmerScanError,
  loadImageElement,
  rotateImageDataUrl,
  makeRotatedThumbBase64
} from './ocrCore';
import { getStoredApiKey } from './storage';
import { setScanInProgress } from './geminiKeyMonitor';
import { toArabicDigits } from './khmerNumerals';
import {
  sanitizePortraitPhotoBox,
  extractAutoPortrait4x6FromEnrollDoc,
  loadCorsSafeImage
} from './portraitCropUtils';

// Dedicated model routing for Cambodian Birth Cert + Enrollment Form OCR:
// - Main & orientation OCR strictly prefer full Flash models (never downgrades
//   to Flash-Lite unless every full Flash model is unavailable).
const STUDENT_DOC_QUALITY_MODELS = [
  'gemini-3-flash-preview',
  'gemini-3.5-flash',
  'gemini-3.6-flash',
  'gemini-3.7-flash',
  'gemini-3.8-flash'
];

const STUDENT_DOC_EMERGENCY_LITE_MODELS = ['gemini-3.5-flash-lite'];

const KHMER_MONTH_TO_NUM = {
  'មករា': '01',
  'កុម្ភៈ': '02',
  'កុម្ភះ': '02',
  'មីនា': '03',
  'មិនា': '03',
  'មេសា': '04',
  'ឧសភា': '05',
  'មិថុនា': '06',
  'កក្កដា': '07',
  'សីហា': '08',
  'កញ្ញា': '09',
  'តុលា': '10',
  'វិច្ឆិកា': '11',
  'វិច្ឆការ': '11',
  'ធ្នូ': '12'
};

function cleanText(raw = '') {
  return String(raw ?? '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Calibrated fallback crop zones [ymin, xmin, ymax, xmax] (0..1000) for standard
 * Cambodian Birth Certificates (both plain B&W and decorative-border official forms)
 * and Hun Neng Enrollment Forms — used whenever AI scan errors or omits a coordinate.
 */
export const BIRTH_CERT_TEMPLATE_BOXES = {
  name: [212, 375, 334, 888],
  nameLatin: [296, 375, 394, 888],
  dob: [392, 375, 478, 945],
  birthplace: [440, 370, 558, 968],
  fatherName: [530, 355, 632, 702],
  fatherAddress: [692, 350, 842, 702],
  motherName: [530, 655, 632, 970],
  motherAddress: [692, 655, 842, 970]
};

/**
 * Fallback crop zones for Landscape (horizontal / ផ្ដេក) Cambodian Birth Certificates
 * where naturalWidth > naturalHeight * 1.05.
 */
export const BIRTH_CERT_LANDSCAPE_TEMPLATE_BOXES = {
  name: [230, 275, 370, 865],
  nameLatin: [328, 275, 434, 865],
  dob: [422, 275, 520, 935],
  birthplace: [488, 270, 608, 965],
  fatherName: [570, 260, 675, 638],
  fatherAddress: [718, 255, 875, 638],
  motherName: [570, 612, 675, 968],
  motherAddress: [718, 612, 875, 968]
};

export const ENROLL_FORM_TEMPLATE_BOXES = {
  name: [234, 88, 286, 638],
  nameLatin: [234, 512, 286, 956],
  dob: [268, 198, 318, 748],
  birthplace: [274, 24, 348, 958],
  temple: [326, 170, 378, 948],
  monkDocNo: [386, 255, 436, 956],
  guardianPhone: [442, 24, 492, 956],
  abbotPhone: [468, 24, 518, 956],
  phones: [442, 24, 518, 956]
};

/**
 * Maps any editable profile field key in BirthCertificateScanPanel to the exact
 * proof strip zone key(s) on `birth` (សំបុត្រកំណើត) and/or `enroll` (ពាក្យសុំចូលរៀន).
 */
export function getFieldProofMapping(fieldKey) {
  switch (fieldKey) {
    case 'name':
      return { label: 'គោត្តនាម-នាម', birthZone: 'name', enrollZone: 'name' };
    case 'nameLatin':
      return { label: 'អក្សរឡាតាំង', birthZone: 'nameLatin', enrollZone: 'nameLatin' };
    case 'dob':
    case 'age':
      return { label: 'ថ្ងៃខែឆ្នាំកំណើត', birthZone: 'dob', enrollZone: 'dob' };
    case 'village':
    case 'commune':
    case 'district':
    case 'province':
      return { label: 'ទីកំណើត សិស្ស', birthZone: 'birthplace', enrollZone: 'birthplace' };
    case 'vassa':
    case 'templeName':
      return { label: 'វស្សា & វត្តបួស', birthZone: null, enrollZone: 'temple' };
    case 'monkDocNo':
      return { label: 'សង្ឃដីកា / ឆាយា', birthZone: null, enrollZone: 'monkDocNo' };
    case 'guardianPhone':
      return { label: 'ទូរសព្ទអាណាព្យាបាល', birthZone: null, enrollZone: 'guardianPhone', enrollFallbackZone: 'phones' };
    case 'secondaryPhone':
      return { label: 'ទូរសព្ទចៅអធិការ', birthZone: null, enrollZone: 'abbotPhone', enrollFallbackZone: 'phones' };
    case 'fatherName':
      return { label: 'ឈ្មោះឪពុក', birthZone: 'fatherName', enrollZone: null };
    case 'fatherVillage':
    case 'fatherCommune':
    case 'fatherDistrict':
    case 'fatherProvince':
      return { label: 'ទីកំណើត ឪពុក', birthZone: 'fatherAddress', enrollZone: null };
    case 'motherName':
      return { label: 'ឈ្មោះម្ដាយ', birthZone: 'motherName', enrollZone: null };
    case 'motherVillage':
    case 'motherCommune':
    case 'motherDistrict':
    case 'motherProvince':
      return { label: 'ទីកំណើត ម្ដាយ', birthZone: 'motherAddress', enrollZone: null };
    default:
      return null;
  }
}

/**
 * Strictly validate and pad a Gemini [ymin, xmin, ymax, xmax] (0..1000) box.
 * Returns null if malformed, too tiny, or unreasonably tall (so template fallback takes over cleanly).
 */
export function sanitizeNormalizedBox(rawBox, { padY = 20, padX = 20 } = {}) {
  if (!Array.isArray(rawBox) || rawBox.length !== 4) return null;
  const nums = rawBox.map((v) => Number(v));
  if (nums.some((n) => !Number.isFinite(n))) return null;
  let [y0, x0, y1, x1] = nums;
  if (y1 < y0) [y0, y1] = [y1, y0];
  if (x1 < x0) [x0, x1] = [x1, x0];
  if (y0 < 0 || x0 < 0 || y1 > 1005 || x1 > 1005) return null;
  const h = y1 - y0;
  const w = x1 - x0;
  if (h < 14 || w < 45 || h > 360) return null;
  return [
    Math.max(0, Math.round(y0 - padY)),
    Math.max(0, Math.round(x0 - padX)),
    Math.min(1000, Math.round(y1 + padY)),
    Math.min(1000, Math.round(x1 + padX))
  ];
}

const MULTILINE_ZONE_KEYS = new Set(['birthplace', 'fatherAddress', 'motherAddress', 'phones']);
const SINGLE_LINE_ENROLL_KEYS = new Set(['name', 'nameLatin', 'dob', 'temple', 'monkDocNo', 'guardianPhone', 'abbotPhone']);

function sanitizeZoneMap(rawMap, allowedKeys, { role = 'birth' } = {}) {
  if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) return {};
  const out = {};
  for (const key of allowedKeys) {
    let raw = rawMap[key];
    // Top-line anchor guard: if AI accidentally grabbed multi-line address/doc rows underneath a
    // single-line enrollment field (e.g. `temple` grabbing temple address + monkDocNo), keep ONLY the top line!
    if (role === 'enroll' && SINGLE_LINE_ENROLL_KEYS.has(key) && Array.isArray(raw) && raw.length === 4) {
      const nums = raw.map((v) => Number(v));
      if (nums.every((n) => Number.isFinite(n))) {
        let [ry0, rx0, ry1, rx1] = nums;
        if (ry1 < ry0) [ry0, ry1] = [ry1, ry0];
        if (rx1 < rx0) [rx0, rx1] = [rx1, rx0];
        if (ry1 - ry0 > 74) {
          raw = [ry0, rx0, ry0 + 52, rx1];
        }
      }
    }

    const padY = MULTILINE_ZONE_KEYS.has(key) ? 28 : 18;
    const padX = key === 'temple' ? 36 : MULTILINE_ZONE_KEYS.has(key) ? 18 : 20;
    const clean = sanitizeNormalizedBox(raw, { padY, padX });
    if (!clean) continue;

    // Column guard for Birth Certificate Father vs Mother cells so one parent never bleeds across both columns
    if (role === 'birth') {
      if ((key === 'fatherName' || key === 'fatherAddress') && clean[1] < 540 && clean[3] > 780) {
        clean[3] = 708;
      } else if ((key === 'motherName' || key === 'motherAddress') && clean[3] > 720 && clean[1] < 480) {
        clean[1] = 625;
      }
    }
    out[key] = clean;
  }
  return out;
}

const BIRTH_BOX_KEYS = ['name', 'nameLatin', 'dob', 'birthplace', 'fatherName', 'fatherAddress', 'motherName', 'motherAddress'];
const ENROLL_BOX_KEYS = ['name', 'nameLatin', 'dob', 'birthplace', 'temple', 'monkDocNo', 'guardianPhone', 'abbotPhone', 'phones'];

export function sanitizeFieldBoxes(rawFieldBoxes, { defaultRole = 'birth', swappedOrder = false } = {}) {
  if (!rawFieldBoxes || typeof rawFieldBoxes !== 'object') {
    return { birth: {}, enroll: {} };
  }
  const hasNested =
    (rawFieldBoxes.birth && typeof rawFieldBoxes.birth === 'object') ||
    (rawFieldBoxes.enroll && typeof rawFieldBoxes.enroll === 'object');

  if (hasNested) {
    const rawBirth = swappedOrder ? rawFieldBoxes.enroll : rawFieldBoxes.birth;
    const rawEnroll = swappedOrder ? rawFieldBoxes.birth : rawFieldBoxes.enroll;
    return {
      birth: sanitizeZoneMap(rawBirth, BIRTH_BOX_KEYS, { role: 'birth' }),
      enroll: sanitizeZoneMap(rawEnroll, ENROLL_BOX_KEYS, { role: 'enroll' })
    };
  }

  // Flat fallback if model returned { name: [...], dob: [...] } directly on a single-sheet scan
  if (defaultRole === 'enroll') {
    return { birth: {}, enroll: sanitizeZoneMap(rawFieldBoxes, ENROLL_BOX_KEYS, { role: 'enroll' }) };
  }
  return { birth: sanitizeZoneMap(rawFieldBoxes, BIRTH_BOX_KEYS, { role: 'birth' }), enroll: {} };
}

function stripAdminPrefix(raw = '', type = 'village') {
  let s = cleanText(raw).replace(/^[:៖\-–—.,\s]+/, '').trim();
  if (!s || /^[-–—.…_]+$/.test(s)) return '';

  const patterns = {
    village: /^(ភូមិ|ភ\.?)\s*[:៖]?\s*/i,
    commune: /^(ឃុំ\s*\/\s*សង្កាត់|សង្កាត់\s*\/\s*ឃុំ|សង្កាត់|ឃុំ|ឃ\.?|ស\.?)\s*[:៖]?\s*/i,
    district: /^(ស្រុក\s*\/\s*ខណ្ឌ|ក្រុង\s*\/\s*ស្រុក|ស្រុក\s*\/\s*ក្រុង|ស្រុក|ក្រុង|ខណ្ឌ)\s*[:៖]?\s*/i,
    province: /^(រាជធានី\s*\/\s*ខេត្ត|ខេត្ត\s*\/\s*រាជធានី|រាជធានី|ខេត្ត)\s*[:៖]?\s*/i
  };

  const re = patterns[type];
  if (re) {
    s = s.replace(re, '').trim();
  }
  return s.replace(/^[:៖\-–—.,\s]+/, '').trim();
}

export function normalizeBirthCertDob(rawDob = '') {
  const s = toArabicDigits(cleanText(rawDob));
  if (!s) return '';

  // 1. Direct DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY
  const dmy = s.match(/(\d{1,2})\s*[/\-.]\s*(\d{1,2})\s*[/\-.]\s*(\d{4})/);
  if (dmy) {
    const dd = dmy[1].padStart(2, '0');
    const mm = dmy[2].padStart(2, '0');
    const yyyy = dmy[3];
    return `${dd}/${mm}/${yyyy}`;
  }

  // 2. ISO YYYY-MM-DD
  const ymd = s.match(/(\d{4})\s*[/\-.]\s*(\d{1,2})\s*[/\-.]\s*(\d{1,2})/);
  if (ymd) {
    const yyyy = ymd[1];
    const mm = ymd[2].padStart(2, '0');
    const dd = ymd[3].padStart(2, '0');
    return `${dd}/${mm}/${yyyy}`;
  }

  // 3. Khmer text month format e.g. "ថ្ងៃទី 09 ខែ កក្កដា ឆ្នាំ 2014"
  for (const [khMonth, mm] of Object.entries(KHMER_MONTH_TO_NUM)) {
    if (s.includes(khMonth)) {
      const nums = s.match(/\d+/g) || [];
      const year = nums.find((n) => n.length === 4) || '';
      const day = nums.find((n) => n.length <= 2 && Number(n) >= 1 && Number(n) <= 31) || '';
      if (day && year) {
        return `${day.padStart(2, '0')}/${mm}/${year}`;
      }
      if (year) {
        return `01/${mm}/${year}`;
      }
    }
  }

  // 4. Bare 4-digit year fallback
  const onlyYear = s.match(/\b(19\d{2}|20\d{2})\b/);
  if (onlyYear) return onlyYear[1];

  return s;
}

export function calculateAgeFromDob(dobStr = '', referenceYear = 2026) {
  const refY = parseInt(toArabicDigits(String(referenceYear || '2026')), 10) || new Date().getFullYear();
  const s = toArabicDigits(String(dobStr || ''));
  const m = s.match(/\b(19\d{2}|20\d{2})\b/);
  if (!m) return '';
  const birthY = parseInt(m[1], 10);
  const diff = refY - birthY;
  if (diff >= 1 && diff <= 80) return String(diff);
  return '';
}

export function normalizeGuardianPhone(raw = '') {
  const digits = toArabicDigits(String(raw || '')).replace(/[^0-9]/g, '');
  if (!digits) return '';
  if (digits.startsWith('855') && digits.length >= 11 && digits.length <= 12) {
    return `0${digits.slice(3)}`;
  }
  if (/^[1-9]\d{7,9}$/.test(digits)) {
    return `0${digits}`;
  }
  return digits;
}

export function normalizeBirthCertGender(rawGender = '', { monkMaleDefault = true } = {}) {
  const s = cleanText(rawGender).toLowerCase();
  if (!s) return monkMaleDefault ? 'បព្វជិត' : 'ប្រុស';
  if (s.includes('ស្រី') || s === 'f' || s === 'female') return 'ស្រី';
  if (s.includes('បព្វជិត') || s.includes('សង្ឃ') || s.includes('monk')) return 'បព្វជិត';
  if (s.includes('ប្រុស') || s === 'm' || s === 'male') {
    return monkMaleDefault ? 'បព្វជិត' : 'ប្រុស';
  }
  return monkMaleDefault ? 'បព្វជិត' : 'ប្រុស';
}

function buildStudentFullName(familyName = '', givenName = '', fullName = '') {
  const fam = cleanText(familyName);
  const giv = cleanText(givenName);
  const full = cleanText(fullName);

  if (fam && giv) {
    if (giv === fam) return full || fam;
    if (giv.startsWith(`${fam} `)) return giv;
    return `${fam} ${giv}`;
  }
  if (full) return full;
  return fam || giv || '';
}

/**
 * High-detail document image preparation (keeps small Khmer subscripts & digits crisp on A4 scans).
 */
async function prepareHighDetailDocImage(dataUrl, maxLongEdge = 1600, quality = 0.84) {
  const img = await loadImageElement(dataUrl);
  if (!img) {
    const base64 = dataUrl ? dataUrl.split(',')[1] || '' : '';
    return { base64, dataUrl, mimeType: 'image/jpeg' };
  }

  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const longEdge = Math.max(w, h);
  const ratio = longEdge > maxLongEdge ? maxLongEdge / longEdge : 1;
  const tw = Math.max(1, Math.round(w * ratio));
  const th = Math.max(1, Math.round(h * ratio));

  const canvas = document.createElement('canvas');
  canvas.width = tw;
  canvas.height = th;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, tw, th);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, tw, th);

  const outDataUrl = canvas.toDataURL('image/jpeg', quality);
  canvas.width = 0;
  canvas.height = 0;
  const base64 = outDataUrl.split(',')[1] || '';
  return { base64, dataUrl: outDataUrl, mimeType: 'image/jpeg' };
}

/**
 * Generic contrast-enhanced zone cropper for zooming into handwritten / table sections cleanly.
 */
async function createContrastZoneCrop(
  dataUrl,
  { x0 = 0.02, y0 = 0.14, x1 = 0.98, y1 = 0.78, maxTargetW = 1400, contrast = 1.16, quality = 0.85 } = {}
) {
  const img = await loadImageElement(dataUrl);
  if (!img) return null;

  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (!w || !h) return null;

  try {
    const sx = Math.max(0, Math.round(w * x0));
    const sy = Math.max(0, Math.round(h * y0));
    const sw = Math.max(1, Math.min(w - sx, Math.round(w * (x1 - x0))));
    const sh = Math.max(1, Math.min(h - sy, Math.round(h * (y1 - y0))));

    const scale = sw > maxTargetW ? maxTargetW / sw : Math.min(1.35, maxTargetW / sw);
    const tw = Math.max(1, Math.round(sw * scale));
    const th = Math.max(1, Math.round(sh * scale));

    const canvas = document.createElement('canvas');
    canvas.width = tw;
    canvas.height = th;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, tw, th);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if ('filter' in ctx && contrast !== 1) {
      ctx.filter = `contrast(${contrast})`;
    }
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, tw, th);
    if ('filter' in ctx && contrast !== 1) {
      ctx.filter = 'none';
    }

    const cropDataUrl = canvas.toDataURL('image/jpeg', quality);
    canvas.width = 0;
    canvas.height = 0;
    const base64 = cropDataUrl.split(',')[1] || '';
    return base64.length > 100 ? base64 : null;
  } catch {
    return null;
  }
}

/**
 * Dedicated high-res zoom crop focusing strictly on the TOP Child Identity zone of a Birth Certificate
 * (នាមត្រកូល, នាមខ្លួនអ្នកកើត, ភេទ, ថ្ងៃ ខែ ឆ្នាំកំណើត, ទីកន្លែងកំណើត) — 2.5x sharper than full table crop.
 */
async function createBirthCertChildZoneCrop(dataUrl) {
  return createContrastZoneCrop(dataUrl, {
    x0: 0.14,
    y0: 0.2,
    x1: 0.96,
    y1: 0.52,
    maxTargetW: 1550,
    contrast: 1,
    quality: 0.92
  });
}

/**
 * Dedicated high-res zoom crop focusing strictly on the bottom Parents section of a Birth Certificate
 * (Father on bottom-left + Mother on bottom-right: names, DOBs, and full birthplaces).
 */
async function createBirthCertParentsZoneCrop(dataUrl) {
  return createContrastZoneCrop(dataUrl, {
    x0: 0.32,
    y0: 0.51,
    x1: 0.97,
    y1: 0.81,
    maxTargetW: 1500,
    contrast: 1,
    quality: 0.92
  });
}

/**
 * Natural-color high-res zoom crop focusing on the handwritten student fields of an Enrollment Form
 * (preserves blue-ink vs black-dotted-line color separation for Grade, Name, DOB, Vassa, Temple, Study Place).
 */
async function createEnrollFormHandwrittenZoneCrop(dataUrl) {
  return createContrastZoneCrop(dataUrl, {
    x0: 0.02,
    y0: 0.19,
    x1: 0.96,
    y1: 0.54,
    maxTargetW: 1550,
    contrast: 1,
    quality: 0.92
  });
}

/**
 * High-accuracy 4-thumbnail orientation + document-role detector (crisp thumbs + Full Flash LOW thinking).
 * Reliably distinguishes 0° vs 90° vs 180° (upside-down) vs 270° AND classifies `enroll_form` vs `birth_cert`
 * using explicit Cambodian document landmarks. Optionally extracts lightweight studentNameHint & dobHint
 * in the exact same call for free-order auto-pairing.
 */
async function detectStudentDocOrientationAndRole(dataUrl, apiKey = '', { includeIdentityHints = false } = {}) {
  const img = await loadImageElement(dataUrl);
  if (!img) return null;

  const angles = [0, 90, 180, 270];
  const labels = ['A', 'B', 'C', 'D'];
  const thumbSize = includeIdentityHints ? 480 : 420;
  const thumbQuality = includeIdentityHints ? 0.72 : 0.68;
  let thumbs;
  try {
    thumbs = angles.map((a) => makeRotatedThumbBase64(img, a, thumbSize, thumbQuality));
  } catch {
    return null;
  }
  if (thumbs.some((t) => !t)) return null;

  const instructionLines = [
    'The next 4 images (A=0°, B=90°, C=180°, D=270°) are the SAME Cambodian student document rotated clockwise by 4 angles.',
    '1. "uprightImage": Pick the ONE image ("A", "B", "C", or "D") that stands completely RIGHT-SIDE-UP (NOT sideways, NOT upside-down 180°):',
    '   - If Birth Certificate (សំបុត្រកំណើត / សំបុត្របញ្ជាក់កំណើត / សេចក្ដីចម្លង):',
    '     * TOP MUST have the Cambodian Royal Coat of Arms emblem (ព្រះសង្ហារ), "ព្រះរាជាណាចក្រកម្ពុជា", and bold title "សំបុត្រកំណើត / សំបុត្របញ្ជាក់កំណើត".',
    '     * MIDDLE has a bordered rectangular grid table (នាមត្រកូល, នាមខ្លួនអ្នកកើត, ឪពុក, ម្ដាយ).',
    '     * BOTTOM-RIGHT MUST have the round official commune stamp (ត្រាមូល) and signature.',
    '     * CRITICAL: If the round stamp is at TOP-LEFT and the Coat of Arms is at the BOTTOM, that image is UPSIDE DOWN (180°) — NEVER pick it!',
    '   - If Enrollment Form (ពាក្យសុំចុះឈ្មោះចូលរៀន):',
    '     * TOP MUST have "ព្រះរាជាណាចក្រកម្ពុជា", "ជាតិ សាសនា ព្រះមហាក្សត្រ", title "ពាក្យសុំចុះឈ្មោះ", and (if present) the 4x6 portrait photo at TOP-RIGHT with head upright.',
    '     * MIDDLE has dotted handwritten fill-in lines (......) and checkboxes (ភិក្ខុ/សាមណេរ) — NO bordered grid table for Father/Mother, NO round civil-registry stamp.',
    '     * BOTTOM-RIGHT MUST have the date and handwritten signature.',
    '2. "docRole": Strictly classify the document type as "enroll_form" OR "birth_cert".'
  ];

  if (includeIdentityHints) {
    instructionLines.push(
      '3. "studentNameHint": Read the student/child Khmer full name (នាមត្រកូល + នាមខ្លួន) from the upright image (NOT parent names; "" if unreadable).',
      '4. "dobHint": Read the student/child date of birth as "DD/MM/YYYY" or "YYYY" in Arabic digits ("" if unreadable).',
      'Return ONLY JSON: {"uprightImage":"A"|"B"|"C"|"D","docRole":"enroll_form"|"birth_cert","studentNameHint":"","dobHint":"","confidence":0.98}'
    );
  } else {
    instructionLines.push(
      'Return ONLY JSON: {"uprightImage":"A"|"B"|"C"|"D","docRole":"enroll_form"|"birth_cert","confidence":0.98}'
    );
  }

  const parts = [{ text: instructionLines.join('\n') }];
  labels.forEach((label, i) => {
    parts.push({ text: `Image ${label} (rotated ${angles[i]}° clockwise):` });
    parts.push({ inlineData: { mimeType: 'image/jpeg', data: thumbs[i] } });
  });

  try {
    let parsed;
    try {
      parsed = await callGeminiJsonWithResilience({
        parts,
        apiKey,
        thinkingBudget: 256,
        thinkingLevel: 'LOW',
        preferQuality: true,
        timeoutMs: 13000,
        hedgeDelayMs: 4800,
        models: STUDENT_DOC_QUALITY_MODELS
      });
    } catch {
      parsed = await callGeminiJsonWithResilience({
        parts,
        apiKey,
        thinkingBudget: 0,
        thinkingLevel: 'MINIMAL',
        preferQuality: false,
        timeoutMs: 9000,
        hedgeDelayMs: 3200,
        models: STUDENT_DOC_EMERGENCY_LITE_MODELS
      });
    }
    const parsedObj = Array.isArray(parsed) ? (parsed[0] || {}) : (parsed || {});
    const idx = labels.indexOf(String(parsedObj?.uprightImage || '').trim().toUpperCase());
    const rawRole = String(parsedObj?.docRole || '').trim().toLowerCase();
    const docRole = rawRole === 'enroll_form' || rawRole === 'birth_cert' ? rawRole : '';
    const studentNameHint = cleanText(parsedObj?.studentNameHint || '');
    const dobHint = normalizeBirthCertDob(parsedObj?.dobHint || '');
    const confidence = Number(parsedObj?.confidence);
    if (idx >= 0 && (Number.isNaN(confidence) || confidence >= 0.5)) {
      return {
        degrees: angles[idx],
        docRole,
        studentNameHint,
        dobHint,
        confidence: Number.isNaN(confidence) ? 0.85 : confidence
      };
    }
    if (docRole) {
      return { degrees: 0, docRole, studentNameHint, dobHint, confidence: 0.8 };
    }
  } catch {
    // Best-effort only
  }
  return null;
}

/**
 * Compact high-res identity strip crop (Student Name + DOB zone) used to visually match
 * mixed/unplanned multi-student sheets into accurate 1-person pairs in a single fast AI call.
 */
async function createIdentityHeaderStrip(dataUrl, docRole = 'enroll_form') {
  if (docRole === 'birth_cert') {
    return createContrastZoneCrop(dataUrl, {
      x0: 0.14,
      y0: 0.2,
      x1: 0.96,
      y1: 0.48,
      maxTargetW: 1050,
      contrast: 1,
      quality: 0.86
    });
  }
  return createContrastZoneCrop(dataUrl, {
    x0: 0.02,
    y0: 0.18,
    x1: 0.96,
    y1: 0.44,
    maxTargetW: 1050,
    contrast: 1,
    quality: 0.86
  });
}

function extractBirthYearHint(dobStr = '') {
  const m = toArabicDigits(String(dobStr || '')).match(/\b(19\d{2}|20\d{2})\b/);
  return m ? m[1] : '';
}

function computeKhmerNameSimilarity(a = '', b = '') {
  const s1 = cleanText(a).replace(/\s+/g, '');
  const s2 = cleanText(b).replace(/\s+/g, '');
  if (!s1 || !s2) return -1; // Unknown
  if (s1 === s2) return 1;
  if (s1.includes(s2) || s2.includes(s1)) return 0.85;
  const set1 = new Set(Array.from(s1));
  const set2 = new Set(Array.from(s2));
  let inter = 0;
  set1.forEach((ch) => {
    if (set2.has(ch)) inter += 1;
  });
  return inter / Math.max(set1.size, set2.size, 1);
}

function shouldVerifySinglePairMismatch(enrollItem, birthItem) {
  const y1 = extractBirthYearHint(enrollItem?.dobHint);
  const y2 = extractBirthYearHint(birthItem?.dobHint);
  const sim = computeKhmerNameSimilarity(enrollItem?.studentNameHint, birthItem?.studentNameHint);
  // Only spend an extra check when BOTH sheets clearly show conflicting birth years AND unrelated names
  if (y1 && y2 && y1 !== y2 && sim >= 0 && sim < 0.4) return true;
  // Or when both names are clearly legible (length >= 5) with almost zero character overlap
  const n1Len = cleanText(enrollItem?.studentNameHint).replace(/\s+/g, '').length;
  const n2Len = cleanText(birthItem?.studentNameHint).replace(/\s+/g, '').length;
  if (n1Len >= 5 && n2Len >= 5 && sim >= 0 && sim < 0.28) return true;
  return false;
}

/**
 * Visually match Enrollment Form identity strips (E1..Em) with Birth Certificate identity strips (B1..Bn)
 * in ONE single fast Gemini Flash call so unplanned / shuffled batches of ANY size pair to the exact right person!
 */
async function matchStudentSheetsIntoPairs({ enrollSheets = [], birthSheets = [], apiKey = '' }) {
  if (enrollSheets.length === 0 || birthSheets.length === 0) {
    return {
      pairs: [],
      unmatchedEnrolls: [...enrollSheets],
      unmatchedBirths: [...birthSheets]
    };
  }

  const [enrollStrips, birthStrips] = await Promise.all([
    Promise.all(enrollSheets.map((s) => createIdentityHeaderStrip(s.uprightDataUrl, 'enroll_form'))),
    Promise.all(birthSheets.map((s) => createIdentityHeaderStrip(s.uprightDataUrl, 'birth_cert')))
  ]);

  const eTags = enrollSheets.map((_, i) => `E${i + 1}`);
  const bTags = birthSheets.map((_, i) => `B${i + 1}`);

  const prompt = [
    'អ្នកជាអ្នកជំនាញផ្គូផ្គងឯកសារសិស្សកម្ពុជា (ពាក្យសុំចូលរៀន E# និង សំបុត្រកំណើត B#) ឱ្យត្រូវជា «សិស្សតែ ១ នាក់»។',
    'ខាងក្រោមមានរូបផ្នែកឈ្មោះ & ថ្ងៃកំណើតរបស់ ពាក្យសុំចូលរៀន (E1, E2, ...) និង សំបុត្រកំណើត (B1, B2, ...) ដែលបញ្ចូលមិនតាមលំដាប់។',
    'ក្បួនផ្គូផ្គងដាច់ខាត៖',
    '១. ផ្ទៀង «គោត្តនាម-នាមសិស្ស/ទារក» និង «ថ្ងៃ ខែ ឆ្នាំកំណើត» រវាង E# និង B#។ (ចំណាំ៖ អក្សរដៃលើពាក្យចូលរៀន E# អាចរាងពិបាកអាន ១-២ តួ — បើនាមត្រកូល/ឈ្មោះស្រដៀង ហើយថ្ងៃខែឆ្នាំកំណើតដូចគ្នា នោះគឺជាមនុស្សតែមួយ ១០០%!)។',
    '២. ហាមផ្គូមនុស្ស ២ នាក់ផ្សេងគ្នាចូលគ្នាដាច់ខាត! បើ E# ឬ B# ណាមួយគ្មានគូត្រូវឈ្មោះ/ថ្ងៃកំណើតទេ សូមដាក់ចូល unmatchedEnrollIds ឬ unmatchedBirthIds។',
    '៣. E# នីមួយៗផ្គូបានតែ B# ១ ប៉ុណ្ណោះ ហើយ B# នីមួយៗផ្គូបានតែ E# ១ ប៉ុណ្ណោះ។',
    'បញ្ជូនជា JSON សុទ្ធ៖',
    '{',
    '  "pairs": [ { "enrollId": "E1", "birthId": "B2", "reason": "ធាន មាសឆៃ 06/11/2013", "confidence": 0.98 } ],',
    '  "unmatchedEnrollIds": [],',
    '  "unmatchedBirthIds": []',
    '}'
  ].join('\n');

  const parts = [{ text: prompt }];
  enrollSheets.forEach((s, i) => {
    const strip = enrollStrips[i] || (s.uprightDataUrl.split(',')[1] || '');
    parts.push({ text: `ពាក្យសុំចូលរៀន ${eTags[i]}:` });
    parts.push({ inlineData: { mimeType: 'image/jpeg', data: strip } });
  });
  birthSheets.forEach((s, i) => {
    const strip = birthStrips[i] || (s.uprightDataUrl.split(',')[1] || '');
    parts.push({ text: `សំបុត្រកំណើត ${bTags[i]}:` });
    parts.push({ inlineData: { mimeType: 'image/jpeg', data: strip } });
  });

  try {
    let parsed;
    try {
      parsed = await callGeminiJsonWithResilience({
        parts,
        apiKey,
        thinkingBudget: 512,
        thinkingLevel: 'LOW',
        preferQuality: true,
        timeoutMs: 18000,
        hedgeDelayMs: 6000,
        models: STUDENT_DOC_QUALITY_MODELS
      });
    } catch {
      parsed = await callGeminiJsonWithResilience({
        parts,
        apiKey,
        thinkingBudget: 0,
        thinkingLevel: 'MINIMAL',
        preferQuality: false,
        timeoutMs: 12000,
        hedgeDelayMs: 4500,
        models: STUDENT_DOC_EMERGENCY_LITE_MODELS
      });
    }

    const obj = Array.isArray(parsed) ? (parsed[0] || {}) : (parsed || {});
    const rawPairs = Array.isArray(obj.pairs) ? obj.pairs : [];
    const usedE = new Set();
    const usedB = new Set();
    const pairs = [];

    for (const p of rawPairs) {
      const eTag = String(p?.enrollId || '').trim().toUpperCase();
      const bTag = String(p?.birthId || '').trim().toUpperCase();
      const eIdx = eTags.indexOf(eTag);
      const bIdx = bTags.indexOf(bTag);
      const conf = Number(p?.confidence);
      if (eIdx < 0 || bIdx < 0 || usedE.has(eIdx) || usedB.has(bIdx)) continue;
      if (!Number.isNaN(conf) && conf < 0.45) continue;
      usedE.add(eIdx);
      usedB.add(bIdx);
      pairs.push({
        enroll: enrollSheets[eIdx],
        birth: birthSheets[bIdx],
        reason: cleanText(p?.reason || '')
      });
    }

    const unmatchedEnrolls = enrollSheets.filter((_, i) => !usedE.has(i));
    const unmatchedBirths = birthSheets.filter((_, i) => !usedB.has(i));
    return { pairs, unmatchedEnrolls, unmatchedBirths };
  } catch (err) {
    console.warn('⚠️ [StudentDocOCR] Visual strip matcher failed, falling back to local hint matching:', err?.message || err);
    // Graceful local fallback using studentNameHint + dobHint so zero photos are ever lost
    const usedE = new Set();
    const usedB = new Set();
    const pairs = [];
    enrollSheets.forEach((e, eIdx) => {
      let bestB = -1;
      let bestScore = 0;
      birthSheets.forEach((b, bIdx) => {
        if (usedB.has(bIdx)) return;
        let score = 0;
        const sim = computeKhmerNameSimilarity(e.studentNameHint, b.studentNameHint);
        if (sim > 0) score += sim * 0.7;
        if (e.dobHint && b.dobHint && e.dobHint === b.dobHint) score += 0.6;
        else {
          const y1 = extractBirthYearHint(e.dobHint);
          const y2 = extractBirthYearHint(b.dobHint);
          if (y1 && y2 && y1 === y2) score += 0.25;
        }
        if (score > bestScore && score >= 0.45) {
          bestScore = score;
          bestB = bIdx;
        }
      });
      if (bestB >= 0) {
        usedE.add(eIdx);
        usedB.add(bestB);
        pairs.push({ enroll: e, birth: birthSheets[bestB], reason: 'local-hint' });
      }
    });
    return {
      pairs,
      unmatchedEnrolls: enrollSheets.filter((_, i) => !usedE.has(i)),
      unmatchedBirths: birthSheets.filter((_, i) => !usedB.has(i))
    };
  }
}

/**
 * Master free-order organizer: takes ANY number of unplanned/mixed staged sheets (1, 2, 4, 10+),
 * auto-orients upright, classifies `enroll_form` vs `birth_cert`, and pairs sheets belonging to
 * the SAME student automatically — NEVER puts a Birth Cert into the Enrollment slot or pairs wrong students!
 */
export async function organizeAndPairStagedSheets(sheets = [], { apiKey = '', onProgress = null } = {}) {
  const validSheets = (sheets || []).filter((s) => Boolean(extractDataUrlString(s?.photo?.previewUrl || s?.previewUrl)));
  if (validSheets.length === 0) {
    return { packets: [], stats: { totalSheets: 0, enrollCount: 0, birthCount: 0, pairedCount: 0, soloCount: 0 } };
  }

  const effectiveKey = apiKey || getStoredApiKey() || '';
  setScanInProgress(true);
  try {
    const total = validSheets.length;
    onProgress?.({
      pct: 6,
      stage: 'classifying',
      doneCount: 0,
      totalCount: total,
      label: `កំពុងញែកប្រភេទក្រដាស (ពាក្យចូលរៀន vs សំបុត្រកំណើត) — 0/${total} សន្លឹក...`
    });

    const analyzed = new Array(total);
    let doneCount = 0;
    const concurrency = Math.min(4, total);
    let cursor = 0;

    const worker = async () => {
      while (cursor < total) {
        const idx = cursor++;
        const sheet = validSheets[idx];
        const rawPhoto = sheet.photo || sheet;
        const rawUrl = extractDataUrlString(rawPhoto.previewUrl || rawPhoto);

        let uprightUrl = rawUrl;
        let docRole = '';
        let studentNameHint = '';
        let dobHint = '';
        let rotatedDegrees = rawPhoto.rotatedDegrees || 0;

        try {
          const info = await detectStudentDocOrientationAndRole(rawUrl, effectiveKey, {
            includeIdentityHints: true
          });
          if (info) {
            docRole = info.docRole || '';
            studentNameHint = info.studentNameHint || '';
            dobHint = info.dobHint || '';
            if ([90, 180, 270].includes(info.degrees)) {
              const rot = await rotateImageDataUrl(rawUrl, info.degrees, 2000);
              if (rot?.dataUrl) {
                uprightUrl = rot.dataUrl;
                rotatedDegrees = (rotatedDegrees + info.degrees) % 360;
              }
            }
          }
        } catch {
          // Best-effort; fallback below keeps photo safe
        }

        analyzed[idx] = {
          id: sheet.id || `sheet-${idx}`,
          originalIndex: idx,
          docRole: docRole === 'enroll_form' || docRole === 'birth_cert' ? docRole : 'unknown',
          studentNameHint,
          dobHint,
          uprightDataUrl: uprightUrl,
          photo: {
            ...(typeof rawPhoto === 'object' ? rawPhoto : {}),
            previewUrl: uprightUrl,
            rotatedDegrees
          }
        };

        doneCount += 1;
        const pct = Math.min(44, 6 + Math.round((doneCount / total) * 38));
        onProgress?.({
          pct,
          stage: 'classifying',
          doneCount,
          totalCount: total,
          label:
            doneCount < total
              ? `កំពុងញែកប្រភេទក្រដាស (${doneCount}/${total} សន្លឹក)...`
              : `ញែកប្រភេទក្រដាសទាំង ${total} សន្លឹករួចរាល់ ✓`
        });
      }
    };

    await Promise.all(Array.from({ length: concurrency }, worker));

    const enrollSheets = analyzed.filter((s) => s.docRole === 'enroll_form');
    const birthSheets = analyzed.filter((s) => s.docRole === 'birth_cert');
    const unknownSheets = analyzed.filter((s) => s.docRole === 'unknown');

    // If a single unknown sheet exists alongside 1 known sheet, infer opposite role conservatively
    if (unknownSheets.length === 1 && total === 2) {
      if (enrollSheets.length === 1) {
        unknownSheets[0].docRole = 'birth_cert';
        birthSheets.push(unknownSheets.pop());
      } else if (birthSheets.length === 1) {
        unknownSheets[0].docRole = 'enroll_form';
        enrollSheets.push(unknownSheets.pop());
      }
    }

    const packets = [];

    if (enrollSheets.length === 0 || birthSheets.length === 0) {
      // All sheets are the SAME document type (e.g., 2 Birth Certs or 3 Enroll Forms) -> separate solo cards!
      enrollSheets.forEach((e) =>
        packets.push({ enrollPhoto: e.photo, birthCertPhoto: null, preClassified: true, matchReason: '' })
      );
      birthSheets.forEach((b) =>
        packets.push({ enrollPhoto: null, birthCertPhoto: b.photo, preClassified: true, matchReason: '' })
      );
    } else if (enrollSheets.length === 1 && birthSheets.length === 1) {
      // Classic 1 Enroll + 1 Birth: check for glaring student mismatch before auto-pairing
      if (shouldVerifySinglePairMismatch(enrollSheets[0], birthSheets[0])) {
        onProgress?.({
          pct: 52,
          stage: 'matching',
          doneCount: total,
          totalCount: total,
          label: 'កំពុងផ្ទៀងផ្ទាត់ថា ២ សន្លឹកជារបស់សិស្សតែមួយឬផ្សេងគ្នា...'
        });
        const matched = await matchStudentSheetsIntoPairs({ enrollSheets, birthSheets, apiKey: effectiveKey });
        matched.pairs.forEach((p) =>
          packets.push({ enrollPhoto: p.enroll.photo, birthCertPhoto: p.birth.photo, preClassified: true, matchReason: p.reason })
        );
        matched.unmatchedEnrolls.forEach((e) =>
          packets.push({ enrollPhoto: e.photo, birthCertPhoto: null, preClassified: true, matchReason: '' })
        );
        matched.unmatchedBirths.forEach((b) =>
          packets.push({ enrollPhoto: null, birthCertPhoto: b.photo, preClassified: true, matchReason: '' })
        );
      } else {
        packets.push({
          enrollPhoto: enrollSheets[0].photo,
          birthCertPhoto: birthSheets[0].photo,
          preClassified: true,
          matchReason: enrollSheets[0].studentNameHint || birthSheets[0].studentNameHint || ''
        });
      }
    } else {
      // Multi-student mixed batch! Match every Enrollment Form to its exact Birth Certificate in ONE visual call!
      onProgress?.({
        pct: 50,
        stage: 'matching',
        doneCount: total,
        totalCount: total,
        label: `កំពុងចាប់គូសិស្ស Auto (${enrollSheets.length} ពាក្យចូលរៀន ⇄ ${birthSheets.length} សំបុត្រកំណើត)...`
      });
      const matched = await matchStudentSheetsIntoPairs({ enrollSheets, birthSheets, apiKey: effectiveKey });
      matched.pairs.forEach((p) =>
        packets.push({ enrollPhoto: p.enroll.photo, birthCertPhoto: p.birth.photo, preClassified: true, matchReason: p.reason })
      );
      matched.unmatchedEnrolls.forEach((e) =>
        packets.push({ enrollPhoto: e.photo, birthCertPhoto: null, preClassified: true, matchReason: '' })
      );
      matched.unmatchedBirths.forEach((b) =>
        packets.push({ enrollPhoto: null, birthCertPhoto: b.photo, preClassified: true, matchReason: '' })
      );
    }

    // Never drop any unknown sheet — keep it as a solo auto-detect card
    unknownSheets.forEach((u) => {
      packets.push({ enrollPhoto: u.photo, birthCertPhoto: null, preClassified: false, matchReason: '' });
    });

    const pairedCount = packets.filter((p) => p.enrollPhoto && p.birthCertPhoto).length;
    const soloCount = packets.length - pairedCount;

    onProgress?.({
      pct: 62,
      stage: 'matched',
      doneCount: total,
      totalCount: total,
      label: `រៀបគូរួចរាល់ (${packets.length} បុគ្គល) — កំពុងចាប់ផ្ដើមអានទិន្នន័យ...`
    });

    return {
      packets,
      stats: {
        totalSheets: total,
        enrollCount: enrollSheets.length,
        birthCount: birthSheets.length,
        pairedCount,
        soloCount
      }
    };
  } finally {
    setScanInProgress(false);
  }
}

/**
 * Run high-accuracy student document OCR strictly on full Flash models with MEDIUM thinking first;
 * fall back to Flash-Lite ONLY if every full Flash model is temporarily down/exhausted.
 */
async function callStudentDocOcrWithQualityFirst({
  parts,
  apiKey = '',
  thinkingBudget = 1280,
  thinkingLevel = 'MEDIUM',
  timeoutMs = 32000,
  hedgeDelayMs = 10000
}) {
  try {
    return await callGeminiJsonWithResilience({
      parts,
      apiKey,
      thinkingBudget,
      thinkingLevel,
      preferQuality: true,
      timeoutMs,
      hedgeDelayMs,
      models: STUDENT_DOC_QUALITY_MODELS
    });
  } catch (err) {
    const kind = err?.scanErrorKind || '';
    // Do NOT retry if device is offline, network dropped, or API key is invalid
    if (['offline', 'network', 'ai_key'].includes(kind)) {
      throw err;
    }
    console.warn('⚠️ [StudentDocOCR] Full Flash models unavailable, falling back to Flash-Lite:', err?.message || err);
    return callGeminiJsonWithResilience({
      parts,
      apiKey,
      thinkingBudget: 0,
      thinkingLevel: '',
      preferQuality: false,
      timeoutMs: Math.min(20000, timeoutMs),
      hedgeDelayMs: 6500,
      models: STUDENT_DOC_EMERGENCY_LITE_MODELS
    });
  }
}

function buildBirthCertPrompt(referenceYear = 2026) {
  return [
    'អ្នកជាអ្នកជំនាញអាន «សំបុត្រកំណើត / សំបុត្របញ្ជាក់កំណើត / សេចក្ដីចម្លងសំបុត្រកំណើត» ផ្លូវការរបស់ប្រទេសកម្ពុជា ទាំងអក្សរព្រីន និងអក្សរសរសេរដៃខ្មែរ។',
    'សូមអានរូបភាពសំបុត្រកំណើតនេះ រួចបញ្ជូនជា JSON សុទ្ធតាមទម្រង់ខាងក្រោម៖',
    '{',
    '  "docKind": "សំបុត្រកំណើត" ឬ "សំបុត្របញ្ជាក់កំណើត" ឬ "សេចក្ដីចម្លងសំបុត្រកំណើត" ឬ "ឯកសារផ្សេង",',
    '  "familyName": "នាមត្រកូលរបស់ទារក/សិស្ស (ជាអក្សរខ្មែរពិត)",',
    '  "givenName": "នាមខ្លួនរបស់ទារក/សិស្ស (ជាអក្សរខ្មែរពិត)",',
    '  "fullName": "នាមត្រកូល និងនាមខ្លួនរបស់ទារក/សិស្ស ដកឃ្លា ១ ចន្លោះ",',
    '  "rawGender": "ប្រុស" ឬ "ស្រី",',
    '  "dob": "DD/MM/YYYY ជាលេខអារ៉ាប់ (ឧ. 09/07/2014)",',
    '  "village": "ឈ្មោះភូមិកំណើតរបស់ទារក (គ្មានពាក្យ ភូមិ នៅខាងមុខ)",',
    '  "commune": "ឈ្មោះឃុំ ឬ សង្កាត់កំណើតរបស់ទារក (គ្មានពាក្យ ឃុំ/សង្កាត់ នៅខាងមុខ)",',
    '  "district": "ឈ្មោះស្រុក ឬ ក្រុង ឬ ខណ្ឌកំណើតរបស់ទារក (គ្មានពាក្យ ស្រុក/ក្រុង/ខណ្ឌ នៅខាងមុខ)",',
    '  "province": "ឈ្មោះខេត្ត ឬ រាជធានីកំណើតរបស់ទារក (គ្មានពាក្យ ខេត្ត/រាជធានី នៅខាងមុខ)",',
    '  "guardianPhone": "លេខទូរស័ព្ទអាណាព្យាបាល ប្រសិនបើមានសរសេរលើក្រដាស ឬទទេ "" បើគ្មាន",',
    '  "fatherName": "ឈ្មោះឪពុក (ប្រសិនបើមាន)",',
    '  "motherName": "ឈ្មោះម្ដាយ (ប្រសិនបើមាន)",',
    '  "fatherVillage": "ភូមិរបស់ឪពុក (ពីជួរទីកន្លែងកំណើតឪពុក ផ្នែកក្រោមឆ្វេង គ្មានពាក្យ ភូមិ)",',
    '  "fatherCommune": "ឃុំ/សង្កាត់របស់ឪពុក (គ្មានពាក្យ ឃុំ/សង្កាត់)",',
    '  "fatherDistrict": "ស្រុក/ក្រុង/ខណ្ឌរបស់ឪពុក (គ្មានពាក្យ ស្រុក/ក្រុង/ខណ្ឌ)",',
    '  "fatherProvince": "រាជធានី/ខេត្តរបស់ឪពុក (គ្មានពាក្យ ខេត្ត/រាជធានី)",',
    '  "motherVillage": "ភូមិរបស់ម្ដាយ (ពីជួរទីកន្លែងកំណើតម្ដាយ ផ្នែកក្រោមស្ដាំ គ្មានពាក្យ ភូមិ)",',
    '  "motherCommune": "ឃុំ/សង្កាត់របស់ម្ដាយ (គ្មានពាក្យ ឃុំ/សង្កាត់)",',
    '  "motherDistrict": "ស្រុក/ក្រុង/ខណ្ឌរបស់ម្ដាយ (គ្មានពាក្យ ស្រុក/ក្រុង/ខណ្ឌ)",',
    '  "motherProvince": "រាជធានី/ខេត្តរបស់ម្ដាយ (គ្មានពាក្យ ខេត្ត/រាជធានី)",',
    '  "fieldBoxes": { "birth": { "name": [ymin,xmin,ymax,xmax], "dob": [ymin,xmin,ymax,xmax], "birthplace": [ymin,xmin,ymax,xmax], "fatherName": [ymin,xmin,ymax,xmax], "fatherAddress": [ymin,xmin,ymax,xmax], "motherName": [ymin,xmin,ymax,xmax], "motherAddress": [ymin,xmin,ymax,xmax] } },',
    '  "confidence": 0.95',
    '}',
    'ក្បួនដាច់ខាត៖',
    '១. ហាមច្រឡំមនុស្ស៖ លើសំបុត្រកំណើតមានឈ្មោះ ៣ នាក់ (ទារក/សាមីខ្លួន នៅផ្នែកខាងលើ, ឪពុក នៅផ្នែកកណ្ដាលឆ្វេង, ម្ដាយ នៅផ្នែកកណ្ដាលស្ដាំ)។ ត្រូវស្រង់យក **តែព័ត៌មានរបស់ទារក/សាមីខ្លួន (ផ្នែកខាងលើ)** ប៉ុណ្ណោះ សម្រាប់ familyName, givenName, fullName, rawGender, dob, និង ទីកន្លែងកំណើត (village, commune, district, province)!',
    '២. ហាមច្រឡំកាលបរិច្ឆេទ៖ dob ត្រូវជា «ថ្ងៃ ខែ ឆ្នាំកំណើតរបស់ទារក» មិនមែនថ្ងៃកំណើតឪពុក/ម្ដាយ និងមិនមែនថ្ងៃចុះហត្ថលេខាឃុំ/សង្កាត់នៅខាងក្រោមក្រដាសទេ! បើសំបុត្រសរសេរជាអក្សរខ្មែរ (ឧ. "ថ្ងៃទីដប់ប្រាំ ខែមេសា ឆ្នាំពីរពាន់ដប់ប្រាំ") ត្រូវបម្លែងជាលេខអារ៉ាប់ DD/MM/YYYY ឱ្យត្រឹមត្រូវ ១០០% ("15/04/2015")។',
    '៣. ពិនិត្យតួអក្សរខ្មែរ ជើងអក្សរ (្) និងស្រៈ ក្នុងឈ្មោះ និងឈ្មោះភូមិ/ឃុំ/ស្រុក/ខេត្ត ឱ្យត្រឹមត្រូវបំផុតតាមអក្សរពិត (ផ្ទៀងផ្ទាត់រូបពេញ និងរូបពង្រីកទី ២)។',
    '៤. បើសំបុត្រកំណើតសរសេរតែ «ឃុំ/ស្រុក/ខេត្ត» ដោយគ្មាន «ភូមិ» ដាក់ village = "" (ហាមបង្កើតឈ្មោះភូមិខ្លួនឯង)។',
    `៥. ឆ្នាំសិក្សាបច្ចុប្បន្នគឺ ${referenceYear} — ត្រូវប្រាកដថាឆ្នាំកំណើតរបស់ទារកសមហេតុផល (ជាទូទៅ ២០០០–២០២៣)។ សម្រាប់ fieldBoxes.birth ដាក់កូអរដោណេ [ymin,xmin,ymax,xmax] មាត្រដ្ឋាន 0-1000 លើ «រូបទី ១ (ឯកសារពេញសន្លឹក)» ឱ្យចំប្រឡោះអក្សរពិត (fatherName/fatherAddress គ្របតែជួរឈរឪពុកខាងឆ្វេង និងគ្របអស់ទាំង ២ បន្ទាត់ ភូមិ/ឃុំ/ស្រុក/ខេត្ត; motherName/motherAddress គ្របតែជួរឈរម្ដាយខាងស្ដាំ; ប្រឡោះណាគ្មានដាក់ null)។`
  ].join('\n');
}

function normalizeGradeKeyFromScan(rawGrade = '') {
  const s = toArabicDigits(cleanText(rawGrade)).toLowerCase();
  if (!s) return '';
  // Match both Khmer Unicode subscript twins for មត្តេយ្យ (្ត \u17D2\u178F & ្ដ \u17D2\u178A)
  if (/(មត្តេយ្យ|មត្ដេយ្យ|មតេយ្យ|មេត្តយ្យ|មត្ត័យ|មត្ដ័យ|kindergarten)/.test(s) || s === 'k' || s === '0') {
    return 'k';
  }
  if (s.includes('ទី៣') || s.includes('ទី ៣') || s.includes('3') || s === 'g3') return 'g3';
  if (s.includes('ទី២') || s.includes('ទី ២') || s.includes('2') || s === 'g2') return 'g2';
  if (s.includes('ទី១') || s.includes('ទី ១') || s.includes('1') || s === 'g1') return 'g1';
  return '';
}

function normalizePhoneListFromScan(raw = '') {
  const clean = toArabicDigits(String(raw || ''));
  if (!clean.trim()) return [];
  const pieces = clean.split(/[,;/\n|]+/).map((p) => normalizeGuardianPhone(p)).filter((p) => p.length >= 8);
  return Array.from(new Set(pieces));
}

function buildEnrollFormPrompt(referenceYear = 2026) {
  return [
    'អ្នកជាអ្នកជំនាញអាន «ពាក្យសុំចុះឈ្មោះចូលរៀនសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង» (អក្សរព្រីនផ្គុំជាមួយអក្សរសរសេរដៃខ្មែរ)។',
    'សូមអានរូបភាពក្រដាសពាក្យសុំចុះឈ្មោះនេះ រួចបញ្ជូនជា JSON សុទ្ធតាមទម្រង់ខាងក្រោម៖',
    '{',
    '  "docType": "enroll_form",',
    '  "docKind": "ពាក្យសុំចុះឈ្មោះ",',
    '  "gradeText": "ថ្នាក់មត្តេយ្យ ឬ ថ្នាក់ទី១ ឬ ថ្នាក់ទី២ ឬ ថ្នាក់ទី៣ (មើលត្រង់ ថ្នាក់ទី... ឬ ថ្នាក់ឆ្នាំទី...)",',
    '  "familyName": "នាមត្រកូលសមណសិស្សជាអក្សរខ្មែរពិត",',
    '  "givenName": "នាមខ្លួនសមណសិស្សជាអក្សរខ្មែរពិត",',
    '  "fullName": "គោត្តនាម-នាមពេញជាអក្សរខ្មែរ",',
    '  "nameLatin": "អក្សរឡាតាំង A-Z ដែលមានសរសេរពិតលើក្រដាសប៉ុណ្ណោះ (បើប្រឡោះទទេ ដាក់ \"\" ដាច់ខាត ហាមបកប្រែខ្លួនឯង)",',
    '  "age": "អាយុ/ព្រះជន្ម ជាលេខអារ៉ាប់ (ឧ. 15)",',
    '  "monkRank": "ភិក្ខុ" ឬ "សាមណេរ" ឬ "" (មើលប្រអប់ធីក ☑ ភិក្ខុ / សាមណេរ),',
    '  "rawGender": "បព្វជិត" ឬ "ប្រុស" ឬ "ស្រី",',
    '  "dob": "DD/MM/YYYY ជាលេខអារ៉ាប់ (ឧ. 02/04/2011)",',
    '  "village": "ភូមិកំណើត (គ្មានពាក្យ ភូមិ ខាងមុខ)",',
    '  "commune": "ឃុំ/សង្កាត់កំណើត (គ្មានពាក្យ ឃុំ/សង្កាត់ ខាងមុខ)",',
    '  "district": "ស្រុក/ខណ្ឌកំណើត (គ្មានពាក្យ ស្រុក/ខណ្ឌ ខាងមុខ)",',
    '  "province": "រាជធានី/ខេត្តកំណើត (គ្មានពាក្យ ខេត្ត/រាជធានី ខាងមុខ)",',
    '  "vassa": "ចំនួនវស្សា ជាលេខអារ៉ាប់ (ឧ. 2 ឬទទេបើគ្មាន)",',
    '  "templeName": "ឈ្មោះវត្តបួស (ឧ. វត្តសិរីមង្គល ឬ វត្តជីរោទិ៍)",',
    '  "templeVillage": "ភូមិវត្តបួស (គ្មានពាក្យ ភូមិ)",',
    '  "templeCommune": "ឃុំ/សង្កាត់វត្តបួស",',
    '  "templeDistrict": "ស្រុក/ក្រុងវត្តបួស",',
    '  "templeProvince": "រាជធានី/ខេត្តវត្តបួស",',
    '  "monkDocType": "សង្ឃដីកា" ឬ "ឆាយា" (មើលប្រអប់ធីក ☑),',
    '  "monkDocNo": "លេខសង្ឃដីកា ឬ ឆាយា ជាលេខអារ៉ាប់គ្រប់ខ្ទង់ (ឧ. 095275)",',
    '  "studentRole": "សមណៈសិស្ស" ឬ "និស្សិត",',
    '  "studyPlace": "ឈ្មោះវត្តស្នាក់នៅសិក្សា (ឧ. វត្តខេមវ័ន (បឹងស្នាយ))",',
    '  "guardianPhone": "លេខទូរស័ព្ទអាណាព្យាបាល ជាលេខអារ៉ាប់ (បើមានច្រើនផ្តាច់ដោយ , ឬទទេបើគ្មាន)",',
    '  "abbotPhone": "លេខទូរស័ព្ទព្រះចៅអធិការវត្ត ជាលេខអារ៉ាប់គ្រប់ខ្ទង់ (បើមាន ២ លេខ ផ្តាច់ដោយ ,)",',
    '  "fieldBoxes": { "enroll": { "name": [ymin,xmin,ymax,xmax], "dob": [ymin,xmin,ymax,xmax], "birthplace": [ymin,xmin,ymax,xmax], "temple": [ymin,xmin,ymax,xmax], "monkDocNo": [ymin,xmin,ymax,xmax], "guardianPhone": [ymin,xmin,ymax,xmax], "abbotPhone": [ymin,xmin,ymax,xmax] } },',
    '  "portraitPhotoBox": [ymin,xmin,ymax,xmax] ឬ null (កូអរដោណេ 0-1000 លើរូបទី ១ ជុំវិញរូបថត ៤×៦ ពិតដែលបិទនៅជ្រុងស្ដាំខាងលើ — បើប្រឡោះរូបថតទទេគ្មានមនុស្ស ត្រូវដាក់ null ដាច់ខាត!),',
    '  "confidence": 0.95',
    '}',
    'ក្បួនដាច់ខាត៖',
    '១. អានតែអក្សរសរសេរដៃពិតលើក្រដាសប៉ុណ្ណោះ — ហាមស្មាន ឬបង្កើតព័ត៌មានដែលគ្មានលើក្រដាស (បើប្រឡោះទទេ ដាក់ "")។',
    '២. ប្រយ័ត្នបំបែកទីកន្លែងកំណើត (ជួរទី ២-៣ ក្រោយ ថ្ងៃខែឆ្នាំកំណើត) ឱ្យដាច់ពី អាសយដ្ឋានវត្តបួស (ជួរទី ៥-៦ ក្រោយ នៅវត្ត...)។',
    '៣. លេខទូរស័ព្ទ និងលេខសង្ឃដីកា ត្រូវរក្សាគ្រប់ខ្ទង់ឱ្យត្រឹមត្រូវ ១០០% (បម្លែងលេខខ្មែរ ០-៩ ទៅលេខអារ៉ាប់ 0-9) ហាមកាត់ខ្ទង់ចោល។',
    '៤. បើមានប្រអប់ធីក ☑ ភិក្ខុ ឬ សាមណេរ សូមដាក់ rawGender = "បព្វជិត"។',
    `៥. ឆ្នាំសិក្សាបច្ចុប្បន្នគឺ ${referenceYear}។ សម្រាប់ fieldBoxes.enroll ដាក់កូអរដោណេ [ymin,xmin,ymax,xmax] មាត្រដ្ឋាន 0-1000 លើ «រូបទី ១ (ឯកសារពេញសន្លឹក)» ជុំវិញជួរអក្សរនីមួយៗ (ប្រយ័ត្ន៖ temple យកតែ ១ បន្ទាត់ «បាន ... វស្សា នៅវត្ត...» ប៉ុណ្ណោះ ហាមគ្របជួរឃុំ/ស្រុក/សង្ឃដីកាខាងក្រោម; ប្រឡោះណាគ្មានដាក់ null)។`,
    '៦. សម្រាប់ portraitPhotoBox៖ បើមានរូបថត ៤×៦ បិទលើជ្រុងស្ដាំខាងលើពិតប្រាកដ សូមដាក់ [ymin,xmin,ymax,xmax] (0-1000) រឹតជាប់គែមរូបថតពិត (មិនយកគែមក្រដាសសខាងក្រៅ) — បើប្រឡោះទទេដាក់ null។'
  ].join('\n');
}

function buildAutoStudentDocPrompt(referenceYear = 2026) {
  return [
    'អ្នកជាអ្នកជំនាញអានឯកសារសមណសិស្សកម្ពុជា ២ ប្រភេទ៖ (A) «ពាក្យសុំចុះឈ្មោះចូលរៀន» (enroll_form) ឬ (B) «សំបុត្រកំណើត / សំបុត្របញ្ជាក់កំណើត» (birth_cert)។',
    'ជាដំបូងសូមពិនិត្យចំណងជើងក្រដាស ដើម្បីកំណត់ "docType" ឱ្យត្រឹមត្រូវ ១០០%៖',
    '- បើក្រដាសមានចំណងជើង «ពាក្យសុំចុះឈ្មោះ» ឬមានប្រឡោះ ភិក្ខុ/សាមណេរ, វស្សា, សង្ឃដីកា/ឆាយា, ទូរស័ព្ទព្រះចៅអធិការ -> ដាក់ "docType": "enroll_form" និង "docKind": "ពាក្យសុំចុះឈ្មោះ"។',
    '- បើក្រដាសជា «សំបុត្រកំណើត / សំបុត្របញ្ជាក់កំណើត / សេចក្ដីចម្លង» -> ដាក់ "docType": "birth_cert" និង "docKind": "សំបុត្រកំណើត" (ឬប្រភេទពិត)។',
    'បញ្ជូនជា JSON សុទ្ធតាមទម្រង់ខាងក្រោម (ប្រឡោះណាគ្មានលើក្រដាស ដាក់ "")៖',
    '{',
    '  "docType": "enroll_form" ឬ "birth_cert",',
    '  "docKind": "ពាក្យសុំចុះឈ្មោះ" ឬ "សំបុត្រកំណើត" ឬ "សំបុត្របញ្ជាក់កំណើត",',
    '  "gradeText": "ថ្នាក់មត្តេយ្យ/ទី១/ទី២/ទី៣ (សម្រាប់ពាក្យសុំចុះឈ្មោះ)",',
    '  "familyName": "នាមត្រកូលសិស្ស/ទារក (អក្សរខ្មែរពិត)",',
    '  "givenName": "នាមខ្លួនសិស្ស/ទារក (អក្សរខ្មែរពិត)",',
    '  "fullName": "គោត្តនាម-នាមពេញរបស់សិស្ស/ទារក",',
    '  "nameLatin": "អក្សរឡាតាំង UPPERCASE (បើមាន)",',
    '  "rawGender": "បព្វជិត" ឬ "ប្រុស" ឬ "ស្រី",',
    '  "monkRank": "ភិក្ខុ" ឬ "សាមណេរ" ឬ "",',
    '  "dob": "DD/MM/YYYY ជាលេខអារ៉ាប់ (ថ្ងៃខែឆ្នាំកំណើតសិស្ស/ទារក មិនមែនឪពុកម្ដាយ ឬថ្ងៃចុះហត្ថលេខាទេ)",',
    '  "age": "អាយុជាលេខអារ៉ាប់ (បើមាន)",',
    '  "village": "ភូមិកំណើត (គ្មានពាក្យ ភូមិ)",',
    '  "commune": "ឃុំ/សង្កាត់កំណើត (គ្មានពាក្យ ឃុំ/សង្កាត់)",',
    '  "district": "ស្រុក/ខណ្ឌកំណើត (គ្មានពាក្យ ស្រុក/ខណ្ឌ)",',
    '  "province": "រាជធានី/ខេត្តកំណើត (គ្មានពាក្យ ខេត្ត/រាជធានី)",',
    '  "fatherName": "ឈ្មោះឪពុក (ពីសំបុត្រកំណើត បើមាន)",',
    '  "motherName": "ឈ្មោះម្ដាយ (ពីសំបុត្រកំណើត បើមាន)",',
    '  "fatherVillage": "ភូមិរបស់ឪពុកពីសំបុត្រកំណើត (គ្មានពាក្យ ភូមិ បើមាន)",',
    '  "fatherCommune": "ឃុំ/សង្កាត់របស់ឪពុក (បើមាន)",',
    '  "fatherDistrict": "ស្រុក/ក្រុង/ខណ្ឌរបស់ឪពុក (បើមាន)",',
    '  "fatherProvince": "រាជធានី/ខេត្តរបស់ឪពុក (បើមាន)",',
    '  "motherVillage": "ភូមិរបស់ម្ដាយពីសំបុត្រកំណើត (គ្មានពាក្យ ភូមិ បើមាន)",',
    '  "motherCommune": "ឃុំ/សង្កាត់របស់ម្ដាយ (បើមាន)",',
    '  "motherDistrict": "ស្រុក/ក្រុង/ខណ្ឌរបស់ម្ដាយ (បើមាន)",',
    '  "motherProvince": "រាជធានី/ខេត្តរបស់ម្ដាយ (បើមាន)",',
    '  "vassa": "ចំនួនវស្សា (បើមាន)",',
    '  "templeName": "ឈ្មោះវត្តបួស (បើមាន)",',
    '  "templeVillage": "ភូមិវត្តបួស (បើមាន)",',
    '  "templeCommune": "ឃុំ/សង្កាត់វត្តបួស (បើមាន)",',
    '  "templeDistrict": "ស្រុក/ក្រុងវត្តបួស (បើមាន)",',
    '  "templeProvince": "រាជធានី/ខេត្តវត្តបួស (បើមាន)",',
    '  "monkDocType": "សង្ឃដីកា" ឬ "ឆាយា" ឬ "",',
    '  "monkDocNo": "លេខសង្ឃដីកា/ឆាយា គ្រប់ខ្ទង់ (បើមាន)",',
    '  "studentRole": "សមណៈសិស្ស" ឬ "និស្សិត" ឬ "",',
    '  "studyPlace": "វត្តស្នាក់នៅសិក្សា (បើមាន)",',
    '  "guardianPhone": "លេខទូរស័ព្ទអាណាព្យាបាល គ្រប់ខ្ទង់ (បើមាន)",',
    '  "abbotPhone": "លេខទូរស័ព្ទព្រះចៅអធិការវត្ត គ្រប់ខ្ទង់ (បើមានច្រើនផ្តាច់ដោយ ,)",',
    '  "fieldBoxes": { "name": [ymin,xmin,ymax,xmax], "dob": [ymin,xmin,ymax,xmax], "birthplace": [ymin,xmin,ymax,xmax], "temple": [ymin,xmin,ymax,xmax], "phones": [ymin,xmin,ymax,xmax], "fatherName": [ymin,xmin,ymax,xmax], "fatherAddress": [ymin,xmin,ymax,xmax], "motherName": [ymin,xmin,ymax,xmax], "motherAddress": [ymin,xmin,ymax,xmax] },',
    '  "portraitPhotoBox": [ymin,xmin,ymax,xmax] ឬ null (តែសម្រាប់ពាក្យសុំចុះឈ្មោះដែលមានបិទរូបថត ៤×៦ ពិតនៅជ្រុងស្ដាំខាងលើ — បើជាសំបុត្រកំណើត ឬប្រឡោះទទេគ្មានរូបមនុស្ស ដាក់ null),',
    '  "confidence": 0.95',
    '}',
    'ក្បួនដាច់ខាត៖',
    '១. សម្រាប់សំបុត្រកំណើត៖ ស្រង់តែព័ត៌មានទារក/សាមីខ្លួនខាងលើសម្រាប់ឈ្មោះ ថ្ងៃកំណើត និងទីកន្លែងកំណើត (កុំច្រឡំឪពុកម្ដាយ ឬថ្ងៃចុះហត្ថលេខា)។',
    '២. សម្រាប់ពាក្យសុំចុះឈ្មោះ៖ អានអក្សរដៃពិត បំបែកទីកន្លែងកំណើតឱ្យដាច់ពីអាសយដ្ឋានវត្តបួស និងរក្សាលេខទូរស័ព្ទ/លេខសង្ឃដីកាឱ្យគ្រប់ខ្ទង់ ១០០%។',
    '៣. ហាមបង្កើត ឬស្មានទិន្នន័យដែលគ្មានលើក្រដាស — បើទទេដាក់ ""។',
    `៤. ឆ្នាំសិក្សាបច្ចុប្បន្នគឺ ${referenceYear}។ សម្រាប់ fieldBoxes ដាក់កូអរដោណេ [ymin,xmin,ymax,xmax] មាត្រដ្ឋាន 0-1000 លើ «រូបទី ១ (ឯកសារពេញសន្លឹក)» ជុំវិញប្រឡោះអក្សរពិត។`
  ].join('\n');
}

function buildPairedStudentDocsPrompt(referenceYear = 2026) {
  return [
    'អ្នកជាអ្នកជំនាញអានឯកសារសមណសិស្សកម្ពុជាជាគូ (២ សន្លឹកជាប់គ្នាជារបស់ **សមណសិស្សតែ ១ នាក់ដូចគ្នា**)៖',
    '- សន្លឹកមួយគឺ «ពាក្យសុំចុះឈ្មោះចូលរៀនសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង» (អក្សរព្រីន + សរសេរដៃ)',
    '- សន្លឹកមួយទៀតគឺ «សំបុត្រកំណើត / សំបុត្របញ្ជាក់កំណើត / សេចក្ដីចម្លង» ផ្លូវការ',
    'សូមផ្ទៀងផ្ទាត់ព័ត៌មានពីរូបទាំង ២ និងរូបពង្រីកបន្ថែម ដើម្បីបញ្ចូលគ្នាជាព័ត៌មានសិស្សតែ ១ នាក់ដែលត្រឹមត្រូវ ១០០% រួចបញ្ជូនជា JSON សុទ្ធតាមទម្រង់ខាងក្រោម៖',
    '{',
    '  "docType": "paired",',
    '  "docKind": "ពាក្យចូលរៀន + សំបុត្រកំណើត",',
    '  "image1Role": "enroll_form" ឬ "birth_cert",',
    '  "image2Role": "birth_cert" ឬ "enroll_form",',
    '  "image1RotateDeg": 0 ឬ 90 ឬ 180 ឬ 270 (មុំបង្វិលតាមទ្រនិចនាឡិកា បើរូបទី ១ នៅផ្ដេក ឬបញ្ច្រាសក្បាល — ដាក់ 0 បើឈរត្រង់ហើយ),',
    '  "image2RotateDeg": 0 ឬ 90 ឬ 180 ឬ 270 (មុំបង្វិលតាមទ្រនិចនាឡិកា បើរូបទី ២ នៅផ្ដេក ឬបញ្ច្រាសក្បាល — ដាក់ 0 បើឈរត្រង់ហើយ),',
    '  "gradeText": "ថ្នាក់មត្តេយ្យ" ឬ "ថ្នាក់ទី១" ឬ "ថ្នាក់ទី២" ឬ "ថ្នាក់ទី៣" (មើលលើពាក្យសុំចូលរៀន ត្រង់ «ថ្នាក់ទី...» និង «ថ្នាក់ឆ្នាំទី...»),',
    '  "familyName": "នាមត្រកូលរបស់ទារក/សិស្ស ជាអក្សរខ្មែរពិត (យកពីជួរ «នាមត្រកូល» ខាងលើនៃសំបុត្រកំណើត ផ្ទៀងនឹងពាក្យសុំចុះឈ្មោះ)",',
    '  "givenName": "នាមខ្លួនរបស់ទារក/សិស្ស ជាអក្សរខ្មែរពិត (យកពីជួរ «នាមខ្លួនអ្នកកើត» ខាងលើនៃសំបុត្រកំណើត ផ្ទៀងនឹងពាក្យសុំចុះឈ្មោះ)",',
    '  "fullName": "នាមត្រកូល + ដកឃ្លា + នាមខ្លួនរបស់ទារក/សិស្ស — ហាមយកឈ្មោះឪពុក!",',
    '  "nameLatin": "អក្សរឡាតាំង A-Z ដែលមានសរសេរ ឬព្រីនពិតលើក្រដាសប៉ុណ្ណោះ! បើប្រឡោះអក្សរឡាតាំងទទេទាំង ២ សន្លឹក ត្រូវដាក់ \"\" ដាច់ខាត!",',
    '  "rawGender": "បព្វជិត" ឬ "ប្រុស" ឬ "ស្រី",',
    '  "monkRank": "ភិក្ខុ" ឬ "សាមណេរ" ឬ "" (មើលប្រអប់ធីក ☑ លើពាក្យចូលរៀន),',
    '  "dob": "DD/MM/YYYY ជាលេខអារ៉ាប់ (ថ្ងៃ ខែ ឆ្នាំកំណើតរបស់ទារក/សិស្ស ផ្ទៀងទាំង ២ សន្លឹក — មិនមែនឪពុកម្ដាយ និងមិនមែនថ្ងៃចុះហត្ថលេខាឃុំទេ)",',
    '  "age": "អាយុ/ព្រះជន្មជាលេខអារ៉ាប់",',
    '  "village": "ភូមិកំណើតរបស់ទារក/សិស្សពីសំបុត្រកំណើត (គ្មានពាក្យ ភូមិ)",',
    '  "commune": "ឃុំ/សង្កាត់កំណើតរបស់ទារក/សិស្សពីសំបុត្រកំណើត (គ្មានពាក្យ ឃុំ/សង្កាត់)",',
    '  "district": "ស្រុក/ក្រុង/ខណ្ឌកំណើតរបស់ទារក/សិស្សពីសំបុត្រកំណើត (គ្មានពាក្យ ស្រុក/ក្រុង/ខណ្ឌ)",',
    '  "province": "រាជធានី/ខេត្តកំណើតរបស់ទារក/សិស្សពីសំបុត្រកំណើត (គ្មានពាក្យ ខេត្ត/រាជធានី)",',
    '  "fatherName": "នាមត្រកូល និងនាមខ្លួនរបស់ឪពុក (ពីប្រឡោះ «ឪពុក» ពាក់កណ្ដាលក្រោមសំបុត្រកំណើត)",',
    '  "motherName": "នាមត្រកូល និងនាមខ្លួនរបស់ម្ដាយ (ពីប្រឡោះ «ម្ដាយ» ពាក់កណ្ដាលក្រោមសំបុត្រកំណើត)",',
    '  "fatherVillage": "ភូមិរបស់ឪពុក (ពីជួរទីកន្លែងកំណើតឪពុក ផ្នែកក្រោមឆ្វេងសំបុត្រកំណើត គ្មានពាក្យ ភូមិ)",',
    '  "fatherCommune": "ឃុំ/សង្កាត់របស់ឪពុក (គ្មានពាក្យ ឃុំ/សង្កាត់)",',
    '  "fatherDistrict": "ស្រុក/ក្រុង/ខណ្ឌរបស់ឪពុក (គ្មានពាក្យ ស្រុក/ក្រុង/ខណ្ឌ)",',
    '  "fatherProvince": "រាជធានី/ខេត្តរបស់ឪពុក (គ្មានពាក្យ ខេត្ត/រាជធានី)",',
    '  "motherVillage": "ភូមិរបស់ម្ដាយ (ពីជួរទីកន្លែងកំណើតម្ដាយ ផ្នែកក្រោមស្ដាំសំបុត្រកំណើត គ្មានពាក្យ ភូមិ)",',
    '  "motherCommune": "ឃុំ/សង្កាត់របស់ម្ដាយ (គ្មានពាក្យ ឃុំ/សង្កាត់)",',
    '  "motherDistrict": "ស្រុក/ក្រុង/ខណ្ឌរបស់ម្ដាយ (គ្មានពាក្យ ស្រុក/ក្រុង/ខណ្ឌ)",',
    '  "motherProvince": "រាជធានី/ខេត្តរបស់ម្ដាយ (គ្មានពាក្យ ខេត្ត/រាជធានី)",',
    '  "vassa": "ចំនួនវស្សា ជាលេខអារ៉ាប់ (ពីពាក្យចូលរៀន)",',
    '  "templeName": "ឈ្មោះវត្តបួស (អានតួអក្សរដៃពិតត្រង់ «បាន ... វស្សា នៅវត្ត...» លើពាក្យចូលរៀន ហាមស្មានឈ្មោះវត្តផ្សេង)",',
    '  "templeVillage": "ភូមិវត្តបួស (គ្មានពាក្យ ភូមិ)",',
    '  "templeCommune": "ឃុំ/សង្កាត់វត្តបួស",',
    '  "templeDistrict": "ស្រុក/ក្រុងវត្តបួស",',
    '  "templeProvince": "រាជធានី/ខេត្តវត្តបួស",',
    '  "monkDocType": "សង្ឃដីកា" ឬ "ឆាយា" ឬ "",',
    '  "monkDocNo": "លេខសង្ឃដីកា/ឆាយា គ្រប់ខ្ទង់ជាលេខអារ៉ាប់ (បើទទេដាក់ \"\")",',
    '  "studentRole": "សមណៈសិស្ស" ឬ "និស្សិត" ឬ "",',
    '  "studyPlace": "ឈ្មោះវត្តស្នាក់នៅសិក្សា (ត្រង់ «ជាសមណៈសិស្ស/និស្សិត នៅ ...»)",',
    '  "guardianPhone": "លេខទូរស័ព្ទអាណាព្យាបាល គ្រប់ខ្ទង់ជាលេខអារ៉ាប់ (បើទទេដាក់ \"\")",',
    '  "abbotPhone": "លេខទូរស័ព្ទព្រះចៅអធិការវត្ត គ្រប់ខ្ទង់ជាលេខអារ៉ាប់ (បើទទេដាក់ \"\")",',
    '  "fieldBoxes": {',
    '    "enroll": { "name": [ymin,xmin,ymax,xmax], "dob": [ymin,xmin,ymax,xmax], "birthplace": [ymin,xmin,ymax,xmax], "temple": [ymin,xmin,ymax,xmax], "monkDocNo": [ymin,xmin,ymax,xmax], "guardianPhone": [ymin,xmin,ymax,xmax], "abbotPhone": [ymin,xmin,ymax,xmax] },',
    '    "birth": { "name": [ymin,xmin,ymax,xmax], "dob": [ymin,xmin,ymax,xmax], "birthplace": [ymin,xmin,ymax,xmax], "fatherName": [ymin,xmin,ymax,xmax], "fatherAddress": [ymin,xmin,ymax,xmax], "motherName": [ymin,xmin,ymax,xmax], "motherAddress": [ymin,xmin,ymax,xmax] }',
    '  },',
    '  "portraitPhotoBox": [ymin,xmin,ymax,xmax] ឬ null (កូអរដោណេ 0-1000 លើ «ពាក្យសុំចុះឈ្មោះពេញសន្លឹក» រឹតជាប់គែមរូបថត ៤×៦ ពិតដែលបិទនៅជ្រុងស្ដាំខាងលើ — បើប្រឡោះទទេគ្មានមនុស្ស ត្រូវដាក់ null ដាច់ខាត!),',
    '  "confidence": 0.96',
    '}',
    'ក្បួនដាច់ខាត ៧ ចំណុច (ត្រូវគោរព ១០០%)៖',
    '១. **ហាមច្រឡំឈ្មោះសិស្សជាមួយឈ្មោះឪពុក**៖ លើសំបុត្រកំណើត តារាងចែកជា ២ ផ្នែក — ផ្នែកខាងលើ (ជួរ «នាមត្រកូល» + «នាមខ្លួនអ្នកកើត») គឺជា **សិស្ស/ទារក**; ផ្នែកខាងក្រោម (ក្រោមបន្ទាត់ «ឪពុក ម្ដាយ») គឺជា **ឪពុក និង ម្ដាយ**។ ត្រូវផ្ទៀងឈ្មោះសិស្សទាំង ៣ កន្លែង៖ (ក) ជួរខាងលើសំបុត្រកំណើត + (ខ) បន្ទាត់ «ខ្ញុំព្រះករុណាគោត្តនាម-នាម...» លើពាក្យចូលរៀន + (គ) ឈ្មោះក្រោមហត្ថលេខាខាងក្រោមស្ដាំលើពាក្យចូលរៀន!',
    '២. **ថ្ងៃខែឆ្នាំកំណើត (dob) ត្រូវត្រឹមត្រូវ ១០០% ទាំងថ្ងៃ ខែ ឆ្នាំ**៖ ផ្ទៀងជួរ «ថ្ងៃ ខែ ឆ្នាំកំណើត» របស់ទារកលើសំបុត្រកំណើត ជាមួយជួរ «កើតថ្ងៃទី... ខែ... ឆ្នាំ...» លើពាក្យចូលរៀន (ហាមច្រឡំថ្ងៃកំណើតឪពុកម្ដាយ ឬថ្ងៃចុះហត្ថលេខាខាងក្រោមសំបុត្រកំណើត!)។ តារាងខែខ្មែរ៖ មករា=01, កុម្ភៈ=02, មីនា=03, មេសា=04, ឧសភា=05, មិថុនា=06, កក្កដា=07, សីហា=08, កញ្ញា=09, តុលា=10, វិច្ឆិកា=11, ធ្នូ=12។ ប្រយ័ត្នលេខខ្មែរ ០ (0) vs ១ (1) vs ៦ (6) vs ៩ (9)។',
    '៣. **ថ្នាក់រៀន (gradeText)**៖ មើលអក្សរដៃត្រង់ ២ កន្លែងលើពាក្យចូលរៀន («ថ្នាក់ទី...» នៅចំណងជើង និង «ថ្នាក់ឆ្នាំទី...» នៅផ្នែកកណ្ដាល)។ បើសរសេរ មត្តេយ្យ / មត្ដេយ្យ ត្រូវដាក់ "ថ្នាក់មត្តេយ្យ" (ហាមស្មានដាក់ ថ្នាក់ទី១)!',
    '៤. **ហាមបកប្រែអក្សរឡាតាំងដោយខ្លួនឯង**៖ បើប្រឡោះ «អក្សរឡាតាំង» ទទេលើពាក្យចូលរៀន និងទទេលើសំបុត្រកំណើត ត្រូវតែដាក់ "nameLatin": "" ដាច់ខាត! ហាមបកប្រែឈ្មោះខ្មែរទៅជាអក្សរឡាតាំងខ្លួនឯងឡើយ។',
    '៥. **អានព្យញ្ជនៈខ្មែរ ទឹកប៊ិចខៀវ និងឈ្មោះវត្តឱ្យច្បាស់តាមរូបពង្រីក**៖ ពិនិត្យអក្សរព្រីនលើសំបុត្រកំណើត និងផ្ទៀងនឹងទឹកប៊ិចដៃលើពាក្យចូលរៀនឱ្យច្បាស់លាស់ (ប្រយ័ត្នអក្សរស្រដៀងគ្នា៖ ម vs ធ, ស vs ន, ឡ vs ញ, ធ vs ដ vs ទ, ក vs គ, ឆ vs ថ) — លើពាក្យចូលរៀនសូមផ្ដោតលើទឹកប៊ិចសរសេរដៃ កុំឱ្យចុចៗខ្មៅក្រោមបន្ទាត់រំខានការអានឈ្មោះសិស្ស ឈ្មោះវត្តបួស (templeName) និងវត្តស្នាក់នៅ (studyPlace)។',
    '៦. **បំបែកអាសយដ្ឋាន ៣ ផ្នែកឱ្យដាច់ពីគ្នា**៖ (ក) ទីកន្លែងកំណើតទារកខាងលើសំបុត្រកំណើត → village/commune/district/province; (ខ) ទីកន្លែងកំណើតឪពុក (ប្រឡោះក្រោមឆ្វេងសំបុត្រកំណើត — មើលលើរូបពង្រីកផ្នែកឪពុកម្ដាយ) → fatherVillage/fatherCommune/fatherDistrict/fatherProvince និងទីកន្លែងកំណើតម្ដាយ (ប្រឡោះក្រោមស្ដាំសំបុត្រកំណើត — អានយ៉ាងហ្មត់ចត់លើរូបពង្រីកផ្នែកឪពុកម្ដាយ ដោយប្រៀបធៀបនឹងខេត្ត/ស្រុក/ឃុំលើពាក្យសុំចូលរៀនបើរាងព្រិល) → motherVillage/motherCommune/motherDistrict/motherProvince; (គ) អាសយដ្ឋានវត្តបួសលើពាក្យចូលរៀន → templeVillage/templeCommune/templeDistrict/templeProvince។ ប្រឡោះណាគ្មានលើក្រដាសដាក់ "" ហាមស្មាន។',
    '៧. ប្រាប់ image1Role និង image2Role តាមការពិត (enroll_form ឬ birth_cert)។',
    `៨. **ផ្ទៀងទិសរូបជាន់ទី ២ (image1RotateDeg / image2RotateDeg)**៖ បើរូបណាមួយឈរត្រង់ហើយដាក់ 0។ បើឃើញរូបណាមួយនៅផ្ដេក (90°/270°) ឬបញ្ច្រាសក្បាល 180° (ត្រាមូលនៅលើឆ្វេង ព្រះសង្ហារនៅក្រោម) ត្រូវដាក់មុំត្រូវបង្វិលតាមទ្រនិចនាឡិកា (90, 180, ឬ 270) ឱ្យច្បាស់! ឆ្នាំសិក្សាបច្ចុប្បន្នគឺ ${referenceYear}។`,
    '៩. **កូអរដោណេផ្ទៀងផ្ទាត់ (fieldBoxes)**៖ ដាក់ [ymin,xmin,ymax,xmax] មាត្រដ្ឋាន 0-1000 លើរូបពេញសន្លឹកនីមួយៗ (មិនមែនរូបពង្រីកទេ) — `fieldBoxes.enroll` យោងលើ «រូបទី ១ (ពាក្យសុំចុះឈ្មោះពេញសន្លឹក)» ដោយ `temple` យក **តែ ១ បន្ទាត់ «បាន ... វស្សា នៅវត្ត...»** (ហាមយកជួរឃុំ/ស្រុក/សង្ឃដីកាខាងក្រោម!) និង `fieldBoxes.birth` យោងលើ «រូបទី ២ (សំបុត្រកំណើតពេញសន្លឹក)» ដោយ `fatherAddress`/`motherAddress` គ្របអស់ទាំង ២ បន្ទាត់ (ភូមិ ឃុំ ស្រុក ខេត្ត) ហើយញែកជួរឈរឪពុក (ឆ្វេង) ដាច់ពីជួរឈរម្ដាយ (ស្ដាំ)។'
  ].join('\n');
}

function normalizeParsedStudentScan(parsed, { referenceYear = 2026, monkMaleDefault = true, scanMode = 'auto' } = {}) {
  const obj = Array.isArray(parsed) ? (parsed[0] || {}) : (parsed || {});
  const rawDocType = cleanText(obj.docType || '').toLowerCase();
  const rawDocKind = cleanText(obj.docKind || '');
  const resolvedDocType =
    scanMode === 'paired'
      ? 'paired'
      : scanMode === 'enroll_form'
        ? 'enroll_form'
        : scanMode === 'birth_cert'
          ? 'birth_cert'
          : rawDocType === 'enroll_form' || rawDocKind.includes('ចុះឈ្មោះ')
            ? 'enroll_form'
            : 'birth_cert';

  const name = buildStudentFullName(obj.familyName, obj.givenName, obj.fullName);
  const dob = normalizeBirthCertDob(obj.dob || obj.dateOfBirth || '');
  const calcAge = calculateAgeFromDob(dob, referenceYear);
  const explicitAge = toArabicDigits(cleanText(obj.age || '')).replace(/[^0-9]/g, '');
  const age = calcAge || (Number(explicitAge) >= 5 && Number(explicitAge) <= 60 ? explicitAge : '');
  const rawGender = cleanText(obj.rawGender || obj.gender || '');
  const gender = normalizeBirthCertGender(rawGender, { monkMaleDefault });
  const detectedGradeKey = normalizeGradeKeyFromScan(obj.gradeText || obj.grade || '');

  const fatherName = cleanText(obj.fatherName || '');
  const motherName = cleanText(obj.motherName || '');
  const parentPhones = normalizePhoneListFromScan(obj.guardianPhone || obj.phone || '');
  const abbotPhones = normalizePhoneListFromScan(obj.abbotPhone || '');

  const childAddress = {
    village: stripAdminPrefix(obj.village || '', 'village'),
    commune: stripAdminPrefix(obj.commune || '', 'commune'),
    district: stripAdminPrefix(obj.district || '', 'district'),
    province: stripAdminPrefix(obj.province || '', 'province')
  };
  const fatherAddress = {
    village: stripAdminPrefix(obj.fatherVillage || '', 'village'),
    commune: stripAdminPrefix(obj.fatherCommune || '', 'commune'),
    district: stripAdminPrefix(obj.fatherDistrict || '', 'district'),
    province: stripAdminPrefix(obj.fatherProvince || '', 'province')
  };
  const motherAddress = {
    village: stripAdminPrefix(obj.motherVillage || '', 'village'),
    commune: stripAdminPrefix(obj.motherCommune || '', 'commune'),
    district: stripAdminPrefix(obj.motherDistrict || '', 'district'),
    province: stripAdminPrefix(obj.motherProvince || '', 'province')
  };
  const templeVillage = stripAdminPrefix(obj.templeVillage || '', 'village');
  const templeCommune = stripAdminPrefix(obj.templeCommune || '', 'commune');
  const templeDistrict = stripAdminPrefix(obj.templeDistrict || '', 'district');
  const templeProvince = stripAdminPrefix(obj.templeProvince || '', 'province');

  const hasAddr = (a) => Boolean(a && (a.village || a.commune || a.district || a.province));
  const samePlace = (a, b) => Boolean(a && b && a.replace(/\s+/g, '') === b.replace(/\s+/g, ''));

  let guardianAddress = { village: '', commune: '', district: '', province: '' };
  let guardianAddressSource = '';
  if (hasAddr(fatherAddress) && hasAddr(motherAddress)) {
    const motherMatchesForm =
      samePlace(motherAddress.province, templeProvince) || samePlace(motherAddress.district, templeDistrict);
    const fatherMatchesForm =
      samePlace(fatherAddress.province, templeProvince) || samePlace(fatherAddress.district, templeDistrict);
    if (motherMatchesForm && !fatherMatchesForm) {
      guardianAddress = motherAddress;
      guardianAddressSource = 'mother';
    } else {
      guardianAddress = fatherAddress;
      guardianAddressSource = 'father';
    }
  } else if (hasAddr(fatherAddress)) {
    guardianAddress = fatherAddress;
    guardianAddressSource = 'father';
  } else if (hasAddr(motherAddress)) {
    guardianAddress = motherAddress;
    guardianAddressSource = 'mother';
  } else if (hasAddr(childAddress)) {
    guardianAddress = childAddress;
    guardianAddressSource = 'student';
  }

  // Assign phone slots cleanly with accurate owner tags ((ឪ/ម) vs (វត្ត))
  const phoneSlots = [];
  parentPhones.forEach((p) => phoneSlots.push({ phone: p, owner: 'parents' }));
  abbotPhones.forEach((p) => phoneSlots.push({ phone: p, owner: 'abbot' }));
  const slot0 = phoneSlots[0] || { phone: '', owner: 'parents' };
  const slot1 = phoneSlots[1] || { phone: '', owner: slot0.owner === 'abbot' ? 'parents' : 'abbot' };
  const slot2 = phoneSlots[2] || { phone: '', owner: 'abbot' };

  const monkRank = cleanText(obj.monkRank || '');
  const monkDocType = cleanText(obj.monkDocType || '');
  const studentRole = cleanText(obj.studentRole || '');

  const image1Role = cleanText(obj.image1Role || '').toLowerCase();
  const image2Role = cleanText(obj.image2Role || '').toLowerCase();
  const swappedOrder = image1Role === 'birth_cert' && image2Role === 'enroll_form';
  const fieldBoxes = sanitizeFieldBoxes(obj.fieldBoxes, {
    defaultRole: resolvedDocType === 'enroll_form' ? 'enroll' : 'birth',
    swappedOrder
  });
  const hasExplicitPortraitKey = Object.prototype.hasOwnProperty.call(obj, 'portraitPhotoBox');
  const portraitPhotoBox = hasExplicitPortraitKey
    ? obj.portraitPhotoBox === null
      ? null
      : sanitizePortraitPhotoBox(obj.portraitPhotoBox)
    : undefined;

  return {
    docType: resolvedDocType,
    docKind:
      rawDocKind ||
      (resolvedDocType === 'paired'
        ? 'ពាក្យចូលរៀន + សំបុត្រកំណើត'
        : resolvedDocType === 'enroll_form'
          ? 'ពាក្យសុំចុះឈ្មោះ'
          : 'សំបុត្រកំណើត'),
    swappedOrder,
    fieldBoxes,
    portraitPhotoBox,
    detectedGradeKey,
    rawGender,
    fatherName,
    motherName,
    fatherAddress,
    motherAddress,
    guardianAddressSource,
    confidence: Number.isFinite(Number(obj.confidence)) ? Number(obj.confidence) : 0.9,
    profile: {
      name,
      nameLatin: cleanText(obj.nameLatin || '').toUpperCase(),
      gender: monkRank === 'ភិក្ខុ' || monkRank === 'សាមណេរ' ? 'បព្វជិត' : gender,
      monkRank: monkRank === 'ភិក្ខុ' || monkRank === 'សាមណេរ' ? monkRank : '',
      vassa: toArabicDigits(cleanText(obj.vassa || '')).replace(/[^0-9]/g, ''),
      templeName: cleanText(obj.templeName || ''),
      templeVillage,
      templeCommune,
      templeDistrict,
      templeProvince,
      monkDocType: monkDocType === 'ឆាយា' ? 'ឆាយា' : monkDocType === 'សង្ឃដីកា' ? 'សង្ឃដីកា' : '',
      monkDocNo: toArabicDigits(cleanText(obj.monkDocNo || '')).replace(/[^0-9A-Za-z/-]/g, ''),
      studentRole: studentRole === 'និស្សិត' ? 'និស្សិត' : studentRole === 'សមណៈសិស្ស' ? 'សមណៈសិស្ស' : '',
      studyPlace: 'វត្តខេមវ័ន (បឹងស្នាយ)',
      status: 'ថ្មី',
      dob,
      age,
      village: childAddress.village,
      commune: childAddress.commune,
      district: childAddress.district,
      province: childAddress.province,
      fatherName,
      motherName,
      fatherVillage: fatherAddress.village,
      fatherCommune: fatherAddress.commune,
      fatherDistrict: fatherAddress.district,
      fatherProvince: fatherAddress.province,
      motherVillage: motherAddress.village,
      motherCommune: motherAddress.commune,
      motherDistrict: motherAddress.district,
      motherProvince: motherAddress.province,
      guardianVillage: guardianAddress.village,
      guardianCommune: guardianAddress.commune,
      guardianDistrict: guardianAddress.district,
      guardianProvince: guardianAddress.province,
      guardianPhone: slot0.phone,
      guardianPhoneOwner: slot0.owner,
      secondaryPhone: slot1.phone,
      secondaryPhoneOwner: slot1.owner,
      thirdPhone: slot2.phone,
      thirdPhoneOwner: slot2.owner
    }
  };
}

/**
 * Scan a Student Document photo — supports Auto-Detect ('auto'), Birth Certificate ('birth_cert'),
 * OR handwritten Student Enrollment Form ('enroll_form' / Image 3).
 * Auto-orients sideways photos, sends full image + contrast-enhanced zoom crop, and preserves exact digits.
 */
function extractDataUrlString(input) {
  if (!input) return '';
  if (typeof input === 'string') return input;
  if (typeof input === 'object' && typeof input.dataUrl === 'string') return input.dataUrl;
  return '';
}

export async function scanStudentDocumentImage({
  dataUrl,
  originalFileSizeBytes: _originalFileSizeBytes = 0,
  referenceYear = 2026,
  scanMode = 'auto', // 'auto' | 'birth_cert' | 'enroll_form'
  monkMaleDefault = true,
  skipAutoOrient = false,
  skipPreClassify = false,
  apiKey = '',
  onStage = null,
  onProgress = null
}) {
  const safeDataUrl = extractDataUrlString(dataUrl);
  if (!safeDataUrl) {
    throw new Error('មិនមានរូបភាពសម្រាប់ស្កេនទេ');
  }

  const effectiveKey = apiKey || getStoredApiKey() || '';
  setScanInProgress(true);
  try {
    let workingDataUrl = safeDataUrl;
    let rotatedDegrees = 0;
    let detectedRole = scanMode === 'auto' ? '' : scanMode;

    // 1. Auto-orient & pre-classify sheet role (skipped cleanly when already classified by organizeAndPairStagedSheets)
    if (!skipAutoOrient || (!skipPreClassify && scanMode === 'auto')) {
      onStage?.('orienting');
      onProgress?.({ pct: 8, stage: 'orienting', label: 'កំពុងពិនិត្យទិស និងប្រភេទក្រដាស...' });
      try {
        const orientRes = await detectStudentDocOrientationAndRole(workingDataUrl, effectiveKey);
        if (orientRes?.docRole && scanMode === 'auto') {
          detectedRole = orientRes.docRole;
        }
        if (!skipAutoOrient && orientRes && [90, 180, 270].includes(orientRes.degrees)) {
          const rot = await rotateImageDataUrl(workingDataUrl, orientRes.degrees, 2000);
          if (rot?.dataUrl) {
            workingDataUrl = rot.dataUrl;
            rotatedDegrees = orientRes.degrees;
          }
        }
      } catch {
        // Orientation hint is best-effort; continue with original image
      }
      onProgress?.({ pct: 28, stage: 'preparing', label: 'ពិនិត្យទិសរួចរាល់ — កំពុងពង្រីករូបច្បាស់...' });
    } else {
      onProgress?.({ pct: 38, stage: 'preparing', label: 'កំពុងរៀបចំរូបពង្រីកច្បាស់...' });
    }

    // 2. Prepare crisp high-detail image + targeted focus crop(s) matching actual document role
    const isEnrollDoc = detectedRole === 'enroll_form';
    const [prepared, focusCropBase64, parentsCropBase64] = await Promise.all([
      prepareHighDetailDocImage(workingDataUrl, 1600, 0.84),
      isEnrollDoc
        ? createEnrollFormHandwrittenZoneCrop(workingDataUrl)
        : createBirthCertChildZoneCrop(workingDataUrl),
      isEnrollDoc
        ? Promise.resolve(null)
        : createBirthCertParentsZoneCrop(workingDataUrl)
    ]);

    onStage?.('reading');
    onProgress?.({ pct: 46, stage: 'reading', label: 'កំពុងផ្ញើទៅ Google AI អានឯកសារ...' });

    const effectiveMode = detectedRole || scanMode;
    const promptText =
      effectiveMode === 'enroll_form'
        ? buildEnrollFormPrompt(referenceYear)
        : effectiveMode === 'birth_cert'
          ? buildBirthCertPrompt(referenceYear)
          : buildAutoStudentDocPrompt(referenceYear);

    const parts = [
      { text: promptText },
      { text: 'រូបទី ១ (ឯកសារពេញសន្លឹក):' },
      { inlineData: { mimeType: prepared.mimeType || 'image/jpeg', data: prepared.base64 } }
    ];

    if (focusCropBase64) {
      parts.push({
        text: isEnrollDoc
          ? 'រូបទី ២ (ពង្រីកច្បាស់ផ្នែកអក្សរដៃលើពាក្យសុំចូលរៀន):'
          : 'រូបទី ២ (ពង្រីកច្បាស់ផ្នែកខាងលើសំបុត្រកំណើត — ឈ្មោះទារក, ថ្ងៃកំណើត, ទីកន្លែងកំណើត):'
      });
      parts.push({ inlineData: { mimeType: 'image/jpeg', data: focusCropBase64 } });
    }
    if (parentsCropBase64) {
      parts.push({ text: 'រូបទី ៣ (ពង្រីកច្បាស់ផ្នែកឪពុក-ឆ្វេង និងម្ដាយ-ស្ដាំ នៅខាងក្រោមសំបុត្រកំណើត):' });
      parts.push({ inlineData: { mimeType: 'image/jpeg', data: parentsCropBase64 } });
    }

    const parsed = await callStudentDocOcrWithQualityFirst({
      parts,
      apiKey: effectiveKey,
      thinkingBudget: 1280,
      thinkingLevel: 'MEDIUM',
      timeoutMs: 28000,
      hedgeDelayMs: 9000
    });

    onProgress?.({ pct: 97, stage: 'parsing', label: 'ទទួលលទ្ធផល — កំពុងបំពេញទិន្នន័យ...' });
    const normalized = normalizeParsedStudentScan(parsed, { referenceYear, monkMaleDefault, scanMode: effectiveMode });

    let autoPortrait = null;
    if (normalized.docType === 'enroll_form') {
      try {
        autoPortrait = await extractAutoPortrait4x6FromEnrollDoc(workingDataUrl, {
          aiPortraitBox: normalized.portraitPhotoBox,
          allowLocalFallback: true
        });
      } catch {
        autoPortrait = null;
      }
    }

    onProgress?.({ pct: 100, stage: 'done', label: 'រួចរាល់!' });
    return {
      rotatedDataUrl: workingDataUrl,
      rotatedDegrees,
      ...normalized,
      portraitPhotoDataUrl: autoPortrait?.dataUrl || '',
      portraitPhotoBox: autoPortrait?.box || normalized.portraitPhotoBox || null
    };
  } catch (err) {
    throw new Error(formatKhmerScanError(err));
  } finally {
    setScanInProgress(false);
  }
}

/**
 * Scan BOTH paired documents of 1 student (Enrollment Form + Birth Certificate) in ONE single Gemini request!
 * 2x faster, 1/2 API calls, pre-classifies roles BEFORE cropping so reverse-order uploads get the EXACT
 * same high-res crops and consistent accuracy as normal-order uploads!
 */
export async function scanStudentDocumentPair({
  enrollDataUrl = '',
  enrollFileSize = 0,
  birthCertDataUrl = '',
  birthCertFileSize = 0,
  referenceYear = 2026,
  monkMaleDefault = true,
  skipAutoOrient = false,
  skipPreClassify = false,
  apiKey = '',
  onStage = null,
  onProgress = null
}) {
  const safeEnrollUrl = extractDataUrlString(enrollDataUrl);
  const safeBirthUrl = extractDataUrlString(birthCertDataUrl);
  const hasEnroll = Boolean(safeEnrollUrl);
  const hasBirth = Boolean(safeBirthUrl);
  if (!hasEnroll && !hasBirth) {
    throw new Error('មិនមានរូបភាពសម្រាប់ស្កេនទេ');
  }

  // Single-sheet fallback when student packet only has 1 sheet
  if (hasEnroll && !hasBirth) {
    const res = await scanStudentDocumentImage({
      dataUrl: safeEnrollUrl,
      originalFileSizeBytes: enrollFileSize,
      referenceYear,
      scanMode: skipPreClassify ? 'enroll_form' : 'auto',
      monkMaleDefault,
      skipAutoOrient,
      skipPreClassify,
      apiKey,
      onStage,
      onProgress
    });
    const isActuallyBirth = res.docType === 'birth_cert';
    return {
      ...res,
      enrollDataUrl: isActuallyBirth ? '' : res.rotatedDataUrl,
      birthCertDataUrl: isActuallyBirth ? res.rotatedDataUrl : '',
      swappedOrder: isActuallyBirth
    };
  }

  if (!hasEnroll && hasBirth) {
    const res = await scanStudentDocumentImage({
      dataUrl: safeBirthUrl,
      originalFileSizeBytes: birthCertFileSize,
      referenceYear,
      scanMode: skipPreClassify ? 'birth_cert' : 'auto',
      monkMaleDefault,
      skipAutoOrient,
      skipPreClassify,
      apiKey,
      onStage,
      onProgress
    });
    const isActuallyEnroll = res.docType === 'enroll_form';
    return {
      ...res,
      enrollDataUrl: isActuallyEnroll ? res.rotatedDataUrl : '',
      birthCertDataUrl: isActuallyEnroll ? '' : res.rotatedDataUrl,
      swappedOrder: isActuallyEnroll
    };
  }

  // Paired 2-sheet combined OCR in ONE call
  const effectiveKey = apiKey || getStoredApiKey() || '';
  setScanInProgress(true);
  try {
    let workingEnrollUrl = safeEnrollUrl;
    let workingBirthUrl = safeBirthUrl;
    let preSwapped = false;

    if (!skipPreClassify) {
      const orientAndClassify = async (url, onFinishedOne) => {
        try {
          const res = await detectStudentDocOrientationAndRole(url, effectiveKey);
          let finalUrl = url;
          if (!skipAutoOrient && res && [90, 180, 270].includes(res.degrees)) {
            const rot = await rotateImageDataUrl(url, res.degrees, 2000);
            if (rot?.dataUrl) finalUrl = rot.dataUrl;
          }
          onFinishedOne?.();
          return { url: finalUrl, docRole: res?.docRole || '' };
        } catch {
          onFinishedOne?.();
          return { url, docRole: '' };
        }
      };

      onStage?.('orienting');
      onProgress?.({
        pct: 6,
        stage: 'orienting',
        label: skipAutoOrient
          ? 'កំពុងផ្ទៀងប្រភេទក្រដាសទាំង ២ សន្លឹក...'
          : 'កំពុងពិនិត្យទិស និងប្រភេទក្រដាសទាំង ២ សន្លឹក...'
      });

      let doneOrientCount = 0;
      const bumpOrientProgress = () => {
        doneOrientCount += 1;
        onProgress?.({
          pct: doneOrientCount === 1 ? 18 : 30,
          stage: 'orienting',
          label:
            doneOrientCount === 1
              ? 'ពិនិត្យសន្លឹកទី ១ រួចរាល់ (១/២)...'
              : 'តម្រង់ទិស & ស្គាល់ប្រភេទក្រដាសទាំង ២ រួចរាល់ ✓'
        });
      };

      const [sheet1Meta, sheet2Meta] = await Promise.all([
        orientAndClassify(workingEnrollUrl, bumpOrientProgress),
        orientAndClassify(workingBirthUrl, bumpOrientProgress)
      ]);

      workingEnrollUrl = sheet1Meta.url;
      workingBirthUrl = sheet2Meta.url;

      // CRITICAL CONSISTENCY FIX: If user uploaded Birth Cert first and Enroll Form second,
      // swap them BEFORE cropping so EVERY zoom crop hits the exact right document zone 100% of the time!
      if (sheet1Meta.docRole === 'birth_cert' && sheet2Meta.docRole === 'enroll_form') {
        const tmp = workingEnrollUrl;
        workingEnrollUrl = workingBirthUrl;
        workingBirthUrl = tmp;
        preSwapped = true;
      }
    } else {
      onStage?.('preparing');
      onProgress?.({
        pct: 36,
        stage: 'preparing',
        label: 'ញែកប្រភេទ & ចាប់គូរួច — កំពុងពង្រីករូបច្បាស់...'
      });
    }

    const runPairedOcrPass = async (curEnrollUrl, curBirthUrl, { allowOrientRetry = true } = {}) => {
      onStage?.('preparing');
      onProgress?.({
        pct: allowOrientRetry ? 38 : 58,
        stage: 'preparing',
        label: allowOrientRetry
          ? 'កំពុងបង្កើតរូបពង្រីកច្បាស់ ៣ ផ្នែក (ពាក្យចូលរៀន + ទារក + ឪពុកម្ដាយ)...'
          : 'បង្វិលឈរត្រង់រួច — កំពុងបង្កើតរូបពង្រីកជុំទី ២...'
      });

      const [enrollPrepared, birthPrepared, enrollHandwrittenCrop, birthChildTopCrop, birthParentsCrop] = await Promise.all([
        prepareHighDetailDocImage(curEnrollUrl, 1550, 0.84),
        prepareHighDetailDocImage(curBirthUrl, 1550, 0.84),
        createEnrollFormHandwrittenZoneCrop(curEnrollUrl),
        createBirthCertChildZoneCrop(curBirthUrl),
        createBirthCertParentsZoneCrop(curBirthUrl)
      ]);

      onStage?.('reading');
      onProgress?.({
        pct: allowOrientRetry ? 48 : 66,
        stage: 'reading',
        label: allowOrientRetry
          ? 'កំពុងឱ្យ Google AI អានផ្ទៀងផ្ទាត់ ២ សន្លឹកបញ្ចូលគ្នា...'
          : 'កំពុងឱ្យ Google AI អានផ្ទៀងផ្ទាត់ជុំទី ២ (ឈរត្រង់ ១០០%)...'
      });

      const parts = [
        { text: buildPairedStudentDocsPrompt(referenceYear) },
        { text: 'រូបទី ១ (ពាក្យសុំចុះឈ្មោះចូលរៀនពេញសន្លឹក):' },
        { inlineData: { mimeType: enrollPrepared.mimeType || 'image/jpeg', data: enrollPrepared.base64 } }
      ];

      if (enrollHandwrittenCrop) {
        parts.push({ text: 'រូបពង្រីកផ្នែកអក្សរដៃនៃពាក្យសុំចូលរៀន (ថ្នាក់, ឈ្មោះ, ថ្ងៃកំណើត, វត្តបួស, វត្តស្នាក់នៅ, លេខទូរសព្ទ):' });
        parts.push({ inlineData: { mimeType: 'image/jpeg', data: enrollHandwrittenCrop } });
      }

      parts.push({ text: 'រូបទី ២ (សំបុត្រកំណើតពេញសន្លឹក):' });
      parts.push({ inlineData: { mimeType: birthPrepared.mimeType || 'image/jpeg', data: birthPrepared.base64 } });

      if (birthChildTopCrop) {
        parts.push({ text: 'រូបពង្រីកច្បាស់ផ្នែកខាងលើសំបុត្រកំណើត — នាមត្រកូល, នាមខ្លួនអ្នកកើត, ភេទ, ថ្ងៃខែឆ្នាំកំណើត និងទីកន្លែងកំណើតទារក:' });
        parts.push({ inlineData: { mimeType: 'image/jpeg', data: birthChildTopCrop } });
      }

      if (birthParentsCrop) {
        parts.push({ text: 'រូបពង្រីកច្បាស់ជួរឪពុក (ប្រឡោះឆ្វេង) និងម្ដាយ (ប្រឡោះស្ដាំ) នៃសំបុត្រកំណើត — ឈ្មោះ និងទីកន្លែងកំណើត ភូមិ/ឃុំ/ស្រុក/ខេត្ត:' });
        parts.push({ inlineData: { mimeType: 'image/jpeg', data: birthParentsCrop } });
      }

      const parsed = await callStudentDocOcrWithQualityFirst({
        parts,
        apiKey: effectiveKey,
        thinkingBudget: 1536,
        thinkingLevel: 'MEDIUM',
        timeoutMs: 36000,
        hedgeDelayMs: 11000
      });

      // Layer 2 Safety Net: if main OCR detects either sheet is STILL sideways (90/270) or upside-down (180),
      // rotate upright automatically and run Pass 2 once with fresh upright zoom crops!
      const rawObj = Array.isArray(parsed) ? (parsed[0] || {}) : (parsed || {});
      const rot1 = [90, 180, 270].includes(Number(rawObj?.image1RotateDeg)) ? Number(rawObj.image1RotateDeg) : 0;
      const rot2 = [90, 180, 270].includes(Number(rawObj?.image2RotateDeg)) ? Number(rawObj.image2RotateDeg) : 0;
      if (allowOrientRetry && (rot1 || rot2)) {
        console.warn(`🔄 [StudentDocOCR Layer-2 Safety Net] Rotating upright (sheet1=${rot1}°, sheet2=${rot2}°) and running Pass 2...`);
        onProgress?.({
          pct: 54,
          stage: 'preparing',
          label: 'រកឃើញរូបផ្ដេក/បញ្ច្រាស — កំពុងបង្វិលឈរត្រង់ និងអានជុំទី ២...'
        });
        const [fixedEnroll, fixedBirth] = await Promise.all([
          rot1 ? rotateImageDataUrl(curEnrollUrl, rot1, 2000).then((r) => r?.dataUrl || curEnrollUrl) : Promise.resolve(curEnrollUrl),
          rot2 ? rotateImageDataUrl(curBirthUrl, rot2, 2000).then((r) => r?.dataUrl || curBirthUrl) : Promise.resolve(curBirthUrl)
        ]);
        return runPairedOcrPass(fixedEnroll, fixedBirth, { allowOrientRetry: false });
      }

      return { parsed, finalWorkingEnroll: curEnrollUrl, finalWorkingBirth: curBirthUrl };
    };

    const { parsed, finalWorkingEnroll, finalWorkingBirth } = await runPairedOcrPass(
      workingEnrollUrl,
      workingBirthUrl,
      { allowOrientRetry: true }
    );

    onProgress?.({ pct: 97, stage: 'parsing', label: 'ទទួលលទ្ធផល — កំពុងរៀបចំទិន្នន័យចូលប្រឡោះ...' });
    const normalized = normalizeParsedStudentScan(parsed, {
      referenceYear,
      monkMaleDefault,
      scanMode: 'paired'
    });

    // Combine pre-swap (before cropping) with any final role swap detected by main OCR
    const postSwap = Boolean(normalized.swappedOrder);
    const finalEnrollUrl = postSwap ? finalWorkingBirth : finalWorkingEnroll;
    const finalBirthUrl = postSwap ? finalWorkingEnroll : finalWorkingBirth;
    const totalSwapped = Boolean(preSwapped) !== postSwap;

    let autoPortrait = null;
    if (finalEnrollUrl) {
      try {
        autoPortrait = await extractAutoPortrait4x6FromEnrollDoc(finalEnrollUrl, {
          aiPortraitBox: normalized.portraitPhotoBox,
          allowLocalFallback: true
        });
      } catch {
        autoPortrait = null;
      }
    }

    onProgress?.({ pct: 100, stage: 'done', label: 'ស្កេនរួចរាល់ ១០០%!' });

    return {
      ...normalized,
      swappedOrder: totalSwapped,
      enrollDataUrl: finalEnrollUrl,
      birthCertDataUrl: finalBirthUrl,
      portraitPhotoDataUrl: autoPortrait?.dataUrl || '',
      portraitPhotoBox: autoPortrait?.box || normalized.portraitPhotoBox || null
    };
  } catch (err) {
    throw new Error(formatKhmerScanError(err));
  } finally {
    setScanInProgress(false);
  }
}

/**
 * Lightweight 1-click AI portrait locator for an already-saved Enrollment Form
 * (used by the optional "✨ AI រករូប" button inside PortraitCropModal if local detection misses a white-bg/B&W photo).
 */
export async function detectEnrollPortraitBoxWithAi(src, apiKey = '') {
  const loaded = await loadCorsSafeImage(src);
  if (!loaded) return null;
  try {
    const { img, width, height } = loaded;
    const scale = Math.min(1, 1024 / Math.max(width, height));
    const tw = Math.max(1, Math.round(width * scale));
    const th = Math.max(1, Math.round(height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = tw;
    canvas.height = th;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, tw, th);
    ctx.drawImage(img, 0, 0, tw, th);
    const b64 = canvas.toDataURL('image/jpeg', 0.82).split(',')[1] || '';
    canvas.width = 0;
    canvas.height = 0;
    if (!b64) return null;

    const effectiveKey = apiKey || getStoredApiKey() || '';
    const prompt = [
      'Locate the physical 4x6 portrait photograph of the student/monk pasted onto this Cambodian enrollment form.',
      'Return ONLY JSON: {"portraitPhotoBox":[ymin,xmin,ymax,xmax]} in 0..1000 normalized coordinates tightly wrapping ONLY the photo edges (excluding white paper margin).',
      'If the photo box is completely empty/blank with NO human face/photo, return {"portraitPhotoBox":null}.'
    ].join('\n');

    const parsed = await callGeminiJsonWithResilience({
      parts: [
        { text: prompt },
        { inlineData: { mimeType: 'image/jpeg', data: b64 } }
      ],
      apiKey: effectiveKey,
      thinkingBudget: 256,
      thinkingLevel: 'LOW',
      preferQuality: true,
      timeoutMs: 14000,
      hedgeDelayMs: 5000,
      models: STUDENT_DOC_QUALITY_MODELS
    });
    const obj = Array.isArray(parsed) ? (parsed[0] || {}) : (parsed || {});
    return obj.portraitPhotoBox === null ? null : sanitizePortraitPhotoBox(obj.portraitPhotoBox);
  } catch {
    return null;
  } finally {
    loaded.cleanup();
  }
}

/**
 * Backwards-compatible wrapper for scanning Birth Certificates directly.
 */
export async function scanBirthCertificateImage(opts = {}) {
  return scanStudentDocumentImage({ ...opts, scanMode: opts.scanMode || 'birth_cert' });
}
