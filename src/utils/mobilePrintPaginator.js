/**
 * Unified PC & Mobile Synchronous Discrete Print Paginator (Print === PDF Guard)
 *
 * Guarantees that clicking `🖨️ Print` (or pressing Ctrl+P) on BOTH PC and Mobile (/mp)
 * produces the EXACT same page breaks, row counts per page (e.g. Rows 1..25 on Page 1,
 * Row 26+ directly at the top of Page 2 without repeating <thead>), single-page-fit behavior
 * (<= 16 rows), and 0.55px single-edge hairline borders as `Download PDF` (`pdfExporter.js`).
 *
 * Runs 100% synchronously (< 5ms, zero async/await) so iOS Safari / Telegram WKWebView
 * preserves transient user-gesture activation for `window.print()`.
 */

const STAGE_ID = 'agy-unified-print-stage';
const BODY_STAGE_CLASS = 'has-unified-print-stage';
let lastStageBuiltAt = 0;

function isIOSDevice() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

function stripDuplicateIds(root) {
  if (!root) return;
  if (root.removeAttribute) {
    root.removeAttribute('id');
  }
  if (root.querySelectorAll) {
    root.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
  }
}

function removeNoPrintNodes(root) {
  if (!root || !root.querySelectorAll) return;
  root.querySelectorAll('.no-print, datalist, script, style').forEach(el => el.remove());
}

function getBlockMetrics(el) {
  if (!el || typeof window === 'undefined') return { height: 0, mt: 0, mb: 0 };
  const rect = el.getBoundingClientRect();
  const cs = window.getComputedStyle(el);
  const mt = Math.max(0, parseFloat(cs.marginTop) || 0);
  const mb = Math.max(0, parseFloat(cs.marginBottom) || 0);
  return { height: Math.max(0, rect.height), mt, mb };
}

function measureTableColumnPercentages(tableEl) {
  if (!tableEl) return null;
  const tableW = tableEl.getBoundingClientRect().width;
  if (!tableW || tableW <= 0) return null;

  // Compact multi-column tables (exclusively used by the 7 new admin modules) frequently use
  // 2-row / 3-row merged <thead> headers with rowSpan + colSpan where sub-header rows have FEWER
  // <th> cells than the full table column count (e.g. 4 sub-cells on a 12-col table, 10 on a 21-col table).
  // Require candidate rows to match the true full column count so sub-header rows NEVER corrupt <colgroup>.
  if (tableEl.classList.contains('official-grid-compact')) {
    const visibleCols = Array.from(tableEl.querySelectorAll(':scope > colgroup > col')).filter(
      c => !c.classList.contains('no-print')
    );
    const computeExpectedCols = () => {
      if (visibleCols.length > 1) return visibleCols.length;
      const allTrs = [
        ...Array.from(tableEl.querySelectorAll(':scope > thead > tr')),
        ...Array.from(tableEl.querySelectorAll(':scope > tbody > tr'))
      ];
      let maxCount = 0;
      const spanCarry = [];
      allTrs.forEach(tr => {
        let count = 0;
        let colCursor = 0;
        const cells = Array.from(tr.children).filter(
          c => (c.tagName === 'TH' || c.tagName === 'TD') && !c.classList.contains('no-print')
        );
        const advanceOccupied = () => {
          while ((spanCarry[colCursor] || 0) > 0) {
            spanCarry[colCursor] -= 1;
            colCursor += 1;
            count += 1;
          }
        };
        cells.forEach(cell => {
          advanceOccupied();
          const cs = Math.max(1, cell.colSpan || 1);
          const rs = Math.max(1, cell.rowSpan || 1);
          for (let k = 0; k < cs; k++) {
            if (rs > 1) spanCarry[colCursor] = (spanCarry[colCursor] || 0) + (rs - 1);
            colCursor += 1;
            count += 1;
          }
        });
        advanceOccupied();
        if (count > maxCount) maxCount = count;
      });
      return maxCount;
    };

    const expectedCols = computeExpectedCols();
    const candidateRows = [
      ...Array.from(tableEl.querySelectorAll(':scope > tbody > tr')),
      ...Array.from(tableEl.querySelectorAll(':scope > thead > tr'))
    ];
    for (const row of candidateRows) {
      const cells = Array.from(row.children).filter(
        c => (c.tagName === 'TH' || c.tagName === 'TD') && !c.classList.contains('no-print')
      );
      if (
        cells.length > 1 &&
        (expectedCols <= 1 || cells.length === expectedCols) &&
        cells.every(c => (c.colSpan || 1) === 1)
      ) {
        const widths = cells.map(c => c.getBoundingClientRect().width);
        const sumW = widths.reduce((acc, w) => acc + w, 0);
        if (sumW > 0) {
          return widths.map(w => `${((w / sumW) * 100).toFixed(3)}%`);
        }
      }
    }
    // Fallback to source <colgroup> (after .no-print col removal) rather than a truncated sub-header row
    return null;
  }

  // Legacy path (untouched for Protected Legacy Modules)
  // Prefer the header row with individual column cells (no colSpan > 1)
  const candidateRows = [
    ...Array.from(tableEl.querySelectorAll(':scope > thead > tr')),
    ...Array.from(tableEl.querySelectorAll(':scope > tbody > tr'))
  ];

  for (const row of candidateRows) {
    const cells = Array.from(row.children).filter(
      c => (c.tagName === 'TH' || c.tagName === 'TD') && !c.classList.contains('no-print')
    );
    if (cells.length > 1 && cells.every(c => (c.colSpan || 1) === 1)) {
      const widths = cells.map(c => c.getBoundingClientRect().width);
      const sumW = widths.reduce((acc, w) => acc + w, 0);
      if (sumW > 0) {
        return widths.map(w => `${((w / sumW) * 100).toFixed(3)}%`);
      }
    }
  }
  return null;
}

function enforceChunkTableHairlines(
  tableEl,
  { hasTopBorder = true, isMobileSource = false, isIOS = false } = {}
) {
  if (!tableEl) return;

  // PC path: single-edge 0.55px hairlines with transparent table/row/cell backgrounds (/LEARN)
  // so opaque white cell fills never overpaint adjacent borders in Chrome Print Preview (~50% zoom)
  // or Microsoft Print to PDF / Windows raster print drivers.
  if (!isMobileSource) {
    tableEl.style.setProperty('border-collapse', 'separate', 'important');
    tableEl.style.setProperty('border-spacing', '0', 'important');
    tableEl.style.setProperty('background', 'transparent', 'important');
    tableEl.style.setProperty('background-color', 'transparent', 'important');
    tableEl.style.setProperty('border-top', hasTopBorder ? '0.55px solid #4b5563' : 'none', 'important');
    tableEl.style.setProperty('border-left', '0.55px solid #4b5563', 'important');
    tableEl.style.setProperty('border-right', 'none', 'important');
    tableEl.style.setProperty('border-bottom', 'none', 'important');

    tableEl.querySelectorAll('thead, tbody, tfoot, tr').forEach(node => {
      node.style.setProperty('background', 'transparent', 'important');
      node.style.setProperty('background-color', 'transparent', 'important');
    });

    tableEl.querySelectorAll('th, td').forEach(cell => {
      cell.style.setProperty('background', 'transparent', 'important');
      cell.style.setProperty('background-color', 'transparent', 'important');
      cell.style.setProperty('border-top', 'none', 'important');
      cell.style.setProperty('border-left', 'none', 'important');
      cell.style.setProperty('border-right', '0.55px solid #4b5563', 'important');
      cell.style.setProperty('border-bottom', '0.55px solid #4b5563', 'important');
    });
    return;
  }

  // Mobile path (iOS AirPrint / Android): place single-edge top & left borders directly on first-row
  // and first-column cells with transparent cell backgrounds so WebKit CoreGraphics never occludes or
  // sub-pixel clips outer <table> borders (0.75px * 0.73 AirPrint shrink = 0.55pt visual hairline).
  const borderCss = isIOS ? '0.75px solid #4b5563' : '0.65px solid #4b5563';
  tableEl.style.setProperty('border-collapse', 'separate', 'important');
  tableEl.style.setProperty('border-spacing', '0', 'important');
  tableEl.style.setProperty('background', 'transparent', 'important');
  tableEl.style.setProperty('background-color', 'transparent', 'important');
  tableEl.style.setProperty('border', 'none', 'important');
  tableEl.style.setProperty('border-top', 'none', 'important');
  tableEl.style.setProperty('border-left', 'none', 'important');
  tableEl.style.setProperty('border-right', 'none', 'important');
  tableEl.style.setProperty('border-bottom', 'none', 'important');

  tableEl.querySelectorAll('thead, tbody, tfoot').forEach(sec => {
    sec.style.setProperty('background', 'transparent', 'important');
    sec.style.setProperty('background-color', 'transparent', 'important');
  });

  const allRows = [
    ...Array.from(tableEl.querySelectorAll(':scope > thead > tr')),
    ...Array.from(tableEl.querySelectorAll(':scope > tbody > tr'))
  ];
  let activeLeftRowSpan = 0;

  allRows.forEach((row, rIdx) => {
    row.style.setProperty('background', 'transparent', 'important');
    row.style.setProperty('background-color', 'transparent', 'important');
    const cells = Array.from(row.children).filter(
      c => c.tagName === 'TH' || c.tagName === 'TD'
    );
    const isTopRow = rIdx === 0;
    const rowHasOwnLeftCell = activeLeftRowSpan <= 0;
    if (activeLeftRowSpan > 0) {
      activeLeftRowSpan -= 1;
    } else if (cells[0]) {
      activeLeftRowSpan = Math.max(0, (cells[0].rowSpan || 1) - 1);
    }

    cells.forEach((cell, cIdx) => {
      const needTop = isTopRow && hasTopBorder;
      const needLeft = cIdx === 0 && rowHasOwnLeftCell;
      cell.style.setProperty('background', 'transparent', 'important');
      cell.style.setProperty('background-color', 'transparent', 'important');
      cell.style.setProperty('border-top', needTop ? borderCss : 'none', 'important');
      cell.style.setProperty('border-left', needLeft ? borderCss : 'none', 'important');
      cell.style.setProperty('border-right', borderCss, 'important');
      cell.style.setProperty('border-bottom', borderCss, 'important');
    });
  });
}

function buildTableChunk(
  sourceTable,
  tbodyRowsSlice,
  {
    includeThead = true,
    colPercentages = null,
    hasTopBorder = true,
    marginBottomPx = 0,
    isMobileSource = false,
    isIOS = false
  } = {}
) {
  const chunkTable = sourceTable.cloneNode(false);
  stripDuplicateIds(chunkTable);
  chunkTable.classList.remove('official-grid-joined-below');
  chunkTable.style.marginTop = '0px';
  chunkTable.style.marginBottom = marginBottomPx > 0 ? `${marginBottomPx}px` : '0px';
  chunkTable.style.width = '100%';

  if (Array.isArray(colPercentages) && colPercentages.length > 0) {
    chunkTable.style.tableLayout = 'fixed';
    const colgroup = document.createElement('colgroup');
    colPercentages.forEach(pct => {
      const col = document.createElement('col');
      col.style.width = pct;
      colgroup.appendChild(col);
    });
    chunkTable.appendChild(colgroup);
  } else {
    const existingColgroup = sourceTable.querySelector(':scope > colgroup');
    if (existingColgroup) {
      const clonedColgroup = existingColgroup.cloneNode(true);
      removeNoPrintNodes(clonedColgroup);
      chunkTable.appendChild(clonedColgroup);
    }
  }

  if (includeThead) {
    const thead = sourceTable.querySelector(':scope > thead');
    if (thead) {
      const clonedThead = thead.cloneNode(true);
      stripDuplicateIds(clonedThead);
      removeNoPrintNodes(clonedThead);
      chunkTable.appendChild(clonedThead);
    }
  }

  const tbody = document.createElement('tbody');
  tbodyRowsSlice.forEach(row => {
    const clonedRow = row.cloneNode(true);
    stripDuplicateIds(clonedRow);
    removeNoPrintNodes(clonedRow);
    tbody.appendChild(clonedRow);
  });
  chunkTable.appendChild(tbody);

  enforceChunkTableHairlines(chunkTable, { hasTopBorder, isMobileSource, isIOS });
  return chunkTable;
}

function findActivePrintableDocument() {
  if (typeof document === 'undefined') return { doc: null, isMobileSource: false };

  // 1. Check active Mobile offscreen print container first (.offscreen-print-container)
  const offscreenContainers = Array.from(document.querySelectorAll('.offscreen-print-container')).filter(
    el => el && !el.classList.contains('no-print') && !el.closest('.no-print')
  );
  for (const container of offscreenContainers) {
    const doc = container.querySelector('.printable-document');
    if (doc && !doc.classList.contains('no-print')) {
      return { doc, isMobileSource: true };
    }
  }

  // 2. Check PC analytics offscreen print container (.pc-offscreen-print-container) -> strictly PC source
  const pcOffscreenContainers = Array.from(document.querySelectorAll('.pc-offscreen-print-container')).filter(
    el => el && !el.classList.contains('no-print') && !el.closest('.no-print')
  );
  for (const container of pcOffscreenContainers) {
    const doc = container.querySelector('.printable-document');
    if (doc && !doc.classList.contains('no-print')) {
      return { doc, isMobileSource: false };
    }
  }

  // 3. Check visible multi-doc container ([data-multi-printable-docs="true"]) or single .printable-document inside .monastic-app
  const pcDocs = Array.from(document.querySelectorAll('.monastic-app .printable-document')).filter(el => {
    if (!el || el.classList.contains('no-print')) return false;
    if (el.closest('.no-print') || el.closest('.admin-a4-measure-probe') || el.closest(`#${STAGE_ID}`)) {
      return false;
    }
    return el.offsetParent !== null || el.getClientRects().length > 0;
  });

  const multiContainer = pcDocs[0]?.closest('[data-multi-printable-docs="true"]');
  if (multiContainer) {
    const multiDocs = pcDocs.filter(el => multiContainer.contains(el));
    if (multiDocs.length > 1) {
      return { doc: multiDocs[0], docs: multiDocs, isMobileSource: false };
    }
  }

  return { doc: pcDocs[0] || null, docs: pcDocs[0] ? [pcDocs[0]] : [], isMobileSource: false };
}

export function clearMobilePaginatedPrintStage() {
  if (typeof document === 'undefined') return;
  const existing = document.getElementById(STAGE_ID);
  if (existing) {
    existing.remove();
  }
  if (document.body) {
    document.body.classList.remove(BODY_STAGE_CLASS);
  }
  lastStageBuiltAt = 0;
}

export function syncMobilePaginatedPrintStage() {
  if (typeof document === 'undefined' || typeof window === 'undefined') return false;

  // Guard against double-invocation when handlePrint() builds the stage right before window.print()
  // enters @media print and fires `beforeprint`: preserve the freshly built stage instead of
  // scanning a hidden `.monastic-app` and accidentally deleting `#agy-unified-print-stage`.
  const existingStage = document.getElementById(STAGE_ID);
  if (
    existingStage &&
    existingStage.children.length > 0 &&
    document.body?.classList.contains(BODY_STAGE_CLASS) &&
    Date.now() - lastStageBuiltAt < 1500
  ) {
    return true;
  }

  // Always clear any stale print stage BEFORE querying `.monastic-app` so live documents
  // remain visible (never hidden by `body.has-unified-print-stage`) during Ctrl+P / AirPrint scans.
  clearMobilePaginatedPrintStage();

  const isIOS = isIOSDevice();

  // If the current view uses discrete .admin-a4-page-sheet (Admin / Ministry / School History / Welcome Speech):
  // - On PC & Android, native @page { size: A4; margin: 0 } prints each 794x1123 sheet 1:1.
  // - On iOS AirPrint (US Letter ~1.30 ratio), stage the sheets at 890px width (48px side padding around 794px)
  //   so AirPrint's uniform shrink-to-fit yields 1156px > 1123px vertical height (1 sheet = 1 page, 0 spillover)
  //   and harden table hairlines for WebKit CoreGraphics.
  const activeAdminSheets = Array.from(document.querySelectorAll('.admin-a4-page-sheet')).filter(el => {
    if (!el || el.closest('.no-print') || el.closest('.admin-a4-measure-probe') || el.closest(`#${STAGE_ID}`)) {
      return false;
    }
    if (el.closest('.offscreen-print-container')) return true;
    return el.offsetParent !== null || el.getClientRects().length > 0;
  });
  if (activeAdminSheets.length > 0) {
    if (!isIOS) {
      clearMobilePaginatedPrintStage();
      return false;
    }
    clearMobilePaginatedPrintStage();
    const stage = document.createElement('div');
    stage.id = STAGE_ID;
    stage.setAttribute('aria-hidden', 'true');
    const isLandscapeDiscrete = activeAdminSheets.some(el => el.dataset?.orientation === 'landscape');
    stage.className = `agy-unified-print-stage ${isLandscapeDiscrete ? 'is-landscape-stage' : 'is-portrait-stage'} is-ios-stage is-discrete-stage is-mobile-source`;

    activeAdminSheets.forEach(sheetEl => {
      const pageWrap = document.createElement('div');
      pageWrap.className = 'agy-ios-discrete-sheet-wrap';
      const clonedSheet = sheetEl.cloneNode(true);
      stripDuplicateIds(clonedSheet);
      removeNoPrintNodes(clonedSheet);
      if (clonedSheet.classList && clonedSheet.classList.contains('finance-color-sheet')) {
        clonedSheet.classList.add('finance-export-bw');
      }
      clonedSheet.querySelectorAll('.report-edit-zone-badge').forEach(b => b.remove());
      clonedSheet.querySelectorAll('.report-edit-zone').forEach(z => {
        z.style.setProperty('outline', 'none', 'important');
        z.style.setProperty('background', 'transparent', 'important');
      });
      clonedSheet.querySelectorAll('table:not(.borderless-table)').forEach(tbl => {
        enforceChunkTableHairlines(tbl, { hasTopBorder: true, isMobileSource: true, isIOS: true });
      });
      pageWrap.appendChild(clonedSheet);
      stage.appendChild(pageWrap);
    });

    document.body.appendChild(stage);
    document.body.classList.add(BODY_STAGE_CLASS);
    lastStageBuiltAt = Date.now();
    return true;
  }

  const { doc: liveSourceDoc, docs: liveSourceDocs, isMobileSource } = findActivePrintableDocument();
  const docsToPaginate =
    Array.isArray(liveSourceDocs) && liveSourceDocs.length > 0
      ? liveSourceDocs
      : liveSourceDoc
        ? [liveSourceDoc]
        : [];
  if (docsToPaginate.length === 0) {
    clearMobilePaginatedPrintStage();
    return false;
  }

  const buildSheetsForDoc = (sourceDoc) => {
    const isLandscape =
      sourceDoc.classList.contains('printable-document-landscape') ||
      sourceDoc.dataset?.orientation === 'landscape';
    const targetCapturePx = isLandscape ? 1009 : 703;

    // Create a synchronous offscreen measurement clone at the EXACT pdfExporter.js width (703px / 1009px)
    // with .no-print elements removed so PC & Mobile measure 100% identically to Download PDF.
    const measureHost = document.createElement('div');
    measureHost.style.cssText =
      `position:fixed;left:-99999px;top:0;width:${targetCapturePx}px;padding:0;margin:0;` +
      'visibility:hidden;pointer-events:none;z-index:-1;';
    const measureDoc = sourceDoc.cloneNode(true);
    stripDuplicateIds(measureDoc);
    removeNoPrintNodes(measureDoc);
    // Strip Edit-Mode overlays/badges from any .report-edit-zone inside .printable-document (used by new modules)
    measureDoc.querySelectorAll('.report-edit-zone-badge').forEach(b => b.remove());
    measureDoc.querySelectorAll('.report-edit-zone').forEach(z => {
      z.style.setProperty('outline', 'none', 'important');
      z.style.setProperty('background', 'transparent', 'important');
      z.style.setProperty('background-color', 'transparent', 'important');
      z.style.setProperty('box-shadow', 'none', 'important');
      z.style.setProperty('border-radius', '0px', 'important');
    });
    measureDoc.classList.add('pdf-rendering-active');
    measureDoc.style.setProperty('padding', '0px', 'important');
    measureDoc.style.setProperty('width', `${targetCapturePx}px`, 'important');
    measureDoc.style.setProperty('min-width', `${targetCapturePx}px`, 'important');
    measureDoc.style.setProperty('max-width', `${targetCapturePx}px`, 'important');
    measureDoc.style.setProperty('min-height', '0px', 'important');
    measureDoc.style.setProperty('box-sizing', 'border-box', 'important');
    measureHost.appendChild(measureDoc);
    document.body.appendChild(measureHost);

    try {
      const isSpaciousSinglePage = sourceDoc.dataset?.spaciousSinglePage === 'true';
      if (!isSpaciousSinglePage) {
        measureDoc.classList.add('pdf-single-page-fit');
        measureDoc.classList.add('mobile-single-page-fit');
      }
      const fitHeight = measureDoc.scrollHeight || measureDoc.offsetHeight || 0;
      const maxSinglePagePx = isLandscape
        ? Math.floor(targetCapturePx * (180 / 267)) - 8
        : Math.floor(targetCapturePx * (273 / 186)) - 12;

      const isSinglePageCandidate = !isSpaciousSinglePage && fitHeight <= maxSinglePagePx;
      if (!isSinglePageCandidate) {
        measureDoc.classList.remove('pdf-single-page-fit');
        measureDoc.classList.remove('mobile-single-page-fit');
      }

      const pdfMargins = isLandscape
        ? [15, 15, 15, 15]
        : isSpaciousSinglePage
          ? [14, 12, 14, 12]
          : isSinglePageCandidate
            ? [12, 12, 12, 12]
            : [14, 12, 14, 12];

      const [marginTopMm, marginLeftMm, marginBottomMm, marginRightMm] = pdfMargins;
      const pageWidthMm = isLandscape ? 297 : 210;
      const pageHeightMm = isLandscape ? 210 : 297;
      const printableWidthMm = pageWidthMm - marginLeftMm - marginRightMm;
      const printableHeightMm = pageHeightMm - marginTopMm - marginBottomMm;

      const maxContentH = Math.floor(targetCapturePx * (printableHeightMm / printableWidthMm));
      const measuredDocH = measureDoc.scrollHeight || measureDoc.offsetHeight || 0;
      const fitsVerifiedSinglePage =
        isSinglePageCandidate || (measuredDocH > 0 && measuredDocH <= maxContentH);

      // Defensively unwrap any inner .print-margin-frame so multi-page official-grid tables are always detected & paginated
      const contentRoot =
        measureDoc.querySelector(':scope > table.print-margin-frame > tbody > tr > td.print-margin-cell') ||
        measureDoc;

      // 1. Flatten contentRoot's children into ordered blocks & official-grid tables
      // For opt-in narrative new-module docs ([data-print-unwrap-zones="true"]), unwrap container wrappers
      // ([data-print-unwrap="true"] / .report-edit-zone / .report-quick-edit-zone) so long letters/minutes
      // paginate cleanly across A4 pages instead of being clipped as a single tall block.
      const unwrapZonesEnabled = sourceDoc.dataset?.printUnwrapZones === 'true';
      const flowChildren = [];
      const collectFlowNodes = (parentEl) => {
        Array.from(parentEl.children).forEach(ch => {
          if (!ch || ch.classList.contains('no-print')) return;
          const tag = ch.tagName;
          if (tag === 'DATALIST' || tag === 'SCRIPT' || tag === 'STYLE') return;
          if (
            unwrapZonesEnabled &&
            !ch.classList.contains('signature-block') &&
            !ch.classList.contains('avoid-break') &&
            (ch.dataset?.printUnwrap === 'true' ||
              ch.classList.contains('report-edit-zone') ||
              ch.classList.contains('report-quick-edit-zone')) &&
            ch.children.length > 0
          ) {
            collectFlowNodes(ch);
            return;
          }
          flowChildren.push(ch);
        });
      };
      if (unwrapZonesEnabled) {
        collectFlowNodes(contentRoot);
      } else {
        Array.from(contentRoot.children).forEach(ch => flowChildren.push(ch));
      }

      const items = [];
      flowChildren.forEach(child => {
        if (!child || child.classList.contains('no-print')) return;
        const tag = child.tagName;
        if (tag === 'DATALIST' || tag === 'SCRIPT' || tag === 'STYLE') return;

        if (tag === 'TABLE' && child.classList.contains('official-grid')) {
          const cs = window.getComputedStyle(child);
          items.push({
            kind: 'table',
            tableEl: child,
            colPercentages: measureTableColumnPercentages(child),
            marginTopPx: Math.max(0, Math.ceil(parseFloat(cs.marginTop) || 0)),
            marginBottomPx: Math.max(0, Math.ceil(parseFloat(cs.marginBottom) || 0))
          });
          return;
        }

        const nestedTables = Array.from(child.querySelectorAll(':scope > table.official-grid'));
        if (nestedTables.length > 0) {
          const wrapperCs = window.getComputedStyle(child);
          const wrapperMt = Math.max(0, Math.ceil(parseFloat(wrapperCs.marginTop) || 0));
          const wrapperMb = Math.max(0, Math.ceil(parseFloat(wrapperCs.marginBottom) || 0));
          nestedTables.forEach((tbl, idx) => {
            const tblCs = window.getComputedStyle(tbl);
            const tblMt = Math.max(0, Math.ceil(parseFloat(tblCs.marginTop) || 0));
            const tblMb = Math.max(0, Math.ceil(parseFloat(tblCs.marginBottom) || 0));
            items.push({
              kind: 'table',
              tableEl: tbl,
              colPercentages: measureTableColumnPercentages(tbl),
              marginTopPx: idx === 0 ? Math.max(tblMt, wrapperMt) : tblMt,
              marginBottomPx: idx === nestedTables.length - 1 ? tblMb + wrapperMb : tblMb
            });
          });
          return;
        }

        const metrics = getBlockMetrics(child);
        if (metrics.height <= 0) return;
        items.push({
          kind: 'block',
          el: child,
          height: metrics.height,
          mt: metrics.mt,
          mb: metrics.mb
        });
      });

      // 2. Slice into pages using the EXACT pdfExporter.js cut rule
      const pages = [];
      let currentPage = { nodes: [], usedH: 0, prevMb: 0, lastWasSeamlessTable: false };

      const startNewPage = () => {
        if (currentPage.nodes.length > 0) {
          pages.push(currentPage);
          currentPage = { nodes: [], usedH: 0, prevMb: 0, lastWasSeamlessTable: false };
        }
      };

      for (let i = 0; i < items.length; i++) {
        const item = items[i];

        if (item.kind === 'block') {
          const collapsedTopGap = currentPage.nodes.length > 0
            ? Math.max(0, item.mt - currentPage.prevMb)
            : item.mt;
          const neededH = collapsedTopGap + item.height;
          if (!fitsVerifiedSinglePage && currentPage.nodes.length > 0 && currentPage.usedH + neededH > maxContentH) {
            startNewPage();
          }
          const effectiveTopGap = currentPage.nodes.length > 0
            ? Math.max(0, item.mt - currentPage.prevMb)
            : item.mt;
          const clonedBlock = item.el.cloneNode(true);
          currentPage.nodes.push(clonedBlock);
          currentPage.usedH += effectiveTopGap + item.height + item.mb;
          currentPage.prevMb = item.mb;
          currentPage.lastWasSeamlessTable = false;
          continue;
        }

        if (item.kind === 'table') {
          const { tableEl, colPercentages, marginTopPx = 0, marginBottomPx } = item;
          const thead = tableEl.querySelector(':scope > thead');
          const fullTheadH = thead ? thead.getBoundingClientRect().height : 0;
          const tbodyRows = Array.from(tableEl.querySelectorAll(':scope > tbody > tr'));
          const rowHeights = tbodyRows.map(r => Math.max(18, r.getBoundingClientRect().height));
          const wasOriginallyJoinedBelow = tableEl.classList.contains('official-grid-joined-below');

          if (tbodyRows.length === 0) continue;

          if (fitsVerifiedSinglePage) {
            const isJoinedDirectlyBelow = wasOriginallyJoinedBelow && currentPage.lastWasSeamlessTable;
            const chunkTable = buildTableChunk(tableEl, tbodyRows, {
              includeThead: true,
              colPercentages,
              hasTopBorder: !isJoinedDirectlyBelow,
              marginBottomPx,
              isMobileSource,
              isIOS
            });
            const tableTopGap = currentPage.nodes.length > 0
              ? Math.max(0, marginTopPx - currentPage.prevMb)
              : marginTopPx;
            const totalRowsH = rowHeights.reduce((acc, h) => acc + h, 0);
            currentPage.nodes.push(chunkTable);
            currentPage.usedH += tableTopGap + fullTheadH + totalRowsH + marginBottomPx;
            currentPage.prevMb = marginBottomPx;
            currentPage.lastWasSeamlessTable = marginBottomPx === 0;
            continue;
          }

          let rowIdx = 0;
          while (rowIdx < tbodyRows.length) {
            const isFirstSliceOfTable = rowIdx === 0;
            const sliceTheadH = isFirstSliceOfTable ? fullTheadH : 0;
            const tableTopGap = isFirstSliceOfTable && currentPage.nodes.length > 0
              ? Math.max(0, marginTopPx - currentPage.prevMb)
              : 0;
            const minNeeded = tableTopGap + sliceTheadH + rowHeights[rowIdx];

            if (currentPage.nodes.length > 0 && currentPage.usedH + minNeeded > maxContentH) {
              startNewPage();
            }

            const isJoinedDirectlyBelow =
              isFirstSliceOfTable && wasOriginallyJoinedBelow && currentPage.lastWasSeamlessTable;
            const effectiveTopGap = isFirstSliceOfTable && currentPage.nodes.length > 0
              ? Math.max(0, marginTopPx - currentPage.prevMb)
              : 0;

            const availForRows = Math.max(
              rowHeights[rowIdx],
              maxContentH - currentPage.usedH - effectiveTopGap - sliceTheadH
            );
            let rowsSumH = 0;
            let endIdx = rowIdx;

            while (endIdx < tbodyRows.length) {
              const rh = rowHeights[endIdx];
              if (endIdx > rowIdx && rowsSumH + rh > availForRows) {
                break;
              }
              rowsSumH += rh;
              endIdx++;
            }

            const isLastSliceOfTable = endIdx >= tbodyRows.length;
            const sliceMb = isLastSliceOfTable ? marginBottomPx : 0;
            const chunkTable = buildTableChunk(tableEl, tbodyRows.slice(rowIdx, endIdx), {
              includeThead: isFirstSliceOfTable,
              colPercentages,
              hasTopBorder: !isJoinedDirectlyBelow,
              marginBottomPx: sliceMb,
              isMobileSource,
              isIOS
            });

            currentPage.nodes.push(chunkTable);
            currentPage.usedH += effectiveTopGap + sliceTheadH + rowsSumH + sliceMb;
            currentPage.prevMb = sliceMb;
            currentPage.lastWasSeamlessTable = isLastSliceOfTable && sliceMb === 0;

            rowIdx = endIdx;
            if (rowIdx < tbodyRows.length) {
              startNewPage();
            }
          }
        }
      }

      if (currentPage.nodes.length > 0) {
        pages.push(currentPage);
      }

      const isFinanceColorSource = sourceDoc.classList.contains('finance-color-sheet');
      return pages.map(page => {
        const sheet = document.createElement('div');
        sheet.className = [
          'printable-document',
          'agy-print-page-sheet',
          isFinanceColorSource ? 'finance-color-sheet finance-export-bw' : '',
          isLandscape ? 'printable-document-landscape agy-sheet-landscape' : 'agy-sheet-portrait',
          isSinglePageCandidate ? 'pdf-single-page-fit' : '',
          isSinglePageCandidate ? 'mobile-single-page-fit' : ''
        ]
          .filter(Boolean)
          .join(' ');

        if (!isIOS) {
          sheet.style.setProperty(
            'padding',
            `${marginTopMm}mm ${marginRightMm}mm ${marginBottomMm}mm ${marginLeftMm}mm`,
            'important'
          );
        }

        page.nodes.forEach(node => sheet.appendChild(node));
        return { sheet, isLandscape };
      });
    } finally {
      measureHost.remove();
    }
  };

  const allBuiltSheets = [];
  docsToPaginate.forEach(srcDoc => {
    allBuiltSheets.push(...buildSheetsForDoc(srcDoc));
  });

  if (allBuiltSheets.length === 0) {
    clearMobilePaginatedPrintStage();
    return false;
  }

  const hasLandscapeSheet = allBuiltSheets.some(s => s.isLandscape);
  const hasPortraitSheet = allBuiltSheets.some(s => !s.isLandscape);
  const isMixedStage = hasLandscapeSheet && hasPortraitSheet;

  // 3. Mount discrete A4 sheets into #agy-unified-print-stage
  clearMobilePaginatedPrintStage();
  const stage = document.createElement('div');
  stage.id = STAGE_ID;
  stage.setAttribute('aria-hidden', 'true');
  stage.className = [
    'agy-unified-print-stage',
    isMixedStage ? 'is-mixed-stage' : hasLandscapeSheet ? 'is-landscape-stage' : 'is-portrait-stage',
    isIOS ? 'is-ios-stage' : 'is-standard-stage',
    isMobileSource ? 'is-mobile-source' : 'is-pc-source'
  ].join(' ');

  allBuiltSheets.forEach(({ sheet }) => stage.appendChild(sheet));
  document.body.appendChild(stage);
  document.body.classList.add(BODY_STAGE_CLASS);
  lastStageBuiltAt = Date.now();
  return true;
}

/**
 * Locate the exact active Mobile DOM element to export as a clean A4 PDF for Mobile Print
 * (eliminates iOS Safari's mandatory URL / Date / "Page 1 of X" webpage print footer).
 */
export function findActiveMobilePdfTarget() {
  if (typeof document === 'undefined') return null;

  const deriveFilename = (el) => {
    const rawId = String(el?.id || '').toLowerCase();
    if (rawId.includes('pali-exam')) return 'បញ្ជីប្រឡងសាលាបាលីរង_Print.pdf';
    if (rawId.includes('exam-application')) return 'ដាក់ពាក្យប្រឡងធម្មវិន័យ_Print.pdf';
    if (rawId.includes('hourly-teacher')) return 'របាយការណ៍គ្រូប្រាក់ម៉ោង_Print.pdf';
    if (rawId.includes('notice')) return 'សេចក្ដីជូនដំណឹង_Print.pdf';
    if (rawId.includes('invitation')) return 'លិខិតនិមន្ត_អញ្ជើញ_Print.pdf';
    if (rawId.includes('meeting-minutes')) return 'កំណត់ហេតុប្រជុំ_Print.pdf';
    if (rawId.includes('meeting-attendance')) return 'បញ្ជីវត្តមានប្រជុំ_Print.pdf';
    if (rawId.includes('teacher-hr')) return 'ឯកសារគ្រូបង្រៀន_Print.pdf';
    if (rawId.includes('student-profiles')) return 'ប្រវត្តិរូបសមណសិស្ស_Print.pdf';
    if (rawId.includes('internal_rules')) return 'បទបញ្ជាផ្ទៃក្នុងសាលា_Print.pdf';
    if (rawId.includes('action_plan')) return 'ផែនការសកម្មភាពប្រចាំឆ្នាំ_Print.pdf';
    if (rawId.includes('school-admin')) return 'រដ្ឋបាលសាលា_សារពើភ័ណ្ឌ_Print.pdf';
    if (rawId.includes('award-report')) return 'របាយការណ៍បែងចែកទេយ្យទាន_Print.pdf';
    if (rawId.includes('award-finance')) return 'ចំណូលចំណាយចែកបណ្ណសរសើរ_Print.pdf';
    if (rawId.includes('welcome-speech')) return 'របាយការណ៍ស្វាគមន៍_Print.pdf';
    if (rawId.includes('school-history')) return 'ប្រវត្តិសាលា_Print.pdf';
    if (rawId.includes('ministry-summary')) return 'របាយការណ៍សង្ខេបមន្ទីរ_Print.pdf';
    if (rawId.includes('ministry-report')) return 'របាយការណ៍ប្រចាំឆ្នាំមន្ទីរ_Print.pdf';
    if (rawId.includes('admin-report')) return 'របាយការណ៍រដ្ឋបាល_Print.pdf';
    if (rawId.includes('finance-brief') || rawId.includes('finance-summary')) return 'របាយការណ៍ចំណូលចំណាយសង្ខេប_Print.pdf';
    if (rawId.includes('finance')) return 'របាយការណ៍ចំណូលចំណាយ_Print.pdf';
    if (rawId.includes('idcard')) return 'តារាងទិញកាត_ID_Print.pdf';
    if (rawId.includes('leave')) return 'របាយការណ៍សុំច្បាប់_Print.pdf';
    return 'ឯកសារបោះពុម្ព.pdf';
  };

  // 1. Active mobile offscreen print container (Leave, ID Card, Finance, Summary, and Card-mode Admin/Award)
  const offscreenContainers = Array.from(document.querySelectorAll('.offscreen-print-container')).filter(
    el => el && !el.classList.contains('no-print') && !el.closest('.no-print')
  );
  for (const container of offscreenContainers) {
    const discreteSheets = container.querySelectorAll('.admin-a4-page-sheet');
    if (discreteSheets.length > 0) {
      const target =
        container.querySelector('[id^="printable-"]') ||
        container.querySelector('.admin-multi-page-wrapper') ||
        container;
      return { element: target, filename: deriveFilename(target) };
    }
    const doc = container.querySelector('.printable-document');
    if (doc && !doc.classList.contains('no-print')) {
      return { element: doc, filename: deriveFilename(doc) };
    }
  }

  // 2. Visible discrete .admin-a4-page-sheet wrapper (Mobile A4 preview mode on AdminReportView / AwardCeremonyView)
  const visibleSheets = Array.from(document.querySelectorAll('.admin-a4-page-sheet')).filter(el => {
    if (!el || el.closest('.no-print') || el.closest('.admin-a4-measure-probe') || el.closest(`#${STAGE_ID}`)) {
      return false;
    }
    return el.offsetParent !== null || el.getClientRects().length > 0;
  });
  if (visibleSheets.length > 0) {
    const first = visibleSheets[0];
    const target =
      first.closest('[id^="printable-"]') ||
      first.closest('.admin-multi-page-wrapper') ||
      first.parentElement;
    if (target) {
      return { element: target, filename: deriveFilename(target) };
    }
  }

  // 3. Fallback: any visible .printable-document inside .monastic-app
  const visibleDocs = Array.from(document.querySelectorAll('.monastic-app .printable-document')).filter(el => {
    if (!el || el.classList.contains('no-print')) return false;
    if (el.closest('.no-print') || el.closest('.admin-a4-measure-probe') || el.closest(`#${STAGE_ID}`)) {
      return false;
    }
    return el.offsetParent !== null || el.getClientRects().length > 0;
  });
  if (visibleDocs.length > 0) {
    const multiWrap = visibleDocs[0].closest('[data-multi-printable-docs="true"]');
    if (multiWrap) {
      return { element: multiWrap, filename: deriveFilename(multiWrap) };
    }
    return { element: visibleDocs[0], filename: deriveFilename(visibleDocs[0]) };
  }

  return null;
}
