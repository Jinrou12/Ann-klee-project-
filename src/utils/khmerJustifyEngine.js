// True Word-Level Khmer Justification Engine (Microsoft Word-style for HTML Preview & html2canvas PDF)
// - Uses Intl.Segmenter('km', { granularity: 'word' }) so Khmer consonant+subscript clusters (ជើងអក្សរ)
//   are NEVER broken apart on screen OR during html2canvas PDF export.
// - Glues punctuation, brackets, quotes, abbreviations (ព.ប.ហ.ណ, ២០១២-២០១៣, ២៦៨/១២) cleanly to neighbors.
// - Measures exact glyph widths with the loaded Khmer @font-face via offscreen Canvas 2D context.

export const KHMER_SIEMREAP_FONT = "'Khmer OS Siemreap', 'Siemreap', 'Battambang', sans-serif";
export const KHMER_MOUL_FONT = "'Khmer OS Muol Light', 'Khmer OS Moul Light', 'Khmer OS Muol', 'Moul', serif";
export const KHMER_BATTAMBANG_FONT =
  "'Khmer OS Battambang', 'Kh Battambang', 'Battambang', 'Khmer OS Siemreap', sans-serif";
export const KHMER_UI_FONT = "'Kantumruy Pro', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";

export function normalizeKhmerSpaces(str = '') {
  return String(str || '')
    .replace(/\u200B/g, '')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

/**
 * Preserve user-typed leading spaces/tabs and multiple inline spaces (100% WYSIWYG with Edit Mode).
 * Only removes zero-width spaces and trailing spaces at the very end of the line.
 */
export function preserveKhmerSpaces(str = '') {
  return String(str || '')
    .replace(/\u200B/g, '')
    .replace(/\t/g, '    ')
    .replace(/ +$/, '');
}

/**
 * Strip inline user formatting markers (**bold** and ==moul==) for plain-text exports (Excel) & width estimates.
 */
export function stripInlineFormatMarkers(str = '') {
  return String(str ?? '')
    .replace(/\*\*([^*\n]+?)\*\*/g, '$1')
    .replace(/==([^=\n]+?)==/g, '$1');
}

const INLINE_FORMAT_TOKEN_RE = /(\*\*[^*\n]+?\*\*|==[^=\n]+?==)/g;

/**
 * Parse inline user formatting (**bold** and ==moul==) PLUS optional automatic monastic title
 * & boldPhrases highlighting while preserving every user-typed space.
 */
export function parseInlineFormattedRuns(
  text = '',
  { boldPhrases = [], highlightMonasticTitles = false } = {}
) {
  const cleanText = preserveKhmerSpaces(text);
  if (!cleanText.trim()) return [];

  const hasAutoHighlights =
    Boolean(highlightMonasticTitles) ||
    (Array.isArray(boldPhrases) && boldPhrases.some(b => normalizeKhmerSpaces(b)));
  const hasInlineMarkers = cleanText.includes('**') || cleanText.includes('==');

  if (!hasInlineMarkers) {
    return hasAutoHighlights
      ? buildMuolHighlightRuns(cleanText, boldPhrases || [], highlightMonasticTitles)
      : [{ text: cleanText, type: 'normal', noBreak: false }];
  }

  const runs = [];
  let lastIdx = 0;
  INLINE_FORMAT_TOKEN_RE.lastIndex = 0;
  let match;

  const pushPlain = (seg) => {
    if (!seg) return;
    if (hasAutoHighlights) {
      runs.push(...buildMuolHighlightRuns(seg, boldPhrases || [], highlightMonasticTitles));
    } else {
      runs.push({ text: seg, type: 'normal', noBreak: false });
    }
  };

  while ((match = INLINE_FORMAT_TOKEN_RE.exec(cleanText)) !== null) {
    if (match.index > lastIdx) {
      pushPlain(cleanText.slice(lastIdx, match.index));
    }
    const rawTok = match[0];
    if (rawTok.startsWith('**') && rawTok.endsWith('**')) {
      const inner = rawTok.slice(2, -2);
      if (inner) runs.push({ text: inner, type: 'bold', noBreak: false });
    } else if (rawTok.startsWith('==') && rawTok.endsWith('==')) {
      const inner = rawTok.slice(2, -2);
      if (inner) runs.push({ text: inner, type: 'moul', noBreak: false });
    }
    lastIdx = match.index + rawTok.length;
  }

  if (lastIdx < cleanText.length) {
    pushPlain(cleanText.slice(lastIdx));
  }

  return runs;
}

/**
 * Split a narrative paragraph into styled runs (Muol Light monastic titles + bold phrases + normal text).
 * Monastic titles (`ព្រះធម្មសាលវង្ស`, `ព្រះអនុគណ`) are marked `noBreak: true` so they never split mid-title.
 * Preserves all user-typed multiple spaces inside the text.
 */
export function buildMuolHighlightRuns(text = '', boldPhrases = [], highlightMonasticTitles = true) {
  const cleanText = preserveKhmerSpaces(text);
  if (!cleanText.trim()) return [];

  const tokens = [
    ...(highlightMonasticTitles ? ['ព្រះធម្មសាលវង្ស', 'ព្រះអនុគណ'] : []),
    ...(boldPhrases || []).map(b => normalizeKhmerSpaces(b)).filter(Boolean)
  ];

  let parts = [{ text: cleanText, type: 'normal', noBreak: false }];
  tokens.forEach(token => {
    const isMuol = token === 'ព្រះអនុគណ' || token === 'ព្រះធម្មសាលវង្ស';
    const nextParts = [];
    parts.forEach(part => {
      if (part.type !== 'normal' || !part.text.includes(token)) {
        nextParts.push(part);
        return;
      }
      const splitArr = part.text.split(token);
      splitArr.forEach((seg, idx) => {
        if (seg) nextParts.push({ text: seg, type: 'normal', noBreak: false });
        if (idx < splitArr.length - 1) {
          nextParts.push({
            text: token,
            type: isMuol ? 'moul' : 'bold',
            noBreak: isMuol
          });
        }
      });
    });
    parts = nextParts;
  });

  return parts;
}

// Singleton Intl.Segmenter for Khmer word boundaries
let cachedSegmenter = undefined;
function getKhmerWordSegmenter() {
  if (cachedSegmenter !== undefined) return cachedSegmenter;
  try {
    if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
      cachedSegmenter = new Intl.Segmenter('km', { granularity: 'word' });
      return cachedSegmenter;
    }
  } catch {
    // Fallback below
  }
  cachedSegmenter = null;
  return null;
}

const COMPACT_NUMBER_UNITS = new Set([
  'អង្គ',
  'នាក់',
  'ឆ្នាំ',
  'ខែ',
  'ថ្ងៃ',
  'ម៉ោង',
  'ថ្នាក់',
  'រៀល',
  'ដុល្លារ',
  'គ្រឿង',
  'វត្ត',
  'ច្បាប់',
  'លើក',
  'ដង',
  'ក្រុម',
  'បន្ទប់',
  'រូប',
  'ក្បាល',
  'កើត',
  'រោច',
  'សន្លឹក',
  'លៀង',
  'មុខ'
]);
const COMPACT_NUMBER_UNITS_SORTED = Array.from(COMPACT_NUMBER_UNITS).sort((a, b) => b.length - a.length);
const COMPACT_UNIT_ALT = COMPACT_NUMBER_UNITS_SORTED.join('|');
const DIGIT_UNIT_TRAILING_RE = new RegExp(`^([\\u17E0-\\u17E90-9]+)(${COMPACT_UNIT_ALT})([\\u1780-\\u17DF]+)$`);
const COMPACT_UNIT_PREFIX_RE = new RegExp(`^(${COMPACT_UNIT_ALT})([\\u1780-\\u17DF]+)$`);
const LETTERS_DIGIT_UNIT_TRAILING_RE = new RegExp(
  `^([\\u1780-\\u17DF]+)([\\u17E0-\\u17E90-9]+)(${COMPACT_UNIT_ALT})([\\u1780-\\u17DF]+)$`
);

const OPENING_PUNCT_RE = /^[([{«“‘]+$/;
const CLOSING_PUNCT_RE = /^[)\]}»”’។៕៖ៗ៘៛,;:!?%]+$/;
const CONNECTOR_PUNCT_RE = /^[.\-/–—]+$/;
const LEADING_KHMER_MARK_RE = /^[\u17B6-\u17D3\u17DD]/;
const KHMER_OR_ASCII_DIGIT_RE = /^[\u17E0-\u17E90-9]+$/;
const SINGLE_KHMER_CLUSTER_RE = /^[\u1780-\u17A2](?:\u17D2[\u1780-\u17A2])*[\u17B6-\u17D3\u17DD]*$/;
const LONE_KHMER_CONSONANT_RE = /^[\u1780-\u17A2]$/;
const KHMER_LETTER_TOKEN_RE = /^[\u1780-\u17DD]+$/;

// Genuine 1-cluster standalone Khmer words that MUST NOT be treated as broken ICU fragments
const STANDALONE_SINGLE_CLUSTER_KHMER = new Set([
  'ក៏', 'កុំ', 'កែ', 'ខែ', 'គឺ', 'គេ', 'គូ', 'ចុះ', 'ចេះ', 'ចាំ', 'ជា', 'ជុំ',
  'ដ៏', 'ដាំ', 'ដៃ', 'ដោះ', 'ណា', 'ត', 'តើ', 'តែ', 'ថា', 'ទី', 'ទៅ', 'ទេ',
  'ធំ', 'នាំ', 'នេះ', 'នោះ', 'នៃ', 'នៅ', 'បើ', 'ពី', 'ពុំ', 'មេ', 'យំ', 'លុះ',
  'លើ', 'វា', 'សុំ', 'សូម', 'អី', 'អូ', 'អេ', 'អំ', 'ឯ', 'ឱ', 'ឱ្យ', 'ឲ្យ', 'ឬ', 'ឮ',
  // Genuine standalone 1-cluster subscripted words
  'ព្រះ', 'គ្រូ', 'ឆ្នាំ', 'ថ្ងៃ', 'ស្ត្រី', 'ស្រី', 'ក្រៅ', 'ក្រោម', 'ផ្ទះ', 'ភ្នំ', 'ខ្ញុំ', 'គ្នា',
  'ល្អ', 'ថ្មី', 'ខ្លី', 'ខ្លះ', 'ស្ដី', 'ស្តី', 'ស្នើ', 'ធ្វើ', 'ធ្នូ', 'ប្រាំ', 'ផ្លូវ', 'ស្មើ',
  'ព្រម', 'ស្ដាំ', 'ស្តាំ', 'ស្ទើរ', 'ឡើង', 'ហ្នឹង', 'អ្វី', 'អ៊ំ', 'ប្រើ', 'ប្រែ', 'ផ្ទៃ', 'ក្រម',
  'ក្រោយ', 'ទ្វេ', 'ផ្ដើម', 'ផ្តើម', 'ផ្សាយ', 'ផ្សារ', 'ស្ដារ', 'ស្រះ', 'ស្លូត', 'ស្វែង'
]);

// Protected atomic Khmer/Pali/calendar/monastic words that iOS Safari & Chrome ICU Intl.Segmenter
// must NEVER shred into single-character fragments (automatically sorted longest-first).
const KHMER_ATOMIC_PROTECTED_WORDS = [
  'ខែទុតិយាសាឍ', 'ខែទុតិយសាឍ', 'ខែបឋមាសាឍ', 'ខែបឋមសាឍ',
  'ខែស្រាពណ៍', 'ខែភទ្របទ', 'ខែមិគសិរ', 'ខែផល្គុន', 'ខែពិសាខ', 'ខែវិសាខ',
  'ខែអាសាឍ', 'ខែអស្សុជ', 'ខែកត្តិក', 'ខែជេស្ឋ', 'ខែបុស្ស', 'ខែមាឃ', 'ខែចេត្រ',
  'ខែវិច្ឆិកា', 'ខែមិថុនា', 'ខែកក្កដា', 'ខែឧសភា', 'ខែកុម្ភៈ', 'ខែមករា', 'ខែមីនា', 'ខែមេសា', 'ខែសីហា', 'ខែកញ្ញា', 'ខែតុលា', 'ខែធ្នូ',
  'ទុតិយាសាឍ', 'ទុតិយសាឍ', 'បឋមាសាឍ', 'បឋមសាឍ',
  'ស្រាពណ៍', 'ភទ្របទ', 'មិគសិរ', 'ផល្គុន', 'ពិសាខ', 'វិសាខ', 'អាសាឍ', 'អស្សុជ', 'កត្តិក', 'ជេស្ឋ', 'បុស្ស', 'មាឃ', 'ចេត្រ',
  'ពុទ្ធសករាជ', 'គ្រិស្ដសករាជ', 'គ្រិស្តសករាជ', 'សំរឹទ្ធិស័ក', 'អដ្ឋស័ក', 'នព្វស័ក', 'សប្តស័ក', 'ស័ព្ទស័ក', 'ចត្វាស័ក', 'បញ្ចស័ក', 'ត្រីស័ក', 'ទោស័ក', 'ឯកស័ក', 'ឆស័ក',
  'ពុទ្ធិកបឋមសិក្សា', 'ពុទ្ធិកបឋមសិស្សា', 'ពុទ្ធិកវិទ្យាល័យ', 'ពុទ្ធិកសិក្សា', 'ពុទ្ធិកបឋម',
  'គណៈគ្រប់គ្រង', 'មន្ទីរធម្មការ', 'សាលាអនុគណ', 'វិញ្ញាបនបត្រ',
  'បឋមសិក្សា', 'បឋមសិស្សា', 'សមណសិស្ស', 'បេក្ខសមណ', 'សូមអនុញ្ញាត', 'របាយការណ៍',
  'បណ្ណសរសើរ', 'អនុក្រឹត្យ', 'ក្របខណ្ឌ', 'បច្ចេកទេស', 'បណ្ណារក្ស', 'ជ័យលាភី',
  'សិស្សពូកែ', 'ប្រឡងជាប់', 'ភារកិច្ច', 'កិត្តិយស', 'កម្មវត្ថុ', 'ព្រះករុណា',
  'ព្រះមេគណ', 'សីលវ័ន្ត', 'ទេយ្យទាន', 'ទេយ្យវត្ថុ', 'ឯកឧត្តម', 'លោកជំទាវ',
  'កំពង់ចាម'
].sort((a, b) => b.length - a.length);
const KHMER_ATOMIC_PROTECTED_SET = new Set(KHMER_ATOMIC_PROTECTED_WORDS);
const KHMER_ATOMIC_PROTECTED_RE = new RegExp(`(${KHMER_ATOMIC_PROTECTED_WORDS.join('|')})`, 'g');

function isBrokenKhmerFragment(seg) {
  return Boolean(seg && SINGLE_KHMER_CLUSTER_RE.test(seg) && !STANDALONE_SINGLE_CLUSTER_KHMER.has(seg));
}

// Common Khmer compound words that ICU Intl.Segmenter occasionally splits in half
const KHMER_COMPOUND_PAIRS = new Set([
  'ព្រះមេ|គណ',
  'មុ|ន្នី',
  'សុ|ភ័ក្ត្រ',
  'ម៉េ|ង',
  'កិ|ច្ច',
  'ភារ|កិច្ច',
  'សីល|វ័ន្ត',
  'បច្ចេក|ទេស',
  'បណ្ណា|រក្ស',
  'ធម្ម|ការ',
  'កិត្តិ|យស',
  'កម្ម|វត្ថុ',
  'ព្រះ|ករុណា',
  'បឋម|សិក្សា',
  'បឋម|សិស្សា',
  'សូម|អនុញ្ញាត',
  'គណៈ|គ្រប់គ្រង',
  'របាយ|ការណ៍',
  'សមណ|សិស្ស',
  'ឯក|ឧត្តម',
  'លោក|ជំទាវ',
  'ទី|តាំង',
  'លទ្ធ|ផល',
  'រៀន|សូត្រ',
  'ថ្នាក់|រៀន',
  'ពុទ្ធ|ចក្រ',
  'ព្រះ|សង្ឃ',
  'ជ័យ|លាភី',
  'សិស្ស|ពូកែ',
  'ប្រឡង|ជាប់',
  'ក្រប|ខណ្ឌ',
  'អនុ|ក្រឹត្យ',
  'ត្រូវ|នឹង',
  'ឆ្នាំ|មមី',
  'ឆ្នាំ|មមែ'
]);

// Multi-word Khmer phrases that ICU glues into oversized 70–110px chunks;
// splitting them on authentic Khmer word boundaries allows tighter packing and eliminates wide gaps
const KHMER_LONG_CHUNK_SPLITS = {
  ប្រចាំឆមាស: ['ប្រចាំ', 'ឆមាស'],
  បំពេញការងារ: ['បំពេញ', 'ការងារ'],
  គោលនយោបាយ: ['គោល', 'នយោបាយ'],
  រាជរដ្ឋាភិបាល: ['រាជ', 'រដ្ឋាភិបាល'],
  ប្រធានមន្ទីរ: ['ប្រធាន', 'មន្ទីរ'],
  ព្រះគ្រូចៅអធិការ: ['ព្រះគ្រូ', 'ចៅអធិការ'],
  ក្នុងអំឡុងឆ្នាំ: ['ក្នុង', 'អំឡុង', 'ឆ្នាំ'],
  និងសាសនា: ['និង', 'សាសនា'],
  បណ្ដាលមកពី: ['បណ្ដាល', 'មកពី'],
  នាមឈ្មោះ: ['នាម', 'ឈ្មោះ'],
  មួយចំនួន: ['មួយ', 'ចំនួន'],
  ទាំងពីរ: ['ទាំង', 'ពីរ'],
  ក្រោយមក: ['ក្រោយ', 'មក'],
  ម្ដងទៀត: ['ម្ដង', 'ទៀត'],
  មានការ: ['មាន', 'ការ'],
  ឃើញថា: ['ឃើញ', 'ថា'],
  កន្លងទៅ: ['កន្លង', 'ទៅ'],
  ទៅទៀត: ['ទៅ', 'ទៀត']
};

/**
 * Segment a single string into clean Khmer word chunks, repairing iOS Safari & Chrome ICU quirks
 * (e.g. `ប|ឋ|ម|សា|ឍ` -> `បឋមសាឍ`, `សមណ|សិស្ស១អង្គ` -> `សមណសិស្ស|១អង្គ`, `របស់ក្រ|សួង` -> `របស់|ក្រសួង`).
 */
const segmentCache = new Map();

function segmentRawKhmerText(str, customSegmenter = null) {
  if (!str) return [];
  const useCache = !customSegmenter;
  if (useCache) {
    const cached = segmentCache.get(str);
    if (cached !== undefined) return cached;
  }
  const segmenter = customSegmenter || getKhmerWordSegmenter();

  // Pass 0: Protect atomic Khmer/Pali/calendar words BEFORE Intl.Segmenter runs so iOS ICU cannot shred them
  const raw = [];
  const atomicParts = str.split(KHMER_ATOMIC_PROTECTED_RE);
  for (let pi = 0; pi < atomicParts.length; pi++) {
    const part = atomicParts[pi];
    if (!part) continue;
    if (pi % 2 === 1 && KHMER_ATOMIC_PROTECTED_SET.has(part)) {
      raw.push(part);
      continue;
    }
    if (segmenter) {
      for (const s of segmenter.segment(part)) {
        if (s.segment) raw.push(s.segment);
      }
    } else {
      const fallback = part.split(/(\s+|[([{«“‘)\]}»”’។៕៖ៗ,;:!?%/\-–—]+)/).filter(Boolean);
      for (const f of fallback) raw.push(f);
    }
  }

  // Pass 0.5: Pre-split `letters + digits + compactUnit (+ trailing)` and `digits + compactUnit + trailing`
  // e.g. `១អង្គបាន` -> `១អង្គ` + `បាន`, `សិស្ស១អង្គបាន` -> `សិស្ស` + `១អង្គ` + `បាន`, `ចំនួន១ដង` -> `ចំនួន` + `១ដង`
  // BEFORE compound-pair merging so `សមណ` + `សិស្ស` always merges cleanly and `១អង្គ` NEVER splits into `១` + `អង្គបាន`!
  const pushSegmentedTail = (arr, tail) => {
    if (!tail) return;
    const subAtomic = tail.split(KHMER_ATOMIC_PROTECTED_RE);
    for (let si = 0; si < subAtomic.length; si++) {
      const sp = subAtomic[si];
      if (!sp) continue;
      if (si % 2 === 1 && KHMER_ATOMIC_PROTECTED_SET.has(sp)) {
        arr.push(sp);
        continue;
      }
      if (segmenter) {
        for (const sub of segmenter.segment(sp)) {
          if (sub.segment) arr.push(sub.segment);
        }
      } else {
        arr.push(sp);
      }
    }
  };

  const preSplit = [];
  for (let i = 0; i < raw.length; i++) {
    const seg = raw[i];
    if (!seg) continue;

    // 1. `សិស្ស១អង្គបាន...` -> `សិស្ស` + `១អង្គ` + segmented(`បាន...`)
    const lettersDigitUnitTrail = seg.match(LETTERS_DIGIT_UNIT_TRAILING_RE);
    if (
      lettersDigitUnitTrail &&
      !lettersDigitUnitTrail[1].endsWith('ទី') &&
      !lettersDigitUnitTrail[1].endsWith('លេខ')
    ) {
      preSplit.push(lettersDigitUnitTrail[1]);
      preSplit.push(lettersDigitUnitTrail[2] + lettersDigitUnitTrail[3]);
      pushSegmentedTail(preSplit, lettersDigitUnitTrail[4]);
      continue;
    }

    // 2. `១អង្គបាន...` -> `១អង្គ` + segmented(`បាន...`)
    const digitUnitTrail = seg.match(DIGIT_UNIT_TRAILING_RE);
    if (digitUnitTrail) {
      preSplit.push(digitUnitTrail[1] + digitUnitTrail[2]);
      pushSegmentedTail(preSplit, digitUnitTrail[3]);
      continue;
    }

    // 3. `សិស្ស១អង្គ` -> `សិស្ស` + `១អង្គ`
    const mixedUnitMatch = seg.match(/^([\u1780-\u17DF]+)([\u17E0-\u17E90-9]+)([\u1780-\u17DF]+)$/);
    if (
      mixedUnitMatch &&
      !mixedUnitMatch[1].endsWith('ទី') &&
      !mixedUnitMatch[1].endsWith('លេខ') &&
      COMPACT_NUMBER_UNITS.has(mixedUnitMatch[3])
    ) {
      preSplit.push(mixedUnitMatch[1]);
      preSplit.push(mixedUnitMatch[2] + mixedUnitMatch[3]);
      continue;
    }
    preSplit.push(seg);
  }

  // Pass 1: Refine mixed letter+digit chunks and repair ICU compound/dictionary quirks
  const refined = [];
  for (let i = 0; i < preSplit.length; i++) {
    const seg = preSplit[i];
    if (!seg) continue;

    // Repair 3-part ICU glitch `ភារ` + `កិ` + `ច្ច` -> `ភារកិច្ច`
    if (seg === 'ភារ' && preSplit[i + 1] === 'កិ' && preSplit[i + 2] === 'ច្ច') {
      refined.push('ភារកិច្ច');
      i += 2;
      continue;
    }

    // Repair ICU mis-split `ជានា` + `យក` -> `ជា` + `នាយក`, and `ជារ` + `ដូវ` -> `ជា` + `រដូវ`
    if (seg === 'ជានា' && preSplit[i + 1] === 'យក') {
      refined.push('ជា');
      refined.push('នាយក');
      i += 1;
      continue;
    }
    if (seg === 'ជារ' && preSplit[i + 1] === 'ដូវ') {
      refined.push('ជា');
      refined.push('រដូវ');
      i += 1;
      continue;
    }

    // Repair ICU glitch `របស់ក្រ` + `សួង` -> `របស់` + `ក្រសួង`, and `ពុទ្ធិកបឋម` + `សិក្សា` -> `ពុទ្ធិក` + `បឋមសិក្សា`
    if (seg.endsWith('ក្រ') && seg.length > 3 && preSplit[i + 1] === 'សួង') {
      refined.push(seg.slice(0, -3));
      refined.push('ក្រសួង');
      i += 1;
      continue;
    }
    if (seg.endsWith('បឋម') && seg.length > 3 && preSplit[i + 1] === 'សិក្សា') {
      refined.push(seg.slice(0, -3));
      refined.push('បឋមសិក្សា');
      i += 1;
      continue;
    }

    // Split oversized multi-word Khmer chunks on natural word boundaries
    const longSplit = KHMER_LONG_CHUNK_SPLITS[seg];
    if (longSplit) {
      for (const part of longSplit) refined.push(part);
      continue;
    }

    // Keep common Khmer compound words & proper names unbroken (`កម្មវត្ថុ`, `ព្រះករុណា`, `បឋមសិក្សា`, `សមណសិស្ស`, ...)
    if (preSplit[i + 1] && KHMER_COMPOUND_PAIRS.has(`${seg}|${preSplit[i + 1]}`)) {
      refined.push(seg + preSplit[i + 1]);
      i += 1;
      continue;
    }

    // Split `ទី១កន្លងទៅ` -> `ទី១` + `កន្លងទៅ`, and `ឆមាសទី១មាន` -> `ឆមាសទី១` + `មាន`
    const tiPrefixMatch = seg.match(/^((?:[\u1780-\u17DF]+)?ទី[\u17E0-\u17E90-9]+)([\u1780-\u17DF].+)$/);
    if (tiPrefixMatch) {
      refined.push(tiPrefixMatch[1]);
      refined.push(tiPrefixMatch[2]);
      continue;
    }

    // Split `សិក្សា២០១២` (Khmer letters + digits, except `ទី` + digits, `ថ្ងៃទី` + digits, and `លេខ` + digits)
    const letterThenDigit = seg.match(/^([\u1780-\u17DF]+)([\u17E0-\u17E90-9]+)$/);
    if (letterThenDigit && !letterThenDigit[1].endsWith('ទី') && !letterThenDigit[1].endsWith('លេខ')) {
      refined.push(letterThenDigit[1]);
      refined.push(letterThenDigit[2]);
      continue;
    }

    // Split `២២ខែ...` only when trailing Khmer word is NOT a compact numeric unit
    const digitThenLetter = seg.match(/^([\u17E0-\u17E90-9]+)([\u1780-\u17DF]+)$/);
    if (digitThenLetter && !COMPACT_NUMBER_UNITS.has(digitThenLetter[2])) {
      refined.push(digitThenLetter[1]);
      refined.push(digitThenLetter[2]);
      continue;
    }

    refined.push(seg);
  }

  // Pass 2: Universal iOS Safari Anti-Shredding Guard
  // Re-join consecutive single-consonant ICU dictionary misses (e.g. `ប|ឋ|ម|សា|ឍ` -> `បឋមសាឍ`)
  // and glue lone orphan consonants (e.g. `ឍ` after `បឋមសា`) so unknown Khmer/Pali words never tear apart.
  const healed = [];
  for (let i = 0; i < refined.length; i++) {
    const seg = refined[i];
    if (!seg) continue;

    // Merge runs of 2+ consecutive broken single-cluster Khmer fragments (e.g. `ប|ឋ|ម|សា|ឍ`, `សា|ឍ`)
    if (isBrokenKhmerFragment(seg)) {
      let merged = seg;
      let j = i + 1;
      while (j < refined.length && isBrokenKhmerFragment(refined[j])) {
        merged += refined[j];
        j += 1;
      }
      if (j > i + 1) {
        // If this fragment run started right after an unspaced Khmer stem (e.g. `បឋម` + `សា|ឍ`), glue onto stem
        const prev = healed[healed.length - 1];
        if (prev && KHMER_LETTER_TOKEN_RE.test(prev) && !STANDALONE_SINGLE_CLUSTER_KHMER.has(prev) && merged.length <= 4) {
          healed[healed.length - 1] = prev + merged;
        } else {
          healed.push(merged);
        }
        i = j - 1;
        continue;
      }
      // Single lone bare consonant (e.g. trailing `ឍ` or `រ`) right after an unspaced Khmer word -> glue onto previous
      const prev = healed[healed.length - 1];
      if (LONE_KHMER_CONSONANT_RE.test(seg) && prev && KHMER_LETTER_TOKEN_RE.test(prev)) {
        healed[healed.length - 1] = prev + seg;
        continue;
      }
    }

    // Keep `លេខ` + digits (`លេខ២`, `លេខ៦៧`) and digits + compact unit (`១អង្គ`, `២រូប`, `១ដង`) glued when unspaced
    const prev = healed[healed.length - 1];
    if (prev && prev.endsWith('លេខ') && KHMER_OR_ASCII_DIGIT_RE.test(seg)) {
      healed[healed.length - 1] = prev + seg;
      continue;
    }
    if (prev && KHMER_OR_ASCII_DIGIT_RE.test(prev) && COMPACT_NUMBER_UNITS.has(seg)) {
      healed[healed.length - 1] = prev + seg;
      continue;
    }

    healed.push(seg);
  }

  // Pass 2.5: After healing fragment runs (e.g. `អ|ង្គ` -> `អង្គ` or `អ|ង្គ|បា|ន` -> `អង្គបាន`),
  // glue any unspaced digit + compactUnit (`១` + `អង្គ` -> `១អង្គ`, `១` + `អង្គបាន` -> `១អង្គ` + `បាន`)
  const finalSegs = [];
  for (let i = 0; i < healed.length; i++) {
    const seg = healed[i];
    const prev = finalSegs[finalSegs.length - 1];
    if (prev && KHMER_OR_ASCII_DIGIT_RE.test(prev)) {
      if (COMPACT_NUMBER_UNITS.has(seg)) {
        finalSegs[finalSegs.length - 1] = prev + seg;
        continue;
      }
      const unitPrefix = seg.match(COMPACT_UNIT_PREFIX_RE);
      if (unitPrefix) {
        finalSegs[finalSegs.length - 1] = prev + unitPrefix[1];
        finalSegs.push(unitPrefix[2]);
        continue;
      }
    }
    finalSegs.push(seg);
  }

  if (useCache) {
    if (segmentCache.size > 4000) {
      segmentCache.clear();
    }
    segmentCache.set(str, finalSegs);
  }
  return finalSegs;
}

export { segmentRawKhmerText };

function appendPieceToToken(token, text, type) {
  const pieces = token.pieces;
  const last = pieces[pieces.length - 1];
  if (last && last.type === type) {
    last.text += text;
  } else {
    pieces.push({ text, type });
  }
}

/**
 * Convert styled runs into atomic justification tokens:
 * Each token = { pieces: [{ text, type }], spaceBefore: boolean }
 * Guarantees:
 * - Zero broken Khmer subscripts / vowels / diacritics
 * - Brackets, quotes, punctuation, dates (`២០១២-២០១៣`), decree numbers (`២៦៨/១២`),
 *   and abbreviations (`ព.ប.ហ.ណ`) stay glued together atomically.
 */
export function tokenizeStyledRuns(runs = []) {
  const atoms = [];
  let pendingSpaceCount = 0;

  for (const run of runs) {
    if (!run || !run.text) continue;
    const type = run.type || 'normal';
    const rawStr = String(run.text).replace(/\u200B/g, '').replace(/\t/g, '    ');

    if (run.noBreak) {
      const leadMatch = rawStr.match(/^ +/);
      const trailMatch = rawStr.match(/ +$/);
      const trimmed = rawStr.trim();
      if (leadMatch && atoms.length > 0) pendingSpaceCount += leadMatch[0].length;
      if (trimmed) {
        atoms.push({
          text: trimmed,
          type,
          spaceBefore: atoms.length > 0 && pendingSpaceCount > 0,
          spaceCount: atoms.length > 0 ? pendingSpaceCount : 0,
          noBreak: true,
          noStretchAfter: Boolean(run.noStretchAfter)
        });
        pendingSpaceCount = 0;
      }
      if (trailMatch) pendingSpaceCount += trailMatch[0].length;
      continue;
    }

    const segs = segmentRawKhmerText(rawStr);
    for (const seg of segs) {
      if (!seg) continue;
      if (/^\s+$/.test(seg)) {
        if (atoms.length > 0) pendingSpaceCount += seg.length;
        continue;
      }
      atoms.push({
        text: seg,
        type,
        spaceBefore: atoms.length > 0 && pendingSpaceCount > 0,
        spaceCount: atoms.length > 0 ? pendingSpaceCount : 0,
        noBreak: false
      });
      pendingSpaceCount = 0;
    }
  }

  const tokens = [];
  let pendingPrefix = [];
  let pendingPrefixSpace = false;
  let pendingPrefixSpaceCount = 0;
  let glueNextIfNoSpace = false;

  const flushPrefixInto = (tok) => {
    if (pendingPrefix.length > 0) {
      const merged = [];
      for (const p of pendingPrefix) {
        const last = merged[merged.length - 1];
        if (last && last.type === p.type) {
          last.text += p.text;
        } else {
          merged.push({ text: p.text, type: p.type });
        }
      }
      for (const p of tok.pieces) {
        const last = merged[merged.length - 1];
        if (last && last.type === p.type) {
          last.text += p.text;
        } else {
          merged.push({ text: p.text, type: p.type });
        }
      }
      tok.pieces = merged;
      tok.spaceBefore = pendingPrefixSpace;
      tok.spaceCount = pendingPrefixSpaceCount;
      pendingPrefix = [];
      pendingPrefixSpace = false;
      pendingPrefixSpaceCount = 0;
    }
  };

  for (const atom of atoms) {
    const prevTok = tokens[tokens.length - 1];
    const prevLastPiece = prevTok ? prevTok.pieces[prevTok.pieces.length - 1] : null;
    const prevText = prevLastPiece ? prevLastPiece.text : '';

    // 1. Opening brackets / quotes glue onto the FOLLOWING token
    if (OPENING_PUNCT_RE.test(atom.text)) {
      if (pendingPrefix.length === 0) {
        pendingPrefixSpace = atom.spaceBefore;
        pendingPrefixSpaceCount = atom.spaceCount || 0;
      }
      pendingPrefix.push({ text: atom.text, type: atom.type });
      glueNextIfNoSpace = false;
      continue;
    }

    // 2. Never detach leading Khmer combining marks / vowels / subscripts from previous base consonant
    const mustAttachCluster =
      !atom.spaceBefore &&
      prevTok &&
      pendingPrefix.length === 0 &&
      (LEADING_KHMER_MARK_RE.test(atom.text) || prevText.endsWith('\u17D2'));

    // 3. Closing punctuation (`។`, `៖`, `ៗ`, `»`, `)`, `,`, ...) glues onto previous token
    // ONLY when not separated by multiple explicit user spaces (so intentional wide spacing is respected!)
    const isClosingPunct =
      prevTok &&
      pendingPrefix.length === 0 &&
      (atom.spaceCount || 0) <= 1 &&
      CLOSING_PUNCT_RE.test(atom.text);

    // 4. Inline connector (`.`, `/`, `-`, `–`, `—`) without preceding space glues prev + next (`២០១២-២០១៣`, `២៦៨/១២`, `ព.ប.ហ.ណ`)
    const isInlineConnector =
      !atom.spaceBefore && prevTok && pendingPrefix.length === 0 && CONNECTOR_PUNCT_RE.test(atom.text);

    // 5. Keep `ទី` + digit (`ទី១`, `ទី២`, `ទី៣`) glued
    const isTiDigit =
      !atom.spaceBefore &&
      prevTok &&
      pendingPrefix.length === 0 &&
      prevText.endsWith('ទី') &&
      KHMER_OR_ASCII_DIGIT_RE.test(atom.text);

    if (mustAttachCluster || isClosingPunct || isTiDigit || (!atom.spaceBefore && glueNextIfNoSpace && prevTok && pendingPrefix.length === 0)) {
      appendPieceToToken(prevTok, atom.text, atom.type);
      glueNextIfNoSpace = false;
      continue;
    }

    if (isInlineConnector) {
      appendPieceToToken(prevTok, atom.text, atom.type);
      glueNextIfNoSpace = true;
      continue;
    }

    glueNextIfNoSpace = false;
    const newTok = {
      pieces: [{ text: atom.text, type: atom.type }],
      spaceBefore: atom.spaceBefore,
      spaceCount: atom.spaceCount || 0,
      noStretchAfter: Boolean(atom.noStretchAfter)
    };
    flushPrefixInto(newTok);
    tokens.push(newTok);
  }

  // If paragraph ended with a lone opening bracket/quote, keep it safely
  if (pendingPrefix.length > 0) {
    tokens.push({
      pieces: pendingPrefix,
      spaceBefore: pendingPrefixSpace,
      spaceCount: pendingPrefixSpaceCount
    });
  }

  return tokens;
}

// ---- Canvas 2D Font Measurement Cache + Font-Ready Subscription ----

let sharedCanvasCtx = null;
function getMeasureCtx() {
  if (sharedCanvasCtx) return sharedCanvasCtx;
  if (typeof document === 'undefined') return null;
  try {
    const canvas = document.createElement('canvas');
    sharedCanvasCtx = canvas.getContext('2d');
    return sharedCanvasCtx;
  } catch {
    return null;
  }
}

let globalFontVersion = 0;
const fontListeners = new Set();
let fontHookInitialized = false;

function bumpFontVersion() {
  globalFontVersion += 1;
  widthCache.clear();
  layoutLinesCache.clear();
  resolvedFontFamilyCache.clear();
  osCalibrationCache.clear();
  fontListeners.forEach(fn => {
    try {
      fn(globalFontVersion);
    } catch {
      // ignore
    }
  });
}

export function initKhmerFontReadyHook() {
  if (fontHookInitialized || typeof document === 'undefined' || !document.fonts) return;
  fontHookInitialized = true;
  if (document.fonts.ready) {
    document.fonts.ready.then(bumpFontVersion).catch(() => {});
  }
  // Explicitly preload bundled Khmer webfonts so iOS Safari never caches fallback Khmer Sangam MN widths in Canvas 2D
  if (typeof document.fonts.load === 'function') {
    Promise.allSettled([
      document.fonts.load("400 15.2px 'Khmer OS Siemreap'"),
      document.fonts.load("400 15px 'Khmer OS Muol Light'"),
      document.fonts.load("400 15.2px 'Khmer OS Battambang'"),
      document.fonts.load("400 15px 'Khmer OS Battambang'")
    ]).then(bumpFontVersion);
  }
  if (typeof document.fonts.addEventListener === 'function') {
    document.fonts.addEventListener('loadingdone', bumpFontVersion);
  }
}

export function subscribeKhmerFontReady(listener) {
  initKhmerFontReadyHook();
  fontListeners.add(listener);
  return () => fontListeners.delete(listener);
}

export function getKhmerFontVersion() {
  return globalFontVersion;
}

const widthCache = new Map();
const layoutLinesCache = new Map();
const resolvedFontFamilyCache = new Map();
const osCalibrationCache = new Map();

// Canonical Windows DirectWrite widths of 70-char Khmer probe at 15.2px using bundled /fonts/*.ttf.
// Used to detect minor iOS CoreText advance-width inflation (~0.5%–3.5%) so line breaks stay 100% PC === iPhone
// across BOTH Khmer OS Siemreap and Khmer OS Battambang A4 documents!
const CANONICAL_KHMER_REF_TEXT =
  'នាយកសាលាបានសម្របសម្រួលនាំសមណសិស្សទៅប្រឡងសិស្សពូកែចំនួន១ដងសមណសិស្ស១អង្គ';
const CANONICAL_SIEMREAP_REF_PX_AT_15_2 = 583.3594;
const CANONICAL_BATTAMBANG_REF_PX_AT_15_2 = 599.9769;

function getOsShaperCalibrationRatio(fontFamily, moulFontFamily) {
  const resolvedBody = resolveCanvasFontFamily(fontFamily);
  // Inspect ONLY the primary (first) font family in the stack so a Battambang stack with Siemreap fallback
  // always calibrates against Battambang's canonical PC width (never Siemreap's).
  const firstFamily = String(resolvedBody.split(',')[0] || resolvedBody).trim();
  let canonicalRefPx = 0;
  if (/Khmer OS Battambang|Battambang/i.test(firstFamily)) {
    canonicalRefPx = CANONICAL_BATTAMBANG_REF_PX_AT_15_2;
  } else if (/Khmer OS Siemreap|Siemreap/i.test(firstFamily)) {
    canonicalRefPx = CANONICAL_SIEMREAP_REF_PX_AT_15_2;
  } else {
    return 1;
  }

  const cacheKey = `${globalFontVersion}|${resolvedBody}`;
  const cached = osCalibrationCache.get(cacheKey);
  if (cached !== undefined) return cached;

  const ctx = getMeasureCtx();
  if (!ctx) return 1;
  const liveW = measurePieceWidth(CANONICAL_KHMER_REF_TEXT, 'normal', 15.2, fontFamily, moulFontFamily);
  if (!liveW || !Number.isFinite(liveW)) return 1;

  // On PC Chrome liveW === canonicalRefPx -> ratio = 1.0000 (zero effect).
  // On iOS CoreText if liveW is slightly wider (e.g. +1% to +4%), cap safely at 1.045 so tight lines match PC!
  const rawRatio = liveW / canonicalRefPx;
  const clamped = rawRatio > 1.001 ? Math.min(1.045, rawRatio) : 1;
  osCalibrationCache.set(cacheKey, clamped);
  return clamped;
}

function resolveCanvasFontFamily(family) {
  const s = String(family || KHMER_SIEMREAP_FONT);
  if (!s.includes('var(')) return s;
  const cached = resolvedFontFamilyCache.get(s);
  if (cached !== undefined) return cached;
  if (typeof window !== 'undefined' && typeof document !== 'undefined' && document.documentElement) {
    const m = s.match(/var\(\s*(--[^,\s)]+)\s*\)/);
    if (m) {
      const resolved = getComputedStyle(document.documentElement).getPropertyValue(m[1]).trim();
      if (resolved) {
        resolvedFontFamilyCache.set(s, resolved);
        return resolved;
      }
    }
  }
  return KHMER_UI_FONT;
}

function buildCanvasFont(type, fontSize, fontFamily, moulFontFamily) {
  const resolvedBody = resolveCanvasFontFamily(fontFamily);
  const resolvedMoul = resolveCanvasFontFamily(moulFontFamily);
  if (type === 'moul') {
    return `400 ${fontSize}px ${resolvedMoul}`;
  }
  if (type === 'bold') {
    return `700 ${fontSize}px ${resolvedBody}`;
  }
  return `400 ${fontSize}px ${resolvedBody}`;
}

function approxVisualWidthPx(text, fontSize, type) {
  const s = String(text || '');
  let units = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c === 0x17d2) {
      const next = s.charCodeAt(i + 1) || 0;
      if (next === 0x179a || next === 0x179c) units += 0.3;
      i += 1;
      continue;
    }
    if ((c >= 0x17b7 && c <= 0x17bd) || c === 0x17c6 || (c >= 0x17c9 && c <= 0x17d3) || c === 0x17dd) {
      continue;
    }
    if (c === 32) {
      units += 0.3;
    } else if (c >= 0x1780 && c <= 0x17ff) {
      units += 0.56;
    } else {
      units += 0.48;
    }
  }
  const factor = type === 'moul' ? 1.15 : type === 'bold' ? 1.05 : 1.0;
  return units * fontSize * factor;
}

export function measurePieceWidth(text, type, fontSize, fontFamily, moulFontFamily) {
  if (!text) return 0;
  const ctx = getMeasureCtx();
  const fontSpec = buildCanvasFont(type, fontSize, fontFamily, moulFontFamily);
  const cacheKey = `${fontSpec}|${text}`;
  const cached = widthCache.get(cacheKey);
  if (cached !== undefined) return cached;

  let w;
  if (ctx) {
    ctx.font = fontSpec;
    w = ctx.measureText(text).width;
    // Account for synthetic faux-bold widening on single-weight Khmer TTFs
    if (type === 'bold') {
      w *= 1.025;
    }
  } else {
    w = approxVisualWidthPx(text, fontSize, type);
  }

  if (widthCache.size > 12000) {
    widthCache.clear();
  }
  widthCache.set(cacheKey, w);
  return w;
}

export function measureSpaceWidth(fontSize, fontFamily, moulFontFamily) {
  const raw = measurePieceWidth(' ', 'normal', fontSize, fontFamily, moulFontFamily);
  return Math.max(3, Math.min(fontSize * 0.42, raw || fontSize * 0.28));
}

// Singleton Intl.Segmenter for grapheme clusters (used only when splitting an oversized single token > line width)
let cachedGraphemeSegmenter = undefined;
function getGraphemeSegmenter() {
  if (cachedGraphemeSegmenter !== undefined) return cachedGraphemeSegmenter;
  try {
    if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
      cachedGraphemeSegmenter = new Intl.Segmenter('km', { granularity: 'grapheme' });
      return cachedGraphemeSegmenter;
    }
  } catch {
    // fallback
  }
  cachedGraphemeSegmenter = null;
  return null;
}

function splitTextIntoGraphemes(str) {
  if (!str) return [];
  const seg = getGraphemeSegmenter();
  if (seg) {
    return Array.from(seg.segment(str)).map(s => s.segment);
  }
  // Safe fallback keeping Khmer consonant+subscript+vowel clusters intact
  return str.match(/[\u1780-\u17A2](?:\u17D2[\u1780-\u17A2])*[\u17B6-\u17D3\u17DD]*|./gu) || [str];
}

/**
 * Split a single oversized token (e.g. 90 dots `.......` or a long URL) on safe grapheme boundaries
 * so it never overflows the right edge or strands 1 word alone on the previous line.
 */
function splitOversizedTokenToChunks(tok, firstBudgetPx, nextBudgetPx, fontSize, fontFamily, moulFontFamily) {
  const flatUnits = [];
  for (const p of tok.pieces) {
    const gs = splitTextIntoGraphemes(p.text);
    for (const g of gs) {
      flatUnits.push({
        text: g,
        type: p.type,
        w: measurePieceWidth(g, p.type, fontSize, fontFamily, moulFontFamily)
      });
    }
  }
  if (flatUnits.length <= 1) return [tok];

  const chunks = [];
  let idx = 0;
  while (idx < flatUnits.length) {
    const budget = chunks.length === 0 ? firstBudgetPx : nextBudgetPx;
    const pieces = [];
    let chunkW = 0;
    while (idx < flatUnits.length) {
      const u = flatUnits[idx];
      if (pieces.length > 0 && chunkW + u.w > budget) break;
      const last = pieces[pieces.length - 1];
      if (last && last.type === u.type) {
        last.text += u.text;
      } else {
        pieces.push({ text: u.text, type: u.type });
      }
      chunkW += u.w;
      idx += 1;
    }
    chunks.push({
      pieces,
      spaceBefore: chunks.length === 0 ? tok.spaceBefore : false,
      spaceCount: chunks.length === 0 ? (tok.spaceCount || (tok.spaceBefore ? 1 : 0)) : 0,
      noStretchAfter: chunks.length === 0 ? Boolean(tok.noStretchAfter) : false,
      width: chunkW
    });
  }
  return chunks;
}

/**
 * Pack tokenized Khmer runs into visual lines with exact pixel budgets.
 * Returns { lines, spaceW } where each line = { tokens, isLast, isFirst, naturalWidth, lineMaxW, justify }
 */
export function layoutJustifiedLines({
  runs = [],
  maxWidthPx = 694,
  firstLineIndent = 0,
  fontSize = 15.2,
  fontFamily = KHMER_SIEMREAP_FONT,
  moulFontFamily = KHMER_MOUL_FONT
}) {
  if (!Array.isArray(runs) || runs.length === 0 || !maxWidthPx || maxWidthPx < 60) {
    return { lines: [], spaceW: measureSpaceWidth(fontSize, fontFamily, moulFontFamily) };
  }

  let runSig = '';
  for (let i = 0; i < runs.length; i++) {
    const r = runs[i];
    runSig += `${r.type || 'n'}:${r.noBreak ? 1 : 0}:${r.noStretchAfter ? 1 : 0}:${r.text || ''}\u0001`;
  }
  const layoutKey = `${globalFontVersion}|${Math.round(maxWidthPx * 10)}|${Math.round(firstLineIndent * 10)}|${fontSize}|${fontFamily}|${moulFontFamily}|${runSig}`;
  const cachedLayout = layoutLinesCache.get(layoutKey);
  if (cachedLayout !== undefined) {
    return cachedLayout;
  }

  const tokens = tokenizeStyledRuns(runs);
  const spaceW = measureSpaceWidth(fontSize, fontFamily, moulFontFamily);
  if (!tokens.length) {
    const emptyRes = { lines: [], spaceW };
    layoutLinesCache.set(layoutKey, emptyRes);
    return emptyRes;
  }

  // Measure each atomic token's glyph width
  const measured = tokens.map(tok => {
    let w = 0;
    for (const p of tok.pieces) {
      w += measurePieceWidth(p.text, p.type, fontSize, fontFamily, moulFontFamily);
    }
    return { ...tok, width: w };
  });

  // 0.5px tight packing margin + OS CoreText shaper calibration keeps razor-edge lines 100% PC === iPhone
  const SAFETY_PAD_PX = 0.5;
  const osPackScale = getOsShaperCalibrationRatio(fontFamily, moulFontFamily);
  const lines = [];
  let curTokens = [];
  let curWidth = 0;

  const getLineBudget = (lineIdx) => {
    const indent = lineIdx === 0 ? firstLineIndent : 0;
    return Math.max(60, maxWidthPx - indent);
  };

  const queue = [...measured];
  while (queue.length > 0) {
    const tok = queue.shift();
    const lineIdx = lines.length;
    const lineMaxW = getLineBudget(lineIdx);
    const packLimit = Math.max(50, lineMaxW * osPackScale - SAFETY_PAD_PX);

    // If a single token is wider than an entire line (e.g., long dots `........` or URL),
    // slice it on safe Khmer grapheme boundaries so it wraps cleanly with zero overflow!
    const nextLinePackLimit = Math.max(50, getLineBudget(lineIdx + 1) * osPackScale - SAFETY_PAD_PX);
    const tokSpaceCount = tok.spaceCount ?? (tok.spaceBefore ? 1 : 0);
    if (tok.width > packLimit) {
      const addSpaceIfCur = curTokens.length > 0 ? tokSpaceCount * spaceW : 0;
      const availOnCur = packLimit - curWidth - addSpaceIfCur;
      const canStartOnCur = curTokens.length === 0 || availOnCur >= Math.min(80, packLimit * 0.25);
      if (canStartOnCur) {
        const chunks = splitOversizedTokenToChunks(
          tok,
          Math.max(40, curTokens.length === 0 ? packLimit : availOnCur),
          nextLinePackLimit,
          fontSize,
          fontFamily,
          moulFontFamily
        );
        if (chunks.length > 1) {
          for (let ci = chunks.length - 1; ci >= 0; ci--) {
            queue.unshift(chunks[ci]);
          }
          continue;
        }
      } else {
        // Flush current line first, then slice on the next fresh line
        lines.push({
          tokens: curTokens,
          naturalWidth: curWidth,
          lineMaxW,
          isFirst: lineIdx === 0,
          isLast: false
        });
        curTokens = [];
        curWidth = 0;
        queue.unshift({ ...tok, spaceBefore: false, spaceCount: 0 });
        continue;
      }
    }

    const addSpace = curTokens.length > 0 ? tokSpaceCount * spaceW : 0;
    const nextWidth = curWidth + addSpace + tok.width;

    if (curTokens.length > 0 && nextWidth > packLimit) {
      lines.push({
        tokens: curTokens,
        naturalWidth: curWidth,
        lineMaxW,
        isFirst: lineIdx === 0,
        isLast: false
      });
      // First token on a new line never has a leading space
      curTokens = [{ ...tok, spaceBefore: false, spaceCount: 0 }];
      curWidth = tok.width;
    } else {
      curTokens.push(curTokens.length === 0 ? { ...tok, spaceBefore: false, spaceCount: 0 } : tok);
      curWidth = nextWidth;
    }
  }

  if (curTokens.length > 0) {
    const lineIdx = lines.length;
    lines.push({
      tokens: curTokens,
      naturalWidth: curWidth,
      lineMaxW: getLineBudget(lineIdx),
      isFirst: lineIdx === 0,
      isLast: true
    });
  }

  // Mark justification metadata on each line:
  // - Never justify last line or lines without stretchable gaps
  // - Strongly prioritize explicit user-typed spaces (weight 3.2, cap 7.0px) over zero-space Khmer boundaries
  //   so continuous Khmer prose stays visually cohesive on both PC and iPhone/iOS Safari
  const BASE_SPACE_WEIGHT = 3.2;
  const maxExplicitExtra = Math.min(7.0, fontSize * 0.46);
  const isNarrow = maxWidthPx < 460;
  const maxAllowedZeroExtra = isNarrow ? Math.min(2.6, fontSize * 0.21) : Math.min(3.8, fontSize * 0.26);
  const maxAllowedExpOnlyExtra = isNarrow ? 7.5 : 10.5;

  const finalLines = lines.map((ln, idx) => {
    const isLast = idx === lines.length - 1;
    const remaining = Math.max(0, ln.lineMaxW - ln.naturalWidth);
    let expCount = 0;
    let zeroCount = 0;
    for (let gi = 0; gi < ln.tokens.length - 1; gi++) {
      if (ln.tokens[gi].noStretchAfter) continue;
      if (ln.tokens[gi + 1].spaceBefore) {
        expCount += 1;
      } else {
        zeroCount += 1;
      }
    }
    const stretchableGaps = expCount + zeroCount;

    let spaceWeight = BASE_SPACE_WEIGHT;
    let estExpExtra = 0;
    let estZeroExtra = 0;

    if (stretchableGaps > 0 && remaining > 0) {
      const baseTotalW = expCount * BASE_SPACE_WEIGHT + zeroCount;
      const rawExpExtra = expCount > 0 ? (remaining * BASE_SPACE_WEIGHT) / baseTotalW : 0;

      if (expCount > 0 && zeroCount > 0 && rawExpExtra > maxExplicitExtra) {
        estExpExtra = maxExplicitExtra;
        const leftover = Math.max(0, remaining - expCount * maxExplicitExtra);
        estZeroExtra = leftover / zeroCount;
        spaceWeight = estZeroExtra > 0.01 ? Number((maxExplicitExtra / estZeroExtra).toFixed(4)) : BASE_SPACE_WEIGHT;
      } else {
        estExpExtra = rawExpExtra;
        estZeroExtra = zeroCount > 0 ? remaining / baseTotalW : 0;
      }
    }

    const tooSparse =
      remaining > ln.lineMaxW * (isNarrow ? 0.30 : 0.38) ||
      (zeroCount > 0 && estZeroExtra > maxAllowedZeroExtra) ||
      (zeroCount === 0 && expCount > 0 && estExpExtra > maxAllowedExpOnlyExtra);
    const fitScale =
      ln.naturalWidth > ln.lineMaxW + 0.5
        ? Number(Math.max(0.95, ln.lineMaxW / ln.naturalWidth).toFixed(4))
        : 1;
    const shouldJustify = !isLast && fitScale === 1 && stretchableGaps >= 1 && !tooSparse;

    return {
      ...ln,
      isLast,
      remaining,
      shouldJustify,
      spaceWeight,
      fitScale
    };
  });

  const result = { lines: finalLines, spaceW };
  if (layoutLinesCache.size > 1600) {
    layoutLinesCache.clear();
  }
  layoutLinesCache.set(layoutKey, result);
  return result;
}

/**
 * Flatten an array of prose paragraphs (each possibly containing explicit \n line breaks,
 * blank lines, user-typed leading spaces/tabs, and multiple inline spaces) into atomic
 * visual-line descriptors for true Word-style line-by-line A4 pagination.
 * Every non-last line of a paragraph keeps `shouldJustify: true`, so pages break cleanly
 * right at the bottom margin with zero giant empty gaps and zero detached Khmer subscripts.
 */
export function computeKhmerParagraphFlowLines({
  paragraphs = [],
  idPrefix = 'para',
  boldPhrases = null,
  highlightMonasticTitles = false,
  firstParagraphPrefixBold = '',
  indentFirstParagraphOnly = false,
  maxWidthPx = 694,
  firstLineIndent = 0,
  fontSize = 15.2,
  lineHeight = 1.8,
  fontFamily = KHMER_SIEMREAP_FONT,
  moulFontFamily = KHMER_MOUL_FONT,
  paragraphMarginBottom = 6,
  blankLineHeightPx = 22
} = {}) {
  const list = Array.isArray(paragraphs) ? paragraphs : [paragraphs];
  if (!list.length || !maxWidthPx || maxWidthPx < 60) return [];

  const baseSpaceW = measureSpaceWidth(fontSize, fontFamily, moulFontFamily);
  const prefixClean = normalizeKhmerSpaces(firstParagraphPrefixBold);
  const items = [];
  let appliedPrefix = false;
  let seenNonBlankGlobal = false;

  list.forEach((rawPara, pIdx) => {
    const rawStr = String(rawPara ?? '').replace(/\u200B/g, '');
    if (!rawStr.trim()) {
      items.push({
        kind: 'blank',
        id: `${idPrefix}-${pIdx}`,
        heightPx: blankLineHeightPx,
        estPx: blankLineHeightPx
      });
      return;
    }

    const rawLines = rawStr.split(/\r?\n/);
    while (rawLines.length > 0 && !rawLines[0].trim()) rawLines.shift();
    while (rawLines.length > 0 && !rawLines[rawLines.length - 1].trim()) rawLines.pop();

    let lastNonBlankSubIdx = -1;
    for (let s = rawLines.length - 1; s >= 0; s--) {
      if (rawLines[s].trim()) {
        lastNonBlankSubIdx = s;
        break;
      }
    }

    rawLines.forEach((rawLine, subIdx) => {
      const expandedLine = preserveKhmerSpaces(rawLine);
      if (!expandedLine.trim()) {
        items.push({
          kind: 'blank',
          id: `${idPrefix}-${pIdx}-b${subIdx}`,
          heightPx: blankLineHeightPx,
          estPx: blankLineHeightPx
        });
        return;
      }

      const leadMatch = expandedLine.match(/^ +/);
      const leadingSpaceCount = leadMatch ? leadMatch[0].length : 0;
      let cleanLine = expandedLine.slice(leadingSpaceCount);
      let prependPrefixRuns = [];

      if (prefixClean && !appliedPrefix) {
        appliedPrefix = true;
        if (cleanLine.startsWith(prefixClean)) {
          cleanLine = cleanLine.slice(prefixClean.length).replace(/^ /, '');
        }
        prependPrefixRuns = [
          { text: prefixClean, type: 'bold', noBreak: true, noStretchAfter: true },
          ...(cleanLine ? [{ text: ' ', type: 'normal', noBreak: false }] : [])
        ];
      }

      const lineRuns = !cleanLine
        ? []
        : parseInlineFormattedRuns(cleanLine, {
            boldPhrases: boldPhrases || [],
            highlightMonasticTitles
          });

      const baseIndent = indentFirstParagraphOnly && seenNonBlankGlobal ? 0 : firstLineIndent;
      const explicitIndentPx =
        leadingSpaceCount > 0 ? Math.min(maxWidthPx * 0.7, leadingSpaceCount * baseSpaceW) : 0;
      const blockIndent = baseIndent + explicitIndentPx;
      seenNonBlankGlobal = true;

      const res = layoutJustifiedLines({
        runs: [...prependPrefixRuns, ...lineRuns],
        maxWidthPx,
        firstLineIndent: blockIndent,
        fontSize,
        fontFamily,
        moulFontFamily
      });

      const lineHeightPx = Math.round(fontSize * lineHeight);
      res.lines.forEach((line, lineIdx) => {
        const isLastLineOfParagraph =
          subIdx === lastNonBlankSubIdx && lineIdx === res.lines.length - 1;
        const marginBottom = isLastLineOfParagraph ? paragraphMarginBottom : 0;
        items.push({
          kind: 'line',
          id: `${idPrefix}-${pIdx}-s${subIdx}-l${lineIdx}`,
          line,
          spaceW: res.spaceW,
          leftIndent: line.isFirst && blockIndent > 0 ? blockIndent : 0,
          marginBottom,
          estPx: lineHeightPx + marginBottom
        });
      });
    });
  });

  return items;
}
