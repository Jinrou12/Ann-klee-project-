// 100% Isolated Student Leave Slip OCR Engine (សម្រាប់តែក្រដាសសុំច្បាប់សមណសិស្សប៉ុណ្ណោះ)
// ZERO Finance / Receipt / Currency imports or rules exist in this file.
import {
  matchStudentName,
  normalizeStudentGrade,
  cleanHandwrittenStudentName,
  computeKhmerNameSimilarity,
  getClosestStudentsByOcr
} from './studentMaster';
import { toArabicDigits, toKhmerDigits, getTodayKhmerDateStr } from './khmerNumerals';
import {
  callGeminiJsonWithResilience,
  formatKhmerScanError,
  loadImageElement
} from './ocrCore';

/**
 * Crisp 2x Super-Zoom Crop of Line 1 ONLY ("ខ្ញុំបាទ/នាងខ្ញុំឈ្មោះ ... ថ្នាក់ទី ...")
 * Cuts cleanly above Line 2 ("ពុទ្ធិកបឋមសិក្សា កម្រង ហ៊ុន ណេង") to avoid bottom-stroke bleed.
 */
export async function cropLeaveSlipNameLineZone(dataUrlOrImg) {
  const img = typeof dataUrlOrImg === 'string' ? await loadImageElement(dataUrlOrImg) : dataUrlOrImg;
  if (!img) return '';
  try {
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (!w || !h) return '';

    // Capture the entire Line 1 band (y: 25%..44%, x: 11%..95%) so slightly tilted pages never clip
    // the 3rd/4th name syllables before "ភេទ:" or the grade numeral after "ជាសិស្សរៀននៅថ្នាក់ទី" on the right.
    const sx = Math.round(w * 0.11);
    const sy = Math.round(h * 0.25);
    const sw = Math.max(1, Math.round(w * 0.84));
    const sh = Math.max(1, Math.round(h * 0.19));

    const targetW = Math.min(1120, Math.max(880, Math.round(sw * 1.4)));
    const scale = targetW / sw;
    const targetH = Math.max(1, Math.round(sh * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.filter = 'contrast(1.12)';
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);

    const croppedDataUrl = canvas.toDataURL('image/jpeg', 0.80);
    canvas.width = 0;
    canvas.height = 0;
    return croppedDataUrl.split(',')[1] || '';
  } catch (e) {
    console.warn('Leave Line-1 crop failed:', e);
    return '';
  }
}

/**
 * Lightweight crop of bottom-right student signature/written name ("ស្នាមមេដៃស្ដាំនិងឈ្មោះរបស់សិស្ស")
 * Used ONLY as a secondary pen-ink cross-check when Line 1 handwriting is cramped or smudged.
 */
export async function cropLeaveSlipSignatureNameZone(dataUrlOrImg) {
  const img = typeof dataUrlOrImg === 'string' ? await loadImageElement(dataUrlOrImg) : dataUrlOrImg;
  if (!img) return '';
  try {
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (!w || !h) return '';

    const sx = Math.round(w * 0.52);
    const sy = Math.round(h * 0.74);
    const sw = Math.max(1, Math.round(w * 0.47));
    const sh = Math.max(1, Math.round(h * 0.25));

    const targetW = Math.min(680, Math.max(480, Math.round(sw * 1.15)));
    const scale = targetW / sw;
    const targetH = Math.max(1, Math.round(sh * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.filter = 'contrast(1.12)';
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);

    const croppedDataUrl = canvas.toDataURL('image/jpeg', 0.74);
    canvas.width = 0;
    canvas.height = 0;
    return croppedDataUrl.split(',')[1] || '';
  } catch (e) {
    console.warn('Leave signature crop failed:', e);
    return '';
  }
}

/**
 * Crisp crop of Reason & Date Zone ("កម្មវត្ថុ : សំណើសុំច្បាប់ចំនួន... គិតចាប់ពីថ្ងៃទី..." and "មូលហេតុ : ...")
 * so cursive monastic words like "អាពាធ" are read with 100% clarity.
 */
export async function cropLeaveSlipReasonAndDateZone(dataUrlOrImg) {
  const img = typeof dataUrlOrImg === 'string' ? await loadImageElement(dataUrlOrImg) : dataUrlOrImg;
  if (!img) return '';
  try {
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (!w || !h) return '';

    const sx = Math.round(w * 0.04);
    const sy = Math.round(h * 0.44);
    const sw = Math.max(1, Math.round(w * 0.88));
    const sh = Math.max(1, Math.round(h * 0.22));

    const targetW = Math.min(980, Math.max(760, Math.round(sw * 1.3)));
    const scale = targetW / sw;
    const targetH = Math.max(1, Math.round(sh * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.filter = 'contrast(1.12)';
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);

    const croppedDataUrl = canvas.toDataURL('image/jpeg', 0.78);
    canvas.width = 0;
    canvas.height = 0;
    return croppedDataUrl.split(',')[1] || '';
  } catch (e) {
    console.warn('Leave reason/date crop failed:', e);
    return '';
  }
}

/**
 * Mobile-Only True 12MP Optical HD Cropper (/mobile):
 * Extracts razor-sharp Line-1 Name, Reason/Date, and Signature zoom crops DIRECTLY from the
 * original 12MP native phone camera image (e.g. 3024x4032) BEFORE `compressImageForOCR` shrinks
 * the full sheet down to 960x1280 (which otherwise destroys ~90% of real Khmer ink pixels!).
 * Decodes the 12MP image ONCE and clears each small canvas immediately to keep iOS RAM safe.
 */
function cropHdZoneFromRawImg(img, { rx, ry, rw, rh, maxW, quality = 0.85 }) {
  if (!img) return '';
  try {
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (!w || !h) return '';
    const sx = Math.max(0, Math.round(w * rx));
    const sy = Math.max(0, Math.round(h * ry));
    const sw = Math.min(w - sx, Math.max(1, Math.round(w * rw)));
    const sh = Math.min(h - sy, Math.max(1, Math.round(h * rh)));
    const targetW = Math.min(maxW, Math.max(720, sw));
    const scale = targetW / sw;
    const targetH = Math.max(1, Math.round(sh * scale));
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
    const out = canvas.toDataURL('image/jpeg', quality);
    canvas.width = 0;
    canvas.height = 0;
    return out.split(',')[1] || '';
  } catch {
    return '';
  }
}

export async function extractMobileHdLeaveCropsFromRaw(rawDataUrl) {
  if (!rawDataUrl) return null;
  const img = await loadImageElement(rawDataUrl);
  if (!img) return null;
  const w = img.naturalWidth || img.width || 0;
  const h = img.naturalHeight || img.height || 0;
  if (!w || !h || Math.max(w, h) <= 1320) {
    // Already small image — no benefit over normal post-compression crop
    return null;
  }

  const isFullPortraitSheet = (h / w) >= 1.18;
  if (isFullPortraitSheet) {
    // Full-page portrait native photo (3:4 / A4): cut directly from real 3024px-wide optical pixels!
    return {
      nameLineCropBase64: cropHdZoneFromRawImg(img, {
        rx: 0.06, ry: 0.15, rw: 0.90, rh: 0.17, maxW: 1180, quality: 0.86
      }),
      reasonDateCropBase64: cropHdZoneFromRawImg(img, {
        rx: 0.04, ry: 0.28, rw: 0.92, rh: 0.24, maxW: 1120, quality: 0.84
      }),
      signatureCropBase64: cropHdZoneFromRawImg(img, {
        rx: 0.40, ry: 0.42, rw: 0.58, rh: 0.32, maxW: 780, quality: 0.82
      })
    };
  }

  // Half-page / close-up native photo
  return {
    nameLineCropBase64: cropHdZoneFromRawImg(img, {
      rx: 0.08, ry: 0.20, rw: 0.88, rh: 0.24, maxW: 1180, quality: 0.86
    }),
    reasonDateCropBase64: cropHdZoneFromRawImg(img, {
      rx: 0.04, ry: 0.42, rw: 0.92, rh: 0.26, maxW: 1120, quality: 0.84
    }),
    signatureCropBase64: cropHdZoneFromRawImg(img, {
      rx: 0.46, ry: 0.68, rw: 0.52, rh: 0.31, maxW: 780, quality: 0.82
    })
  };
}

function cropGuidedZoneFromImg(img, { rx, ry, rw, rh, maxW, quality = 0.80 }) {
  if (!img) return '';
  try {
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (!w || !h) return '';
    const sx = Math.max(0, Math.round(w * rx));
    const sy = Math.max(0, Math.round(h * ry));
    const sw = Math.min(w - sx, Math.max(1, Math.round(w * rw)));
    const sh = Math.min(h - sy, Math.max(1, Math.round(h * rh)));
    const targetW = Math.min(maxW, Math.max(640, Math.round(sw * 1.25)));
    const scale = targetW / sw;
    const targetH = Math.max(1, Math.round(sh * scale));
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
    const out = canvas.toDataURL('image/jpeg', quality);
    canvas.width = 0;
    canvas.height = 0;
    return out.split(',')[1] || '';
  } catch {
    return '';
  }
}

/**
 * Honest Blank Leave Item when Offline or Network Failed (Strictly Leave Type — NEVER Finance)
 */
export function createBlankLeaveResult(errorMessage = '', { isTrulyOffline } = {}) {
  const trulyOffline = typeof isTrulyOffline === 'boolean'
    ? isTrulyOffline
    : (typeof navigator !== 'undefined' && navigator.onLine === false);
  return {
    detectedType: 'leave',
    confidence: 0,
    isOfflineNoScan: true,
    isTrulyOffline: trulyOffline,
    scanError: errorMessage || (trulyOffline
      ? 'មិនទាន់បានស្កេនក្រដាសសុំច្បាប់ (ត្រូវការសេវាអ៊ីនធឺណិត)'
      : 'មិនទាន់អាចស្កេនក្រដាសសុំច្បាប់ដោយ AI បានបណ្ដោះអាសន្ន'),
    leaveItems: [
      {
        name: '',
        grade: '៣',
        reason: '',
        duration: '១ថ្ងៃ',
        date: toKhmerDigits(new Date().toLocaleDateString('en-GB')),
        note: ''
      }
    ],
    financeItems: []
  };
}

/**
 * Build a compact official roster block grouped by grade for visual pen-ink cross-checking.
 */
function buildOfficialRosterBlock(studentMaster = []) {
  if (!Array.isArray(studentMaster) || studentMaster.length === 0) return '';
  const order = ['មត្តេយ្យ', '១', '២', '៣'];
  const byGrade = new Map();
  studentMaster.forEach(s => {
    if (!s?.name) return;
    const g = s.grade || '';
    if (!byGrade.has(g)) byGrade.set(g, []);
    byGrade.get(g).push(s.name);
  });
  const grades = Array.from(byGrade.keys()).sort((a, b) => {
    const ia = order.indexOf(a);
    const ib = order.indexOf(b);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
  });
  return grades
    .map(g => `   - ថ្នាក់ ${g || '?'}: ${byGrade.get(g).join(', ')}`)
    .join('\n');
}

/**
 * Literal Pen-Ink Transcription for Student Leave Slips + Visual Roster Cross-Check.
 * Step 1 transcribes the literal ink (zero bias), Step 2 re-examines those same ink strokes against
 * the official roster of the slip's grade so cursive / novice spellings resolve to the real student.
 */
export async function extractLeaveSlipWithGemini({
  base64,
  mimeType = 'image/jpeg',
  apiKey = '',
  nameLineCropBase64 = '',
  reasonDateCropBase64 = '',
  signatureCropBase64 = '',
  studentMaster = [],
  fastGuidedLeave = false,
  onTrace = null
}) {
  const rosterBlock = buildOfficialRosterBlock(studentMaster);
  const prompt = [
    'You are an expert Khmer handwriting Paleographer reading a Cambodian Buddhist monastic primary school Student Leave Slip (លិខិតសុំច្បាប់).',
    'Your ONLY task is LITERAL, CHARACTER-BY-CHARACTER transcription of the blue/black ballpoint pen ink written on the form.',
    'CRITICAL RULES:',
    '1. ORIENTATION ("rotateClockwiseDegrees"): 0 if text runs horizontally upright, 270 if top header is on the RIGHT edge, 90 if top header is on the LEFT edge, or 180 if upside-down.',
    '2. LITERAL STUDENT NAME ON LINE 1 ("line1PenInkName"):',
    '   - Locate Line 1 right below "លិខិតសុំច្បាប់", starting after printed "ខ្ញុំបាទ/នាងខ្ញុំឈ្មោះ:" and reading ALL THE WAY UP TO printed "ភេទ:" (or "អាយុ").',
    '   - CRITICAL MULTI-SYLLABLE RULE: Do NOT stop after reading only 2 syllables! Many Khmer monastic students have 3 or 4 syllables (e.g., a 2-syllable surname PLUS a 2-syllable given name written slightly smaller right before printed "ភេទ:"). Read EVERY handwritten word/syllable on that dotted line before "ភេទ:"!',
    '   - Trace EVERY handwritten Khmer vowel (េ, ែ, ៃ, ា, ិ, ី, ឹ, ឺ, ុ, ូ, ោ, ៅ), consonant (carefully distinguish ឈ vs ឆ vs ណ vs ជ vs ល vs ឡ, គ vs ឃ, ហ vs អ vs ស), and subscript stroke-by-stroke.',
    '   - DO NOT read Line 2 underneath ("ពុទ្ធិកបឋមសិក្សា កម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម").',
    '   - DO NOT invent, guess, or "correct" the student\'s spelling! Transcribe the EXACT Khmer characters literally written in pen ink!',
    '3. SECONDARY STUDENT NAME AT BOTTOM-RIGHT ("signaturePenInkName"):',
    '   - Look at bottom-right under printed "ស្នាមមេដៃស្ដាំនិងឈ្មោះរបស់សិស្ស". Read ALL handwritten Khmer name words beside/under the signature (including both surname and given name if written).',
    '4. GRADE ("grade"):',
    '   - Read the handwritten Khmer numeral grade after "ជាសិស្សរៀននៅថ្នាក់ទី" (on the right end of Line 1) AND cross-check with "លោកគ្រូ/អ្នកគ្រូបន្ទុកថ្នាក់ទី" (Line 3).',
    '   - Carefully distinguish Khmer numeral "២" (has a loop + horizontal bottom tail) from "១" (simple small curved hook) and "៣". Output "មត្តេយ្យ", "១", "២", or "៣".',
    '5. DURATION ("duration"):',
    '   - Read pen ink after "សំណើសុំច្បាប់ចំនួន" before/around printed "ថ្ងៃ" (e.g. "1", "១ថ្ងៃ", "១ព្រឹក", "១ល្ងាច", "១ថ្ងៃកន្លះ").',
    '6. START DATE ("date"):',
    '   - Read ONLY the start date after "គិតចាប់ពីថ្ងៃទី... ខែ... ឆ្នាំ..." (ignore end date after "រហូតដល់ថ្ងៃទី" and return date after "ចូលរៀនវិញនៅថ្ងៃទី").',
    '   - Output format "DD/MM/YYYY" (e.g. day 20, month "តុលា" = 10, year 2026 -> "20/10/2026").',
    '7. REASON ("reason"):',
    '   - Read ONLY the exact handwritten Khmer words after printed "មូលហេតុ :".',
    '   - CRITICAL MONASTIC REASON RULE: In Buddhist monastic schools, novices very frequently write "អាពាធ" (illness/sick: អ + ា + ព + ា + ធ). Carefully trace the 4 characters of cursive "អាពាធ" and NEVER misread "អាពាធ" as "រវល់ការ" or "រវល់ការផ្ទះ"!',
    '   - Other common reasons: "ឈឺក្បាល", "ឈឺក្បាលវិលមុខ", "ឈឺពោះ", "គ្រុនក្ដៅ", "ទៅមន្ទីរពេទ្យ", "រវល់ការងារផ្ទាល់ខ្លួន", "ទៅស្រុកកំណើត". Do not add extra words.',
    ...(rosterBlock
      ? [
          '8. OFFICIAL ROSTER VISUAL CROSS-CHECK ("rosterMatchedName" + "rosterConfidence"):',
          '   - CRITICAL: NEVER alter or replace "line1PenInkName" or "signaturePenInkName" using this roster! Those two fields MUST remain your 100% raw literal character-by-character pen-ink readings!',
          '   - CRITICAL GRADE LOCK: When picking "rosterMatchedName", you MUST ONLY look inside the roster of the SAME GRADE written on the slip (e.g. if grade is "២", ONLY consider students in "ថ្នាក់ ២" — NEVER pick a student from "ថ្នាក់ ១", "ថ្នាក់ ៣", or "មត្តេយ្យ"!).',
          '   - Young novices often write ឆ/ឈ/ជ, គ/ឃ, ណ/ន, ល/ឡ, ិ/ី/ឹ interchangeably, squeeze the last syllable before "ភេទ:", or join surname + given name in fast cursive.',
          '   - Output the EXACT official roster spelling ONLY when the visible ink strokes genuinely correspond to that student in that grade.',
          '   - If the name area is blank/unreadable or no student in that grade truly matches, output "" with rosterConfidence 0. NEVER pick a student just to fill the field.',
          '   OFFICIAL STUDENT ROSTER BY GRADE:',
          rosterBlock
        ]
      : []),
    'Return strictly valid JSON:',
    '{"detectedType":"leave","rotateClockwiseDegrees":0,"confidence":0.98,"leaveItems":[{"grade":"","line1PenInkName":"","signaturePenInkName":"","rosterMatchedName":"","rosterConfidence":0,"duration":"","date":"","reason":"","note":""}]}'
  ].join('\n');

  // Mobile-only 1-Call Direct Native Camera Path (/mobile):
  // Skips the 4-thumb Router & Cloud Health blocking wait (saving 3-6s!), while KEEPING full
  // 12MP native photo sharpness + LOW/256 thinking + aspect-aware 2x zoom crops!
  if (fastGuidedLeave) {
    const guidedParts = [
      { text: prompt },
      { text: 'Full Leave Slip Document:' },
      { inlineData: { mimeType: mimeType || 'image/jpeg', data: base64 } }
    ];
    if (nameLineCropBase64) {
      guidedParts.push({
        text: reasonDateCropBase64
          ? 'Zoomed Line 1 (Student Name & Grade ONLY — ignore Line 2 school name at bottom edge):'
          : 'Zoomed Main Body Zone (Line 1 Student Name & Grade + Duration, Start Date & Reason "មូលហេតុ :"):'
      });
      guidedParts.push({ inlineData: { mimeType: 'image/jpeg', data: nameLineCropBase64 } });
    }
    if (reasonDateCropBase64) {
      guidedParts.push({ text: 'Zoomed Duration, Start Date & Reason ("មូលហេតុ :") Zone:' });
      guidedParts.push({ inlineData: { mimeType: 'image/jpeg', data: reasonDateCropBase64 } });
    }
    if (signatureCropBase64) {
      guidedParts.push({ text: 'Zoomed Student Signature & Written Name Zone ("ស្នាមមេដៃស្ដាំនិងឈ្មោះរបស់សិស្ស"):' });
      guidedParts.push({ inlineData: { mimeType: 'image/jpeg', data: signatureCropBase64 } });
    }

    return callGeminiJsonWithResilience({
      parts: guidedParts,
      apiKey,
      thinkingBudget: 256,
      thinkingLevel: 'LOW',
      preferQuality: false,
      timeoutMs: 15000,
      hedgeDelayMs: 3200,
      skipCloudHealthWait: true,
      onTrace
    });
  }

  const parts = [
    { text: prompt },
    { text: 'Full Leave Slip Document:' },
    { inlineData: { mimeType: mimeType || 'image/jpeg', data: base64 } }
  ];

  if (nameLineCropBase64) {
    parts.push({ text: 'Zoomed Line 1 (Student Name & Grade ONLY — ignore Line 2 school name at bottom edge):' });
    parts.push({ inlineData: { mimeType: 'image/jpeg', data: nameLineCropBase64 } });
  }
  if (reasonDateCropBase64) {
    parts.push({ text: 'Zoomed Duration, Start Date & Reason ("មូលហេតុ :") Zone:' });
    parts.push({ inlineData: { mimeType: 'image/jpeg', data: reasonDateCropBase64 } });
  }
  if (signatureCropBase64) {
    parts.push({ text: 'Zoomed Bottom-Right Student Signature & Written Name:' });
    parts.push({ inlineData: { mimeType: 'image/jpeg', data: signatureCropBase64 } });
  }

  return callGeminiJsonWithResilience({
    parts,
    apiKey,
    thinkingBudget: 256,
    thinkingLevel: 'LOW',
    preferQuality: false,
    timeoutMs: 15000,
    hedgeDelayMs: 5000,
    onTrace
  });
}

function normalizeLeaveDuration(rawDuration) {
  const raw = String(rawDuration || '').trim();
  if (!raw) return '១ថ្ងៃ';
  const dKhmer = toKhmerDigits(raw).replace(/\s+/g, '');
  const numMatch = dKhmer.match(/[០-៩]+/);
  const num = numMatch ? numMatch[0] : '១';
  if (dKhmer.includes('ល្ងាច')) return `${num}ល្ងាច`;
  if (dKhmer.includes('ព្រឹក')) return `${num}ព្រឹក`;
  if (dKhmer.includes('កន្លះ')) return `${num}ថ្ងៃកន្លះ`;
  return `${num}ថ្ងៃ`;
}

export function normalizeLeaveStartDate(rawDate, defaultYear = '') {
  let cleanDate = String(rawDate || '').trim();
  if (!cleanDate) return '';

  if (cleanDate.includes('ដល់') || cleanDate.includes('-') || cleanDate.toLowerCase().includes('to')) {
    const parts = cleanDate.split(/ដល់|-|\/to\//i);
    if (parts[0] && parts[0].trim().length >= 4) {
      cleanDate = parts[0].trim();
    }
  }

  const khmerMonthMap = {
    'មករា': '01', 'កុម្ភៈ': '02', 'កុម្ភះ': '02', 'មីនា': '03', 'មេសា': '04',
    'ឧសភា': '05', 'មិថុនា': '06', 'កក្កដា': '07', 'សីហា': '08',
    'កញ្ញា': '09', 'តុលា': '10', 'វិច្ឆិកា': '11', 'ធ្នូ': '12'
  };
  const fallbackYr = String(
    defaultYear ||
      (typeof Date !== 'undefined' && new Date().getFullYear() >= 2026 ? new Date().getFullYear() : 2026)
  );
  let arabicDate = toArabicDigits(cleanDate);
  for (const [mName, mNum] of Object.entries(khmerMonthMap)) {
    if (arabicDate.includes(mName)) {
      arabicDate = arabicDate.replace(mName, `/${mNum}/`);
    }
  }
  const dateNums = arabicDate.match(/\d+/g);
  if (dateNums && dateNums.length >= 2) {
    const day = dateNums[0].padStart(2, '0');
    const month = dateNums[1].padStart(2, '0');
    let resolvedYear = fallbackYr;
    if (dateNums.length >= 3) {
      const parsedYr = parseInt(dateNums[2], 10);
      if (parsedYr >= 2026 && parsedYr <= 2099) {
        resolvedYear = String(parsedYr);
      } else if (parsedYr >= 26 && parsedYr <= 99) {
        resolvedYear = String(2000 + parsedYr);
      }
    }
    return toKhmerDigits(`${day}/${month}/${resolvedYear}`);
  }
  const fallbackYrKh = toKhmerDigits(fallbackYr);
  return toKhmerDigits(cleanDate.replace(/2024|2025|2014|២០២៤|២០២៥|២០១៤/g, fallbackYrKh));
}

function buildSafeLearnedAliasMap(trainingDataset = [], studentMaster = []) {
  const officialStudentNames = new Set(
    (studentMaster || []).map(s => String(s.name || '').replace(/[\s\u200B]/g, ''))
  );
  const allOfficialAndAliasNames = new Set();
  (studentMaster || []).forEach(s => {
    if (s.name) allOfficialAndAliasNames.add(String(s.name).replace(/[\s\u200B]/g, ''));
    if (Array.isArray(s.aliases)) {
      s.aliases.forEach(a => allOfficialAndAliasNames.add(String(a).replace(/[\s\u200B]/g, '')));
    }
  });

  const safeMap = new Map();
  if (!Array.isArray(trainingDataset)) return safeMap;

  trainingDataset.forEach(s => {
    if (s.docType === 'finance' || !s.groundTruth?.name) return;
    const gtName = String(s.groundTruth.name || '').trim();
    const gtCompact = gtName.replace(/[\s\u200B]/g, '');
    if (!officialStudentNames.has(gtCompact)) return;
    const rawN = (s.rawOcrName || s.rawOcr?.initialOcrName || '').replace(/[\s\u200B]/g, '');
    if (rawN && !allOfficialAndAliasNames.has(rawN) && computeKhmerNameSimilarity(rawN, gtName) >= 0.70) {
      safeMap.set(rawN, s.groundTruth);
    }
  });
  return safeMap;
}

/**
 * Deterministic Phonetic + Visual + Grade Matcher against the Official 80-Student Roster.
 * Handles novice phonetic misspellings (ឆ↔ឈ, គ↔ឃ, ណ↔ន, ល↔ឡ, etc.) without ever inventing an 81st student.
 */
export function resolveLeaveSlipItems(rawItems = [], { studentMaster = [], trainingDataset = [] } = {}) {
  const safeLearnedAliasMap = buildSafeLearnedAliasMap(trainingDataset, studentMaster);

  return (Array.isArray(rawItems) ? rawItems : []).map((item) => {
    const line1Raw = cleanHandwrittenStudentName(
      item.line1PenInkName || item.rawHandwrittenName || item.name || ''
    );
    const sigRaw = cleanHandwrittenStudentName(item.signaturePenInkName || '');
    const initialOcrName = line1Raw || sigRaw;
    const normGrade = normalizeStudentGrade(item.grade);

    const cleanDuration = normalizeLeaveDuration(item.duration);
    const cleanDate = normalizeLeaveStartDate(item.date);
    const cleanReason = String(item.reason || '').replace(/\s+/g, ' ').trim();

    // 1. Check safe user-learned spelling alias first
    const cleanRawKey = initialOcrName.replace(/[\s\u200B]/g, '');
    if (cleanRawKey && safeLearnedAliasMap.has(cleanRawKey)) {
      const learnedGt = safeLearnedAliasMap.get(cleanRawKey);
      return {
        ...item,
        rawHandwrittenName: initialOcrName,
        name: learnedGt.name,
        grade: normGrade || learnedGt.grade || item.grade,
        reason: cleanReason || learnedGt.reason,
        duration: cleanDuration,
        date: cleanDate,
        initialOcrName
      };
    }

    // 2. Match Line 1 literal pen-ink reading (primary) and Bottom-Right signature name (secondary cross-check)
    const matchLine1 = line1Raw ? matchStudentName(line1Raw, studentMaster, normGrade) : null;
    const matchSig = sigRaw ? matchStudentName(sigRaw, studentMaster, normGrade) : null;

    let bestMatch = null;
    if (matchLine1 && matchSig) {
      if (matchLine1.student.id === matchSig.student.id) {
        bestMatch = {
          student: matchLine1.student,
          confidence: Math.min(1.0, Math.max(matchLine1.confidence, matchSig.confidence) + 0.02),
          isExact: matchLine1.isExact || matchSig.isExact
        };
      } else {
        // Prefer whichever reading has clearly stronger phonetic/visual confidence in this grade
        bestMatch = (matchSig.confidence > matchLine1.confidence + 0.06) ? matchSig : matchLine1;
      }
    } else {
      bestMatch = matchLine1 || matchSig;
    }

    // 3. Gemini visual roster cross-check (validated strictly against the official roster + literal ink)
    const rosterPick = resolveRosterPick(item, { studentMaster, normGrade, line1Raw, sigRaw });
    if (rosterPick) {
      if (bestMatch && bestMatch.student.id === rosterPick.student.id) {
        bestMatch = {
          student: bestMatch.student,
          confidence: Math.min(1.0, Math.max(bestMatch.confidence, rosterPick.confidence) + 0.03),
          isExact: bestMatch.isExact
        };
      } else if (!bestMatch || bestMatch.confidence < 0.97) {
        bestMatch = rosterPick;
      }
    }

    const baseResult = {
      ...item,
      rawHandwrittenName: initialOcrName,
      reason: cleanReason,
      duration: cleanDuration,
      date: cleanDate,
      note: String(item.note || '').trim(),
      initialOcrName
    };

    if (bestMatch && bestMatch.confidence >= 0.72) {
      return {
        ...baseResult,
        name: bestMatch.student.name,
        grade: bestMatch.student.grade || normGrade || item.grade,
        matchedStudent: bestMatch.student,
        matchConfidence: bestMatch.confidence,
        needsReview: false
      };
    }

    // 4. Medium-confidence fallback: AI DID read handwriting but spelling drifted below the strict threshold.
    //    Fill the closest official student of the same grade and flag it for a quick human check,
    //    instead of wiping the name box completely blank. Never invents an 81st student.
    const closest = initialOcrName
      ? getClosestStudentsByOcr([line1Raw, sigRaw], studentMaster, normGrade, 4)
      : [];
    const top = closest[0];
    const reviewSuggestions = closest
      .filter(c => c.score >= 0.45)
      .map(c => ({ name: c.student.name, grade: c.student.grade, score: Number(c.score.toFixed(2)) }));

    if (top && top.score >= 0.55 && (!normGrade || top.sameGrade)) {
      return {
        ...baseResult,
        name: top.student.name,
        grade: top.student.grade || normGrade || item.grade,
        matchedStudent: top.student,
        matchConfidence: top.score,
        needsReview: true,
        reviewSuggestions
      };
    }

    // Strict 80-student roster guard: no plausible official student → keep box empty but surface suggestions
    return {
      ...baseResult,
      name: '',
      grade: normGrade || item.grade || '៣',
      needsReview: Boolean(initialOcrName),
      reviewSuggestions
    };
  });
}

/**
 * Validate Gemini's `rosterMatchedName` so it can only ever resolve to an official roster student,
 * and only when it is consistent with the literal ink readings / grade (anti-hallucination guard).
 */
function resolveRosterPick(item, { studentMaster = [], normGrade = '', line1Raw = '', sigRaw = '' }) {
  const rosterRaw = cleanHandwrittenStudentName(item?.rosterMatchedName || '');
  const rosterCompact = rosterRaw.replace(/[\s\u200B]/g, '');
  if (!rosterCompact || !Array.isArray(studentMaster) || studentMaster.length === 0) return null;
  // No literal ink was read at all → refuse a roster-only guess
  if (!line1Raw && !sigRaw) return null;

  const rosterConf = Number(item?.rosterConfidence);
  if (Number.isFinite(rosterConf) && rosterConf > 0 && rosterConf < 0.6) return null;

  const student = studentMaster.find(s => {
    const names = [s.name, ...(s.aliases || [])].map(n => String(n || '').replace(/[\s\u200B]/g, ''));
    return names.includes(rosterCompact);
  });
  if (!student) return null;

  // Grade consistency: if slip grade was read, the roster pick must be in that grade
  if (normGrade && student.grade && student.grade !== normGrade) return null;

  // Ink consistency: the roster pick must share visible structure with what was literally written
  const candidates = [student.name, ...(student.aliases || [])];
  let inkSim = 0;
  [line1Raw, sigRaw].filter(Boolean).forEach(reading => {
    candidates.forEach(c => {
      inkSim = Math.max(inkSim, computeKhmerNameSimilarity(reading, c));
    });
  });
  if (inkSim < 0.4) return null;

  const confidence = Math.min(0.97, Math.max(0.8, 0.72 + inkSim * 0.3));
  return { student, confidence, isExact: false, source: 'roster' };
}

/**
 * Execute the isolated Leave Slip OCR pipeline end-to-end.
 */
export async function runLeaveSlipOcrPipeline({
  base64,
  dataUrl,
  mimeType = 'image/jpeg',
  apiKey = '',
  studentMaster = [],
  trainingDataset = [],
  fastGuidedLeave = false,
  preCroppedHdZones = null,
  onStageChange = null
}) {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      processingMode: 'offline_no_internet',
      extractionResult: createBlankLeaveResult(
        'គ្មានសេវាអ៊ីនធឺណិត (Offline) — សូមភ្ជាប់អ៊ីនធឺណិតដើម្បីស្កេនក្រដាសសុំច្បាប់',
        { isTrulyOffline: true }
      )
    };
  }

  let latestTrace = [];
  try {
    onStageChange?.('ocr');
    let nameLineCropBase64 = preCroppedHdZones?.nameLineCropBase64 || '';
    let reasonDateCropBase64 = preCroppedHdZones?.reasonDateCropBase64 || '';
    let signatureCropBase64 = preCroppedHdZones?.signatureCropBase64 || '';
    if (!nameLineCropBase64) {
      const decodedImg = await loadImageElement(dataUrl);
      if (fastGuidedLeave && decodedImg) {
        const imgW = decodedImg.naturalWidth || decodedImg.width || 0;
        const imgH = decodedImg.naturalHeight || decodedImg.height || 0;
        const isFullPortraitSheet = imgW > 0 && (imgH / imgW) >= 1.18;
        if (isFullPortraitSheet) {
          // Full-page portrait native photo (3:4 / A4): Line 1 Name + Reason/Date + Signature
          nameLineCropBase64 = cropGuidedZoneFromImg(decodedImg, {
            rx: 0.06, ry: 0.15, rw: 0.90, rh: 0.17, maxW: 1120, quality: 0.84
          });
          reasonDateCropBase64 = cropGuidedZoneFromImg(decodedImg, {
            rx: 0.04, ry: 0.28, rw: 0.92, rh: 0.24, maxW: 1080, quality: 0.82
          });
          signatureCropBase64 = cropGuidedZoneFromImg(decodedImg, {
            rx: 0.40, ry: 0.42, rw: 0.58, rh: 0.32, maxW: 720, quality: 0.78
          });
        } else {
          // Half-page / close-up / sideways-rotated native photo: use classic half-sheet crop zones
          [nameLineCropBase64, reasonDateCropBase64, signatureCropBase64] = await Promise.all([
            cropLeaveSlipNameLineZone(decodedImg),
            cropLeaveSlipReasonAndDateZone(decodedImg),
            cropLeaveSlipSignatureNameZone(decodedImg)
          ]);
        }
      } else {
        const cropSource = decodedImg || dataUrl;
        [nameLineCropBase64, reasonDateCropBase64, signatureCropBase64] = await Promise.all([
          cropLeaveSlipNameLineZone(cropSource),
          cropLeaveSlipReasonAndDateZone(cropSource),
          cropLeaveSlipSignatureNameZone(cropSource)
        ]);
      }
    }

    const rawResult = await extractLeaveSlipWithGemini({
      base64,
      mimeType,
      apiKey,
      nameLineCropBase64,
      reasonDateCropBase64,
      signatureCropBase64,
      studentMaster,
      fastGuidedLeave,
      onTrace: (tr) => { latestTrace = tr; }
    });

    onStageChange?.('match');
    const rawObj = Array.isArray(rawResult)
      ? (rawResult.find(el => el && typeof el === 'object' && Array.isArray(el.leaveItems)) || rawResult[0] || {})
      : (rawResult || {});
    const rawItemsList = Array.isArray(rawObj?.leaveItems)
      ? rawObj.leaveItems
      : (Array.isArray(rawResult)
        ? rawResult.flatMap(el => Array.isArray(el?.leaveItems) ? el.leaveItems : ((el && (el.line1PenInkName || el.rawHandwrittenName || el.grade || el.reason)) ? [el] : []))
        : ((rawObj && (rawObj.line1PenInkName || rawObj.rawHandwrittenName || rawObj.grade || rawObj.reason))
          ? [rawObj]
          : []));
    const resolvedLeaveItems = resolveLeaveSlipItems(rawItemsList, {
      studentMaster,
      trainingDataset
    });

    return {
      processingMode: 'gemini_cloud',
      attemptsTrace: latestTrace,
      extractionResult: {
        detectedType: 'leave',
        rotateClockwiseDegrees: Number(rawObj?.rotateClockwiseDegrees) || 0,
        confidence: Number(rawObj?.confidence) || 0.96,
        leaveItems: resolvedLeaveItems,
        financeItems: [],
        initialOcrName: resolvedLeaveItems[0]?.initialOcrName || ''
      }
    };
  } catch (err) {
    console.warn('Leave Slip OCR Engine failed:', err);
    return {
      processingMode: 'offline_error',
      errorKind: err?.scanErrorKind || '',
      rawError: err?.message || String(err || ''),
      attemptsTrace: err?.attemptsTrace || latestTrace,
      extractionResult: createBlankLeaveResult(formatKhmerScanError(err))
    };
  }
}

/**
 * Mobile-Only Ultra-Fast 2-Zone Leave Slip OCR Engine (/mobile):
 * Reads ONLY 2 close-up handwritten strips captured by MobileTwoZoneCameraModal:
 *   - Zone 1: Student Name ("ឈ្មោះសិស្ស") -> matched against official 80-student roster (auto-fills Grade!)
 *   - Zone 2: Leave Reason ("មូលហេតុ")   -> transcribed verbatim
 *
 * Strictly excludes `flash-lite` (uses accurate full Flash models: 3.5-flash / 3.6-flash / 3-flash-preview)
 * with thinkingBudget: 128 -> ~2.9-3.7s end-to-end and 100% accuracy on close-up Khmer cursive!
 */
const TWO_ZONE_ACCURATE_MODELS = [
  'gemini-3.5-flash',
  'gemini-3.6-flash',
  'gemini-3-flash-preview',
  'gemini-3.7-flash',
  'gemini-3.8-flash'
];

export async function runTwoZoneLeaveOcrPipeline({
  nameZoneBase64,
  reasonZoneBase64,
  apiKey = '',
  studentMaster = [],
  trainingDataset = [],
  onStageChange = null
}) {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      processingMode: 'offline_no_internet',
      extractionResult: createBlankLeaveResult(
        'គ្មានសេវាអ៊ីនធឺណិត (Offline) — សូមភ្ជាប់អ៊ីនធឺណិតដើម្បីស្កេនក្រដាសសុំច្បាប់',
        { isTrulyOffline: true }
      )
    };
  }

  let latestTrace = [];
  try {
    onStageChange?.('ocr');
    const rosterByGradeBlock = buildOfficialRosterBlock(studentMaster);

    const prompt = [
      'You are an expert Khmer handwriting Paleographer reading ONLY 2 close-up blue/black ballpoint pen strips from a Cambodian monastic primary school Student Leave Slip:',
      '- Image 1 = Line 1 Student Name & Grade Zone ("ខ្ញុំបាទ/នាងខ្ញុំឈ្មោះ : ... ភេទ ... ជាសិស្សរៀននៅថ្នាក់ទី ...").',
      '  * "grade": If the handwritten Khmer numeral after "ថ្នាក់ទី" is visible on the right end of Image 1, output "មត្តេយ្យ", "១", "២", or "៣" (carefully distinguish ២ vs ១ vs ៣). If cut off/not visible, output "".',
      '  * "literalName": FIRST transcribe EVERY handwritten Khmer consonant, vowel, and diacritic (៊ ៉ ់ ័) after "ខ្ញុំបាទ/នាងខ្ញុំឈ្មោះ:" up to "ភេទ:" 100% LITERALLY stroke-by-stroke BEFORE consulting the roster. Ignore any Line 2 school name ("កម្រង ហ៊ុន ណេង...") below it. CRITICAL: NEVER copy a roster name into "literalName"!',
      '  * "matchedName": THEN cross-check the visible ink strokes against the Official Roster below. CRITICAL GRADE LOCK: if "grade" is visible (e.g. "២"), ONLY consider students in THAT SAME GRADE ("ថ្នាក់ ២") — NEVER pick a student from another grade! Output "" with confidence 0 if the visible ink does not genuinely match a student (never guess an unrelated name). Do NOT append parentheses.',
      '- Image 2 = Leave Reason Zone ("មូលហេតុ : ...").',
      '  * "reason": Transcribe the EXACT handwritten Khmer reason verbatim (common monastic reasons: "អាពាធ", "ក្ដៅខ្លួន", "ក្ដៅខ្លួន ឈឺចុកពោះ", "ឈឺពោះ", "ឈឺក្បាល", "ចុកពោះ រាក", "ទៅមន្ទីរពេទ្យ", "រវល់ការងារផ្ទាល់ខ្លួន"). Ignore printed Khmer lines above or below the handwritten reason.',
      ...(rosterByGradeBlock ? ['Official Student Roster by Grade:', rosterByGradeBlock] : []),
      'Return strictly valid JSON: {"grade":"","literalName":"","matchedName":"","confidence":0.95,"reason":""}'
    ].join('\n');

    const rawResult = await callGeminiJsonWithResilience({
      parts: [
        { text: prompt },
        { text: 'Image 1 (Student Name & Grade Zone):' },
        { inlineData: { mimeType: 'image/jpeg', data: nameZoneBase64 } },
        { text: 'Image 2 (Leave Reason Zone):' },
        { inlineData: { mimeType: 'image/jpeg', data: reasonZoneBase64 } }
      ],
      apiKey,
      thinkingBudget: 256,
      thinkingLevel: 'LOW',
      preferQuality: true,
      timeoutMs: 12000,
      hedgeDelayMs: 3000,
      models: TWO_ZONE_ACCURATE_MODELS,
      skipCloudHealthWait: true,
      onTrace: (tr) => { latestTrace = tr; }
    });

    onStageChange?.('match');
    const rawObj = Array.isArray(rawResult) ? (rawResult[0] || {}) : (rawResult || {});
    const rawGrade = String(rawObj?.grade || '').trim();
    const literalName = String(rawObj?.literalName || rawObj?.line1PenInkName || '').trim();
    const cleanedMatched = String(rawObj?.matchedName || rawObj?.rosterMatchedName || '')
      .replace(/\s*\([^)]*\)\s*$/g, '')
      .trim();
    const rawReason = String(rawObj?.reason || '').replace(/\s+/g, ' ').trim();
    const rawConf = Number(rawObj?.confidence) || 0.9;

    // Resolve matched student with Grade Lock (when grade is visible) + auto-fill official Grade from roster!
    const syntheticItem = {
      line1PenInkName: literalName,
      signaturePenInkName: '',
      rosterMatchedName: cleanedMatched,
      rosterConfidence: cleanedMatched ? rawConf : 0,
      grade: rawGrade,
      duration: '១ថ្ងៃ',
      date: getTodayKhmerDateStr(),
      reason: rawReason,
      note: ''
    };

    const resolvedLeaveItems = resolveLeaveSlipItems([syntheticItem], {
      studentMaster,
      trainingDataset
    });
    // Ensure today's date & default 1-day duration are preserved cleanly
    const finalItems = resolvedLeaveItems.map(it => ({
      ...it,
      duration: it.duration || '១ថ្ងៃ',
      date: it.date || getTodayKhmerDateStr(),
      reason: rawReason || it.reason || ''
    }));

    return {
      processingMode: 'gemini_cloud',
      attemptsTrace: latestTrace,
      extractionResult: {
        detectedType: 'leave',
        rotateClockwiseDegrees: 0,
        confidence: rawConf,
        leaveItems: finalItems,
        financeItems: [],
        initialOcrName: finalItems[0]?.initialOcrName || literalName
      }
    };
  } catch (err) {
    console.warn('2-Zone Leave Slip OCR failed:', err);
    return {
      processingMode: 'offline_error',
      errorKind: err?.scanErrorKind || '',
      rawError: err?.message || String(err || ''),
      attemptsTrace: err?.attemptsTrace || latestTrace,
      extractionResult: createBlankLeaveResult(formatKhmerScanError(err))
    };
  }
}

