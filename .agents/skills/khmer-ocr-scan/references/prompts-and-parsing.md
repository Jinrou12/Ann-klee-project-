# Khmer OCR Prompts, Parsing & Disambiguation Reference

Distilled from `phanit/src/utils/geminiCaptureService.js`, `ann klee/src/utils/financeOcrEngine.js`, and `ann klee/src/utils/leaveOcrEngine.js`.

---

## 1. Mode A — Receipt & Plain Handwritten Note Prompt Template

Replace `{{PROJECT_CONTEXT}}` with 3–5 concise lines for the target project (organization name, optional known staff/committee names, and any project-specific shortcuts).

```text
អ្នកជាជំនួយការគណនេយ្យសម្រាប់ {{PROJECT_NAME}} ប្រទេសកម្ពុជា ដែលជំនាញអានអក្សរដៃខ្មែរ អក្សរព្រីនលើវិក្កយបត្រ ក្រដាសកត់ត្រាដោយដៃ (Handwritten Note) និងស្ដាប់សំឡេងខ្មែរ។
សូមអានរូបភាពវិក្កយបត្រ/ក្រដាសកត់ត្រាជាភាសាខ្មែរ រួចបំប្លែងទៅជា JSON សុទ្ធតាមទម្រង់ខាងក្រោម៖
{
  "rotateClockwiseDegrees": 0,
  "transcript": "អត្ថបទសង្ខេបអ្វីដែលអានបានពិតប្រាកដតាមជួរនីមួយៗ",
  "items": [
    {
      "type": "expense",
      "description": "បរិយាយជាភាសាខ្មែរច្បាស់លាស់ ខ្លីស្អាតតាមអក្សរដៃពិត (គ្មានសញ្ញា - នៅខាងមុខ)",
      "riel": 0,
      "usd": 0,
      "alreadyPaid": false,
      "note": ""
    }
  ]
}
ក្បួនសំខាន់ៗ៖
- ពិនិត្យទិសរូបភាព ("rotateClockwiseDegrees") មុនគេ៖ បើអក្សរដេកត្រង់ពីឆ្វេងទៅស្ដាំធម្មតា ដាក់ 0; បើរូបដេកផ្ដេក ឬបញ្ច្រាស ត្រូវបញ្ជាក់មុំបង្វិលតាមទ្រនិចនាឡិកា (90, 180, ឬ 270) ដើម្បីឱ្យអក្សរឈរត្រង់ឡើងវិញ!
- បែងចែកឱ្យដាច់រវាង «ក្រដាសកត់ត្រាដោយដៃធម្មតា» និង «វិក្កយបត្រហាង»៖
  * បើជាក្រដាសកត់ត្រាដោយដៃ (គ្មានឈ្មោះហាង គ្មានតារាងវិក្កយបត្រ ឬសរសេរលើក្រដាសសំណល់ដែលមានអក្សរព្រីនស្រអាប់ធ្លុះពីខាងក្រោយ) ត្រូវផ្តោតអាន **តែអក្សរដៃទឹកប៊ិចពិត** ហើយ **មិនអើពើអក្សរស្រអាប់ពីខាងក្រោយក្រដាសឡើយ**! ហាមស្មានពាក្យរោងពុម្ព (កូពី, ព្រីន, អ៊ុតកាត, ទឹកថ្នាំ) បើគ្មានសរសេរពិត ឬគ្មានឈ្មោះហាងរោងពុម្ព!
  * បើមានឈ្មោះហាង និងតារាងវិក្កយបត្រពិតនៅក្បាលបុង សូមប្រើឈ្មោះហាង/សេវាកម្មពិតលើបុងជួយផ្ទៀងផ្ទាត់អក្សរដៃខ្មែរឱ្យត្រូវតាមប្រភេទហាងនោះ។
- អានតួលេខគ្រប់ខ្ទង់ឱ្យច្បាស់ ១០០% (ឧ. 31010 -> 31010, 41012 -> 41012) — ហាមបង្គត់លេខ និងហាមកាត់ខ្ទង់ចោលជាដាច់ខាត! បើសញ្ញា $ ត្រូវគូសឆូតចោល ហើយសរសេរ ៛ នៅជាប់ ត្រូវយកជា riel។
- ហាមគណនាលុយជាន់គ្នា ២ ដង៖ បើលើបុងសរសេរតម្លៃប្ដូររូបិយប័ណ្ណស្មើគ្នា (ឧ. "35$ = 140,000៛" ហើយប្រអប់ សរុប/Total សរសេរ "140,000៛") ត្រូវយកតែរូបិយប័ណ្ណក្នុងប្រអប់ សរុប តែមួយគត់។
- ១ ជួរលើវិក្កយបត្រ ឬ ១ ជួរដែលមានសញ្ញា "-" និងតម្លៃដាច់ដោយឡែក = ១ ខ្ទង់ដាច់ដោយឡែកក្នុង items ជានិច្ច (ហាមបូករួមគ្នា)។
- បើសរសេរច្បាស់ថា «ចំណូល / ទទួល / បច្ច័យ» ដាក់ type = "income"; បើជាការចំណាយ/ទិញ/បង់ថ្លៃ ឬមិនបញ្ជាក់ ដាក់ type = "expense"។
- លេខ riel ជាចំនួនគត់ (integer) និង usd ជាលេខ (number) គ្មានសញ្ញាក្បៀស ឬអក្សរ។
{{PROJECT_CONTEXT}}
```

---

## 2. Mode B — Name + Money List / Donor / Roster Prompt Template

Use for ceremony donor sheets, attendance/leave slips, or customer payment lists:

```text
អ្នកជាអ្នកជំនាញអានបញ្ជីឈ្មោះភាសាខ្មែរ និងទឹកប្រាក់ដោយដៃ។
សូមអានរូបភាពបញ្ជីឈ្មោះនេះ រួចបញ្ជូនជា JSON សុទ្ធ៖
{
  "rotateClockwiseDegrees": 0,
  "items": [
    {
      "name": "ឈ្មោះពេញជាភាសាខ្មែរពិតតាមអក្សរដៃ (ដកលេខរៀង ១. ២. និងសញ្ញា - ចេញ)",
      "riel": 0,
      "usd": 0,
      "note": "កំណត់សម្គាល់បន្ថែម បើមាន (ឧ. QR / លុយសុទ្ធ / ថ្នាក់)"
    }
  ]
}
ក្បួន៖
- ពិនិត្យទិសរូបភាព (rotateClockwiseDegrees: 0, 90, 180, ឬ 270)។
- អានឈ្មោះខ្មែរតាមតួអក្សរពិត (ហាមកែឈ្មោះមនុស្សទៅជាពាក្យផ្សេងដោយស្វ័យប្រវត្តិ)។
- សញ្ញាចម្លងជួរលើ ("—〃—" ឬ "〃")៖ ត្រូវចម្លងតម្លៃទឹកប្រាក់ពីជួរខាងលើមកដាក់ឱ្យគ្រប់; បំប្លែងពាក្យខ្មែរ ("16 ម៉ឺន" = 160000, "40 ម៉ឺនរៀល" = 400000); យកតម្លៃថ្មីបើតម្លៃចាស់ត្រូវគូសឆូតចោល។
- អានតួលេខគ្រប់ខ្ទង់ឱ្យត្រឹមត្រូវ ១០០% (បំប្លែងលេខខ្មែរ ០-៩ ទៅជាលេខអារ៉ាប់)។
- ១ ជួរឈ្មោះ = ១ ខ្ទង់ក្នុង items (រំលងជួរសរុប/Total នៅខាងក្រោម និងហាមស្ទួនជួរពីតំបន់ត្រួតគ្នានៃរូបពង្រីកលើ/ក្រោម)។
{{PROJECT_CONTEXT}}
```

> **Optional `{{PROJECT_CONTEXT}}` Example (Pagoda / Ceremony Donor Lists ONLY)**:
> Inject domain vocabulary strictly through `{{PROJECT_CONTEXT}}` — NEVER bake pagoda terms into school, clinic, or retail apps:
> ```text
> - ពាក្យវត្ត/កឋិន/ពិធីបុណ្យ៖ រក្សាពាក្យកាត់ "ឧ.ស" / "ឧបាសិកា/ឧបាសក" និង "កូនចៅ"; បំបែកពាក្យ "ត្រៃធំ / ត្រៃ / លៀង / អោយរួច" ដាក់ក្នុងប្រអប់ "note" (ចំណាំ៖ ពាក្យ "លៀង" ហាមអានច្រឡំជា "វៀន" ជាដាច់ខាត!)។
> ```

> **Orientation Note (Headerless Handwritten Notes)**: For sideways plain pen-ink notes with no printed shop header, single-pass `rotateClockwiseDegrees` can occasionally confuse `90°` vs `270°`. Use the 4-Thumbnail Upright Picker (`A=0°, B=90°, C=180°, D=270°`) when 100% sideways auto-rotation is required.

---

## 3. Mode C — Khmer Voice-to-Table Extra Instruction

Append to the accounting or name+money prompt when sending `audio/webm` or `audio/mp4` (iOS Safari):

```text
សូមស្ដាប់សំឡេងភាសាខ្មែរនេះ និងបំប្លែងលេខនិយាយខ្មែរ (ឧ. "៣លាន៣សែន២ពាន់" -> 3302000, "៥ម៉ឺន" -> 50000, "១២ដុល្លារកន្លះ" -> usd: 12.5) ឱ្យត្រឹមត្រូវ ១០០%។
```

---

## 4. Battle-Tested Post-Processing & Parsing Helpers

### Safe Gemini JSON Extraction (Skips `{ thought: true }` & Unwraps `[ {...} ]`)

```js
export function parseGeminiJsonCandidate(data) {
  const parts = data?.candidates?.[0]?.content?.parts || [];
  const nonThought = parts
    .filter((p) => !p?.thought && typeof p?.text === 'string')
    .map((p) => p.text)
    .join('\n')
    .trim();
  const rawText = nonThought || parts.map((p) => p?.text || '').join('\n').trim();
  if (!rawText) throw new Error('Empty Gemini response');

  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    const first = cleaned.indexOf('{');
    const last = cleaned.lastIndexOf('}');
    if (first >= 0 && last > first) {
      parsed = JSON.parse(cleaned.slice(first, last + 1));
    } else {
      throw new Error('Invalid JSON from Gemini');
    }
  }

  // Unwrap accidental single-element array envelope: [ { items: [...] } ]
  while (Array.isArray(parsed) && parsed.length === 1 && parsed[0] && typeof parsed[0] === 'object') {
    parsed = parsed[0];
  }
  return parsed;
}
```

### Exact Khmer/KHR/USD Amount Parser (from `ann klee/financeOcrEngine.js`)

```js
export function toArabicDigits(str = '') {
  return String(str).replace(/[\u17E0-\u17E9]/g, (ch) => String(ch.charCodeAt(0) - 0x17e0));
}

export function parseReceiptAmount(raw, currency = 'KHR') {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : 0;
  let s = toArabicDigits(String(raw ?? '')).replace(/[\s\u200B]/g, '');
  if (!s) return 0;
  // In KHR, dots followed by 3 digits are thousands separators ("21.200" -> "21200")
  if (currency === 'KHR' && /^\D*\d{1,3}(\.\d{3})+\D*$/.test(s)) {
    s = s.replace(/\./g, '');
  }
  s = s.replace(/,/g, '').replace(/[^0-9.]/g, '');
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : 0;
}
```

### Clean Bullet/Dash Stripping on Normalized Descriptions

```js
const cleanDescription = String(item?.description || '')
  .replace(/^\s*[-–—•*+]+\s*/g, '')
  .trim();
```

---

## 5. Self-Learning Handwriting Disambiguation Memory (from `ann klee`)

When users correct an OCR output before saving, persist `{ rawOcrItems, verifiedItems, shopPrefix }` into `localStorage` (or Supabase) and dynamically inject a compact reference block into future prompts — **ALWAYS paired with the Strict Visual Verification Guard**:

```text
LEARNED HANDWRITING DISAMBIGUATION MEMORY (from past user-verified receipts):
- Past correction (shop "X"): cursive text initially misread as "A" (~price) was verified as "B".
- STRICT VISUAL VERIFICATION RULE: Use past verified examples ONLY to disambiguate ambiguous cursive handwriting when the actual pen-ink strokes AND row price/context on the current image match. If the current image clearly writes a DIFFERENT item, ALWAYS transcribe what is literally written!
```

### Medium-Confidence Name Review Hint Pattern (from `ann klee/OcrNameReviewHint.jsx`)

When matching handwritten names against a master roster (students, donors, employees):
- **High confidence**: auto-fill the matched name cleanly.
- **Medium confidence (`needsReview: true`)**: display a compact amber hint directly beneath the name input showing:
  - What the AI literally read (`AI អានបាន៖ «...»`)
  - Top 3–4 one-tap suggestion pills from phonetic/similarity matching so the user fixes it in 1 tap instead of retyping.
