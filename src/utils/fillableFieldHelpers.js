// Universal helpers for fillable administrative forms:
// 1. Inputs ALWAYS stay clean & empty (zero '........' dots to manually delete)
// 2. Printed A4 / PDF / Word output automatically renders crisp dotted lines when left blank
// 3. Legacy saved records containing only dots/template placeholders are auto-cleaned on edit

const ONLY_DOTS_OR_SEP_RE = /^[\s.\u2026/:៖\-_។,]+$/;
const LONG_DOT_RUN_RE = /(?:\.{4,}|\u2026{2,})/;

/**
 * Returns true if a string is empty, contains only dots/punctuation,
 * or is still an untouched dotted template string (e.g. "ថ្ងៃទី.......... ខែ......... ឆ្នាំ២០២៦").
 */
export function isBlankOrDotPlaceholder(val) {
  const s = String(val ?? '').trim();
  if (!s) return true;
  if (ONLY_DOTS_OR_SEP_RE.test(s)) return true;
  // Detect untouched dotted template lines (contains 4+ consecutive dots)
  if (LONG_DOT_RUN_RE.test(s)) return true;
  return false;
}

/**
 * Clean a field value for an <input> / <textarea> so the user NEVER has to backspace dots.
 * If the stored value is empty or an untouched dotted template, returns ''.
 */
export function cleanFillableInput(val) {
  return isBlankOrDotPlaceholder(val) ? '' : String(val ?? '');
}

/**
 * Render a fillable field on A4 paper / PDF / Word:
 * - If user entered a real value, shows that value cleanly
 * - If empty (or legacy dots-only), falls back to neat official dots
 */
export function displayFillable(val, fallbackDots = '........................') {
  if (isBlankOrDotPlaceholder(val)) {
    const raw = String(val ?? '').trim();
    // Preserve custom structured template if caller explicitly kept a structured dotted line
    if (raw && !ONLY_DOTS_OR_SEP_RE.test(raw) && LONG_DOT_RUN_RE.test(raw)) {
      return raw;
    }
    return fallbackDots;
  }
  return String(val ?? '').trim();
}

/**
 * Format a fillable field for inline Khmer markdown (`**bold**` or `==moul==`):
 * - When blank/dotted, omits markers so blank dots ALWAYS render in uniform Regular Siemreap (never fat/bold dots)
 * - When real user text is entered, wraps with the chosen marker (`**` or `==`)
 */
export function formatFillableInline(val, fallbackDots = '........................', marker = '**') {
  const rendered = displayFillable(val, fallbackDots);
  if (isBlankOrDotPlaceholder(val) || !marker) {
    return rendered;
  }
  return `${marker}${rendered}${marker}`;
}

/**
 * Extract just the user-typed code from a document number line like "លេខ៖ ០១៦/២៦ ព.ប.ហ.ណ"
 * or return '' if it is still blank/dotted (e.g. "លេខ៖ .....................ព.ប.ហ.ណ").
 */
export function cleanDocNoInput(val) {
  const s = String(val ?? '').trim();
  if (!s || isBlankOrDotPlaceholder(s)) return '';
  return s;
}

/**
 * Format a document number line for A4 / PDF / Word:
 * - If user typed only the code (e.g. "០១៦/២៦"), wraps with prefix + suffix
 * - If user typed full "លេខ...", prints as-is
 * - If empty, renders clean dotted official line
 */
export function formatOfficialDocNo(
  val,
  {
    prefix = 'លេខ៖ ',
    suffix = ' ព.ប.ហ.ណ',
    fallbackDots = '.....................'
  } = {}
) {
  const s = String(val ?? '').trim();
  if (!s || isBlankOrDotPlaceholder(s)) {
    return `${prefix}${fallbackDots}${suffix}`;
  }
  if (/^លេខ/.test(s)) return s;
  return `${prefix}${s}${suffix}`;
}

/**
 * Clean human-readable label for Right-Side Bookmark Ribbon tabs
 * (never shows ugly "................" on a bookmark tab).
 */
export function getBookmarkItemLabel(candidates = [], emptyFallback = 'ក្រដាសទទេ') {
  for (const c of candidates) {
    if (!isBlankOrDotPlaceholder(c)) {
      return String(c).trim();
    }
  }
  return emptyFallback;
}
