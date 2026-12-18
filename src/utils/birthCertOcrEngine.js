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

function normalizeGradeKeyFromScan(rawGrade = '') {
  const s = toArabicDigits(cleanText(rawGrade)).toLowerCase();
  if (!s) return '';
  if (s.includes('មត្តេយ្យ') || s === 'k' || s === '0') return 'k';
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
    '  "nameLatin": "អក្សរឡាតាំង (អក្សរធំ UPPERCASE ឧ. RUOS NARANN ឬទទេបើគ្មាន)",',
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
    '  "confidence": 0.95',
    '}',
    'ក្បួនដាច់ខាត៖',
    '១. អានតែអក្សរសរសេរដៃពិតលើក្រដាសប៉ុណ្ណោះ — ហាមស្មាន ឬបង្កើតព័ត៌មានដែលគ្មានលើក្រដាស (បើប្រឡោះទទេ ដាក់ "")។',
    '២. ប្រយ័ត្នបំបែកទីកន្លែងកំណើត (ជួរទី ២-៣ ក្រោយ ថ្ងៃខែឆ្នាំកំណើត) ឱ្យដាច់ពី អាសយដ្ឋានវត្តបួស (ជួរទី ៥-៦ ក្រោយ នៅវត្ត...)។',
    '៣. លេខទូរស័ព្ទ និងលេខសង្ឃដីកា ត្រូវរក្សាគ្រប់ខ្ទង់ឱ្យត្រឹមត្រូវ ១០០% (បម្លែងលេខខ្មែរ ០-៩ ទៅលេខអារ៉ាប់ 0-9) ហាមកាត់ខ្ទង់ចោល។',
    '៤. បើមានប្រអប់ធីក ☑ ភិក្ខុ ឬ សាមណេរ សូមដាក់ rawGender = "បព្វជិត"។',
    `៥. ឆ្នាំសិក្សាបច្ចុប្បន្នគឺ ${referenceYear}។`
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
    '  "confidence": 0.95',
    '}',
    'ក្បួនដាច់ខាត៖',
    '១. សម្រាប់សំបុត្រកំណើត៖ ស្រង់តែព័ត៌មានទារក/សាមីខ្លួនខាងលើសម្រាប់ឈ្មោះ ថ្ងៃកំណើត និងទីកន្លែងកំណើត (កុំច្រឡំឪពុកម្ដាយ ឬថ្ងៃចុះហត្ថលេខា)។',
    '២. សម្រាប់ពាក្យសុំចុះឈ្មោះ៖ អានអក្សរដៃពិត បំបែកទីកន្លែងកំណើតឱ្យដាច់ពីអាសយដ្ឋានវត្តបួស និងរក្សាលេខទូរស័ព្ទ/លេខសង្ឃដីកាឱ្យគ្រប់ខ្ទង់ ១០០%។',
    '៣. ហាមបង្កើត ឬស្មានទិន្នន័យដែលគ្មានលើក្រដាស — បើទទេដាក់ ""។',
    `៤. ឆ្នាំសិក្សាបច្ចុប្បន្នគឺ ${referenceYear}។`
  ].join('\n');
}

function buildPairedStudentDocsPrompt(referenceYear = 2026) {
  return [
    'អ្នកជាអ្នកជំនាញអានឯកសារសមណសិស្សកម្ពុជាជាគូ (២ សន្លឹកជាប់គ្នាជារបស់ **សមណសិស្សតែ ១ នាក់ដូចគ្នា**)៖',
    '- សន្លឹកមួយគឺ «ពាក្យសុំចុះឈ្មោះចូលរៀនសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង» (អក្សរព្រីន + សរសេរដៃ)',
    '- សន្លឹកមួយទៀតគឺ «សំបុត្រកំណើត / សំបុត្របញ្ជាក់កំណើត / សេចក្ដីចម្លង» ផ្លូវការ',
    'សូមផ្ទៀងផ្ទាត់ព័ត៌មានពីរូបទាំង ២ បញ្ចូលគ្នាជាព័ត៌មានសិស្សតែ ១ នាក់ដែលត្រឹមត្រូវបំផុត រួចបញ្ជូនជា JSON សុទ្ធតាមទម្រង់ខាងក្រោម៖',
    '{',
    '  "docType": "paired",',
    '  "docKind": "ពាក្យចូលរៀន + សំបុត្រកំណើត",',
    '  "image1Role": "enroll_form" ឬ "birth_cert",',
    '  "image2Role": "birth_cert" ឬ "enroll_form",',
    '  "gradeText": "ថ្នាក់មត្តេយ្យ ឬ ថ្នាក់ទី១ ឬ ថ្នាក់ទី២ ឬ ថ្នាក់ទី៣ (មើលលើពាក្យសុំចូលរៀន)",',
    '  "familyName": "នាមត្រកូលសិស្សជាអក្សរខ្មែរពិត (យកសំបុត្រកំណើតជាគោល ផ្ទៀងនឹងពាក្យចូលរៀន)",',
    '  "givenName": "នាមខ្លួនសិស្សជាអក្សរខ្មែរពិត (យកសំបុត្រកំណើតជាគោល ផ្ទៀងនឹងពាក្យចូលរៀន)",',
    '  "fullName": "គោត្តនាម-នាមពេញរបស់សិស្សជាអក្សរខ្មែរ",',
    '  "nameLatin": "អក្សរឡាតាំង UPPERCASE (ពីពាក្យសុំចូលរៀន ឬសំបុត្រកំណើត បើមាន)",',
    '  "rawGender": "បព្វជិត" ឬ "ប្រុស" ឬ "ស្រី",',
    '  "monkRank": "ភិក្ខុ" ឬ "សាមណេរ" ឬ "" (មើលប្រអប់ធីក ☑ លើពាក្យចូលរៀន),',
    '  "dob": "DD/MM/YYYY ជាលេខអារ៉ាប់ (យកថ្ងៃខែឆ្នាំកំណើតទារក/សិស្សលើសំបុត្រកំណើតជាគោល មិនមែនឪពុកម្ដាយ ឬថ្ងៃចុះហត្ថលេខាទេ)",',
    '  "age": "អាយុ/ព្រះជន្មជាលេខអារ៉ាប់",',
    '  "village": "ភូមិកំណើតសិស្ស (គ្មានពាក្យ ភូមិ)",',
    '  "commune": "ឃុំ/សង្កាត់កំណើតសិស្ស (គ្មានពាក្យ ឃុំ/សង្កាត់)",',
    '  "district": "ស្រុក/ខណ្ឌកំណើតសិស្ស (គ្មានពាក្យ ស្រុក/ខណ្ឌ)",',
    '  "province": "រាជធានី/ខេត្តកំណើតសិស្ស (គ្មានពាក្យ ខេត្ត/រាជធានី)",',
    '  "fatherName": "ឈ្មោះឪពុក (ពីសំបុត្រកំណើត បើមាន)",',
    '  "motherName": "ឈ្មោះម្ដាយ (ពីសំបុត្រកំណើត បើមាន)",',
    '  "vassa": "ចំនួនវស្សា ជាលេខអារ៉ាប់ (ពីពាក្យចូលរៀន)",',
    '  "templeName": "ឈ្មោះវត្តបួស (ពីពាក្យចូលរៀន)",',
    '  "templeVillage": "ភូមិវត្តបួស (គ្មានពាក្យ ភូមិ)",',
    '  "templeCommune": "ឃុំ/សង្កាត់វត្តបួស",',
    '  "templeDistrict": "ស្រុក/ក្រុងវត្តបួស",',
    '  "templeProvince": "រាជធានី/ខេត្តវត្តបួស",',
    '  "monkDocType": "សង្ឃដីកា" ឬ "ឆាយា" ឬ "",',
    '  "monkDocNo": "លេខសង្ឃដីកា/ឆាយា គ្រប់ខ្ទង់ជាលេខអារ៉ាប់ (បើមាន)",',
    '  "studentRole": "សមណៈសិស្ស" ឬ "និស្សិត" ឬ "",',
    '  "studyPlace": "ឈ្មោះវត្តស្នាក់នៅសិក្សា (ពីពាក្យចូលរៀន)",',
    '  "guardianPhone": "លេខទូរស័ព្ទអាណាព្យាបាល គ្រប់ខ្ទង់ជាលេខអារ៉ាប់ (បើមានច្រើនផ្តាច់ដោយ ,)",',
    '  "abbotPhone": "លេខទូរស័ព្ទព្រះចៅអធិការវត្ត គ្រប់ខ្ទង់ជាលេខអារ៉ាប់ (បើមានច្រើនផ្តាច់ដោយ ,)",',
    '  "confidence": 0.96',
    '}',
    'ក្បួនដាច់ខាត៖',
    '១. អាទិភាពសំបុត្រកំណើត៖ ប្រើសំបុត្រកំណើតជាគោលសម្រាប់ ឈ្មោះផ្លូវការ, ថ្ងៃខែឆ្នាំកំណើតទារក, ទីកន្លែងកំណើត, ឈ្មោះឪពុក និងឈ្មោះម្ដាយ (កុំច្រឡំថ្ងៃកំណើតឪពុកម្ដាយ ឬថ្ងៃចុះហត្ថលេខាឃុំ)។ បើអក្សរលើសំបុត្រកំណើតរាងព្រិល សូមផ្ទៀងជាមួយពាក្យសុំចូលរៀន។',
    '២. អាទិភាពពាក្យសុំចូលរៀន៖ ស្រង់យក ថ្នាក់រៀន, អក្សរឡាតាំង, បួសជា (ភិក្ខុ/សាមណេរ), វស្សា, ឈ្មោះនិងអាសយដ្ឋានវត្តបួស, លេខសង្ឃដីកា/ឆាយា, វត្តស្នាក់នៅ, លេខទូរស័ព្ទអាណាព្យាបាល និងលេខទូរស័ព្ទព្រះចៅអធិការ ឱ្យគ្រប់ខ្ទង់ ១០០%។',
    '៣. ប្រាប់ image1Role និង image2Role តាមការពិតលើរូបទី ១ និងរូបទី ២ (enroll_form ឬ birth_cert) ដើម្បីប្រព័ន្ធភ្ជាប់រូបត្រូវប្រឡោះដោយស្វ័យប្រវត្តិ។',
    '៤. បំបែកទីកន្លែងកំណើតឱ្យដាច់ពីអាសយដ្ឋានវត្តបួស — ប្រឡោះណាគ្មានលើក្រដាសទាំង ២ ដាក់ "" ហាមស្មាន។',
    `៥. ឆ្នាំសិក្សាបច្ចុប្បន្នគឺ ${referenceYear}។`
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
    detectedGradeKey,
    rawGender,
    fatherName,
    motherName,
    confidence: Number.isFinite(Number(obj.confidence)) ? Number(obj.confidence) : 0.9,
    profile: {
      name,
      nameLatin: cleanText(obj.nameLatin || '').toUpperCase(),
      gender: monkRank === 'ភិក្ខុ' || monkRank === 'សាមណេរ' ? 'បព្វជិត' : gender,
      monkRank: monkRank === 'ភិក្ខុ' || monkRank === 'សាមណេរ' ? monkRank : '',
      vassa: toArabicDigits(cleanText(obj.vassa || '')).replace(/[^0-9]/g, ''),
      templeName: cleanText(obj.templeName || ''),
      templeVillage: stripAdminPrefix(obj.templeVillage || '', 'village'),
      templeCommune: stripAdminPrefix(obj.templeCommune || '', 'commune'),
      templeDistrict: stripAdminPrefix(obj.templeDistrict || '', 'district'),
      templeProvince: stripAdminPrefix(obj.templeProvince || '', 'province'),
      monkDocType: monkDocType === 'ឆាយា' ? 'ឆាយា' : monkDocType === 'សង្ឃដីកា' ? 'សង្ឃដីកា' : '',
      monkDocNo: toArabicDigits(cleanText(obj.monkDocNo || '')).replace(/[^0-9A-Za-z/-]/g, ''),
      studentRole: studentRole === 'និស្សិត' ? 'និស្សិត' : studentRole === 'សមណៈសិស្ស' ? 'សមណៈសិស្ស' : '',
      studyPlace: cleanText(obj.studyPlace || ''),
      status: 'ថ្មី',
      dob,
      age,
      village: stripAdminPrefix(obj.village || '', 'village'),
      commune: stripAdminPrefix(obj.commune || '', 'commune'),
      district: stripAdminPrefix(obj.district || '', 'district'),
      province: stripAdminPrefix(obj.province || '', 'province'),
      fatherName,
      motherName,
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
export async function scanStudentDocumentImage({
  dataUrl,
  originalFileSizeBytes = 0,
  referenceYear = 2026,
  scanMode = 'auto', // 'auto' | 'birth_cert' | 'enroll_form'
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

    // 2. Compress full image + generate contrast-enhanced focus crop
    onStage?.('reading');
    const compressed = await compressImageForOCR(workingDataUrl, originalFileSizeBytes, 'image/jpeg');
    const focusCropBase64 = await createBirthCertChildZoneCrop(workingDataUrl);

    const promptText =
      scanMode === 'enroll_form'
        ? buildEnrollFormPrompt(referenceYear)
        : scanMode === 'birth_cert'
          ? buildBirthCertPrompt(referenceYear)
          : buildAutoStudentDocPrompt(referenceYear);

    const parts = [
      { text: promptText },
      { text: 'រូបទី ១ (ឯកសារពេញសន្លឹក):' },
      { inlineData: { mimeType: compressed.mimeType || 'image/jpeg', data: compressed.base64 } }
    ];

    if (focusCropBase64) {
      parts.push({ text: 'រូបទី ២ (ពង្រីកច្បាស់ផ្នែកព័ត៌មានសំខាន់ៗ):' });
      parts.push({ inlineData: { mimeType: 'image/jpeg', data: focusCropBase64 } });
    }

    const parsed = await callGeminiJsonWithResilience({
      parts,
      apiKey: effectiveKey,
      thinkingBudget: 1024,
      thinkingLevel: 'MEDIUM',
      preferQuality: true,
      timeoutMs: 26000,
      hedgeDelayMs: 8500
    });

    const normalized = normalizeParsedStudentScan(parsed, { referenceYear, monkMaleDefault, scanMode });
    return {
      rotatedDataUrl: workingDataUrl,
      rotatedDegrees,
      ...normalized
    };
  } catch (err) {
    throw new Error(formatKhmerScanError(err));
  } finally {
    setScanInProgress(false);
  }
}

/**
 * Scan BOTH paired documents of 1 student (Enrollment Form + Birth Certificate) in ONE single Gemini request!
 * 2x faster, 1/2 API calls, cross-verifies Birth Cert + Enroll Form into ONE unified profile,
 * and auto-detects if the user shot them in reverse order.
 */
export async function scanStudentDocumentPair({
  enrollDataUrl = '',
  enrollFileSize = 0,
  birthCertDataUrl = '',
  birthCertFileSize = 0,
  referenceYear = 2026,
  monkMaleDefault = true,
  skipAutoOrient = false,
  apiKey = '',
  onStage = null
}) {
  const hasEnroll = Boolean(enrollDataUrl);
  const hasBirth = Boolean(birthCertDataUrl);
  if (!hasEnroll && !hasBirth) {
    throw new Error('មិនមានរូបភាពសម្រាប់ស្កេនទេ');
  }

  // Single-sheet fallback when student packet only has 1 sheet
  if (hasEnroll && !hasBirth) {
    const res = await scanStudentDocumentImage({
      dataUrl: enrollDataUrl,
      originalFileSizeBytes: enrollFileSize,
      referenceYear,
      scanMode: 'auto',
      monkMaleDefault,
      skipAutoOrient,
      apiKey,
      onStage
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
      dataUrl: birthCertDataUrl,
      originalFileSizeBytes: birthCertFileSize,
      referenceYear,
      scanMode: 'auto',
      monkMaleDefault,
      skipAutoOrient,
      apiKey,
      onStage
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
    let workingEnrollUrl = enrollDataUrl;
    let workingBirthUrl = birthCertDataUrl;

    const orientBestEffort = async (url) => {
      try {
        const orientRes = await detectUprightRotationWithAI(url, effectiveKey);
        if (orientRes && [90, 180, 270].includes(orientRes.degrees)) {
          const rot = await rotateImageDataUrl(url, orientRes.degrees, 1600);
          if (rot?.dataUrl) return rot.dataUrl;
        }
      } catch {
        // Best-effort only
      }
      return url;
    };

    if (!skipAutoOrient) {
      onStage?.('orienting');
      [workingEnrollUrl, workingBirthUrl] = await Promise.all([
        orientBestEffort(workingEnrollUrl),
        orientBestEffort(workingBirthUrl)
      ]);
    }

    onStage?.('reading');
    const [enrollCompressed, birthCompressed, birthFocusCrop] = await Promise.all([
      compressImageForOCR(workingEnrollUrl, enrollFileSize, 'image/jpeg'),
      compressImageForOCR(workingBirthUrl, birthCertFileSize, 'image/jpeg'),
      createBirthCertChildZoneCrop(workingBirthUrl)
    ]);

    const parts = [
      { text: buildPairedStudentDocsPrompt(referenceYear) },
      { text: 'រូបទី ១ (សន្លឹកទី ១ — ជាទូទៅជាពាក្យសុំចូលរៀន):' },
      { inlineData: { mimeType: enrollCompressed.mimeType || 'image/jpeg', data: enrollCompressed.base64 } },
      { text: 'រូបទី ២ (សន្លឹកទី ២ — ជាទូទៅជាសំបុត្រកំណើត):' },
      { inlineData: { mimeType: birthCompressed.mimeType || 'image/jpeg', data: birthCompressed.base64 } }
    ];

    if (birthFocusCrop) {
      parts.push({ text: 'រូបទី ៣ (ពង្រីកច្បាស់ផ្នែកព័ត៌មានសំខាន់ៗលើរូបទី ២):' });
      parts.push({ inlineData: { mimeType: 'image/jpeg', data: birthFocusCrop } });
    }

    const parsed = await callGeminiJsonWithResilience({
      parts,
      apiKey: effectiveKey,
      thinkingBudget: 1280,
      thinkingLevel: 'MEDIUM',
      preferQuality: true,
      timeoutMs: 32000,
      hedgeDelayMs: 9500
    });

    const normalized = normalizeParsedStudentScan(parsed, {
      referenceYear,
      monkMaleDefault,
      scanMode: 'paired'
    });

    // If user accidentally shot Birth Cert first and Enrollment Form second, auto-swap the two photos!
    const finalEnrollUrl = normalized.swappedOrder ? workingBirthUrl : workingEnrollUrl;
    const finalBirthUrl = normalized.swappedOrder ? workingEnrollUrl : workingBirthUrl;

    return {
      ...normalized,
      enrollDataUrl: finalEnrollUrl,
      birthCertDataUrl: finalBirthUrl
    };
  } catch (err) {
    throw new Error(formatKhmerScanError(err));
  } finally {
    setScanInProgress(false);
  }
}

/**
 * Backwards-compatible wrapper for scanning Birth Certificates directly.
 */
export async function scanBirthCertificateImage(opts = {}) {
  return scanStudentDocumentImage({ ...opts, scanMode: opts.scanMode || 'birth_cert' });
}
