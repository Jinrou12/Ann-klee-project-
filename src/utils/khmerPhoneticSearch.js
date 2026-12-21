// Shared Khmer Phonetic & Fuzzy Search Engine (ស្វែងរកឈ្មោះសំនៀងស្រដៀងគ្នា គ្រប់កន្លែងក្នុង App)
// Ranks Exact matches FIRST (100), Tight Khmer phonetic pairs SECOND (80), Broad similar-sounding THIRD (55).
import { toArabicDigits } from './khmerNumerals';

// Tight A-series <-> O-series & identical-sound Khmer consonant pairs
const TIGHT_CONSONANT_MAP = {
  'ក': 'ក', 'គ': 'ក',
  'ខ': 'ខ', 'ឃ': 'ខ',
  'ច': 'ច', 'ជ': 'ច',
  'ឆ': 'ឆ', 'ឈ': 'ឆ',
  'ដ': 'ត', 'ឌ': 'ត', 'ត': 'ត', 'ទ': 'ត',
  'ឋ': 'ថ', 'ឍ': 'ថ', 'ថ': 'ថ', 'ធ': 'ថ',
  'ណ': 'ន', 'ន': 'ន',
  'ប': 'ប', 'ព': 'ប',
  'ផ': 'ផ', 'ភ': 'ផ',
  'រ': 'ល', 'ល': 'ល', 'ឡ': 'ល',
  'ហ': 'ហ', 'អ': 'ហ'
};

// Broad place-of-articulation sound families (bridges aspirated <-> unaspirated like ឆ↔ឈ↔ច↔ជ, ក↔ខ↔គ↔ឃ, ត↔ថ↔ទ↔ធ, ប↔ផ↔ព↔ភ)
const BROAD_CONSONANT_MAP = {
  'ក': 'ក', 'ខ': 'ក', 'គ': 'ក', 'ឃ': 'ក',
  'ច': 'ច', 'ឆ': 'ច', 'ជ': 'ច', 'ឈ': 'ច',
  'ដ': 'ត', 'ឌ': 'ត', 'ឋ': 'ត', 'ឍ': 'ត', 'ត': 'ត', 'ថ': 'ត', 'ទ': 'ត', 'ធ': 'ត',
  'ណ': 'ន', 'ន': 'ន',
  'ប': 'ប', 'ផ': 'ប', 'ព': 'ប', 'ភ': 'ប',
  'រ': 'ល', 'ល': 'ល', 'ឡ': 'ល',
  'ហ': 'ហ', 'អ': 'ហ'
};

const KHMER_CHAR_RE = /[\u1780-\u17FF]/;
const KHMER_CONSONANT_RE = /[\u1780-\u17A2]/;
const PURE_NUMERIC_QUERY_RE = /^[0-9០-៩\s\-/.()+]+$/;
const DIACRITICS_RE = /[\u17C8-\u17D1\u17D3\u17DD\u200B\u200C\u200D]/g;

function preprocessKhmerBase(str) {
  return toArabicDigits(String(str ?? ''))
    .toLowerCase()
    // Normalize decomposed ោ (េ + ា) and ោះ -> single vowel codepoint
    .replace(/\u17C1\u17B6/g, '\u17C4')
    // Normalize Khmer keyboard shifter `ុ` before upper/front vowels (e.g. សុី === ស៊ី, បុី === ប៉ី)
    .replace(/\u17BB(?=[\u17B7\u17B8\u17B9\u17BA\u17BE\u17BF\u17C0])/g, '')
    // Normalize ុំ -> ំ (e.g. សុំអ៊ុន === សំអ៊ុន, រុំ === រំ)
    .replace(/[\u17BB\u17BC]\u17C6/g, '\u17C6')
    // Strip Khmer diacritics / shifters / zero-width chars (៉ ៊ ់ ៌ ៍ ៎ ៏ ័ ៈ etc.)
    .replace(DIACRITICS_RE, '');
}

function mapConsonants(str, table) {
  let out = '';
  for (let i = 0; i < str.length; i += 1) {
    const ch = str[i];
    out += table[ch] || ch;
  }
  return out;
}

/**
 * Tight Khmer phonetic normalization:
 * - Maps A/O consonant pairs (ក↔គ, ខ↔ឃ, ច↔ជ, ឆ↔ឈ, ដ↔ឌ↔ត↔ទ, ថ↔ធ, ន↔ណ, ប↔ព, ផ↔ភ, រ↔ល↔ឡ, ហ↔អ)
 * - Groups close vowels (ិ/ី/ឹ/ឺ -> I, ុ/ូ/ួ -> U, េ/ែ/ៃ -> E, ោ/ៅ -> O, ឿ/ៀ/ើ -> W, ំ -> M)
 * - Preserves `ា` distinction except collapsing doubled subjoined identical consonants (ណ្ណ -> ន)
 */
export function normalizeKhmerTight(str) {
  const base = preprocessKhmerBase(str).replace(/\s+/g, '');
  const mapped = mapConsonants(base, TIGHT_CONSONANT_MAP)
    .replace(/[\u17B7\u17B8\u17B9\u17BA]/g, 'I')
    .replace(/[\u17BB\u17BC\u17BD]/g, 'U')
    .replace(/[\u17C1\u17C2\u17C3]/g, 'E')
    .replace(/[\u17C4\u17C5]/g, 'O')
    .replace(/[\u17BE\u17BF\u17C0]/g, 'W')
    .replace(/\u17C6/g, 'M')
    // Collapse subjoined identical consonant (e.g. ណ្ណ -> ន, ត្ត -> ត)
    .replace(/([\u1780-\u17A2])\u17D2\1/g, '$1')
    .replace(/\u17D2/g, '');
  return mapped;
}

/**
 * Broad vowel-aware Khmer phonetic normalization:
 * - Bridges aspirated <-> unaspirated consonant families (ឆ↔ឈ↔ច↔ជ, ក↔ខ↔គ↔ឃ, ប↔ផ↔ព↔ភ, ត↔ថ↔ទ↔ធ)
 * - Treats `ា` and inherent open vowel identically (so ចាន់ ↔ ច័ន្ទ ↔ ជាន់, វ៉ាន់ ↔ វណ្ណ, សាន ↔ ស៊ាន់ match)
 * - Keeps 6 distinct vowel buckets (I, U, E, O, W, M) to avoid noisy false matches (e.g. ចាន់ ≠ ឈឿន)
 */
export function normalizeKhmerBroad(str, { mergeLabialV = false, stripTrailingCoeng = false } = {}) {
  let base = preprocessKhmerBase(str);
  if (stripTrailingCoeng) {
    // Handles silent final subjoined consonants (e.g. ច័ន្ទ -> ចន, រ័ត្ន -> រត)
    base = base.replace(/\u17D2[\u1780-\u17A2](?=\s|$)/g, '');
  }
  base = base.replace(/\s+/g, '');
  let mapped = mapConsonants(base, BROAD_CONSONANT_MAP);
  if (mergeLabialV) {
    // Handles common Khmer វ ↔ ព/ប swaps (e.g. វិសាល ↔ ពិសាល, វណ្ណ ↔ ប៉ាន់)
    mapped = mapped.replace(/វ/g, 'ប');
  }
  return mapped
    // Drop open vowel `ា` so `ចាន់` / `ចន្ទ` / `វ៉ាន់` / `វណ្ណ` align cleanly
    .replace(/\u17B6/g, '')
    .replace(/[\u17B7\u17B8\u17B9\u17BA]/g, 'I')
    .replace(/[\u17BB\u17BC\u17BD]/g, 'U')
    .replace(/[\u17C1\u17C2\u17C3]/g, 'E')
    .replace(/[\u17C4\u17C5]/g, 'O')
    .replace(/[\u17BE\u17BF\u17C0]/g, 'W')
    .replace(/\u17C6/g, 'M')
    .replace(/\u17D2/g, '')
    .replace(/([\u1780-\u17A2])\1+/g, '$1');
}

function countKhmerConsonants(str) {
  let n = 0;
  for (let i = 0; i < str.length; i += 1) {
    if (KHMER_CONSONANT_RE.test(str[i])) n += 1;
  }
  return n;
}

function prepareQueryToken(rawToken) {
  const trimmed = String(rawToken || '').replace(/\u200B/g, '').trim();
  const ascii = toArabicDigits(trimmed).toLowerCase();
  const compact = ascii.replace(/\s+/g, '');
  const hasKhmer = KHMER_CHAR_RE.test(trimmed);
  const isPureNumeric = !hasKhmer && PURE_NUMERIC_QUERY_RE.test(trimmed);
  const consonantCount = hasKhmer ? countKhmerConsonants(trimmed) : 0;
  const tight = hasKhmer ? normalizeKhmerTight(trimmed) : '';
  const broad = hasKhmer ? normalizeKhmerBroad(trimmed) : '';
  const broadNoTrail = hasKhmer ? normalizeKhmerBroad(trimmed, { stripTrailingCoeng: true }) : '';
  const broadV = hasKhmer && consonantCount >= 2 ? normalizeKhmerBroad(trimmed, { mergeLabialV: true }) : '';
  const firstBroad = hasKhmer && trimmed.length === 1 ? (BROAD_CONSONANT_MAP[trimmed] || trimmed) : '';

  return {
    raw: trimmed,
    ascii,
    compact,
    hasKhmer,
    isPureNumeric,
    consonantCount,
    tight,
    broad,
    broadNoTrail,
    broadV,
    firstBroad
  };
}

function scoreFieldAgainstToken(rawField, tok) {
  if (!tok.compact) return 100;
  const fieldStr = String(rawField ?? '').replace(/\u200B/g, '').trim();
  if (!fieldStr) return 0;

  const fieldAscii = toArabicDigits(fieldStr).toLowerCase();
  const fieldCompact = fieldAscii.replace(/\s+/g, '');

  // Tier 1: Direct exact / digit-normalized substring match (always ranked #1)
  if (fieldAscii.includes(tok.ascii) || fieldCompact.includes(tok.compact)) {
    return 100;
  }

  // Pure numbers (IDs, phone numbers, years) or Latin-only queries never fuzzy-match phonetically
  if (!tok.hasKhmer || tok.isPureNumeric) {
    return 0;
  }

  // Single-character Khmer query: match Tight pair (ច↔ជ) or word-start of Broad family (ច/ឆ/ជ/ឈ) without noisy mid-word flooding
  if (tok.raw.length === 1) {
    const fieldTight = normalizeKhmerTight(fieldStr);
    if (tok.tight && fieldTight.includes(tok.tight)) {
      return 80;
    }
    if (tok.firstBroad) {
      const words = fieldStr.split(/\s+/).filter(Boolean);
      for (const w of words) {
        const wFirst = w.charAt(0);
        if ((BROAD_CONSONANT_MAP[wFirst] || wFirst) === tok.firstBroad) {
          return 55;
        }
      }
    }
    return 0;
  }

  // Tier 2: Tight Khmer phonetic match (A/O consonant pairs + vowel families + diacritic-free)
  if (tok.tight && tok.tight.length >= 2) {
    const fieldTight = normalizeKhmerTight(fieldStr);
    if (fieldTight.includes(tok.tight)) {
      return 80;
    }
  }

  // Tier 3: Broad vowel-aware Khmer phonetic match (aspirated/unaspirated + silent final coeng + វ↔ប)
  if (tok.broad && tok.broad.length >= 2) {
    const fieldBroad = normalizeKhmerBroad(fieldStr);
    if (fieldBroad.includes(tok.broad)) {
      return 60;
    }
    if (tok.broadNoTrail && tok.broadNoTrail !== tok.broad && tok.broadNoTrail.length >= 2) {
      if (fieldBroad.includes(tok.broadNoTrail)) {
        return 55;
      }
    }
    const fieldBroadNoTrail = normalizeKhmerBroad(fieldStr, { stripTrailingCoeng: true });
    if (fieldBroadNoTrail !== fieldBroad && fieldBroadNoTrail.includes(tok.broad)) {
      return 55;
    }
    if (tok.broadV) {
      const fieldBroadV = normalizeKhmerBroad(fieldStr, { mergeLabialV: true });
      if (fieldBroadV.includes(tok.broadV)) {
        return 50;
      }
    }
  }

  return 0;
}

/**
 * Score a record's searchable fields against a user search query.
 * Returns 0 if no match; >0 if matched (higher = closer match; primary field gets slight tie-break boost).
 */
export function scoreKhmerPhoneticRecord(fields, rawQuery) {
  const trimmed = String(rawQuery ?? '').replace(/\u200B/g, '').trim();
  if (!trimmed) return 100;

  const list = Array.isArray(fields) ? fields : [fields];
  const tokens = trimmed.split(/\s+/).filter(Boolean).map(prepareQueryToken);
  if (tokens.length === 0) return 100;

  // Fast path for single-word query
  if (tokens.length === 1) {
    let best = 0;
    for (let i = 0; i < list.length; i += 1) {
      const s = scoreFieldAgainstToken(list[i], tokens[0]);
      if (s > 0) {
        const weighted = s + (i === 0 ? 5 : 0);
        if (weighted > best) best = weighted;
      }
    }
    return best;
  }

  // Multi-word query: check compact full phrase first (e.g. "សាន ចាន់"), then ALL-tokens match across fields
  const fullTok = prepareQueryToken(trimmed);
  let fullBest = 0;
  for (let i = 0; i < list.length; i += 1) {
    const s = scoreFieldAgainstToken(list[i], fullTok);
    if (s > 0) {
      const weighted = s + (i === 0 ? 5 : 0);
      if (weighted > fullBest) fullBest = weighted;
    }
  }
  if (fullBest >= 80) return fullBest;

  let minTokenScore = Infinity;
  let primaryHits = 0;
  for (const tok of tokens) {
    let tokBest = 0;
    let hitPrimary = false;
    for (let i = 0; i < list.length; i += 1) {
      const s = scoreFieldAgainstToken(list[i], tok);
      if (s > tokBest) {
        tokBest = s;
        hitPrimary = i === 0;
      }
    }
    if (tokBest === 0) return fullBest;
    if (tokBest < minTokenScore) minTokenScore = tokBest;
    if (hitPrimary) primaryHits += 1;
  }

  const combined = minTokenScore + (primaryHits === tokens.length ? 5 : 0);
  return Math.max(fullBest, combined);
}

/**
 * Boolean check: does any combination of fields match the query (exact or similar Khmer sound)?
 */
export function matchesKhmerPhonetic(fields, rawQuery) {
  return scoreKhmerPhoneticRecord(fields, rawQuery) > 0;
}

/**
 * Filter & stably rank a list of records by Khmer exact + phonetic similarity.
 * - Empty query -> returns original `items` untouched (zero overhead).
 * - Non-empty query -> exact matches appear first, similar-sounding names appear right below.
 */
export function filterAndRankKhmerSearch(items, rawQuery, getFields) {
  const list = Array.isArray(items) ? items : [];
  const trimmed = String(rawQuery ?? '').replace(/\u200B/g, '').trim();
  if (!trimmed) return list;

  const scored = [];
  for (let i = 0; i < list.length; i += 1) {
    const item = list[i];
    const fields = typeof getFields === 'function' ? getFields(item) : [item];
    const score = scoreKhmerPhoneticRecord(fields, trimmed);
    if (score > 0) {
      scored.push({ item, score, idx: i });
    }
  }
  scored.sort((a, b) => (b.score - a.score) || (a.idx - b.idx));
  return scored.map((entry) => entry.item);
}
