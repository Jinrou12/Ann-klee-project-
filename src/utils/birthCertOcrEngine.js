// Isolated Cambodian Birth Certificate OCR Engine (សំបុត្រកំណើត / សំបុត្របញ្ជាក់កំណើត / សេចក្ដីចម្លង)
// Strictly follows "One Door -> Isolated Rooms" architecture:
// - Reuses transport/resilience/rotation from `ocrCore.js` & `ocrService.js`
// - Zero Leave-Slip or Finance-Receipt prompt rules live here

import {
  callGeminiJsonWithResilience,
  formatKhmerScanError,
  loadImageElement,
  rotateImageDataUrl,
  compressImageForOCR
} from './ocrCore';
import { detectUprightRotationWithAI } from './ocrService';
import { getStoredApiKey } from './storage';
import { setScanInProgress } from './geminiKeyMonitor';
import { toArabicDigits } from './khmerNumerals';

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
    if (giv.startsWith(fam)) return giv;
    return `${fam} ${giv}`;
  }
  if (full) return full;
  return fam || giv || '';
}

/**
 * Contrast-enhanced zoom crop focusing on the Child Identity & Birthplace table zone
 * (x: 2%..98%, y: 10%..74%) so small Khmer subscripts and handwritten ink read sharply.
 */
async function createBirthCertChildZoneCrop(dataUrl) {
  const img = await loadImageElement(dataUrl);
  if (!img) return null;

  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (!w || !h) return null;

  try {
    const sx = Math.round(w * 0.02);
    const sy = Math.round(h * 0.1);
    const sw = Math.max(1, Math.round(w * 0.96));
    const sh = Math.max(1, Math.round(h * 0.64));

    const maxTargetW = 1200;
    const scale = sw > maxTargetW ? maxTargetW / sw : Math.min(1.25, maxTargetW / sw);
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
    if ('filter' in ctx) {
      ctx.filter = 'contrast(1.14)';
    }
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, tw, th);
    if ('filter' in ctx) {
      ctx.filter = 'none';
    }

    const cropDataUrl = canvas.toDataURL('image/jpeg', 0.82);
    canvas.width = 0;
    canvas.height = 0;
    const base64 = cropDataUrl.split(',')[1] || '';
    return base64.length > 100 ? base64 : null;
  } catch {
    return null;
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
    '  "confidence": 0.95',
    '}',
    'ក្បួនដាច់ខាត៖',
    '១. ហាមច្រឡំមនុស្ស៖ លើសំបុត្រកំណើតមានឈ្មោះ ៣ នាក់ (ទារក/សាមីខ្លួន នៅផ្នែកខាងលើ, ឪពុក នៅផ្នែកកណ្ដាលឆ្វេង, ម្ដាយ នៅផ្នែកកណ្ដាលស្ដាំ)។ ត្រូវស្រង់យក **តែព័ត៌មានរបស់ទារក/សាមីខ្លួន (ផ្នែកខាងលើ)** ប៉ុណ្ណោះ សម្រាប់ familyName, givenName, fullName, rawGender, dob, និង ទីកន្លែងកំណើត (village, commune, district, province)!',
    '២. ហាមច្រឡំកាលបរិច្ឆេទ៖ dob ត្រូវជា «ថ្ងៃ ខែ ឆ្នាំកំណើតរបស់ទារក» មិនមែនថ្ងៃកំណើតឪពុក/ម្ដាយ និងមិនមែនថ្ងៃចុះហត្ថលេខាឃុំ/សង្កាត់នៅខាងក្រោមក្រដាសទេ! បើសំបុត្រសរសេរជាអក្សរខ្មែរ (ឧ. "ថ្ងៃទីដប់ប្រាំ ខែមេសា ឆ្នាំពីរពាន់ដប់ប្រាំ") ត្រូវបម្លែងជាលេខអារ៉ាប់ DD/MM/YYYY ឱ្យត្រឹមត្រូវ ១០០% ("15/04/2015")។',
    '៣. ពិនិត្យតួអក្សរខ្មែរ ជើងអក្សរ (្) និងស្រៈ ក្នុងឈ្មោះ និងឈ្មោះភូមិ/ឃុំ/ស្រុក/ខេត្ត ឱ្យត្រឹមត្រូវបំផុតតាមអក្សរពិត (ផ្ទៀងផ្ទាត់រូបពេញ និងរូបពង្រីកទី ២)។',
    '៤. បើសំបុត្រកំណើតសរសេរតែ «ឃុំ/ស្រុក/ខេត្ត» ដោយគ្មាន «ភូមិ» ដាក់ village = "" (ហាមបង្កើតឈ្មោះភូមិខ្លួនឯង)។',
    `៥. ឆ្នាំសិក្សាបច្ចុប្បន្នគឺ ${referenceYear} — ត្រូវប្រាកដថាឆ្នាំកំណើតរបស់ទារកសមហេតុផល (ជាទូទៅ ២០០០–២០២៣)។`
  ].join('\n');
}

/**
 * Scan a Cambodian Birth Certificate photo (auto-orients sideways photos first, then extracts
 * all Student Profile columns cleanly with honest Khmer error handling).
 */
export async function scanBirthCertificateImage({
  dataUrl,
  originalFileSizeBytes = 0,
  referenceYear = 2026,
  monkMaleDefault = true,
  skipAutoOrient = false,
  apiKey = '',
  onStage = null
}) {
  if (!dataUrl) {
    throw new Error('មិនមានរូបភាពសម្រាប់ស្កេនទេ');
  }

  const effectiveKey = apiKey || getStoredApiKey() || '';
  setScanInProgress(true);
  try {
    let workingDataUrl = dataUrl;
    let rotatedDegrees = 0;

    // 1. Auto-orient sideways/upside-down mobile photos before final OCR
    if (!skipAutoOrient) {
      onStage?.('orienting');
      try {
        const orientRes = await detectUprightRotationWithAI(workingDataUrl, effectiveKey);
        if (orientRes && [90, 180, 270].includes(orientRes.degrees)) {
          const rot = await rotateImageDataUrl(workingDataUrl, orientRes.degrees, 1600);
          if (rot?.dataUrl) {
            workingDataUrl = rot.dataUrl;
            rotatedDegrees = orientRes.degrees;
          }
        }
      } catch {
        // Orientation hint is best-effort; continue with original image
      }
    }

    // 2. Compress full image + generate contrast-enhanced Child Identity crop
    onStage?.('reading');
    const compressed = await compressImageForOCR(workingDataUrl, originalFileSizeBytes, 'image/jpeg');
    const childCropBase64 = await createBirthCertChildZoneCrop(workingDataUrl);

    const parts = [
      { text: buildBirthCertPrompt(referenceYear) },
      { text: 'រូបទី ១ (សំបុត្រកំណើតពេញ):' },
      { inlineData: { mimeType: compressed.mimeType || 'image/jpeg', data: compressed.base64 } }
    ];

    if (childCropBase64) {
      parts.push({ text: 'រូបទី ២ (ពង្រីកច្បាស់ផ្នែកព័ត៌មានទារក និងទីកន្លែងកំណើត):' });
      parts.push({ inlineData: { mimeType: 'image/jpeg', data: childCropBase64 } });
    }

    const parsed = await callGeminiJsonWithResilience({
      parts,
      apiKey: effectiveKey,
      thinkingBudget: 1024,
      thinkingLevel: 'MEDIUM',
      preferQuality: true,
      timeoutMs: 24000,
      hedgeDelayMs: 8000
    });

    const obj = Array.isArray(parsed) ? (parsed[0] || {}) : (parsed || {});
    const name = buildStudentFullName(obj.familyName, obj.givenName, obj.fullName);
    const dob = normalizeBirthCertDob(obj.dob || obj.dateOfBirth || '');
    const age = calculateAgeFromDob(dob, referenceYear);
    const rawGender = cleanText(obj.rawGender || obj.gender || '');
    const gender = normalizeBirthCertGender(rawGender, { monkMaleDefault });

    const fatherName = cleanText(obj.fatherName || '');
    const motherName = cleanText(obj.motherName || '');

    return {
      rotatedDataUrl: workingDataUrl,
      rotatedDegrees,
      docKind: cleanText(obj.docKind || 'សំបុត្រកំណើត'),
      rawGender,
      fatherName,
      motherName,
      confidence: Number.isFinite(Number(obj.confidence)) ? Number(obj.confidence) : 0.9,
      profile: {
        name,
        gender,
        status: 'ថ្មី',
        dob,
        age,
        village: stripAdminPrefix(obj.village || '', 'village'),
        commune: stripAdminPrefix(obj.commune || '', 'commune'),
        district: stripAdminPrefix(obj.district || '', 'district'),
        province: stripAdminPrefix(obj.province || '', 'province'),
        fatherName,
        motherName,
        guardianPhone: normalizeGuardianPhone(obj.guardianPhone || obj.phone || '')
      }
    };
  } catch (err) {
    throw new Error(formatKhmerScanError(err));
  } finally {
    setScanInProgress(false);
  }
}
