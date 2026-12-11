import React, { useState, useMemo, useCallback, useRef } from 'react';
import {
  Clock,
  Plus,
  Edit3,
  Trash2,
  FileText,
  FileSpreadsheet,
  Printer,
  RotateCcw,
  ArrowLeft,
  Settings,
  Save,
  X,
  Copy
} from 'lucide-react';
import KhmerRoyalDivider from './KhmerRoyalDivider';
import A4SheetScaler, { PrintMarginFrame } from './A4SheetScaler';
import TelegramSendMenu from './TelegramSendMenu';
import {
  toKhmerDigits,
  toArabicDigits,
  parseKhmerNumber,
  formatKhmerCurrency
} from '../utils/khmerNumerals';
import { KHMER_SOLAR_MONTHS, getMonthEndReportDates } from '../utils/khmerCalendar';
import { exportGenericAdminDocToWord } from '../utils/wordExporter';
import { exportGenericAdminSheetToExcel } from '../utils/excelExporter';
import { exportElementToPdf } from '../utils/pdfExporter';

const SIEMREAP_FONT = "'Khmer OS Siemreap', 'Siemreap', 'Battambang', sans-serif";
const MOUL_FONT = "'Khmer OS Muol Light', 'Khmer OS Moul Light', 'Khmer OS Muol', 'Moul', serif";

const DEFAULT_HOURLY_RATE_KHR = 4000;

const INITIAL_HOURLY_TEACHERS_2026_06 = [
  { id: 'ht-1', name: 'យាន ធាវី', hours: 7, rate: 4000, note: '' },
  { id: 'ht-2', name: 'វ៉ន វិច្ចិកា', hours: 13, rate: 4000, note: '' },
  { id: 'ht-3', name: 'ស៊ីម រតនា', hours: 12, rate: 4000, note: '' },
  { id: 'ht-4', name: 'នួន ស្រីម៉ី', hours: 19, rate: 4000, note: '' },
  { id: 'ht-5', name: 'អេង ឈុនអ៊ាង', hours: 20, rate: 4000, note: '' },
  { id: 'ht-6', name: 'សេង សាវឿន', hours: 42, rate: 4000, note: '' }
];

function getHourlyTeacherStorageKey(monthKey = '2026-06') {
  return `hourly-teacher-${monthKey || '2026-06'}`;
}

function getMonthMeta(monthKey = '2026-06') {
  const [yStr, mStr] = String(monthKey || '2026-06').split('-');
  const y = parseInt(yStr, 10) || 2026;
  const m = Math.max(1, Math.min(12, parseInt(mStr, 10) || 6));
  const monthName = KHMER_SOLAR_MONTHS[m - 1] || 'មិថុនា';
  const dates = getMonthEndReportDates(monthKey);
  return { y, m, monthName, dates };
}

function buildDefaultHourlyTeacherState(monthKey = '2026-06') {
  const { y, monthName, dates } = getMonthMeta(monthKey);
  const isJune2026 = monthKey === '2026-06';
  const rows = INITIAL_HOURLY_TEACHERS_2026_06.map((t, idx) => ({
    ...t,
    id: `ht-${monthKey}-${idx + 1}`,
    hours: isJune2026 ? t.hours : 0
  }));

  return {
    id: `admin-${getHourlyTeacherStorageKey(monthKey)}`,
    hourlyTeacherV1: true,
    monthKey,
    defaultRate: DEFAULT_HOURLY_RATE_KHR,
    header: {
      ministry: 'មន្ទីរធម្មការ និងសាសនា ខេត្តកំពង់ចាម',
      school: 'ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម',
      titleLine1: 'របាយការណ៍',
      titleLine2: 'ស្ដីពី',
      titleLine3: `ការចំណាយលើប្រាក់ម៉ោងប្រចាំខែ${monthName}`,
      introText: `សូមប្រគេនរបាយការណ៍ស្ដីពីការបង្រៀនប្រាក់ម៉ោង របស់គ្រូស្ម័គ្រចិត្ត ដែលបង្រៀនទាំងបួនថ្នាក់របស់សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្នុងខែ${monthName} ឆ្នាំ${toKhmerDigits(y)} មានដូចខាងក្រោម ៖`
    },
    rows,
    signatures: {
      approverSeenLine: 'បានឃើញ និងឯកភាព',
      approverLunarDate: dates.lunarDate || 'ថ្ងៃអង្គារ ១រោច ខែបឋមាសាឍ ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០',
      approverSolarDate: dates.solarDate || `ត្រូវនឹងថ្ងៃទី៣០ ខែ${monthName} ឆ្នាំ${toKhmerDigits(y)}`,
      approverTitle: 'ព្រះនាយក',
      reporterLunarDate: dates.lunarDate || 'ថ្ងៃអង្គារ ១រោច ខែបឋមាសាឍ ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០',
      reporterSolarDate: dates.solarDate || `ត្រូវនឹងថ្ងៃទី៣០ ខែ${monthName} ឆ្នាំ${toKhmerDigits(y)}`,
      reporterTitle: 'អ្នកធ្វើរបាយការណ៍'
    }
  };
}

function buildHourlyTeacherModel({ monthKey = '2026-06', adminReports = {}, useKhmerNumerals = true } = {}) {
  const storageKey = getHourlyTeacherStorageKey(monthKey);
  const defaults = buildDefaultHourlyTeacherState(monthKey);
  const rawSaved = adminReports?.[storageKey] || null;
  const hasCustomOverride = Boolean(rawSaved && typeof rawSaved === 'object');
  const defaultRate = Math.max(0, Math.round(parseKhmerNumber(rawSaved?.defaultRate ?? defaults.defaultRate))) || DEFAULT_HOURLY_RATE_KHR;

  const fmtDigit = (v) => (useKhmerNumerals ? toKhmerDigits(v) : toArabicDigits(String(v ?? '')));
  const fmtMoney = (v) => formatKhmerCurrency(v, useKhmerNumerals);
  const fmtHours = (h) => {
    const n = Math.max(0, Number(h) || 0);
    const padded = n < 10 && Number.isInteger(n) ? `0${n}` : String(n);
    return `${fmtDigit(padded)} ម៉ោង`;
  };

  const rawRows = Array.isArray(rawSaved?.rows) ? rawSaved.rows : defaults.rows;
  let totalHours = 0;
  let totalAmount = 0;

  const rows = rawRows.map((r, idx) => {
    const hours = Math.max(0, parseKhmerNumber(r.hours));
    const rate = Math.max(0, Math.round(parseKhmerNumber(r.rate ?? defaultRate))) || defaultRate;
    const amount = Math.round(hours * rate);
    totalHours += hours;
    totalAmount += amount;
    return {
      id: r.id || `ht-r-${idx + 1}`,
      noText: fmtDigit(idx + 1),
      name: String(r.name || '').trim(),
      hours,
      hoursText: fmtHours(hours),
      rate,
      rateText: fmtMoney(rate),
      amount,
      amountText: fmtMoney(amount),
      note: String(r.note || '').trim()
    };
  });

  const mergedHeader = { ...defaults.header, ...(rawSaved?.header || {}) };
  const mergedSig = { ...defaults.signatures, ...(rawSaved?.signatures || {}) };

  return {
    storageKey,
    monthKey,
    monthLabel: `ខែ${getMonthMeta(monthKey).monthName} ${fmtDigit(getMonthMeta(monthKey).y)}`,
    defaultRate,
    defaultRateText: fmtMoney(defaultRate),
    hasCustomOverride,
    rawSaved,
    header: {
      ...mergedHeader,
      titleLine3: fmtDigit(mergedHeader.titleLine3),
      introText: fmtDigit(mergedHeader.introText)
    },
    rows,
    totalHours,
    totalHoursText: fmtHours(totalHours),
    totalAmount,
    totalAmountText: fmtMoney(totalAmount),
    signatures: {
      approverSeenLine: mergedSig.approverSeenLine,
      approverLunarDate: fmtDigit(mergedSig.approverLunarDate),
      approverSolarDate: fmtDigit(mergedSig.approverSolarDate),
      approverTitle: mergedSig.approverTitle,
      reporterLunarDate: fmtDigit(mergedSig.reporterLunarDate),
      reporterSolarDate: fmtDigit(mergedSig.reporterSolarDate),
      reporterTitle: mergedSig.reporterTitle
    }
  };
}

const thStyle = {
  fontFamily: MOUL_FONT,
  fontWeight: 400,
  fontSize: 12.2,
  lineHeight: 1.5,
  textAlign: 'center',
  verticalAlign: 'middle',
  padding: '7px 5px',
  color: '#000000',
  background: '#ffffff'
};

const tdStyle = {
  fontFamily: SIEMREAP_FONT,
  fontWeight: 400,
  fontSize: 13,
  lineHeight: 1.5,
  verticalAlign: 'middle',
  padding: '6px 7px',
  color: '#000000',
  background: '#ffffff'
};

function OfficialHourlyTeacherDocument({ id = 'printable-hourly-teacher-document', model, canEdit, editMode, onClickRow }) {
  if (!model) return null;
  const { header, rows, signatures } = model;

  return (
    <div
      id={id}
      className="printable-document"
      data-orientation="portrait"
      style={{ background: '#ffffff', color: '#000000', boxSizing: 'border-box' }}
    >
      <PrintMarginFrame isLandscape={false}>
        {/* Top Letterhead */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
          <div style={{ width: '50%', textAlign: 'center', paddingTop: 14, lineHeight: 1.55 }}>
            <img
              src="/logo.png"
              alt="Logo"
              style={{ width: 54, height: 54, objectFit: 'contain', display: 'block', margin: '0 auto 4px' }}
            />
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.2 }}>{header.ministry}</div>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 11.8 }}>{header.school}</div>
          </div>

          <div style={{ width: '46%', textAlign: 'center', lineHeight: 1.5 }}>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14.2 }}>ព្រះរាជាណាចក្រកម្ពុជា</div>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 13.2 }}>
              ជាតិ{'\u00A0\u00A0'}សាសនា{'\u00A0\u00A0'}ព្រះមហាក្សត្រ
            </div>
            <div style={{ marginTop: 2 }}>
              <KhmerRoyalDivider width={108} height={8} color="#000000" />
            </div>
          </div>
        </div>

        {/* Centered Title */}
        <div style={{ textAlign: 'center', marginBottom: 12, lineHeight: 1.6 }}>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14 }}>{header.titleLine1}</div>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 13 }}>{header.titleLine2}</div>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 13 }}>{header.titleLine3}</div>
        </div>

        {/* Intro Paragraph */}
        <p
          style={{
            fontFamily: SIEMREAP_FONT,
            fontSize: 13,
            lineHeight: 1.8,
            textIndent: '36px',
            margin: '0 0 12px',
            textAlign: 'left'
          }}
        >
          {header.introText}
        </p>

        {/* Table Heading */}
        <div style={{ textAlign: 'center', marginBottom: 8, lineHeight: 1.55 }}>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 13.2 }}>តារាង</div>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 13.2 }}>របាយការណ៍</div>
        </div>

        {/* 5-Column Official Table */}
        <table className="official-grid" style={{ width: '100%', tableLayout: 'fixed' }}>
          <colgroup>
            <col style={{ width: '9%' }} />
            <col style={{ width: '34%' }} />
            <col style={{ width: '19%' }} />
            <col style={{ width: '23%' }} />
            <col style={{ width: '15%' }} />
          </colgroup>
          <thead>
            <tr>
              <th style={thStyle}>ល.រ</th>
              <th style={thStyle}>គោត្តនាម-នាម</th>
              <th style={thStyle}>ម៉ោងបង្រៀន</th>
              <th style={thStyle}>ទឹកប្រាក់សរុប</th>
              <th style={thStyle}>ផ្សេងៗ</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const interactive = Boolean(canEdit && editMode && onClickRow);
              return (
                <tr
                  key={r.id}
                  onClick={interactive ? () => onClickRow(r) : undefined}
                  title={interactive ? 'ចុចដើម្បីកែម៉ោង ឬលុបគ្រូនេះ' : undefined}
                  style={interactive ? { cursor: 'pointer' } : undefined}
                >
                  <td style={{ ...tdStyle, textAlign: 'center' }}>{r.noText}</td>
                  <td style={{ ...tdStyle, textAlign: 'left' }}>{r.name}</td>
                  <td style={{ ...tdStyle, textAlign: 'center' }}>{r.hoursText}</td>
                  <td style={{ ...tdStyle, textAlign: 'right' }}>{r.amountText}</td>
                  <td style={{ ...tdStyle, textAlign: 'center' }}>{r.note}</td>
                </tr>
              );
            })}
            <tr>
              <td colSpan={2} style={{ ...tdStyle, fontWeight: 700, textAlign: 'center' }}>
                សរុប
              </td>
              <td style={{ ...tdStyle, fontWeight: 700, textAlign: 'center' }}>{model.totalHoursText}</td>
              <td style={{ ...tdStyle, fontWeight: 700, textAlign: 'right' }}>
                <span style={{ borderBottom: '3px double #000000', paddingBottom: 1 }}>{model.totalAmountText}</span>
              </td>
              <td style={{ ...tdStyle, textAlign: 'center' }} />
            </tr>
          </tbody>
        </table>

        {/* Dual Signatures */}
        <div
          className="avoid-break"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            marginTop: 26,
            lineHeight: 1.65
          }}
        >
          <div style={{ width: '48%', textAlign: 'center', paddingTop: 18 }}>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.5 }}>{signatures.approverSeenLine}</div>
            <div style={{ fontFamily: SIEMREAP_FONT, fontSize: 12 }}>{signatures.approverLunarDate}</div>
            <div style={{ fontFamily: SIEMREAP_FONT, fontSize: 12 }}>{signatures.approverSolarDate}</div>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.8, marginTop: 4 }}>
              {signatures.approverTitle}
            </div>
          </div>

          <div style={{ width: '48%', textAlign: 'center' }}>
            <div style={{ fontFamily: SIEMREAP_FONT, fontSize: 12 }}>{signatures.reporterLunarDate}</div>
            <div style={{ fontFamily: SIEMREAP_FONT, fontSize: 12 }}>{signatures.reporterSolarDate}</div>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.8, marginTop: 4 }}>
              {signatures.reporterTitle}
            </div>
          </div>
        </div>
      </PrintMarginFrame>
    </div>
  );
}

const inputStyle = {
  width: '100%',
  height: 36,
  padding: '0 10px',
  borderRadius: 8,
  border: '1px solid #cbd5e1',
  fontSize: 13,
  fontFamily: 'inherit',
  boxSizing: 'border-box',
  background: '#ffffff',
  color: '#0f172a'
};

const labelStyle = {
  display: 'block',
  fontSize: 12,
  fontWeight: 700,
  color: '#334155',
  marginBottom: 4
};

export default function HourlyTeacherReportView({
  currentMonthKey = '2026-06',
  adminReports = {},
  useKhmerNumerals = true,
  isMobile = false,
  mobilePreviewA4 = false,
  canEdit = true,
  canDownloadPdf = true,
  canExportOffice = true,
  onPrint,
  onUpdateAdminReport,
  onResetSynthesizedReport,
  onBackToMain
}) {
  const [editMode, setEditMode] = useState(false);
  const [rowModal, setRowModal] = useState(null);
  const [metaModalOpen, setMetaModalOpen] = useState(false);
  const [metaDraft, setMetaDraft] = useState(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const toastRef = useRef(null);

  const showToast = useCallback((msg) => {
    setToastMsg(msg);
    if (toastRef.current) clearTimeout(toastRef.current);
    toastRef.current = setTimeout(() => setToastMsg(''), 2600);
  }, []);

  const model = useMemo(
    () => buildHourlyTeacherModel({ monthKey: currentMonthKey, adminReports, useKhmerNumerals }),
    [currentMonthKey, adminReports, useKhmerNumerals]
  );

  const buildSnapshot = useCallback(() => {
    const def = buildDefaultHourlyTeacherState(currentMonthKey);
    const saved = model.rawSaved || {};
    return {
      ...def,
      ...saved,
      defaultRate: model.defaultRate,
      header: { ...def.header, ...(saved.header || {}) },
      rows: model.rows.map((r) => ({
        id: r.id,
        name: r.name,
        hours: r.hours,
        rate: r.rate,
        note: r.note
      })),
      signatures: { ...def.signatures, ...(saved.signatures || {}) }
    };
  }, [currentMonthKey, model]);

  const commitPayload = useCallback(
    (payload, msg) => {
      if (typeof onUpdateAdminReport === 'function') {
        onUpdateAdminReport(model.storageKey, payload);
        if (msg) showToast(msg);
      }
    },
    [onUpdateAdminReport, model.storageKey, showToast]
  );

  const openAddRow = () =>
    setRowModal({
      isNew: true,
      form: { id: `ht-${Date.now()}`, name: '', hours: 0, rate: model.defaultRate, note: '' }
    });

  const openEditRow = (row) =>
    setRowModal({
      isNew: false,
      form: { id: row.id, name: row.name, hours: row.hours, rate: row.rate, note: row.note || '' }
    });

  const handleSaveRow = () => {
    if (!rowModal) return;
    const name = String(rowModal.form.name || '').trim();
    if (!name) {
      alert('សូមបញ្ចូលឈ្មោះគ្រូបង្រៀនជាមុនសិន!');
      return;
    }
    const snap = buildSnapshot();
    const cleanRow = {
      id: rowModal.form.id,
      name,
      hours: Math.max(0, parseKhmerNumber(rowModal.form.hours)),
      rate: Math.max(0, Math.round(parseKhmerNumber(rowModal.form.rate))) || snap.defaultRate,
      note: String(rowModal.form.note || '').trim()
    };
    if (rowModal.isNew) snap.rows.push(cleanRow);
    else {
      const idx = snap.rows.findIndex((r) => r.id === cleanRow.id);
      if (idx >= 0) snap.rows[idx] = cleanRow;
      else snap.rows.push(cleanRow);
    }
    commitPayload(snap, rowModal.isNew ? 'បានបន្ថែមឈ្មោះគ្រូប្រាក់ម៉ោង' : 'បានរក្សាទុកម៉ោងបង្រៀន');
    setRowModal(null);
  };

  const handleDeleteRow = (row) => {
    if (!window.confirm(`តើបងពិតជាចង់លុបឈ្មោះគ្រូ «${row.name}» មែនទេ?`)) return;
    const snap = buildSnapshot();
    snap.rows = snap.rows.filter((r) => r.id !== row.id);
    commitPayload(snap, `បានលុប «${row.name}» រួចរាល់`);
    if (rowModal?.form?.id === row.id) setRowModal(null);
  };

  const handleCopyJuneSample = () => {
    const snap = buildSnapshot();
    snap.rows = INITIAL_HOURLY_TEACHERS_2026_06.map((t, idx) => ({
      ...t,
      id: `ht-${currentMonthKey}-${idx + 1}`,
      rate: snap.defaultRate
    }));
    commitPayload(snap, 'បានចម្លងគំរូម៉ោងបង្រៀនខែមិថុនា២០២៦ រួចរាល់');
  };

  const openMetaModal = () => {
    const snap = buildSnapshot();
    setMetaDraft({
      defaultRate: snap.defaultRate,
      header: { ...snap.header },
      signatures: { ...snap.signatures }
    });
    setMetaModalOpen(true);
  };

  const handleSaveMeta = () => {
    if (!metaDraft) return;
    const snap = buildSnapshot();
    const nextRate = Math.max(0, Math.round(parseKhmerNumber(metaDraft.defaultRate))) || DEFAULT_HOURLY_RATE_KHR;
    snap.defaultRate = nextRate;
    snap.rows = snap.rows.map((r) => ({ ...r, rate: nextRate }));
    snap.header = { ...snap.header, ...metaDraft.header };
    snap.signatures = { ...snap.signatures, ...metaDraft.signatures };
    commitPayload(snap, 'បានរក្សាទុកអត្រាប្រាក់ម៉ោង ក្បាលឯកសារ និងហត្ថលេខា');
    setMetaModalOpen(false);
  };

  const handleDownloadPdf = async () => {
    const el =
      document.getElementById('printable-hourly-teacher-document') ||
      document.getElementById('offscreen-hourly-teacher-document');
    if (!el) return;
    setIsExportingPdf(true);
    try {
      await exportElementToPdf(el, `របាយការណ៍គ្រូប្រាក់ម៉ោង_${currentMonthKey}.pdf`, { isMobile });
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownloadWord = async () => {
    await exportGenericAdminDocToWord({
      fileName: `របាយការណ៍គ្រូប្រាក់ម៉ោង_${currentMonthKey}.docx`,
      orientation: 'portrait',
      showLogo: true,
      mobileWysiwyg: isMobile,
      leftHeaderLines: [model.header.ministry, model.header.school],
      titleLines: [model.header.titleLine1, model.header.titleLine2, model.header.titleLine3],
      paragraphs: [model.header.introText],
      tableTitleLines: ['តារាង', 'របាយការណ៍'],
      table: {
        colPercents: [9, 34, 19, 23, 15],
        headers: ['ល.រ', 'គោត្តនាម-នាម', 'ម៉ោងបង្រៀន', 'ទឹកប្រាក់សរុប', 'ផ្សេងៗ'],
        rows: model.rows.map((r) => [
          { text: r.noText, align: 'center' },
          { text: r.name, align: 'left' },
          { text: r.hoursText, align: 'center' },
          { text: r.amountText, align: 'right' },
          { text: r.note, align: 'center' }
        ]),
        footerRow: [
          { text: 'សរុប', colSpan: 2, align: 'center', bold: true },
          { text: model.totalHoursText, align: 'center', bold: true },
          { text: model.totalAmountText, align: 'right', bold: true, underline: 'double' },
          { text: '', align: 'center' }
        ]
      },
      signatures: {
        leftLines: [
          { text: model.signatures.approverSeenLine, moul: true },
          { text: model.signatures.approverLunarDate },
          { text: model.signatures.approverSolarDate },
          { text: model.signatures.approverTitle, moul: true, spaceBefore: 40 }
        ],
        rightLines: [
          { text: model.signatures.reporterLunarDate },
          { text: model.signatures.reporterSolarDate },
          { text: model.signatures.reporterTitle, moul: true, spaceBefore: 40 }
        ]
      }
    });
  };

  const handleDownloadExcel = async () => {
    await exportGenericAdminSheetToExcel({
      fileName: `របាយការណ៍គ្រូប្រាក់ម៉ោង_${currentMonthKey}.xlsx`,
      sheetName: 'គ្រូប្រាក់ម៉ោង',
      orientation: 'portrait',
      leftHeaderLines: [model.header.ministry, model.header.school],
      titleLines: [model.header.titleLine1, `${model.header.titleLine2} ${model.header.titleLine3}`],
      colWidths: [8, 28, 16, 20, 16],
      headers: ['ល.រ', 'គោត្តនាម-នាម', 'ម៉ោងបង្រៀន', 'ទឹកប្រាក់សរុប', 'ផ្សេងៗ'],
      rows: model.rows.map((r) => [r.noText, r.name, r.hoursText, r.amountText, r.note]),
      colAligns: ['center', 'left', 'center', 'right', 'center'],
      footerRow: ['សរុប', '', model.totalHoursText, model.totalAmountText, ''],
      footerMergeCols: [0, 1],
      signatures: {
        leftSeen: model.signatures.approverSeenLine,
        leftLunar: model.signatures.approverLunarDate,
        leftSolar: model.signatures.approverSolarDate,
        leftTitle: model.signatures.approverTitle,
        rightLunar: model.signatures.reporterLunarDate,
        rightSolar: model.signatures.reporterSolarDate,
        rightTitle: model.signatures.reporterTitle
      }
    });
  };

  const showMobileCards = isMobile && !mobilePreviewA4;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: isMobile ? 10 : 14 }}>
      {/* Top Toolbar Card */}
      <div
        className="no-print"
        style={{
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: 16,
          padding: isMobile ? '12px' : '16px 20px',
          boxShadow: '0 2px 10px rgba(15, 23, 42, 0.05)'
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
            paddingBottom: 12,
            borderBottom: '1px solid #e2e8f0'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: isMobile ? 38 : 42,
                height: isMobile ? 38 : 42,
                borderRadius: 11,
                background: 'linear-gradient(135deg, #0d9488 0%, #0f766e 100%)',
                color: '#ffffff',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <Clock size={isMobile ? 19 : 21} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: isMobile ? 15.5 : 18, fontWeight: 800, color: '#0f172a' }}>
                របាយការណ៍គ្រូប្រាក់ម៉ោង ({model.monthLabel})
              </h2>
              <div style={{ fontSize: isMobile ? 11.5 : 12.5, color: '#64748b', marginTop: 2 }}>
                អត្រា {model.defaultRateText}/ម៉ោង • សរុប {model.totalHoursText} = <strong style={{ color: '#0f766e' }}>{model.totalAmountText}</strong>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
            {canEdit && model.hasCustomOverride && (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('តើបងចង់ស្ដារទិន្នន័យខែនេះទៅដើមវិញមែនទេ?')) {
                    if (onResetSynthesizedReport) onResetSynthesizedReport(model.storageKey);
                    showToast('បានស្ដារទិន្នន័យដើមវិញ');
                  }
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  height: 32,
                  padding: '0 10px',
                  borderRadius: 999,
                  border: '1px solid #fed7aa',
                  background: '#fff7ed',
                  color: '#c2410c',
                  fontSize: 12,
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  cursor: 'pointer'
                }}
              >
                <RotateCcw size={13} />
                <span>ស្ដារដើម</span>
              </button>
            )}
            {onBackToMain && (
              <button
                type="button"
                onClick={onBackToMain}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  height: 32,
                  padding: '0 12px',
                  borderRadius: 999,
                  border: '1px solid #cbd5e1',
                  background: '#f8fafc',
                  color: '#334155',
                  fontSize: 12.2,
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  cursor: 'pointer'
                }}
              >
                <ArrowLeft size={14} />
                <span>{isMobile ? 'ត្រឡប់' : 'ត្រឡប់ផ្ទាំងដើម'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Actions */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 8,
            marginTop: 12
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
            {canEdit && (
              <>
                <button
                  type="button"
                  onClick={openAddRow}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    background: '#0d9488',
                    border: 'none',
                    color: '#ffffff',
                    padding: '8px 13px',
                    borderRadius: 8,
                    fontSize: 12.5,
                    fontWeight: 700,
                    fontFamily: 'inherit',
                    cursor: 'pointer'
                  }}
                >
                  <Plus size={15} />
                  <span>បន្ថែមគ្រូ</span>
                </button>
                {!isMobile && (
                  <button
                    type="button"
                    onClick={() => setEditMode((v) => !v)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      background: editMode ? '#d97706' : '#f1f5f9',
                      border: `1px solid ${editMode ? '#b45309' : '#cbd5e1'}`,
                      color: editMode ? '#ffffff' : '#1e293b',
                      padding: '8px 12px',
                      borderRadius: 8,
                      fontSize: 12.5,
                      fontWeight: 700,
                      fontFamily: 'inherit',
                      cursor: 'pointer'
                    }}
                  >
                    <Edit3 size={14} />
                    <span>{editMode ? 'បិទរបៀបចុចកែ' : 'ចុចកែលើតារាង'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={openMetaModal}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    background: '#f8fafc',
                    border: '1px solid #cbd5e1',
                    color: '#334155',
                    padding: '8px 12px',
                    borderRadius: 8,
                    fontSize: 12.5,
                    fontWeight: 700,
                    fontFamily: 'inherit',
                    cursor: 'pointer'
                  }}
                >
                  <Settings size={14} />
                  <span>អត្រាម៉ោង/ក្បាល</span>
                </button>
                {currentMonthKey !== '2026-06' && model.totalHours === 0 && (
                  <button
                    type="button"
                    onClick={handleCopyJuneSample}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      background: '#f0fdfa',
                      border: '1px solid #99f6e4',
                      color: '#0f766e',
                      padding: '8px 11px',
                      borderRadius: 8,
                      fontSize: 12.2,
                      fontWeight: 700,
                      fontFamily: 'inherit',
                      cursor: 'pointer'
                    }}
                  >
                    <Copy size={14} />
                    <span>យកគំរូមិថុនា</span>
                  </button>
                )}
              </>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
            {canExportOffice && (
              <>
                <button
                  type="button"
                  onClick={handleDownloadExcel}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    background: '#15803d',
                    border: 'none',
                    color: '#ffffff',
                    padding: '8px 12px',
                    borderRadius: 8,
                    fontSize: 12.5,
                    fontWeight: 700,
                    fontFamily: 'inherit',
                    cursor: 'pointer'
                  }}
                >
                  <FileSpreadsheet size={15} />
                  <span>Excel</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadWord}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    background: '#1d4ed8',
                    border: 'none',
                    color: '#ffffff',
                    padding: '8px 12px',
                    borderRadius: 8,
                    fontSize: 12.5,
                    fontWeight: 700,
                    fontFamily: 'inherit',
                    cursor: 'pointer'
                  }}
                >
                  <FileText size={15} />
                  <span>Word</span>
                </button>
              </>
            )}
            {canDownloadPdf && (
              <>
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  disabled={isExportingPdf}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    background: 'linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)',
                    border: 'none',
                    color: '#ffffff',
                    padding: '8px 12px',
                    borderRadius: 8,
                    fontSize: 12.5,
                    fontWeight: 700,
                    fontFamily: 'inherit',
                    cursor: isExportingPdf ? 'wait' : 'pointer'
                  }}
                >
                  <FileText size={15} />
                  <span>{isExportingPdf ? 'កំពុងផលិត...' : 'PDF'}</span>
                </button>
                <TelegramSendMenu
                  onExportPdf={handleDownloadPdf}
                  onExportWord={handleDownloadWord}
                  onExportExcel={handleDownloadExcel}
                  reportTitle={`របាយការណ៍គ្រូប្រាក់ម៉ោង (${model.monthLabel})`}
                  buttonStyle={{ padding: '8px 11px', borderRadius: 8 }}
                />
                <button
                  type="button"
                  onClick={() => (typeof onPrint === 'function' ? onPrint() : window.print())}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    background: '#0f172a',
                    border: 'none',
                    color: '#ffffff',
                    padding: '8px 12px',
                    borderRadius: 8,
                    fontSize: 12.5,
                    fontWeight: 700,
                    fontFamily: 'inherit',
                    cursor: 'pointer'
                  }}
                >
                  <Printer size={15} />
                  <span>Print</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Main Content */}
      {showMobileCards ? (
        <>
          <div className="no-print" style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            <div
              style={{
                background: 'linear-gradient(135deg, #0d9488 0%, #0f766e 100%)',
                color: '#ffffff',
                borderRadius: 14,
                padding: '13px 15px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}
            >
              <div>
                <div style={{ fontSize: 12, opacity: 0.9, fontWeight: 700 }}>ទឹកប្រាក់ម៉ោងសរុប ({model.monthLabel})</div>
                <div style={{ fontSize: 22, fontWeight: 800, marginTop: 2 }}>{model.totalAmountText}</div>
                <div style={{ fontSize: 12, opacity: 0.92, marginTop: 2 }}>
                  សរុប {model.totalHoursText} • អត្រា {model.defaultRateText}/ម៉ោង
                </div>
              </div>
              <Clock size={32} style={{ opacity: 0.85 }} />
            </div>

            {model.rows.map((r) => (
              <div
                key={r.id}
                style={{
                  background: '#ffffff',
                  border: '1px solid #e2e8f0',
                  borderRadius: 12,
                  padding: '10px 12px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8
                }}
              >
                <div>
                  <div style={{ fontSize: 14, fontWeight: 800, color: '#0f172a' }}>
                    {r.noText}. {r.name}
                  </div>
                  <div style={{ fontSize: 12.2, color: '#475569', marginTop: 2 }}>
                    {r.hoursText} × {r.rateText} {r.note ? `• ${r.note}` : ''}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <strong style={{ fontSize: 14, color: '#0f766e', whiteSpace: 'nowrap' }}>{r.amountText}</strong>
                  {canEdit && (
                    <>
                      <button
                        type="button"
                        onClick={() => openEditRow(r)}
                        style={{ width: 30, height: 30, borderRadius: 8, border: '1px solid #cbd5e1', background: '#f8fafc', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                      >
                        <Edit3 size={14} color="#334155" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteRow(r)}
                        style={{ width: 30, height: 30, borderRadius: 8, border: '1px solid #fecaca', background: '#fef2f2', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                      >
                        <Trash2 size={14} color="#dc2626" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="offscreen-print-container" aria-hidden="true">
            <OfficialHourlyTeacherDocument id="offscreen-hourly-teacher-document" model={model} />
          </div>
        </>
      ) : (
        <A4SheetScaler orientation="portrait">
          <OfficialHourlyTeacherDocument
            id="printable-hourly-teacher-document"
            model={model}
            canEdit={canEdit && !isExportingPdf}
            editMode={editMode && !isExportingPdf}
            onClickRow={openEditRow}
          />
        </A4SheetScaler>
      )}

      {/* Row Editor Modal */}
      {rowModal && (
        <div
          onClick={() => setRowModal(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.56)',
            zIndex: 1400,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 14
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ width: '100%', maxWidth: 460, background: '#ffffff', borderRadius: 16, padding: 18, boxShadow: '0 18px 40px rgba(15,23,42,0.25)' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#0f172a' }}>
                {rowModal.isNew ? 'បន្ថែមគ្រូបង្រៀនប្រាក់ម៉ោង' : 'កែម៉ោងបង្រៀនគ្រូ'}
              </h3>
              <button type="button" onClick={() => setRowModal(null)} style={{ border: 'none', background: '#f1f5f9', borderRadius: 8, width: 30, height: 30, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                <X size={16} />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div>
                <label style={labelStyle}>គោត្តនាម-នាម *</label>
                <input
                  type="text"
                  value={rowModal.form.name}
                  onChange={(e) => setRowModal((p) => ({ ...p, form: { ...p.form, name: e.target.value } }))}
                  style={inputStyle}
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <div>
                  <label style={labelStyle}>ចំនួនម៉ោងបង្រៀន</label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={rowModal.form.hours}
                    onChange={(e) => setRowModal((p) => ({ ...p, form: { ...p.form, hours: e.target.value } }))}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>អត្រា (រៀល/ម៉ោង)</label>
                  <input
                    type="number"
                    min="0"
                    step="500"
                    value={rowModal.form.rate}
                    onChange={(e) => setRowModal((p) => ({ ...p, form: { ...p.form, rate: e.target.value } }))}
                    style={inputStyle}
                  />
                </div>
              </div>
              <div>
                <label style={labelStyle}>ផ្សេងៗ</label>
                <input
                  type="text"
                  value={rowModal.form.note}
                  onChange={(e) => setRowModal((p) => ({ ...p, form: { ...p.form, note: e.target.value } }))}
                  style={inputStyle}
                />
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 16 }}>
              {!rowModal.isNew ? (
                <button
                  type="button"
                  onClick={() => handleDeleteRow(rowModal.form)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '8px 12px', borderRadius: 9, border: '1px solid #fecaca', background: '#fef2f2', color: '#dc2626', fontSize: 13, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}
                >
                  <Trash2 size={14} /> លុប
                </button>
              ) : <div />}
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" onClick={() => setRowModal(null)} style={{ padding: '8px 14px', borderRadius: 9, border: '1px solid #cbd5e1', background: '#f8fafc', color: '#334155', fontSize: 13, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}>
                  បោះបង់
                </button>
                <button type="button" onClick={handleSaveRow} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '8px 16px', borderRadius: 9, border: 'none', background: '#0d9488', color: '#ffffff', fontSize: 13, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}>
                  <Save size={14} /> រក្សាទុក
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Meta & Rate Modal */}
      {metaModalOpen && metaDraft && (
        <div
          onClick={() => setMetaModalOpen(false)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.56)', zIndex: 1400, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 14 }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ width: '100%', maxWidth: 560, maxHeight: '90vh', overflowY: 'auto', background: '#ffffff', borderRadius: 16, padding: 18 }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#0f172a' }}>កែអត្រាប្រាក់ម៉ោង ក្បាលឯកសារ និងហត្ថលេខា</h3>
              <button type="button" onClick={() => setMetaModalOpen(false)} style={{ border: 'none', background: '#f1f5f9', borderRadius: 8, width: 30, height: 30, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                <X size={16} />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
              <div>
                <label style={labelStyle}>អត្រាប្រាក់ម៉ោងរួម (រៀល/ម៉ោង)</label>
                <input
                  type="number"
                  step="500"
                  value={metaDraft.defaultRate}
                  onChange={(e) => setMetaDraft((p) => ({ ...p, defaultRate: e.target.value }))}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>ចំណងជើងបន្ទាត់ទី ៣ (ស្ដីពី)</label>
                <input
                  type="text"
                  value={metaDraft.header.titleLine3 || ''}
                  onChange={(e) => setMetaDraft((p) => ({ ...p, header: { ...p.header, titleLine3: e.target.value } }))}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>កថាខណ្ឌនាំមុខ</label>
                <textarea
                  rows={3}
                  value={metaDraft.header.introText || ''}
                  onChange={(e) => setMetaDraft((p) => ({ ...p, header: { ...p.header, introText: e.target.value } }))}
                  style={{ ...inputStyle, height: 'auto', padding: 9 }}
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: 8 }}>
                <div>
                  <label style={labelStyle}>ថ្ងៃចន្ទគតិ</label>
                  <input
                    type="text"
                    value={metaDraft.signatures.reporterLunarDate || ''}
                    onChange={(e) =>
                      setMetaDraft((p) => ({
                        ...p,
                        signatures: {
                          ...p.signatures,
                          reporterLunarDate: e.target.value,
                          approverLunarDate: e.target.value
                        }
                      }))
                    }
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>ថ្ងៃសុរិយគតិ</label>
                  <input
                    type="text"
                    value={metaDraft.signatures.reporterSolarDate || ''}
                    onChange={(e) =>
                      setMetaDraft((p) => ({
                        ...p,
                        signatures: {
                          ...p.signatures,
                          reporterSolarDate: e.target.value,
                          approverSolarDate: e.target.value
                        }
                      }))
                    }
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>តួនាទីអ្នកឯកភាព (ឆ្វេង)</label>
                  <input
                    type="text"
                    value={metaDraft.signatures.approverTitle || ''}
                    onChange={(e) => setMetaDraft((p) => ({ ...p, signatures: { ...p.signatures, approverTitle: e.target.value } }))}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>តួនាទីអ្នកធ្វើរបាយការណ៍ (ស្ដាំ)</label>
                  <input
                    type="text"
                    value={metaDraft.signatures.reporterTitle || ''}
                    onChange={(e) => setMetaDraft((p) => ({ ...p, signatures: { ...p.signatures, reporterTitle: e.target.value } }))}
                    style={inputStyle}
                  />
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
              <button type="button" onClick={() => setMetaModalOpen(false)} style={{ padding: '8px 14px', borderRadius: 9, border: '1px solid #cbd5e1', background: '#f8fafc', color: '#334155', fontSize: 13, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}>
                បោះបង់
              </button>
              <button type="button" onClick={handleSaveMeta} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '8px 16px', borderRadius: 9, border: 'none', background: '#0d9488', color: '#ffffff', fontSize: 13, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}>
                <Save size={14} /> រក្សាទុក
              </button>
            </div>
          </div>
        </div>
      )}

      {toastMsg && (
        <div
          className="no-print"
          style={{
            position: 'fixed',
            left: '50%',
            bottom: isMobile ? 92 : 28,
            transform: 'translateX(-50%)',
            background: 'rgba(15, 23, 42, 0.94)',
            color: '#ffffff',
            padding: '9px 16px',
            borderRadius: 10,
            fontSize: 13,
            fontWeight: 700,
            zIndex: 1500,
            pointerEvents: 'none'
          }}
        >
          ✓ {toastMsg}
        </div>
      )}
    </div>
  );
}
