// Isolated Cambodian Dhamma-Vinaya Exam Application OCR Engine
// (ពាក្យសុំប្រឡងវិញ្ញាបនបត្រធម្មវិន័យ ថ្នាក់ ត្រី-ទោ-ឯក)
// Strictly follows "One Door -> Isolated Rooms" architecture from khmer-ocr-scan:
// - Reuses transport/resilience/rotation from `ocrCore.js` & `ocrService.js`
// - Zero Leave-Slip, Finance-Receipt, or Birth-Certificate prompt bleed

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
import { KHMER_SOLAR_MONTHS } from './khmerCalendar';
import { normalizeExamGender, normalizeExamBirthMonth } from './examApplicationBuilder';

const MONTH_NUM_TO_KHMER = {
  1: 'មករា',
  2: 'កុម្ភៈ',
  3: 'មីនា',
  4: 'មេសា',
  5: 'ឧសភា',
  6: 'មិថុនា',
  7: 'កក្កដា',
  8: 'សីហា',
  9: 'កញ្ញា',
  10: 'តុលា',
  11: 'វិច្ឆិកា',
  12: 'ធ្នូ'
};

function cleanText(raw = '') {
  return String(raw ?? '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripNamePrefix(raw = '') {
  return cleanText(raw)
    .replace(
      /^(ខ្ញុំបាទ\/នាងខ្ញុំឈ្មោះ|ខ្ញុំបាទ\/នាងខ្ញុំ|ខ្ញុំព្រះករុណា|ខ្ញុំបាទ|នាងខ្ញុំ|ព្រះនាម|គោត្តនាម-នាម|គោត្តនាម\s*និងនាម|ឈ្មោះ|នាម|សមណសិស្ស|សាមណេរ|ភិក្ខុ|ឧបាសក|ឧបាសិកា)[\s៖:.…]*/i,
      ''
    )
    .replace(/^[-–—.…_]+$/, '')
    .trim();
}

function stripAdminPrefix(raw = '', type = 'commune') {
  let s = cleanText(raw).replace(/^[:៖\-–—.,\s]+/, '').trim();
  if (!s || /^[-–—.…_]+$/.test(s)) return '';

  const patterns = {
    pagoda: /^(វត្ត|វ\.?|សាលា|ទីអារាម)[\s:៖]*/i,
    commune: /^(ឃុំ\s*\/\s*សង្កាត់|សង្កាត់\s*\/\s*ឃុំ|សង្កាត់|ឃុំ|ឃ\.?|ស\.?)[\s:៖]*/i,
    district: /^(ស្រុក\s*\/\s*ខណ្ឌ|ក្រុង\s*\/\s*ស្រុក|ស្រុក\s*\/\s*ក្រុង|ស្រុក|ក្រុង|ខណ្ឌ)[\s:៖]*/i,
    province: /^(រាជធានី\s*\/\s*ខេត្ត|ខេត្ត\s*\/\s*រាជធានី|រាជធានី|ខេត្ត)[\s:៖]*/i
  };

  const re = patterns[type];
  if (re) s = s.replace(re, '').trim();
  return s.replace(/^[:៖\-–—.,\s]+/, '').trim();
}

function normalizeDhammaClass(raw = '') {
  const s = cleanText(raw).toLowerCase();
  if (!s) return '';
  if (s === 'tri' || s.includes('ត្រី') || s.includes('ថ្នាក់ទី១') || s.includes('ថ្នាក់ទី ១')) return 'tri';
  if (s === 'tho' || s.includes('ទោ') || s.includes('ថ្នាក់ទី២') || s.includes('ថ្នាក់ទី ២')) return 'tho';
  if (s === 'ek' || s.includes('ឯក') || s.includes('ថ្នាក់ទី៣') || s.includes('ថ្នាក់ទី ៣')) return 'ek';
  return '';
}

function normalizeBirthMonthField(raw = '') {
  const s = normalizeExamBirthMonth(cleanText(raw));
  if (!s) return '';
  if (KHMER_SOLAR_MONTHS.includes(s)) return s;
  for (const m of KHMER_SOLAR_MONTHS) {
    if (s.includes(m)) return m;
  }
  if (s.includes('កុម្ភ')) return 'កុម្ភៈ';
  if (s.includes('មិនា') || s.includes('មីនា')) return 'មីនា';
  if (s.includes('វិច្ឆ')) return 'វិច្ឆិកា';
  const num = parseInt(toArabicDigits(s).replace(/[^0-9]/g, ''), 10);
  if (num >= 1 && num <= 12) return MONTH_NUM_TO_KHMER[num] || '';
  return s;
}

function parseCombinedDobFallback(dobRaw = '') {
  const s = toArabicDigits(cleanText(dobRaw));
  if (!s) return { day: '', month: '', year: '' };
  const dmy = s.match(/(\d{1,2})\s*[/\-.]\s*(\d{1,2})\s*[/\-.]\s*(\d{4})/);
  if (dmy) {
    return {
      day: String(parseInt(dmy[1], 10)),
      month: MONTH_NUM_TO_KHMER[parseInt(dmy[2], 10)] || '',
      year: dmy[3]
    };
  }
  const yearMatch = s.match(/\b(19\d{2}|20\d{2})\b/);
  const monthFound = normalizeBirthMonthField(s);
  const nums = (s.match(/\d+/g) || []).map((n) => parseInt(n, 10));
  const dayNum = nums.find((n) => n >= 1 && n <= 31);
  return {
    day: dayNum ? String(dayNum) : '',
    month: monthFound,
    year: yearMatch ? yearMatch[1] : ''
  };
}

/**
 * Contrast-enhanced zoomed crop focusing on the applicant body section of a Dhamma exam form.
 */
async function createDhammaFormBodyCrop(dataUrl) {
  try {
    const img = await loadImageElement(dataUrl);
    const sx = Math.round(img.width * 0.03);
    const sy = Math.round(img.height * 0.12);
    const sw = Math.max(120, Math.round(img.width * 0.94));
    const sh = Math.max(120, Math.round(img.height * 0.78));

    const maxW = 1500;
    const scale = Math.min(1.35, maxW / sw);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(sw * scale));
    canvas.height = Math.max(1, Math.round(sh * scale));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.filter = 'contrast(1.14) brightness(1.02)';
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
    ctx.filter = 'none';
    const url = canvas.toDataURL('image/jpeg', 0.9);
    const parts = url.split(',');
    return parts[1] || '';
  } catch {
    return '';
  }
}

function buildDhammaExamPrompt() {
  return `អ្នកគឺជាអ្នកជំនាញអានឯកសារភាសាខ្មែរ សម្រាប់ «ពាក្យសុំប្រឡងវិញ្ញាបនបត្រធម្មវិន័យ (ថ្នាក់ ត្រី-ទោ-ឯក)» នៅប្រទេសកម្ពុជា។

សូមអានរូបភាពដោយប្រុងប្រយ័ត្ន (អានតែទិន្នន័យពិតប្រាកដដែលមានសរសេរ ឬវាយលើក្រដាស ហាមស្មាន ឬបន្ថែមឈ្មោះក្លែងក្លាយ) និងប្រគល់ JSON តែមួយគត់តាមទម្រង់ខាងក្រោម៖
{
  "examClass": "tri" | "tho" | "ek" | "",
  "name": "គោត្តនាម និងនាមបេក្ខជន (ដកពាក្យ ខ្ញុំបាទ/នាងខ្ញុំ/សាមណេរ/ភិក្ខុ ចេញ)",
  "gender": "បព្វជិត" | "ប្រុស" | "ស្រី",
  "birthDay": "ថ្ងៃកំណើតជាលេខអារ៉ាប់ ១-៣១ (ឧ. 8 ឬ 15)",
  "birthMonth": "ខែកំណើតជាអក្សរខ្មែរ (មករា/កុម្ភៈ/មីនា/មេសា/ឧសភា/មិថុនា/កក្កដា/សីហា/កញ្ញា/តុលា/វិច្ឆិកា/ធ្នូ)",
  "birthYear": "ឆ្នាំកំណើត ៤ ខ្ទង់ជាលេខអារ៉ាប់ (ឧ. 2011)",
  "rawDob": "ខ្សែអក្សរថ្ងៃខែឆ្នាំកំណើតដើមបើមាន",
  "vassa": "ចំនួនវស្សាជាលេខអារ៉ាប់ (សម្រាប់តែបព្វជិត ឧ. 2 ឬ 3 — បើគ្រហស្ថ ប្រុស/ស្រី ដាក់ទទេ)",
  "monkTitle": "នាមបញ្ញត្តិ ឬឆាយា (ឧ. ចិត្តសាមណេរោ, ឋិតវំសោ — បើគ្មានដាក់ទទេ)",
  "pagoda": "ឈ្មោះវត្ត (ដកពាក្យ វត្ត ចេញ ឧ. ខេមវ័ន — បើគ្មានដាក់ទទេ)",
  "commune": "ឃុំ ឬសង្កាត់ (ដកពាក្យ ឃុំ/សង្កាត់ ចេញ)",
  "district": "ស្រុក ឬក្រុង ឬខណ្ឌ (ដកពាក្យ ស្រុក/ក្រុង/ខណ្ឌ ចេញ)",
  "province": "ខេត្ត ឬរាជធានី (ដកពាក្យ ខេត្ត/រាជធានី ចេញ)",
  "note": "ផ្សេងៗ (បើមានកំណត់សម្គាល់លើក្រដាស មិនមានដាក់ទទេ)",
  "confidence": 0.0-1.0
}

ច្បាប់សំខាន់ៗ៖
1. រក្សាអក្ខរាវិរុទ្ធឈ្មោះខ្មែរ និងនាមបញ្ញត្តិបាលីឱ្យត្រឹមត្រូវបំផុតតាមអ្វីដែលសរសេរលើក្រដាស។
2. "examClass": បើឃើញធីក ឬសរសេរ «ថ្នាក់ត្រី/ត្រី» → "tri", «ថ្នាក់ទោ/ទោ» → "tho", «ថ្នាក់ឯក/ឯក» → "ek"។ បើមិនច្បាស់ដាក់ ""។
3. "gender": បើជា សាមណេរ / ភិក្ខុ / បព្វជិត / សមណសិស្ស ឬមានសរសេរ «វស្សា»/«នាមបញ្ញត្តិ» → ដាក់ "បព្វជិត"។ បើជាគ្រហស្ថ → "ប្រុស" ឬ "ស្រី"។
4. "pagoda/commune/district/province": អានពីផ្នែក «ទីលំនៅបច្ចុប្បន្ន / ទីលំនៅពេលប្រឡង / វត្ត...»។ បើមិនឃើញសរសេរ ដាក់ "" (ហាមប្រឌិតឈ្មោះវត្ត ឬខេត្តដោយខ្លួនឯង)។
5. រក្សាគ្រប់ខ្ទង់លេខថ្ងៃ-ឆ្នាំ-វស្សាឱ្យត្រឹមត្រូវ ១០០% (បម្លែងលេខខ្មែរ ០-៩ ទៅលេខអារ៉ាប់ 0-9)។`;
}

/**
 * Scan a Dhamma-Vinaya Exam Application photo into a structured candidate object.
 */
export async function scanDhammaExamApplicationImage({
  dataUrl,
  originalFileSizeBytes = 0,
  defaultClassKey = 'tri',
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

    // 2. Compress full image + contrast-enhanced body crop
    onStage?.('reading');
    const compressed = await compressImageForOCR(workingDataUrl, originalFileSizeBytes, 'image/jpeg');
    const bodyCropBase64 = await createDhammaFormBodyCrop(workingDataUrl);

    const parts = [
      { text: buildDhammaExamPrompt() },
      { text: 'រូបទី ១ (ពាក្យសុំប្រឡងធម្មវិន័យពេញ):' },
      { inlineData: { mimeType: compressed.mimeType || 'image/jpeg', data: compressed.base64 } }
    ];

    if (bodyCropBase64) {
      parts.push({ text: 'រូបទី ២ (ពង្រីកច្បាស់ផ្នែកព័ត៌មានបេក្ខជន និងទីលំនៅ):' });
      parts.push({ inlineData: { mimeType: 'image/jpeg', data: bodyCropBase64 } });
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
    const detectedClass = normalizeDhammaClass(obj.examClass || obj.classLevel || '');
    const classKey = ['tri', 'tho', 'ek'].includes(detectedClass)
      ? detectedClass
      : ['tri', 'tho', 'ek'].includes(defaultClassKey)
        ? defaultClassKey
        : 'tri';

    const fallbackDob = parseCombinedDobFallback(obj.rawDob || obj.dob || '');
    const birthDayRaw = toArabicDigits(cleanText(obj.birthDay || fallbackDob.day)).replace(/[^0-9]/g, '');
    const birthDay = birthDayRaw ? String(parseInt(birthDayRaw, 10)) : '';
    const birthMonth = normalizeBirthMonthField(obj.birthMonth || fallbackDob.month);
    const birthYearRaw = toArabicDigits(cleanText(obj.birthYear || fallbackDob.year)).replace(/[^0-9]/g, '');
    const birthYear = birthYearRaw.length === 4 ? birthYearRaw : birthYearRaw.slice(0, 4);

    const vassa = toArabicDigits(cleanText(obj.vassa || '')).replace(/[^0-9]/g, '');
    const monkTitle = cleanText(obj.monkTitle || '');
    let gender = normalizeExamGender(obj.gender || '');
    if (!gender || !['បព្វជិត', 'ប្រុស', 'ស្រី'].includes(gender)) {
      gender = vassa || monkTitle ? 'បព្វជិត' : 'បព្វជិត';
    }
    if ((vassa || monkTitle) && gender === 'ប្រុស') {
      gender = 'បព្វជិត';
    }

    return {
      rotatedDataUrl: workingDataUrl,
      rotatedDegrees,
      detectedClass,
      classKey,
      confidence: Number.isFinite(Number(obj.confidence)) ? Number(obj.confidence) : 0.9,
      candidate: {
        name: stripNamePrefix(obj.name || obj.fullName || ''),
        gender,
        birthDay,
        birthMonth,
        birthYear,
        vassa: gender === 'បព្វជិត' ? vassa : '',
        monkTitle: gender === 'បព្វជិត' ? monkTitle : '',
        pagoda: stripAdminPrefix(obj.pagoda || '', 'pagoda'),
        commune: stripAdminPrefix(obj.commune || '', 'commune'),
        district: stripAdminPrefix(obj.district || '', 'district'),
        province: stripAdminPrefix(obj.province || '', 'province'),
        note: cleanText(obj.note || '')
      }
    };
  } catch (err) {
    throw new Error(formatKhmerScanError(err));
  } finally {
    setScanInProgress(false);
  }
}
