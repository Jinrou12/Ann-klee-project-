# Print === PDF Parity, Hairline Tables, iOS AirPrint & Mobile A4 Scaler Reference

Battle-tested rules to guarantee identical output across Desktop Screen, Desktop Print, Mobile Screen, Mobile Print (iOS/Android), and Downloaded PDF.

---

## 1. Single-Edge `0.55px` Hairline Table Guard (Screen === PDF === Print)

Never use `border-collapse: collapse` + `border: 1px solid #000` on printable tables (`html2canvas` draws adjacent cell edges twice, creating dark muddy seams).

### A. CSS Guard (Preview + Measure Probe)
```css
.printable-document table:not(.borderless-table),
.admin-a4-page-sheet table:not(.borderless-table),
.admin-a4-measure-probe table:not(.borderless-table) {
  border-collapse: separate !important;
  border-spacing: 0 !important;
  border-top: 0.55px solid #4b5563 !important;
  border-left: 0.55px solid #4b5563 !important;
  border-right: none !important;
  border-bottom: none !important;
}

/* Stacked tables joined directly below another table: avoid 1.1px seam */
.printable-document table.official-grid.official-grid-joined-below {
  border-top: none !important;
}

.printable-document table:not(.borderless-table) th:not(.no-print),
.printable-document table:not(.borderless-table) td:not(.no-print),
.admin-a4-page-sheet table:not(.borderless-table) th:not(.no-print),
.admin-a4-page-sheet table:not(.borderless-table) td:not(.no-print),
.admin-a4-measure-probe table:not(.borderless-table) th:not(.no-print),
.admin-a4-measure-probe table:not(.borderless-table) td:not(.no-print) {
  border-top: none !important;
  border-left: none !important;
  border-right: 0.55px solid #4b5563 !important;
  border-bottom: 0.55px solid #4b5563 !important;
}
```

### B. Runtime `html2canvas` Clone Guard (`enforceWysiwygTableHairlines`)
Run inside `html2canvas(..., { onclone })` on every exported root to prevent inline styles from overriding hairlines:
- Enforce `border-collapse: separate`, `border-spacing: 0`, `border-top` (unless `.official-grid-joined-below`) & `border-left` = `0.55px solid #4b5563` on `<table>`, and `border-right` & `border-bottom` = `0.55px solid #4b5563` on every `th/td:not(.no-print)`.
- Strip edit-mode dashed outlines, badges, and `.no-print` nodes inside `onclone` so exporting while Edit Mode is open produces a spotless official page.

### C. Mobile WebKit / AirPrint Cell-Level Border Variant
On iOS AirPrint / Mobile WebKit direct printing, outer `<table>` borders can get sub-pixel clipped or occluded by cell backgrounds:
- Place single-edge `top` (row 0) and `left` (col 0, respecting `rowSpan`) borders directly on the cells themselves with `background: transparent !important`, using `0.75px solid #4b5563` on iOS (`0.75px * ~0.73` AirPrint scale ≈ `0.55pt` visual hairline) and `0.65px` on Android.

---

## 2. High-Definition PDF Export (`pdfExporter.js` Pattern)

### Standard Fixed Paper Dimensions (at 96 DPI)
- **A4 Portrait**: `794px × 1123px` (`210mm × 297mm`)
- **A4 Landscape**: `1123px × 794px` (`297mm × 210mm`)
- **US Letter Portrait**: `816px × 1056px` (`215.9mm × 279.4mm`)

### Mandatory Pre-Capture Checklist
1. `await document.fonts.ready` and await `img.complete` on all logos/watermarks.
2. Save `window.scrollX / scrollY`, then call `window.scrollTo(0, 0)` (restoring in `finally`) so `html2canvas` never shifts vertically by scroll offset.
3. Inside `onclone`, walk up all ancestor elements and neutralize mobile `transform`, `maxWidth`, negative offsets, and `overflow: hidden`; lock cloned sheet width to exact `capW` (`794px` / `1123px`).
4. **Mobile Canvas 2D Boldness Guard (`enforceMobileCanvasBoldness`)**:
   - Walk cloned DOM nodes with `getComputedStyle`.
   - For single-weight Khmer body fonts (`/siemreap|battambang/i`) with `fontWeight >= 600`, apply `-webkit-text-stroke: 0.35px currentColor !important; font-synthesis: weight style !important;`.
   - For `/muol|moul|tacteing/i` OR `fontWeight < 600`, explicitly force `-webkit-text-stroke: 0px transparent !important;` so stroke never inherits onto Muol Light or normal text.

### Two Export Paths
- **Path 1 — Pre-Paginated Discrete Sheets (`.admin-a4-page-sheet`)**:
  - Render each discrete `794×1123` sheet independently (`scale: 2`, `backgroundColor: '#ffffff'`) onto its own `jsPDF` page (`210×297mm`). Preserves full-bleed watermarks, page footers, and guarantees 0% cut-off text.
- **Path 2 — Continuous Tall Tables/Documents (`.printable-document`)**:
  - Capture one master high-DPI canvas, measure atomic block/row Y bounds (`clonedMetrics.blocks` and `clonedMetrics.tables`), then slice by `maxPageCanvasH`.
  - **Pixel-Exact Cut Snapping (`snapCutYOnCanvas`)**: inspect a `-12px..+6px` band around candidate `cutY` in `masterCtx.getImageData`:
    - Inside an active table, snap to the horizontal border pixel row (`nonWhiteRatio >= 0.6`).
    - Otherwise, snap to the cleanest pure-white horizontal gap (`nonWhiteRatio < 0.03`).
  - **Auto-Close Split Table Borders**: when Page `i > 0` starts inside a split table (or right at a `.official-grid-joined-below` table), draw a `#4b5563` horizontal top rule across `[leftX..rightX]`; when Page `i < last` ends inside a split table, draw a closing bottom rule across `[leftX..rightX]` (`1px` mobile / `2px` desktop at `scale: 2`).

---

## 3. Zero-Footer Native Print (PC) & Clean iOS AirPrint Flow (Mobile)

### A. PC Native Print (`@media print` + `PrintMarginFrame`)
To eliminate browser-injected Date / Title / URL / "Page 1 of X" headers and footers while preserving exact margins on EVERY printed page:
1. Declare `@page { size: A4 portrait; margin: 0; }` (switch dynamically to `landscape` via a `<style>` tag when printing landscape views).
2. Wrap continuous printable content in a print-only repeating margin table:
   ```jsx
   export function PrintMarginFrame({ isLandscape = false, children }) {
     return (
       <table className={`print-margin-frame borderless-table${isLandscape ? ' is-landscape-frame' : ''}`}>
         <thead className="print-only-thead"><tr><td className="print-spacer-cell" /></tr></thead>
         <tbody className="print-margin-tbody"><tr><td className="print-margin-cell">{children}</td></tr></tbody>
         <tfoot className="print-only-tfoot"><tr><td className="print-spacer-cell" /></tr></tfoot>
       </table>
     );
   }
   ```
   - On screen: `display: block`, `thead/tfoot` `display: none`.
   - In `@media print`: `display: table`, `thead` `display: table-header-group`, `tfoot` `display: table-footer-group`, spacer cells `height: 14mm` (portrait) or `15mm` (landscape), and `.print-margin-cell` `padding: 0 12mm` (portrait) / `0 15mm` (landscape).
3. For discrete `.admin-a4-page-sheet` pages: `break-after: page; break-inside: avoid;` (`:last-of-type { break-after: auto; }`), and neutralize `.a4-scaler-root` transforms in `@media print`.
4. **Synchronous Discrete Print Stage (`mobilePrintPaginator.js`)**:
   - When printing paginated tables directly, clone and chunk rows into discrete pages **100% synchronously (`< 5ms`, zero `async/await`)** inside a hidden `#unified-print-stage` shown solely in `@media print`, measuring exact column percentages into `<colgroup>` so Page 2 columns align identically with Page 1 without repeating `<thead>` if not wanted.

### B. Mobile Clean A4 PDF Print Flow (Defeating iOS Safari's Mandatory Footer)
iOS Safari ignores `@page { margin: 0 }` and stamps the page URL, date, and "Page 1 of X" onto `window.print()`, plus often shrinks A4 pages leaving bottom gaps.
- **Solution**:
  1. Locate the active official target (`findActiveMobilePdfTarget`: active `.offscreen-print-container` -> visible `.admin-a4-page-sheet` wrapper -> visible `.printable-document`).
  2. Generate the exact 1:1 A4 PDF Blob via `exportElementToPdf(target, filename, { isMobile: true })` with live `%` progress modal.
  3. Build `new File([blob], filename, { type: 'application/pdf' })` and call `navigator.share({ files: [pdfFile], title })` (user taps **Print / AirPrint** with 0% Safari URL/footer!).
  4. **Transient Gesture Fallback**: If `navigator.share` throws `NotAllowedError` because async PDF generation exceeded iOS's user-gesture window, display a 1-tap **"បើកផ្ទាំង Print / Share"** modal button (fresh user gesture!) plus a fallback **"បើកមើល PDF"** link (`URL.createObjectURL(blob)`), revoking the object URL on close.

---

## 4. Responsive `A4SheetScaler` & 60fps Direct-DOM Pinch-to-Zoom

Keep A4 paper DOM strictly at true width (`794px` / `1123px`) on every device so layout, line breaks, and PDF export match 100%.

### Critical Rules
1. **Use CSS `transform: scale(...)`, NEVER `style.zoom`**:
   - On iOS Safari & mobile WebKit, `style.zoom` clashes with `-webkit-text-size-adjust: 100%`, leaving fonts at 100% desktop size inside a shrunken box and clipping right-hand columns.
2. **Initialize scale synchronously on frame 0** from `window.innerWidth` so mobile never flashes an unscaled `794px` sheet overflowing horizontally.
3. **Zero React re-renders during gestures (60fps)**:
   - Store `{ zoom, panX, panY }` and active touch tracking strictly in `useRef`.
   - Batch DOM style writes inside a single `requestAnimationFrame` callback.
   - Apply `translate3d(panX, panY, 0) scale(total)` + `will-change: transform` **ONLY while fingers are down**; on touch release switch back to 2D `translate(...) scale(...)` + `will-change: auto` so the browser re-rasterizes Khmer text sharply at the new zoom level!
   - Toggle `viewport.style.touchAction = zoom > 1.02 ? 'none' : 'pan-y'` so vertical page scrolling works effortlessly at `1×` zoom while 1-finger panning works smoothly when zoomed in.
   - Disable the gesture engine completely when `baseScale >= 0.99` (desktop).
