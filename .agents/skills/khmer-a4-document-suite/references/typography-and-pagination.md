# Khmer Typography, Justification, WYSIWYG Editing & A4 Pagination Reference

Template-agnostic engine rules for rendering authentic Cambodian A4 documents on web & PDF.

---

## 1. Bundled Khmer `@font-face` & Bold Font-Synthesis Guard

Bundle authentic TTFs in `public/fonts/` so iOS, Android, macOS, and Windows render identical line breaks and metrics.

```css
/* Display heading font: NEVER faux-bold */
@font-face {
  font-family: 'Khmer OS Muol Light';
  src: local('Khmer OS Muol Light'), url('/fonts/KhmerOSmuollight.ttf') format('truetype');
  font-weight: 100 900;
  font-style: normal;
  font-display: swap;
}

/* Single-weight body fonts: MUST use font-weight: 400 (NOT 100 900) so browser enables bold synthesis! */
@font-face {
  font-family: 'Khmer OS Siemreap';
  src: local('Khmer OS Siemreap'), url('/fonts/KhmerOSsiemreap.ttf') format('truetype');
  font-weight: 400;
  font-style: normal;
  font-display: swap;
}

@font-face {
  font-family: 'Khmer OS Battambang';
  src: local('Khmer OS Battambang'), local('Kh Battambang'), url('/fonts/KhmerOSbattambang.ttf') format('truetype');
  font-weight: 400;
  font-style: normal;
  font-display: swap;
}

@font-face {
  font-family: 'Tacteing';
  src: local('Tacteing'), local('Tacteng'), url('/fonts/Tacteing.ttf') format('truetype');
  font-weight: 400;
  font-style: normal;
  font-display: swap;
}
```

### Mandatory Document Container Typography Guards

```css
.printable-document,
.printable-document *,
.admin-a4-page-sheet,
.admin-a4-page-sheet *,
.admin-a4-measure-probe,
.admin-a4-measure-probe * {
  letter-spacing: 0 !important;
  word-spacing: normal !important;
  -webkit-text-size-adjust: 100% !important;
  -moz-text-size-adjust: 100% !important;
  text-size-adjust: 100% !important;
}

.printable-document,
.admin-a4-page-sheet,
.admin-a4-measure-probe {
  font-synthesis: weight style;
}

/* Never faux-bold Muol Light */
.printable-document .font-moul,
.admin-a4-page-sheet .font-moul {
  font-weight: 400 !important;
}

/* Subtle crisp bold for subtotal/bold body cells */
.printable-document table.official-grid td.official-subtotal-bold:not(.no-print) {
  font-weight: 700 !important;
  -webkit-text-stroke: 0.25px currentColor;
}
```

---

## 2. True Word-Level Khmer Justification (`khmerJustifyEngine`)

Never rely on CSS `text-align: justify` for Khmer prose on A4 sheets — Chrome/WebKit and `html2canvas` break Khmer clusters (`\u17D2` coeng/subscripts) or leave awkward gaps.

### Core Pipeline
1. **Preserve intentional spaces**: strip `\u200B`, expand `\t` to spaces, keep user-typed inline spaces intact (`preserveKhmerSpaces`).
2. **Parse inline styled runs**: split text into `{ text, type: 'normal' | 'bold' | 'moul', noBreak }` from portable `**bold**` and `==moul==` markers (plus optional project-defined `noBreak` title tokens).
3. **Word segmentation via `Intl.Segmenter('km', { granularity: 'word' })`**:
   - Guarantees Khmer consonant + coeng (`\u17D2`) + subscript + vowel + diacritic clusters are NEVER split mid-cluster.
   - Glue opening/closing quotes, parentheses, punctuation (`។`, `៖`, `,`, `.`), hyphenated ranges (`២០២៥-២០២៦`), slash codes (`២៦៨/១២`), and compact number+unit pairs (`១២ អង្គ`, `៥ នាក់`, `៣០ ថ្ងៃ`) to neighboring words so orphaned punctuation never wraps onto a new line.
4. **Exact offscreen Canvas 2D glyph measurement**:
   - Wait for `document.fonts.ready` before final measurement so metrics use the real Khmer TTF, not fallback sans-serif.
   - Greedily pack tokens onto each line up to `maxWidthPx` (subtracting `firstLineIndent` on line 0 of a paragraph, and `0` on continuation lines).
   - For non-final lines of a justified paragraph, distribute remaining whitespace cleanly across word gaps (capping max stretch so sparse lines do not explode).
   - Never justify the final line of a paragraph (align left).

---

## 3. Zero-Raw-Marker Visual WYSIWYG Editor (`inlineFormatDom`)

Users must edit visual Bold and Muol Light directly inside `contentEditable` fields (like Microsoft Word), never seeing `**` or `==` tokens.

### Architecture
- **Portable Storage Format**: Plain string with lightweight inline markers (`**bold**` and `==moul==`) so state remains JSON-serializable and usable across HTML Preview, PDF, Word `.docx`, and Excel `.xlsx`.
- **DOM Rendering**: Parse markers -> flat merged runs -> HTML (`<strong>...</strong>` and `<span data-fmt="moul" style="font-family: ...; font-weight: 400;">...</span>`).
- **Serialization (`serializeRunsToMarkers`)**:
  - Walk DOM child nodes back into flat `{ text, type }` runs.
  - Split markers across `\n` so markers never span multiple lines.
  - Push leading/trailing spaces outside markers (`  **text**  `, never `**  text  **`) so paragraph indentation and justification stay clean.
- **Toolbar Shortcuts**: `[B ដិត]` (`Ctrl+B` / `Cmd+B`) toggles `bold`; `[មូល]` toggles `moul` (mutually exclusive with bold so Muol Light is never double-bolded).
- **Plain-Text Stripper for Excel / Width Estimates**:
  ```js
  export function stripInlineFormatMarkers(str = '') {
    return String(str ?? '')
      .replace(/\*\*([^*\n]+?)\*\*/g, '$1')
      .replace(/==([^=\n]+?)==/g, '$1');
  }
  ```

---

## 4. Word-Style Line-by-Line A4 Pagination (`.admin-a4-measure-probe`)

Avoid chunking whole multi-line paragraphs onto Page 2 (which leaves ugly bottom whitespace).

### Pattern
1. **Pre-split narrative paragraphs into individual measured flow lines** (`computeKhmerParagraphFlowLines`) where each visual line is an independent block (`isFlowLine: true`) carrying its own `firstLineIndent` (only on line 0) and `marginBottom` (only on the last line of the paragraph).
2. **Mount an invisible `.admin-a4-measure-probe` container**:
   - Positioned offscreen (`position: fixed; left: -99999px; visibility: hidden; pointer-events: none;`).
   - Exact inner content width matching the real A4 page (e.g., `794px - 2 * horizontalPaddingPx`, such as `650px` or `694px`) and identical CSS classes/fonts.
   - Excluded from printing (`display: none !important` in `@media print`) and ignored by print/PDF target pickers.
3. **Measure real rendered DOM pixel heights** in `useLayoutEffect` + re-run after `document.fonts.ready`:
   - Measure the Page 1 letterhead/header separately (`measureHeaderRef`) to compute `firstPageAvailablePx = MAX_PAGE_CONTENT_PX - measuredHeaderHeight - buffer`.
   - Measure every flow block (`getBoundingClientRect().height + margins`).
4. **Greedy page packer with orphan/widow guard**:
   - Pack lines onto the current page until the next line overflows `availablePx`; push ONLY remaining lines to the next page (zero wasted whitespace!).
   - Keep section headings glued to at least their first 1–2 body lines (`keepWithNext`) so a heading is never stranded alone at the bottom of a page.
   - Keep signature blocks atomic (`break-inside: avoid`) so a date/title line is never separated from its signature space.

---

## 5. White-Paper Isolation Under Eye-Care / Dark Mode

When offering Dark / Eye-Care themes for comfortable long editing sessions:
- **Desk / Workspace Palette**: Use soft mid-dark Nordic Slate (`#232f3e` app shell, `#273445` desk behind A4 paper, `#2f3e52` cards, `#253243` inputs) — NEVER pure `#000000` next to bright white A4 paper (high glare causes eye strain).
- **100% White Paper Lock**:
  ```css
  .app-shell[data-theme="dark"] .printable-document,
  .app-shell[data-theme="dark"] .admin-a4-page-sheet {
    background: #ffffff !important;
    color: #000000 !important;
  }
  ```
- **React Inline Style Gotcha**: React serializes `#ffffff` to `rgb(255, 255, 255)`. Never write a dark-mode override matching `button[style*="rgb(255, 255, 255)"]` — it will match white button *text* (`color: rgb(255, 255, 255)`) and wipe out primary button backgrounds! Always scope inline-style dark overrides away from `.printable-document *`, `.admin-a4-page-sheet *`, and colored buttons.
