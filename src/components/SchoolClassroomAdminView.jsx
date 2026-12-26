import React, { useState, useMemo, useCallback, useRef, useEffect, useLayoutEffect } from 'react';
import {
  Building2,
  Package,
  BarChart3,
  BookOpen,
  CalendarCheck2,
  Stamp,
  Plus,
  Edit3,
  Trash2,
  ArrowLeft,
  Search
} from 'lucide-react';
import KhmerRoyalDivider from './KhmerRoyalDivider';
import A4SheetScaler from './A4SheetScaler';
import MobileCustomSelect from './mobile/MobileCustomSelect';
import { useRegisterMobileSubTabs } from '../utils/mobileSubTabBus';
import JoinedExportBar from './JoinedExportBar';
import ReportSectionDrawer from './ReportSectionDrawer';
import InternalRulesDocument from './InternalRulesDocument';
import AnnualActionPlanDocument from './AnnualActionPlanDocument';
import { computePcDockedLayout } from '../utils/pcDockedLayout';
import { useDockedEditViewport } from '../utils/useDockedEditViewport';
import { filterAndRankKhmerSearch } from '../utils/khmerPhoneticSearch';
import {
  DOC_FONTS,
  DOC_TYPOGRAPHY,
  getSingleLineAutoFitStyle,
  getLandscapeCellAutoFitStyle,
  getDottedBlankStyle
} from '../utils/documentTypographyStandard';
import {
  INITIAL_SCHOOL_INVENTORY_2026,
  INITIAL_CLASS_INVENTORIES_2026,
  INITIAL_PRIMARY_STATS_2026
} from '../utils/schoolAdminData';
import {
  INITIAL_INTERNAL_RULES_2026,
  INITIAL_ACTION_PLAN_2026
} from '../utils/schoolRulesAndPlanData';
import { toKhmerDigits, parseKhmerNumber } from '../utils/khmerNumerals';
import { normalizeStudentNameKey } from '../utils/studentMaster';
import { cleanDocNoInput, formatOfficialDocNo } from '../utils/fillableFieldHelpers';
import { getBuddhistEra, getKhmerZodiac, getKhmerSak } from '../utils/khmerCalendar';
import { exportGenericAdminDocToWord } from '../utils/wordExporter';
import { exportGenericAdminSheetToExcel, exportMultiSheetAdminExcel } from '../utils/excelExporter';
import { exportElementToPdf } from '../utils/pdfExporter';
import {
  InlineActionCol,
  InlineActionTh,
  InlineActionTd,
  InlineActionBlankTd,
  InlineCellInput,
  InlineCellSelect
} from './InlineTableEditKit';

const SIEMREAP_FONT = DOC_FONTS.SIEMREAP;
const MOUL_FONT = DOC_FONTS.MOUL;

const CLASS_KEYS = [
  { id: 'k', label: 'ថ្នាក់មត្តេយ្យ', short: 'មត្តេយ្យ' },
  { id: 'g1', label: 'ថ្នាក់ទី១', short: 'ទី១' },
  { id: 'g2', label: 'ថ្នាក់ទី២', short: 'ទី២' },
  { id: 'g3', label: 'ថ្នាក់ទី៣', short: 'ទី៣' }
];

const STATS_SHEETS = [
  { id: 'summary', label: 'ស្ថិតិសង្ខេបសាលា' },
  { id: 'mgmt', label: 'គណៈគ្រប់គ្រង+មន្ត្រី' },
  { id: 'teachers', label: 'ឈ្មោះគ្រូពុ.បឋម' },
  { id: 'k', label: 'សមណសិស្ស មត្តេយ្យ' },
  { id: 'g1', label: 'សមណសិស្ស ទី១' },
  { id: 'g2', label: 'សមណសិស្ស ទី២' },
  { id: 'g3', label: 'សមណសិស្ស ទី៣' }
];

function getSchoolAdminStorageKey(year = '2026') {
  const y = String(year || '2026').replace(/[^0-9]/g, '') || '2026';
  return `school-classroom-admin-${y}`;
}

function parseUsdValue(priceText) {
  const s = String(priceText || '').replace(/,/g, '').trim();
  const n = parseKhmerNumber(s);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

const thStyle = {
  fontFamily: MOUL_FONT,
  fontWeight: 400,
  fontSize: 13,
  lineHeight: 1.42,
  textAlign: 'center',
  verticalAlign: 'middle',
  padding: '5px 2px',
  color: '#000000',
  background: 'transparent'
};

const thSubStyle = {
  ...thStyle,
  fontFamily: SIEMREAP_FONT,
  fontWeight: 700,
  fontSize: 12,
  lineHeight: 1.38,
  padding: '4px 2px'
};

const tdStyle = {
  fontFamily: SIEMREAP_FONT,
  fontWeight: 400,
  fontSize: 13.2,
  lineHeight: 1.44,
  verticalAlign: 'middle',
  padding: '4px 3px',
  color: '#000000',
  background: 'transparent'
};

const thPortraitStyle = {
  fontFamily: MOUL_FONT,
  fontWeight: 400,
  fontSize: 11.8,
  lineHeight: 1.36,
  textAlign: 'center',
  verticalAlign: 'middle',
  padding: '3.5px 1.5px',
  color: '#000000',
  background: 'transparent'
};

const thPortraitSubStyle = {
  ...thPortraitStyle,
  fontFamily: SIEMREAP_FONT,
  fontWeight: 700,
  fontSize: 11.2,
  lineHeight: 1.34,
  padding: '3px 1px'
};

const tdPortraitStyle = {
  fontFamily: SIEMREAP_FONT,
  fontWeight: 400,
  fontSize: 12.8,
  lineHeight: 1.34,
  verticalAlign: 'middle',
  padding: '2px 2px',
  color: '#000000',
  background: 'transparent'
};

function OfficialSchoolLetterhead({ isLandscape, leftLines = [] }) {
  const T = DOC_TYPOGRAPHY;
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
      <div style={{ width: isLandscape ? '42%' : '52%', textAlign: 'center', paddingTop: 14, lineHeight: T.orgLeft.lineHeight }}>
        {leftLines.map((line, i) => {
          const isDocNo = line.startsWith('លេខ');
          const fit = getSingleLineAutoFitStyle(line, {
            baseFontSize: isDocNo ? T.dottedBlank.metaPx : i === 0 ? T.orgLeft.screenPx : T.orgLeft.subLinePx,
            maxChars: isLandscape ? 46 : 40,
            minFontSize: 12.2
          });
          return (
            <div
              key={i}
              style={{
                ...(isDocNo ? getDottedBlankStyle('meta') : { fontFamily: MOUL_FONT, fontWeight: 400 }),
                ...fit
              }}
            >
              {line}
            </div>
          );
        })}
      </div>
      <div style={{ width: isLandscape ? '38%' : '45%', textAlign: 'center', lineHeight: T.kingdom.lineHeight }}>
        <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: T.kingdom.screenPx, whiteSpace: 'nowrap' }}>
          ព្រះរាជាណាចក្រកម្ពុជា
        </div>
        <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: T.motto.screenPx, whiteSpace: 'nowrap' }}>
          ជាតិ{'\u00A0\u00A0'}សាសនា{'\u00A0\u00A0'}ព្រះមហាក្សត្រ
        </div>
        <div style={{ marginTop: 2 }}><KhmerRoyalDivider width={114} height={8} color="#000000" /></div>
      </div>
    </div>
  );
}

// Shared discrete A4 pagination packer driven by real DOM probe row measurements (Rule 14)
function paginateMeasuredInventoryRows({
  totalCount,
  introH,
  theadH,
  rowHeights,
  subtotalH = 0,
  sigH = 0,
  usableH
}) {
  if (!totalCount || totalCount <= 0) {
    return [{ startIdx: 0, endIdx: 0, showIntro: true, showSubtotal: subtotalH > 0, showSignature: true }];
  }
  const pages = [];
  let startIdx = 0;
  let pageIdx = 0;
  while (startIdx < totalCount) {
    const isFirst = pageIdx === 0;
    let usedH = (isFirst ? introH : 0) + theadH;
    let endIdx = startIdx;
    while (endIdx < totalCount) {
      const rh = Math.max(20, rowHeights[endIdx] || 28);
      if (endIdx > startIdx && usedH + rh > usableH) break;
      usedH += rh;
      endIdx += 1;
    }
    pages.push({
      startIdx,
      endIdx,
      usedH,
      showIntro: isFirst,
      showSubtotal: false,
      showSignature: false
    });
    startIdx = endIdx;
    pageIdx += 1;
  }

  const last = pages[pages.length - 1];
  const tailNeeded = subtotalH + sigH;
  if (last.usedH + tailNeeded <= usableH) {
    last.showSubtotal = subtotalH > 0;
    last.showSignature = true;
  } else {
    const lastRowCount = last.endIdx - last.startIdx;
    const pullCount = lastRowCount >= 3 ? 2 : lastRowCount === 2 ? 1 : 0;
    if (pullCount > 0) {
      const splitAt = last.endIdx - pullCount;
      const pulledH = rowHeights.slice(splitAt, last.endIdx).reduce((s, h) => s + Math.max(20, h || 28), 0);
      if (theadH + pulledH + tailNeeded <= usableH) {
        const origEnd = last.endIdx;
        last.endIdx = splitAt;
        pages.push({
          startIdx: splitAt,
          endIdx: origEnd,
          usedH: theadH + pulledH + tailNeeded,
          showIntro: false,
          showSubtotal: subtotalH > 0,
          showSignature: true
        });
        return pages;
      }
    }
    if (subtotalH > 0 && last.usedH + subtotalH <= usableH) {
      last.showSubtotal = true;
      pages.push({
        startIdx: last.endIdx,
        endIdx: last.endIdx,
        usedH: sigH,
        showIntro: false,
        showSubtotal: false,
        showSignature: true
      });
    } else {
      pages.push({
        startIdx: last.endIdx,
        endIdx: last.endIdx,
        usedH: theadH + tailNeeded,
        showIntro: false,
        showSubtotal: subtotalH > 0,
        showSignature: true
      });
    }
  }
  return pages;
}

function buildFallbackInventoryPages(totalCount, firstCap, nextCap, hasSubtotal) {
  if (!totalCount || totalCount <= 0) {
    return [{ startIdx: 0, endIdx: 0, showIntro: true, showSubtotal: hasSubtotal, showSignature: true }];
  }
  const pages = [];
  let idx = 0;
  let pageIdx = 0;
  while (idx < totalCount) {
    const cap = pageIdx === 0 ? firstCap : nextCap;
    const endIdx = Math.min(totalCount, idx + cap);
    pages.push({
      startIdx: idx,
      endIdx,
      showIntro: pageIdx === 0,
      showSubtotal: false,
      showSignature: false
    });
    idx = endIdx;
    pageIdx += 1;
  }
  const last = pages[pages.length - 1];
  last.showSubtotal = hasSubtotal;
  last.showSignature = true;
  return pages;
}

// ============================================================================
// DOCUMENT 1: SCHOOL INVENTORY (52 ITEMS, DISCRETE A4 LANDSCAPE 1123x794 — 1 Logo per Sheet)
// ============================================================================
function OfficialSchoolInventoryDoc({
  id,
  items,
  activeYear = '2026',
  academicYearRange,
  totalUsd,
  useKhmerNumerals,
  canEdit = false,
  onInlineSaveRow = null,
  onDeleteRow = null
}) {
  const PAGE_W = 1123;
  const PAGE_H = 794;
  const PAD_TOP = 44;
  const PAD_BOTTOM = 42;
  const PAD_X = 50;
  const CONTENT_W = PAGE_W - PAD_X * 2; // 1023px
  const USABLE_H = PAGE_H - PAD_TOP - PAD_BOTTOM - 12; // 696px with safety buffer

  const [editingRowId, setEditingRowId] = useState(null);
  const [rowDraft, setRowDraft] = useState(null);
  const probeRef = useRef(null);
  const [pagePlan, setPagePlan] = useState(() => buildFallbackInventoryPages(items.length, 13, 18, true));
  const [measureTick, setMeasureTick] = useState(0);

  const fmt = (v) => (useKhmerNumerals ? toKhmerDigits(v) : String(v ?? ''));
  const yNum = parseInt(String(activeYear || '2026'), 10) || 2026;
  const beStr = fmt(getBuddhistEra(yNum));
  const zodiac = getKhmerZodiac(yNum);
  const sak = getKhmerSak(yNum);
  const totalUsdText = `$${fmt(totalUsd.toLocaleString('en-US'))}`;

  const canInline = Boolean(canEdit && onInlineSaveRow);
  const activeDraft =
    canInline && rowDraft && items.some((r) => r.id === rowDraft.rowId) ? rowDraft : null;
  const activeEditingId = activeDraft ? editingRowId : null;

  const closeEdit = () => {
    setEditingRowId(null);
    setRowDraft(null);
  };
  const commitEdit = () => {
    if (!activeDraft || !onInlineSaveRow) return closeEdit();
    onInlineSaveRow(activeDraft.rowId, activeDraft.values);
    closeEdit();
  };

  const invThStyle = {
    ...thStyle,
    fontSize: 13,
    padding: '5px 3px'
  };
  const invThSubStyle = {
    ...thSubStyle,
    fontSize: 12,
    padding: '4.5px 2px'
  };
  const invTdStyle = {
    ...tdStyle,
    fontSize: 13.2,
    lineHeight: 1.48,
    padding: '5px 3.5px'
  };

  useEffect(() => {
    let cancelled = false;
    if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled) setMeasureTick((t) => t + 1);
      });
    }
    const timer = setTimeout(() => {
      if (!cancelled) setMeasureTick((t) => t + 1);
    }, 120);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, []);

  useLayoutEffect(() => {
    const probe = probeRef.current;
    if (!probe) return;
    const introEl = probe.querySelector('[data-probe="intro"]');
    const theadEl = probe.querySelector('[data-probe="thead"]');
    const rowEls = Array.from(probe.querySelectorAll('tr[data-probe-row]'));
    const subEl = probe.querySelector('tr[data-probe="subtotal"]');
    const sigEl = probe.querySelector('[data-probe="signature"]');

    const probeRectW = probe.getBoundingClientRect().width;
    const probeScale = probe.offsetWidth > 0 && probeRectW > 0 ? probeRectW / probe.offsetWidth : 1;
    const measureUnscaledH = (el) => {
      if (!el) return 0;
      const rectH = el.getBoundingClientRect().height;
      if (probeScale > 0.05 && Math.abs(probeScale - 1) > 0.01 && rectH > 0) {
        return Math.ceil(rectH / probeScale);
      }
      return Math.ceil(el.offsetHeight || rectH);
    };

    const introH = measureUnscaledH(introEl);
    const theadH = measureUnscaledH(theadEl);
    if (theadH <= 0) return;

    const rowHeights = rowEls.map((tr) => measureUnscaledH(tr));
    const subtotalH = subEl ? measureUnscaledH(subEl) : 30;
    const sigH = sigEl ? measureUnscaledH(sigEl) + 18 : 112;

    const nextPlan = paginateMeasuredInventoryRows({
      totalCount: items.length,
      introH,
      theadH,
      rowHeights,
      subtotalH,
      sigH,
      usableH: USABLE_H
    });

    const sig = nextPlan.map((p) => `${p.startIdx}-${p.endIdx}-${p.showSubtotal ? 1 : 0}-${p.showSignature ? 1 : 0}`).join('|');
    setPagePlan((prev) => {
      const prevSig = prev.map((p) => `${p.startIdx}-${p.endIdx}-${p.showSubtotal ? 1 : 0}-${p.showSignature ? 1 : 0}`).join('|');
      return prevSig === sig ? prev : nextPlan;
    });
  }, [items, academicYearRange, totalUsdText, useKhmerNumerals, measureTick, USABLE_H]);

  const renderColGroup = (withAction) => (
    <colgroup>
      <col style={{ width: '3.2%' }} />
      <col style={{ width: '13%' }} />
      <col style={{ width: '19.3%' }} />
      <col style={{ width: '9.5%' }} />
      <col style={{ width: '9.5%' }} />
      <col style={{ width: '13.5%' }} />
      <col style={{ width: '9%' }} />
      <col style={{ width: '7%' }} />
      <col style={{ width: '7%' }} />
      <col style={{ width: '9%' }} />
      <InlineActionCol show={withAction} width={30} />
    </colgroup>
  );

  const renderThead = (withAction, probeAttr) => (
    <thead data-probe={probeAttr}>
      <tr>
        <th rowSpan={2} style={invThStyle}>ល.រ</th>
        <th rowSpan={2} style={invThStyle}>តាមប្រភេទ</th>
        <th rowSpan={2} style={invThStyle}>បរិយាយ</th>
        <th rowSpan={2} style={{ ...invThStyle, whiteSpace: 'nowrap' }}>កាលបរិច្ឆេទ</th>
        <th colSpan={3} style={invThStyle}>អត្តសញ្ញាណកម្ម</th>
        <th rowSpan={2} style={invThStyle}>បរិមាណ</th>
        <th rowSpan={2} style={invThStyle}>តម្លៃសរុប</th>
        <th rowSpan={2} style={invThStyle}>ស្ថានភាព</th>
        <InlineActionTh show={withAction} rowSpan={2} width={30} />
      </tr>
      <tr>
        <th className="official-subth" style={invThSubStyle}>អ្នកប្រើ</th>
        <th className="official-subth" style={invThSubStyle}>លេខសម្គាល់</th>
        <th className="official-subth" style={invThSubStyle}>លេខតាមចំនួន</th>
      </tr>
    </thead>
  );

  const renderIntro = (probeAttr) => (
    <div data-probe={probeAttr}>
      <OfficialSchoolLetterhead
        isLandscape
        leftLines={['មន្ទីរធម្មការ និងសាសនាខេត្តកំពង់ចាម', 'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង', 'ក្រុងកំពង់ចាម', 'លេខ........................ព.ប.ហ.ណ']}
      />
      <div style={{ textAlign: 'center', marginBottom: 8 }}>
        <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: DOC_TYPOGRAPHY.titleMain.screenPx }}>បញ្ជីសារពើភ័ណ្ឌសាលា</div>
        <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: DOC_TYPOGRAPHY.titleSub.screenPx }}>ឆ្នាំសិក្សា {academicYearRange}</div>
      </div>
    </div>
  );

  const renderSignature = (probeAttr) => (
    <div
      data-probe={probeAttr}
      className="signature-block avoid-break"
      style={{ display: 'flex', justifyContent: 'space-between', marginTop: 18, lineHeight: DOC_TYPOGRAPHY.signatureDate.lineHeight }}
    >
      <div style={{ width: '46%', textAlign: 'center', paddingTop: 14 }}>
        <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: DOC_TYPOGRAPHY.motto.screenPx, whiteSpace: 'nowrap' }}>បានឃើញ និងឯកភាព</div>
        <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: DOC_TYPOGRAPHY.signatureTitle.screenPx, marginTop: 6, whiteSpace: 'nowrap' }}>នាយកសាលា</div>
      </div>
      <div style={{ width: '46%', textAlign: 'center' }}>
        <div style={{ ...getDottedBlankStyle('meta'), whiteSpace: 'nowrap' }}>ថ្ងៃ................ ខែ........... ឆ្នាំ{zodiac} {sak} ព.ស.{beStr}</div>
        <div style={{ ...getDottedBlankStyle('meta'), whiteSpace: 'nowrap' }}>ត្រូវនឹងថ្ងៃទី.......... ខែ.......... ឆ្នាំ{fmt(yNum)}</div>
        <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: DOC_TYPOGRAPHY.signatureTitle.screenPx, marginTop: 4, whiteSpace: 'nowrap' }}>អ្នកធ្វើតារាង</div>
      </div>
    </div>
  );

  const renderReadOnlyCell = (displayText, align = 'center', colPx = 100, allowWrapOverflow = false, extraStyle = undefined) => {
    const fit = getLandscapeCellAutoFitStyle(displayText, { colPx, baseFontSize: 13.2, minFontSize: 11.2, allowWrapOverflow });
    return (
      <td style={{ ...invTdStyle, ...(fit || {}), textAlign: align, ...extraStyle }}>
        {displayText}
      </td>
    );
  };

  const renderDataRow = (r, idx, interactive) => {
    if (!interactive) {
      return (
        <tr key={r.id} data-probe-row={idx}>
          <td style={{ ...invTdStyle, textAlign: 'center', whiteSpace: 'nowrap' }}>{fmt(idx + 1)}</td>
          {renderReadOnlyCell(r.category, 'left', 128, true)}
          {renderReadOnlyCell(r.description, 'left', 190, true)}
          {renderReadOnlyCell(fmt(r.date), 'center', 94, false, { padding: '4.5px 2px' })}
          {renderReadOnlyCell(r.location, 'center', 94, true)}
          {renderReadOnlyCell(r.assetCode, 'center', 132, true)}
          {renderReadOnlyCell(r.serialCode, 'center', 88, true)}
          {renderReadOnlyCell(fmt(r.quantity), 'center', 68, false)}
          {renderReadOnlyCell(fmt(r.priceText), 'right', 68, false)}
          {renderReadOnlyCell(r.condition, 'center', 88, true)}
        </tr>
      );
    }

    const isEditing = canInline && activeEditingId === r.id;
    const startEdit = (focus = 'description') => {
      if (!canInline || isEditing) return;
      setEditingRowId(r.id);
      setRowDraft({
        rowId: r.id,
        focus,
        values: {
          category: r.category || '',
          description: r.description || '',
          date: r.date || '',
          location: r.location || '',
          assetCode: r.assetCode || '',
          serialCode: r.serialCode || '',
          quantity: r.quantity || '',
          priceText: r.priceText || '',
          condition: r.condition || ''
        }
      });
    };
    const setVal = (field, val) =>
      setRowDraft((prev) => (prev ? { ...prev, values: { ...prev.values, [field]: val } } : prev));
    const renderCell = (field, displayText, align = 'center', colPx = 100, allowWrapOverflow = false, extraStyle = undefined) => {
      const fit = !isEditing
        ? getLandscapeCellAutoFitStyle(displayText, { colPx, baseFontSize: 13.2, minFontSize: 11.2, allowWrapOverflow })
        : undefined;
      return (
        <td style={{ ...invTdStyle, ...(fit || {}), textAlign: align, padding: isEditing ? '2px 2px' : invTdStyle.padding, ...extraStyle }}>
          {isEditing && activeDraft ? (
            <InlineCellInput
              compact
              align={align}
              value={activeDraft.values[field]}
              onChange={(v) => setVal(field, v)}
              onEnter={commitEdit}
              onEscape={closeEdit}
              autoFocus={activeDraft.focus === field}
            />
          ) : (
            displayText
          )}
        </td>
      );
    };

    return (
      <tr
        key={r.id}
        onDoubleClick={
          canInline && !isEditing
            ? (e) => {
                const td = e.target.closest ? e.target.closest('td') : null;
                const colIdx = td ? Array.prototype.indexOf.call(td.parentNode.children, td) : 2;
                const fields = ['no', 'category', 'description', 'date', 'location', 'assetCode', 'serialCode', 'quantity', 'priceText', 'condition'];
                const focus = fields[colIdx] && fields[colIdx] !== 'no' ? fields[colIdx] : 'description';
                startEdit(focus);
              }
            : undefined
        }
        title={canInline && !isEditing ? 'ចុចពីរដងដើម្បីកែជួរនេះ' : undefined}
        style={canInline && !isEditing ? { cursor: 'pointer' } : undefined}
      >
        <td style={{ ...invTdStyle, textAlign: 'center', whiteSpace: 'nowrap' }}>{fmt(idx + 1)}</td>
        {renderCell('category', r.category, 'left', 128, true)}
        {renderCell('description', r.description, 'left', 190, true)}
        {renderCell('date', fmt(r.date), 'center', 94, false, !isEditing ? { padding: '4.5px 2px' } : undefined)}
        {renderCell('location', r.location, 'center', 94, true)}
        {renderCell('assetCode', r.assetCode, 'center', 132, true)}
        {renderCell('serialCode', r.serialCode, 'center', 88, true)}
        {renderCell('quantity', fmt(r.quantity), 'center', 68, false)}
        {renderCell('priceText', fmt(r.priceText), 'right', 68, false)}
        {renderCell('condition', r.condition, 'center', 88, true)}
        <InlineActionTd
          show={canInline}
          isEditing={isEditing}
          onDone={commitEdit}
          onDelete={onDeleteRow ? () => onDeleteRow(r) : null}
        />
      </tr>
    );
  };

  const renderSubtotalRow = (withAction, probeAttr) => (
    <tr data-probe={probeAttr}>
      <td colSpan={8} className="official-subtotal-bold" style={{ ...invTdStyle, fontWeight: 700, textAlign: 'center' }}>
        សរុបសម្ភារៈ ({fmt(items.length)} មុខ)
      </td>
      <td className="official-subtotal-bold" style={{ ...invTdStyle, fontWeight: 700, textAlign: 'right' }}>
        {totalUsdText}
      </td>
      <td style={invTdStyle} />
      <InlineActionBlankTd show={withAction} />
    </tr>
  );

  return (
    <div style={{ position: 'relative' }}>
      {/* Hidden DOM Measurement Probe (exact 1023px content width for 1:1 A4 Landscape pagination) */}
      <div
        ref={probeRef}
        className="admin-a4-measure-probe no-print"
        aria-hidden="true"
        style={{
          position: 'fixed',
          left: -20000,
          top: 0,
          width: CONTENT_W,
          visibility: 'hidden',
          pointerEvents: 'none',
          zIndex: -1,
          fontFamily: SIEMREAP_FONT,
          color: '#000000',
          boxSizing: 'border-box'
        }}
      >
        {renderIntro('intro')}
        <table className="official-grid official-grid-compact" style={{ width: '100%', tableLayout: 'fixed' }}>
          {renderColGroup(false)}
          {renderThead(false, 'thead')}
          <tbody>
            {items.map((r, idx) => renderDataRow(r, idx, false))}
            {renderSubtotalRow(false, 'subtotal')}
          </tbody>
        </table>
        {renderSignature('signature')}
      </div>

      {/* Discrete A4 Landscape Sheets (1123x794px): 1 Sheet = Exactly 1 Centered School Watermark Logo */}
      <div
        id={id}
        className="admin-multi-page-wrapper"
        data-orientation="landscape"
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 18
        }}
      >
        {pagePlan.map((page, pageIdx) => {
          const slice = items.slice(page.startIdx, page.endIdx);
          const hasTable = slice.length > 0 || page.showSubtotal || page.showIntro;
          return (
            <div
              key={`school-inv-p-${pageIdx}`}
              className="admin-a4-page-sheet has-logo-watermark"
              data-orientation="landscape"
              style={{
                width: PAGE_W,
                minWidth: PAGE_W,
                maxWidth: PAGE_W,
                height: PAGE_H,
                minHeight: PAGE_H,
                background: '#ffffff',
                color: '#000000',
                position: 'relative',
                overflow: 'hidden',
                padding: `${PAD_TOP}px ${PAD_X}px ${PAD_BOTTOM}px ${PAD_X}px`,
                boxSizing: 'border-box',
                fontFamily: SIEMREAP_FONT,
                boxShadow: '0 10px 30px rgba(15, 23, 42, 0.14), 0 0 0 1px rgba(15, 23, 42, 0.06)',
                borderRadius: 2
              }}
            >
              {/* Exactly 1 centered washed-out school emblem watermark per A4 Landscape sheet */}
              <img
                src="/logo-red-watermark.png"
                alt=""
                aria-hidden="true"
                loading="eager"
                style={{
                  position: 'absolute',
                  left: '50%',
                  top: '50%',
                  transform: 'translate(-50%, -50%)',
                  width: 540,
                  height: 540,
                  objectFit: 'contain',
                  opacity: 1,
                  pointerEvents: 'none',
                  userSelect: 'none',
                  zIndex: 0
                }}
              />
              <div style={{ position: 'relative', zIndex: 1 }}>
                {page.showIntro && renderIntro()}
                {hasTable && (
                  <table
                    className={`official-grid official-grid-compact${canInline ? ' has-inline-action-col' : ''}`}
                    style={{ width: '100%', tableLayout: 'fixed' }}
                  >
                    {renderColGroup(canInline)}
                    {renderThead(canInline)}
                    <tbody>
                      {slice.map((r, localIdx) => renderDataRow(r, page.startIdx + localIdx, true))}
                      {page.showSubtotal && renderSubtotalRow(canInline)}
                    </tbody>
                  </table>
                )}
                {page.showSignature && renderSignature()}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ============================================================================
// DOCUMENT 2: CLASSROOM INVENTORY (4 GRADES, DISCRETE A4 PORTRAIT 794x1123 — 1 Logo per Sheet)
// ============================================================================
function OfficialClassInventoryDoc({
  id,
  gradeLabel,
  items,
  activeYear = '2026',
  academicYearRange,
  useKhmerNumerals,
  canEdit = false,
  onInlineSaveRow = null,
  onDeleteRow = null
}) {
  const PAGE_W = 794;
  const PAGE_H = 1123;
  const PAD_TOP = 48;
  const PAD_BOTTOM = 46;
  const PAD_X = 46;
  const CONTENT_W = PAGE_W - PAD_X * 2; // 702px
  const USABLE_H = PAGE_H - PAD_TOP - PAD_BOTTOM - 12; // 1017px with safety buffer

  const [editingRowId, setEditingRowId] = useState(null);
  const [rowDraft, setRowDraft] = useState(null);
  const probeRef = useRef(null);
  const [pagePlan, setPagePlan] = useState(() => buildFallbackInventoryPages(items.length, 22, 28, false));
  const [measureTick, setMeasureTick] = useState(0);

  const fmt = (v) => (useKhmerNumerals ? toKhmerDigits(v) : String(v ?? ''));
  const yNum = parseInt(String(activeYear || '2026'), 10) || 2026;
  const beStr = fmt(getBuddhistEra(yNum));
  const zodiac = getKhmerZodiac(yNum);
  const sak = getKhmerSak(yNum);

  const canInline = Boolean(canEdit && onInlineSaveRow);
  const activeDraft =
    canInline && rowDraft && items.some((r) => r.id === rowDraft.rowId) ? rowDraft : null;
  const activeEditingId = activeDraft ? editingRowId : null;

  const closeEdit = () => {
    setEditingRowId(null);
    setRowDraft(null);
  };
  const commitEdit = () => {
    if (!activeDraft || !onInlineSaveRow) return closeEdit();
    onInlineSaveRow(activeDraft.rowId, activeDraft.values);
    closeEdit();
  };

  useEffect(() => {
    let cancelled = false;
    if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled) setMeasureTick((t) => t + 1);
      });
    }
    const timer = setTimeout(() => {
      if (!cancelled) setMeasureTick((t) => t + 1);
    }, 120);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, []);

  useLayoutEffect(() => {
    const probe = probeRef.current;
    if (!probe) return;
    const introEl = probe.querySelector('[data-probe="intro"]');
    const theadEl = probe.querySelector('[data-probe="thead"]');
    const rowEls = Array.from(probe.querySelectorAll('tr[data-probe-row]'));
    const sigEl = probe.querySelector('[data-probe="signature"]');

    const probeRectW = probe.getBoundingClientRect().width;
    const probeScale = probe.offsetWidth > 0 && probeRectW > 0 ? probeRectW / probe.offsetWidth : 1;
    const measureUnscaledH = (el) => {
      if (!el) return 0;
      const rectH = el.getBoundingClientRect().height;
      if (probeScale > 0.05 && Math.abs(probeScale - 1) > 0.01 && rectH > 0) {
        return Math.ceil(rectH / probeScale);
      }
      return Math.ceil(el.offsetHeight || rectH);
    };

    const introH = measureUnscaledH(introEl);
    const theadH = measureUnscaledH(theadEl);
    if (theadH <= 0) return;

    const rowHeights = rowEls.map((tr) => measureUnscaledH(tr));
    const sigH = sigEl ? measureUnscaledH(sigEl) + 22 : 118;

    const nextPlan = paginateMeasuredInventoryRows({
      totalCount: items.length,
      introH,
      theadH,
      rowHeights,
      subtotalH: 0,
      sigH,
      usableH: USABLE_H
    });

    const sig = nextPlan.map((p) => `${p.startIdx}-${p.endIdx}-${p.showSignature ? 1 : 0}`).join('|');
    setPagePlan((prev) => {
      const prevSig = prev.map((p) => `${p.startIdx}-${p.endIdx}-${p.showSignature ? 1 : 0}`).join('|');
      return prevSig === sig ? prev : nextPlan;
    });
  }, [items, gradeLabel, academicYearRange, useKhmerNumerals, measureTick, USABLE_H]);

  const renderColGroup = (withAction) => (
    <colgroup>
      <col style={{ width: '10%' }} />
      <col style={{ width: '50%' }} />
      <col style={{ width: '20%' }} />
      <col style={{ width: '20%' }} />
      <InlineActionCol show={withAction} width={30} />
    </colgroup>
  );

  const renderThead = (withAction, probeAttr) => (
    <thead data-probe={probeAttr}>
      <tr>
        <th style={{ ...thStyle, fontSize: 12.2, padding: '6px 4px' }}>ល.រ</th>
        <th style={{ ...thStyle, fontSize: 12.2, padding: '6px 4px' }}>ឈ្មោះសម្ភារៈ</th>
        <th style={{ ...thStyle, fontSize: 12.2, padding: '6px 4px' }}>ចំនួន</th>
        <th style={{ ...thStyle, fontSize: 12.2, padding: '6px 4px' }}>ផ្សេងៗ</th>
        <InlineActionTh show={withAction} width={30} />
      </tr>
    </thead>
  );

  const renderIntro = (probeAttr) => (
    <div data-probe={probeAttr}>
      <OfficialSchoolLetterhead
        isLandscape={false}
        leftLines={['មន្ទីរធម្មការ និងសាសនាខេត្តកំពង់ចាម', 'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង', 'ក្រុងកំពង់ចាម', 'លេខ........................ព.ប.ហ.ណ']}
      />
      <div style={{ textAlign: 'center', marginBottom: 8 }}>
        <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: DOC_TYPOGRAPHY.titleMain.screenPx }}>បញ្ជីសារពើភ័ណ្ឌ</div>
        <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: DOC_TYPOGRAPHY.titleSub.screenPx }}>ឆ្នាំសិក្សា {academicYearRange}</div>
      </div>
      <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: DOC_TYPOGRAPHY.titleSchool.screenPx, marginBottom: 6 }}>{gradeLabel}</div>
    </div>
  );

  const renderSignature = (probeAttr) => (
    <div
      data-probe={probeAttr}
      className="signature-block avoid-break"
      style={{ display: 'flex', justifyContent: 'space-between', marginTop: 22, lineHeight: DOC_TYPOGRAPHY.signatureDate.lineHeight }}
    >
      <div style={{ width: '48%', textAlign: 'center', paddingTop: 14 }}>
        <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: DOC_TYPOGRAPHY.motto.screenPx, whiteSpace: 'nowrap' }}>បានឃើញ និងឯកភាព</div>
        <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: DOC_TYPOGRAPHY.signatureTitle.screenPx, marginTop: 6, whiteSpace: 'nowrap' }}>នាយកសាលា</div>
      </div>
      <div style={{ width: '48%', textAlign: 'center' }}>
        <div style={{ ...getDottedBlankStyle('meta'), whiteSpace: 'nowrap' }}>ថ្ងៃ................ ខែ........... ឆ្នាំ{zodiac} {sak} ព.ស.{beStr}</div>
        <div style={{ ...getDottedBlankStyle('meta'), whiteSpace: 'nowrap' }}>ត្រូវនឹងថ្ងៃទី.......... ខែ.......... ឆ្នាំ{fmt(yNum)}</div>
        <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: DOC_TYPOGRAPHY.signatureTitle.screenPx, marginTop: 4, whiteSpace: 'nowrap' }}>គ្រូបន្ទុកថ្នាក់</div>
      </div>
    </div>
  );

  const renderDataRow = (r, idx, interactive) => {
    if (!interactive) {
      return (
        <tr key={r.id} data-probe-row={idx}>
          <td style={{ ...tdStyle, fontSize: 12.6, padding: '5px 6px', textAlign: 'center' }}>{fmt(idx + 1)}</td>
          <td style={{ ...tdStyle, fontSize: 12.6, padding: '5px 6px', textAlign: 'left' }}>{r.name}</td>
          <td style={{ ...tdStyle, fontSize: 12.6, padding: '5px 6px', textAlign: 'center' }}>{fmt(r.quantity)}</td>
          <td style={{ ...tdStyle, fontSize: 12.6, padding: '5px 6px', textAlign: 'center' }}>{r.note}</td>
        </tr>
      );
    }

    const isEditing = canInline && activeEditingId === r.id;
    const startEdit = (focus = 'name') => {
      if (!canInline || isEditing) return;
      setEditingRowId(r.id);
      setRowDraft({
        rowId: r.id,
        focus,
        values: { name: r.name || '', quantity: r.quantity || '', note: r.note || '' }
      });
    };
    const setVal = (field, val) =>
      setRowDraft((prev) => (prev ? { ...prev, values: { ...prev.values, [field]: val } } : prev));
    return (
      <tr
        key={r.id}
        onDoubleClick={
          canInline && !isEditing
            ? (e) => {
                const td = e.target.closest ? e.target.closest('td') : null;
                const colIdx = td ? Array.prototype.indexOf.call(td.parentNode.children, td) : 1;
                const fields = ['no', 'name', 'quantity', 'note'];
                const focus = fields[colIdx] && fields[colIdx] !== 'no' ? fields[colIdx] : 'name';
                startEdit(focus);
              }
            : undefined
        }
        title={canInline && !isEditing ? 'ចុចពីរដងដើម្បីកែជួរនេះ' : undefined}
        style={canInline && !isEditing ? { cursor: 'pointer' } : undefined}
      >
        <td style={{ ...tdStyle, fontSize: 12.6, padding: '5px 6px', textAlign: 'center' }}>{fmt(idx + 1)}</td>
        <td style={{ ...tdStyle, fontSize: 12.6, padding: isEditing ? '3px 4px' : '5px 6px', textAlign: 'left' }}>
          {isEditing && activeDraft ? (
            <InlineCellInput
              align="left"
              value={activeDraft.values.name}
              onChange={(v) => setVal('name', v)}
              onEnter={commitEdit}
              onEscape={closeEdit}
              autoFocus={activeDraft.focus === 'name'}
            />
          ) : (
            r.name
          )}
        </td>
        <td style={{ ...tdStyle, fontSize: 12.6, padding: isEditing ? '3px 4px' : '5px 6px', textAlign: 'center' }}>
          {isEditing && activeDraft ? (
            <InlineCellInput
              align="center"
              value={activeDraft.values.quantity}
              onChange={(v) => setVal('quantity', v)}
              onEnter={commitEdit}
              onEscape={closeEdit}
              autoFocus={activeDraft.focus === 'quantity'}
            />
          ) : (
            fmt(r.quantity)
          )}
        </td>
        <td style={{ ...tdStyle, fontSize: 12.6, padding: isEditing ? '3px 4px' : '5px 6px', textAlign: 'center' }}>
          {isEditing && activeDraft ? (
            <InlineCellInput
              align="center"
              value={activeDraft.values.note}
              onChange={(v) => setVal('note', v)}
              onEnter={commitEdit}
              onEscape={closeEdit}
              autoFocus={activeDraft.focus === 'note'}
            />
          ) : (
            r.note
          )}
        </td>
        <InlineActionTd
          show={canInline}
          isEditing={isEditing}
          onDone={commitEdit}
          onDelete={onDeleteRow ? () => onDeleteRow(r) : null}
        />
      </tr>
    );
  };

  return (
    <div style={{ position: 'relative' }}>
      {/* Hidden DOM Measurement Probe (exact 702px content width for 1:1 A4 Portrait pagination) */}
      <div
        ref={probeRef}
        className="admin-a4-measure-probe no-print"
        aria-hidden="true"
        style={{
          position: 'fixed',
          left: -20000,
          top: 0,
          width: CONTENT_W,
          visibility: 'hidden',
          pointerEvents: 'none',
          zIndex: -1,
          fontFamily: SIEMREAP_FONT,
          color: '#000000',
          boxSizing: 'border-box'
        }}
      >
        {renderIntro('intro')}
        <table className="official-grid new-module-print-table" style={{ width: '100%', tableLayout: 'fixed' }}>
          {renderColGroup(false)}
          {renderThead(false, 'thead')}
          <tbody>
            {items.map((r, idx) => renderDataRow(r, idx, false))}
          </tbody>
        </table>
        {renderSignature('signature')}
      </div>

      {/* Discrete A4 Portrait Sheets (794x1123px): 1 Sheet = Exactly 1 Centered School Watermark Logo */}
      <div
        id={id}
        className="admin-multi-page-wrapper"
        data-orientation="portrait"
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 18
        }}
      >
        {pagePlan.map((page, pageIdx) => {
          const slice = items.slice(page.startIdx, page.endIdx);
          const hasTable = slice.length > 0 || page.showIntro;
          return (
            <div
              key={`class-inv-p-${pageIdx}`}
              className="admin-a4-page-sheet has-logo-watermark"
              data-orientation="portrait"
              style={{
                width: PAGE_W,
                minWidth: PAGE_W,
                maxWidth: PAGE_W,
                height: PAGE_H,
                minHeight: PAGE_H,
                background: '#ffffff',
                color: '#000000',
                position: 'relative',
                overflow: 'hidden',
                padding: `${PAD_TOP}px ${PAD_X}px ${PAD_BOTTOM}px ${PAD_X}px`,
                boxSizing: 'border-box',
                fontFamily: SIEMREAP_FONT,
                boxShadow: '0 10px 30px rgba(15, 23, 42, 0.14), 0 0 0 1px rgba(15, 23, 42, 0.06)',
                borderRadius: 2
              }}
            >
              {/* Exactly 1 centered washed-out school emblem watermark per A4 Portrait sheet */}
              <img
                src="/logo-red-watermark.png"
                alt=""
                aria-hidden="true"
                loading="eager"
                style={{
                  position: 'absolute',
                  left: '50%',
                  top: '50%',
                  transform: 'translate(-50%, -50%)',
                  width: 580,
                  height: 580,
                  objectFit: 'contain',
                  opacity: 1,
                  pointerEvents: 'none',
                  userSelect: 'none',
                  zIndex: 0
                }}
              />
              <div style={{ position: 'relative', zIndex: 1 }}>
                {page.showIntro && renderIntro()}
                {hasTable && (
                  <table
                    className={`official-grid new-module-print-table${canInline ? ' has-inline-action-col' : ''}`}
                    style={{ width: '100%', tableLayout: 'fixed' }}
                  >
                    {renderColGroup(canInline)}
                    {renderThead(canInline)}
                    <tbody>
                      {slice.map((r, localIdx) => renderDataRow(r, page.startIdx + localIdx, true))}
                    </tbody>
                  </table>
                )}
                {page.showSignature && renderSignature()}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ============================================================================
// DOCUMENT 3: PRIMARY SCHOOL STATISTICS (7 SHEETS — Sheets 1-3 A4 Landscape, Sheets 4-7 A4 Portrait)
// Matches exact XML <pageSetup> of គំរូស្ថិតិបឋមសិក្សា_២០២៦_២០២៧.xlsx
// ============================================================================
function OfficialPrimaryStatsDoc({
  id,
  stats,
  activeSheet,
  activeYear = '2026',
  academicYearRange,
  useKhmerNumerals,
  activeMasterNameSet = null,
  isExportingPdf = false,
  canEdit = false,
  onInlineSaveStatsRow = null,
  onDeleteStatsRow = null
}) {
  const [editState, setEditState] = useState(null); // { sheet, rowId, focus, values }
  const fmt = (v) => (useKhmerNumerals ? toKhmerDigits(v) : String(v ?? ''));
  const yNum = parseInt(String(activeYear || '2026'), 10) || 2026;
  const beStr = fmt(getBuddhistEra(yNum));
  const zodiac = getKhmerZodiac(yNum);
  const sak = getKhmerSak(yNum);
  const kCount = (stats.students?.k || []).length;
  const g1Count = (stats.students?.g1 || []).length;
  const g2Count = (stats.students?.g2 || []).length;
  const g3Count = (stats.students?.g3 || []).length;
  const totalStudents = kCount + g1Count + g2Count + g3Count;

  const mgmt = stats.managementStaff || [];
  const countMgmtType = (type) => mgmt.filter((m) => m.staffType === type).length;
  const nichPhatCount = countMgmtType('និច្ចភត្ត');
  const krabKhanCount = countMgmtType('ក្របខណ្ឌ');
  const contractCount = countMgmtType('កិច្ចសន្យា');
  const volunteerCount = countMgmtType('ស្ម័គ្រចិត្ត');

  const canInline = Boolean(canEdit && onInlineSaveStatsRow);
  const activeEdit = canInline && editState && editState.sheet === activeSheet ? editState : null;
  const closeEdit = () => setEditState(null);
  const commitEdit = () => {
    if (!activeEdit || !onInlineSaveStatsRow) return closeEdit();
    onInlineSaveStatsRow(activeEdit.sheet, activeEdit.rowId, activeEdit.values);
    closeEdit();
  };
  const setVal = (field, val) =>
    setEditState((prev) => (prev ? { ...prev, values: { ...prev.values, [field]: val } } : prev));

  const isSheetLandscape = !['k', 'g1', 'g2', 'g3'].includes(activeSheet);

  return (
    <div
      id={id}
      className={`printable-document${isSheetLandscape ? ' printable-document-landscape' : ''}`}
      data-orientation={isSheetLandscape ? 'landscape' : 'portrait'}
      data-pdf-preserve-layout="true"
      style={{ background: '#ffffff', color: '#000000' }}
    >
        <OfficialSchoolLetterhead
          isLandscape={isSheetLandscape}
          leftLines={['ក្រសួងធម្មការនិងសាសនា', 'មន្ទីរធម្មការនិងសាសនាខេត្តកំពង់ចាម']}
        />

        {/* Sheet 1: ស្ថិតិសង្ខេបសាលា (A4 Landscape — source sheet 1) */}
        {activeSheet === 'summary' && (() => {
          const isEditingSum = Boolean(activeEdit && activeEdit.rowId === 'summary');
          const showSummaryActionCol = Boolean(canInline && isEditingSum);
          return (
            <>
              <div style={{ textAlign: 'center', marginBottom: 10 }}>
                <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 13.8 }}>
                  តារាងស្ថិតិសង្ខេប ថ្នាក់រៀន សមណសិស្ស សិស្ស និងគ្រូ នៃសាលា{stats.schoolName}
                </div>
                <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.2 }}>
                  សម្រាប់ឆ្នាំសិក្សា ព.ស.{beStr} គ.ស.{academicYearRange}
                </div>
              </div>
              <table
                className={`official-grid official-grid-compact${showSummaryActionCol ? ' has-inline-action-col' : ''}`}
                style={{ width: '100%', tableLayout: 'fixed' }}
              >
                <colgroup>
                  <col style={{ width: '2.6%' }} />
                  <col style={{ width: '18.0%' }} />
                  <col style={{ width: '6.4%' }} />
                  <col style={{ width: '7%' }} />
                  <col style={{ width: '7%' }} />
                  <col style={{ width: '3.6%' }} />
                  <col style={{ width: '3.4%' }} />
                  <col style={{ width: '3.6%' }} />
                  <col style={{ width: '3.4%' }} />
                  <col style={{ width: '3.6%' }} />
                  <col style={{ width: '3.4%' }} />
                  <col style={{ width: '3.6%' }} />
                  <col style={{ width: '3.4%' }} />
                  <col style={{ width: '3.6%' }} />
                  <col style={{ width: '3.5%' }} />
                  <col style={{ width: '3.9%' }} />
                  <col style={{ width: '3.9%' }} />
                  <col style={{ width: '4.7%' }} />
                  <col style={{ width: '3.9%' }} />
                  <col style={{ width: '4.1%' }} />
                  <col style={{ width: '3.4%' }} />
                  <InlineActionCol show={showSummaryActionCol} width={30} />
                </colgroup>
                <thead>
                  <tr>
                    <th rowSpan={3} style={{ ...thStyle, fontSize: 10.8, padding: '5px 1px' }}>ល.រ</th>
                    <th rowSpan={3} style={{ ...thStyle, fontSize: 11.2, padding: '5px 2px' }}>ឈ្មោះសាលា</th>
                    <th colSpan={3} style={{ ...thStyle, fontSize: 11.2 }}>ទីតាំងសាលា</th>
                    <th rowSpan={3} style={{ ...thStyle, fontSize: 10.6, padding: '5px 1px' }}>អគារ</th>
                    <th colSpan={10} style={{ ...thStyle, fontSize: 11.2 }}>ចំនួនថ្នាក់ និងសិស្ស</th>
                    <th colSpan={5} style={{ ...thStyle, fontSize: 11.2 }}>ប្រភេទគ្រូ</th>
                    <InlineActionTh show={showSummaryActionCol} rowSpan={3} width={30} />
                  </tr>
                  <tr>
                    <th rowSpan={2} className="official-subth" style={{ ...thSubStyle, fontSize: 10.8 }}>វត្ត</th>
                    <th rowSpan={2} className="official-subth" style={{ ...thSubStyle, fontSize: 10.8 }}>សង្កាត់</th>
                    <th rowSpan={2} className="official-subth" style={{ ...thSubStyle, fontSize: 10.8 }}>ក្រុង</th>
                    <th colSpan={2} className="official-subth" style={{ ...thSubStyle, fontSize: 10.6 }}>មត្តេយ្យ</th>
                    <th colSpan={2} className="official-subth" style={{ ...thSubStyle, fontSize: 10.6 }}>ទី១</th>
                    <th colSpan={2} className="official-subth" style={{ ...thSubStyle, fontSize: 10.6 }}>ទី២</th>
                    <th colSpan={2} className="official-subth" style={{ ...thSubStyle, fontSize: 10.6 }}>ទី៣</th>
                    <th colSpan={2} className="official-subth" style={{ ...thSubStyle, fontSize: 10.6 }}>សរុប</th>
                    <th rowSpan={2} className="official-subth" style={{ ...thSubStyle, fontSize: 10.2, padding: '4px 1px', whiteSpace: 'nowrap' }}>និច្ចភត្ត</th>
                    <th rowSpan={2} className="official-subth" style={{ ...thSubStyle, fontSize: 10.2, padding: '4px 1px', whiteSpace: 'nowrap' }}>ក្របខណ្ឌ</th>
                    <th rowSpan={2} className="official-subth" style={{ ...thSubStyle, fontSize: 10.2, padding: '4px 1px', whiteSpace: 'nowrap' }}>កិច្ចសន្យា</th>
                    <th rowSpan={2} className="official-subth" style={{ ...thSubStyle, fontSize: 10.2, padding: '4px 1px', whiteSpace: 'nowrap' }}>ស្ម័គ្រចិត្ត</th>
                    <th rowSpan={2} className="official-subth" style={{ ...thSubStyle, fontSize: 10.2, padding: '4px 1px', whiteSpace: 'nowrap' }}>សរុប</th>
                  </tr>
                  <tr>
                    {['ថ្នាក់', 'សិស្ស', 'ថ្នាក់', 'សិស្ស', 'ថ្នាក់', 'សិស្ស', 'ថ្នាក់', 'សិស្ស', 'ថ្នាក់', 'សិស្ស'].map((lbl, i) => (
                      <th key={i} className="official-subth" style={{ ...thSubStyle, fontSize: 10.2, padding: '4px 1px' }}>{lbl}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr
                    onDoubleClick={
                      canInline && !isEditingSum
                        ? (e) => {
                            const td = e.target.closest ? e.target.closest('td') : null;
                            const colIdx = td ? Array.prototype.indexOf.call(td.parentNode.children, td) : 1;
                            const map = { 1: 'schoolName', 2: 'pagodaName', 3: 'commune', 4: 'district', 5: 'buildingsCount' };
                            setEditState({
                              sheet: 'summary',
                              rowId: 'summary',
                              focus: map[colIdx] || 'schoolName',
                              values: {
                                schoolName: stats.schoolName || '',
                                pagodaName: stats.pagodaName || '',
                                commune: stats.commune || '',
                                district: stats.district || '',
                                buildingsCount: String(stats.buildingsCount || 2)
                              }
                            });
                          }
                        : undefined
                    }
                    title={canInline && !isEditingSum ? 'ចុចពីរដងដើម្បីកែព័ត៌មានសាលា' : undefined}
                    style={canInline && !isEditingSum ? { cursor: 'pointer' } : undefined}
                  >
                    <td style={{ ...tdStyle, textAlign: 'center', whiteSpace: 'nowrap' }}>{fmt(1)}</td>
                    <td style={{ ...tdStyle, ...(isEditingSum ? {} : getLandscapeCellAutoFitStyle(stats.schoolName, { colPx: 186, baseFontSize: 13, minFontSize: 11.4, allowWrapOverflow: true })), textAlign: 'left', padding: isEditingSum ? '2px 2px' : tdStyle.padding }}>
                      {isEditingSum ? (
                        <InlineCellInput compact align="left" value={activeEdit.values.schoolName} onChange={(v) => setVal('schoolName', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'schoolName'} />
                      ) : stats.schoolName}
                    </td>
                    <td style={{ ...tdStyle, ...(isEditingSum ? {} : getLandscapeCellAutoFitStyle(stats.pagodaName, { colPx: 64, baseFontSize: 13, minFontSize: 11.2, allowWrapOverflow: true })), textAlign: 'center', padding: isEditingSum ? '2px 2px' : tdStyle.padding }}>
                      {isEditingSum ? (
                        <InlineCellInput compact align="center" value={activeEdit.values.pagodaName} onChange={(v) => setVal('pagodaName', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'pagodaName'} />
                      ) : stats.pagodaName}
                    </td>
                    <td style={{ ...tdStyle, ...(isEditingSum ? {} : getLandscapeCellAutoFitStyle(stats.commune, { colPx: 70, baseFontSize: 13, minFontSize: 11.2, allowWrapOverflow: true })), textAlign: 'center', padding: isEditingSum ? '2px 2px' : tdStyle.padding }}>
                      {isEditingSum ? (
                        <InlineCellInput compact align="center" value={activeEdit.values.commune} onChange={(v) => setVal('commune', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'commune'} />
                      ) : stats.commune}
                    </td>
                    <td style={{ ...tdStyle, ...(isEditingSum ? {} : getLandscapeCellAutoFitStyle(stats.district, { colPx: 70, baseFontSize: 13, minFontSize: 11.2, allowWrapOverflow: true })), textAlign: 'center', padding: isEditingSum ? '2px 2px' : tdStyle.padding }}>
                      {isEditingSum ? (
                        <InlineCellInput compact align="center" value={activeEdit.values.district} onChange={(v) => setVal('district', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'district'} />
                      ) : stats.district}
                    </td>
                    <td style={{ ...tdStyle, textAlign: 'center', whiteSpace: 'nowrap', padding: isEditingSum ? '2px 2px' : tdStyle.padding }}>
                      {isEditingSum ? (
                        <InlineCellInput compact align="center" inputMode="numeric" value={activeEdit.values.buildingsCount} onChange={(v) => setVal('buildingsCount', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'buildingsCount'} />
                      ) : fmt(stats.buildingsCount || 2)}
                    </td>
                    <td style={{ ...tdStyle, textAlign: 'center', whiteSpace: 'nowrap' }}>{fmt(1)}</td>
                    <td style={{ ...tdStyle, textAlign: 'center', whiteSpace: 'nowrap' }}>{fmt(kCount)}</td>
                    <td style={{ ...tdStyle, textAlign: 'center', whiteSpace: 'nowrap' }}>{fmt(1)}</td>
                    <td style={{ ...tdStyle, textAlign: 'center', whiteSpace: 'nowrap' }}>{fmt(g1Count)}</td>
                    <td style={{ ...tdStyle, textAlign: 'center', whiteSpace: 'nowrap' }}>{fmt(1)}</td>
                    <td style={{ ...tdStyle, textAlign: 'center', whiteSpace: 'nowrap' }}>{fmt(g2Count)}</td>
                    <td style={{ ...tdStyle, textAlign: 'center', whiteSpace: 'nowrap' }}>{fmt(1)}</td>
                    <td style={{ ...tdStyle, textAlign: 'center', whiteSpace: 'nowrap' }}>{fmt(g3Count)}</td>
                    <td className="official-subtotal-bold" style={{ ...tdStyle, textAlign: 'center', fontWeight: 700, whiteSpace: 'nowrap' }}>{fmt(4)}</td>
                    <td className="official-subtotal-bold" style={{ ...tdStyle, textAlign: 'center', fontWeight: 700, whiteSpace: 'nowrap' }}>{fmt(totalStudents)}</td>
                    <td style={{ ...tdStyle, textAlign: 'center', whiteSpace: 'nowrap' }}>{fmt(nichPhatCount)}</td>
                    <td style={{ ...tdStyle, textAlign: 'center', whiteSpace: 'nowrap' }}>{fmt(krabKhanCount)}</td>
                    <td style={{ ...tdStyle, textAlign: 'center', whiteSpace: 'nowrap' }}>{fmt(contractCount)}</td>
                    <td style={{ ...tdStyle, textAlign: 'center', whiteSpace: 'nowrap' }}>{fmt(volunteerCount)}</td>
                    <td className="official-subtotal-bold" style={{ ...tdStyle, textAlign: 'center', fontWeight: 700, whiteSpace: 'nowrap' }}>{fmt(mgmt.length)}</td>
                    <InlineActionTd show={showSummaryActionCol} isEditing={isEditingSum} onDone={commitEdit} onDelete={null} />
                  </tr>
                </tbody>
              </table>
            </>
          );
        })()}

        {/* Sheet 2: គណៈគ្រប់គ្រង+មន្ត្រី (A4 Landscape — source sheet 2) */}
        {activeSheet === 'mgmt' && (
          <>
            <div style={{ textAlign: 'center', marginBottom: 10 }}>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14 }}>
                បញ្ជីរាយនាមគណៈគ្រប់គ្រង និងមន្ត្រីនៃសាលា{stats.schoolName}
              </div>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.2 }}>
                សម្រាប់ឆ្នាំសិក្សា ព.ស.{beStr} គ.ស.{academicYearRange}
              </div>
            </div>
            <table
              className={`official-grid official-grid-compact${canInline ? ' has-inline-action-col' : ''}`}
              style={{ width: '100%', tableLayout: 'fixed' }}
            >
              <colgroup>
                <col style={{ width: '3.5%' }} />
                <col style={{ width: '14.5%' }} />
                <col style={{ width: '6.5%' }} />
                <col style={{ width: '9.5%' }} />
                <col style={{ width: '9%' }} />
                <col style={{ width: '8%' }} />
                <col style={{ width: '8%' }} />
                <col style={{ width: '12%' }} />
                <col style={{ width: '5.5%' }} />
                <col style={{ width: '5.5%' }} />
                <col style={{ width: '5.5%' }} />
                <col style={{ width: '5.5%' }} />
                <col style={{ width: '7%' }} />
                <InlineActionCol show={canInline} width={30} />
              </colgroup>
              <thead>
                <tr>
                  <th rowSpan={2} style={thStyle}>ល.រ</th>
                  <th rowSpan={2} style={thStyle}>គោត្តនាម-នាម</th>
                  <th rowSpan={2} style={thStyle}>ភេទ</th>
                  <th rowSpan={2} style={thStyle}>ថ្ងៃខែឆ្នាំកំណើត</th>
                  <th colSpan={3} style={thStyle}>ទីកន្លែងបម្រើការងារ</th>
                  <th rowSpan={2} style={thStyle}>តួនាទី</th>
                  <th colSpan={4} style={thStyle}>ប្រភេទមន្ត្រី</th>
                  <th rowSpan={2} style={thStyle}>ផ្សេងៗ</th>
                  <InlineActionTh show={canInline} rowSpan={2} width={30} />
                </tr>
                <tr>
                  <th className="official-subth" style={thSubStyle}>សាលា</th>
                  <th className="official-subth" style={thSubStyle}>សង្កាត់</th>
                  <th className="official-subth" style={thSubStyle}>ក្រុង</th>
                  <th className="official-subth" style={{ ...thSubStyle, fontSize: 11 }}>ក្របខណ្ឌ</th>
                  <th className="official-subth" style={{ ...thSubStyle, fontSize: 11 }}>និច្ចភត្ត</th>
                  <th className="official-subth" style={{ ...thSubStyle, fontSize: 11 }}>កិច្ចសន្យា</th>
                  <th className="official-subth" style={{ ...thSubStyle, fontSize: 11 }}>ស្ម័គ្រចិត្ត</th>
                </tr>
              </thead>
              <tbody>
                {mgmt.map((r, i) => {
                  const isEditing = Boolean(activeEdit && activeEdit.rowId === r.id);
                  const curStaffType = isEditing ? activeEdit.values.staffType : r.staffType;
                  return (
                    <tr
                      key={r.id}
                      onDoubleClick={
                        canInline && !isEditing
                          ? (e) => {
                              const td = e.target.closest ? e.target.closest('td') : null;
                              const colIdx = td ? Array.prototype.indexOf.call(td.parentNode.children, td) : 1;
                              const fields = ['no', 'name', 'gender', 'dob', 'schoolShort', 'commune', 'district', 'role', 't1', 't2', 't3', 't4', 'note'];
                              const focus = fields[colIdx] && !['no', 't1', 't2', 't3', 't4'].includes(fields[colIdx]) ? fields[colIdx] : 'name';
                              setEditState({
                                sheet: 'mgmt',
                                rowId: r.id,
                                focus,
                                values: {
                                  name: r.name || '',
                                  gender: r.gender || 'បព្វជិត',
                                  dob: r.dob || '',
                                  schoolShort: r.schoolShort || '',
                                  commune: r.commune || '',
                                  district: r.district || '',
                                  role: r.role || '',
                                  staffType: r.staffType || 'ស្ម័គ្រចិត្ត',
                                  note: r.note || ''
                                }
                              });
                            }
                          : undefined
                      }
                      title={canInline && !isEditing ? 'ចុចពីរដងដើម្បីកែជួរនេះ' : undefined}
                      style={canInline && !isEditing ? { cursor: 'pointer' } : undefined}
                    >
                      <td style={{ ...tdStyle, textAlign: 'center', whiteSpace: 'nowrap' }}>{fmt(i + 1)}</td>
                      <td style={{ ...tdStyle, ...(isEditing ? {} : getLandscapeCellAutoFitStyle(r.name, { colPx: 142, baseFontSize: 13.2, minFontSize: 11.4, allowWrapOverflow: true })), textAlign: 'left', padding: isEditing ? '2px 2px' : tdStyle.padding }}>
                        {isEditing ? <InlineCellInput compact align="left" value={activeEdit.values.name} onChange={(v) => setVal('name', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'name'} /> : r.name}
                      </td>
                      <td style={{ ...tdStyle, textAlign: 'center', whiteSpace: 'nowrap', padding: isEditing ? '2px 2px' : tdStyle.padding }}>
                        {isEditing ? <InlineCellSelect compact align="center" value={activeEdit.values.gender} options={['បព្វជិត', 'ប្រុស', 'ស្រី']} onChange={(v) => setVal('gender', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'gender'} /> : r.gender}
                      </td>
                      <td style={{ ...tdStyle, ...(isEditing ? {} : getLandscapeCellAutoFitStyle(fmt(r.dob), { colPx: 92, baseFontSize: 13.2, minFontSize: 11.4 })), textAlign: 'center', padding: isEditing ? '2px 2px' : tdStyle.padding }}>
                        {isEditing ? <InlineCellInput compact align="center" value={activeEdit.values.dob} onChange={(v) => setVal('dob', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'dob'} /> : fmt(r.dob)}
                      </td>
                      <td style={{ ...tdStyle, ...(isEditing ? {} : getLandscapeCellAutoFitStyle(r.schoolShort, { colPx: 88, baseFontSize: 13.2, minFontSize: 11.4, allowWrapOverflow: true })), textAlign: 'center', padding: isEditing ? '2px 2px' : tdStyle.padding }}>
                        {isEditing ? <InlineCellInput compact align="center" value={activeEdit.values.schoolShort} onChange={(v) => setVal('schoolShort', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'schoolShort'} /> : r.schoolShort}
                      </td>
                      <td style={{ ...tdStyle, ...(isEditing ? {} : getLandscapeCellAutoFitStyle(r.commune, { colPx: 78, baseFontSize: 13.2, minFontSize: 11.4, allowWrapOverflow: true })), textAlign: 'center', padding: isEditing ? '2px 2px' : tdStyle.padding }}>
                        {isEditing ? <InlineCellInput compact align="center" value={activeEdit.values.commune} onChange={(v) => setVal('commune', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'commune'} /> : r.commune}
                      </td>
                      <td style={{ ...tdStyle, ...(isEditing ? {} : getLandscapeCellAutoFitStyle(r.district, { colPx: 78, baseFontSize: 13.2, minFontSize: 11.4, allowWrapOverflow: true })), textAlign: 'center', padding: isEditing ? '2px 2px' : tdStyle.padding }}>
                        {isEditing ? <InlineCellInput compact align="center" value={activeEdit.values.district} onChange={(v) => setVal('district', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'district'} /> : r.district}
                      </td>
                      <td style={{ ...tdStyle, ...(isEditing ? {} : getLandscapeCellAutoFitStyle(r.role, { colPx: 118, baseFontSize: 13.2, minFontSize: 11.4, allowWrapOverflow: true })), textAlign: 'left', padding: isEditing ? '2px 2px' : tdStyle.padding }}>
                        {isEditing ? <InlineCellInput compact align="left" value={activeEdit.values.role} onChange={(v) => setVal('role', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'role'} /> : r.role}
                      </td>
                      {['ក្របខណ្ឌ', 'និច្ចភត្ត', 'កិច្ចសន្យា', 'ស្ម័គ្រចិត្ត'].map((tName) => (
                        <td
                          key={tName}
                          className="official-subtotal-bold"
                          onClick={isEditing ? () => setVal('staffType', tName) : undefined}
                          title={isEditing ? `ចុចជ្រើសរើស «${tName}»` : undefined}
                          style={{
                            ...tdStyle,
                            textAlign: 'center',
                            fontWeight: 700,
                            whiteSpace: 'nowrap',
                            cursor: isEditing ? 'pointer' : undefined,
                            background: isEditing && curStaffType === tName ? '#fef3c7' : tdStyle.background
                          }}
                        >
                          {curStaffType === tName ? '✔' : isEditing ? '○' : ''}
                        </td>
                      ))}
                      <td style={{ ...tdStyle, ...(isEditing ? {} : getLandscapeCellAutoFitStyle(r.note, { colPx: 68, baseFontSize: 13.2, minFontSize: 11.4, allowWrapOverflow: true })), textAlign: 'center', padding: isEditing ? '2px 2px' : tdStyle.padding }}>
                        {isEditing ? <InlineCellInput compact align="center" value={activeEdit.values.note} onChange={(v) => setVal('note', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'note'} /> : r.note}
                      </td>
                      <InlineActionTd
                        show={canInline}
                        isEditing={isEditing}
                        onDone={commitEdit}
                        onDelete={onDeleteStatsRow ? () => onDeleteStatsRow('mgmt', r) : null}
                      />
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </>
        )}

        {/* Sheet 3: ឈ្មោះគ្រូពុ.បឋម (A4 Landscape — source sheet 3) */}
        {activeSheet === 'teachers' && (
          <>
            <div style={{ textAlign: 'center', marginBottom: 10 }}>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14 }}>
                បញ្ជីរាយព្រះនាម-នាមគ្រូបង្រៀននៅសាលា{stats.schoolName}
              </div>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.2 }}>
                សម្រាប់ឆ្នាំសិក្សា ព.ស.{beStr} គ.ស.{academicYearRange}
              </div>
            </div>
            <table
              className={`official-grid official-grid-compact${canInline ? ' has-inline-action-col' : ''}`}
              style={{ width: '100%', tableLayout: 'fixed' }}
            >
              <colgroup>
                <col style={{ width: '3.5%' }} />
                <col style={{ width: '14.5%' }} />
                <col style={{ width: '6.5%' }} />
                <col style={{ width: '9.5%' }} />
                <col style={{ width: '8%' }} />
                <col style={{ width: '7.5%' }} />
                <col style={{ width: '7.5%' }} />
                <col style={{ width: '9%' }} />
                <col style={{ width: '10.5%' }} />
                <col style={{ width: '5.5%' }} />
                <col style={{ width: '5.5%' }} />
                <col style={{ width: '5.5%' }} />
                <col style={{ width: '7%' }} />
                <InlineActionCol show={canInline} width={30} />
              </colgroup>
              <thead>
                <tr>
                  <th rowSpan={2} style={thStyle}>ល.រ</th>
                  <th rowSpan={2} style={thStyle}>គោត្តនាម-នាម</th>
                  <th rowSpan={2} style={thStyle}>ភេទ</th>
                  <th rowSpan={2} style={thStyle}>ថ្ងៃខែឆ្នាំកំណើត</th>
                  <th colSpan={3} style={thStyle}>ទីកន្លែងបង្រៀន</th>
                  <th rowSpan={2} style={thStyle}>កម្រិតវប្បធម៌</th>
                  <th rowSpan={2} style={thStyle}>មុខវិជ្ជាបង្រៀន</th>
                  <th colSpan={3} style={thStyle}>ប្រភេទគ្រូ</th>
                  <th rowSpan={2} style={thStyle}>ផ្សេងៗ</th>
                  <InlineActionTh show={canInline} rowSpan={2} width={30} />
                </tr>
                <tr>
                  <th className="official-subth" style={thSubStyle}>សាលា</th>
                  <th className="official-subth" style={thSubStyle}>សង្កាត់</th>
                  <th className="official-subth" style={thSubStyle}>ក្រុង</th>
                  <th className="official-subth" style={{ ...thSubStyle, fontSize: 11 }}>ក្របខណ្ឌ</th>
                  <th className="official-subth" style={{ ...thSubStyle, fontSize: 11 }}>កិច្ចសន្យា</th>
                  <th className="official-subth" style={{ ...thSubStyle, fontSize: 11 }}>ស្ម័គ្រចិត្ត</th>
                </tr>
              </thead>
              <tbody>
                {(stats.teachers || []).map((r, i) => {
                  const isEditing = Boolean(activeEdit && activeEdit.rowId === r.id);
                  const curTeacherType = isEditing ? activeEdit.values.teacherType : r.teacherType;
                  return (
                    <tr
                      key={r.id}
                      onDoubleClick={
                        canInline && !isEditing
                          ? (e) => {
                              const td = e.target.closest ? e.target.closest('td') : null;
                              const colIdx = td ? Array.prototype.indexOf.call(td.parentNode.children, td) : 1;
                              const fields = ['no', 'name', 'gender', 'dob', 'schoolShort', 'commune', 'district', 'education', 'subject', 't1', 't2', 't3', 'note'];
                              const focus = fields[colIdx] && !['no', 't1', 't2', 't3'].includes(fields[colIdx]) ? fields[colIdx] : 'name';
                              setEditState({
                                sheet: 'teachers',
                                rowId: r.id,
                                focus,
                                values: {
                                  name: r.name || '',
                                  gender: r.gender || 'បព្វជិត',
                                  dob: r.dob || '',
                                  schoolShort: r.schoolShort || '',
                                  commune: r.commune || '',
                                  district: r.district || '',
                                  education: r.education || '',
                                  subject: r.subject || '',
                                  teacherType: r.teacherType || 'ស្ម័គ្រចិត្ត',
                                  note: r.note || ''
                                }
                              });
                            }
                          : undefined
                      }
                      title={canInline && !isEditing ? 'ចុចពីរដងដើម្បីកែជួរនេះ' : undefined}
                      style={canInline && !isEditing ? { cursor: 'pointer' } : undefined}
                    >
                      <td style={{ ...tdStyle, textAlign: 'center', whiteSpace: 'nowrap' }}>{fmt(i + 1)}</td>
                      <td style={{ ...tdStyle, ...(isEditing ? {} : getLandscapeCellAutoFitStyle(r.name, { colPx: 142, baseFontSize: 13.2, minFontSize: 11.4, allowWrapOverflow: true })), textAlign: 'left', padding: isEditing ? '2px 2px' : tdStyle.padding }}>
                        {isEditing ? <InlineCellInput compact align="left" value={activeEdit.values.name} onChange={(v) => setVal('name', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'name'} /> : r.name}
                      </td>
                      <td style={{ ...tdStyle, textAlign: 'center', whiteSpace: 'nowrap', padding: isEditing ? '2px 2px' : tdStyle.padding }}>
                        {isEditing ? <InlineCellSelect compact align="center" value={activeEdit.values.gender} options={['បព្វជិត', 'ប្រុស', 'ស្រី']} onChange={(v) => setVal('gender', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'gender'} /> : r.gender}
                      </td>
                      <td style={{ ...tdStyle, ...(isEditing ? {} : getLandscapeCellAutoFitStyle(fmt(r.dob), { colPx: 92, baseFontSize: 13.2, minFontSize: 11.4 })), textAlign: 'center', padding: isEditing ? '2px 2px' : tdStyle.padding }}>
                        {isEditing ? <InlineCellInput compact align="center" value={activeEdit.values.dob} onChange={(v) => setVal('dob', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'dob'} /> : fmt(r.dob)}
                      </td>
                      <td style={{ ...tdStyle, ...(isEditing ? {} : getLandscapeCellAutoFitStyle(r.schoolShort, { colPx: 78, baseFontSize: 13.2, minFontSize: 11.4, allowWrapOverflow: true })), textAlign: 'center', padding: isEditing ? '2px 2px' : tdStyle.padding }}>
                        {isEditing ? <InlineCellInput compact align="center" value={activeEdit.values.schoolShort} onChange={(v) => setVal('schoolShort', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'schoolShort'} /> : r.schoolShort}
                      </td>
                      <td style={{ ...tdStyle, ...(isEditing ? {} : getLandscapeCellAutoFitStyle(r.commune, { colPx: 73, baseFontSize: 13.2, minFontSize: 11.4, allowWrapOverflow: true })), textAlign: 'center', padding: isEditing ? '2px 2px' : tdStyle.padding }}>
                        {isEditing ? <InlineCellInput compact align="center" value={activeEdit.values.commune} onChange={(v) => setVal('commune', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'commune'} /> : r.commune}
                      </td>
                      <td style={{ ...tdStyle, ...(isEditing ? {} : getLandscapeCellAutoFitStyle(r.district, { colPx: 73, baseFontSize: 13.2, minFontSize: 11.4, allowWrapOverflow: true })), textAlign: 'center', padding: isEditing ? '2px 2px' : tdStyle.padding }}>
                        {isEditing ? <InlineCellInput compact align="center" value={activeEdit.values.district} onChange={(v) => setVal('district', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'district'} /> : r.district}
                      </td>
                      <td style={{ ...tdStyle, ...(isEditing ? {} : getLandscapeCellAutoFitStyle(r.education, { colPx: 88, baseFontSize: 13.2, minFontSize: 11.4, allowWrapOverflow: true })), textAlign: 'center', padding: isEditing ? '2px 2px' : tdStyle.padding }}>
                        {isEditing ? <InlineCellInput compact align="center" value={activeEdit.values.education} onChange={(v) => setVal('education', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'education'} /> : r.education}
                      </td>
                      <td style={{ ...tdStyle, ...(isEditing ? {} : getLandscapeCellAutoFitStyle(r.subject, { colPx: 102, baseFontSize: 13.2, minFontSize: 11.4, allowWrapOverflow: true })), textAlign: 'center', padding: isEditing ? '2px 2px' : tdStyle.padding }}>
                        {isEditing ? <InlineCellInput compact align="center" value={activeEdit.values.subject} onChange={(v) => setVal('subject', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'subject'} /> : r.subject}
                      </td>
                      {['ក្របខណ្ឌ', 'កិច្ចសន្យា', 'ស្ម័គ្រចិត្ត'].map((tName) => (
                        <td
                          key={tName}
                          className="official-subtotal-bold"
                          onClick={isEditing ? () => setVal('teacherType', tName) : undefined}
                          title={isEditing ? `ចុចជ្រើសរើស «${tName}»` : undefined}
                          style={{
                            ...tdStyle,
                            textAlign: 'center',
                            fontWeight: 700,
                            whiteSpace: 'nowrap',
                            cursor: isEditing ? 'pointer' : undefined,
                            background: isEditing && curTeacherType === tName ? '#fef3c7' : tdStyle.background
                          }}
                        >
                          {curTeacherType === tName ? '✔' : isEditing ? '○' : ''}
                        </td>
                      ))}
                      <td style={{ ...tdStyle, ...(isEditing ? {} : getLandscapeCellAutoFitStyle(r.note, { colPx: 68, baseFontSize: 13.2, minFontSize: 11.4, allowWrapOverflow: true })), textAlign: 'center', padding: isEditing ? '2px 2px' : tdStyle.padding }}>
                        {isEditing ? <InlineCellInput compact align="center" value={activeEdit.values.note} onChange={(v) => setVal('note', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'note'} /> : r.note}
                      </td>
                      <InlineActionTd
                        show={canInline}
                        isEditing={isEditing}
                        onDone={commitEdit}
                        onDelete={onDeleteStatsRow ? () => onDeleteStatsRow('teachers', r) : null}
                      />
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </>
        )}

        {/* Sheets 4-7: សមណសិស្ស ៤ ថ្នាក់ (A4 Portrait — source sheets 4-7; Edit-only archive) */}
        {['k', 'g1', 'g2', 'g3'].includes(activeSheet) && (() => {
          const showStudentActionCol = Boolean(canInline && activeEdit);
          return (
          <>
            <div style={{ textAlign: 'center', marginBottom: 8 }}>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.8 }}>
                បញ្ជីរាយព្រះនាម-នាមសមណសិស្ស/សិស្ស នៅសាលា{stats.schoolName}
              </div>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 11.6 }}>
                សម្រាប់ឆ្នាំសិក្សា ព.ស.{beStr} គ.ស.{academicYearRange}
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 11.4, marginBottom: 5 }}>
              <span>ក្រុងកំពង់ចាម វត្តខេមវ័ន(បឹងស្នាយ)</span>
              <span>{CLASS_KEYS.find((c) => c.id === activeSheet)?.label}</span>
            </div>
            <table
              className={`official-grid official-grid-compact${showStudentActionCol ? ' has-inline-action-col' : ''}`}
              style={{ width: '100%', tableLayout: 'fixed' }}
            >
              <colgroup>
                <col style={{ width: '4.5%' }} />
                <col style={{ width: '20%' }} />
                <col style={{ width: '8%' }} />
                <col style={{ width: '14%' }} />
                <col style={{ width: '5.5%' }} />
                <col style={{ width: '13.5%' }} />
                <col style={{ width: '13.5%' }} />
                <col style={{ width: '13.5%' }} />
                <col style={{ width: '7.5%' }} />
                <InlineActionCol show={showStudentActionCol} width={28} />
              </colgroup>
              <thead>
                <tr>
                  <th rowSpan={2} style={thPortraitStyle}>ល.រ</th>
                  <th rowSpan={2} style={thPortraitStyle}>គោត្តនាម-នាម</th>
                  <th rowSpan={2} style={thPortraitStyle}>ភេទ</th>
                  <th rowSpan={2} style={thPortraitStyle}>ថ្ងៃខែឆ្នាំកំណើត</th>
                  <th rowSpan={2} style={thPortraitStyle}>អាយុ</th>
                  <th colSpan={3} style={thPortraitStyle}>ទីកន្លែងកំណើត</th>
                  <th rowSpan={2} style={thPortraitStyle}>ផ្សេងៗ</th>
                  <InlineActionTh show={showStudentActionCol} rowSpan={2} width={28} />
                </tr>
                <tr>
                  <th className="official-subth" style={thPortraitSubStyle}>ឃុំ/សង្កាត់</th>
                  <th className="official-subth" style={thPortraitSubStyle}>ក្រុង/ស្រុក</th>
                  <th className="official-subth" style={thPortraitSubStyle}>រាជធានី/ខេត្ត</th>
                </tr>
              </thead>
              <tbody>
                {(stats.students?.[activeSheet] || []).map((r, i) => {
                  const isEditing = Boolean(activeEdit && activeEdit.rowId === r.id);
                  const nameKey = normalizeStudentNameKey(r?.name);
                  const isRemoved = Boolean(
                    r?.removedFromActive ||
                      (activeMasterNameSet && activeMasterNameSet.size > 0 && nameKey && !activeMasterNameSet.has(nameKey))
                  );
                  const studentTdStyle = tdPortraitStyle;
                  return (
                    <tr
                      key={r.id}
                      className={isRemoved && !isExportingPdf ? 'student-profile-removed-row' : undefined}
                      onDoubleClick={
                        canInline && !isEditing
                          ? (e) => {
                              const td = e.target.closest ? e.target.closest('td') : null;
                              const colIdx = td ? Array.prototype.indexOf.call(td.parentNode.children, td) : 1;
                              const fields = ['no', 'name', 'gender', 'dob', 'age', 'commune', 'district', 'province', 'note'];
                              const focus = fields[colIdx] && fields[colIdx] !== 'no' ? fields[colIdx] : 'name';
                              setEditState({
                                sheet: activeSheet,
                                rowId: r.id,
                                focus,
                                values: {
                                  name: r.name || '',
                                  gender: r.gender || 'បព្វជិត',
                                  dob: r.dob || '',
                                  age: r.age || '',
                                  commune: r.commune || '',
                                  district: r.district || '',
                                  province: r.province || '',
                                  note: r.note || ''
                                }
                              });
                            }
                          : undefined
                      }
                      title={
                        canInline && !isEditing
                          ? isRemoved
                            ? 'សមណសិស្សនេះត្រូវបានលុបចោល/បោះបង់ពីបញ្ជីសកម្ម (រក្សាទុកជាឯកសារចងក្រង — ព្រីន/PDF ចេញស-ខ្មៅ) • ចុចពីរដងដើម្បីកែ'
                            : 'ចុចពីរដងដើម្បីកែជួរនេះ'
                          : undefined
                      }
                      style={canInline && !isEditing ? { cursor: 'pointer' } : undefined}
                    >
                      <td style={{ ...studentTdStyle, textAlign: 'center', whiteSpace: 'nowrap' }}>{fmt(i + 1)}</td>
                      <td style={{ ...studentTdStyle, ...(isEditing ? {} : getLandscapeCellAutoFitStyle(r.name, { colPx: 134, baseFontSize: 12.8, minFontSize: 10.6 })), textAlign: 'left', padding: isEditing ? '2px 2px' : studentTdStyle.padding }}>
                        {isEditing ? <InlineCellInput compact align="left" value={activeEdit.values.name} onChange={(v) => setVal('name', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'name'} /> : r.name}
                      </td>
                      <td style={{ ...studentTdStyle, textAlign: 'center', whiteSpace: 'nowrap', padding: isEditing ? '2px 2px' : studentTdStyle.padding }}>
                        {isEditing ? <InlineCellSelect compact align="center" value={activeEdit.values.gender} options={['បព្វជិត', 'ប្រុស', 'ស្រី']} onChange={(v) => setVal('gender', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'gender'} /> : r.gender}
                      </td>
                      <td style={{ ...studentTdStyle, ...(isEditing ? {} : getLandscapeCellAutoFitStyle(fmt(r.dob), { colPx: 94, baseFontSize: 12.2, minFontSize: 10.4 })), textAlign: 'center', padding: isEditing ? '2px 2px' : '2px 1.5px' }}>
                        {isEditing ? <InlineCellInput compact align="center" value={activeEdit.values.dob} onChange={(v) => setVal('dob', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'dob'} /> : fmt(r.dob)}
                      </td>
                      <td style={{ ...studentTdStyle, textAlign: 'center', whiteSpace: 'nowrap', padding: isEditing ? '2px 2px' : studentTdStyle.padding }}>
                        {isEditing ? <InlineCellInput compact align="center" value={activeEdit.values.age} onChange={(v) => setVal('age', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'age'} /> : fmt(r.age)}
                      </td>
                      <td style={{ ...studentTdStyle, ...(isEditing ? {} : getLandscapeCellAutoFitStyle(r.commune, { colPx: 90, baseFontSize: 12.6, minFontSize: 10.4 })), textAlign: 'center', padding: isEditing ? '2px 2px' : studentTdStyle.padding }}>
                        {isEditing ? <InlineCellInput compact align="center" value={activeEdit.values.commune} onChange={(v) => setVal('commune', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'commune'} /> : r.commune}
                      </td>
                      <td style={{ ...studentTdStyle, ...(isEditing ? {} : getLandscapeCellAutoFitStyle(r.district, { colPx: 90, baseFontSize: 12.6, minFontSize: 10.4 })), textAlign: 'center', padding: isEditing ? '2px 2px' : studentTdStyle.padding }}>
                        {isEditing ? <InlineCellInput compact align="center" value={activeEdit.values.district} onChange={(v) => setVal('district', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'district'} /> : r.district}
                      </td>
                      <td style={{ ...studentTdStyle, ...(isEditing ? {} : getLandscapeCellAutoFitStyle(r.province, { colPx: 90, baseFontSize: 12.6, minFontSize: 10.4 })), textAlign: 'center', padding: isEditing ? '2px 2px' : studentTdStyle.padding }}>
                        {isEditing ? <InlineCellInput compact align="center" value={activeEdit.values.province} onChange={(v) => setVal('province', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'province'} /> : r.province}
                      </td>
                      <td style={{ ...studentTdStyle, ...(isEditing ? {} : getLandscapeCellAutoFitStyle(r.note, { colPx: 50, baseFontSize: 12.2, minFontSize: 10.2 })), textAlign: 'center', padding: isEditing ? '2px 2px' : studentTdStyle.padding }}>
                        {isEditing ? <InlineCellInput compact align="center" value={activeEdit.values.note} onChange={(v) => setVal('note', v)} onEnter={commitEdit} onEscape={closeEdit} autoFocus={activeEdit.focus === 'note'} /> : r.note}
                      </td>
                      <InlineActionTd
                        show={showStudentActionCol}
                        isEditing={isEditing}
                        onDone={commitEdit}
                        onDelete={null}
                      />
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </>
          );
        })()}

        {/* Official Dual Signature Block (Sheets 1-7: Director left with dates + Maker right with dates) */}
        <div
          className="signature-block avoid-break"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            marginTop: isSheetLandscape ? 14 : 18,
            lineHeight: DOC_TYPOGRAPHY.signatureDate.lineHeight
          }}
        >
          <div style={{ width: '48%', textAlign: 'center', paddingTop: 12 }}>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: DOC_TYPOGRAPHY.motto.screenPx, whiteSpace: 'nowrap' }}>
              បានឃើញ និងឯកភាព
            </div>
            <div style={{ ...getDottedBlankStyle('meta'), whiteSpace: 'nowrap' }}>
              ថ្ងៃ................ ខែ........... ឆ្នាំ{zodiac} {sak} ព.ស.{beStr}
            </div>
            <div style={{ ...getDottedBlankStyle('meta'), whiteSpace: 'nowrap' }}>
              ត្រូវនឹងថ្ងៃទី.......... ខែ.......... ឆ្នាំ{fmt(yNum)}
            </div>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: DOC_TYPOGRAPHY.signatureTitle.screenPx, marginTop: 4, whiteSpace: 'nowrap' }}>
              នាយកសាលា
            </div>
          </div>
          <div style={{ width: '48%', textAlign: 'center' }}>
            <div style={{ ...getDottedBlankStyle('meta'), whiteSpace: 'nowrap' }}>
              ថ្ងៃ................ ខែ........... ឆ្នាំ{zodiac} {sak} ព.ស.{beStr}
            </div>
            <div style={{ ...getDottedBlankStyle('meta'), whiteSpace: 'nowrap' }}>
              ត្រូវនឹងថ្ងៃទី.......... ខែ.......... ឆ្នាំ{fmt(yNum)}
            </div>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: DOC_TYPOGRAPHY.signatureTitle.screenPx, marginTop: 4, whiteSpace: 'nowrap' }}>
              អ្នកធ្វើតារាង
            </div>
          </div>
        </div>
    </div>
  );
}

const inputStyle = { width: '100%', height: 36, padding: '0 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13, fontFamily: 'inherit', boxSizing: 'border-box', background: '#ffffff', color: '#0f172a' };
const labelStyle = { display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 4 };

export default function SchoolClassroomAdminView({
  activeYear = '2026',
  adminReports = {},
  studentMaster = [],
  useKhmerNumerals = true,
  isMobile = false,
  mobilePreviewA4 = false,
  canEdit = true,
  canDownloadPdf = true,
  canExportOffice = true,
  onPrint,
  onUpdateAdminReport,
  onBackToMain
}) {
  const [mainTab, setMainTab] = useState('school_inv'); // 'school_inv' | 'class_inv' | 'stats' | 'internal_rules' | 'action_plan'
  const [classInvKey, setClassInvKey] = useState('k');
  const [statsSheet, setStatsSheet] = useState('summary');
  const [searchQuery, setSearchQuery] = useState('');
  const [roomFilter, setRoomFilter] = useState('all');
  const [ownerFilter, setOwnerFilter] = useState('all');
  const [modal, setModal] = useState(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const toastRef = useRef(null);
  const { viewportWidth, headerHeight } = useDockedEditViewport(isMobile);

  const isDrawerOpen = Boolean(canEdit && modal && !isExportingPdf);
  const pcDockedLayout = useMemo(
    () =>
      computePcDockedLayout({
        isMobile,
        enabled: isDrawerOpen,
        isWide: false,
        viewportWidth
      }),
    [isMobile, isDrawerOpen, viewportWidth]
  );

  const showToast = useCallback((msg) => {
    setToastMsg(msg);
    if (toastRef.current) clearTimeout(toastRef.current);
    toastRef.current = setTimeout(() => setToastMsg(''), 2600);
  }, []);

  const yNum = parseInt(String(activeYear || '2026'), 10) || 2026;
  const fmtNum = (n) => (useKhmerNumerals ? toKhmerDigits(n) : String(n));
  const academicYearRange = `${fmtNum(yNum)}-${fmtNum(yNum + 1)}`;

  const storageKey = getSchoolAdminStorageKey(activeYear);
  const rawSaved = adminReports?.[storageKey] || null;

  const data = useMemo(() => ({
    schoolInventory: Array.isArray(rawSaved?.schoolInventory) ? rawSaved.schoolInventory : INITIAL_SCHOOL_INVENTORY_2026,
    classInventories: rawSaved?.classInventories || INITIAL_CLASS_INVENTORIES_2026,
    stats: rawSaved?.stats || INITIAL_PRIMARY_STATS_2026,
    internalRules: rawSaved?.internalRules?.blocks ? rawSaved.internalRules : INITIAL_INTERNAL_RULES_2026,
    actionPlan: rawSaved?.actionPlan?.activities ? rawSaved.actionPlan : INITIAL_ACTION_PLAN_2026
  }), [rawSaved]);

  const commit = useCallback(
    (nextData, msg) => {
      if (typeof onUpdateAdminReport !== 'function') return;
      onUpdateAdminReport(storageKey, { id: `admin-${storageKey}`, schoolAdminV1: true, ...nextData });
      if (msg) showToast(msg);
    },
    [onUpdateAdminReport, storageKey, showToast]
  );

  const uniqueRooms = useMemo(
    () => Array.from(new Set((data.schoolInventory || []).map((i) => i.location).filter(Boolean))),
    [data.schoolInventory]
  );

  const filteredSchoolInv = useMemo(() => {
    const byRoom = (data.schoolInventory || []).filter(
      (item) => roomFilter === 'all' || item.location === roomFilter
    );
    return filterAndRankKhmerSearch(byRoom, searchQuery, (item) => [
      item.description,
      item.category,
      item.assetCode,
      item.location
    ]);
  }, [data.schoolInventory, roomFilter, searchQuery]);

  const totalSchoolUsd = useMemo(
    () => filteredSchoolInv.reduce((sum, i) => sum + parseUsdValue(i.priceText), 0),
    [filteredSchoolInv]
  );

  const uniquePlanOwners = useMemo(
    () => Array.from(new Set((data.actionPlan?.activities || []).map((a) => String(a.owner || '').trim()).filter(Boolean))),
    [data.actionPlan]
  );

  const filteredActionPlanActivities = useMemo(() => {
    const byOwner = (data.actionPlan?.activities || []).filter(
      (item) => ownerFilter === 'all' || String(item.owner || '').trim() === ownerFilter
    );
    return filterAndRankKhmerSearch(byOwner, searchQuery, (item) => [
      item.description,
      item.owner,
      item.note,
      item.no
    ]);
  }, [data.actionPlan, ownerFilter, searchQuery]);

  const activeClassInvItems = data.classInventories?.[classInvKey] || [];
  const activeClassLabel = CLASS_KEYS.find((c) => c.id === classInvKey)?.label || '';

  const activeMasterNameSet = useMemo(() => {
    const set = new Set();
    (studentMaster || []).forEach((s) => {
      const k = normalizeStudentNameKey(s?.name);
      if (k) set.add(k);
      if (Array.isArray(s?.aliases)) {
        s.aliases.forEach((al) => {
          const ak = normalizeStudentNameKey(al);
          if (ak) set.add(ak);
        });
      }
    });
    return set;
  }, [studentMaster]);

  const isStatsStudentRemoved = useCallback(
    (row) => {
      const nameKey = normalizeStudentNameKey(row?.name);
      return Boolean(
        row?.removedFromActive ||
          (activeMasterNameSet.size > 0 && nameKey && !activeMasterNameSet.has(nameKey))
      );
    },
    [activeMasterNameSet]
  );

  const isStatsStudentSheet = mainTab === 'stats' && ['k', 'g1', 'g2', 'g3'].includes(statsSheet);
  const activeStatsStudentRows = useMemo(
    () => (isStatsStudentSheet ? (data.stats?.students?.[statsSheet] || []) : []),
    [isStatsStudentSheet, data.stats, statsSheet]
  );
  const removedInActiveStatsGradeCount = useMemo(
    () => activeStatsStudentRows.filter((r) => isStatsStudentRemoved(r)).length,
    [activeStatsStudentRows, isStatsStudentRemoved]
  );

  const openAddItem = () => {
    if (mainTab === 'school_inv') {
      setModal({
        type: 'school_inv',
        isNew: true,
        form: { id: `sinv-${Date.now()}`, category: 'សម្ភារៈការិយាល័យ', description: '', date: '', location: 'ទីចាត់ការ', assetCode: '', serialCode: '', quantity: '1', priceText: '0$', condition: 'ល្អ' }
      });
    } else if (mainTab === 'class_inv') {
      setModal({
        type: 'class_inv',
        isNew: true,
        form: { id: `cinv-${classInvKey}-${Date.now()}`, name: '', quantity: '១', note: '' }
      });
    } else if (mainTab === 'internal_rules') {
      setModal({
        type: 'rules_block',
        isNew: true,
        form: { id: `rb-${Date.now()}`, kind: 'bullet', label: '', text: '' }
      });
    } else if (mainTab === 'action_plan') {
      setModal({
        type: 'action_plan_row',
        isNew: true,
        form: {
          id: `ap-${Date.now()}`,
          no: String((data.actionPlan?.activities?.length || 0) + 1),
          description: '',
          owner: 'រដ្ឋបាល',
          budget: '',
          months: Array(12).fill(false),
          note: ''
        }
      });
    } else if (statsSheet === 'mgmt') {
      setModal({
        type: 'mgmt',
        isNew: true,
        form: { id: `mgmt-${Date.now()}`, name: '', gender: 'បព្វជិត', dob: '', schoolShort: 'ព.ប.ហ.ណ', commune: 'សំបួរមាស', district: 'កំពង់ចាម', role: 'គ្រូបង្រៀន', staffType: 'ស្ម័គ្រចិត្ត', note: '' }
      });
    } else if (statsSheet === 'teachers') {
      setModal({
        type: 'teachers',
        isNew: true,
        form: { id: `pt-${Date.now()}`, name: '', gender: 'បព្វជិត', dob: '', schoolShort: 'ព.ប.ហ.ណ', commune: 'សំបួរមាស', district: 'កំពង់ចាម', education: '', subject: '', teacherType: 'ស្ម័គ្រចិត្ត', note: '' }
      });
    } else if (['k', 'g1', 'g2', 'g3'].includes(statsSheet)) {
      setModal({
        type: 'stats_student',
        gradeKey: statsSheet,
        isNew: true,
        form: { id: `st-${statsSheet}-${Date.now()}`, name: '', gender: 'បព្វជិត', dob: '', age: '', commune: '', district: '', province: 'កំពង់ចាម', note: '' }
      });
    }
  };

  const handleSaveModal = () => {
    if (!modal) return;
    if (modal.type === 'school_inv') {
      const list = modal.isNew
        ? [...data.schoolInventory, modal.form]
        : data.schoolInventory.map((x) => (x.id === modal.form.id ? modal.form : x));
      commit({ ...data, schoolInventory: list }, 'បានរក្សាទុកសម្ភារៈសាលា');
    } else if (modal.type === 'class_inv') {
      const cur = data.classInventories[classInvKey] || [];
      const next = modal.isNew ? [...cur, modal.form] : cur.map((x) => (x.id === modal.form.id ? modal.form : x));
      commit({ ...data, classInventories: { ...data.classInventories, [classInvKey]: next } }, 'បានរក្សាទុកសម្ភារៈថ្នាក់រៀន');
    } else if (modal.type === 'mgmt') {
      const cur = data.stats.managementStaff || [];
      const next = modal.isNew ? [...cur, modal.form] : cur.map((x) => (x.id === modal.form.id ? modal.form : x));
      commit({ ...data, stats: { ...data.stats, managementStaff: next } }, 'បានរក្សាទុកបញ្ជីគណៈគ្រប់គ្រង');
    } else if (modal.type === 'teachers') {
      const cur = data.stats.teachers || [];
      const next = modal.isNew ? [...cur, modal.form] : cur.map((x) => (x.id === modal.form.id ? modal.form : x));
      commit({ ...data, stats: { ...data.stats, teachers: next } }, 'បានរក្សាទុកបញ្ជីគ្រូបង្រៀន');
    } else if (modal.type === 'stats_student') {
      const gKey = modal.gradeKey;
      const cur = data.stats.students?.[gKey] || [];
      const next = modal.isNew ? [...cur, modal.form] : cur.map((x) => (x.id === modal.form.id ? modal.form : x));
      commit({ ...data, stats: { ...data.stats, students: { ...data.stats.students, [gKey]: next } } }, 'បានរក្សាទុកបញ្ជីសមណសិស្ស');
    } else if (modal.type === 'rules_block') {
      const cur = data.internalRules?.blocks || [];
      const nextBlocks = modal.isNew ? [...cur, modal.form] : cur.map((x) => (x.id === modal.form.id ? modal.form : x));
      commit({ ...data, internalRules: { ...data.internalRules, blocks: nextBlocks } }, 'បានរក្សាទុកបទបញ្ជាផ្ទៃសាលា');
    } else if (modal.type === 'rules_meta') {
      const nextPreamble = String(modal.form.preambleText || '')
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      const nextCc = String(modal.form.ccText || '')
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      commit(
        {
          ...data,
          internalRules: {
            ...data.internalRules,
            docNo: modal.form.docNo,
            signatureLunar: modal.form.signatureLunar,
            signatureSolar: modal.form.signatureSolar,
            signatureRole: modal.form.signatureRole,
            signatureName: modal.form.signatureName,
            showOfficialStamp: Boolean(modal.form.showOfficialStamp),
            preamble: nextPreamble,
            ccItems: nextCc
          }
        },
        'បានរក្សាទុកក្បាល និងហត្ថលេខាបទបញ្ជា'
      );
    } else if (modal.type === 'action_plan_row') {
      const cur = data.actionPlan?.activities || [];
      const nextActs = modal.isNew ? [...cur, modal.form] : cur.map((x) => (x.id === modal.form.id ? modal.form : x));
      commit({ ...data, actionPlan: { ...data.actionPlan, activities: nextActs } }, 'បានរក្សាទុកសកម្មភាពផែនការ');
    } else if (modal.type === 'action_plan_meta') {
      commit(
        {
          ...data,
          actionPlan: {
            ...data.actionPlan,
            title: modal.form.title,
            leftRefLine: modal.form.leftRefLine,
            leftApproveLine: modal.form.leftApproveLine,
            leftRole: modal.form.leftRole,
            rightLunar: modal.form.rightLunar,
            rightSolar: modal.form.rightSolar,
            rightRoleLine1: modal.form.rightRoleLine1,
            rightRoleLine2: modal.form.rightRoleLine2,
            showOfficialStamp: Boolean(modal.form.showOfficialStamp)
          }
        },
        'បានរក្សាទុកក្បាល និងហត្ថលេខាផែនការ'
      );
    }
    setModal(null);
  };

  const handleToggleRulesStamp = () => {
    const nextVal = !data.internalRules?.showOfficialStamp;
    commit(
      { ...data, internalRules: { ...data.internalRules, showOfficialStamp: nextVal } },
      nextVal ? 'បានបើកត្រា និងហត្ថលេខាផ្លូវការ' : 'បានបិទត្រា (ទុកទទេសម្រាប់ចុះហត្ថលេខាដៃ)'
    );
  };

  const handleTogglePlanStamp = () => {
    const nextVal = !data.actionPlan?.showOfficialStamp;
    commit(
      { ...data, actionPlan: { ...data.actionPlan, showOfficialStamp: nextVal } },
      nextVal ? 'បានបើកត្រា និងហត្ថលេខាផ្លូវការ' : 'បានបិទត្រា (ទុកទទេសម្រាប់ចុះហត្ថលេខាដៃ)'
    );
  };

  const handleChangeRulesStampOffsets = (nextOffsets) => {
    commit(
      { ...data, internalRules: { ...data.internalRules, stampOffsets: nextOffsets } },
      'បានរក្សាទុកទីតាំងត្រា/ហត្ថលេខា'
    );
  };

  const handleChangePlanStampOffsets = (nextOffsets) => {
    commit(
      { ...data, actionPlan: { ...data.actionPlan, stampOffsets: nextOffsets } },
      'បានរក្សាទុកទីតាំងត្រា/ហត្ថលេខា'
    );
  };

  const handleToggleActionPlanMonth = (rowId, monthIdx) => {
    const cur = data.actionPlan?.activities || [];
    const nextActs = cur.map((row) => {
      if (row.id !== rowId) return row;
      const m = Array.isArray(row.months) && row.months.length === 12 ? [...row.months] : Array(12).fill(false);
      m[monthIdx] = !m[monthIdx];
      return { ...row, months: m };
    });
    commit({ ...data, actionPlan: { ...data.actionPlan, activities: nextActs } });
  };

  const handleInlineSaveActionPlanRow = (rowId, values) => {
    const cur = data.actionPlan?.activities || [];
    const nextActs = cur.map((row) => (row.id === rowId ? { ...row, ...values } : row));
    commit({ ...data, actionPlan: { ...data.actionPlan, activities: nextActs } }, 'បានរក្សាទុកជួរផែនការ');
  };

  const handleInlineSaveSchoolInvRow = (rowId, values) => {
    const list = data.schoolInventory.map((x) => (x.id === rowId ? { ...x, ...values } : x));
    commit({ ...data, schoolInventory: list }, 'បានរក្សាទុកសម្ភារៈសាលា');
  };

  const handleInlineSaveClassInvRow = (rowId, values) => {
    const cur = data.classInventories[classInvKey] || [];
    const next = cur.map((x) => (x.id === rowId ? { ...x, ...values } : x));
    commit({ ...data, classInventories: { ...data.classInventories, [classInvKey]: next } }, 'បានរក្សាទុកសម្ភារៈថ្នាក់រៀន');
  };

  const handleInlineSaveStatsRow = (sheet, rowId, values) => {
    if (sheet === 'summary') {
      const nextBuildings = Math.max(1, Math.round(parseKhmerNumber(values.buildingsCount)) || 2);
      commit(
        {
          ...data,
          stats: {
            ...data.stats,
            schoolName: String(values.schoolName || '').trim() || data.stats.schoolName,
            pagodaName: String(values.pagodaName || '').trim(),
            commune: String(values.commune || '').trim(),
            district: String(values.district || '').trim(),
            buildingsCount: nextBuildings
          }
        },
        'បានរក្សាទុកស្ថិតិសង្ខេបសាលា'
      );
    } else if (sheet === 'mgmt') {
      const next = (data.stats.managementStaff || []).map((x) => (x.id === rowId ? { ...x, ...values } : x));
      commit({ ...data, stats: { ...data.stats, managementStaff: next } }, 'បានរក្សាទុកបញ្ជីគណៈគ្រប់គ្រង');
    } else if (sheet === 'teachers') {
      const next = (data.stats.teachers || []).map((x) => (x.id === rowId ? { ...x, ...values } : x));
      commit({ ...data, stats: { ...data.stats, teachers: next } }, 'បានរក្សាទុកបញ្ជីគ្រូបង្រៀន');
    } else if (['k', 'g1', 'g2', 'g3'].includes(sheet)) {
      const cur = data.stats.students?.[sheet] || [];
      const next = cur.map((x) => (x.id === rowId ? { ...x, ...values } : x));
      commit({ ...data, stats: { ...data.stats, students: { ...data.stats.students, [sheet]: next } } }, 'បានរក្សាទុកបញ្ជីសមណសិស្ស');
    }
  };

  const handleDeleteItem = (type, item) => {
    // Archive guard: student rows in សមណសិស្ស ៤ ថ្នាក់ are edit-only (deleted only from បញ្ជីសិស្ស)
    if (type === 'stats_student') return;

    if (!window.confirm('តើបងពិតជាចង់លុបទិន្នន័យនេះមែនទេ?')) return;
    if (type === 'school_inv') {
      commit({ ...data, schoolInventory: data.schoolInventory.filter((x) => x.id !== item.id) }, 'បានលុបសម្ភារៈសាលា');
    } else if (type === 'class_inv') {
      commit({ ...data, classInventories: { ...data.classInventories, [classInvKey]: activeClassInvItems.filter((x) => x.id !== item.id) } }, 'បានលុបសម្ភារៈថ្នាក់');
    } else if (type === 'mgmt') {
      commit({ ...data, stats: { ...data.stats, managementStaff: data.stats.managementStaff.filter((x) => x.id !== item.id) } }, 'បានលុប');
    } else if (type === 'teachers') {
      commit({ ...data, stats: { ...data.stats, teachers: data.stats.teachers.filter((x) => x.id !== item.id) } }, 'បានលុប');
    } else if (type === 'rules_block') {
      const cur = data.internalRules?.blocks || [];
      commit({ ...data, internalRules: { ...data.internalRules, blocks: cur.filter((x) => x.id !== item.id) } }, 'បានលុបចំណុចបទបញ្ជា');
    } else if (type === 'action_plan_row') {
      const cur = data.actionPlan?.activities || [];
      commit({ ...data, actionPlan: { ...data.actionPlan, activities: cur.filter((x) => x.id !== item.id) } }, 'បានលុបសកម្មភាព');
    }
    setModal(null);
  };

  const isLandscape =
    mainTab === 'school_inv' ||
    mainTab === 'action_plan' ||
    (mainTab === 'stats' && !['k', 'g1', 'g2', 'g3'].includes(statsSheet));
  const docId = `printable-school-admin-${mainTab}`;
  const offId = `offscreen-school-admin-${mainTab}`;

  const handleDownloadPdf = async () => {
    const el = document.getElementById(docId) || document.getElementById(offId);
    if (!el) return;
    setIsExportingPdf(true);
    try {
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const nameMap = {
        school_inv: `បញ្ជីសារពើភ័ណ្ឌសាលា_${activeYear}.pdf`,
        class_inv: `បញ្ជីសារពើភ័ណ្ឌ_${activeClassLabel}_${activeYear}.pdf`,
        stats: `ស្ថិតិបឋមសិក្សា_${statsSheet}_${activeYear}.pdf`,
        internal_rules: `បទបញ្ជាផ្ទៃក្នុងសាលា_${activeYear}.pdf`,
        action_plan: `ផែនការសកម្មភាពប្រចាំឆ្នាំ_${activeYear}.pdf`
      };
      await exportElementToPdf(el, nameMap[mainTab], { isMobile });
    } catch (err) {
      alert(err?.message || 'មិនអាចបង្កើតឯកសារ PDF បានទេ!');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownloadWord = async () => {
    const totalUsdFormatted = `$${fmtNum(totalSchoolUsd.toLocaleString('en-US'))}`;
    const beStr = fmtNum(getBuddhistEra(yNum));
    const zodiac = getKhmerZodiac(yNum);
    const sak = getKhmerSak(yNum);
    if (mainTab === 'school_inv') {
      await exportGenericAdminDocToWord({
        fileName: `បញ្ជីសារពើភ័ណ្ឌសាលា_${activeYear}.docx`,
        orientation: 'landscape',
        mobileWysiwyg: isMobile,
        watermarkLogoPath: '/logo-red-watermark.png',
        watermarkSizePt: 580,
        customPageMargins: { top: 850, right: 850, bottom: 850, left: 850, header: 360, footer: 360 },
        headerColPercents: [40, 22, 38],
        kingdomSizePt: 10.8,
        mottoSizePt: 10,
        leftHeaderSizePt: 9.2,
        leftDocNoSizePt: 9,
        leftHeaderLines: ['មន្ទីរធម្មការ និងសាសនាខេត្តកំពង់ចាម', 'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង', 'ក្រុងកំពង់ចាម', 'លេខ................................ព.ប.ហ.ណ'],
        titleBlocks: [
          { text: 'បញ្ជីសារពើភ័ណ្ឌសាលា', sizePt: 11, moul: true, align: 'center', spaceBefore: 60, spaceAfter: 0 },
          { text: `ឆ្នាំសិក្សា ${academicYearRange}`, sizePt: 9.5, moul: true, align: 'center', spaceBefore: 0, spaceAfter: 80 }
        ],
        table: {
          fontSizePt: 10,
          headerFontSizePt: 9.6,
          colPercents: [3.5, 12.5, 17, 10.5, 10, 13, 9, 7, 7.5, 10],
          headerRows: [
            [
              { text: 'ល.រ', rowSpan: 2 },
              { text: 'តាមប្រភេទ', rowSpan: 2 },
              { text: 'បរិយាយ', rowSpan: 2 },
              { text: 'កាលបរិច្ឆេទ', rowSpan: 2 },
              { text: 'អត្តសញ្ញាណកម្ម', colSpan: 3 },
              { text: 'បរិមាណ', rowSpan: 2 },
              { text: 'តម្លៃសរុប', rowSpan: 2 },
              { text: 'ស្ថានភាព', rowSpan: 2 }
            ],
            [
              { text: 'អ្នកប្រើ', sub: true, sizePt: 9.2 },
              { text: 'លេខសម្គាល់', sub: true, sizePt: 9.2 },
              { text: 'លេខតាមចំនួន', sub: true, sizePt: 9.2 }
            ]
          ],
          rows: filteredSchoolInv.map((r, i) => [
            { text: fmtNum(i + 1), align: 'center' },
            { text: r.category, align: 'left' },
            { text: r.description, align: 'left' },
            { text: fmtNum(r.date), align: 'center' },
            { text: r.location, align: 'center' },
            { text: r.assetCode, align: 'center' },
            { text: r.serialCode, align: 'center' },
            { text: fmtNum(r.quantity), align: 'center' },
            { text: fmtNum(r.priceText), align: 'right' },
            { text: r.condition, align: 'center' }
          ]),
          footerRow: [
            { text: `សរុបសម្ភារៈ (${fmtNum(filteredSchoolInv.length)} មុខ)`, colSpan: 8, align: 'center', bold: true },
            { text: totalUsdFormatted, align: 'right', bold: true },
            { text: '', align: 'center' }
          ]
        },
        signatures: {
          gapPercent: 8,
          leftLines: [
            { text: 'បានឃើញ និងឯកភាព', moul: true, sizePt: 9.4 },
            { text: 'នាយកសាលា', moul: true, sizePt: 9.6, spaceBefore: 50 }
          ],
          rightLines: [
            { text: `ថ្ងៃ............... ខែ............. ឆ្នាំ${zodiac} ${sak} ព.ស.${beStr}`, sizePt: 9 },
            { text: `ត្រូវនឹងថ្ងៃទី......... ខែ......... ឆ្នាំ${fmtNum(yNum)}`, sizePt: 9 },
            { text: 'អ្នកធ្វើតារាង', moul: true, sizePt: 9.6, spaceBefore: 40 }
          ]
        }
      });
    } else if (mainTab === 'class_inv') {
      await exportGenericAdminDocToWord({
        fileName: `បញ្ជីសារពើភ័ណ្ឌ_${activeClassLabel}_${activeYear}.docx`,
        orientation: 'portrait',
        mobileWysiwyg: isMobile,
        watermarkLogoPath: '/logo-red-watermark.png',
        watermarkSizePt: 600,
        customPageMargins: { top: 794, right: 680, bottom: 794, left: 680, header: 360, footer: 360 },
        headerColPercents: [50, 5, 45],
        kingdomSizePt: 10.5,
        mottoSizePt: 9.6,
        leftHeaderSizePt: 8.9,
        leftDocNoSizePt: 8.9,
        leftHeaderLines: ['មន្ទីរធម្មការ និងសាសនាខេត្តកំពង់ចាម', 'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង', 'ក្រុងកំពង់ចាម', 'លេខ................................ព.ប.ហ.ណ'],
        titleBlocks: [
          { text: 'បញ្ជីសារពើភ័ណ្ឌ', sizePt: 11, moul: true, align: 'center', spaceBefore: 60, spaceAfter: 0 },
          { text: `ឆ្នាំសិក្សា ${academicYearRange}`, sizePt: 9.6, moul: true, align: 'center', spaceBefore: 0, spaceAfter: 40 },
          { text: activeClassLabel, sizePt: 9.8, moul: true, align: 'left', spaceBefore: 20, spaceAfter: 60 }
        ],
        table: {
          fontSizePt: 9.6,
          headerFontSizePt: 10.5,
          colPercents: [10, 50, 20, 20],
          headers: ['ល.រ', 'ឈ្មោះសម្ភារៈ', 'ចំនួន', 'ផ្សេងៗ'],
          rows: activeClassInvItems.map((r, i) => [
            { text: fmtNum(i + 1), align: 'center' },
            { text: r.name, align: 'left' },
            { text: fmtNum(r.quantity), align: 'center' },
            { text: r.note || '', align: 'center' }
          ])
        },
        signatures: {
          gapPercent: 4,
          leftLines: [
            { text: 'បានឃើញ និងឯកភាព', moul: true, sizePt: 9.4 },
            { text: 'នាយកសាលា', moul: true, sizePt: 9.8, spaceBefore: 50 }
          ],
          rightLines: [
            { text: `ថ្ងៃ............... ខែ............. ឆ្នាំ${zodiac} ${sak} ព.ស.${beStr}`, sizePt: 9 },
            { text: `ត្រូវនឹងថ្ងៃទី......... ខែ......... ឆ្នាំ${fmtNum(yNum)}`, sizePt: 9 },
            { text: 'គ្រូបន្ទុកថ្នាក់', moul: true, sizePt: 9.8, spaceBefore: 40 }
          ]
        }
      });
    } else if (mainTab === 'internal_rules') {
      const r = data.internalRules;
      const HEADING_ARTS = new Set(['ប្រការ៥', 'ប្រការ៨', 'ប្រការ១៨', 'ប្រការ១៩']);
      const richParagraphs = [
        { text: r.issuerHeading, moul: true, align: 'center', sizePt: 11.5, spaceBefore: 80, spaceAfter: 60 },
        ...(r.preamble || []).map((p) => ({ text: `- ${p}`, align: 'both', sizePt: 11, leftIndentTwips: 220 })),
        { text: r.decisionHeading || 'សម្រេច', moul: true, align: 'center', sizePt: 13, spaceBefore: 120, spaceAfter: 80 },
        ...(r.blocks || []).map((b) => {
          if (b.kind === 'chapter') {
            return { text: b.text, moul: true, align: 'center', sizePt: 13, spaceBefore: 140, spaceAfter: 20 };
          }
          if (b.kind === 'chapter_title') {
            return { text: b.text, moul: true, align: 'center', sizePt: 12, spaceBefore: 0, spaceAfter: 60 };
          }
          if (b.kind === 'part') {
            return { text: b.text, moul: true, align: 'left', sizePt: 11.5, spaceBefore: 90, spaceAfter: 30 };
          }
          if (b.kind === 'article') {
            if (HEADING_ARTS.has(String(b.label || '').trim())) {
              return { text: `${b.label}  ${b.text || ''}`, moul: true, align: 'left', sizePt: 11.5, spaceBefore: 80, spaceAfter: 30 };
            }
            return {
              labelMoul: `${b.label || ''}`,
              text: b.text || '',
              align: 'both',
              sizePt: 11.2,
              spaceBefore: 60,
              spaceAfter: 30
            };
          }
          if (b.kind === 'subhead') {
            return { text: b.text, bold: true, align: 'left', sizePt: 11.2, leftIndentTwips: 260, spaceBefore: 50, spaceAfter: 20 };
          }
          if (b.kind === 'letter_item') {
            return { text: b.text, align: 'both', sizePt: 11.2, leftIndentTwips: 380 };
          }
          if (b.kind === 'bullet') {
            return { text: `- ${b.text}`, align: 'both', sizePt: 11.2, leftIndentTwips: 300 };
          }
          return { text: b.text, align: 'both', sizePt: 11.2 };
        })
      ];
      await exportGenericAdminDocToWord({
        fileName: `បទបញ្ជាផ្ទៃក្នុងសាលា_${activeYear}.docx`,
        orientation: 'portrait',
        mobileWysiwyg: isMobile,
        headerLayout: 'kingdom_center_org_left',
        showLogo: true,
        logoPath: '/logo-red.png',
        logoWidthPx: 88,
        logoHeightPx: 88,
        watermarkLogoPath: '/rules-bg-pattern.jpg',
        defaultColor: '#002060',
        kingdomSizePt: 13.5,
        mottoSizePt: 12,
        bodyFont: 'Khmer OS Battambang',
        bodySizePt: 11.2,
        leftHeaderLines: [
          ...(r.orgLines || []),
          formatOfficialDocNo(r.docNo, { prefix: 'លេខ : ', suffix: ' ព.ប.ហ.ណ', fallbackDots: '............../...........' })
        ].filter(Boolean),
        titleBlocks: (r.titleLines || []).map((t, idx) => ({
          text: t,
          sizePt: idx === 0 ? 12.5 : 12,
          color: '#002060',
          moul: true,
          align: 'center'
        })),
        richParagraphs,
        signatures: {
          leftLines: [],
          rightLines: [
            { text: r.signatureLunar || '', sizePt: 11 },
            { text: r.signatureSolar || '', sizePt: 11 },
            { text: r.signatureRole || 'ព្រះនាយក', moul: true, sizePt: 11.5, spaceBefore: 60 },
            ...(r.signatureName ? [{ text: r.signatureName, moul: true, sizePt: 11.5, spaceBefore: 420 }] : [])
          ]
        },
        afterSignaturesParagraphs: [
          { text: r.ccHeading || 'ចម្លងប្រគេន-ជូន', moul: true, align: 'left', sizePt: 10, spaceBefore: 120, spaceAfter: 20 },
          ...(r.ccItems || []).map((cc) => ({ text: `-${cc}`, align: 'left', sizePt: 9.8, leftIndentTwips: 120 }))
        ],
        footerLines: [r.footerAddress || '', r.footerFacebook || ''].filter(Boolean)
      });
    } else if (mainTab === 'action_plan') {
      const plan = data.actionPlan;
      const monthHeaders = ['១', '២', '៣', '៤', '៥', '៦', '៧', '៨', '៩', '១០', '១១', '១២'];
      await exportGenericAdminDocToWord({
        fileName: `ផែនការសកម្មភាពប្រចាំឆ្នាំ_${activeYear}.docx`,
        orientation: 'landscape',
        mobileWysiwyg: isMobile,
        centeredKingdomHeader: true,
        titleLines: [plan.title],
        table: {
          fontSizePt: 10.2,
          headerFontSizePt: 9.8,
          colPercents: [3.6, 27.4, 16.5, 6.5, 3.25, 3.25, 3.25, 3.25, 3.25, 3.25, 3.25, 3.25, 3.25, 3.25, 3.25, 3.25, 7],
          headerRows: [
            [
              { text: 'ល.រ', rowSpan: 2 },
              { text: 'បរិយាយ', rowSpan: 2 },
              { text: 'អ្នកទទួលខុសត្រូវ', rowSpan: 2 },
              { text: 'ថវិការ', rowSpan: 2 },
              { text: 'ផែនការអនុវត្តរយៈពេល១ឆ្នាំ', colSpan: 12 },
              { text: 'ផ្សេងៗ', rowSpan: 2 }
            ],
            monthHeaders.map((m, idx) => ({ text: useKhmerNumerals ? m : String(idx + 1), sub: true }))
          ],
          rows: filteredActionPlanActivities.map((row, idx) => {
            const months = Array.isArray(row.months) && row.months.length === 12 ? row.months : Array(12).fill(false);
            return [
              { text: fmtNum(idx + 1), align: 'center' },
              { text: row.description || '', align: 'left' },
              { text: row.owner || '', align: 'center' },
              { text: fmtNum(row.budget || ''), align: 'center' },
              ...months.map((m) => ({ text: m ? 'x' : '', align: 'center', bold: true })),
              { text: row.note || '', align: 'center' }
            ];
          })
        },
        signatures: {
          leftLines: [
            { text: formatOfficialDocNo(plan.leftRefLine, { prefix: 'លេខ ', suffix: ' ប.ព.ហ.ណ', fallbackDots: '...........................' }), sizePt: 10 },
            { text: plan.leftApproveLine || 'បានឃើញនិងឯកភាព អនុម័ត', sizePt: 10 },
            { text: plan.leftRole || 'ព្រះនាយកសាលា', moul: true, sizePt: 10.5, spaceBefore: 40 }
          ],
          rightLines: [
            { text: plan.rightLunar || '', sizePt: 10 },
            { text: plan.rightSolar || '', sizePt: 10 },
            { text: plan.rightRoleLine1 || 'អ្នកធ្វើផែនការប្រចាំឆ្នាំ', moul: true, sizePt: 10.5, spaceBefore: 40 },
            { text: plan.rightRoleLine2 || 'រដ្ឋបាល និងហិរញ្ញវត្ថុ', moul: true, sizePt: 10.5 }
          ]
        }
      });
    } else {
      const s = data.stats;
      const sheetInfo = STATS_SHEETS.find((sh) => sh.id === statsSheet);
      const isMgmt = statsSheet === 'mgmt';
      const isTeach = statsSheet === 'teachers';
      const isStud = ['k', 'g1', 'g2', 'g3'].includes(statsSheet);
      const kCount = (s.students?.k || []).length;
      const g1Count = (s.students?.g1 || []).length;
      const g2Count = (s.students?.g2 || []).length;
      const g3Count = (s.students?.g3 || []).length;
      const totalStudCount = kCount + g1Count + g2Count + g3Count;
      const mgmtArr = s.managementStaff || [];
      const countMgmtType = (t) => mgmtArr.filter((m) => m.staffType === t).length;
      const gradeLabel = CLASS_KEYS.find((c) => c.id === statsSheet)?.label || '';

      await exportGenericAdminDocToWord({
        fileName: `ស្ថិតិបឋមសិក្សា_${sheetInfo?.label || statsSheet}_${activeYear}.docx`,
        orientation: isStud ? 'portrait' : 'landscape',
        mobileWysiwyg: isMobile,
        leftHeaderLines: ['ក្រសួងធម្មការនិងសាសនា', 'មន្ទីរធម្មការនិងសាសនាខេត្តកំពង់ចាម'],
        titleLines: isMgmt
          ? [`បញ្ជីរាយនាមគណៈគ្រប់គ្រង និងមន្ត្រីនៃសាលា${s.schoolName}`, `សម្រាប់ឆ្នាំសិក្សា ព.ស.${beStr} គ.ស.${academicYearRange}`]
          : isTeach
            ? [`បញ្ជីរាយព្រះនាម-នាមគ្រូបង្រៀននៅសាលា${s.schoolName}`, `សម្រាប់ឆ្នាំសិក្សា ព.ស.${beStr} គ.ស.${academicYearRange}`]
            : isStud
              ? [`បញ្ជីរាយព្រះនាម-នាមសមណសិស្ស/សិស្ស នៅសាលា${s.schoolName} (${gradeLabel})`, `សម្រាប់ឆ្នាំសិក្សា ព.ស.${beStr} គ.ស.${academicYearRange}`]
              : [`តារាងស្ថិតិសង្ខេប ថ្នាក់រៀន សមណសិស្ស សិស្ស និងគ្រូ នៃសាលា${s.schoolName}`, `សម្រាប់ឆ្នាំសិក្សា ព.ស.${beStr} គ.ស.${academicYearRange}`],
        table: isMgmt
          ? {
              fontSizePt: 9.8,
              headerFontSizePt: 9.2,
              colPercents: [3.5, 14.5, 6.5, 9.5, 9, 8, 8, 12, 5.5, 5.5, 5.5, 5.5, 7],
              headerRows: [
                [
                  { text: 'ល.រ', rowSpan: 2 },
                  { text: 'គោត្តនាម-នាម', rowSpan: 2 },
                  { text: 'ភេទ', rowSpan: 2 },
                  { text: 'ថ្ងៃខែឆ្នាំកំណើត', rowSpan: 2 },
                  { text: 'ទីកន្លែងបម្រើការងារ', colSpan: 3 },
                  { text: 'តួនាទី', rowSpan: 2 },
                  { text: 'ប្រភេទមន្ត្រី', colSpan: 4 },
                  { text: 'ផ្សេងៗ', rowSpan: 2 }
                ],
                [
                  { text: 'សាលា', sub: true },
                  { text: 'សង្កាត់', sub: true },
                  { text: 'ក្រុង', sub: true },
                  { text: 'ក្របខណ្ឌ', sub: true },
                  { text: 'និច្ចភត្ត', sub: true },
                  { text: 'កិច្ចសន្យា', sub: true },
                  { text: 'ស្ម័គ្រចិត្ត', sub: true }
                ]
              ],
              rows: mgmtArr.map((r, i) => [
                { text: fmtNum(i + 1), align: 'center' },
                { text: r.name, align: 'left' },
                { text: r.gender, align: 'center' },
                { text: fmtNum(r.dob), align: 'center' },
                { text: r.schoolShort, align: 'center' },
                { text: r.commune, align: 'center' },
                { text: r.district, align: 'center' },
                { text: r.role, align: 'left' },
                ...['ក្របខណ្ឌ', 'និច្ចភត្ត', 'កិច្ចសន្យា', 'ស្ម័គ្រចិត្ត'].map((tName) => ({
                  text: r.staffType === tName ? '✔' : '',
                  align: 'center',
                  bold: true
                })),
                { text: r.note || '', align: 'center' }
              ])
            }
          : isTeach
            ? {
                fontSizePt: 9.8,
                headerFontSizePt: 9.2,
                colPercents: [3.5, 14.5, 6.5, 9.5, 8, 7.5, 7.5, 9, 10.5, 5.5, 5.5, 5.5, 7],
                headerRows: [
                  [
                    { text: 'ល.រ', rowSpan: 2 },
                    { text: 'គោត្តនាម-នាម', rowSpan: 2 },
                    { text: 'ភេទ', rowSpan: 2 },
                    { text: 'ថ្ងៃខែឆ្នាំកំណើត', rowSpan: 2 },
                    { text: 'ទីកន្លែងបង្រៀន', colSpan: 3 },
                    { text: 'កម្រិតវប្បធម៌', rowSpan: 2 },
                    { text: 'មុខវិជ្ជាបង្រៀន', rowSpan: 2 },
                    { text: 'ប្រភេទគ្រូ', colSpan: 3 },
                    { text: 'ផ្សេងៗ', rowSpan: 2 }
                  ],
                  [
                    { text: 'សាលា', sub: true },
                    { text: 'សង្កាត់', sub: true },
                    { text: 'ក្រុង', sub: true },
                    { text: 'ក្របខណ្ឌ', sub: true },
                    { text: 'កិច្ចសន្យា', sub: true },
                    { text: 'ស្ម័គ្រចិត្ត', sub: true }
                  ]
                ],
                rows: (s.teachers || []).map((r, i) => [
                  { text: fmtNum(i + 1), align: 'center' },
                  { text: r.name, align: 'left' },
                  { text: r.gender, align: 'center' },
                  { text: fmtNum(r.dob), align: 'center' },
                  { text: r.schoolShort, align: 'center' },
                  { text: r.commune, align: 'center' },
                  { text: r.district, align: 'center' },
                  { text: r.education, align: 'center' },
                  { text: r.subject, align: 'center' },
                  ...['ក្របខណ្ឌ', 'កិច្ចសន្យា', 'ស្ម័គ្រចិត្ត'].map((tName) => ({
                    text: r.teacherType === tName ? '✔' : '',
                    align: 'center',
                    bold: true
                  })),
                  { text: r.note || '', align: 'center' }
                ])
              }
            : isStud
              ? {
                  fontSizePt: 9.6,
                  headerFontSizePt: 9.0,
                  colPercents: [4.5, 20, 8, 12, 5.5, 13.5, 13.5, 13.5, 9.5],
                  headerRows: [
                    [
                      { text: 'ល.រ', rowSpan: 2 },
                      { text: 'គោត្តនាម-នាម', rowSpan: 2 },
                      { text: 'ភេទ', rowSpan: 2 },
                      { text: 'ថ្ងៃខែឆ្នាំកំណើត', rowSpan: 2 },
                      { text: 'អាយុ', rowSpan: 2 },
                      { text: 'ទីកន្លែងកំណើត', colSpan: 3 },
                      { text: 'ផ្សេងៗ', rowSpan: 2 }
                    ],
                    [
                      { text: 'ឃុំ/សង្កាត់', sub: true },
                      { text: 'ក្រុង/ស្រុក', sub: true },
                      { text: 'រាជធានី/ខេត្ត', sub: true }
                    ]
                  ],
                  rows: (s.students?.[statsSheet] || []).map((r, i) => [
                    { text: fmtNum(i + 1), align: 'center' },
                    { text: r.name, align: 'left' },
                    { text: r.gender, align: 'center' },
                    { text: fmtNum(r.dob), align: 'center' },
                    { text: fmtNum(r.age), align: 'center' },
                    { text: r.commune, align: 'center' },
                    { text: r.district, align: 'center' },
                    { text: r.province, align: 'center' },
                    { text: r.note || '', align: 'center' }
                  ])
                }
              : {
                  fontSizePt: 9.2,
                  headerFontSizePt: 8.4,
                  colPercents: [3, 14, 7, 7.5, 7.5, 4.5, 3.6, 3.9, 3.6, 3.9, 3.6, 3.9, 3.6, 3.9, 3.8, 4.2, 3.7, 3.7, 3.7, 3.7, 3.7],
                  headerRows: [
                    [
                      { text: 'ល.រ', rowSpan: 3 },
                      { text: 'ឈ្មោះសាលា', rowSpan: 3 },
                      { text: 'ទីតាំងសាលា', colSpan: 3 },
                      { text: 'អគារ', rowSpan: 3 },
                      { text: 'ចំនួនថ្នាក់ និងសិស្ស', colSpan: 10 },
                      { text: 'ប្រភេទគ្រូ', colSpan: 5 }
                    ],
                    [
                      { text: 'វត្ត', rowSpan: 2, sub: true },
                      { text: 'សង្កាត់', rowSpan: 2, sub: true },
                      { text: 'ក្រុង', rowSpan: 2, sub: true },
                      { text: 'មត្តេយ្យ', colSpan: 2, sub: true },
                      { text: 'ទី១', colSpan: 2, sub: true },
                      { text: 'ទី២', colSpan: 2, sub: true },
                      { text: 'ទី៣', colSpan: 2, sub: true },
                      { text: 'សរុប', colSpan: 2, sub: true },
                      { text: 'និច្ចភត្ត', rowSpan: 2, sub: true },
                      { text: 'ក្របខណ្ឌ', rowSpan: 2, sub: true },
                      { text: 'កិច្ចសន្យា', rowSpan: 2, sub: true },
                      { text: 'ស្ម័គ្រចិត្ត', rowSpan: 2, sub: true },
                      { text: 'សរុប', rowSpan: 2, sub: true }
                    ],
                    ['ថ្នាក់', 'សិស្ស', 'ថ្នាក់', 'សិស្ស', 'ថ្នាក់', 'សិស្ស', 'ថ្នាក់', 'សិស្ស', 'ថ្នាក់', 'សិស្ស'].map((lbl) => ({
                      text: lbl,
                      sub: true
                    }))
                  ],
                  rows: [[
                    { text: fmtNum(1), align: 'center' },
                    { text: s.schoolName, align: 'left' },
                    { text: s.pagodaName, align: 'center' },
                    { text: s.commune, align: 'center' },
                    { text: s.district, align: 'center' },
                    { text: fmtNum(s.buildingsCount || 2), align: 'center' },
                    { text: fmtNum(1), align: 'center' },
                    { text: fmtNum(kCount), align: 'center' },
                    { text: fmtNum(1), align: 'center' },
                    { text: fmtNum(g1Count), align: 'center' },
                    { text: fmtNum(1), align: 'center' },
                    { text: fmtNum(g2Count), align: 'center' },
                    { text: fmtNum(1), align: 'center' },
                    { text: fmtNum(g3Count), align: 'center' },
                    { text: fmtNum(4), align: 'center', bold: true },
                    { text: fmtNum(totalStudCount), align: 'center', bold: true },
                    { text: fmtNum(countMgmtType('និច្ចភត្ត')), align: 'center' },
                    { text: fmtNum(countMgmtType('ក្របខណ្ឌ')), align: 'center' },
                    { text: fmtNum(countMgmtType('កិច្ចសន្យា')), align: 'center' },
                    { text: fmtNum(countMgmtType('ស្ម័គ្រចិត្ត')), align: 'center' },
                    { text: fmtNum(mgmtArr.length), align: 'center', bold: true }
                  ]]
                },
        signatures: {
          leftLines: [
            { text: 'បានឃើញ និងឯកភាព', moul: true },
            { text: `ថ្ងៃ............... ខែ............. ឆ្នាំ${zodiac} ${sak} ព.ស.${beStr}` },
            { text: `ត្រូវនឹងថ្ងៃទី......... ខែ......... ឆ្នាំ${fmtNum(yNum)}` },
            { text: 'នាយកសាលា', moul: true, spaceBefore: 40 }
          ],
          rightLines: [
            { text: `ថ្ងៃ............... ខែ............. ឆ្នាំ${zodiac} ${sak} ព.ស.${beStr}` },
            { text: `ត្រូវនឹងថ្ងៃទី......... ខែ......... ឆ្នាំ${fmtNum(yNum)}` },
            { text: 'អ្នកធ្វើតារាង', moul: true, spaceBefore: 40 }
          ]
        }
      });
    }
  };

  const handleDownloadExcel = async () => {
    const totalUsdFormatted = `$${fmtNum(totalSchoolUsd.toLocaleString('en-US'))}`;
    const beStr = fmtNum(getBuddhistEra(yNum));
    const zodiac = getKhmerZodiac(yNum);
    const sak = getKhmerSak(yNum);
    if (mainTab === 'school_inv') {
      await exportGenericAdminSheetToExcel({
        fileName: `បញ្ជីសារពើភ័ណ្ឌសាលា_${activeYear}.xlsx`,
        sheetName: 'សារពើភ័ណ្ឌសាលា',
        orientation: 'landscape',
        headerLeftEndCol: 3,
        headerRightStartCol: 6,
        styleDocNoAsSiemreap: true,
        wrapHeaders: true,
        repeatHeaderRows: true,
        leftHeaderLines: ['មន្ទីរធម្មការ និងសាសនាខេត្តកំពង់ចាម', 'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង', 'ក្រុងកំពង់ចាម', 'លេខ................................ព.ប.ហ.ណ'],
        titleLines: ['បញ្ជីសារពើភ័ណ្ឌសាលា', `ឆ្នាំសិក្សា ${academicYearRange}`],
        colWidths: [6, 17, 25, 15, 14, 18, 15, 11, 12, 15],
        headerRows: [
          [
            { text: 'ល.រ', rowSpan: 2 },
            { text: 'តាមប្រភេទ', rowSpan: 2 },
            { text: 'បរិយាយ', rowSpan: 2 },
            { text: 'កាលបរិច្ឆេទ', rowSpan: 2 },
            { text: 'អត្តសញ្ញាណកម្ម', colSpan: 3 },
            { text: 'បរិមាណ', rowSpan: 2 },
            { text: 'តម្លៃសរុប', rowSpan: 2 },
            { text: 'ស្ថានភាព', rowSpan: 2 }
          ],
          [
            { text: 'អ្នកប្រើ', sub: true },
            { text: 'លេខសម្គាល់', sub: true },
            { text: 'លេខតាមចំនួន', sub: true }
          ]
        ],
        colAligns: ['center', 'left', 'left', 'center', 'center', 'center', 'center', 'center', 'right', 'center'],
        rows: filteredSchoolInv.map((r, i) => [fmtNum(i + 1), r.category, r.description, fmtNum(r.date), r.location, r.assetCode, r.serialCode, fmtNum(r.quantity), fmtNum(r.priceText), r.condition]),
        footerRow: [`សរុបសម្ភារៈ (${fmtNum(filteredSchoolInv.length)} មុខ)`, '', '', '', '', '', '', '', totalUsdFormatted, ''],
        footerMergeCols: [0, 7],
        signatures: {
          alignTitlesLevel: true,
          leftSeen: 'បានឃើញ និងឯកភាព',
          leftTitle: 'នាយកសាលា',
          rightLunar: `ថ្ងៃ............... ខែ............. ឆ្នាំ${zodiac} ${sak} ព.ស.${beStr}`,
          rightSolar: `ត្រូវនឹងថ្ងៃទី......... ខែ......... ឆ្នាំ${fmtNum(yNum)}`,
          rightTitle: 'អ្នកធ្វើតារាង'
        }
      });
    } else if (mainTab === 'class_inv') {
      const sheets = CLASS_KEYS.map((cls) => ({
        sheetName: cls.label,
        orientation: 'portrait',
        styleDocNoAsSiemreap: true,
        wrapHeaders: true,
        repeatHeaderRows: true,
        leftHeaderLines: ['មន្ទីរធម្មការ និងសាសនាខេត្តកំពង់ចាម', 'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង', 'ក្រុងកំពង់ចាម', 'លេខ................................ព.ប.ហ.ណ'],
        titleLines: ['បញ្ជីសារពើភ័ណ្ឌ', `ឆ្នាំសិក្សា ${academicYearRange}`],
        tableLeadLabel: cls.label,
        colWidths: [8, 42, 20, 22],
        headers: ['ល.រ', 'ឈ្មោះសម្ភារៈ', 'ចំនួន', 'ផ្សេងៗ'],
        colAligns: ['center', 'left', 'center', 'center'],
        rows: (data.classInventories?.[cls.id] || []).map((r, i) => [fmtNum(i + 1), r.name, fmtNum(r.quantity), r.note || '']),
        signatures: {
          alignTitlesLevel: true,
          leftSeen: 'បានឃើញ និងឯកភាព',
          leftTitle: 'នាយកសាលា',
          rightLunar: `ថ្ងៃ............... ខែ............. ឆ្នាំ${zodiac} ${sak} ព.ស.${beStr}`,
          rightSolar: `ត្រូវនឹងថ្ងៃទី......... ខែ......... ឆ្នាំ${fmtNum(yNum)}`,
          rightTitle: 'គ្រូបន្ទុកថ្នាក់'
        }
      }));
      await exportMultiSheetAdminExcel(sheets, `បញ្ជីសារពើភ័ណ្ឌ៤ថ្នាក់_${activeYear}.xlsx`);
    } else if (mainTab === 'action_plan') {
      const plan = data.actionPlan;
      const monthHeaders = ['១', '២', '៣', '៤', '៥', '៦', '៧', '៨', '៩', '១០', '១១', '១២'];
      await exportGenericAdminSheetToExcel({
        fileName: `ផែនការសកម្មភាពប្រចាំឆ្នាំ_${activeYear}.xlsx`,
        sheetName: 'ផែនការសកម្មភាព',
        orientation: 'landscape',
        titleLines: [plan.title],
        colWidths: [6, 36, 22, 10, 4.5, 4.5, 4.5, 4.5, 4.5, 4.5, 4.5, 4.5, 4.5, 4.5, 4.5, 4.5, 14],
        headerRows: [
          [
            { text: 'ល.រ', rowSpan: 2 },
            { text: 'បរិយាយ', rowSpan: 2 },
            { text: 'អ្នកទទួលខុសត្រូវ', rowSpan: 2 },
            { text: 'ថវិការ', rowSpan: 2 },
            { text: 'ផែនការអនុវត្តរយៈពេល១ឆ្នាំ', colSpan: 12 },
            { text: 'ផ្សេងៗ', rowSpan: 2 }
          ],
          monthHeaders.map((m, idx) => ({ text: useKhmerNumerals ? m : String(idx + 1), sub: true }))
        ],
        colAligns: ['center', 'left', 'center', 'center', ...Array(12).fill('center'), 'center'],
        rows: filteredActionPlanActivities.map((row, idx) => {
          const months = Array.isArray(row.months) && row.months.length === 12 ? row.months : Array(12).fill(false);
          return [
            fmtNum(idx + 1),
            row.description || '',
            row.owner || '',
            fmtNum(row.budget || ''),
            ...months.map((m) => (m ? 'x' : '')),
            row.note || ''
          ];
        }),
        signatures: {
          leftSeen: plan.leftApproveLine || 'បានឃើញនិងឯកភាព អនុម័ត',
          leftTitle: plan.leftRole || 'ព្រះនាយកសាលា',
          rightLunar: plan.rightLunar || '',
          rightSolar: plan.rightSolar || '',
          rightTitle: `${plan.rightRoleLine1 || 'អ្នកធ្វើផែនការប្រចាំឆ្នាំ'} (${plan.rightRoleLine2 || 'រដ្ឋបាល និងហិរញ្ញវត្ថុ'})`
        }
      });
    } else if (mainTab === 'stats') {
      const s = data.stats;
      const kCount = (s.students?.k || []).length;
      const g1Count = (s.students?.g1 || []).length;
      const g2Count = (s.students?.g2 || []).length;
      const g3Count = (s.students?.g3 || []).length;
      const totalStudCount = kCount + g1Count + g2Count + g3Count;
      const mgmtArr = s.managementStaff || [];
      const countMgmtType = (t) => mgmtArr.filter((m) => m.staffType === t).length;
      const statsSignatures = {
        leftSeen: 'បានឃើញ និងឯកភាព',
        leftLunar: `ថ្ងៃ............... ខែ............. ឆ្នាំ${zodiac} ${sak} ព.ស.${beStr}`,
        leftSolar: `ត្រូវនឹងថ្ងៃទី......... ខែ......... ឆ្នាំ${fmtNum(yNum)}`,
        leftTitle: 'នាយកសាលា',
        rightLunar: `ថ្ងៃ............... ខែ............. ឆ្នាំ${zodiac} ${sak} ព.ស.${beStr}`,
        rightSolar: `ត្រូវនឹងថ្ងៃទី......... ខែ......... ឆ្នាំ${fmtNum(yNum)}`,
        rightTitle: 'អ្នកធ្វើតារាង'
      };
      const sheets = [
        {
          sheetName: 'ស្ថិតិសង្ខេបសាលា',
          orientation: 'landscape',
          leftHeaderLines: ['ក្រសួងធម្មការនិងសាសនា', 'មន្ទីរធម្មការនិងសាសនាខេត្តកំពង់ចាម'],
          titleLines: [
            `តារាងស្ថិតិសង្ខេប ថ្នាក់រៀន សមណសិស្ស សិស្ស និងគ្រូ នៃសាលា${s.schoolName}`,
            `សម្រាប់ឆ្នាំសិក្សា ព.ស.${beStr} គ.ស.${academicYearRange}`
          ],
          colWidths: [5, 22, 12, 12, 12, 7, 6, 6.5, 6, 6.5, 6, 6.5, 6, 6.5, 6.5, 7, 7, 7, 7, 7, 7],
          headerRows: [
            [
              { text: 'ល.រ', rowSpan: 3 },
              { text: 'ឈ្មោះសាលា', rowSpan: 3 },
              { text: 'ទីតាំងសាលា', colSpan: 3 },
              { text: 'អគារ', rowSpan: 3 },
              { text: 'ចំនួនថ្នាក់ និងសិស្ស', colSpan: 10 },
              { text: 'ប្រភេទគ្រូ', colSpan: 5 }
            ],
            [
              { text: 'វត្ត', rowSpan: 2, sub: true },
              { text: 'សង្កាត់', rowSpan: 2, sub: true },
              { text: 'ក្រុង', rowSpan: 2, sub: true },
              { text: 'មត្តេយ្យ', colSpan: 2, sub: true },
              { text: 'ទី១', colSpan: 2, sub: true },
              { text: 'ទី២', colSpan: 2, sub: true },
              { text: 'ទី៣', colSpan: 2, sub: true },
              { text: 'សរុប', colSpan: 2, sub: true },
              { text: 'និច្ចភត្ត', rowSpan: 2, sub: true },
              { text: 'ក្របខណ្ឌ', rowSpan: 2, sub: true },
              { text: 'កិច្ចសន្យា', rowSpan: 2, sub: true },
              { text: 'ស្ម័គ្រចិត្ត', rowSpan: 2, sub: true },
              { text: 'សរុប', rowSpan: 2, sub: true }
            ],
            ['ថ្នាក់', 'សិស្ស', 'ថ្នាក់', 'សិស្ស', 'ថ្នាក់', 'សិស្ស', 'ថ្នាក់', 'សិស្ស', 'ថ្នាក់', 'សិស្ស'].map((lbl) => ({
              text: lbl,
              sub: true
            }))
          ],
          colAligns: ['center', 'left', ...Array(19).fill('center')],
          rows: [[
            fmtNum(1),
            s.schoolName,
            s.pagodaName,
            s.commune,
            s.district,
            fmtNum(s.buildingsCount || 2),
            fmtNum(1),
            fmtNum(kCount),
            fmtNum(1),
            fmtNum(g1Count),
            fmtNum(1),
            fmtNum(g2Count),
            fmtNum(1),
            fmtNum(g3Count),
            fmtNum(4),
            fmtNum(totalStudCount),
            fmtNum(countMgmtType('និច្ចភត្ត')),
            fmtNum(countMgmtType('ក្របខណ្ឌ')),
            fmtNum(countMgmtType('កិច្ចសន្យា')),
            fmtNum(countMgmtType('ស្ម័គ្រចិត្ត')),
            fmtNum(mgmtArr.length)
          ]],
          signatures: statsSignatures
        },
        {
          sheetName: 'គណៈគ្រប់គ្រង+មន្ត្រី',
          orientation: 'landscape',
          leftHeaderLines: ['ក្រសួងធម្មការនិងសាសនា', 'មន្ទីរធម្មការនិងសាសនាខេត្តកំពង់ចាម'],
          titleLines: [`បញ្ជីរាយនាមគណៈគ្រប់គ្រង និងមន្ត្រីនៃសាលា${s.schoolName}`, `សម្រាប់ឆ្នាំសិក្សា ព.ស.${beStr} គ.ស.${academicYearRange}`],
          colWidths: [6, 20, 9, 13, 12, 11, 11, 17, 8, 8, 8, 8, 12],
          headerRows: [
            [
              { text: 'ល.រ', rowSpan: 2 },
              { text: 'គោត្តនាម-នាម', rowSpan: 2 },
              { text: 'ភេទ', rowSpan: 2 },
              { text: 'ថ្ងៃខែឆ្នាំកំណើត', rowSpan: 2 },
              { text: 'ទីកន្លែងបម្រើការងារ', colSpan: 3 },
              { text: 'តួនាទី', rowSpan: 2 },
              { text: 'ប្រភេទមន្ត្រី', colSpan: 4 },
              { text: 'ផ្សេងៗ', rowSpan: 2 }
            ],
            [
              { text: 'សាលា', sub: true },
              { text: 'សង្កាត់', sub: true },
              { text: 'ក្រុង', sub: true },
              { text: 'ក្របខណ្ឌ', sub: true },
              { text: 'និច្ចភត្ត', sub: true },
              { text: 'កិច្ចសន្យា', sub: true },
              { text: 'ស្ម័គ្រចិត្ត', sub: true }
            ]
          ],
          colAligns: ['center', 'left', 'center', 'center', 'center', 'center', 'center', 'left', 'center', 'center', 'center', 'center', 'center'],
          rows: mgmtArr.map((r, i) => [
            fmtNum(i + 1),
            r.name,
            r.gender,
            fmtNum(r.dob),
            r.schoolShort,
            r.commune,
            r.district,
            r.role,
            ...['ក្របខណ្ឌ', 'និច្ចភត្ត', 'កិច្ចសន្យា', 'ស្ម័គ្រចិត្ត'].map((tName) => (r.staffType === tName ? '✔' : '')),
            r.note || ''
          ]),
          signatures: statsSignatures
        },
        {
          sheetName: 'ឈ្មោះគ្រូពុ.បឋម',
          orientation: 'landscape',
          leftHeaderLines: ['ក្រសួងធម្មការនិងសាសនា', 'មន្ទីរធម្មការនិងសាសនាខេត្តកំពង់ចាម'],
          titleLines: [`បញ្ជីរាយព្រះនាម-នាមគ្រូបង្រៀននៅសាលា${s.schoolName}`, `សម្រាប់ឆ្នាំសិក្សា ព.ស.${beStr} គ.ស.${academicYearRange}`],
          colWidths: [6, 20, 9, 13, 11, 11, 11, 13, 15, 8, 8, 8, 12],
          headerRows: [
            [
              { text: 'ល.រ', rowSpan: 2 },
              { text: 'គោត្តនាម-នាម', rowSpan: 2 },
              { text: 'ភេទ', rowSpan: 2 },
              { text: 'ថ្ងៃខែឆ្នាំកំណើត', rowSpan: 2 },
              { text: 'ទីកន្លែងបង្រៀន', colSpan: 3 },
              { text: 'កម្រិតវប្បធម៌', rowSpan: 2 },
              { text: 'មុខវិជ្ជាបង្រៀន', rowSpan: 2 },
              { text: 'ប្រភេទគ្រូ', colSpan: 3 },
              { text: 'ផ្សេងៗ', rowSpan: 2 }
            ],
            [
              { text: 'សាលា', sub: true },
              { text: 'សង្កាត់', sub: true },
              { text: 'ក្រុង', sub: true },
              { text: 'ក្របខណ្ឌ', sub: true },
              { text: 'កិច្ចសន្យា', sub: true },
              { text: 'ស្ម័គ្រចិត្ត', sub: true }
            ]
          ],
          colAligns: ['center', 'left', 'center', 'center', 'center', 'center', 'center', 'center', 'center', 'center', 'center', 'center', 'center'],
          rows: (s.teachers || []).map((r, i) => [
            fmtNum(i + 1),
            r.name,
            r.gender,
            fmtNum(r.dob),
            r.schoolShort,
            r.commune,
            r.district,
            r.education,
            r.subject,
            ...['ក្របខណ្ឌ', 'កិច្ចសន្យា', 'ស្ម័គ្រចិត្ត'].map((tName) => (r.teacherType === tName ? '✔' : '')),
            r.note || ''
          ]),
          signatures: statsSignatures
        },
        ...CLASS_KEYS.map((cls) => ({
          sheetName: `សមណសិស្ស_${cls.short}`,
          orientation: 'portrait',
          leftHeaderLines: ['ក្រសួងធម្មការនិងសាសនា', 'មន្ទីរធម្មការនិងសាសនាខេត្តកំពង់ចាម'],
          titleLines: [`បញ្ជីរាយព្រះនាម-នាមសមណសិស្ស/សិស្ស ${cls.label}`, `សម្រាប់ឆ្នាំសិក្សា ព.ស.${beStr} គ.ស.${academicYearRange}`],
          colWidths: [6, 22, 10, 13, 7, 15, 15, 15, 13],
          headerRows: [
            [
              { text: 'ល.រ', rowSpan: 2 },
              { text: 'គោត្តនាម-នាម', rowSpan: 2 },
              { text: 'ភេទ', rowSpan: 2 },
              { text: 'ថ្ងៃខែឆ្នាំកំណើត', rowSpan: 2 },
              { text: 'អាយុ', rowSpan: 2 },
              { text: 'ទីកន្លែងកំណើត', colSpan: 3 },
              { text: 'ផ្សេងៗ', rowSpan: 2 }
            ],
            [
              { text: 'ឃុំ/សង្កាត់', sub: true },
              { text: 'ក្រុង/ស្រុក', sub: true },
              { text: 'រាជធានី/ខេត្ត', sub: true }
            ]
          ],
          colAligns: ['center', 'left', 'center', 'center', 'center', 'center', 'center', 'center', 'center'],
          rows: (s.students?.[cls.id] || []).map((r, i) => [
            fmtNum(i + 1),
            r.name,
            r.gender,
            fmtNum(r.dob),
            fmtNum(r.age),
            r.commune,
            r.district,
            r.province,
            r.note || ''
          ]),
          signatures: statsSignatures
        }))
      ];
      await exportMultiSheetAdminExcel(sheets, `ស្ថិតិបឋមសិក្សា_${activeYear}.xlsx`);
    }
  };

  const showMobileCards = isMobile && !mobilePreviewA4;

  useRegisterMobileSubTabs('school_classroom_admin', isMobile, {
    activeId: mainTab,
    tabs: [
      {
        id: 'school_inv',
        label: 'សារពើសាលា',
        icon: Building2,
        iconColor: '#16a34a',
        iconBg: '#dcfce7',
        activeGrad: 'linear-gradient(135deg, #22c55e 0%, #15803d 100%)',
        activeBg: '#f0fdf4',
        activeBorder: '#86efac',
        glow: 'rgba(22, 163, 74, 0.3)',
        badge: null
      },
      {
        id: 'class_inv',
        label: 'សារពើថ្នាក់',
        icon: Package,
        iconColor: '#059669',
        iconBg: '#d1fae5',
        activeGrad: 'linear-gradient(135deg, #10b981 0%, #047857 100%)',
        activeBg: '#ecfdf5',
        activeBorder: '#6ee7b7',
        glow: 'rgba(5, 150, 105, 0.3)',
        badge: null
      },
      {
        id: 'stats',
        label: 'ស្ថិតិបឋម',
        icon: BarChart3,
        iconColor: '#0d9488',
        iconBg: '#ccfbf1',
        activeGrad: 'linear-gradient(135deg, #14b8a6 0%, #0f766e 100%)',
        activeBg: '#f0fdfa',
        activeBorder: '#5eead4',
        glow: 'rgba(13, 148, 136, 0.3)',
        badge: null
      },
      {
        id: 'internal_rules',
        label: 'បទបញ្ជា',
        icon: BookOpen,
        iconColor: '#d97706',
        iconBg: '#fef3c7',
        activeGrad: 'linear-gradient(135deg, #f59e0b 0%, #b45309 100%)',
        activeBg: '#fffbeb',
        activeBorder: '#fcd34d',
        glow: 'rgba(217, 119, 6, 0.3)',
        badge: null
      },
      {
        id: 'action_plan',
        label: 'ផែនការ',
        icon: CalendarCheck2,
        iconColor: '#2563eb',
        iconBg: '#dbeafe',
        activeGrad: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
        activeBg: '#eff6ff',
        activeBorder: '#93c5fd',
        glow: 'rgba(37, 99, 235, 0.3)',
        badge: null
      }
    ],
    onSelect: (tabId) => {
      setMainTab(tabId);
      setSearchQuery('');
      setRoomFilter('all');
      setOwnerFilter('all');
    }
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: isMobile ? 10 : 14 }}>
      {/* Top Toolbar (Unified ExamApplicationView Gold-Standard Layout) */}
      <div
        className="no-print admin-report-paper-shift"
        style={{
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: 16,
          padding: isMobile ? '12px' : '16px 20px',
          boxShadow: '0 2px 10px rgba(15, 23, 42, 0.05)',
          ...(pcDockedLayout.isDocked ? pcDockedLayout.boxStyle : {})
        }}
      >
        {isMobile && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, paddingBottom: 10, marginBottom: 10, borderBottom: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
              <div style={{ width: 38, height: 38, borderRadius: 11, background: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)', color: '#ffffff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Building2 size={19} />
              </div>
              <div style={{ minWidth: 0 }}>
                <h2 style={{ margin: 0, fontSize: 15.5, fontWeight: 800, color: '#0f172a', lineHeight: 1.3 }}>
                  រដ្ឋបាលសាលា/ថ្នាក់រៀន
                </h2>
                <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 2 }}>
                  សារពើភ័ណ្ឌ ({fmtNum(data.schoolInventory.length)}) • ៤ ថ្នាក់ • ស្ថិតិ • បទបញ្ជា • ផែនការ ({fmtNum(data.actionPlan?.activities?.length || 0)})
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Row 1: 5 Responsive Segmented Mode Tabs (PC only; Mobile uses fixed Bottom Navigation Bar) */}
        {!isMobile && (
        <div
          role="tablist"
          aria-label="ផ្នែករដ្ឋបាលសាលា"
          style={
            isMobile
              ? {
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 6,
                  paddingBottom: 10,
                  borderBottom: '1px solid #e2e8f0'
                }
              : {
                  display: 'grid',
                  gridTemplateColumns: 'repeat(5, 1fr)',
                  gap: 8,
                  paddingBottom: 12,
                  borderBottom: '1px solid #e2e8f0'
                }
          }
        >
          {[
            { id: 'school_inv', label: isMobile ? 'សារពើភ័ណ្ឌសាលា' : `សារពើភ័ណ្ឌសាលា (${fmtNum(data.schoolInventory.length)})`, icon: Building2 },
            { id: 'class_inv', label: isMobile ? 'សារពើភ័ណ្ឌថ្នាក់' : 'សារពើភ័ណ្ឌ ៤ ថ្នាក់', icon: Package },
            { id: 'stats', label: isMobile ? 'ស្ថិតិបឋម' : 'ស្ថិតិបឋម (៧ Sheets)', icon: BarChart3 },
            { id: 'internal_rules', label: isMobile ? 'បទបញ្ជាផ្ទៃសាលា' : 'បទបញ្ជាផ្ទៃសាលា', icon: BookOpen },
            { id: 'action_plan', label: isMobile ? 'ផែនការសកម្មភាព' : `ផែនការប្រចាំឆ្នាំ (${fmtNum(data.actionPlan?.activities?.length || 0)})`, icon: CalendarCheck2 }
          ].map((tab) => {
            const Icon = tab.icon;
            const active = mainTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => { setMainTab(tab.id); setSearchQuery(''); setRoomFilter('all'); setOwnerFilter('all'); }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: isMobile ? 4 : 6,
                  flex: isMobile ? '1 1 30%' : undefined,
                  minWidth: isMobile ? 102 : 0,
                  height: isMobile ? 36 : 40,
                  padding: isMobile ? '0 7px' : '0 10px',
                  borderRadius: 11,
                  border: `1.5px solid ${active ? '#15803d' : '#cbd5e1'}`,
                  background: active ? 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)' : '#f8fafc',
                  color: active ? '#ffffff' : '#1e293b',
                  fontSize: isMobile ? 11.4 : 12.6,
                  fontWeight: 800,
                  fontFamily: 'inherit',
                  whiteSpace: 'nowrap',
                  cursor: 'pointer',
                  boxShadow: active ? '0 3px 9px rgba(22, 163, 74, 0.25)' : 'none'
                }}
              >
                <Icon size={isMobile ? 13.5 : 14.5} style={{ flexShrink: 0 }} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
        )}

        {/* Row 2 (Centered): Actions + Joined Export Pill Strip */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: isMobile ? 8 : 12, marginTop: isMobile ? 0 : 11 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
            {canEdit && !(mainTab === 'stats' && statsSheet === 'summary') && (
              <button type="button" onClick={openAddItem} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: '#16a34a', border: 'none', color: '#ffffff', padding: isMobile ? '7px 11px' : '8px 13px', borderRadius: 8, fontSize: 12.5, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}>
                <Plus size={14} /> {mainTab === 'internal_rules' ? 'បន្ថែមប្រការ/ចំណុច' : mainTab === 'action_plan' ? 'បន្ថែមសកម្មភាព' : 'បន្ថែមជួរថ្មី'}
              </button>
            )}

            {canEdit && mainTab === 'internal_rules' && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setModal({
                      type: 'rules_meta',
                      isNew: false,
                      form: {
                        docNo: cleanDocNoInput(data.internalRules?.docNo),
                        signatureLunar: data.internalRules?.signatureLunar || '',
                        signatureSolar: data.internalRules?.signatureSolar || '',
                        signatureRole: data.internalRules?.signatureRole || 'ព្រះនាយក',
                        signatureName: data.internalRules?.signatureName || '',
                        showOfficialStamp: Boolean(data.internalRules?.showOfficialStamp),
                        preambleText: (data.internalRules?.preamble || []).join('\n'),
                        ccText: (data.internalRules?.ccItems || []).join('\n')
                      }
                    })
                  }
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: '#f8fafc', border: '1px solid #cbd5e1', color: '#1e293b', padding: isMobile ? '7px 10px' : '8px 12px', borderRadius: 8, fontSize: 12.2, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}
                >
                  <Edit3 size={13.5} /> កែក្បាល/ហត្ថលេខា
                </button>
                <button
                  type="button"
                  onClick={handleToggleRulesStamp}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    background: data.internalRules?.showOfficialStamp ? '#fef2f2' : '#f8fafc',
                    border: `1px solid ${data.internalRules?.showOfficialStamp ? '#ef4444' : '#cbd5e1'}`,
                    color: data.internalRules?.showOfficialStamp ? '#b91c1c' : '#334155',
                    padding: isMobile ? '7px 10px' : '8px 12px',
                    borderRadius: 8,
                    fontSize: 12.2,
                    fontWeight: 700,
                    fontFamily: 'inherit',
                    cursor: 'pointer'
                  }}
                >
                  <Stamp size={13.5} /> ត្រា៖ {data.internalRules?.showOfficialStamp ? 'បើក' : 'បិទ'}
                </button>
              </>
            )}

            {canEdit && mainTab === 'action_plan' && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setModal({
                      type: 'action_plan_meta',
                      isNew: false,
                      form: {
                        title: data.actionPlan?.title || '',
                        leftRefLine: cleanDocNoInput(data.actionPlan?.leftRefLine),
                        leftApproveLine: data.actionPlan?.leftApproveLine || '',
                        leftRole: data.actionPlan?.leftRole || 'ព្រះនាយកសាលា',
                        rightLunar: data.actionPlan?.rightLunar || '',
                        rightSolar: data.actionPlan?.rightSolar || '',
                        rightRoleLine1: data.actionPlan?.rightRoleLine1 || '',
                        rightRoleLine2: data.actionPlan?.rightRoleLine2 || '',
                        showOfficialStamp: Boolean(data.actionPlan?.showOfficialStamp)
                      }
                    })
                  }
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: '#f8fafc', border: '1px solid #cbd5e1', color: '#1e293b', padding: isMobile ? '7px 10px' : '8px 12px', borderRadius: 8, fontSize: 12.2, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}
                >
                  <Edit3 size={13.5} /> កែក្បាល/ហត្ថលេខា
                </button>
                <button
                  type="button"
                  onClick={handleTogglePlanStamp}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    background: data.actionPlan?.showOfficialStamp ? '#fef2f2' : '#f8fafc',
                    border: `1px solid ${data.actionPlan?.showOfficialStamp ? '#ef4444' : '#cbd5e1'}`,
                    color: data.actionPlan?.showOfficialStamp ? '#b91c1c' : '#334155',
                    padding: isMobile ? '7px 10px' : '8px 12px',
                    borderRadius: 8,
                    fontSize: 12.2,
                    fontWeight: 700,
                    fontFamily: 'inherit',
                    cursor: 'pointer'
                  }}
                >
                  <Stamp size={13.5} /> ត្រា៖ {data.actionPlan?.showOfficialStamp ? 'បើក' : 'បិទ'}
                </button>
              </>
            )}
          </div>

          <JoinedExportBar
            isMobile={isMobile}
            canExportOffice={canExportOffice}
            canDownloadPdf={canDownloadPdf}
            onDownloadExcel={mainTab === 'internal_rules' ? null : handleDownloadExcel}
            onDownloadWord={handleDownloadWord}
            onDownloadPdf={handleDownloadPdf}
            onPrint={onPrint}
            isExportingPdf={isExportingPdf}
            excelLabel={mainTab === 'stats' ? 'Excel (7 Sheets)' : mainTab === 'class_inv' ? 'Excel (4 Sheets)' : 'Excel'}
            reportTitle={
              mainTab === 'internal_rules'
                ? 'បទបញ្ជាផ្ទៃក្នុងសាលា'
                : mainTab === 'action_plan'
                  ? 'ផែនការសកម្មភាពប្រចាំឆ្នាំ'
                  : 'រដ្ឋបាលសាលា និងសារពើភ័ណ្ឌ'
            }
          />
        </div>

        {/* Row 3 (Centered): Secondary Pills for Classroom Inventory or 7-Sheet Primary Stats */}
        {mainTab === 'class_inv' && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7, flexWrap: 'wrap', marginTop: 11, paddingTop: 11, borderTop: '1px dashed #e2e8f0' }}>
            {CLASS_KEYS.map((c) => {
              const active = classInvKey === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setClassInvKey(c.id)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: isMobile ? '6px 10px' : '7px 14px',
                    borderRadius: 10,
                    border: `1.5px solid ${active ? '#15803d' : '#cbd5e1'}`,
                    background: active ? 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)' : '#f8fafc',
                    color: active ? '#ffffff' : '#1e293b',
                    fontSize: 12.5,
                    fontWeight: 700,
                    fontFamily: 'inherit',
                    cursor: 'pointer'
                  }}
                >
                  <span>{c.label}</span>
                  <span style={{ fontSize: 11, padding: '1px 7px', borderRadius: 999, background: active ? 'rgba(255,255,255,0.22)' : '#e2e8f0' }}>
                    {fmtNum((data.classInventories?.[c.id] || []).length)}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {mainTab === 'stats' && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, flexWrap: 'wrap', marginTop: 11, paddingTop: 11, borderTop: '1px dashed #e2e8f0' }}>
            {STATS_SHEETS.map((sh) => {
              const active = statsSheet === sh.id;
              return (
                <button
                  key={sh.id}
                  type="button"
                  onClick={() => setStatsSheet(sh.id)}
                  style={{
                    padding: isMobile ? '6px 9px' : '6px 12px',
                    borderRadius: 10,
                    border: `1.5px solid ${active ? '#15803d' : '#cbd5e1'}`,
                    background: active ? 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)' : '#f8fafc',
                    color: active ? '#ffffff' : '#1e293b',
                    fontSize: 12,
                    fontWeight: 700,
                    fontFamily: 'inherit',
                    cursor: 'pointer'
                  }}
                >
                  {sh.label}
                </button>
              );
            })}
          </div>
        )}

        {isStatsStudentSheet && (
          <div style={{ marginTop: 10, paddingTop: 9, borderTop: '1px solid #f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {removedInActiveStatsGradeCount > 0 && (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    fontSize: 11.4,
                    fontWeight: 700,
                    padding: '3px 9px',
                    borderRadius: 999,
                    background: '#ffe4e6',
                    border: '1px solid #fda4af',
                    color: '#9f1239'
                  }}
                >
                  ● ផ្ទៃពណ៌ ({fmtNum(removedInActiveStatsGradeCount)} អង្គ) = បានលុបចោល/បោះបង់ • ព្រីន/PDF ចេញស-ខ្មៅធម្មតា
                </span>
              )}
            </div>
            <div style={{ fontSize: 12.2, fontWeight: 700, color: '#475569' }}>
              {CLASS_KEYS.find((c) => c.id === statsSheet)?.label}៖ សរុប {fmtNum(activeStatsStudentRows.length)} អង្គ/នាក់
              {removedInActiveStatsGradeCount > 0
                ? ` (សកម្ម ${fmtNum(activeStatsStudentRows.length - removedInActiveStatsGradeCount)} អង្គ)`
                : ''}
            </div>
          </div>
        )}

        {/* Row 4: Search & Room Filter for School Inventory */}
        {mainTab === 'school_inv' && (
          <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid #f1f5f9', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ position: 'relative', flex: '1 1 220px', maxWidth: 320 }}>
              <Search size={14} color="#64748b" style={{ position: 'absolute', left: 10, top: 10, pointerEvents: 'none' }} />
              <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="ស្វែងរកសម្ភារៈ កូដ ឬបន្ទប់..." style={{ ...inputStyle, height: 34, paddingLeft: 30, fontSize: 12.5 }} />
            </div>
            <MobileCustomSelect value={roomFilter} onChange={(e) => setRoomFilter(e.target.value)} style={{ ...inputStyle, width: 'auto', height: 34, fontSize: 12.5 }}>
              <option value="all">គ្រប់បន្ទប់ទាំងអស់ ({fmtNum(data.schoolInventory.length)})</option>
              {uniqueRooms.map((rm) => (
                <option key={rm} value={rm}>{rm}</option>
              ))}
            </MobileCustomSelect>
            <div style={{ marginLeft: 'auto', fontSize: 12.5, fontWeight: 700, color: '#166534' }}>
              តម្លៃសរុប៖ ${totalSchoolUsd.toLocaleString('en-US')}
            </div>
          </div>
        )}

        {/* Row 4b: Search & Owner Filter for Annual Action Plan */}
        {mainTab === 'action_plan' && (
          <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid #f1f5f9', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ position: 'relative', flex: '1 1 220px', maxWidth: 320 }}>
              <Search size={14} color="#64748b" style={{ position: 'absolute', left: 10, top: 10, pointerEvents: 'none' }} />
              <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="ស្វែងរកសកម្មភាព ឬអ្នកទទួលខុសត្រូវ..." style={{ ...inputStyle, height: 34, paddingLeft: 30, fontSize: 12.5 }} />
            </div>
            <MobileCustomSelect value={ownerFilter} onChange={(e) => setOwnerFilter(e.target.value)} style={{ ...inputStyle, width: isMobile ? '100%' : 'auto', maxWidth: '100%', height: 34, fontSize: 12.5 }}>
              <option value="all">គ្រប់ផ្នែកទទួលខុសត្រូវ ({fmtNum(data.actionPlan?.activities?.length || 0)})</option>
              {uniquePlanOwners.map((ow) => (
                <option key={ow} value={ow}>{ow}</option>
              ))}
            </MobileCustomSelect>
            <div style={{ marginLeft: 'auto', fontSize: 12, fontWeight: 700, color: '#166534' }}>
              បង្ហាញ {fmtNum(filteredActionPlanActivities.length)} / {fmtNum(data.actionPlan?.activities?.length || 0)} សកម្មភាព {canEdit && !isMobile ? '• ចុចលើប្រអប់ខែ ១-១២ ដើម្បីធីក x' : ''}
            </div>
          </div>
        )}
      </div>

      {/* Main Content */}
      {showMobileCards ? (
        <>
          <div className="no-print" style={{ display: 'flex', flexDirection: 'column', gap: 7, paddingBottom: isMobile && isDrawerOpen ? '52vh' : 0 }}>
            {mainTab === 'school_inv' &&
              filteredSchoolInv.map((r, i) => (
                <div key={r.id} style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 12, padding: '10px 11px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                  <div>
                    <div style={{ fontSize: 13.8, fontWeight: 800, color: '#0f172a' }}>{fmtNum(i + 1)}. {r.description}</div>
                    <div style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>{r.category} • {r.location} • {fmtNum(r.quantity)}</div>
                    <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 2 }}>{r.assetCode} • {fmtNum(r.priceText)} • {r.condition}</div>
                  </div>
                  {canEdit && (
                    <div style={{ display: 'flex', gap: 5, flexShrink: 0 }}>
                      <button type="button" onClick={() => setModal({ type: 'school_inv', isNew: false, form: { ...r } })} style={{ width: 30, height: 30, borderRadius: 8, border: '1px solid #cbd5e1', background: '#f8fafc', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><Edit3 size={14} /></button>
                      <button type="button" onClick={() => handleDeleteItem('school_inv', r)} style={{ width: 30, height: 30, borderRadius: 8, border: '1px solid #fecaca', background: '#fef2f2', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><Trash2 size={14} color="#dc2626" /></button>
                    </div>
                  )}
                </div>
              ))}

            {mainTab === 'class_inv' &&
              activeClassInvItems.map((r, i) => (
                <div key={r.id} style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 12, padding: '10px 11px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div>
                    <div style={{ fontSize: 13.8, fontWeight: 800, color: '#0f172a' }}>{fmtNum(i + 1)}. {r.name}</div>
                    <div style={{ fontSize: 12, color: '#15803d', fontWeight: 700 }}>ចំនួន៖ {fmtNum(r.quantity)} {r.note ? `• ${r.note}` : ''}</div>
                  </div>
                  {canEdit && (
                    <div style={{ display: 'flex', gap: 5, flexShrink: 0 }}>
                      <button type="button" onClick={() => setModal({ type: 'class_inv', isNew: false, form: { ...r } })} style={{ width: 30, height: 30, borderRadius: 8, border: '1px solid #cbd5e1', background: '#f8fafc', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><Edit3 size={14} /></button>
                      <button type="button" onClick={() => handleDeleteItem('class_inv', r)} style={{ width: 30, height: 30, borderRadius: 8, border: '1px solid #fecaca', background: '#fef2f2', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><Trash2 size={14} color="#dc2626" /></button>
                    </div>
                  )}
                </div>
              ))}

            {mainTab === 'stats' && statsSheet === 'summary' && (
              <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 14, padding: 14, display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
                <div style={{ background: '#f0fdf4', borderRadius: 10, padding: 10 }}>
                  <div style={{ fontSize: 11.5, color: '#166534', fontWeight: 700 }}>សមណសិស្ស ៤ ថ្នាក់</div>
                  <div style={{ fontSize: 20, fontWeight: 800, color: '#14532d' }}>
                    {fmtNum((data.stats.students?.k?.length || 0) + (data.stats.students?.g1?.length || 0) + (data.stats.students?.g2?.length || 0) + (data.stats.students?.g3?.length || 0))}
                  </div>
                </div>
                <div style={{ background: '#eff6ff', borderRadius: 10, padding: 10 }}>
                  <div style={{ fontSize: 11.5, color: '#1d4ed8', fontWeight: 700 }}>គណៈគ្រប់គ្រង & គ្រូ</div>
                  <div style={{ fontSize: 20, fontWeight: 800, color: '#1e3a8a' }}>{fmtNum((data.stats.managementStaff || []).length)}</div>
                </div>
              </div>
            )}

            {mainTab === 'stats' && statsSheet === 'mgmt' &&
              (data.stats.managementStaff || []).map((r, i) => (
                <div key={r.id} style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 12, padding: '9px 11px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontSize: 13.8, fontWeight: 800 }}>{fmtNum(i + 1)}. {r.name}</div>
                    <div style={{ fontSize: 12, color: '#475569' }}>{r.role} • {r.staffType} • {fmtNum(r.dob)}</div>
                  </div>
                  {canEdit && (
                    <div style={{ display: 'flex', gap: 5, flexShrink: 0 }}>
                      <button type="button" onClick={() => setModal({ type: 'mgmt', isNew: false, form: { ...r } })} style={{ width: 29, height: 29, borderRadius: 8, border: '1px solid #cbd5e1', background: '#f8fafc', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><Edit3 size={13} /></button>
                      <button type="button" onClick={() => handleDeleteItem('mgmt', r)} style={{ width: 29, height: 29, borderRadius: 8, border: '1px solid #fecaca', background: '#fef2f2', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><Trash2 size={13} color="#dc2626" /></button>
                    </div>
                  )}
                </div>
              ))}

            {mainTab === 'stats' && statsSheet === 'teachers' &&
              (data.stats.teachers || []).map((r, i) => (
                <div key={r.id} style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 12, padding: '9px 11px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontSize: 13.8, fontWeight: 800 }}>{fmtNum(i + 1)}. {r.name}</div>
                    <div style={{ fontSize: 12, color: '#475569' }}>មុខវិជ្ជា៖ {r.subject} • {r.education || '—'} • {r.teacherType}</div>
                  </div>
                  {canEdit && (
                    <div style={{ display: 'flex', gap: 5, flexShrink: 0 }}>
                      <button type="button" onClick={() => setModal({ type: 'teachers', isNew: false, form: { ...r } })} style={{ width: 29, height: 29, borderRadius: 8, border: '1px solid #cbd5e1', background: '#f8fafc', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><Edit3 size={13} /></button>
                      <button type="button" onClick={() => handleDeleteItem('teachers', r)} style={{ width: 29, height: 29, borderRadius: 8, border: '1px solid #fecaca', background: '#fef2f2', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><Trash2 size={13} color="#dc2626" /></button>
                    </div>
                  )}
                </div>
              ))}

            {mainTab === 'stats' && ['k', 'g1', 'g2', 'g3'].includes(statsSheet) &&
              (data.stats.students?.[statsSheet] || []).map((r, i) => {
                const isRemoved = isStatsStudentRemoved(r);
                return (
                <div
                  key={r.id}
                  style={{
                    background: isRemoved ? '#fff1f2' : '#ffffff',
                    border: isRemoved ? '1px solid #fda4af' : '1px solid #e2e8f0',
                    borderRadius: 12,
                    padding: '9px 11px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 11.5, fontWeight: 800, background: isRemoved ? '#fecdd3' : '#e2e8f0', color: isRemoved ? '#9f1239' : '#1e293b', borderRadius: 6, padding: '1px 6px' }}>{fmtNum(i + 1)}</span>
                      <strong style={{ fontSize: 13.8, color: isRemoved ? '#881337' : '#0f172a' }}>{r.name}</strong>
                      {isRemoved && (
                        <span style={{ fontSize: 10.5, fontWeight: 700, padding: '1px 7px', borderRadius: 999, background: '#ffe4e6', border: '1px solid #fda4af', color: '#9f1239' }}>
                          លុបចោល / បោះបង់
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 12, color: '#475569', marginTop: 3 }}>{fmtNum(r.dob)} (អាយុ {fmtNum(r.age)}) • {[r.commune, r.district, r.province].filter(Boolean).join(', ')}</div>
                  </div>
                  {canEdit && (
                    <div style={{ display: 'flex', gap: 5, flexShrink: 0 }}>
                      <button type="button" onClick={() => setModal({ type: 'stats_student', gradeKey: statsSheet, isNew: false, form: { ...r } })} style={{ width: 29, height: 29, borderRadius: 8, border: '1px solid #cbd5e1', background: '#f8fafc', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }} title="កែទិន្នន័យសមណសិស្សនេះ"><Edit3 size={13} /></button>
                    </div>
                  )}
                </div>
                );
              })}

            {mainTab === 'internal_rules' &&
              (data.internalRules?.blocks || []).map((b) => {
                const isChapter = b.kind === 'chapter' || b.kind === 'chapter_title';
                const isArticle = b.kind === 'article' || b.kind === 'part';
                return (
                  <div
                    key={b.id}
                    style={{
                      background: isChapter ? '#eff6ff' : '#ffffff',
                      border: `1px solid ${isChapter ? '#bfdbfe' : '#e2e8f0'}`,
                      borderRadius: 12,
                      padding: '9px 11px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      gap: 8
                    }}
                  >
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: isChapter ? 14 : 13,
                          fontWeight: isChapter || isArticle ? 800 : 500,
                          color: isChapter ? '#1e3a8a' : '#0f172a',
                          lineHeight: 1.5
                        }}
                      >
                        {b.kind === 'article' && b.label ? `${b.label} — ` : b.kind === 'bullet' ? '• ' : ''}
                        {b.text}
                      </div>
                    </div>
                    {canEdit && (
                      <div style={{ display: 'flex', gap: 5, flexShrink: 0 }}>
                        <button
                          type="button"
                          onClick={() => setModal({ type: 'rules_block', isNew: false, form: { ...b } })}
                          style={{ width: 29, height: 29, borderRadius: 8, border: '1px solid #cbd5e1', background: '#f8fafc', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                        >
                          <Edit3 size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteItem('rules_block', b)}
                          style={{ width: 29, height: 29, borderRadius: 8, border: '1px solid #fecaca', background: '#fef2f2', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                        >
                          <Trash2 size={13} color="#dc2626" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}

            {mainTab === 'action_plan' &&
              filteredActionPlanActivities.map((row, idx) => {
                const months = Array.isArray(row.months) && row.months.length === 12 ? row.months : Array(12).fill(false);
                return (
                  <div
                    key={row.id}
                    style={{
                      background: '#ffffff',
                      border: '1px solid #e2e8f0',
                      borderRadius: 12,
                      padding: '10px 11px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 7
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 13.5, fontWeight: 800, color: '#0f172a', lineHeight: 1.45 }}>
                          {fmtNum(idx + 1)}. {row.description}
                        </div>
                        <div style={{ fontSize: 11.8, color: '#475569', marginTop: 2 }}>
                          {row.owner || '—'} {row.budget ? `• ថវិកា៖ ${fmtNum(row.budget)}` : ''} {row.note ? `• ${row.note}` : ''}
                        </div>
                      </div>
                      {canEdit && (
                        <div style={{ display: 'flex', gap: 5, flexShrink: 0 }}>
                          <button
                            type="button"
                            onClick={() => setModal({ type: 'action_plan_row', isNew: false, form: { ...row, months: [...months] } })}
                            style={{ width: 29, height: 29, borderRadius: 8, border: '1px solid #cbd5e1', background: '#f8fafc', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                          >
                            <Edit3 size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteItem('action_plan_row', row)}
                            style={{ width: 29, height: 29, borderRadius: 8, border: '1px solid #fecaca', background: '#fef2f2', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                          >
                            <Trash2 size={13} color="#dc2626" />
                          </button>
                        </div>
                      )}
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: 3 }}>
                      {months.map((checked, mIdx) => (
                        <button
                          key={mIdx}
                          type="button"
                          disabled={!canEdit}
                          onClick={() => handleToggleActionPlanMonth(row.id, mIdx)}
                          style={{
                            height: 24,
                            borderRadius: 6,
                            border: `1px solid ${checked ? '#16a34a' : '#cbd5e1'}`,
                            background: checked ? '#dcfce7' : '#f8fafc',
                            color: checked ? '#166534' : '#94a3b8',
                            fontSize: 10.5,
                            fontWeight: 800,
                            fontFamily: 'inherit',
                            cursor: canEdit ? 'pointer' : 'default',
                            padding: 0
                          }}
                        >
                          {fmtNum(mIdx + 1)}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
          </div>

          <div className="offscreen-print-container" aria-hidden="true">
            {mainTab === 'school_inv' ? (
              <OfficialSchoolInventoryDoc id={offId} items={filteredSchoolInv} activeYear={activeYear} academicYearRange={academicYearRange} totalUsd={totalSchoolUsd} useKhmerNumerals={useKhmerNumerals} />
            ) : mainTab === 'class_inv' ? (
              <OfficialClassInventoryDoc id={offId} gradeLabel={activeClassLabel} items={activeClassInvItems} activeYear={activeYear} academicYearRange={academicYearRange} useKhmerNumerals={useKhmerNumerals} />
            ) : mainTab === 'internal_rules' ? (
              <InternalRulesDocument id={offId} rules={data.internalRules} useKhmerNumerals={useKhmerNumerals} />
            ) : mainTab === 'action_plan' ? (
              <AnnualActionPlanDocument id={offId} plan={data.actionPlan} activities={filteredActionPlanActivities} useKhmerNumerals={useKhmerNumerals} />
            ) : (
              <OfficialPrimaryStatsDoc id={offId} stats={data.stats} activeSheet={statsSheet} activeYear={activeYear} academicYearRange={academicYearRange} useKhmerNumerals={useKhmerNumerals} activeMasterNameSet={activeMasterNameSet} isExportingPdf />
            )}
          </div>
        </>
      ) : (
        <div
          className="admin-report-paper-shift"
          style={{
            paddingBottom: isMobile && isDrawerOpen ? '52vh' : 0,
            ...(pcDockedLayout.isDocked ? pcDockedLayout.boxStyle : {})
          }}
        >
          <A4SheetScaler key={`${mainTab}-${mainTab === 'stats' ? statsSheet : ''}-${isLandscape ? 'landscape' : 'portrait'}`} orientation={isLandscape ? 'landscape' : 'portrait'}>
            {mainTab === 'school_inv' ? (
              <OfficialSchoolInventoryDoc
                id={docId}
                items={filteredSchoolInv}
                activeYear={activeYear}
                academicYearRange={academicYearRange}
                totalUsd={totalSchoolUsd}
                useKhmerNumerals={useKhmerNumerals}
                canEdit={canEdit && !isExportingPdf}
                onInlineSaveRow={handleInlineSaveSchoolInvRow}
                onDeleteRow={(r) => handleDeleteItem('school_inv', r)}
              />
            ) : mainTab === 'class_inv' ? (
              <OfficialClassInventoryDoc
                id={docId}
                gradeLabel={activeClassLabel}
                items={activeClassInvItems}
                activeYear={activeYear}
                academicYearRange={academicYearRange}
                useKhmerNumerals={useKhmerNumerals}
                canEdit={canEdit && !isExportingPdf}
                onInlineSaveRow={handleInlineSaveClassInvRow}
                onDeleteRow={(r) => handleDeleteItem('class_inv', r)}
              />
            ) : mainTab === 'internal_rules' ? (
              <InternalRulesDocument
                id={docId}
                rules={data.internalRules}
                useKhmerNumerals={useKhmerNumerals}
                canEdit={canEdit && !isExportingPdf}
                onEditBlock={(b) => setModal({ type: 'rules_block', isNew: false, form: { ...b } })}
                onChangeStampOffsets={canEdit && !isExportingPdf ? handleChangeRulesStampOffsets : null}
              />
            ) : mainTab === 'action_plan' ? (
              <AnnualActionPlanDocument
                id={docId}
                plan={data.actionPlan}
                activities={filteredActionPlanActivities}
                useKhmerNumerals={useKhmerNumerals}
                canEdit={canEdit && !isExportingPdf}
                onToggleMonth={handleToggleActionPlanMonth}
                onInlineSaveRow={handleInlineSaveActionPlanRow}
                onDeleteRow={(row) => handleDeleteItem('action_plan_row', row)}
                onChangeStampOffsets={canEdit && !isExportingPdf ? handleChangePlanStampOffsets : null}
              />
            ) : (
              <OfficialPrimaryStatsDoc
                id={docId}
                stats={data.stats}
                activeSheet={statsSheet}
                activeYear={activeYear}
                academicYearRange={academicYearRange}
                useKhmerNumerals={useKhmerNumerals}
                activeMasterNameSet={activeMasterNameSet}
                isExportingPdf={isExportingPdf}
                canEdit={canEdit && !isExportingPdf}
                onInlineSaveStatsRow={handleInlineSaveStatsRow}
                onDeleteStatsRow={handleDeleteItem}
              />
            )}
          </A4SheetScaler>
        </div>
      )}

      {/* Docked Side / Bottom Drawer Editor (Image 2 Style — Zero Dark Backdrop!) */}
      {modal && (
        <ReportSectionDrawer
          isOpen
          isMobile={isMobile}
          sections={[{ id: 'item', label: modal.isNew ? 'បន្ថែមទិន្នន័យថ្មី' : 'កែប្រែទិន្នន័យ' }]}
          activeSectionId="item"
          onSelectSection={() => {}}
          onSave={handleSaveModal}
          onCancel={() => setModal(null)}
          onDelete={!modal.isNew && modal.type !== 'rules_meta' && modal.type !== 'action_plan_meta' && modal.type !== 'stats_student' ? () => handleDeleteItem(modal.type, modal.form) : null}
          theme="sky"
          headerHeight={headerHeight}
          drawerWidthPx={pcDockedLayout.isDocked ? pcDockedLayout.drawerWidth : null}
        >
            {modal.type === 'school_inv' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div><label style={labelStyle}>ប្រភេទសម្ភារៈ</label><input type="text" value={modal.form.category} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, category: e.target.value } }))} style={inputStyle} /></div>
                  <div><label style={labelStyle}>ទីតាំង/អ្នកប្រើ</label><input type="text" value={modal.form.location} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, location: e.target.value } }))} style={inputStyle} /></div>
                </div>
                <div><label style={labelStyle}>បរិយាយសម្ភារៈ *</label><input type="text" value={modal.form.description} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, description: e.target.value } }))} style={inputStyle} /></div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                  <div><label style={labelStyle}>កាលបរិច្ឆេទ</label><input type="text" value={modal.form.date} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, date: e.target.value } }))} style={inputStyle} /></div>
                  <div><label style={labelStyle}>បរិមាណ</label><input type="text" value={modal.form.quantity} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, quantity: e.target.value } }))} style={inputStyle} /></div>
                  <div><label style={labelStyle}>តម្លៃសរុប</label><input type="text" value={modal.form.priceText} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, priceText: e.target.value } }))} style={inputStyle} /></div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                  <div><label style={labelStyle}>លេខសម្គាល់</label><input type="text" value={modal.form.assetCode} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, assetCode: e.target.value } }))} style={inputStyle} /></div>
                  <div><label style={labelStyle}>លេខតាមចំនួន</label><input type="text" value={modal.form.serialCode} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, serialCode: e.target.value } }))} style={inputStyle} /></div>
                  <div><label style={labelStyle}>ស្ថានភាព</label><input type="text" value={modal.form.condition} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, condition: e.target.value } }))} style={inputStyle} /></div>
                </div>
              </div>
            )}

            {modal.type === 'class_inv' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                <div><label style={labelStyle}>ឈ្មោះសម្ភារៈ *</label><input type="text" value={modal.form.name} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, name: e.target.value } }))} style={inputStyle} /></div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div><label style={labelStyle}>ចំនួន</label><input type="text" value={modal.form.quantity} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, quantity: e.target.value } }))} style={inputStyle} /></div>
                  <div><label style={labelStyle}>ផ្សេងៗ</label><input type="text" value={modal.form.note} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, note: e.target.value } }))} style={inputStyle} /></div>
                </div>
              </div>
            )}

            {(modal.type === 'mgmt' || modal.type === 'teachers' || modal.type === 'stats_student') && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 8 }}>
                  <div><label style={labelStyle}>គោត្តនាម-នាម *</label><input type="text" value={modal.form.name} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, name: e.target.value } }))} style={inputStyle} /></div>
                  <div><label style={labelStyle}>ភេទ</label><MobileCustomSelect value={modal.form.gender} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, gender: e.target.value } }))} style={inputStyle}><option value="បព្វជិត">បព្វជិត</option><option value="ប្រុស">ប្រុស</option><option value="ស្រី">ស្រី</option></MobileCustomSelect></div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div><label style={labelStyle}>ថ្ងៃខែឆ្នាំកំណើត</label><input type="text" value={modal.form.dob} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, dob: e.target.value } }))} style={inputStyle} /></div>
                  {modal.type === 'mgmt' && (
                    <div><label style={labelStyle}>តួនាទី</label><input type="text" value={modal.form.role} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, role: e.target.value } }))} style={inputStyle} /></div>
                  )}
                  {modal.type === 'teachers' && (
                    <div><label style={labelStyle}>មុខវិជ្ជាបង្រៀន</label><input type="text" value={modal.form.subject} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, subject: e.target.value } }))} style={inputStyle} /></div>
                  )}
                  {modal.type === 'stats_student' && (
                    <div><label style={labelStyle}>អាយុ</label><input type="text" value={modal.form.age} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, age: e.target.value } }))} style={inputStyle} /></div>
                  )}
                </div>
                {modal.type === 'mgmt' && (
                  <div>
                    <label style={labelStyle}>ប្រភេទមន្ត្រី</label>
                    <MobileCustomSelect value={modal.form.staffType} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, staffType: e.target.value } }))} style={inputStyle}>
                      <option value="ក្របខណ្ឌ">ក្របខណ្ឌ</option>
                      <option value="និច្ចភត្ត">និច្ចភត្ត</option>
                      <option value="កិច្ចសន្យា">កិច្ចសន្យា</option>
                      <option value="ស្ម័គ្រចិត្ត">ស្ម័គ្រចិត្ត</option>
                    </MobileCustomSelect>
                  </div>
                )}
                {modal.type === 'teachers' && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <div><label style={labelStyle}>កម្រិតវប្បធម៌</label><input type="text" value={modal.form.education} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, education: e.target.value } }))} style={inputStyle} /></div>
                    <div>
                      <label style={labelStyle}>ប្រភេទគ្រូ</label>
                      <MobileCustomSelect value={modal.form.teacherType} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, teacherType: e.target.value } }))} style={inputStyle}>
                        <option value="ក្របខណ្ឌ">ក្របខណ្ឌ</option>
                        <option value="កិច្ចសន្យា">កិច្ចសន្យា</option>
                        <option value="ស្ម័គ្រចិត្ត">ស្ម័គ្រចិត្ត</option>
                      </MobileCustomSelect>
                    </div>
                  </div>
                )}
                {modal.type === 'stats_student' && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                    <div><label style={labelStyle}>ឃុំ/សង្កាត់</label><input type="text" value={modal.form.commune} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, commune: e.target.value } }))} style={inputStyle} /></div>
                    <div><label style={labelStyle}>ស្រុក/ក្រុង</label><input type="text" value={modal.form.district} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, district: e.target.value } }))} style={inputStyle} /></div>
                    <div><label style={labelStyle}>ខេត្ត</label><input type="text" value={modal.form.province} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, province: e.target.value } }))} style={inputStyle} /></div>
                  </div>
                )}
              </div>
            )}

            {modal.type === 'rules_block' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                <div style={{ display: 'grid', gridTemplateColumns: modal.form.kind === 'article' ? '1fr 1fr' : '1fr', gap: 8 }}>
                  <div>
                    <label style={labelStyle}>ប្រភេទបន្ទាត់</label>
                    <MobileCustomSelect value={modal.form.kind} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, kind: e.target.value } }))} style={inputStyle}>
                      <option value="chapter">ជំពូក (កណ្ដាល អក្សរមូល)</option>
                      <option value="chapter_title">ចំណងជើងជំពូក</option>
                      <option value="part">ផ្នែកទី...</option>
                      <option value="article">ប្រការទី...</option>
                      <option value="subhead">ចំណងជើងរង</option>
                      <option value="bullet">ចំណុចរាយ (-)</option>
                      <option value="letter_item">ចំណុចអក្សរ (ក- ខ- គ-)</option>
                    </MobileCustomSelect>
                  </div>
                  {modal.form.kind === 'article' && (
                    <div>
                      <label style={labelStyle}>លេខប្រការ (ឧ. ប្រការ២០)</label>
                      <input type="text" value={modal.form.label || ''} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, label: e.target.value } }))} style={inputStyle} />
                    </div>
                  )}
                </div>
                <div>
                  <label style={labelStyle}>ខ្លឹមសារ *</label>
                  <textarea
                    rows={5}
                    value={modal.form.text || ''}
                    onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, text: e.target.value } }))}
                    style={{ ...inputStyle, height: 'auto', padding: '8px 10px', lineHeight: 1.6, resize: 'vertical' }}
                  />
                </div>
              </div>
            )}

            {modal.type === 'rules_meta' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                <div><label style={labelStyle}>លេខឯកសារ</label><input type="text" placeholder="ឧ. ០០៩/២៦ (ទុកទទេ = ចេញចំណុច....)" value={modal.form.docNo} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, docNo: e.target.value } }))} style={inputStyle} /></div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div><label style={labelStyle}>កាលបរិច្ឆេទចន្ទគតិ</label><input type="text" value={modal.form.signatureLunar} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, signatureLunar: e.target.value } }))} style={inputStyle} /></div>
                  <div><label style={labelStyle}>កាលបរិច្ឆេទសុរិយគតិ</label><input type="text" value={modal.form.signatureSolar} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, signatureSolar: e.target.value } }))} style={inputStyle} /></div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div><label style={labelStyle}>តួនាទីចុះហត្ថលេខា</label><input type="text" value={modal.form.signatureRole} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, signatureRole: e.target.value } }))} style={inputStyle} /></div>
                  <div><label style={labelStyle}>ព្រះនាម/ឈ្មោះ</label><input type="text" value={modal.form.signatureName} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, signatureName: e.target.value } }))} style={inputStyle} /></div>
                </div>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 12.8, fontWeight: 700, color: '#0f172a', cursor: 'pointer' }}>
                  <input type="checkbox" checked={Boolean(modal.form.showOfficialStamp)} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, showOfficialStamp: e.target.checked } }))} />
                  បង្ហាញត្រា និងហត្ថលេខាផ្លូវការ
                </label>
                <div>
                  <label style={labelStyle}>យោង (១ បន្ទាត់ = ១ ចំណុច)</label>
                  <textarea rows={4} value={modal.form.preambleText} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, preambleText: e.target.value } }))} style={{ ...inputStyle, height: 'auto', padding: '8px 10px', lineHeight: 1.55 }} />
                </div>
                <div>
                  <label style={labelStyle}>ចម្លងប្រគេន-ជូន (១ បន្ទាត់ = ១ ចំណុច)</label>
                  <textarea rows={4} value={modal.form.ccText} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, ccText: e.target.value } }))} style={{ ...inputStyle, height: 'auto', padding: '8px 10px', lineHeight: 1.55 }} />
                </div>
              </div>
            )}

            {modal.type === 'action_plan_row' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                <div><label style={labelStyle}>បរិយាយសកម្មភាព *</label><input type="text" value={modal.form.description} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, description: e.target.value } }))} style={inputStyle} /></div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div><label style={labelStyle}>អ្នកទទួលខុសត្រូវ</label><input type="text" value={modal.form.owner} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, owner: e.target.value } }))} style={inputStyle} /></div>
                  <div><label style={labelStyle}>ថវិការ</label><input type="text" value={modal.form.budget} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, budget: e.target.value } }))} style={inputStyle} /></div>
                </div>
                <div>
                  <label style={labelStyle}>ខែអនុវត្ត (ធីក x លើខែ ១-១២)</label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 5 }}>
                    {(modal.form.months || Array(12).fill(false)).map((checked, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          const next = [...(modal.form.months || Array(12).fill(false))];
                          next[idx] = !next[idx];
                          setModal((p) => ({ ...p, form: { ...p.form, months: next } }));
                        }}
                        style={{
                          height: 30,
                          borderRadius: 7,
                          border: `1.5px solid ${checked ? '#16a34a' : '#cbd5e1'}`,
                          background: checked ? '#dcfce7' : '#f8fafc',
                          color: checked ? '#166534' : '#475569',
                          fontSize: 12,
                          fontWeight: 800,
                          fontFamily: 'inherit',
                          cursor: 'pointer'
                        }}
                      >
                        ខែ {fmtNum(idx + 1)} {checked ? '✓' : ''}
                      </button>
                    ))}
                  </div>
                </div>
                <div><label style={labelStyle}>ផ្សេងៗ</label><input type="text" value={modal.form.note} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, note: e.target.value } }))} style={inputStyle} /></div>
              </div>
            )}

            {modal.type === 'action_plan_meta' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                <div><label style={labelStyle}>ចំណងជើងផែនការ</label><input type="text" value={modal.form.title} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, title: e.target.value } }))} style={inputStyle} /></div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div><label style={labelStyle}>លេខយោង (ឆ្វេង)</label><input type="text" placeholder="ឧ. ០១២/២៦ (ទុកទទេ = ចេញចំណុច....)" value={modal.form.leftRefLine} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, leftRefLine: e.target.value } }))} style={inputStyle} /></div>
                  <div><label style={labelStyle}>តួនាទីអនុម័ត (ឆ្វេង)</label><input type="text" value={modal.form.leftRole} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, leftRole: e.target.value } }))} style={inputStyle} /></div>
                </div>
                <div><label style={labelStyle}>ឃ្លាឯកភាព (ឆ្វេង)</label><input type="text" value={modal.form.leftApproveLine} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, leftApproveLine: e.target.value } }))} style={inputStyle} /></div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div><label style={labelStyle}>កាលបរិច្ឆេទចន្ទគតិ (ស្ដាំ)</label><input type="text" value={modal.form.rightLunar} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, rightLunar: e.target.value } }))} style={inputStyle} /></div>
                  <div><label style={labelStyle}>កាលបរិច្ឆេទសុរិយគតិ (ស្ដាំ)</label><input type="text" value={modal.form.rightSolar} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, rightSolar: e.target.value } }))} style={inputStyle} /></div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div><label style={labelStyle}>តួនាទីអ្នកធ្វើ (ជួរ១)</label><input type="text" value={modal.form.rightRoleLine1} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, rightRoleLine1: e.target.value } }))} style={inputStyle} /></div>
                  <div><label style={labelStyle}>តួនាទីអ្នកធ្វើ (ជួរ២)</label><input type="text" value={modal.form.rightRoleLine2} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, rightRoleLine2: e.target.value } }))} style={inputStyle} /></div>
                </div>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 12.8, fontWeight: 700, color: '#0f172a', cursor: 'pointer' }}>
                  <input type="checkbox" checked={Boolean(modal.form.showOfficialStamp)} onChange={(e) => setModal((p) => ({ ...p, form: { ...p.form, showOfficialStamp: e.target.checked } }))} />
                  បង្ហាញត្រា និងហត្ថលេខាផ្លូវការលើព្រះនាយកសាលា
                </label>
              </div>
            )}
        </ReportSectionDrawer>
      )}

      {toastMsg && (
        <div className="no-print" style={{ position: 'fixed', left: '50%', bottom: isMobile ? 92 : 28, transform: 'translateX(-50%)', background: 'rgba(15, 23, 42, 0.94)', color: '#ffffff', padding: '9px 16px', borderRadius: 10, fontSize: 13, fontWeight: 700, zIndex: 1500, pointerEvents: 'none' }}>
          ✓ {toastMsg}
        </div>
      )}
    </div>
  );
}
