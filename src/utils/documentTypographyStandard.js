/**
 * Canonical App-Wide Official Khmer A4 Typography & Layout Standard (Rule 22)
 *
 * Derived 1:1 from the 3 locked golden legacy modules (Daily, Reports, Award Ceremony)
 * so all new & future administrative documents share identical visual polish and
 * Screen === PDF === Print === Word === Excel parity.
 *
 * Note (Rule 18): Never retroactively alter the 3 protected legacy modules or
 * already `/finish`-locked documents; apply this standard to active/new modules.
 */

export const DOC_FONTS = Object.freeze({
  SIEMREAP: "'Khmer OS Siemreap', 'Siemreap', 'Battambang', sans-serif",
  MOUL: "'Khmer OS Muol Light', 'Khmer OS Moul Light', 'Khmer OS Muol', 'Moul', serif",
  BATTAMBANG: "'Khmer OS Battambang', 'Battambang', 'Khmer OS Siemreap', sans-serif"
});

export const DOC_A4_METRICS = Object.freeze({
  portrait: Object.freeze({
    widthPx: 794,
    heightPx: 1123,
    padTopPx: 48,
    padRightPx: 56,
    padBottomPx: 50,
    padLeftPx: 56,
    contentWidthPx: 682, // 794 - 56*2
    maxContentHeightPx: 996 // 1123 - 48 - 50 - 29 footer reserve
  }),
  landscape: Object.freeze({
    widthPx: 1123,
    heightPx: 794,
    padTopPx: 42,
    padRightPx: 48,
    padBottomPx: 42,
    padLeftPx: 48,
    contentWidthPx: 1027
  })
});

export const DOC_TYPOGRAPHY = Object.freeze({
  kingdom: Object.freeze({
    screenPx: 15.8,
    largeTablePx: 18,
    wordPt: 12,
    excelPt: 12,
    lineHeight: 1.5,
    font: DOC_FONTS.MOUL,
    singleLine: true
  }),
  motto: Object.freeze({
    screenPx: 14.8,
    wordPt: 11,
    excelPt: 11,
    lineHeight: 1.5,
    font: DOC_FONTS.MOUL,
    singleLine: true
  }),
  orgLeft: Object.freeze({
    screenPx: 14,
    subLinePx: 13.5,
    wordPt: 10.5,
    excelPt: 10.5,
    lineHeight: 1.52,
    font: DOC_FONTS.MOUL
  }),
  titleMain: Object.freeze({
    screenPx: 16,
    wordPt: 12,
    excelPt: 12,
    lineHeight: 1.55,
    font: DOC_FONTS.MOUL
  }),
  titleSub: Object.freeze({
    screenPx: 15,
    wordPt: 11.2,
    excelPt: 11.2,
    lineHeight: 1.55,
    font: DOC_FONTS.MOUL
  }),
  titleSchool: Object.freeze({
    screenPx: 14.2,
    wordPt: 10.8,
    excelPt: 10.8,
    lineHeight: 1.55,
    font: DOC_FONTS.MOUL
  }),
  sectionHeading: Object.freeze({
    screenPx: 15,
    wordPt: 11.5,
    excelPt: 11.5,
    lineHeight: 1.75,
    font: DOC_FONTS.MOUL
  }),
  body: Object.freeze({
    screenPx: 15,
    wordPt: 11.5,
    excelPt: 11.5,
    lineHeight: 1.78,
    firstLineIndentPx: 36,
    paragraphGapPx: 7,
    font: DOC_FONTS.SIEMREAP
  }),
  tableStandard: Object.freeze({
    headerPx: 14,
    cellPx: 14,
    wordPt: 11,
    excelPt: 11,
    minRowHeightPx: 34,
    excelMinRowHeightPt: 27
  }),
  tableCompact: Object.freeze({
    headerPx: 13,
    cellPx: 12.8,
    wordPt: 9.5,
    excelPt: 9.5,
    minRowHeightPx: 26,
    excelMinRowHeightPt: 22
  }),
  /**
   * Landscape Multi-Column Dense Table Standard (Rule 22):
   * Used by all 10–21 column A4 Landscape tables (1123px width) so each row stays
   * on 1 crisp single line without awkward 2-line wrapping or mid-word Khmer breaks.
   */
  tableLandscapeCompact: Object.freeze({
    headerPx: 12.4,
    subHeaderPx: 11.4,
    cellPx: 11.8,
    minCellPx: 9.8,
    lineHeight: 1.44,
    padding: '3.8px 3.5px',
    wordPt: 9.5,
    excelPt: 9.5,
    minRowHeightPx: 25,
    excelMinRowHeightPt: 21
  }),
  signatureDate: Object.freeze({
    screenPx: 14.5,
    wordPt: 11,
    excelPt: 11,
    lineHeight: 1.58,
    font: DOC_FONTS.SIEMREAP,
    singleLine: true
  }),
  signatureTitle: Object.freeze({
    screenPx: 15,
    wordPt: 11.5,
    excelPt: 11.5,
    lineHeight: 1.58,
    font: DOC_FONTS.MOUL,
    singleLine: true
  }),
  pageFooter: Object.freeze({
    screenPx: 12.5,
    wordPt: 9.5,
    font: DOC_FONTS.SIEMREAP
  }),
  /**
   * Canonical Dotted Blank Placeholder Standard (Rule 22):
   * Ensures every fillable `........` line across all 7 new document modules has uniform
   * dot size & thickness (Khmer OS Siemreap Regular 400, zero Bold/Muol swelling,
   * zero letter-spacing drift) on Screen (PC & Mobile /mp), Print, PDF, and Word.
   */
  dottedBlank: Object.freeze({
    bodyPx: 15,
    bodyWordPt: 11.5,
    metaPx: 14,
    metaWordPt: 10.5,
    font: DOC_FONTS.SIEMREAP,
    fontWeight: 400,
    letterSpacing: 0
  })
});

/**
 * Return canonical CSS inline style for dotted blank placeholders (`body` = 15px, `meta` = 14px).
 */
export function getDottedBlankStyle(variant = 'body') {
  const D = DOC_TYPOGRAPHY.dottedBlank;
  return {
    fontFamily: D.font,
    fontWeight: D.fontWeight,
    fontSize: variant === 'meta' ? D.metaPx : D.bodyPx,
    letterSpacing: D.letterSpacing,
    fontSynthesis: 'none'
  };
}

/**
 * Single-Line Auto-Fit Guard (Rule 22):
 * Keeps designated 1-line official fields (kingdom, motto, dates, short cells) on a single line.
 * If text is slightly longer than expected, steps fontSize down gently (up to minFontSize)
 * instead of wrapping onto an awkward 2nd line.
 * Dot-aware: narrow `.` blank runs are weighted by real visual width (~0.38x) so dotted dates
 * and document numbers keep their crisp standard 14px size without unnecessary shrinking.
 */
export function getSingleLineAutoFitStyle(
  text = '',
  { baseFontSize = 14.5, maxChars = 46, minFontSize = 12.5 } = {}
) {
  const trimmed = String(text ?? '').trim();
  const len = /\.{4,}/.test(trimmed)
    ? trimmed.replace(/\.{4,}/g, (m) => '.'.repeat(Math.ceil(m.length * 0.38))).length
    : trimmed.length;
  let fontSize = baseFontSize;
  if (len > maxChars && maxChars > 0) {
    const ratio = maxChars / len;
    fontSize = Math.max(minFontSize, Number((baseFontSize * Math.max(0.84, ratio)).toFixed(2)));
  }
  return {
    fontSize,
    whiteSpace: 'nowrap'
  };
}

/**
 * Estimate horizontal advance width in visual character units for Khmer + Latin strings.
 * Subjoined consonants (\u17D2 + consonant) and above/below vowel/sign marks take near-zero
 * extra horizontal advance compared to base consonants and spacing vowels.
 */
export function estimateKhmerVisualUnits(text = '') {
  const s = String(text ?? '').trim();
  if (!s) return 0;
  let units = 0;
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    const code = s.charCodeAt(i);
    // Coeng (\u17D2) + following subjoined consonant
    if (code === 0x17d2) {
      const nextCode = s.charCodeAt(i + 1);
      // Coeng Ro (\u17D2\u179A) wraps left of base consonant and adds slight width
      units += nextCode === 0x179a ? 0.35 : 0.08;
      if (i + 1 < s.length) i += 1;
      continue;
    }
    // Non-spacing Khmer combining marks (above/below vowels, signs, zero-width chars)
    if (
      (code >= 0x17b7 && code <= 0x17bd) ||
      code === 0x17c6 ||
      (code >= 0x17c9 && code <= 0x17d1) ||
      code === 0x17d3 ||
      code === 0x17dd ||
      (code >= 0x200b && code <= 0x200d)
    ) {
      continue;
    }
    // Spaces, narrow punctuation, Latin digits/letters
    if (ch === ' ') {
      units += 0.35;
    } else if (code >= 0x21 && code <= 0x7e) {
      units += ch === '+' || ch === '-' || ch === '/' || ch === '.' || ch === ',' ? 0.55 : 0.62;
    } else if (code >= 0x17e0 && code <= 0x17e9) {
      units += 0.72;
    } else {
      // Khmer base consonant, independent vowel, or spacing vowel (ា េ ែ ៃ ោ ៅ)
      units += 0.92;
    }
  }
  return units;
}

/**
 * Landscape Table Single-Line Auto-Fit Guard (Rule 22):
 * Keeps dense A4 Landscape table cells on 1 crisp line by stepping fontSize down smoothly
 * from baseFontSize (10.8px) to minFontSize (9px) based on column width in px (inside 1027px).
 * Safety Guard: if allowWrapOverflow is true and text still won't fit at minFontSize,
 * gracefully allows normal wrapping at minFontSize so long free-text never clips or shrinks unreadably.
 */
export function getLandscapeCellAutoFitStyle(
  text = '',
  {
    colPx = 120,
    baseFontSize = DOC_TYPOGRAPHY.tableLandscapeCompact.cellPx,
    minFontSize = DOC_TYPOGRAPHY.tableLandscapeCompact.minCellPx,
    allowWrapOverflow = false
  } = {}
) {
  const units = estimateKhmerVisualUnits(text);
  const usablePx = Math.max(24, Number(colPx || 120) - 8);
  const UNIT_WIDTH_FACTOR = 0.67; // Conservative Khmer OS Siemreap advance multiplier
  const estAtBase = units * baseFontSize * UNIT_WIDTH_FACTOR;

  if (units <= 0 || estAtBase <= usablePx) {
    return {
      fontSize: baseFontSize,
      whiteSpace: 'nowrap'
    };
  }

  const needed = usablePx / (units * UNIT_WIDTH_FACTOR);
  if (needed >= minFontSize) {
    return {
      fontSize: Number(needed.toFixed(2)),
      whiteSpace: 'nowrap'
    };
  }

  if (allowWrapOverflow) {
    return {
      fontSize: minFontSize,
      whiteSpace: 'normal',
      overflowWrap: 'anywhere'
    };
  }

  return {
    fontSize: minFontSize,
    whiteSpace: 'nowrap'
  };
}

/**
 * Select Standard vs Compact table typography based on column count.
 */
export function getTableTypographyPreset(columnCount = 6, { isLandscape = false } = {}) {
  if (isLandscape && Number(columnCount) >= 9) return DOC_TYPOGRAPHY.tableLandscapeCompact;
  return Number(columnCount) >= 8 ? DOC_TYPOGRAPHY.tableCompact : DOC_TYPOGRAPHY.tableStandard;
}

/**
 * Standard Admin Module Edit Permission Guard (Rule 22):
 * Owner & Admin can edit any administrative template across months without historical-lock blockage.
 */
export function resolveAdminModuleCanEdit({ isOwner = false, isAdmin = false, canEditCurrentMonth = false } = {}) {
  return Boolean(isOwner || isAdmin || canEditCurrentMonth);
}
