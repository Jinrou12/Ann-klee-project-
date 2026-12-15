import React, { useState, useMemo, useCallback, useRef } from 'react';
import {
  Clock,
  Plus,
  Edit3,
  Trash2,
  ArrowLeft,
  Settings,
  Copy
} from 'lucide-react';
import KhmerRoyalDivider from './KhmerRoyalDivider';
import A4SheetScaler from './A4SheetScaler';
import JoinedExportBar from './JoinedExportBar';
import ReportSectionDrawer, { ReportEditModeBar } from './ReportSectionDrawer';
import ReportEditableZone from './ReportEditableZone';
import KhmerRichTextarea from './KhmerRichTextarea';
import KhmerInlineFormatted from './KhmerInlineFormatted';
import { computePcDockedLayout } from '../utils/pcDockedLayout';
import { useDockedEditViewport } from '../utils/useDockedEditViewport';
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
import {
  InlineActionCol,
  InlineActionTh,
  InlineActionTd,
  InlineActionBlankTd,
  InlineCellInput
} from './InlineTableEditKit';

const SIEMREAP_FONT = "'Khmer OS Siemreap', 'Siemreap', 'Battambang', sans-serif";
const BATTAMBANG_FONT = "'Khmer OS Battambang', 'Khmer OS Siemreap', 'Battambang', sans-serif";
const MOUL_FONT = "'Khmer OS Muol Light', 'Khmer OS Moul Light', 'Khmer OS Muol', 'Moul', serif";

const HOURLY_META_SECTIONS = [
  { id: 'header', shortLabel: 'អត្រា & ចំណងជើង', label: 'អត្រាប្រាក់ម៉ោង និងក្បាលឯកសារ' },
  { id: 'intro', shortLabel: 'កថាខណ្ឌនាំមុខ', label: 'កថាខណ្ឌនាំមុខរបាយការណ៍' },
  { id: 'signatures', shortLabel: 'កាលបរិច្ឆេទ & ហត្ថលេខា', label: 'កាលបរិច្ឆេទ និងហត្ថលេខា' }
];

const DEFAULT_HOURLY_RATE_KHR = 4000;

const INITIAL_HOURLY_TEACHERS_2026_06 = [
  { id: 'ht-1', name: 'យាន ធាវី', hours: 7, rate: 4000, note: '' },
  { id: 'ht-2', name: 'វ៉ន វិច្ចិកា', hours: 13, rate: 4000, note: '' },
  { id: 'ht-3', name: 'ស៊ីម រតនា', hours: 12, rate: 4000, note: '' },
  { id: 'ht-4', name: 'នួន ស្រីម៉ី', hours: 19, rate: 4000, note: '' },
  { id: 'ht-5', name: 'អេង ឈុនអ៊ាង', hours: 20, rate: 4000, note: '' },
  { id: 'ht-6', name: 'សេង សាវឿន', hours: 42, rate: 4000, note: '' }
];

// Authentic monthly records from the 4 source .docx files (July–October 2026) + June 2026
const SEEDED_HOURLY_MONTHS_2026 = {
  '2026-06': {
    hours: [7, 13, 12, 19, 20, 42]
  },
  '2026-07': {
    hours: [12, 13, 9, 15, 16, 29],
    lunarDate: 'ថ្ងៃសុក្រ ២រោច ខែទុតិយាសាឍ ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០',
    solarDate: 'ត្រូវនឹងថ្ងៃទី ៣១ ខែកក្កដា ឆ្នាំ២០២៦'
  },
  '2026-08': {
    hours: [8, 13, 9, 16, 19, 39],
    lunarDate: 'ថ្ងៃសុក្រ ១៥កើត ខែស្រាពណ៍ ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០',
    solarDate: 'ត្រូវនឹងថ្ងៃទី ២៨ ខែសីហា ឆ្នាំ២០២៦'
  },
  '2026-09': {
    hours: [9, 13, 9, 12, 15, 38],
    lunarDate: 'ថ្ងៃពុធ ៤រោច ខែភទ្របទ ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០',
    solarDate: 'ត្រូវនឹងថ្ងៃទី ៣០ ខែកញ្ញា ឆ្នាំ២០២៦'
  },
  '2026-10': {
    hours: [9, 13, 4, 3, 4, 0],
    lunarDate: 'ថ្ងៃសុក្រ ៥រោច ខែអស្សុជ ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០',
    solarDate: 'ត្រូវនឹងថ្ងៃទី ៣០ ខែតុលា ឆ្នាំ២០២៦'
  }
};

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
  const seeded = SEEDED_HOURLY_MONTHS_2026[monthKey] || null;
  const rows = INITIAL_HOURLY_TEACHERS_2026_06.map((t, idx) => ({
    ...t,
    id: `ht-${monthKey}-${idx + 1}`,
    hours: seeded ? (seeded.hours[idx] ?? 0) : 0
  }));

  const defaultLunar = seeded?.lunarDate || dates.lunarDateText || 'ថ្ងៃអង្គារ ១រោច ខែបឋមាសាឍ ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០';
  const defaultSolar = seeded?.solarDate || dates.solarDateTextLeave || `ត្រូវនឹងថ្ងៃទី៣០ ខែ${monthName} ឆ្នាំ${toKhmerDigits(y)}`;

  return {
    id: `admin-${getHourlyTeacherStorageKey(monthKey)}`,
    hourlyTeacherV1: true,
    monthKey,
    defaultRate: DEFAULT_HOURLY_RATE_KHR,
    header: {
      ministry: 'មន្ទីរធម្មការ និងសាសនា ខេត្តកំពង់ចាម',
      school: 'ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង',
      location: 'ក្រុងកំពង់ចាម',
      titleLine1: 'របាយការណ៍',
      titleLine2: 'ស្ដីពី',
      titleLine3: `ការចំណាយលើប្រាក់ម៉ោងប្រចាំ ខែ${monthName}`,
      introText: `សូមប្រគេនរបាយការណ៍ស្ដីពីការបង្រៀនប្រាក់ម៉ោង របស់គ្រូស្ម័គ្រចិត្ត ដែលបង្រៀនទាំងបួនថ្នាក់របស់សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្នុង**ខែ${monthName} ឆ្នាំ${toKhmerDigits(y)}** មានដូចខាងក្រោម ៖`
    },
    rows,
    signatures: {
      approverSeenLine: 'បានឃើញ និងឯកភាព',
      approverLunarDate: defaultLunar,
      approverSolarDate: defaultSolar,
      approverTitle: 'ព្រះនាយក',
      reporterLunarDate: defaultLunar,
      reporterSolarDate: defaultSolar,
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
    const hasExplicitRate = r.rate != null && String(r.rate).trim() !== '';
    const rate = hasExplicitRate ? Math.max(0, Math.round(parseKhmerNumber(r.rate))) : defaultRate;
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

  const rawSavedHeader = rawSaved?.header || {};
  const hasExplicitLoc = rawSavedHeader.location !== undefined;
  let resolvedSchool = rawSavedHeader.school ?? defaults.header.school;
  let resolvedLocation = hasExplicitLoc ? rawSavedHeader.location : defaults.header.location;
  if (!hasExplicitLoc && typeof rawSavedHeader.school === 'string') {
    const locMatch = rawSavedHeader.school.trim().match(/^(.*?)\s*(ក្រុងកំពង់ចាម)$/);
    if (locMatch && locMatch[1].trim()) {
      resolvedSchool = locMatch[1].trim();
      resolvedLocation = locMatch[2];
    } else if (rawSavedHeader.school.trim() !== defaults.header.school) {
      resolvedLocation = '';
    }
  }
  const mergedHeader = {
    ...defaults.header,
    ...rawSavedHeader,
    school: resolvedSchool,
    location: resolvedLocation
  };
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
  fontSize: 15.5,
  lineHeight: 1.48,
  textAlign: 'center',
  verticalAlign: 'middle',
  padding: '8px 5px',
  color: '#000000',
  background: '#ffffff'
};

const tdStyle = {
  fontFamily: SIEMREAP_FONT,
  fontWeight: 400,
  fontSize: 15.5,
  lineHeight: 1.5,
  verticalAlign: 'middle',
  padding: '7px 8px',
  color: '#000000',
  background: '#ffffff'
};

function OfficialHourlyTeacherDocument({
  id = 'printable-hourly-teacher-document',
  model,
  editMode = false,
  canEdit = false,
  activeEditSection = null,
  onSelectEditSection = null,
  isMobile = false,
  useKhmerNumerals = true,
  onInlineSaveRow = null,
  onDeleteRow = null
}) {
  const [editingRowId, setEditingRowId] = useState(null);
  const [rowDraft, setRowDraft] = useState(null);

  if (!model) return null;
  const { header, rows, signatures } = model;
  const canInline = Boolean(canEdit && onInlineSaveRow);
  const activeDraft =
    canInline && rowDraft && rows.some((r) => r.id === rowDraft.rowId) ? rowDraft : null;
  const activeEditingId = activeDraft ? editingRowId : null;

  const zoneProps = {
    editMode,
    canEdit,
    activeSectionId: activeEditSection,
    onSelectSection: onSelectEditSection,
    isMobile
  };

  const closeEdit = () => {
    setEditingRowId(null);
    setRowDraft(null);
  };

  const commitEdit = () => {
    if (!activeDraft || !onInlineSaveRow) return closeEdit();
    onInlineSaveRow(activeDraft.rowId, activeDraft.values);
    closeEdit();
  };

  return (
    <div
      id={id}
      className="printable-document"
      data-orientation="portrait"
      style={{ background: '#ffffff', color: '#000000', boxSizing: 'border-box' }}
    >
        {/* Top Letterhead & Title */}
        <ReportEditableZone {...zoneProps} sectionId="header" label="អត្រា & ចំណងជើង">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
            <div style={{ width: '54%', textAlign: 'center', paddingTop: 14, lineHeight: 1.5 }}>
              <img
                src="/logo-red.png"
                alt="Logo សាលា"
                style={{ width: 92, height: 92, objectFit: 'contain', display: 'block', margin: '0 auto 4px' }}
              />
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14.5 }}>{header.ministry}</div>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14.2 }}>{header.school}</div>
              {header.location ? (
                <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14.2 }}>{header.location}</div>
              ) : null}
            </div>

            <div style={{ width: '44%', textAlign: 'center', lineHeight: 1.5 }}>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 16 }}>ព្រះរាជាណាចក្រកម្ពុជា</div>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 15.5 }}>
                ជាតិ{'\u00A0\u00A0'}សាសនា{'\u00A0\u00A0'}ព្រះមហាក្សត្រ
              </div>
              <div style={{ marginTop: 2 }}>
                <KhmerRoyalDivider width={120} height={10} color="#000000" />
              </div>
            </div>
          </div>

          <div style={{ textAlign: 'center', marginBottom: 14, lineHeight: 1.6 }}>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 18.7 }}>{header.titleLine1}</div>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 16 }}>{header.titleLine2}</div>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 16 }}>{header.titleLine3}</div>
          </div>
        </ReportEditableZone>

        {/* Intro Paragraph (Battambang 12pt=16px with Bold month/year matching source .docx) */}
        <ReportEditableZone {...zoneProps} sectionId="intro" label="កថាខណ្ឌនាំមុខ">
          <p
            style={{
              fontFamily: BATTAMBANG_FONT,
              fontSize: 16,
              lineHeight: 1.8,
              textIndent: '48px',
              margin: '0 0 12px',
              textAlign: 'left'
            }}
          >
            <KhmerInlineFormatted text={header.introText || ''} />
          </p>
        </ReportEditableZone>

        {/* Table Heading */}
        <div style={{ textAlign: 'center', marginBottom: 8, lineHeight: 1.5 }}>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 16 }}>តារាង</div>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 16 }}>របាយការណ៍</div>
        </div>

        {/* 5-Column Official Table */}
        <table
          className={`official-grid new-module-print-table${canInline ? ' has-inline-action-col' : ''}`}
          style={{ width: '100%', tableLayout: 'fixed' }}
        >
          <colgroup>
            <col style={{ width: '8.6%' }} />
            <col style={{ width: '25.8%' }} />
            <col style={{ width: '25.8%' }} />
            <col style={{ width: '25.8%' }} />
            <col style={{ width: '14%' }} />
            <InlineActionCol show={canInline} width={30} />
          </colgroup>
          <thead>
            <tr>
              <th style={thStyle}>ល.រ</th>
              <th style={thStyle}>គោត្តនាម-នាម</th>
              <th style={thStyle}>ម៉ោងបង្រៀន</th>
              <th style={thStyle}>ទឹកប្រាក់សរុប</th>
              <th style={thStyle}>ផ្សេងៗ</th>
              <InlineActionTh show={canInline} width={30} />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const isEditing = canInline && activeEditingId === r.id;
              const startEdit = (focus = 'name') => {
                if (!canInline || isEditing) return;
                setEditingRowId(r.id);
                setRowDraft({
                  rowId: r.id,
                  focus,
                  values: {
                    name: r.name || '',
                    hours: String(r.hours ?? 0),
                    rate: r.rate,
                    note: r.note || ''
                  }
                });
              };
              const setVal = (field, val) =>
                setRowDraft((prev) => (prev ? { ...prev, values: { ...prev.values, [field]: val } } : prev));
              const liveAmountText =
                isEditing && activeDraft
                  ? formatKhmerCurrency(
                      Math.round(Math.max(0, parseKhmerNumber(activeDraft.values.hours)) * (Number(activeDraft.values.rate) || 0)),
                      useKhmerNumerals
                    )
                  : r.amountText;
              return (
                <tr
                  key={r.id}
                  onDoubleClick={
                    canInline && !isEditing
                      ? (e) => {
                          const td = e.target.closest ? e.target.closest('td') : null;
                          const idx = td ? Array.prototype.indexOf.call(td.parentNode.children, td) : 1;
                          const fields = ['no', 'name', 'hours', 'amount', 'note'];
                          const focus = fields[idx] && fields[idx] !== 'no' && fields[idx] !== 'amount' ? fields[idx] : 'name';
                          startEdit(focus);
                        }
                      : undefined
                  }
                  title={canInline && !isEditing ? 'ចុចពីរដងដើម្បីកែជួរនេះ' : undefined}
                  style={canInline && !isEditing ? { cursor: 'pointer' } : undefined}
                >
                  <td style={{ ...tdStyle, textAlign: 'center' }}>{r.noText}</td>
                  <td style={{ ...tdStyle, textAlign: 'left', padding: isEditing ? '3px 4px' : tdStyle.padding }}>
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
                  <td style={{ ...tdStyle, textAlign: 'center', padding: isEditing ? '3px 4px' : tdStyle.padding }}>
                    {isEditing && activeDraft ? (
                      <InlineCellInput
                        align="center"
                        inputMode="decimal"
                        value={activeDraft.values.hours}
                        onChange={(v) => setVal('hours', v)}
                        onEnter={commitEdit}
                        onEscape={closeEdit}
                        autoFocus={activeDraft.focus === 'hours'}
                      />
                    ) : (
                      r.hoursText
                    )}
                  </td>
                  <td style={{ ...tdStyle, textAlign: 'center' }}>{liveAmountText}</td>
                  <td style={{ ...tdStyle, textAlign: 'center', padding: isEditing ? '3px 4px' : tdStyle.padding }}>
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
            })}
            <tr>
              <td colSpan={2} className="official-subtotal-bold" style={{ ...tdStyle, fontWeight: 700, textAlign: 'center', fontSynthesis: 'weight' }}>
                សរុប
              </td>
              <td className="official-subtotal-bold" style={{ ...tdStyle, fontWeight: 700, textAlign: 'center', fontSynthesis: 'weight' }}>{model.totalHoursText}</td>
              <td className="official-subtotal-bold" style={{ ...tdStyle, fontWeight: 700, textAlign: 'center', fontSynthesis: 'weight' }}>
                {model.totalAmountText}
              </td>
              <td style={{ ...tdStyle, textAlign: 'center' }} />
              <InlineActionBlankTd show={canInline} />
            </tr>
          </tbody>
        </table>

        {/* Dual Signatures (Exact 12pt=16px, Siemreap Bold on បានឃើញ និងឯកភាព) */}
        <ReportEditableZone {...zoneProps} sectionId="signatures" label="ហត្ថលេខា">
          <div
            className="signature-block avoid-break"
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              marginTop: 22,
              lineHeight: 1.62
            }}
          >
            <div style={{ width: '49%', textAlign: 'center', paddingTop: 22 }}>
              <div style={{ fontFamily: SIEMREAP_FONT, fontWeight: 700, fontSize: 15.5, fontSynthesis: 'weight' }}>{signatures.approverSeenLine}</div>
              <div style={{ fontFamily: SIEMREAP_FONT, fontSize: 14.8 }}>{signatures.approverLunarDate}</div>
              <div style={{ fontFamily: SIEMREAP_FONT, fontSize: 14.8 }}>{signatures.approverSolarDate}</div>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 15.5, marginTop: 4 }}>
                {signatures.approverTitle}
              </div>
            </div>

            <div style={{ width: '49%', textAlign: 'center' }}>
              <div style={{ fontFamily: SIEMREAP_FONT, fontSize: 14.8 }}>{signatures.reporterLunarDate}</div>
              <div style={{ fontFamily: SIEMREAP_FONT, fontSize: 14.8 }}>{signatures.reporterSolarDate}</div>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 15.5, marginTop: 4 }}>
                {signatures.reporterTitle}
              </div>
            </div>
          </div>
        </ReportEditableZone>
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
  onBackToMain
}) {
  const [rowModal, setRowModal] = useState(null);
  const [isEditingMeta, setIsEditingMeta] = useState(false);
  const [activeMetaSection, setActiveMetaSection] = useState(null);
  const [metaDraft, setMetaDraft] = useState(null);
  const [metaBaselineJson, setMetaBaselineJson] = useState('');
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const toastRef = useRef(null);
  const { viewportWidth, headerHeight } = useDockedEditViewport(isMobile);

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
      header: {
        ...def.header,
        ...(saved.header || {}),
        school: model.header.school,
        location: model.header.location
      },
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

  const openAddRow = () => {
    setIsEditingMeta(false);
    setActiveMetaSection(null);
    setRowModal({
      isNew: true,
      form: { id: `ht-${Date.now()}`, name: '', hours: 0, rate: model.defaultRate, note: '' }
    });
  };

  const openEditRow = (row) => {
    setIsEditingMeta(false);
    setActiveMetaSection(null);
    setRowModal({
      isNew: false,
      form: { id: row.id, name: row.name, hours: row.hours, rate: row.rate, note: row.note || '' }
    });
  };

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
      rate:
        rowModal.form.rate != null && String(rowModal.form.rate).trim() !== ''
          ? Math.max(0, Math.round(parseKhmerNumber(rowModal.form.rate)))
          : snap.defaultRate,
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

  const handleInlineSaveRow = (rowId, values) => {
    const name = String(values?.name || '').trim();
    if (!name) {
      showToast('ឈ្មោះគ្រូមិនអាចទទេបានទេ');
      return;
    }
    const snap = buildSnapshot();
    snap.rows = snap.rows.map((r) =>
      r.id === rowId
        ? {
            ...r,
            name,
            hours: Math.max(0, parseKhmerNumber(values.hours)),
            note: String(values.note || '').trim()
          }
        : r
    );
    commitPayload(snap, 'បានរក្សាទុកម៉ោងបង្រៀន');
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

  const liveModel = useMemo(() => {
    if (!isEditingMeta || !metaDraft) return model;
    const snap = buildSnapshot();
    const prevDefaultRate = snap.defaultRate;
    const nextRate = Math.max(0, Math.round(parseKhmerNumber(metaDraft.defaultRate))) || DEFAULT_HOURLY_RATE_KHR;
    snap.defaultRate = nextRate;
    if (nextRate !== prevDefaultRate) {
      snap.rows = snap.rows.map((r) => (r.rate === prevDefaultRate || r.rate == null ? { ...r, rate: nextRate } : r));
    }
    snap.header = { ...snap.header, ...metaDraft.header };
    snap.signatures = { ...snap.signatures, ...metaDraft.signatures };
    return buildHourlyTeacherModel({
      monthKey: currentMonthKey,
      adminReports: { ...(adminReports || {}), [model.storageKey]: snap },
      useKhmerNumerals
    });
  }, [isEditingMeta, metaDraft, model, buildSnapshot, currentMonthKey, adminReports, useKhmerNumerals]);

  const hasMetaUnsaved = useMemo(() => {
    if (!isEditingMeta || !metaDraft || !metaBaselineJson) return false;
    return JSON.stringify(metaDraft) !== metaBaselineJson;
  }, [isEditingMeta, metaDraft, metaBaselineJson]);

  const openMetaModal = useCallback(
    (initialSection = null) => {
      setRowModal(null);
      const snap = buildSnapshot();
      const fresh = {
        defaultRate: snap.defaultRate,
        header: { ...snap.header },
        signatures: { ...snap.signatures }
      };
      setMetaDraft(fresh);
      setMetaBaselineJson(JSON.stringify(fresh));
      setIsEditingMeta(true);
      setActiveMetaSection(initialSection);
    },
    [buildSnapshot]
  );

  const selectMetaSection = useCallback(
    (sectionId) => {
      if (!metaDraft) {
        openMetaModal(sectionId);
        return;
      }
      setRowModal(null);
      setIsEditingMeta(true);
      setActiveMetaSection(sectionId);
    },
    [metaDraft, openMetaModal]
  );

  const closeMetaEditMode = useCallback(
    (silent = false) => {
      if (!silent && hasMetaUnsaved) {
        if (!window.confirm('បងមានការកែប្រែដែលមិនទាន់រក្សាទុក។ តើបងពិតជាចង់បិទ និងបោះបង់ការកែប្រែនេះមែនទេ?')) {
          return;
        }
      }
      setIsEditingMeta(false);
      setActiveMetaSection(null);
      setMetaDraft(null);
      setMetaBaselineJson('');
    },
    [hasMetaUnsaved]
  );

  const handleSaveMeta = () => {
    if (!metaDraft) return;
    const snap = buildSnapshot();
    const prevDefaultRate = snap.defaultRate;
    const nextRate = Math.max(0, Math.round(parseKhmerNumber(metaDraft.defaultRate))) || DEFAULT_HOURLY_RATE_KHR;
    snap.defaultRate = nextRate;
    // Only propagate default rate change when defaultRate itself changed, preserving custom per-teacher rates
    if (nextRate !== prevDefaultRate) {
      snap.rows = snap.rows.map((r) => (r.rate === prevDefaultRate || r.rate == null ? { ...r, rate: nextRate } : r));
    }
    snap.header = { ...snap.header, ...metaDraft.header };
    snap.signatures = { ...snap.signatures, ...metaDraft.signatures };
    commitPayload(snap, 'បានរក្សាទុកអត្រាប្រាក់ម៉ោង ក្បាលឯកសារ និងហត្ថលេខា');
    setMetaBaselineJson(JSON.stringify(metaDraft));
    setActiveMetaSection(null);
  };

  const isAnyDrawerOpen = Boolean(
    canEdit && !isExportingPdf && ((isEditingMeta && activeMetaSection && metaDraft) || rowModal)
  );
  const pcDockedLayout = useMemo(
    () =>
      computePcDockedLayout({
        isMobile,
        enabled: isAnyDrawerOpen,
        isWide: false,
        viewportWidth
      }),
    [isMobile, isAnyDrawerOpen, viewportWidth]
  );

  const handleDownloadPdf = async () => {
    const el =
      document.getElementById('printable-hourly-teacher-document') ||
      document.getElementById('offscreen-hourly-teacher-document');
    if (!el) return;
    setIsExportingPdf(true);
    try {
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      await exportElementToPdf(el, `របាយការណ៍គ្រូប្រាក់ម៉ោង_${currentMonthKey}.pdf`, { isMobile });
    } catch (err) {
      alert(err?.message || 'មិនអាចបង្កើតឯកសារ PDF បានទេ!');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownloadWord = async () => {
    await exportGenericAdminDocToWord({
      fileName: `របាយការណ៍គ្រូប្រាក់ម៉ោង_${currentMonthKey}.docx`,
      orientation: 'portrait',
      showLogo: true,
      logoPath: '/logo-red.png',
      logoWidthPx: 92,
      logoHeightPx: 92,
      kingdomSizePt: 12,
      mottoSizePt: 12,
      bodyFont: 'Khmer OS Battambang',
      bodySizePt: 12,
      mobileWysiwyg: isMobile,
      leftHeaderLines: [liveModel.header.ministry, liveModel.header.school, liveModel.header.location].filter(Boolean),
      titleBlocks: [
        { text: liveModel.header.titleLine1, sizePt: 14, moul: true },
        { text: liveModel.header.titleLine2, sizePt: 12, moul: true },
        { text: liveModel.header.titleLine3, sizePt: 12, moul: true }
      ],
      richParagraphs: [{ text: liveModel.header.introText, indent: true, align: 'both' }],
      tableTitleLines: ['តារាង', 'របាយការណ៍'],
      table: {
        colPercents: [9, 26, 26, 25, 14],
        fontSizePt: 12,
        headers: ['ល.រ', 'គោត្តនាម-នាម', 'ម៉ោងបង្រៀន', 'ទឹកប្រាក់សរុប', 'ផ្សេងៗ'],
        rows: liveModel.rows.map((r) => [
          { text: r.noText, align: 'center' },
          { text: r.name, align: 'left' },
          { text: r.hoursText, align: 'center' },
          { text: r.amountText, align: 'center' },
          { text: r.note, align: 'center' }
        ]),
        footerRow: [
          { text: 'សរុប', colSpan: 2, align: 'center', bold: true },
          { text: liveModel.totalHoursText, align: 'center', bold: true },
          { text: liveModel.totalAmountText, align: 'center', bold: true },
          { text: '', align: 'center' }
        ]
      },
      signatures: {
        leftLines: [
          { text: liveModel.signatures.approverSeenLine, bold: true, sizePt: 12 },
          { text: liveModel.signatures.approverLunarDate, sizePt: 12 },
          { text: liveModel.signatures.approverSolarDate, sizePt: 12 },
          { text: liveModel.signatures.approverTitle, moul: true, sizePt: 12, spaceBefore: 40 }
        ],
        rightLines: [
          { text: liveModel.signatures.reporterLunarDate, sizePt: 12 },
          { text: liveModel.signatures.reporterSolarDate, sizePt: 12 },
          { text: liveModel.signatures.reporterTitle, moul: true, sizePt: 12, spaceBefore: 40 }
        ]
      }
    });
  };

  const handleDownloadExcel = async () => {
    await exportGenericAdminSheetToExcel({
      fileName: `របាយការណ៍គ្រូប្រាក់ម៉ោង_${currentMonthKey}.xlsx`,
      sheetName: 'គ្រូប្រាក់ម៉ោង',
      orientation: 'portrait',
      leftHeaderLines: [liveModel.header.ministry, liveModel.header.school, liveModel.header.location].filter(Boolean),
      titleLines: [liveModel.header.titleLine1, `${liveModel.header.titleLine2} ${liveModel.header.titleLine3}`],
      colWidths: [8, 28, 16, 20, 16],
      headers: ['ល.រ', 'គោត្តនាម-នាម', 'ម៉ោងបង្រៀន', 'ទឹកប្រាក់សរុប', 'ផ្សេងៗ'],
      rows: liveModel.rows.map((r) => [r.noText, r.name, r.hoursText, r.amountText, r.note]),
      colAligns: ['center', 'left', 'center', 'right', 'center'],
      footerRow: ['សរុប', '', liveModel.totalHoursText, liveModel.totalAmountText, ''],
      footerMergeCols: [0, 1],
      signatures: {
        leftSeen: liveModel.signatures.approverSeenLine,
        leftLunar: liveModel.signatures.approverLunarDate,
        leftSolar: liveModel.signatures.approverSolarDate,
        leftTitle: liveModel.signatures.approverTitle,
        rightLunar: liveModel.signatures.reporterLunarDate,
        rightSolar: liveModel.signatures.reporterSolarDate,
        rightTitle: liveModel.signatures.reporterTitle
      }
    });
  };

  const showMobileCards = isMobile && !mobilePreviewA4;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: isMobile ? 10 : 14 }}>
      {/* Top Toolbar Card (Unified ExamApplicationView Gold-Standard Layout) */}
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
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 10,
              paddingBottom: 10,
              marginBottom: 10,
              borderBottom: '1px solid #e2e8f0'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 11,
                  background: 'linear-gradient(135deg, #0d9488 0%, #0f766e 100%)',
                  color: '#ffffff',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}
              >
                <Clock size={19} />
              </div>
              <div style={{ minWidth: 0 }}>
                <h2 style={{ margin: 0, fontSize: 15.5, fontWeight: 800, color: '#0f172a', lineHeight: 1.3 }}>
                  របាយការណ៍គ្រូប្រាក់ម៉ោង ({model.monthLabel})
                </h2>
                <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 2 }}>
                  អត្រា {model.defaultRateText}/ម៉ោង • {model.totalHoursText} = <strong style={{ color: '#0f766e' }}>{model.totalAmountText}</strong>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
              {onBackToMain && (
                <button
                  type="button"
                  onClick={onBackToMain}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 5, height: 32, padding: '0 12px', borderRadius: 999, border: '1px solid #cbd5e1', background: '#f8fafc', color: '#334155', fontSize: 12.2, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}
                >
                  <ArrowLeft size={14} /> <span>ត្រឡប់</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Centered Action Toolbar + Joined Export Pill Strip */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexWrap: 'wrap',
            gap: isMobile ? 8 : 12
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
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
                    padding: isMobile ? '7px 11px' : '8px 13px',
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
                {isMobile && (
                  <button
                    type="button"
                    onClick={() => (isEditingMeta ? closeMetaEditMode(false) : openMetaModal(null))}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      background: isEditingMeta ? '#0f172a' : '#f8fafc',
                      border: isEditingMeta ? 'none' : '1px solid #cbd5e1',
                      color: isEditingMeta ? '#ffffff' : '#334155',
                      padding: '7px 10px',
                      borderRadius: 8,
                      fontSize: 12.5,
                      fontWeight: 700,
                      fontFamily: 'inherit',
                      cursor: 'pointer'
                    }}
                  >
                    <Settings size={14} />
                    <span>{isEditingMeta ? 'បិទ Edit Mode' : 'អត្រាម៉ោង/ក្បាល'}</span>
                  </button>
                )}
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
                      padding: isMobile ? '7px 10px' : '8px 11px',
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

          <JoinedExportBar
            isMobile={isMobile}
            canExportOffice={canExportOffice}
            canDownloadPdf={canDownloadPdf}
            onDownloadExcel={handleDownloadExcel}
            onDownloadWord={handleDownloadWord}
            onDownloadPdf={handleDownloadPdf}
            onPrint={onPrint}
            isExportingPdf={isExportingPdf}
            reportTitle={`របាយការណ៍គ្រូប្រាក់ម៉ោង (${model.monthLabel})`}
          />
        </div>

        {/* Crisp Summary Info Strip on PC */}
        {!isMobile && (
          <div style={{ marginTop: 10, paddingTop: 9, borderTop: '1px dashed #e2e8f0', textAlign: 'center', fontSize: 12.4, color: '#475569', fontWeight: 700 }}>
            {model.monthLabel} • អត្រា {model.defaultRateText}/ម៉ោង • សរុប {model.totalHoursText} = <strong style={{ color: '#0f766e' }}>{model.totalAmountText}</strong>
          </div>
        )}
      </div>

      {/* Image-2 Gold-Standard Edit Mode Bar + Docked Drawer (Meta & Header) */}
      {canEdit && isEditingMeta && !isExportingPdf && (
        <>
          <ReportEditModeBar
            sections={HOURLY_META_SECTIONS}
            activeSectionId={activeMetaSection}
            onSelectSection={selectMetaSection}
            onCloseEditMode={(silent = false) => closeMetaEditMode(silent)}
            isMobile={isMobile}
            savedToastText={toastMsg}
            theme="amber"
            supportsReorder={false}
            headerHeight={headerHeight}
            pcLayoutStyle={pcDockedLayout.isDocked ? pcDockedLayout.boxStyle : null}
            compact={pcDockedLayout.isDocked}
          />
          <ReportSectionDrawer
            isOpen={Boolean(activeMetaSection && metaDraft)}
            isMobile={isMobile}
            sections={HOURLY_META_SECTIONS}
            activeSectionId={activeMetaSection}
            onSelectSection={selectMetaSection}
            onSave={handleSaveMeta}
            onCancel={() => {
              if (hasMetaUnsaved && !window.confirm('បោះបង់ការកែប្រែដែលមិនទាន់រក្សាទុក?')) return;
              const snap = buildSnapshot();
              const fresh = { defaultRate: snap.defaultRate, header: { ...snap.header }, signatures: { ...snap.signatures } };
              setMetaDraft(fresh);
              setMetaBaselineJson(JSON.stringify(fresh));
              setActiveMetaSection(null);
            }}
            theme="amber"
            headerHeight={headerHeight}
            drawerWidthPx={pcDockedLayout.isDocked ? pcDockedLayout.drawerWidth : null}
            hasUnsavedChanges={hasMetaUnsaved}
          >
            {metaDraft && activeMetaSection === 'header' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div>
                  <label style={labelStyle}>អត្រាប្រាក់ម៉ោងរួម (រៀល/ម៉ោង)</label>
                  <input type="number" step="500" value={metaDraft.defaultRate} onChange={(e) => setMetaDraft((p) => ({ ...p, defaultRate: e.target.value }))} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>មន្ទីរ / ស្ថាប័ន (ឆ្វេង)</label>
                  <input type="text" value={metaDraft.header.ministry || ''} onChange={(e) => setMetaDraft((p) => ({ ...p, header: { ...p.header, ministry: e.target.value } }))} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>ឈ្មោះសាលា (ឆ្វេង)</label>
                  <input type="text" value={metaDraft.header.school || ''} onChange={(e) => setMetaDraft((p) => ({ ...p, header: { ...p.header, school: e.target.value } }))} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>ទីតាំង / បន្ទាត់ទី ៣ (ឆ្វេង)</label>
                  <input type="text" value={metaDraft.header.location || ''} onChange={(e) => setMetaDraft((p) => ({ ...p, header: { ...p.header, location: e.target.value } }))} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>ចំណងជើងបន្ទាត់ទី ៣ (ស្ដីពី)</label>
                  <input type="text" value={metaDraft.header.titleLine3 || ''} onChange={(e) => setMetaDraft((p) => ({ ...p, header: { ...p.header, titleLine3: e.target.value } }))} style={inputStyle} />
                </div>
              </div>
            )}
            {metaDraft && activeMetaSection === 'intro' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
                <label style={labelStyle}>កថាខណ្ឌនាំមុខ</label>
                <KhmerRichTextarea
                  rows={6}
                  value={metaDraft.header.introText || ''}
                  onChange={(val) => setMetaDraft((p) => ({ ...p, header: { ...p.header, introText: val } }))}
                />
              </div>
            )}
            {metaDraft && activeMetaSection === 'signatures' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div>
                  <label style={labelStyle}>ថ្ងៃចន្ទគតិ</label>
                  <input
                    type="text"
                    value={metaDraft.signatures.reporterLunarDate || ''}
                    onChange={(e) =>
                      setMetaDraft((p) => ({
                        ...p,
                        signatures: { ...p.signatures, reporterLunarDate: e.target.value, approverLunarDate: e.target.value }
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
                        signatures: { ...p.signatures, reporterSolarDate: e.target.value, approverSolarDate: e.target.value }
                      }))
                    }
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>ឃ្លាឯកភាព (ឆ្វេង)</label>
                  <input type="text" value={metaDraft.signatures.approverSeenLine || ''} onChange={(e) => setMetaDraft((p) => ({ ...p, signatures: { ...p.signatures, approverSeenLine: e.target.value } }))} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>តួនាទីអ្នកឯកភាព (ឆ្វេង)</label>
                  <input type="text" value={metaDraft.signatures.approverTitle || ''} onChange={(e) => setMetaDraft((p) => ({ ...p, signatures: { ...p.signatures, approverTitle: e.target.value } }))} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>តួនាទីអ្នកធ្វើរបាយការណ៍ (ស្ដាំ)</label>
                  <input type="text" value={metaDraft.signatures.reporterTitle || ''} onChange={(e) => setMetaDraft((p) => ({ ...p, signatures: { ...p.signatures, reporterTitle: e.target.value } }))} style={inputStyle} />
                </div>
              </div>
            )}
          </ReportSectionDrawer>
        </>
      )}

      {/* Docked Drawer for Adding / Editing Teacher Row (Zero dark backdrop!) */}
      {canEdit && rowModal && !isExportingPdf && (
        <ReportSectionDrawer
          isOpen
          isMobile={isMobile}
          sections={[{ id: 'row', label: rowModal.isNew ? 'បន្ថែមគ្រូបង្រៀនប្រាក់ម៉ោង' : 'កែម៉ោងបង្រៀនគ្រូ' }]}
          activeSectionId="row"
          onSelectSection={() => {}}
          onSave={handleSaveRow}
          onCancel={() => setRowModal(null)}
          onDelete={!rowModal.isNew ? () => handleDeleteRow(rowModal.form) : null}
          theme="sky"
          headerHeight={headerHeight}
          drawerWidthPx={pcDockedLayout.isDocked ? pcDockedLayout.drawerWidth : null}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div>
              <label style={labelStyle}>គោត្តនាម-នាម *</label>
              <input type="text" value={rowModal.form.name} onChange={(e) => setRowModal((p) => ({ ...p, form: { ...p.form, name: e.target.value } }))} style={inputStyle} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <div>
                <label style={labelStyle}>ចំនួនម៉ោងបង្រៀន</label>
                <input type="number" min="0" step="0.5" value={rowModal.form.hours} onChange={(e) => setRowModal((p) => ({ ...p, form: { ...p.form, hours: e.target.value } }))} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>អត្រា (រៀល/ម៉ោង)</label>
                <input type="number" min="0" step="500" value={rowModal.form.rate} onChange={(e) => setRowModal((p) => ({ ...p, form: { ...p.form, rate: e.target.value } }))} style={inputStyle} />
              </div>
            </div>
            <div>
              <label style={labelStyle}>ផ្សេងៗ</label>
              <input type="text" value={rowModal.form.note} onChange={(e) => setRowModal((p) => ({ ...p, form: { ...p.form, note: e.target.value } }))} style={inputStyle} />
            </div>
          </div>
        </ReportSectionDrawer>
      )}

      {/* Main Content */}
      {showMobileCards ? (
        <>
          <div className="no-print" style={{ display: 'flex', flexDirection: 'column', gap: 9, paddingBottom: isMobile && isAnyDrawerOpen ? '52vh' : 0 }}>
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
                <div style={{ fontSize: 12, opacity: 0.9, fontWeight: 700 }}>ទឹកប្រាក់ម៉ោងសរុប ({liveModel.monthLabel})</div>
                <div style={{ fontSize: 22, fontWeight: 800, marginTop: 2 }}>{liveModel.totalAmountText}</div>
                <div style={{ fontSize: 12, opacity: 0.92, marginTop: 2 }}>
                  សរុប {liveModel.totalHoursText} • អត្រា {liveModel.defaultRateText}/ម៉ោង
                </div>
              </div>
              <Clock size={32} style={{ opacity: 0.85 }} />
            </div>

            {liveModel.rows.map((r) => (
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
            <OfficialHourlyTeacherDocument id="offscreen-hourly-teacher-document" model={liveModel} />
          </div>
        </>
      ) : (
        <div
          className="admin-report-paper-shift"
          style={{
            paddingBottom: isMobile && isAnyDrawerOpen ? '52vh' : 0,
            ...(pcDockedLayout.isDocked ? pcDockedLayout.boxStyle : {})
          }}
        >
          <A4SheetScaler orientation="portrait">
            <OfficialHourlyTeacherDocument
              id="printable-hourly-teacher-document"
              model={liveModel}
              editMode={canEdit && isEditingMeta && !isExportingPdf}
              canEdit={canEdit && !isExportingPdf}
              activeEditSection={activeMetaSection}
              onSelectEditSection={selectMetaSection}
              isMobile={isMobile}
              useKhmerNumerals={useKhmerNumerals}
              onInlineSaveRow={handleInlineSaveRow}
              onDeleteRow={handleDeleteRow}
            />
          </A4SheetScaler>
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
