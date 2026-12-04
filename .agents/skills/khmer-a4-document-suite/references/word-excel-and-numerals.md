# OpenXML Word (`.docx`), Excel (`.xlsx`), Khmer Numerals & Dates Reference

Zero-dependency (pure JS + minimal OpenXML ZIP builder) patterns for exporting Cambodian A4 documents and financial tables with 100% visual & numerical fidelity.

---

## 1. OpenXML Word (`.docx`) Khmer Fidelity Rules

When generating `word/document.xml` directly (via a lightweight `buildZipArchive` helper):

1. **Strict ECMA-376 Element Ordering** (Microsoft Word rejects/repairs `.docx` files when child tags are out of order!):
   - Inside `<w:pPr>`: `<w:keepNext/>` -> `<w:keepLines/>` -> `<w:spacing .../>` -> `<w:ind .../>` -> `<w:jc .../>`.
   - Inside `<w:rPr>`: `<w:rFonts .../>` -> `<w:b/><w:bCs/>` -> `<w:i/><w:iCs/>` -> `<w:color .../>` -> `<w:sz .../><w:szCs .../>` -> `<w:u .../>` -> `<w:cs/>` -> `<w:lang .../>`.
2. **Always Set All 4 Font Slots + Complex-Script (`cs`) + Khmer Language Tag**:
   ```xml
   <w:rPr>
     <w:rFonts w:ascii="Khmer OS Siemreap" w:hAnsi="Khmer OS Siemreap" w:cs="Khmer OS Siemreap" w:eastAsia="Khmer OS Siemreap"/>
     <w:sz w:val="22"/>
     <w:szCs w:val="22"/>
     <w:cs/>
     <w:lang w:val="km-KH" w:eastAsia="en-US" w:bidi="km-KH"/>
   </w:rPr>
   <w:t xml:space="preserve">...</w:t>
   ```
   - `w:sz` / `w:szCs` are in **half-points** (`11pt` = `22`, `12pt` = `24`).
   - Always include `xml:space="preserve"` on `<w:t>` so leading/trailing spaces between styled inline runs (`**bold**` / `==moul==`) are never collapsed.
   - **NEVER emit `<w:b/><w:bCs/>` when font is `Khmer OS Muol Light`** (display font becomes muddy/blobbed).
3. **Standard A4 Twips Conversion (`1 inch = 1440 twips`, `1 mm ≈ 56.693 twips`)**:
   - A4 Portrait: `w:w="11906" w:h="16838"` (`210mm × 297mm`)
   - A4 Landscape: `w:w="16838" w:h="11906" w:orient="landscape"`
   - Hairline Table Borders (`0.5pt` = `w:sz="4"` in eighths of a point, color `4B5563`):
     ```xml
     <w:tblBorders>
       <w:top w:val="single" w:sz="4" w:space="0" w:color="4B5563"/>
       <w:left w:val="single" w:sz="4" w:space="0" w:color="4B5563"/>
       <w:bottom w:val="single" w:sz="4" w:space="0" w:color="4B5563"/>
       <w:right w:val="single" w:sz="4" w:space="0" w:color="4B5563"/>
       <w:insideH w:val="single" w:sz="4" w:space="0" w:color="4B5563"/>
       <w:insideV w:val="single" w:sz="4" w:space="0" w:color="4B5563"/>
     </w:tblBorders>
     ```
4. **Khmer Ornamental Divider (`Tacteing` Font)**:
   - Use `<w:rFonts w:ascii="Tacteing" w:hAnsi="Tacteing" w:cs="Tacteing"/>` with `w:sz="56"` (`28pt`) and glyph `'3'` (standard royal divider) or `'ros'` (ornamental flourish), centered with `w:keepLines`.
5. **Inline WYSIWYG Markers -> Multi-Run Paragraphs**:
   - Parse `**bold**` and `==moul==` into separate `<w:r>` runs inside the same `<w:p>`, switching font to `Khmer OS Muol Light` (unbolded) for `moul` and adding `<w:b/><w:bCs/>` for `bold`.

---

## 2. OpenXML Excel (`.xlsx`) Khmer & Mobile Fidelity Rules

1. **Tacteing Ornaments Must Be Embedded PNGs (Not Font Characters!)**:
   - Mobile Excel viewers (iOS/Android/Google Sheets) do not have the desktop `Tacteing` TTF installed and would display ugly literal `'3'` or `'ros'` text!
   - Render the authentic `Tacteing` SVG vector path onto an offscreen `<canvas>` via `Path2D`, export PNG bytes, and embed as a centered drawing anchored across merged header columns (`computeSpanCenterAnchor`, `EMU_PER_COL_UNIT ≈ 71437`).
2. **Strip Inline Markdown Markers**:
   - Run `stripInlineFormatMarkers(text)` on every plain Excel string cell so raw `**` or `==` never leak into spreadsheet cells.
3. **Explicit Khmer Fonts, Row Heights & Print Page Setup**:
   - Declare `styles.xml` font entries explicitly for `Khmer OS Muol Light` (headers/titles, never bold), `Khmer OS Siemreap` / `Khmer OS Battambang` (body/totals), and `Times New Roman` (optional Latin/Arabic numbers).
   - Enable `wrapText="1"` on narrative/description cells and compute generous `customHeight="1"` row heights accounting for Khmer diacritics/subscripts (Khmer lines need ~1.4×–1.5× more vertical clearance than Latin text to avoid clipping top vowels and bottom coengs).
   - Configure `<pageSetup paperSize="9" orientation="portrait|landscape" fitToWidth="1" fitToHeight="0"/>` with `<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>` so Excel prints cleanly to 1 A4 page wide.
4. **Dual-Mode File Capture Hook (`startFileCapture` / `triggerBlobDownload`)**:
   - Route Blob outputs (PDF, `.docx`, `.xlsx`) through a single `triggerBlobDownload(blob, filename, mimeType)` helper that checks `isFileCaptureActive()`. This lets the EXACT same export functions either download directly to the user's device OR capture in-memory blobs for batch Telegram delivery / Mobile Share-to-Print with live progress callbacks!

---

## 3. Khmer Numerals, Thousands Separators & Currency Formatting

Always keep numerical formatting 100% consistent across Screen, PDF, Print, Word, and Excel by centralizing helpers in a single `khmerNumerals.js` module:

```js
const KHMER_DIGITS = ['០', '១', '២', '៣', '៤', '៥', '៦', '៧', '៨', '៩'];

export function toKhmerDigits(input) {
  if (input === null || input === undefined) return '';
  return String(input).replace(/\d/g, (d) => KHMER_DIGITS[parseInt(d, 10)] || d);
}

export function toArabicDigits(input) {
  if (!input) return '';
  let res = String(input);
  KHMER_DIGITS.forEach((kd, idx) => { res = res.replaceAll(kd, String(idx)); });
  return res;
}

/** Comma thousands separators for counts & integers (1330 -> "១,៣៣០" or "1,330") */
export function formatGroupedNumber(amount, useKhmerNumerals = true) {
  if (amount === null || amount === undefined || amount === '') {
    return useKhmerNumerals ? '០' : '0';
  }
  const n = typeof amount === 'number'
    ? amount
    : parseFloat(toArabicDigits(String(amount)).replace(/[^0-9.-]/g, '')) || 0;
  const isNeg = n < 0;
  const parts = Math.abs(n).toString().split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const out = (isNeg ? '-' : '') + parts.join('.');
  return useKhmerNumerals ? toKhmerDigits(out) : out;
}

/** KHR Riel formatter (3443031 -> "៣,៤៤៣,០៣១៛" or "3,443,031៛") */
export function formatKhmerCurrency(amount, useKhmerNumerals = true) {
  const n = typeof amount === 'number'
    ? amount
    : parseFloat(toArabicDigits(String(amount ?? '')).replace(/[^0-9.-]/g, '')) || 0;
  const isNeg = n < 0;
  const grouped = Math.abs(Math.round(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const out = `${isNeg ? '-' : ''}${grouped}៛`;
  return useKhmerNumerals ? toKhmerDigits(out) : out;
}
```

### Dual-Currency (KHR + USD) Accounting Best Practices
- Track `KHR` and `USD` as **separate buckets** (`{ khr: number, usd: number }`); never silently mix or auto-convert currencies unless the user explicitly enters an exchange rate.
- Display non-zero currencies clearly (e.g., `១៤០,០០០៛` or `$35` or `១៤០,០០០៛ និង $35`), with negative/deficit styling applied consistently across UI, PDF, Word, and Excel.

---

## 4. Cambodian Administrative Dates (Lunar + Buddhist Era + Solar)

Official Cambodian documents typically display a 2-line signature date block:
- **Line 1 (Lunar + Buddhist Era)**: `ថ្ងៃ[DayOfWeek] [១-១៥] [កើត/រោច] ខែ[LunarMonth] ឆ្នាំ[Zodiac] [សំរឹទ្ធិស័ក/អដ្ឋស័ក/...] ព.ស. [២៥XX]`
- **Line 2 (Location + Solar)**: `[Location], ថ្ងៃទី[DD] ខែ[SolarMonth] ឆ្នាំ[២០XX]`

Always compute Buddhist Era (`ព.ស.`) transitions accurately around Visakha Bochea (not simply `year + 543` all year) and handle leap-month (`អធិកមាស` — `បឋមាសាឍ` / `ទុតិយាសាឍ`) years in a dedicated `khmerCalendar.js` module shared by Preview, PDF, Word, and Excel.
