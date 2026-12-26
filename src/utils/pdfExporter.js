import {
  isFileCaptureActive,
  recordCapturedFile,
  recordFileCaptureError,
  reportFileCaptureProgress,
  triggerBlobDownload
} from './openXmlZip.js';

let cachedPdfLibsPromise = null;
function loadPdfLibs() {
  if (!cachedPdfLibsPromise) {
    cachedPdfLibsPromise = Promise.all([
      import('html2canvas'),
      import('jspdf')
    ]).then(([h2cMod, jsPdfMod]) => ({
      html2canvas: h2cMod.default || h2cMod,
      jsPDF: jsPdfMod.jsPDF || jsPdfMod.default
    }));
  }
  return cachedPdfLibsPromise;
}

/**
 * Yield one animation frame so the browser paints updated progress UI before heavy canvas work
 */
function yieldToPaint() {
  return new Promise(resolve => {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => setTimeout(resolve, 0));
    } else {
      setTimeout(resolve, 0);
    }
  });
}

/**
 * Permanent WYSIWYG Table Border Guard:
 * Enforces single-edge 0.55px hairline borders on every cloned table before html2canvas rasterizes it,
 * guaranteeing Screen Preview === Downloaded PDF (never double-drawn thick black borders).
 */
function enforceWysiwygTableHairlines(rootEl) {
  if (!rootEl || typeof rootEl.querySelectorAll !== 'function') return;
  const tables = rootEl.querySelectorAll('table:not(.borderless-table)');
  tables.forEach(tbl => {
    const isJoinedBelow = tbl.classList.contains('official-grid-joined-below');
    tbl.style.setProperty('border-collapse', 'separate', 'important');
    tbl.style.setProperty('border-spacing', '0', 'important');
    tbl.style.setProperty('border-top', isJoinedBelow ? 'none' : '0.55px solid #4b5563', 'important');
    tbl.style.setProperty('border-left', '0.55px solid #4b5563', 'important');
    tbl.style.setProperty('border-right', 'none', 'important');
    tbl.style.setProperty('border-bottom', 'none', 'important');
    const cells = tbl.querySelectorAll('th:not(.no-print), td:not(.no-print)');
    cells.forEach(cell => {
      cell.style.setProperty('border-top', 'none', 'important');
      cell.style.setProperty('border-left', 'none', 'important');
      cell.style.setProperty('border-right', '0.55px solid #4b5563', 'important');
      cell.style.setProperty('border-bottom', '0.55px solid #4b5563', 'important');
    });
  });
}

/**
 * Finance PDF B&W Guard:
 * Strips screen-only soft color fills/accents from the 3 official finance A4 sheets
 * inside html2canvas's cloned DOM so downloaded PDFs remain crisp white-paper & black ink
 * (while preserving school logos and red #b91c1c deficit text/underlines).
 */
function stripFinanceScreenColorsForExport(rootEl) {
  if (!rootEl) return;

  // Always strip screen-only removed-student highlight in ប្រវត្តិរូបសមណសិស្ស so PDF/Print stays 100% pure B&W
  if (typeof rootEl.querySelectorAll === 'function') {
    rootEl
      .querySelectorAll('tr.student-profile-removed-row, tr.student-profile-removed-row > td')
      .forEach(node => {
        node.style.setProperty('background', '#ffffff', 'important');
        node.style.setProperty('background-color', '#ffffff', 'important');
        node.style.setProperty('color', '#000000', 'important');
      });
  }

  const sheets = [];
  if (rootEl.classList && rootEl.classList.contains('finance-color-sheet')) {
    sheets.push(rootEl);
  }
  if (typeof rootEl.querySelectorAll === 'function') {
    rootEl.querySelectorAll('.finance-color-sheet').forEach(el => sheets.push(el));
  }
  if (sheets.length === 0) return;

  sheets.forEach(sheet => {
    sheet.classList.add('finance-export-bw');
    sheet.querySelectorAll('.fin-doc-title').forEach(el => {
      el.style.setProperty('color', '#000000', 'important');
    });
    sheet
      .querySelectorAll(
        'table.official-grid tr, table.official-grid th:not(.no-print), table.official-grid td:not(.no-print)'
      )
      .forEach(node => {
        node.style.setProperty('background', '#ffffff', 'important');
        node.style.setProperty('background-color', '#ffffff', 'important');
        const isDeficitCell =
          !node.classList.contains('fin-inkind-note') &&
          (node.classList.contains('fin-deficit-row') || Boolean(node.closest('.fin-deficit-row')));
        node.style.setProperty('color', isDeficitCell ? '#b91c1c' : '#000000', 'important');
      });
    sheet.querySelectorAll('.fin-underline, .fin-double-underline').forEach(span => {
      const isDeficitSpan = Boolean(span.closest('.fin-deficit-row'));
      const lineColor = isDeficitSpan ? '#b91c1c' : '#000000';
      span.style.setProperty('color', lineColor, 'important');
      span.style.setProperty('border-bottom-color', lineColor, 'important');
    });
  });
}

/**
 * Collect naturalWidth/naturalHeight from live loaded <img> nodes BEFORE html2canvas clones the DOM
 * (cloned DOM <img> elements sometimes report naturalWidth === 0 synchronously inside onclone).
 */
export function collectImageNaturalDims(rootEl) {
  const map = new Map();
  if (!rootEl || typeof rootEl.querySelectorAll !== 'function') return map;
  rootEl.querySelectorAll('img').forEach(img => {
    const natW = img.naturalWidth || 0;
    const natH = img.naturalHeight || 0;
    if (natW > 0 && natH > 0) {
      const attrSrc = img.getAttribute('src');
      if (attrSrc) map.set(attrSrc, { w: natW, h: natH });
      if (img.src) map.set(img.src, { w: natW, h: natH });
    }
  });
  return map;
}

/**
 * Permanent html2canvas `object-fit: cover` & `object-fit: contain` Guard (Rule 18 safe):
 * html2canvas v1.4 ignores CSS `object-fit: cover` and `object-fit: contain`, stretching non-matching
 * aspect-ratio photos/logos into squished faces or ovals. Inside `onclone`, this computes the exact
 * natural geometry so photos and logos export 100% undistorted on PC Chrome, Edge, iPhone Safari & Android.
 */
export function fixObjectFitCoverForHtml2Canvas(clonedEl, dimsBySrc = null) {
  if (!clonedEl || typeof clonedEl.querySelectorAll !== 'function') return;
  const view = clonedEl.ownerDocument?.defaultView || (typeof window !== 'undefined' ? window : null);

  clonedEl.querySelectorAll('img').forEach(img => {
    const inlineFit = String(img.style?.objectFit || '').toLowerCase();
    let computedFit = inlineFit;
    if (!computedFit && view && typeof view.getComputedStyle === 'function') {
      try {
        computedFit = String(view.getComputedStyle(img).objectFit || '').toLowerCase();
      } catch {
        computedFit = '';
      }
    }
    if (computedFit !== 'cover' && computedFit !== 'contain') return;

    const attrSrc = img.getAttribute('src') || '';
    const liveDims = (dimsBySrc && (dimsBySrc.get(attrSrc) || dimsBySrc.get(img.src))) || null;
    const natW = liveDims?.w || img.naturalWidth || 0;
    const natH = liveDims?.h || img.naturalHeight || 0;
    if (natW <= 0 || natH <= 0) return;

    const natRatio = natW / natH;

    // Handle `object-fit: contain` (e.g. school emblems/logos) so html2canvas never stretches them
    if (computedFit === 'contain') {
      const imgRect = img.getBoundingClientRect();
      const boxW = img.offsetWidth || imgRect.width || parseFloat(img.style.width) || 0;
      const boxH = img.offsetHeight || imgRect.height || parseFloat(img.style.height) || 0;
      if (boxW <= 0 || boxH <= 0) return;
      const boxRatio = boxW / boxH;
      if (Math.abs(natRatio - boxRatio) / boxRatio < 0.015) return;

      let renderW = boxW;
      let renderH = boxH;
      if (natRatio > boxRatio) {
        renderW = boxW;
        renderH = boxW / natRatio;
      } else {
        renderH = boxH;
        renderW = boxH * natRatio;
      }
      const padY = Math.max(0, (boxH - renderH) / 2);
      img.style.setProperty('object-fit', 'fill', 'important');
      img.style.setProperty('width', `${renderW.toFixed(2)}px`, 'important');
      img.style.setProperty('height', `${renderH.toFixed(2)}px`, 'important');
      if (padY > 0.5 && view && typeof view.getComputedStyle === 'function') {
        const cs = view.getComputedStyle(img);
        const mt = parseFloat(cs.marginTop || '0') || 0;
        const mb = parseFloat(cs.marginBottom || '0') || 0;
        img.style.setProperty('margin-top', `${(mt + padY).toFixed(2)}px`, 'important');
        img.style.setProperty('margin-bottom', `${(mb + padY).toFixed(2)}px`, 'important');
      }
      return;
    }

    const parent = img.parentElement;
    if (!parent) return;
    const boxRect = parent.getBoundingClientRect();
    const imgRect = img.getBoundingClientRect();
    const boxW = parent.clientWidth || parent.offsetWidth || boxRect.width || img.offsetWidth || imgRect.width || 0;
    const boxH = parent.clientHeight || parent.offsetHeight || boxRect.height || img.offsetHeight || imgRect.height || 0;
    if (boxW <= 0 || boxH <= 0) return;

    const boxRatio = boxW / boxH;
    // Skip when ratios already match closely (< 1.5% difference)
    if (Math.abs(natRatio - boxRatio) / boxRatio < 0.015) return;

    const posStr = String(img.style?.objectPosition || '').toLowerCase();
    const yAlign = posStr.includes('top') ? 0 : posStr.includes('bottom') ? 1 : 0.5;
    const xAlign = posStr.includes('left') ? 0 : posStr.includes('right') ? 1 : 0.5;

    let renderW = boxW;
    let renderH = boxH;
    let offsetLeft = 0;
    let offsetTop = 0;

    if (natRatio > boxRatio) {
      // Source image is wider than box -> match height, crop left/right cleanly
      renderH = boxH;
      renderW = boxH * natRatio;
      offsetLeft = (boxW - renderW) * xAlign;
      offsetTop = 0;
    } else {
      // Source image is taller than box -> match width, crop top/bottom cleanly (top-aligned for portraits!)
      renderW = boxW;
      renderH = boxW / natRatio;
      offsetLeft = 0;
      offsetTop = (boxH - renderH) * yAlign;
    }

    const parentPos = parent.style.position;
    if (!parentPos || parentPos === 'static') {
      parent.style.position = 'relative';
    }
    parent.style.overflow = 'hidden';

    img.style.setProperty('object-fit', 'fill', 'important');
    img.style.setProperty('position', 'absolute', 'important');
    img.style.setProperty('left', `${offsetLeft.toFixed(2)}px`, 'important');
    img.style.setProperty('top', `${offsetTop.toFixed(2)}px`, 'important');
    img.style.setProperty('width', `${renderW.toFixed(2)}px`, 'important');
    img.style.setProperty('height', `${renderH.toFixed(2)}px`, 'important');
    img.style.setProperty('max-width', 'none', 'important');
    img.style.setProperty('max-height', 'none', 'important');
    img.style.setProperty('min-width', '0', 'important');
    img.style.setProperty('min-height', '0', 'important');
  });
}

/**
 * Mobile/iOS Native Share & AirPrint Helper:
 * On Mobile/iPhone, attempts native `navigator.share({ files })` so users get iOS Share / AirPrint /
 * Save to Files / Save Image directly instead of a dead Blob preview tab. Falls back cleanly to download.
 */
export async function saveOrShareMobileBlob(blob, filename, mimeType = 'application/pdf', isMobile = false) {
  if (!blob) return false;
  if (isMobile && typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof File !== 'undefined') {
    try {
      const file = new File([blob], filename, { type: mimeType });
      const shareData = { files: [file], title: filename };
      if (typeof navigator.canShare !== 'function' || navigator.canShare(shareData)) {
        await navigator.share(shareData);
        return true;
      }
    } catch (err) {
      if (err?.name === 'AbortError') return true; // User dismissed iOS Share sheet cleanly
      // Fall through to standard download on NotAllowedError or unsupported browser
    }
  }
  triggerBlobDownload(blob, filename, mimeType);
  return true;
}

/**
 * Mobile-only Guard: Strip Edit-Mode dashed outlines, badges & .no-print elements
 * from discrete .admin-a4-page-sheet clones (fixes Mobile Print while Edit Mode is open).
 */
function cleanMobileEditZonesAndNoPrint(clonedEl) {
  if (!clonedEl || typeof clonedEl.querySelectorAll !== 'function') return;
  clonedEl.querySelectorAll('.no-print, .report-edit-zone-badge').forEach(node => node.remove());
  clonedEl.querySelectorAll('.report-edit-zone').forEach(zone => {
    zone.style.setProperty('outline', 'none', 'important');
    zone.style.setProperty('background', 'transparent', 'important');
    zone.style.setProperty('background-color', 'transparent', 'important');
    zone.style.setProperty('box-shadow', 'none', 'important');
    zone.style.setProperty('border-radius', '0px', 'important');
  });
}

/**
 * Mobile-only Canvas 2D Boldness Guard:
 * Single-weight Khmer TTF fonts (Khmer OS Siemreap / Battambang) rely on CSS font-synthesis
 * on screen, which iOS Safari / Mobile WebKit Canvas 2D (html2canvas fillText) often ignores.
 * Applies a subtle 0.35px stroke ONLY to genuinely bold (>= 600) Khmer body spans while
 * strictly protecting Khmer OS Muol Light and regular-weight children from faux-bolding.
 */
function enforceMobileCanvasBoldness(clonedDoc, clonedEl) {
  if (!clonedDoc || !clonedEl || typeof clonedEl.querySelectorAll !== 'function') return;
  const view = clonedDoc.defaultView || (typeof window !== 'undefined' ? window : null);
  if (!view || typeof view.getComputedStyle !== 'function') return;

  const nodes = [clonedEl, ...Array.from(clonedEl.querySelectorAll('*'))];
  for (const el of nodes) {
    if (!el || !el.style) continue;
    const tag = el.tagName;
    if (tag === 'SVG' || tag === 'PATH' || tag === 'POLYGON' || tag === 'IMG' || tag === 'COL' || tag === 'COLGROUP') {
      continue;
    }
    const cs = view.getComputedStyle(el);
    if (!cs) continue;
    const ff = String(cs.fontFamily || '');
    const fwRaw = cs.fontWeight;
    const fw = fwRaw === 'bold' || fwRaw === 'bolder' ? 700 : (parseInt(fwRaw, 10) || 400);
    const isMuolOrTacteing = /muol|moul|tacteing/i.test(ff);
    const isSingleWeightKhmer = /siemreap|battambang/i.test(ff) && !isMuolOrTacteing;

    if (isMuolOrTacteing || fw < 600) {
      // Prevent inherited -webkit-text-stroke from ever thickening Muol Light or normal text
      el.style.setProperty('-webkit-text-stroke', '0px transparent', 'important');
      continue;
    }

    if (isSingleWeightKhmer && fw >= 600) {
      const existingStroke = parseFloat(cs.webkitTextStrokeWidth || '0') || 0;
      if (existingStroke < 0.2) {
        el.style.setProperty('-webkit-text-stroke', '0.35px currentColor', 'important');
      }
      el.style.setProperty('font-synthesis', 'weight style', 'important');
    }
  }
}

/**
 * High-definition PDF Exporter for Khmer Administrative Documents (A4 Standard)
 * Uses jsPDF margin coordinates to guarantee exact Ministry 25mm top margin,
 * 16mm left/right, and 20mm bottom margins regardless of device screen size.
 */
export async function exportElementToPdf(elementOrSelector, filename = 'document.pdf', options = {}) {
  const isMobileMode = Boolean(options?.isMobile);
  const [rangeStart, rangeEnd] = Array.isArray(options?.progressRange)
    ? options.progressRange
    : [0, 1];
  const emitPdfProgress = (localFraction, stageLabel = '') => {
    if (!isFileCaptureActive()) return;
    const clamped = Math.max(0, Math.min(1, Number(localFraction) || 0));
    const mapped = rangeStart + (rangeEnd - rangeStart) * clamped;
    reportFileCaptureProgress(mapped, stageLabel);
  };

  const element = typeof elementOrSelector === 'string'
    ? document.querySelector(elementOrSelector)
    : elementOrSelector;

  if (!element) {
    console.error('Element to export to PDF was not found:', elementOrSelector);
    throw new Error('រកមិនឃើញផ្ទាំងឯកសារសម្រាប់ទាញយកជា PDF ឡើយ');
  }

  emitPdfProgress(0.06, 'រៀបចំឯកសារ PDF');
  await yieldToPaint();
  const { html2canvas, jsPDF } = await loadPdfLibs();

  // Ensure all custom fonts (Moul, Kantumruy Pro, Siemreap) are 100% loaded before rendering
  if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Continue even if font readiness promise rejects
    }
  }

  // Save current scroll position and reset to (0, 0) during capture so html2canvas never offsets by window.scrollY
  const savedScrollX = typeof window !== 'undefined' ? (window.scrollX || window.pageXOffset || 0) : 0;
  const savedScrollY = typeof window !== 'undefined' ? (window.scrollY || window.pageYOffset || 0) : 0;
  if (typeof window !== 'undefined') {
    window.scrollTo(0, 0);
  }

  // Special High-Precision Multi-Page A4 Sheet Exporter (for OfficialAdminReportDocument)
  // Renders each discrete 794x1123 `.admin-a4-page-sheet` onto its own 210x297mm A4 PDF page
  // preserving full-bleed background watermarks, bottom page numbers, and 0% cut-off text.
  const discreteSheets = element.classList?.contains('admin-a4-page-sheet')
    ? [element]
    : Array.from(element.querySelectorAll('.admin-a4-page-sheet'));
  if (discreteSheets.length > 0) {
    const finalFilename = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;

    try {
      // Ensure all watermark/embedded images inside sheets are loaded (with safety timeout so offline/broken URLs never hang)
      const imgs = Array.from(element.querySelectorAll('img'));
      await Promise.all(
        imgs.map(img =>
          img.complete
            ? Promise.resolve()
            : new Promise(resolve => {
                let settled = false;
                const finish = () => {
                  if (settled) return;
                  settled = true;
                  clearTimeout(timer);
                  resolve();
                };
                const timer = setTimeout(finish, 4500);
                img.addEventListener('load', finish, { once: true });
                img.addEventListener('error', finish, { once: true });
              })
        )
      );

      const liveSheetImgDims = collectImageNaturalDims(element);
      const firstIsLetter = discreteSheets[0]?.dataset?.pageFormat === 'letter';
      const firstIsLandscape = discreteSheets[0]?.dataset?.orientation === 'landscape';
      const pdf = new jsPDF({
        unit: 'mm',
        format: firstIsLetter ? 'letter' : 'a4',
        orientation: firstIsLandscape ? 'landscape' : 'portrait'
      });

      emitPdfProgress(0.12, 'កំពុងបង្កើតទំព័រ PDF');
      for (let idx = 0; idx < discreteSheets.length; idx++) {
        const sheet = discreteSheets[idx];
        emitPdfProgress(
          0.12 + (idx / discreteSheets.length) * 0.78,
          `ទំព័រ ${idx + 1}/${discreteSheets.length}`
        );
        await yieldToPaint();
        const isLetter = sheet.dataset?.pageFormat === 'letter';
        const isSheetLandscape = sheet.dataset?.orientation === 'landscape';
        const capW = isLetter ? 816 : isSheetLandscape ? 1123 : 794;
        const capH = isLetter ? 1056 : isSheetLandscape ? 794 : 1123;
        const mmW = isLetter ? 215.9 : isSheetLandscape ? 297 : 210;
        const mmH = isLetter ? 279.4 : isSheetLandscape ? 210 : 297;
        const prevShadow = sheet.style.boxShadow;
        const prevRadius = sheet.style.borderRadius;
        sheet.style.boxShadow = 'none';
        sheet.style.borderRadius = '0px';

        try {
          const canvas = await html2canvas(sheet, {
            scale: 2,
            useCORS: true,
            letterRendering: false,
            logging: false,
            backgroundColor: '#ffffff',
            x: 0,
            y: 0,
            width: capW,
            height: capH,
            windowWidth: Math.max(1200, capW + 80),
            windowHeight: Math.max(1200, capH + 80),
            scrollX: 0,
            scrollY: 0,
            onclone: (clonedDoc, clonedEl) => {
              if (!clonedEl) return;

              if (clonedDoc.documentElement) {
                clonedDoc.documentElement.style.margin = '0';
                clonedDoc.documentElement.style.padding = '0';
                clonedDoc.documentElement.style.overflow = 'visible';
                clonedDoc.documentElement.style.webkitTextSizeAdjust = '100%';
                clonedDoc.documentElement.style.textSizeAdjust = '100%';
              }
              if (clonedDoc.body) {
                clonedDoc.body.style.margin = '0';
                clonedDoc.body.style.padding = '0';
                clonedDoc.body.style.overflow = 'visible';
                clonedDoc.body.style.position = 'static';
                clonedDoc.body.style.width = `${capW}px`;
                clonedDoc.body.style.webkitTextSizeAdjust = '100%';
                clonedDoc.body.style.textSizeAdjust = '100%';
              }

              // Neutralize any mobile ancestor constraints / negative offsets / flex / transforms
              let curr = clonedEl.parentElement;
              while (curr && curr !== clonedDoc.body) {
                curr.style.position = 'static';
                curr.style.left = '0';
                curr.style.top = '0';
                curr.style.transform = 'none';
                curr.style.webkitTransform = 'none';
                curr.style.overflow = 'visible';
                curr.style.maxWidth = 'none';
                curr.style.width = `${capW}px`;
                curr.style.padding = '0';
                curr.style.margin = '0';
                curr.style.zIndex = 'auto';
                curr = curr.parentElement;
              }

              clonedEl.classList.add('pdf-rendering-active');
              clonedEl.style.position = 'fixed';
              clonedEl.style.left = '0px';
              clonedEl.style.top = '0px';
              clonedEl.style.width = `${capW}px`;
              clonedEl.style.minWidth = `${capW}px`;
              clonedEl.style.maxWidth = `${capW}px`;
              clonedEl.style.height = `${capH}px`;
              clonedEl.style.minHeight = `${capH}px`;
              clonedEl.style.maxHeight = `${capH}px`;
              clonedEl.style.transform = 'none';
              clonedEl.style.boxSizing = 'border-box';
              clonedEl.style.margin = '0';
              clonedEl.style.boxShadow = 'none';
              clonedEl.style.borderRadius = '0px';
              clonedEl.style.zIndex = '99999';
              clonedEl.style.webkitTextSizeAdjust = '100%';
              clonedEl.style.textSizeAdjust = '100%';
              // Always strip .no-print buttons/pills & Edit Mode outlines on BOTH PC & Mobile (/mp)
              cleanMobileEditZonesAndNoPrint(clonedEl);
              if (isMobileMode) {
                enforceMobileCanvasBoldness(clonedDoc, clonedEl);
              }
              stripFinanceScreenColorsForExport(clonedEl);
              enforceWysiwygTableHairlines(clonedEl);
              fixObjectFitCoverForHtml2Canvas(clonedEl, liveSheetImgDims);
            }
          });

          if (idx > 0) {
            pdf.addPage(isLetter ? 'letter' : 'a4', isSheetLandscape ? 'landscape' : 'portrait');
          }
          pdf.setPage(idx + 1);
          const jpegQuality = isMobileMode
            ? (discreteSheets.length >= 4 ? 0.92 : 0.95)
            : (discreteSheets.length >= 4 ? 0.82 : 0.9);
          const imgData = canvas.toDataURL('image/jpeg', jpegQuality);
          pdf.addImage(imgData, 'JPEG', 0, 0, mmW, mmH);
          // Release backing store immediately to prevent iOS Safari multi-page canvas OOM
          canvas.width = 0;
          canvas.height = 0;
          emitPdfProgress(
            0.12 + ((idx + 1) / discreteSheets.length) * 0.78,
            `ទំព័រ ${idx + 1}/${discreteSheets.length}`
          );
        } finally {
          sheet.style.boxShadow = prevShadow;
          sheet.style.borderRadius = prevRadius;
        }
      }

      emitPdfProgress(0.96, 'បង្រួមឯកសារ PDF');
      if (isFileCaptureActive()) {
        recordCapturedFile(pdf.output('blob'), finalFilename, 'application/pdf', { silentProgress: true });
        emitPdfProgress(1, 'បង្កើត PDF រួចរាល់');
      } else {
        pdf.save(finalFilename);
      }
      return;
    } catch (err) {
      console.error('Error generating discrete PDF:', err);
      if (isFileCaptureActive()) {
        recordFileCaptureError(err);
      }
      throw err;
    } finally {
      if (typeof window !== 'undefined') {
        window.scrollTo(savedScrollX, savedScrollY);
      }
    }
  }

  const finalFilename = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;

  // Multi-document container support (e.g. ExamApplicationView 'All' mode mixing Landscape + Portrait sheets)
  if (element.dataset?.multiPrintableDocs === 'true' && !options?.appendToPdf) {
    const subDocs = Array.from(element.querySelectorAll('.printable-document'));
    if (subDocs.length > 0) {
      let mergedPdf = null;
      try {
        for (let idx = 0; idx < subDocs.length; idx++) {
          const sliceStart = 0.05 + (idx / subDocs.length) * 0.88;
          const sliceEnd = 0.05 + ((idx + 1) / subDocs.length) * 0.88;
          mergedPdf = await exportElementToPdf(subDocs[idx], finalFilename, {
            ...options,
            appendToPdf: mergedPdf,
            skipSave: true,
            progressRange: [
              rangeStart + (rangeEnd - rangeStart) * sliceStart,
              rangeStart + (rangeEnd - rangeStart) * sliceEnd
            ]
          });
        }
        if (mergedPdf) {
          emitPdfProgress(0.96, 'បង្រួមឯកសារ PDF');
          if (isFileCaptureActive()) {
            recordCapturedFile(mergedPdf.output('blob'), finalFilename, 'application/pdf', { silentProgress: true });
            emitPdfProgress(1, 'បង្កើត PDF រួចរាល់');
          } else {
            mergedPdf.save(finalFilename);
          }
        }
        return mergedPdf;
      } finally {
        if (typeof window !== 'undefined') {
          window.scrollTo(savedScrollX, savedScrollY);
        }
      }
    }
  }

  // 1. Temporarily hide all .no-print elements (e.g. trash cans, action buttons) during PDF generation
  const noPrintElements = Array.from(element.querySelectorAll('.no-print'));
  const originalDisplays = noPrintElements.map(el => el.style.display);
  noPrintElements.forEach(el => {
    el.style.display = 'none';
  });

  // 2. Temporarily apply PDF rendering class so margins are controlled cleanly by jsPDF
  const isLandscape =
    element.dataset?.orientation === 'landscape' ||
    element.classList.contains('printable-document-landscape');
  const targetCapturePx = isLandscape ? 1009 : 703;
  const pageWidthMm = isLandscape ? 297 : 210;
  const pageHeightMm = isLandscape ? 210 : 297;
  const pageOrientation = isLandscape ? 'landscape' : 'portrait';

  element.classList.add('pdf-rendering-active');
  const prevInlinePadding = element.style.padding;
  const prevInlineWidth = element.style.width;
  const prevInlineMaxWidth = element.style.maxWidth;
  const prevInlineMinWidth = element.style.minWidth;
  const prevInlineMinHeight = element.style.minHeight;
  const prevInlineBoxShadow = element.style.boxShadow;
  const prevInlineBoxSizing = element.style.boxSizing;

  element.style.padding = '0px';
  element.style.width = `${targetCapturePx}px`;
  element.style.maxWidth = `${targetCapturePx}px`;
  element.style.minWidth = `${targetCapturePx}px`;
  element.style.boxSizing = 'border-box';
  element.style.boxShadow = 'none';

  // Test single-page-fit layout first and measure exact height vs A4 printable ratio
  const isSpaciousSinglePage = element.dataset?.spaciousSinglePage === 'true';
  const preserveNaturalLayout = element.dataset?.pdfPreserveLayout === 'true';
  const elemWidth = element.offsetWidth || targetCapturePx;
  let isSinglePageCandidate = false;
  let mobileFitsNaturally = false;

  if ((isMobileMode || preserveNaturalLayout) && !isSpaciousSinglePage) {
    // WYSIWYG Guard (Mobile + opt-in new modules via data-pdf-preserve-layout="true", Rule 18 safe):
    // If the document already fits on 1 A4 sheet at exact screen padding (14mm/12mm Portrait, 15mm Landscape),
    // preserve exact screen row spacing & signature placement 1:1 without squeezing cells!
    const naturalHeight = element.scrollHeight || element.offsetHeight || 0;
    const maxNaturalSinglePagePx = isLandscape
      ? Math.floor(elemWidth * (180 / 267)) - 8
      : Math.floor(elemWidth * (269 / 186)) - 12;

    if (naturalHeight <= maxNaturalSinglePagePx) {
      mobileFitsNaturally = true;
      isSinglePageCandidate = false;
    } else {
      element.classList.add('pdf-single-page-fit');
      element.classList.add('mobile-single-page-fit');
      const fitHeight = element.scrollHeight || element.offsetHeight || 0;
      const maxSinglePagePx = isLandscape
        ? Math.floor(elemWidth * (180 / 267)) - 8
        : Math.floor(elemWidth * (273 / 186)) - 12;
      isSinglePageCandidate = fitHeight <= maxSinglePagePx;
      if (!isSinglePageCandidate) {
        element.classList.remove('pdf-single-page-fit');
        element.classList.remove('mobile-single-page-fit');
      }
    }
  } else {
    if (!isSpaciousSinglePage) {
      element.classList.add('pdf-single-page-fit');
      element.classList.add('mobile-single-page-fit');
    }
    const fitHeight = element.scrollHeight || element.offsetHeight || 0;
    const maxSinglePagePx = isLandscape
      ? Math.floor(elemWidth * (180 / 267)) - 8
      : Math.floor(elemWidth * (273 / 186)) - 12;

    // Case A: Real measured height fits within 1 A4 page -> 1 single A4 sheet (prevents lonely signature on Page 2)
    // Case B: Exceeds 1 A4 page height -> restore normal spacing and split into 2+ A4 sheets
    isSinglePageCandidate = !isSpaciousSinglePage && fitHeight <= maxSinglePagePx;
    if (!isSinglePageCandidate) {
      element.classList.remove('pdf-single-page-fit');
      element.classList.remove('mobile-single-page-fit');
    }
  }

  const pdfMargins = isLandscape
    ? [15, 15, 15, 15] // 15mm margins on A4 Landscape (297x210mm -> 267x180mm printable = exact 1:1 with 1009px)
    : isSpaciousSinglePage || mobileFitsNaturally
      ? [14, 12, 14, 12]
      : isSinglePageCandidate
        ? [12, 12, 12, 12] // 12mm left/right = 186mm printable width = exact 1:1 with 703px element
        : [14, 12, 14, 12]; // Generous top/bottom margins for multi-page documents while preserving 186mm width

  let masterCanvas = null;
  try {
    // Ensure all images inside element are loaded before capture (with timeout guard)
    const imgs = Array.from(element.querySelectorAll('img'));
    await Promise.all(
      imgs.map(img =>
        img.complete
          ? Promise.resolve()
          : new Promise(resolve => {
              let settled = false;
              const finish = () => {
                if (settled) return;
                settled = true;
                clearTimeout(timer);
                resolve();
              };
              const timer = setTimeout(finish, 4500);
              img.addEventListener('load', finish, { once: true });
              img.addEventListener('error', finish, { once: true });
            })
      )
    );

    // Measure fallback coordinates from live DOM in case onclone is bypassed
    const fallbackRect = element.getBoundingClientRect();
    const fallbackDomWidth = Math.round(fallbackRect.width) || targetCapturePx;
    const fallbackDomHeight = Math.ceil(element.scrollHeight || fallbackRect.height || 1);

    const liveElemImgDims = collectImageNaturalDims(element);
    let clonedMetrics = null;

    emitPdfProgress(0.18, 'កំពុងគូរទំព័រ PDF');
    await yieldToPaint();

    masterCanvas = await html2canvas(element, {
      scale: 2,
      useCORS: true,
      letterRendering: false,
      logging: false,
      backgroundColor: '#ffffff',
      ...(isMobileMode
        ? { windowWidth: 1200, windowHeight: 1200, scrollX: 0, scrollY: 0 }
        : isLandscape
          ? { windowWidth: Math.max((typeof window !== 'undefined' && window.innerWidth) || 1200, targetCapturePx + 120) }
          : {}),
      onclone: (clonedDoc, clonedEl) => {
        if (!clonedEl) return;

        if (isMobileMode) {
          if (clonedDoc.documentElement) {
            clonedDoc.documentElement.style.margin = '0';
            clonedDoc.documentElement.style.padding = '0';
            clonedDoc.documentElement.style.overflow = 'visible';
            clonedDoc.documentElement.style.webkitTextSizeAdjust = '100%';
            clonedDoc.documentElement.style.textSizeAdjust = '100%';
          }
          if (clonedDoc.body) {
            clonedDoc.body.style.margin = '0';
            clonedDoc.body.style.padding = '0';
            clonedDoc.body.style.overflow = 'visible';
            clonedDoc.body.style.position = 'static';
            clonedDoc.body.style.width = `${targetCapturePx}px`;
            clonedDoc.body.style.webkitTextSizeAdjust = '100%';
            clonedDoc.body.style.textSizeAdjust = '100%';
          }
        }

        // 1. Neutralize any ancestor CSS transforms/clipping (e.g. A4SheetScaler on mobile/narrow viewports or offscreen containers)
        cleanMobileEditZonesAndNoPrint(clonedEl);
        stripFinanceScreenColorsForExport(clonedEl);
        enforceWysiwygTableHairlines(clonedEl);
        fixObjectFitCoverForHtml2Canvas(clonedEl, liveElemImgDims);
        let curr = clonedEl.parentElement;
        while (curr && curr !== clonedDoc.body && curr !== clonedDoc.documentElement) {
          if (isMobileMode) {
            curr.style.position = 'static';
            curr.style.left = '0';
            curr.style.top = '0';
            curr.style.zIndex = 'auto';
          }
          curr.style.transform = 'none';
          curr.style.webkitTransform = 'none';
          curr.style.overflow = 'visible';
          curr.style.height = 'auto';
          curr.style.maxHeight = 'none';
          curr.style.width = 'auto';
          curr.style.maxWidth = 'none';
          curr.style.minWidth = '0';
          curr = curr.parentElement;
        }
        if (isMobileMode) {
          enforceMobileCanvasBoldness(clonedDoc, clonedEl);
        }

        const rootRect = clonedEl.getBoundingClientRect();
        const domW = rootRect.width || targetCapturePx;
        const domH = Math.max(rootRect.height, clonedEl.scrollHeight || 0, 1);

        // 2. Measure every .official-grid table's exact bounding box inside html2canvas's clone
        const tables = Array.from(clonedEl.querySelectorAll('table.official-grid')).map(tbl => {
          const r = tbl.getBoundingClientRect();
          return {
            top: Math.max(0, r.top - rootRect.top),
            bottom: Math.max(0, r.bottom - rootRect.top),
            left: Math.max(0, r.left - rootRect.left),
            right: Math.min(domW, r.right - rootRect.left),
            isJoinedBelow: tbl.classList.contains('official-grid-joined-below')
          };
        });

        // 3. Measure every atomic block that must NEVER be sliced horizontally across pages:
        //    - Every data table row (tr) — excluding outer PrintMarginFrame wrapper rows
        //    - Every .signature-block & .avoid-break container
        //    - Every direct child block of .printable-document (or unwrapped .print-margin-cell) that does not contain a table
        const contentRoot =
          clonedEl.querySelector(':scope > table.print-margin-frame > tbody > tr > td.print-margin-cell') ||
          clonedEl;
        const rawNodes = [
          ...Array.from(clonedEl.querySelectorAll('tr')).filter(
            tr => !tr.closest('table')?.classList.contains('print-margin-frame')
          ),
          ...Array.from(clonedEl.querySelectorAll('.signature-block, .avoid-break')),
          ...Array.from(contentRoot.children).filter(
            ch => !ch.classList.contains('no-print') && !ch.querySelector('table') && ch.tagName !== 'TABLE'
          )
        ];

        const uniqueNodes = Array.from(new Set(rawNodes));
        const blocks = uniqueNodes
          .map(node => {
            const r = node.getBoundingClientRect();
            return {
              top: Math.max(0, r.top - rootRect.top),
              bottom: Math.max(0, r.bottom - rootRect.top),
              isRow: node.tagName === 'TR'
            };
          })
          .filter(b => b.bottom - b.top > 2)
          .sort((a, b) => a.top - b.top);

        clonedMetrics = {
          domW,
          domH,
          tables,
          blocks
        };
      }
    });

    emitPdfProgress(0.68, 'រៀបចំទំព័រ PDF');
    await yieldToPaint();

    const totalDomWidth = clonedMetrics?.domW || fallbackDomWidth;
    const totalDomHeight = clonedMetrics?.domH || fallbackDomHeight;
    const scaleX = masterCanvas.width / totalDomWidth;
    const scaleY = masterCanvas.height / totalDomHeight;

    const [marginTopMm, marginLeftMm, marginBottomMm, marginRightMm] = pdfMargins;
    const printableWidthMm = pageWidthMm - marginLeftMm - marginRightMm;
    const printableHeightMm = pageHeightMm - marginTopMm - marginBottomMm;
    const maxPageCanvasH = Math.floor(masterCanvas.width * (printableHeightMm / printableWidthMm));

    const canvasTables = (clonedMetrics?.tables || []).map(t => ({
      topY: Math.round(t.top * scaleY),
      bottomY: Math.round(t.bottom * scaleY),
      leftX: Math.max(0, Math.round(t.left * scaleX)),
      rightX: Math.min(masterCanvas.width, Math.round(t.right * scaleX)),
      isJoinedBelow: Boolean(t.isJoinedBelow)
    }));

    const canvasBlocks = (clonedMetrics?.blocks || [])
      .map(b => ({
        topY: Math.round(b.top * scaleY),
        bottomY: Math.round(b.bottom * scaleY),
        isRow: b.isRow
      }))
      .sort((a, b) => a.topY - b.topY);

    const masterCtx = masterCanvas.getContext('2d');

    // Helper: Snap a candidate cut Y on masterCanvas to the exact horizontal table border or pure-white gap
    const snapCutYOnCanvas = (candidateY, minSafeY, maxSafeY, activeTable) => {
      const searchStart = Math.max(minSafeY, Math.floor(candidateY - 12));
      const searchEnd = Math.min(maxSafeY, Math.ceil(candidateY + 6));
      if (searchEnd <= searchStart) return Math.round(candidateY);

      const xLeft = activeTable ? Math.max(0, activeTable.leftX + 4) : 0;
      const xRight = activeTable ? Math.min(masterCanvas.width, activeTable.rightX - 4) : masterCanvas.width;
      const spanW = Math.max(1, xRight - xLeft);
      const bandH = searchEnd - searchStart + 1;

      let imgData;
      try {
        imgData = masterCtx.getImageData(xLeft, searchStart, spanW, bandH).data;
      } catch {
        return Math.round(candidateY);
      }

      let bestBorderY = null;
      let bestBorderDist = Infinity;
      let bestWhiteY = null;
      let bestWhiteRatio = Infinity;
      let bestWhiteDist = Infinity;

      for (let offset = 0; offset < bandH; offset++) {
        const y = searchStart + offset;
        const rowBase = offset * spanW * 4;
        let nonWhiteCount = 0;
        for (let x = 0; x < spanW; x++) {
          const idx = rowBase + x * 4;
          const r = imgData[idx];
          const g = imgData[idx + 1];
          const b = imgData[idx + 2];
          if (r < 240 || g < 240 || b < 240) {
            nonWhiteCount++;
          }
        }
        const ratio = nonWhiteCount / spanW;
        const dist = Math.abs(y - candidateY);

        // Horizontal table border line spans > 60% of the table width
        if (activeTable && ratio >= 0.6) {
          if (dist < bestBorderDist) {
            bestBorderDist = dist;
            bestBorderY = y;
          }
        }

        // Pure padding / white gap (only vertical borders < 2.5% of width)
        if (ratio < bestWhiteRatio - 0.002 || (Math.abs(ratio - bestWhiteRatio) <= 0.002 && dist < bestWhiteDist)) {
          bestWhiteRatio = ratio;
          bestWhiteDist = dist;
          bestWhiteY = y;
        }
      }

      if (activeTable && bestBorderY !== null) {
        return bestBorderY;
      }
      if (bestWhiteY !== null && bestWhiteRatio < 0.03) {
        return bestWhiteY;
      }
      return Math.round(candidateY);
    };

    const findContainingTable = (y) =>
      canvasTables.find(t => y > t.topY + 6 && y < t.bottomY - 6) || null;

    // Build page slices in exact masterCanvas Y coordinates
    const slices = [];
    if (masterCanvas.height <= maxPageCanvasH + 8) {
      slices.push({ startCanvasY: 0, endCanvasY: masterCanvas.height });
    } else {
      let curY = 0;
      while (curY < masterCanvas.height - 4) {
        const maxEndY = curY + maxPageCanvasH;
        if (maxEndY >= masterCanvas.height - 4) {
          slices.push({ startCanvasY: curY, endCanvasY: masterCanvas.height });
          break;
        }

        // Find the earliest atomic block that starts on this page and overflows past maxEndY
        let cutY = maxEndY;
        for (const blk of canvasBlocks) {
          if (blk.topY > curY + 40 && blk.topY <= maxEndY && blk.bottomY > maxEndY) {
            cutY = blk.topY;
            break;
          }
        }

        const activeTbl = findContainingTable(cutY);
        const snappedCutY = snapCutYOnCanvas(cutY, curY + 40, maxEndY, activeTbl);

        slices.push({
          startCanvasY: curY,
          endCanvasY: snappedCutY
        });

        curY = Math.max(curY + 1, snappedCutY);
      }
    }

    const existingPdf = options?.appendToPdf || null;
    const pdf = existingPdf || new jsPDF({
      unit: 'mm',
      format: 'a4',
      orientation: pageOrientation
    });

    for (let i = 0; i < slices.length; i++) {
      const { startCanvasY, endCanvasY } = slices[i];
      const srcY = Math.max(0, startCanvasY);
      const srcH = Math.min(masterCanvas.height - srcY, Math.max(1, endCanvasY - startCanvasY));

      const pageCanvas = document.createElement('canvas');
      pageCanvas.width = masterCanvas.width;
      pageCanvas.height = srcH;
      const ctx = pageCanvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
      ctx.drawImage(
        masterCanvas,
        0,
        srcY,
        masterCanvas.width,
        srcH,
        0,
        0,
        masterCanvas.width,
        srcH
      );

      // Auto-close top horizontal table border when a page starts inside a split table OR right at the top of a joined-below table (e.g. ចំណាយ pushed to Page 2)
      const seamHeightPx = isMobileMode ? 1 : 2;
      const topSplitTable =
        findContainingTable(srcY) ||
        canvasTables.find(t => t.isJoinedBelow && Math.abs(srcY - t.topY) <= 10) ||
        null;
      if (i > 0 && topSplitTable) {
        ctx.fillStyle = '#4b5563';
        ctx.fillRect(
          topSplitTable.leftX,
          0,
          Math.max(1, topSplitTable.rightX - topSplitTable.leftX),
          seamHeightPx
        );
      }

      // Auto-close bottom horizontal table border when a page ends inside a split table (e.g. Page 1, Page 2)
      const bottomSplitTable = findContainingTable(srcY + srcH);
      if (i < slices.length - 1 && bottomSplitTable) {
        ctx.fillStyle = '#4b5563';
        ctx.fillRect(
          bottomSplitTable.leftX,
          Math.max(0, srcH - seamHeightPx),
          Math.max(1, bottomSplitTable.rightX - bottomSplitTable.leftX),
          seamHeightPx
        );
      }

      if (i > 0 || existingPdf) {
        pdf.addPage('a4', pageOrientation);
      }
      pdf.setPage(pdf.getNumberOfPages());
      const sliceHeightMm = (srcH / masterCanvas.width) * printableWidthMm;
      const imgData = pageCanvas.toDataURL('image/jpeg', isMobileMode ? 0.95 : 0.92);
      pdf.addImage(imgData, 'JPEG', marginLeftMm, marginTopMm, printableWidthMm, sliceHeightMm);
      // Free per-page canvas backing store immediately (prevents iOS Safari memory spikes)
      pageCanvas.width = 0;
      pageCanvas.height = 0;
      emitPdfProgress(0.68 + ((i + 1) / slices.length) * 0.26, `ទំព័រ ${i + 1}/${slices.length}`);
    }

    if (options?.skipSave) {
      return pdf;
    }

    emitPdfProgress(0.96, 'បង្រួមឯកសារ PDF');
    if (isFileCaptureActive()) {
      recordCapturedFile(pdf.output('blob'), finalFilename, 'application/pdf', { silentProgress: true });
      emitPdfProgress(1, 'បង្កើត PDF រួចរាល់');
    } else {
      pdf.save(finalFilename);
    }
    return pdf;
  } catch (err) {
    console.error('Error generating PDF:', err);
    if (isFileCaptureActive()) {
      recordFileCaptureError(err);
    }
    throw err;
  } finally {
    if (masterCanvas) {
      masterCanvas.width = 0;
      masterCanvas.height = 0;
    }
    if (typeof window !== 'undefined') {
      window.scrollTo(savedScrollX, savedScrollY);
    }
    // 3. Always restore element styles and .no-print elements back onto the live screen
    element.classList.remove('pdf-rendering-active');
    element.classList.remove('pdf-single-page-fit');
    element.classList.remove('mobile-single-page-fit');
    element.style.padding = prevInlinePadding;
    element.style.width = prevInlineWidth;
    element.style.maxWidth = prevInlineMaxWidth;
    element.style.minWidth = prevInlineMinWidth;
    element.style.minHeight = prevInlineMinHeight;
    element.style.boxShadow = prevInlineBoxShadow;
    element.style.boxSizing = prevInlineBoxSizing;

    noPrintElements.forEach((el, idx) => {
      el.style.display = originalDisplays[idx] !== undefined ? originalDisplays[idx] : '';
    });
  }
}

/**
 * Sequentially export two official A4 elements into two distinct PDF files
 * (File 1: Full Detailed Finance Report, File 2: Official Summary Finance Report)
 */
export async function exportDualElementsToPdf(
  firstElementOrSelector,
  firstFilename,
  secondElementOrSelector,
  secondFilename,
  options = {}
) {
  await exportElementToPdf(firstElementOrSelector, firstFilename, { ...options, progressRange: [0, 0.5] });
  if (!isFileCaptureActive()) {
    await new Promise(resolve => setTimeout(resolve, 400));
  }
  await exportElementToPdf(secondElementOrSelector, secondFilename, { ...options, progressRange: [0.5, 1] });
}
