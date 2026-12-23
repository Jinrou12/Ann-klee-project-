---
name: khmer-a4-document-suite
description: >-
  Template-agnostic engineering playbook for building Cambodian/Khmer A4
  administrative and financial web documents (PC + Mobile) with 1:1
  Screen === Print === PDF === Word (.docx) === Excel (.xlsx) parity.
  Covers Khmer font-synthesis bold guards, Intl.Segmenter('km') justification
  that never splits subjoined consonants, hidden DOM measurement probes for
  Word-style line-by-line A4 pagination, single-edge 0.55px hairline tables,
  iOS Share/AirPrint clean PDF printing, 60fps mobile A4 pinch-to-zoom scaling,
  zero-raw-marker WYSIWYG editing, and OpenXML Word/Excel Khmer formatting.
  Use whenever building, debugging, or exporting Khmer A4 reports, letters,
  speeches, ledgers, invoices, or financial tables in any web project.
---

# Khmer A4 Administrative & Financial Document Suite (`khmer-a4-document-suite`)

Battle-tested engineering engine for Cambodian web apps that generate official A4/Letter documents, financial reports, letters, or tables across PC and Mobile.

> **Key Mental Model — Strict 2-Layer Separation (Engine vs. Template)**:
> 1. **Layer 1 — Universal Document Engine (THIS SKILL)**: Typography, Khmer word justification, line-by-line A4 pagination, hairline tables, Print/PDF/Word/Excel parity, mobile A4 scaling, Khmer numerals & dates. Identical across schools, pagodas, NGOs, companies, and government forms.
> 2. **Layer 2 — Project-Specific Template (DEFINED FRESH PER PROJECT)**: Letterheads, logos, organization names, table columns, signature titles, and narrative structure. **NEVER hardcode or copy one project's letterhead or table schema into another project.**

---

## 1. The 13 Golden Rules (Hard-Won Production Guards)

1. **Screen === Native Print === Downloaded PDF Parity (Single-Edge Hairlines)**:
   - **NEVER** use `border-collapse: collapse` with `1px solid #000` on printable tables (`html2canvas` double-draws shared edges into thick muddy bars).
   - Always use `border-collapse: separate; border-spacing: 0;` with **single-edge `0.55px solid #4b5563` hairlines**: `top` & `left` on `<table>`, `right` & `bottom` on `th`/`td`. Mirror this in both CSS and the runtime PDF clone guard (`enforceWysiwygTableHairlines`).
   - For stacked tables joined directly underneath another table, drop `border-top` on the lower table (`.official-grid-joined-below`) to prevent a double seam.
   - **Native Print Transparent-Cell Guard**: In `@media print` and `#agy-unified-print-stage` (both PC and Mobile), **NEVER** paint opaque `background: #ffffff` on `table, thead, tbody, tfoot, tr, th, td` — always force `background: transparent !important` (let the A4 paper container provide the white background). Otherwise adjacent white cell fills overpaint and erase `0.55px` hairline borders in Chrome Print Preview (~50% zoom) and Windows print drivers.
2. **Khmer Typography & Single-Weight Bold Synthesis Guard**:
   - Bundle authentic TTF fonts (`Khmer OS Siemreap`, `Khmer OS Battambang`, `Khmer OS Muol Light`, `Tacteing`) in `/public/fonts/` so Mobile renders identically to PC.
   - Single-weight body fonts (`Khmer OS Siemreap`, `Khmer OS Battambang`) MUST declare `font-weight: 400;` (NEVER `100 900`, which disables browser faux-bold) and enable `font-synthesis: weight style;`.
   - Display fonts (`Khmer OS Muol Light`) MUST lock `font-weight: 400 !important;` — NEVER faux-bold Muol Light.
   - Disable browser mobile font boosting (`-webkit-text-size-adjust: 100% !important; text-size-adjust: 100% !important; letter-spacing: 0 !important;`).
   - On Mobile `html2canvas` exports, WebKit Canvas 2D often drops CSS `font-synthesis` on single-weight Khmer fonts: apply a subtle `-webkit-text-stroke: 0.35px currentColor` ONLY to genuinely bold (`>= 600`) Siemreap/Battambang nodes while resetting `0px transparent` on Muol/Tacteing and regular text.
3. **True Khmer Word-Level Justification (Never Use CSS `text-align: justify`)**:
   - Browser `text-align: justify` breaks Khmer consonant+subscript clusters (`\u17D2`) or stretches spaces erratically on PDF export.
   - Segment words with `Intl.Segmenter('km', { granularity: 'word' })`, glue punctuation/abbreviations/number+unit pairs, measure exact glyph widths on an offscreen Canvas 2D with the loaded Khmer font, and render exact per-line spacing.
4. **Word-Style Line-by-Line A4 Pagination via Hidden DOM Probe**:
   - NEVER estimate paragraph heights by character counts and NEVER push an entire long paragraph to Page 2 leaving huge blank gaps.
   - Render a hidden `.admin-a4-measure-probe` with the **exact same inner content width & font stack** as the live A4 sheet (`794px` portrait / `1123px` landscape), re-measure after `document.fonts.ready`, break paragraphs into measured flow lines (`computeKhmerParagraphFlowLines`), and disable first-line indent (`continuationNoIndent`) on lines continuing onto a new page.
5. **Fixed Offscreen Paper Width & Split-Table Border Auto-Closure**:
   - Always capture PDFs at exact fixed A4 dimensions (`794px` portrait / `1123px` landscape; `816px × 1056px` for US Letter) after resetting `window.scrollTo(0, 0)` and neutralizing ancestor mobile `transform`s in `html2canvas.onclone`.
   - When slicing a tall multi-page table canvas onto A4 pages, snap cut coordinates (`snapCutYOnCanvas`) to exact horizontal grid lines or white gaps, and draw a crisp closing horizontal border across the top of continued pages and bottom of split pages.
6. **Zero-Footer Native Print (PC) & Clean PDF Share/AirPrint Flow (Mobile)**:
   - On PC: use `@page { margin: 0; }` plus a print-only `<table class="print-margin-frame">` (`thead`/`tfoot` spacer cells of `14mm` portrait / `15mm` landscape) to guarantee repeating page margins while 100% eliminating browser Date/URL/page-number headers and footers.
   - For multi-page table printing, build a **100% synchronous** (`< 5ms`, zero `async/await`) discrete print stage so transient user-gesture activation is preserved.
   - On Mobile (especially iOS Safari, which ignores `@page` and prints mandatory URL/page footers): generate the clean A4 PDF blob and invoke `navigator.share({ files: [pdfFile] })` -> AirPrint/Print, with a 1-tap "Ready" sheet fallback if `NotAllowedError` fires after async PDF generation.
7. **Zero-Raw-Marker Visual WYSIWYG Editing**:
   - Users must NEVER see raw `**bold**` or `==moul==` syntax inside editing fields.
   - Use `contentEditable` editors showing live `<strong>` and `<span data-fmt="moul">` formatting, serializing back to portable markers (`**...**` / `==...==`) behind the scenes for storage, A4 preview, PDF, Word, and Excel (stripping markers for plain-text Excel cells).
8. **Responsive Mobile A4 Scaler & 60fps Direct-DOM Pinch-to-Zoom**:
   - Keep the paper DOM at true fixed width (`794px` / `1123px`) and scale down on mobile using CSS `transform: scale(...)` — **NEVER `style.zoom`** (which conflicts with `-webkit-text-size-adjust: 100%` on WebKit and clips table columns).
   - Keep pinch/pan state in React `useRef`s and write directly to the DOM inside `requestAnimationFrame` (zero React re-renders during gestures). Enable `will-change: transform` + `translate3d` ONLY while fingers touch the screen so text re-rasterizes sharply on release.
9. **100% White-Paper Isolation Under Dark / Eye-Care Themes**:
   - `.printable-document` and `.admin-a4-page-sheet` MUST stay `background: #ffffff !important; color: #000000 !important;` in every theme and `@media print`.
   - Surround white A4 sheets with soothing mid-dark slate tones (e.g., `#232f3e` / `#273445`), NEVER harsh pure `#000000`.
   - Remember React converts `#ffffff` inline styles to `rgb(255, 255, 255)` — never attach broad dark-mode override selectors to `button` elements matching `rgb(255, 255, 255)` or white button text triggers false overrides.
10. **OpenXML Word (`.docx`) & Excel (`.xlsx`) Native Khmer Fidelity**:
    - Respect strict ECMA-376 child element order in Word XML (`<w:spacing>` -> `<w:ind>` -> `<w:jc>`, `<w:color>` -> `<w:sz>` -> `<w:u>`), include `<w:cs/>` and `<w:lang w:val="km-KH" w:bidi="km-KH"/>`, and never emit `<w:b/>` on `Khmer OS Muol Light`.
    - For Khmer ornamental dividers (`Tacteing` font glyphs like `'3'` or `'ros'`), render the vector SVG path to PNG bytes via offscreen Canvas when embedding into `.xlsx` so mobile Excel viewers (which lack `Tacteing`) show the real ornament instead of literal Latin letters.
    - Format all financial & count figures consistently with comma thousands separators (`140,000៛` / `១៤០,០០០៛`) across UI, PDF, Print, Word, and Excel.
11. **Canonical Single-A4 Parity (`PC A4 === Mobile A4` 100%)**:
    - Every A4/Letter sheet MUST render from **one single fixed-width layout** (`794px` portrait / `1123px` landscape / `816px` Letter) scaled purely by CSS `transform: scale(...)` inside `A4SheetScaler` on Mobile. **NEVER** branch font sizes, paddings, margins, headers, or table column widths inside a paper sheet on `isMobile`, `mobileColumnTuning`, or `@media (max-width: ...)`.
    - **Zero Mobile Floating Controls Over Paper**: Place Mobile view toggles (e.g., Full vs. Summary) in a bar **outside/above** `<A4SheetScaler>` — NEVER `position: absolute` inside the paper container where they overlap document text.
    - **Cross-OS Font & Line-Break Parity (Windows DirectWrite === iOS CoreText)**: Declare bundled `url('/fonts/*.ttf')` BEFORE `local(...)` in `@font-face`, preload all A4 fonts via `document.fonts.load`, protect atomic Khmer/Pali/calendar words & digit+unit boundaries pre-segmentation with a universal 1-cluster anti-shredding merger, and apply OS CoreText advance-width calibration + `scaleX` micro-fit across ALL A4 body fonts (`Khmer OS Siemreap` & `Khmer OS Battambang`, inspecting the primary font family first).
    - Always verify PC A4 vs. Mobile A4 side-by-side (`/cmp`) whenever modifying any A4 template.
12. **Mandatory Output Visual Proof, Safe Print Margins & Proactive `@page` Orientation (`/LEARN`)**:
    - **NEVER claim 1:1 Screen === Export/Print without visually inspecting real rendered outputs** (PNG, PDF, and `@media print` screenshots checking all 4 margins, colors/grids, stray labels, and orientation).
    - **NEVER combine `.printable-document` and `.admin-a4-page-sheet` on the same element**: `@media print` sets `.printable-document { padding: 0 !important }` while `.print-margin-frame:has(.admin-a4-page-sheet)` strips frame margins and `@page { margin: 0 }`, wiping all 4 margins to `0mm` so physical printers clip top/bottom/left/right text. Every discrete `.admin-a4-page-sheet` must preserve `≥ 12mm` (~45–50px) padding on all 4 sides in `@media print`.
    - **Proactive `@page` Orientation Sync**: Update the top-level `<style id="dynamic-print-page-style">` immediately whenever the active document orientation changes (so `Ctrl+P` never inherits stale portrait `@page`), emit ONLY pure `@page { size: A4 landscape; margin: 0 }` for pure-landscape prints (omit named `@page agy-portrait` unless `is-mixed-stage`), and flush layout + wait 1 `requestAnimationFrame` before calling `window.print()`.
    - **`html2canvas`-Safe Styling & Scaled Fixed-Canvas Print**: On exportable canvases/plans, replace `inset box-shadow` frames, `outline`, and fallback-less `radial-gradient` with real nested `div` borders + solid `backgroundColor` + `linear-gradient`. For fixed-pixel A4 plans in `@media print`, use top-level `@page { size: A4 <orientation>; margin: 0; }` and center the native-size sheet uniformly scaled (`scale(0.945)`) inside exact `297mm × 209.5mm` / `210mm × 296.5mm` bounds; wait 2 `requestAnimationFrame`s after clearing selection rings before cloning.
13. **Discrete Watermark A4 Sheets (`1 Sheet = 1 Centered Logo`) & Modal Print Portal Isolation (`/LEARN`)**:
    - **NEVER place watermark `<img>` elements directly inside a continuous multi-page `.printable-document`**: `mobilePrintPaginator.js` treats absolute watermark `<img>` children as standalone tall blocks (printing blank watermark-only pages and stripping headers/signatures inside `z-index: 1` wrappers), while `pdfExporter.js` slices across watermark centers.
    - **Every watermarked document MUST use discrete `.admin-a4-page-sheet.has-logo-watermark` sheets** inside `.admin-multi-page-wrapper` (NEVER combined with `.printable-document`), supporting both Portrait (`794×1123px`, `data-orientation="portrait"`) and Landscape (`1123×794px`, `data-orientation="landscape"`), paginated via `.admin-a4-measure-probe` with repeating `<thead>`, `loading="eager"` centered watermark (`left: 50%; top: 50%; transform: translate(-50%, -50%)`), transparent table cells (`.admin-a4-page-sheet.has-logo-watermark`), and `≥ 12mm` margins on all 4 sides.
    - **Modal Print Portal Anti-Clash Guard**: When a modal prints via its own portal (e.g. `#student-photo-board-print-portal`), register a bubble-phase `beforeprint` listener (removed on `afterprint`) to strip `body.has-unified-print-stage` / `#agy-unified-print-stage`, use selector specificity `> (1,1,1)` and a named `@page`, and avoid flexbox fragmentation inside `overflow: hidden` print slots so Chrome never outputs a blank white sheet.
14. **`html2canvas` Portrait/SVG Parity, Mobile Unscaled Probe, iOS Share & Dual-Path Proof (`/LEARN`)**:
    - **`html2canvas` `object-fit: cover` Guard**: `html2canvas` v1.4 ignores `object-fit: cover` and squishes faces. Always keep every `object-fit: cover` `<img>` inside a tight `overflow: hidden` parent box, run `collectImageNaturalDims(rootEl)` BEFORE capture, and invoke `fixObjectFitCoverForHtml2Canvas(clonedEl, dimsBySrc)` inside `onclone`.
    - **`html2canvas` Decorative SVG Guard**: NEVER place decorative inline `<svg>` with `position: absolute; left: 50%; transform: translateX(-50%)` inside `html2canvas`-captured sheets (it vanishes on rasterization). Use pre-encoded `data:image/svg+xml` `<img loading="eager">` in normal static flex flow instead.
    - **iOS/Mobile Share & AirPrint Guard**: Route Mobile PDF/PNG exports through `saveOrShareMobileBlob(blob, filename, mimeType, isMobile)` (`navigator.share({ files })` with download fallback) instead of raw `pdf.save()` so iPhone PWA users get native AirPrint / Save to Files / Save Image directly.
    - **Unscaled `.admin-a4-measure-probe` Guard**: Inside `<A4SheetScaler>`, always divide measured `getBoundingClientRect().height` by `probeScale = probe.getBoundingClientRect().width / probe.offsetWidth` so Mobile A4 page count matches PC 1:1.
    - **Dual-Path Visual Verification**: NEVER assume Chrome `@media print` parity proves `html2canvas` PNG/PDF parity — ALWAYS inspect **BOTH** actual Chrome Print PDFs **AND** actual `html2canvas` PNG/PDF outputs visually.

---

## 2. Step-by-Step Implementation Procedure

When asked to build or upgrade a Khmer A4 administrative or financial document system:

1. **Clarify Project-Specific Template (Layer 2) First**:
   - Confirm paper orientation (A4 Portrait `794×1123`, A4 Landscape `1123×794`, or Letter `816×1056`), document type (narrative letter/speech vs. tabular ledger/report vs. hybrid), numeral style (Khmer `០-៩` vs. Arabic `0-9`), and required exports (PDF, Print, Word, Excel).
   - Never assume another project's letterhead, logo, or columns.
2. **Load Detailed Reference Files as Needed** (Progressive Disclosure):
   - Load [typography-and-pagination.md](./references/typography-and-pagination.md) before implementing `@font-face`, `khmerJustifyEngine`, `inlineFormatDom` WYSIWYG editors, `.admin-a4-measure-probe` pagination, or dark-mode paper isolation.
   - Load [print-pdf-and-mobile-scaler.md](./references/print-pdf-and-mobile-scaler.md) before implementing `pdfExporter.js`, `mobilePrintPaginator.js`, `@media print` / `PrintMarginFrame`, iOS Share/AirPrint PDF print, or `A4SheetScaler`.
   - Load [word-excel-and-numerals.md](./references/word-excel-and-numerals.md) before implementing OpenXML `.docx` / `.xlsx` exporters, `Tacteing` PNG dividers, Khmer numeral/currency formatting, or Cambodian calendar dates.
3. **Build Shared Single-Source Display Models**:
   - Compute formatted totals, dates, rows, and text blocks once in a pure builder function (e.g., `buildDocumentModel(data)`) and feed that SAME model into Screen Preview, PDF, Print, Word, and Excel so figures never drift.
4. **Verify Before Declaring Done**:
   - **Desktop & Mobile Viewport Check**: confirm A4 sheet fits cleanly on narrow screens (`375px`) via `A4SheetScaler` with smooth pinch-to-zoom and zero horizontal clipping.
   - **PDF Parity Check**: export PDF and verify single-edge thin borders (no double thick seams), crisp Khmer bold on body text, non-bold Muol Light headings, zero split Khmer subscripts, and closed borders across page breaks.
   - **Print Check**: verify PC Print Preview has zero browser URL/date headers/footers, matching page breaks, and **all horizontal/vertical `0.55px` table borders survive Chrome's PDFium viewer scaled down to ~50% zoom** (matching real Print Preview, not only High-DPI 100% inspection); verify Mobile Print builds clean A4 PDF via Share/AirPrint.
   - **Word & Excel Check**: open generated `.docx` and `.xlsx` (confirm zero XML corruption warnings, Khmer fonts applied, comma thousands separators match screen, ornaments render cleanly).
   - **Build Check**: run production build (`npm run build` / `npm.cmd run build`) and confirm exit code `0`.
