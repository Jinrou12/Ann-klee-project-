import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Plus,
  Edit3,
  Upload,
  Search,
  Phone,
  BookOpen,
  Camera,
  Users,
  Link2,
  Copy,
  Check,
  ExternalLink,
  RefreshCw,
  Send,
  X,
  Lock,
  Unlock,
  Tag,
  Image as ImageIcon,
  User,
  Trash2,
  FileText,
  CheckSquare,
  Square,
  BarChart3,
  RotateCcw,
  ChevronRight,
  ChevronDown,
  Eye,
  Scissors
} from 'lucide-react';
import A4SheetScaler from './A4SheetScaler';
import MobileCustomSelect from './mobile/MobileCustomSelect';
import { useRegisterMobileSubTabs } from '../utils/mobileSubTabBus';
import OfficialSchoolHistoryDocument from './OfficialSchoolHistoryDocument';
import OfficialStudentEnrollFormDocument, {
  DEFAULT_ENROLL_FORM_TEMPLATE,
  resolveEnrollFormTemplate
} from './OfficialStudentEnrollFormDocument';
import StudentOverallStatsPanel, {
  getStatsPaperMeta,
  buildStatsRowStatusNote
} from './StudentOverallStatsPanel';
import RightPaperBookmarkRail from './RightPaperBookmarkRail';
import { filterAndRankKhmerSearch } from '../utils/khmerPhoneticSearch';
import BirthCertificateScanPanel from './BirthCertificateScanPanel';
import JoinedExportBar from './JoinedExportBar';
import ReportSectionDrawer, { ReportEditModeBar } from './ReportSectionDrawer';
import { HistorySectionEditorContent } from './ReportSectionEditors';
import { computePcDockedLayout } from '../utils/pcDockedLayout';
import {
  DOC_FONTS,
  DOC_TYPOGRAPHY,
  getLandscapeCellAutoFitStyle
} from '../utils/documentTypographyStandard';
import { INITIAL_STUDENT_PROFILES_2026, buildAutoStudentIdPlan } from '../utils/studentHistoryData';
import {
  buildStudentOverallStats,
  listAvailableComparisonYears,
  buildStudentYearComparison
} from '../utils/studentOverallStatsEngine';
import {
  buildPublicStudentEnrollUrl,
  fetchStudentEnrollConfig,
  saveStudentEnrollConfig,
  publishReturningStudentDirectory,
  deleteOnlineStudentEnrollment,
  evaluateStudentEnrollChecklist,
  DEFAULT_ENROLL_FEE_KHR
} from '../utils/studentOnlineEnroll';
import {
  uploadPortrait4x6ToStorage,
  uploadDocumentPhotoToStorage,
  deletePhotoFromStorageByUrl,
  isValidPhotoSrc
} from '../utils/photoStorageService';
import PhotoStorageAlertBanner from './PhotoStorageAlertBanner';
import StudentPhotoGalleryModal from './StudentPhotoGalleryModal';
import PortraitCropModal from './PortraitCropModal';
import { normalizeStudentNameKey } from '../utils/studentMaster';
import { buildSchoolHistoryModel, SCHOOL_HISTORY_STORAGE_KEY } from '../utils/schoolHistoryBuilder';
import { toKhmerDigits, toArabicDigits } from '../utils/khmerNumerals';
import { exportGenericAdminDocToWord, exportSchoolHistoryToWord, exportStudentEnrollFormToWord } from '../utils/wordExporter';
import { exportMultiSheetAdminExcel, exportSchoolHistoryToExcel } from '../utils/excelExporter';
import { exportElementToPdf } from '../utils/pdfExporter';
import {
  InlineActionCol,
  InlineActionTh,
  InlineActionTd,
  InlineCellInput,
  InlineCellSelect
} from './InlineTableEditKit';

const SIEMREAP_FONT = DOC_FONTS.SIEMREAP;
const MOUL_FONT = DOC_FONTS.MOUL;

const GRADE_TABS = [
  { id: 'k', label: 'ថ្នាក់មត្តេយ្យ', short: 'មត្តេយ្យ' },
  { id: 'g1', label: 'ថ្នាក់ទី១', short: 'ទី១' },
  { id: 'g2', label: 'ថ្នាក់ទី២', short: 'ទី២' },
  { id: 'g3', label: 'ថ្នាក់ទី៣', short: 'ទី៣' }
];

const PROFILE_RIGHT_BOOKMARKS = [
  { id: 'student', label: 'ប្រវត្តិសិស្ស' },
  { id: 'guardian', label: 'អាណាព្យាបាល' }
];

const HISTORY_EDIT_SECTIONS = [
  { id: 'hist_title', shortLabel: 'ចំណងជើង', label: 'ចំណងជើងរបាយការណ៍ប្រវត្តិសាលា' },
  { id: 'hist_bg', shortLabel: '១.១. សាវតារ', label: '១.១. សាវតារ' },
  { id: 'hist_table', shortLabel: 'តារាង ១៦ ឆ្នាំ', label: 'អត្ថបទណែនាំ & តារាងធនធានមនុស្ស ១៦ ឆ្នាំ', wide: true },
  { id: 'hist_signature', shortLabel: 'កាលបរិច្ឆេទ & ហត្ថលេខា', label: 'កាលបរិច្ឆេទ & ហត្ថលេខា' }
];

function normalizeHistoryParagraphs(rawText) {
  const lines = String(rawText || '')
    .replace(/\u200B/g, '')
    .split(/\r?\n/)
    .map((line) => String(line ?? '').replace(/\t/g, '    ').replace(/ +$/, ''));
  while (lines.length > 0 && !lines[0].trim()) lines.shift();
  while (lines.length > 0 && !lines[lines.length - 1].trim()) lines.pop();
  return lines;
}

function makeHistoryDraftFromModel(hModel) {
  return {
    title: hModel.title || '',
    backgroundText: (hModel.backgroundParagraphs || []).join('\n'),
    tableIntro: hModel.tableIntro || '',
    rows: (hModel.rows || []).map((r) => ({
      academicYear: r.academicYear,
      gradeKindergarten: r.gradeKindergarten,
      grade1: r.grade1,
      grade2: r.grade2,
      grade3: r.grade3,
      note: r.note || ''
    })),
    lunarDateLine: hModel.lunarDateLine || '',
    solarDateLine: hModel.solarDateLine || '',
    signerTitle: hModel.signerTitle || 'នាយកសាលា'
  };
}

function serializeHistoryDraft(draft, rawSaved = {}) {
  return {
    ...(rawSaved || {}),
    id: `admin-${SCHOOL_HISTORY_STORAGE_KEY}`,
    explicitIndentMode: true,
    title: String(draft.title || '').trim(),
    backgroundParagraphs: normalizeHistoryParagraphs(draft.backgroundText),
    tableIntro: normalizeHistoryParagraphs(draft.tableIntro).join('\n'),
    rows: (draft.rows || []).map((r) => ({
      academicYear: String(r.academicYear || '').trim(),
      gradeKindergarten: Math.max(0, Number(r.gradeKindergarten) || 0),
      grade1: Math.max(0, Number(r.grade1) || 0),
      grade2: Math.max(0, Number(r.grade2) || 0),
      grade3: Math.max(0, Number(r.grade3) || 0),
      note: String(r.note || '').trim()
    })),
    lunarDateLine: String(draft.lunarDateLine || '').trim(),
    solarDateLine: String(draft.solarDateLine || '').trim(),
    signerTitle: String(draft.signerTitle || 'នាយកសាលា').trim()
  };
}

function getStudentHistoryStorageKey(year = '2026') {
  const y = String(year || '2026').replace(/[^0-9]/g, '') || '2026';
  return `student-history-profiles-${y}`;
}

const GUARDIAN_PHONE_LEGEND =
  'សម្គាល់៖ (ឪ) = ឪពុក • (ម) = ម្ដាយ • (ឪ/ម) = លេខឪពុកម្ដាយ/អាណាព្យាបាល • (វត្ត) = ព្រះគ្រូចៅអធិការ';

function getGuardianNameEntries(row) {
  const entries = [];
  const f = String(row?.fatherName || '').trim();
  const m = String(row?.motherName || '').trim();
  const a = String(row?.abbotName || '').trim();
  if (f) entries.push({ key: 'father', tag: '(ឪ)', name: f, text: `(ឪ) ${f}` });
  if (m) entries.push({ key: 'mother', tag: '(ម)', name: m, text: `(ម) ${m}` });
  if (a) entries.push({ key: 'abbot', tag: '(វត្ត)', name: a, text: `(វត្ត) ${a}` });
  return entries;
}

function formatGuardianNamesMultiline(row) {
  return getGuardianNameEntries(row)
    .map((e) => e.text)
    .join('\n');
}

function getGuardianAddrFieldEntries(row, fieldKey) {
  const f = String(row?.[`father${fieldKey}`] || '').trim();
  const m = String(row?.[`mother${fieldKey}`] || '').trim();
  const rawT = String(row?.[`temple${fieldKey}`] || '').trim();
  const g = String(row?.[`guardian${fieldKey}`] || '').trim();
  const isAbbotOnly = row?.guardianType === 'abbot' && !f && !m;
  const t = rawT || (isAbbotOnly ? g : '');
  const gFallback = !f && !m && !isAbbotOnly ? g : '';

  const entries = [];
  if (f && m) {
    if (f.replace(/\s+/g, '') === m.replace(/\s+/g, '')) {
      entries.push({ key: 'same', tag: t ? '(ឪ/ម)' : '', text: t ? `(ឪ/ម) ${f}` : f });
    } else {
      entries.push({ key: 'father', tag: '(ឪ)', text: `(ឪ) ${f}` });
      entries.push({ key: 'mother', tag: '(ម)', text: `(ម) ${m}` });
    }
  } else if (f) {
    entries.push({ key: 'father', tag: t ? '(ឪ)' : '', text: t ? `(ឪ) ${f}` : f });
  } else if (m) {
    entries.push({ key: 'mother', tag: t ? '(ម)' : '', text: t ? `(ម) ${m}` : m });
  } else if (gFallback) {
    entries.push({ key: 'guardian', tag: t ? '(ឪ/ម)' : '', text: t ? `(ឪ/ម) ${gFallback}` : gFallback });
  }

  if (t) {
    entries.push({ key: 'temple', tag: '(វត្ត)', text: `(វត្ត) ${t}` });
  }
  return entries;
}

function formatGuardianAddrFieldMultiline(row, fieldKey) {
  return getGuardianAddrFieldEntries(row, fieldKey)
    .map((e) => e.text)
    .join('\n');
}

function formatParentFullAddress(row, prefix) {
  return [
    row?.[`${prefix}Village`] && `ភូមិ${row[`${prefix}Village`]}`,
    row?.[`${prefix}Commune`],
    row?.[`${prefix}District`],
    row?.[`${prefix}Province`]
  ]
    .filter(Boolean)
    .join(' • ');
}

function resolveGuardianPhoneOwner(row) {
  if (row?.guardianPhoneOwner === 'abbot') return 'abbot';
  if (row?.guardianPhoneOwner === 'parents') return 'parents';
  return row?.guardianType === 'abbot' ? 'abbot' : 'parents';
}

function resolveSecondaryPhoneOwner(row) {
  if (row?.secondaryPhoneOwner === 'abbot') return 'abbot';
  if (row?.secondaryPhoneOwner === 'parents') return 'parents';
  return resolveGuardianPhoneOwner(row) === 'abbot' ? 'parents' : 'abbot';
}

function resolveThirdPhoneOwner(row) {
  if (row?.thirdPhoneOwner === 'parents') return 'parents';
  return 'abbot';
}

function formatTaggedGuardianPhone(rawPhone, owner = 'parents', fmt = (v) => String(v ?? '')) {
  const clean = String(rawPhone || '').trim();
  if (!clean) return '';
  const num = fmt(clean);
  return owner === 'abbot' ? `(វត្ត) ${num}` : `(ឪ/ម) ${num}`;
}

function getGuardianPhoneEntries(row, fmt = (v) => String(v ?? '')) {
  const entries = [];
  const p1 = String(row?.guardianPhone || '').trim();
  if (p1) {
    const o1 = resolveGuardianPhoneOwner(row);
    entries.push({
      which: 'primary',
      owner: o1,
      tag: o1 === 'abbot' ? '(វត្ត)' : '(ឪ/ម)',
      phoneRaw: p1,
      phoneFmt: fmt(p1),
      text: formatTaggedGuardianPhone(p1, o1, fmt)
    });
  }
  const p2 = String(row?.secondaryPhone || '').trim();
  if (p2) {
    const o2 = resolveSecondaryPhoneOwner(row);
    entries.push({
      which: 'secondary',
      owner: o2,
      tag: o2 === 'abbot' ? '(វត្ត)' : '(ឪ/ម)',
      phoneRaw: p2,
      phoneFmt: fmt(p2),
      text: formatTaggedGuardianPhone(p2, o2, fmt)
    });
  }
  const p3 = String(row?.thirdPhone || '').trim();
  if (p3) {
    const o3 = resolveThirdPhoneOwner(row);
    entries.push({
      which: 'third',
      owner: o3,
      tag: o3 === 'abbot' ? '(វត្ត)' : '(ឪ/ម)',
      phoneRaw: p3,
      phoneFmt: fmt(p3),
      text: formatTaggedGuardianPhone(p3, o3, fmt)
    });
  }
  return entries;
}

function formatGuardianPhonesMultiline(row, fmt = (v) => String(v ?? '')) {
  return getGuardianPhoneEntries(row, fmt)
    .map((e) => e.text)
    .join('\n');
}

const thStyle = {
  fontFamily: MOUL_FONT,
  fontWeight: 400,
  fontSize: DOC_TYPOGRAPHY.tableLandscapeCompact.headerPx,
  lineHeight: 1.44,
  textAlign: 'center',
  verticalAlign: 'middle',
  padding: '4.5px 2.5px',
  height: DOC_TYPOGRAPHY.tableLandscapeCompact.minRowHeightPx,
  color: '#000000',
  background: 'transparent'
};

const thSubStyle = {
  ...thStyle,
  fontFamily: MOUL_FONT,
  fontWeight: 400,
  fontSize: DOC_TYPOGRAPHY.tableLandscapeCompact.subHeaderPx,
  lineHeight: 1.4,
  padding: '4px 2px'
};

const tdStyle = {
  fontFamily: SIEMREAP_FONT,
  fontWeight: 400,
  fontSize: DOC_TYPOGRAPHY.tableLandscapeCompact.cellPx,
  lineHeight: DOC_TYPOGRAPHY.tableLandscapeCompact.lineHeight,
  verticalAlign: 'middle',
  padding: DOC_TYPOGRAPHY.tableLandscapeCompact.padding,
  height: DOC_TYPOGRAPHY.tableLandscapeCompact.minRowHeightPx,
  color: '#000000',
  background: 'transparent'
};

function OfficialStudentProfilesDoc({
  id,
  gradeLabel,
  academicYearRange,
  rows,
  useKhmerNumerals,
  activeMasterNameSet = null,
  isExportingPdf = false,
  canEdit = false,
  onInlineSaveRow = null,
  onDeleteRow = null
}) {
  const [editingRowId, setEditingRowId] = useState(null);
  const [rowDraft, setRowDraft] = useState(null);
  const fmt = (v) => (useKhmerNumerals ? toKhmerDigits(v) : String(v ?? ''));
  const newCount = rows.filter((r) => r.status === 'ថ្មី').length;
  const oldCount = rows.length - newCount;

  const canInline = Boolean(canEdit && onInlineSaveRow);
  const activeDraft =
    canInline && rowDraft && rows.some((r) => r.id === rowDraft.rowId) ? rowDraft : null;
  const activeEditingId = activeDraft ? editingRowId : null;
  const showActionCol = Boolean(canInline && (onDeleteRow || activeEditingId));
  const actionColWidth = Boolean(onDeleteRow && activeEditingId) ? 56 : 30;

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
    <div id={id} className="printable-document printable-document-landscape" data-orientation="landscape" style={{ background: '#ffffff', color: '#000000' }}>
        <div style={{ textAlign: 'center', marginBottom: 10 }}>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: DOC_TYPOGRAPHY.titleMain.screenPx }}>
            ប្រវត្តិរូបសមណសិស្ស {gradeLabel} ឆ្នាំសិក្សា {academicYearRange}
          </div>
          <div style={{ fontFamily: SIEMREAP_FONT, fontSize: DOC_TYPOGRAPHY.titleSchool.screenPx, marginTop: 2 }}>
            សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម ខេត្តកំពង់ចាម
          </div>
        </div>

        <table
          className={`official-grid official-grid-compact new-module-print-table${showActionCol ? ' has-inline-action-col' : ''}`}
          style={{ width: '100%', tableLayout: 'fixed', background: 'transparent' }}
        >
          <colgroup>
            <col style={{ width: '3.5%' }} />
            <col style={{ width: '5.5%' }} />
            <col style={{ width: '15%' }} />
            <col style={{ width: '5.5%' }} />
            <col style={{ width: '4.5%' }} />
            <col style={{ width: '9%' }} />
            <col style={{ width: '4%' }} />
            <col style={{ width: '10.5%' }} />
            <col style={{ width: '10.5%' }} />
            <col style={{ width: '10.5%' }} />
            <col style={{ width: '10.5%' }} />
            <col style={{ width: '11%' }} />
            <InlineActionCol show={showActionCol} width={actionColWidth} />
          </colgroup>
          <thead>
            <tr>
              <th rowSpan={2} style={thStyle}>ល.រ</th>
              <th rowSpan={2} style={thStyle}>ID</th>
              <th rowSpan={2} style={thStyle}>គោត្តនាម-នាម</th>
              <th rowSpan={2} style={thStyle}>ភេទ</th>
              <th rowSpan={2} style={thStyle}>សិស្ស</th>
              <th rowSpan={2} style={thStyle}>ថ្ងៃខែឆ្នាំកំណើត</th>
              <th rowSpan={2} style={thStyle}>អាយុ</th>
              <th colSpan={4} style={thStyle}>ទីកន្លែងកំណើត</th>
              <th rowSpan={2} style={thStyle}>លេខទូរស័ព្ទ</th>
              <InlineActionTh show={showActionCol} rowSpan={2} width={actionColWidth} />
            </tr>
            <tr>
              <th className="official-subth" style={thSubStyle}>ភូមិ</th>
              <th className="official-subth" style={thSubStyle}>ឃុំ/សង្កាត់</th>
              <th className="official-subth" style={thSubStyle}>ស្រុក/ខណ្ឌ</th>
              <th className="official-subth" style={thSubStyle}>រាជធានី/ខេត្ត</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, idx) => {
              const isEditing = canInline && activeEditingId === r.id;
              const startEdit = (focus = 'name') => {
                if (!canInline || isEditing) return;
                setEditingRowId(r.id);
                setRowDraft({
                  rowId: r.id,
                  focus,
                  values: {
                    name: r.name || '',
                    gender: r.gender || 'បព្វជិត',
                    status: r.status || 'ថ្មី',
                    dob: r.dob || '',
                    age: r.age || '',
                    village: r.village || '',
                    commune: r.commune || '',
                    district: r.district || '',
                    province: r.province || '',
                    studentId: r.studentId || '',
                    guardianPhone: r.guardianPhone || ''
                  }
                });
              };
              const setVal = (field, val) =>
                setRowDraft((prev) => (prev ? { ...prev, values: { ...prev.values, [field]: val } } : prev));
              const renderCell = (field, displayText, align = 'center', kind = 'text', colPx = 90, extraTdStyle = null) => {
                const fit = !isEditing
                  ? getLandscapeCellAutoFitStyle(displayText, { colPx })
                  : undefined;
                return (
                <td style={{ ...tdStyle, ...(fit || {}), textAlign: align, ...(extraTdStyle || {}), padding: isEditing ? '2px 2px' : tdStyle.padding }}>
                  {isEditing && activeDraft ? (
                    kind === 'gender' ? (
                      <InlineCellSelect
                        compact
                        align="center"
                        value={activeDraft.values[field]}
                        options={['បព្វជិត', 'ប្រុស', 'ស្រី']}
                        onChange={(v) => setVal(field, v)}
                        onEnter={commitEdit}
                        onEscape={closeEdit}
                        autoFocus={activeDraft.focus === field}
                      />
                    ) : kind === 'status' ? (
                      <InlineCellSelect
                        compact
                        align="center"
                        value={activeDraft.values[field]}
                        options={['ថ្មី', 'ចាស់']}
                        onChange={(v) => setVal(field, v)}
                        onEnter={commitEdit}
                        onEscape={closeEdit}
                        autoFocus={activeDraft.focus === field}
                      />
                    ) : (
                      <InlineCellInput
                        compact
                        align={align}
                        value={activeDraft.values[field]}
                        onChange={(v) => setVal(field, v)}
                        onEnter={commitEdit}
                        onEscape={closeEdit}
                        autoFocus={activeDraft.focus === field}
                      />
                    )
                  ) : (
                    displayText
                  )}
                </td>
                );
              };
              const nameKey = normalizeStudentNameKey(r?.name);
              const isRemoved = Boolean(
                r.removedFromActive ||
                  (activeMasterNameSet &&
                    activeMasterNameSet.size > 0 &&
                    nameKey &&
                    !activeMasterNameSet.has(nameKey))
              );
              return (
                <tr
                  key={r.id}
                  className={isRemoved && !isExportingPdf ? 'student-profile-removed-row' : undefined}
                  onDoubleClick={
                    canInline && !isEditing
                      ? (e) => {
                          const td = e.target.closest ? e.target.closest('td') : null;
                          const colIdx = td ? Array.prototype.indexOf.call(td.parentNode.children, td) : 1;
                          const fields = ['no', 'studentId', 'name', 'gender', 'status', 'dob', 'age', 'village', 'commune', 'district', 'province', 'guardianPhone'];
                          const focus = fields[colIdx] && fields[colIdx] !== 'no' ? fields[colIdx] : 'name';
                          startEdit(focus);
                        }
                      : undefined
                  }
                  title={
                    canInline && !isEditing
                      ? isRemoved
                        ? 'សមណសិស្សនេះត្រូវបានលុបចោល/បោះបង់ពីបញ្ជីសកម្ម (រក្សាទុកក្នុងប្រវត្តិរូប — ព្រីន/PDF ចេញស-ខ្មៅ) • ចុចពីរដងដើម្បីកែ'
                        : 'ចុចពីរដងដើម្បីកែប្រវត្តិរូបនេះ'
                      : undefined
                  }
                  style={canInline && !isEditing ? { cursor: 'pointer' } : undefined}
                >
                  <td style={{ ...tdStyle, textAlign: 'center', whiteSpace: 'nowrap' }}>{fmt(idx + 1)}</td>
                  {renderCell('studentId', r.studentId || '', 'center', 'text', 56)}
                  {renderCell('name', r.name, 'left', 'text', 150)}
                  {renderCell('gender', r.gender, 'center', 'gender', 55)}
                  {renderCell('status', r.status, 'center', 'status', 45)}
                  {renderCell('dob', fmt(r.dob), 'center', 'text', 90)}
                  {renderCell('age', fmt(r.age), 'center', 'text', 40)}
                  {renderCell('village', r.village, 'center', 'text', 104)}
                  {renderCell('commune', r.commune, 'center', 'text', 104)}
                  {renderCell('district', r.district, 'center', 'text', 104)}
                  {renderCell('province', r.province, 'center', 'text', 104)}
                  {renderCell(
                    'guardianPhone',
                    fmt(r.guardianPhone),
                    'center',
                    'text',
                    110
                  )}
                  {showActionCol && isEditing && onDeleteRow ? (
                    <td
                      className="no-print"
                      onClick={(e) => e.stopPropagation()}
                      onDoubleClick={(e) => e.stopPropagation()}
                      style={{
                        border: '1px solid #cbd5e1',
                        textAlign: 'center',
                        verticalAlign: 'middle',
                        padding: 2,
                        background: '#f0fdf4'
                      }}
                    >
                      <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 3 }}>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            commitEdit();
                          }}
                          style={{
                            background: '#15803d',
                            color: '#ffffff',
                            border: 'none',
                            fontSize: 10,
                            fontWeight: 700,
                            padding: '2px 4px',
                            borderRadius: 4,
                            cursor: 'pointer',
                            lineHeight: 1.3,
                            whiteSpace: 'nowrap',
                            fontFamily: 'inherit'
                          }}
                          title="រក្សាទុកជួរនេះ (Enter)"
                        >
                          រួច
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            closeEdit();
                            onDeleteRow(r);
                          }}
                          style={{
                            background: '#fee2e2',
                            color: '#dc2626',
                            border: '1px solid #fca5a5',
                            padding: 2,
                            borderRadius: 4,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                          }}
                          title="លុបជួរនេះ (ឆ្នាំថ្មី)"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </td>
                  ) : (
                    <InlineActionTd
                      show={showActionCol}
                      isEditing={isEditing}
                      onDone={commitEdit}
                      onDelete={onDeleteRow ? () => onDeleteRow(r) : null}
                      deleteTitle="លុបសិស្សនេះ (ឆ្នាំថ្មី)"
                    />
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>

        <div className="signature-block avoid-break" style={{ marginTop: 10, fontFamily: SIEMREAP_FONT, fontSize: DOC_TYPOGRAPHY.signatureDate.screenPx }}>
          សរុបសមណសិស្ស{gradeLabel}៖ <strong>{fmt(rows.length)} អង្គ/នាក់</strong> (សិស្សថ្មី <strong>{fmt(newCount)}</strong> • សិស្សចាស់ <strong>{fmt(oldCount)}</strong>)
        </div>
    </div>
  );
}

function OfficialStudentGuardiansDoc({
  id,
  gradeLabel,
  academicYearRange,
  rows,
  useKhmerNumerals,
  activeMasterNameSet = null,
  isExportingPdf = false,
  canEdit = false,
  expandAll = false,
  onInlineSaveRow = null,
  onOpenEditDrawer = null,
  onQuickTogglePhoneOwner = null
}) {
  const [editingRowId, setEditingRowId] = useState(null);
  const [rowDraft, setRowDraft] = useState(null);
  const [expandedRowIds, setExpandedRowIds] = useState({});
  const [collapsedInAllIds, setCollapsedInAllIds] = useState({});
  const [prevExpandAll, setPrevExpandAll] = useState(expandAll);
  if (prevExpandAll !== expandAll) {
    setPrevExpandAll(expandAll);
    setExpandedRowIds({});
    setCollapsedInAllIds({});
  }
  const toggleRowExpand = (rowId) => {
    if (expandAll) {
      setCollapsedInAllIds((prev) => ({ ...prev, [rowId]: !prev[rowId] }));
    } else {
      setExpandedRowIds((prev) => ({ ...prev, [rowId]: !prev[rowId] }));
    }
  };
  const fmt = (v) => (useKhmerNumerals ? toKhmerDigits(v) : String(v ?? ''));
  const hasParentsCount = rows.filter((r) => Boolean(String(r.fatherName || '').trim() || String(r.motherName || '').trim())).length;
  const hasAbbotCount = rows.filter((r) => Boolean(String(r.abbotName || '').trim())).length;

  const canInline = Boolean(canEdit && !isExportingPdf && onInlineSaveRow);
  const activeDraft =
    canInline && rowDraft && rows.some((r) => r.id === rowDraft.rowId) ? rowDraft : null;
  const activeEditingId = activeDraft ? editingRowId : null;
  const showActionCol = Boolean(canEdit && !isExportingPdf && (onOpenEditDrawer || activeEditingId));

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
      className="printable-document printable-document-landscape"
      data-orientation="landscape"
      style={{ background: '#ffffff', color: '#000000' }}
    >
      <div style={{ textAlign: 'center', marginBottom: 10 }}>
        <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: DOC_TYPOGRAPHY.titleMain.screenPx }}>
          បញ្ជីព័ត៌មានអាណាព្យាបាលសមណសិស្ស {gradeLabel} ឆ្នាំសិក្សា {academicYearRange}
        </div>
        <div style={{ fontFamily: SIEMREAP_FONT, fontSize: DOC_TYPOGRAPHY.titleSchool.screenPx, marginTop: 2 }}>
          សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម ខេត្តកំពង់ចាម
        </div>
      </div>

      <table
        className={`official-grid official-grid-compact new-module-print-table${showActionCol ? ' has-inline-action-col' : ''}`}
        style={{ width: '100%', tableLayout: 'fixed', background: 'transparent' }}
      >
        <colgroup>
          <col style={{ width: '3.5%' }} />
          <col style={{ width: '15.5%' }} />
          <col style={{ width: '25.5%' }} />
          <col style={{ width: '10%' }} />
          <col style={{ width: '10%' }} />
          <col style={{ width: '10%' }} />
          <col style={{ width: '9.5%' }} />
          <col style={{ width: '16%' }} />
          <InlineActionCol show={showActionCol} width={30} />
        </colgroup>
        <thead>
          <tr>
            <th rowSpan={2} style={thStyle}>ល.រ</th>
            <th rowSpan={2} style={thStyle}>គោត្តនាម-នាម</th>
            <th rowSpan={2} style={thStyle}>ឈ្មោះអាណាព្យាបាល</th>
            <th colSpan={4} style={thStyle}>ទីតាំង/អាសយដ្ឋានអាណាព្យាបាល</th>
            <th rowSpan={2} style={thStyle}>លេខទូរស័ព្ទ</th>
            <InlineActionTh show={showActionCol} rowSpan={2} width={30} />
          </tr>
          <tr>
            <th className="official-subth" style={thSubStyle}>ភូមិ</th>
            <th className="official-subth" style={thSubStyle}>ឃុំ/សង្កាត់</th>
            <th className="official-subth" style={thSubStyle}>ស្រុក/ខណ្ឌ</th>
            <th className="official-subth" style={thSubStyle}>រាជធានី/ខេត្ត</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, idx) => {
            const isEditing = canInline && activeEditingId === r.id;
            const rowPhoneOwner = resolveGuardianPhoneOwner(r);
            const rowSecondaryOwner = resolveSecondaryPhoneOwner(r);
            const rowThirdOwner = resolveThirdPhoneOwner(r);
            const inferredAbbot =
              r.guardianType === 'abbot' ||
              (Boolean(String(r.abbotName || '').trim()) &&
                !String(r.fatherName || '').trim() &&
                !String(r.motherName || '').trim());
            const startEdit = (focus = 'fatherName') => {
              if (!canInline || isEditing) return;
              setEditingRowId(r.id);
              setRowDraft({
                rowId: r.id,
                focus,
                values: {
                  name: r.name || '',
                  fatherName: r.fatherName || '',
                  motherName: r.motherName || '',
                  abbotName: r.abbotName || '',
                  fatherVillage: r.fatherVillage || (!inferredAbbot && !r.motherVillage ? r.guardianVillage || '' : ''),
                  fatherCommune: r.fatherCommune || (!inferredAbbot && !r.motherCommune ? r.guardianCommune || '' : ''),
                  fatherDistrict: r.fatherDistrict || (!inferredAbbot && !r.motherDistrict ? r.guardianDistrict || '' : ''),
                  fatherProvince: r.fatherProvince || (!inferredAbbot && !r.motherProvince ? r.guardianProvince || '' : ''),
                  motherVillage: r.motherVillage || '',
                  motherCommune: r.motherCommune || '',
                  motherDistrict: r.motherDistrict || '',
                  motherProvince: r.motherProvince || '',
                  templeVillage: r.templeVillage || (inferredAbbot ? r.guardianVillage || '' : ''),
                  templeCommune: r.templeCommune || (inferredAbbot ? r.guardianCommune || '' : ''),
                  templeDistrict: r.templeDistrict || (inferredAbbot ? r.guardianDistrict || '' : ''),
                  templeProvince: r.templeProvince || (inferredAbbot ? r.guardianProvince || '' : ''),
                  guardianVillage: r.guardianVillage || '',
                  guardianCommune: r.guardianCommune || '',
                  guardianDistrict: r.guardianDistrict || '',
                  guardianProvince: r.guardianProvince || '',
                  guardianPhone: r.guardianPhone || '',
                  guardianPhoneOwner: rowPhoneOwner,
                  secondaryPhone: r.secondaryPhone || '',
                  secondaryPhoneOwner: rowSecondaryOwner,
                  thirdPhone: r.thirdPhone || '',
                  thirdPhoneOwner: rowThirdOwner
                }
              });
            };
            const setVal = (field, val) =>
              setRowDraft((prev) => (prev ? { ...prev, values: { ...prev.values, [field]: val } } : prev));

            const renderSimpleCell = (field, displayText, align = 'center', colPx = 100) => {
              const fit = !isEditing ? getLandscapeCellAutoFitStyle(displayText, { colPx }) : undefined;
              return (
                <td style={{ ...tdStyle, ...(fit || {}), textAlign: align, padding: isEditing ? '2px 2px' : tdStyle.padding }}>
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

            const nameKey = normalizeStudentNameKey(r?.name);
            const isRemoved = Boolean(
              r.removedFromActive ||
                (activeMasterNameSet &&
                  activeMasterNameSet.size > 0 &&
                  nameKey &&
                  !activeMasterNameSet.has(nameKey))
            );

            const guardianNameEntries = getGuardianNameEntries(r);
            const addrEntriesByCol = ['Village', 'Commune', 'District', 'Province'].map((addrKey) =>
              getGuardianAddrFieldEntries(r, addrKey)
            );
            const phoneEntries = getGuardianPhoneEntries(r, fmt);

            const maxRowLines = Math.max(
              guardianNameEntries.length,
              phoneEntries.length,
              ...addrEntriesByCol.map((list) => list.length)
            );
            const hiddenExtraLines = Math.max(0, maxRowLines - 1);
            const hasMultiLines = hiddenExtraLines > 0;
            const isRowExpanded =
              isEditing || (expandAll ? !collapsedInAllIds[r.id] : Boolean(expandedRowIds[r.id]));

            const visibleGuardianNames = isRowExpanded ? guardianNameEntries : guardianNameEntries.slice(0, 1);
            const visiblePhoneEntries = isRowExpanded ? phoneEntries : phoneEntries.slice(0, 1);

            const longestGuardianLine = visibleGuardianNames.reduce(
              (best, item) => (item.text.length > best.length ? item.text : best),
              ''
            );
            const guardianListFit = !isEditing
              ? getLandscapeCellAutoFitStyle(longestGuardianLine, { colPx: hasMultiLines && !isExportingPdf ? 220 : 262 })
              : undefined;

            const longestPhoneLine = visiblePhoneEntries.reduce(
              (best, item) => (item.text.length > best.length ? item.text : best),
              ''
            );
            const phoneFit = !isEditing ? getLandscapeCellAutoFitStyle(longestPhoneLine, { colPx: 162 }) : undefined;

            return (
              <tr
                key={r.id}
                className={isRemoved && !isExportingPdf ? 'student-profile-removed-row' : undefined}
                onDoubleClick={
                  canInline && !isEditing
                    ? (e) => {
                        const td = e.target.closest ? e.target.closest('td') : null;
                        const colIdx = td ? Array.prototype.indexOf.call(td.parentNode.children, td) : 2;
                        const fields = [
                          'no',
                          'name',
                          'fatherName',
                          'guardianVillage',
                          'guardianCommune',
                          'guardianDistrict',
                          'guardianProvince',
                          'guardianPhone'
                        ];
                        const focus = fields[colIdx] && fields[colIdx] !== 'no' ? fields[colIdx] : 'fatherName';
                        startEdit(focus);
                      }
                    : undefined
                }
                title={
                  canInline && !isEditing
                    ? 'ចុចពីរដងដើម្បីកែព័ត៌មានអាណាព្យាបាល/ព្រះគ្រូចៅអធិការ (ឬចុចរូបខ្មៅដៃខាងស្ដាំ)'
                    : undefined
                }
                style={canInline && !isEditing ? { cursor: 'pointer' } : undefined}
              >
                <td style={{ ...tdStyle, textAlign: 'center', whiteSpace: 'nowrap' }}>{fmt(idx + 1)}</td>
                {renderSimpleCell('name', r.name, 'left', 158)}

                {/* Tagged List of Guardian Names: 1-line collapsed by default + chevron toggle for all 3 lines */}
                <td
                  style={{
                    ...tdStyle,
                    ...(guardianListFit || {}),
                    textAlign: 'left',
                    lineHeight: visibleGuardianNames.length > 1 && !isEditing ? 1.32 : tdStyle.lineHeight,
                    padding: isEditing ? '2px 3px' : tdStyle.padding
                  }}
                >
                  {isEditing && activeDraft ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
                        <span style={{ fontSize: 9.4, fontWeight: 800, color: '#0f766e', width: 28, flexShrink: 0 }}>(ឪ)</span>
                        <InlineCellInput
                          compact
                          align="left"
                          placeholder="ឈ្មោះឪពុក"
                          value={activeDraft.values.fatherName}
                          onChange={(v) => setVal('fatherName', v)}
                          onEnter={commitEdit}
                          onEscape={closeEdit}
                          autoFocus={activeDraft.focus === 'fatherName'}
                        />
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
                        <span style={{ fontSize: 9.4, fontWeight: 800, color: '#0f766e', width: 28, flexShrink: 0 }}>(ម)</span>
                        <InlineCellInput
                          compact
                          align="left"
                          placeholder="ឈ្មោះម្ដាយ"
                          value={activeDraft.values.motherName}
                          onChange={(v) => setVal('motherName', v)}
                          onEnter={commitEdit}
                          onEscape={closeEdit}
                        />
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
                        <span style={{ fontSize: 9.4, fontWeight: 800, color: '#b45309', width: 28, flexShrink: 0 }}>(វត្ត)</span>
                        <InlineCellInput
                          compact
                          align="left"
                          placeholder="ឈ្មោះព្រះគ្រូចៅអធិការ"
                          value={activeDraft.values.abbotName}
                          onChange={(v) => setVal('abbotName', v)}
                          onEnter={commitEdit}
                          onEscape={closeEdit}
                        />
                      </div>
                    </div>
                  ) : (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: isRowExpanded && visibleGuardianNames.length > 1 ? 'flex-start' : 'center',
                        justifyContent: 'space-between',
                        gap: 4
                      }}
                    >
                      <div style={{ minWidth: 0, flex: 1 }}>
                        {visibleGuardianNames.length > 0
                          ? visibleGuardianNames.map((entry) => (
                              <div key={entry.key} style={{ whiteSpace: 'nowrap' }}>
                                {entry.text}
                              </div>
                            ))
                          : ''}
                      </div>
                      {hasMultiLines && !isExportingPdf && (
                        <button
                          type="button"
                          className="no-print"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleRowExpand(r.id);
                          }}
                          onDoubleClick={(e) => e.stopPropagation()}
                          title={
                            isRowExpanded
                              ? 'បង្រួមមក ១ ជួរវិញ'
                              : `ចុចដើម្បីបង្ហាញទិន្នន័យទាំង ${fmt(maxRowLines)} ជួរ`
                          }
                          aria-label={isRowExpanded ? 'បង្រួមជួរ' : 'បង្ហាញទាំង ៣ ជួរ'}
                          aria-expanded={isRowExpanded}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 1,
                            height: 18,
                            padding: isRowExpanded ? '0 3px' : '0 4px',
                            borderRadius: 999,
                            border: `1px solid ${isRowExpanded ? '#0f766e' : '#93c5fd'}`,
                            background: isRowExpanded ? '#f0fdfa' : '#eff6ff',
                            color: isRowExpanded ? '#0f766e' : '#1d4ed8',
                            fontSize: 9.2,
                            fontWeight: 800,
                            fontFamily: 'inherit',
                            lineHeight: 1,
                            cursor: 'pointer',
                            flexShrink: 0,
                            whiteSpace: 'nowrap'
                          }}
                        >
                          {isRowExpanded ? (
                            <ChevronDown size={11} />
                          ) : (
                            <>
                              <ChevronRight size={11} />
                              <span>+{fmt(hiddenExtraLines)}</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  )}
                </td>

                {['Village', 'Commune', 'District', 'Province'].map((addrKey, addrIdx) => {
                  const colPx = addrIdx === 3 ? 95 : 100;
                  const entries = addrEntriesByCol[addrIdx];
                  const visibleEntries = isRowExpanded ? entries : entries.slice(0, 1);
                  const longestLine = visibleEntries.reduce((best, e) => (e.text.length > best.length ? e.text : best), '');
                  const addrFit = !isEditing ? getLandscapeCellAutoFitStyle(longestLine, { colPx }) : undefined;
                  const fKey = `father${addrKey}`;
                  const mKey = `mother${addrKey}`;
                  const tKey = `temple${addrKey}`;
                  const gKey = `guardian${addrKey}`;
                  return (
                    <td
                      key={addrKey}
                      style={{
                        ...tdStyle,
                        ...(addrFit || {}),
                        textAlign: visibleEntries.length > 1 && !isEditing ? 'left' : 'center',
                        lineHeight: visibleEntries.length > 1 && !isEditing ? 1.32 : tdStyle.lineHeight,
                        padding: isEditing ? '2px 2px' : tdStyle.padding
                      }}
                    >
                      {isEditing && activeDraft ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                            <span style={{ fontSize: 8.6, fontWeight: 800, color: '#0f766e', width: 22, flexShrink: 0, textAlign: 'left' }}>(ឪ)</span>
                            <InlineCellInput
                              compact
                              align="center"
                              placeholder="ឪពុក"
                              value={activeDraft.values[fKey]}
                              onChange={(v) => setVal(fKey, v)}
                              onEnter={commitEdit}
                              onEscape={closeEdit}
                              autoFocus={activeDraft.focus === gKey || activeDraft.focus === fKey}
                            />
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                            <span style={{ fontSize: 8.6, fontWeight: 800, color: '#0369a1', width: 22, flexShrink: 0, textAlign: 'left' }}>(ម)</span>
                            <InlineCellInput
                              compact
                              align="center"
                              placeholder="ម្ដាយ"
                              value={activeDraft.values[mKey]}
                              onChange={(v) => setVal(mKey, v)}
                              onEnter={commitEdit}
                              onEscape={closeEdit}
                            />
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                            <span style={{ fontSize: 8.6, fontWeight: 800, color: '#b45309', width: 22, flexShrink: 0, textAlign: 'left' }}>(វត្ត)</span>
                            <InlineCellInput
                              compact
                              align="center"
                              placeholder="វត្ត"
                              value={activeDraft.values[tKey]}
                              onChange={(v) => setVal(tKey, v)}
                              onEnter={commitEdit}
                              onEscape={closeEdit}
                            />
                          </div>
                        </div>
                      ) : visibleEntries.length > 0 ? (
                        visibleEntries.map((entry) => (
                          <div key={entry.key} style={{ whiteSpace: 'nowrap' }}>
                            {entry.text}
                          </div>
                        ))
                      ) : (
                        ''
                      )}
                    </td>
                  );
                })}

                {/* Tagged List of 2 Direct Phone Inputs: (ឪ/ម) & (វត្ត) + 1-click tag toggle */}
                <td
                  style={{
                    ...tdStyle,
                    ...(phoneFit || {}),
                    textAlign: 'center',
                    whiteSpace: 'nowrap',
                    lineHeight: visiblePhoneEntries.length > 1 && !isEditing ? 1.32 : tdStyle.lineHeight,
                    padding: isEditing ? '2px 2px' : tdStyle.padding
                  }}
                >
                  {isEditing && activeDraft ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setVal(
                              'guardianPhoneOwner',
                              activeDraft.values.guardianPhoneOwner === 'abbot' ? 'parents' : 'abbot'
                            );
                          }}
                          title="ចុចប្ដូរម្ចាស់លេខទី ១៖ (ឪ/ម) ឬ (វត្ត)"
                          style={{
                            border: `1px solid ${activeDraft.values.guardianPhoneOwner === 'abbot' ? '#b45309' : '#0f766e'}`,
                            background: activeDraft.values.guardianPhoneOwner === 'abbot' ? '#fffbeb' : '#f0fdfa',
                            color: activeDraft.values.guardianPhoneOwner === 'abbot' ? '#b45309' : '#0f766e',
                            borderRadius: 4,
                            padding: '1px 3px',
                            fontSize: 9.2,
                            fontWeight: 700,
                            fontFamily: 'inherit',
                            cursor: 'pointer',
                            whiteSpace: 'nowrap',
                            width: 34,
                            flexShrink: 0
                          }}
                        >
                          {activeDraft.values.guardianPhoneOwner === 'abbot' ? '(វត្ត)' : '(ឪ/ម)'}
                        </button>
                        <InlineCellInput
                          compact
                          align="center"
                          placeholder={activeDraft.values.guardianPhoneOwner === 'abbot' ? 'លេខវត្ត...' : 'លេខឪ/ម...'}
                          value={activeDraft.values.guardianPhone}
                          onChange={(v) => setVal('guardianPhone', v)}
                          onEnter={commitEdit}
                          onEscape={closeEdit}
                          autoFocus={activeDraft.focus === 'guardianPhone'}
                        />
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setVal(
                              'secondaryPhoneOwner',
                              activeDraft.values.secondaryPhoneOwner === 'abbot' ? 'parents' : 'abbot'
                            );
                          }}
                          title="ចុចប្ដូរម្ចាស់លេខទី ២៖ (ឪ/ម) ឬ (វត្ត)"
                          style={{
                            border: `1px solid ${activeDraft.values.secondaryPhoneOwner === 'abbot' ? '#b45309' : '#0f766e'}`,
                            background: activeDraft.values.secondaryPhoneOwner === 'abbot' ? '#fffbeb' : '#f0fdfa',
                            color: activeDraft.values.secondaryPhoneOwner === 'abbot' ? '#b45309' : '#0f766e',
                            borderRadius: 4,
                            padding: '1px 3px',
                            fontSize: 9.2,
                            fontWeight: 700,
                            fontFamily: 'inherit',
                            cursor: 'pointer',
                            whiteSpace: 'nowrap',
                            width: 34,
                            flexShrink: 0
                          }}
                        >
                          {activeDraft.values.secondaryPhoneOwner === 'abbot' ? '(វត្ត)' : '(ឪ/ម)'}
                        </button>
                        <InlineCellInput
                          compact
                          align="center"
                          placeholder={activeDraft.values.secondaryPhoneOwner === 'abbot' ? 'លេខវត្ត...' : 'លេខឪ/ម...'}
                          value={activeDraft.values.secondaryPhone}
                          onChange={(v) => setVal('secondaryPhone', v)}
                          onEnter={commitEdit}
                          onEscape={closeEdit}
                          autoFocus={activeDraft.focus === 'secondaryPhone'}
                        />
                      </div>
                    </div>
                  ) : visiblePhoneEntries.length > 0 ? (
                    visiblePhoneEntries.map((entry) => (
                      <div key={entry.which}>
                        {canEdit && !isExportingPdf && onQuickTogglePhoneOwner ? (
                          <>
                            <span
                              role="button"
                              tabIndex={0}
                              onClick={(e) => {
                                e.stopPropagation();
                                onQuickTogglePhoneOwner(r.id, entry.which);
                              }}
                              onDoubleClick={(e) => e.stopPropagation()}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  onQuickTogglePhoneOwner(r.id, entry.which);
                                }
                              }}
                              title="ចុច ១ ដងដើម្បីប្ដូរស្លាក (ឪ/ម) ⇄ (វត្ត)"
                              style={{ cursor: 'pointer' }}
                            >
                              {entry.tag}
                            </span>{' '}
                            {entry.phoneFmt}
                          </>
                        ) : (
                          entry.text
                        )}
                      </div>
                    ))
                  ) : (
                    ''
                  )}
                </td>

                {showActionCol && (
                  <td
                    className="no-print"
                    onClick={(e) => e.stopPropagation()}
                    onDoubleClick={(e) => e.stopPropagation()}
                    style={{
                      border: '1px solid #cbd5e1',
                      textAlign: 'center',
                      verticalAlign: 'middle',
                      padding: 1,
                      background: isEditing ? '#f0fdf4' : '#ffffff'
                    }}
                  >
                    {isEditing ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          commitEdit();
                        }}
                        style={{
                          background: '#15803d',
                          color: '#ffffff',
                          border: 'none',
                          fontSize: 10,
                          fontWeight: 700,
                          padding: '2px 4px',
                          borderRadius: 4,
                          cursor: 'pointer',
                          lineHeight: 1.3,
                          whiteSpace: 'nowrap',
                          fontFamily: 'inherit'
                        }}
                        title="រក្សាទុកជួរនេះ (Enter)"
                      >
                        រួច
                      </button>
                    ) : onOpenEditDrawer ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenEditDrawer(r);
                        }}
                        style={{
                          background: 'transparent',
                          color: '#334155',
                          border: 'none',
                          padding: 2,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center'
                        }}
                        title="បើកផ្ទាំងកែព័ត៌មានអាណាព្យាបាល/ព្រះគ្រូចៅអធិការ"
                      >
                        <Edit3 size={12.5} />
                      </button>
                    ) : null}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>

      <div
        className="signature-block avoid-break"
        style={{
          marginTop: 10,
          fontFamily: SIEMREAP_FONT,
          fontSize: DOC_TYPOGRAPHY.signatureDate.screenPx,
          display: 'flex',
          flexDirection: 'column',
          gap: 3
        }}
      >
        <div>
          សរុបសមណសិស្ស{gradeLabel}៖ <strong>{fmt(rows.length)} អង្គ/នាក់</strong> (មានឈ្មោះឪពុកម្ដាយ{' '}
          <strong>{fmt(hasParentsCount)}</strong> • មានឈ្មោះព្រះគ្រូចៅអធិការ <strong>{fmt(hasAbbotCount)}</strong>)
        </div>
        <div style={{ fontSize: Math.max(9.5, (DOC_TYPOGRAPHY.signatureDate.screenPx || 11) - 1), color: '#1e293b' }}>
          {GUARDIAN_PHONE_LEGEND}
        </div>
      </div>
    </div>
  );
}

function MobileScaledRow({ designWidth = 630, children }) {
  const outerRef = useRef(null);
  const innerRef = useRef(null);
  const [availW, setAvailW] = useState(() =>
    typeof window !== 'undefined' ? Math.max(260, (window.innerWidth || 390) - 52) : 340
  );
  const [contentH, setContentH] = useState(54);

  useEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer) return undefined;

    const measure = () => {
      const w = outer.clientWidth;
      if (w > 80) setAvailW(w);
      if (inner) {
        const h = inner.scrollHeight || inner.offsetHeight;
        if (h > 0) setContentH(h);
      }
    };
    measure();

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }

    const ro = new ResizeObserver(measure);
    ro.observe(outer);
    if (inner) ro.observe(inner);
    return () => ro.disconnect();
  }, []);

  const scale = Math.min(1, availW / designWidth);
  const scaledH = Math.max(30, Math.ceil(contentH * scale));

  return (
    <div
      ref={outerRef}
      style={{
        width: '100%',
        height: scaledH,
        overflow: 'hidden',
        position: 'relative'
      }}
    >
      <div
        ref={innerRef}
        style={{
          width: designWidth,
          transformOrigin: 'top left',
          transform: scale < 0.99 ? `scale(${scale})` : 'none'
        }}
      >
        {children}
      </div>
    </div>
  );
}

function MobileScaledTableFrame({ designWidth = 585, children }) {
  const outerRef = useRef(null);
  const innerRef = useRef(null);
  const [availW, setAvailW] = useState(() =>
    typeof window !== 'undefined' ? Math.max(260, (window.innerWidth || 390) - 52) : 340
  );
  const [contentH, setContentH] = useState(420);

  useEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer) return undefined;

    const measure = () => {
      const w = outer.clientWidth;
      if (w > 80) setAvailW(w);
      if (inner) {
        const h = inner.scrollHeight || inner.offsetHeight;
        if (h > 0) setContentH(h);
      }
    };
    measure();

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }

    const ro = new ResizeObserver(measure);
    ro.observe(outer);
    if (inner) ro.observe(inner);
    return () => ro.disconnect();
  }, []);

  const scale = Math.min(1, availW / designWidth);
  const scaledH = Math.max(120, Math.ceil(contentH * scale));

  return (
    <div
      ref={outerRef}
      style={{
        width: '100%',
        maxHeight: '64vh',
        overflowY: 'auto',
        overflowX: 'hidden',
        WebkitOverflowScrolling: 'touch',
        border: '1px solid #cbd5e1',
        borderRadius: 12,
        background: '#ffffff'
      }}
    >
      <div style={{ width: '100%', height: scaledH, position: 'relative', overflow: 'hidden' }}>
        <div
          ref={innerRef}
          style={{
            width: designWidth,
            transformOrigin: 'top left',
            transform: scale < 0.99 ? `scale(${scale})` : 'none'
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

const inputStyle = { width: '100%', height: 36, padding: '0 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13, fontFamily: 'inherit', boxSizing: 'border-box', background: '#ffffff', color: '#0f172a' };
const labelStyle = { display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 4 };

export default function StudentHistoryView({
  activeYear = '2026',
  adminReports = {},
  studentMaster = [],
  useKhmerNumerals = true,
  isMobile = false,
  mobilePreviewA4 = false,
  onToggleMobilePreviewA4 = null,
  canEdit = true,
  canDownloadPdf = true,
  canExportOffice = true,
  onPrint,
  onUpdateAdminReport,
  onSyncScannedToMaster = null,
  initialTabRequest = null,
  onBackToMain
}) {
  const [mainTab, setMainTab] = useState(
    initialTabRequest?.tab && ['profiles', 'enroll', 'scan', 'stats', 'school_history'].includes(initialTabRequest.tab)
      ? initialTabRequest.tab
      : 'profiles'
  ); // 'profiles' | 'enroll' | 'scan' | 'stats' | 'school_history'
  const [lastTabReqSeq, setLastTabReqSeq] = useState(initialTabRequest?.seq || 0);
  if (initialTabRequest?.seq && initialTabRequest.seq !== lastTabReqSeq) {
    setLastTabReqSeq(initialTabRequest.seq);
    if (['profiles', 'enroll', 'scan', 'stats', 'school_history'].includes(initialTabRequest.tab)) {
      setMainTab(initialTabRequest.tab);
    }
  }
  const [gradeTab, setGradeTab] = useState('k'); // 'k' | 'g1' | 'g2' | 'g3'
  const [profileSheetMode, setProfileSheetMode] = useState('student'); // 'student' | 'guardian' (right paper bookmark!)
  const [expandAllGuardians, setExpandAllGuardians] = useState(false); // Default compact 1-line guardian table; toggle for full 3-line view all
  const [enrollStatusFilter, setEnrollStatusFilter] = useState('all'); // 'all' | 'missing_personal' | 'missing_guardian' | 'unpaid' | 'paid' | 'complete'
  const [enrollSubFilter, setEnrollSubFilter] = useState('all'); // 'all' | 'photo' | 'dob' | 'birthplace' | 'name' | 'guardian_name' | 'parent_phone' | 'abbot_phone'
  const [enrollGradeScope, setEnrollGradeScope] = useState('all'); // 'all' | 'k' | 'g1' | 'g2' | 'g3'
  const [selectedEnrollKey, setSelectedEnrollKey] = useState(''); // '' = blank form, or `${gradeKey}:${rowId}`
  const [enrollPreviewMode, setEnrollPreviewMode] = useState('a4'); // 'a4' | 'docs'
  const [mobileBlankFormOpen, setMobileBlankFormOpen] = useState(false); // Mobile /m: open blank A4 form ONLY when user clicks «ក្រដាសទទេ»

  useEffect(() => {
    if (mainTab !== 'enroll') setMobileBlankFormOpen(false);
  }, [mainTab]);
  const [selectedStatsPaper, setSelectedStatsPaper] = useState('summary'); // 'summary' | bucket id
  const [scanQueue, setScanQueue] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'ថ្មី' | 'ចាស់'
  const [rowModal, setRowModal] = useState(null);
  const [drawerTab, setDrawerTab] = useState('personal'); // 'personal' | 'guardian' | 'monastic'
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [isEditingHistory, setIsEditingHistory] = useState(false);
  const [activeHistorySection, setActiveHistorySection] = useState(null);
  const [historyEditDraft, setHistoryEditDraft] = useState(null);
  const [historyBaselineJson, setHistoryBaselineJson] = useState('');
  const [headerHeight, setHeaderHeight] = useState(() => (isMobile ? 68 : 76));
  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window !== 'undefined' ? (document.documentElement?.clientWidth || window.innerWidth) : 1440
  );
  const fileInputRef = useRef(null);
  const toastRef = useRef(null);
  const lastPublishedDirSigRef = useRef('');

  // Online Student Enrollment Link Modal & Auto-ID Plan Modal State (PC + Mobile /pm)
  const [enrollModalOpen, setEnrollModalOpen] = useState(false);
  const [enrollCfg, setEnrollCfg] = useState({ isOpen: true, pinCode: '', enrollFormTemplate: null });
  const [enrollTemplateDraft, setEnrollTemplateDraft] = useState(null);
  const [enrollPinDraft, setEnrollPinDraft] = useState('');
  const [savingEnrollCfg, setSavingEnrollCfg] = useState(false);
  const [copiedEnrollLink, setCopiedEnrollLink] = useState(false);
  const [checkingEnrollOnline, setCheckingEnrollOnline] = useState(false);
  const [autoIdModalOpen, setAutoIdModalOpen] = useState(false);
  const [photoGalleryOpen, setPhotoGalleryOpen] = useState(false);
  const [singlePhotoStudent, setSinglePhotoStudent] = useState(null);
  const [drawerPhotoBusy, setDrawerPhotoBusy] = useState(false);
  const [drawerCropOpen, setDrawerCropOpen] = useState(false);
  const [drawerDocBusySlot, setDrawerDocBusySlot] = useState(null); // null | 'enrollForm' | 'birthCert'
  const [docLightbox, setDocLightbox] = useState(null); // { url, title, studentName } | null
  const drawerPhotoUploadRef = useRef(null);
  const drawerPhotoCameraRef = useRef(null);
  const drawerEnrollDocCameraRef = useRef(null);
  const drawerBirthCertCameraRef = useRef(null);
  const lastEnrollPaperTapRef = useRef(0);

  const publicEnrollUrl = useMemo(() => buildPublicStudentEnrollUrl(activeYear), [activeYear]);
  const isLocalhostOrigin =
    typeof window !== 'undefined' && /^(localhost|127\.0\.0\.1)$/i.test(window.location?.hostname || '');

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onResize = () =>
      setViewportWidth(document.documentElement?.clientWidth || window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const headerEl = document.querySelector('.monastic-app > header');
    if (!headerEl) return undefined;
    const syncH = () => {
      const h = Math.round(headerEl.getBoundingClientRect().height);
      if (h > 30) setHeaderHeight((prev) => (prev !== h ? h : prev));
    };
    syncH();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(syncH);
      ro.observe(headerEl);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', syncH);
    return () => window.removeEventListener('resize', syncH);
  }, [isMobile]);

  const showToast = useCallback((msg) => {
    setToastMsg(msg);
    if (toastRef.current) clearTimeout(toastRef.current);
    toastRef.current = setTimeout(() => setToastMsg(''), 3200);
  }, []);

  // Load Online Student Enroll Link open/closed status
  useEffect(() => {
    let alive = true;
    fetchStudentEnrollConfig(activeYear).then((cfg) => {
      if (!alive || !cfg) return;
      setEnrollCfg({
        isOpen: cfg.isOpen !== false,
        pinCode: cfg.pinCode || '',
        enrollFormTemplate: cfg.enrollFormTemplate || null
      });
      setEnrollPinDraft(cfg.pinCode || '');
    });
    return () => {
      alive = false;
    };
  }, [activeYear]);

  // Real-time notification toast when a student submits online enrollment (New or Returning)
  useEffect(() => {
    const onImported = (ev) => {
      const d = ev?.detail || {};
      const evYear = String(d.year || '').replace(/[^0-9]/g, '');
      const curYear = String(activeYear || '2026').replace(/[^0-9]/g, '');
      if (evYear && curYear && evYear !== curYear) return;
      const msg =
        d.enrollmentType === 'returning'
          ? `សិស្សចាស់ ${d.name || ''} (${d.studentId ? `ID: ${d.studentId}` : 'រក្សា ID ដើម'}) បានបញ្ជាក់បន្តការសិក្សា Online!`
          : d.count > 1
            ? `ទទួលពាក្យសិស្សថ្មី Online ${toKhmerDigits(d.count)} អង្គ (ចូលបញ្ជីរងចាំ Test ស្វ័យប្រវត្តិ!)`
            : `ទទួលពាក្យសិស្សថ្មី Online៖ ${d.name || 'សិស្សថ្មី'} (ចូលបញ្ជីរងចាំ Test ស្វ័យប្រវត្តិ!)`;
      showToast(msg);
    };
    window.addEventListener('student-online-enroll-imported', onImported);
    return () => window.removeEventListener('student-online-enroll-imported', onImported);
  }, [activeYear, showToast]);

  const yNum = parseInt(String(activeYear || '2026'), 10) || 2026;
  const fmtNum = useCallback(
    (n) => (useKhmerNumerals ? toKhmerDigits(n) : String(n)),
    [useKhmerNumerals]
  );
  const academicYearRange = `${fmtNum(yNum)}-${fmtNum(yNum + 1)}`;

  const storageKey = getStudentHistoryStorageKey(activeYear);
  const rawSaved = adminReports?.[storageKey] || null;

  const gradesData = useMemo(() => {
    const def = String(yNum) === '2026' ? INITIAL_STUDENT_PROFILES_2026 : { k: [], g1: [], g2: [], g3: [] };
    return {
      k: Array.isArray(rawSaved?.k) ? rawSaved.k : def.k,
      g1: Array.isArray(rawSaved?.g1) ? rawSaved.g1 : def.g1,
      g2: Array.isArray(rawSaved?.g2) ? rawSaved.g2 : def.g2,
      g3: Array.isArray(rawSaved?.g3) ? rawSaved.g3 : def.g3
    };
  }, [rawSaved, yNum]);

  const schoolHistoryModel = useMemo(
    () => buildSchoolHistoryModel({ year: activeYear, adminReports, studentMaster, useKhmerNumerals }),
    [activeYear, adminReports, studentMaster, useKhmerNumerals]
  );

  const liveSchoolHistoryModel = useMemo(() => {
    if (!isEditingHistory || !historyEditDraft) return schoolHistoryModel;
    const liveReports = {
      ...(adminReports || {}),
      [SCHOOL_HISTORY_STORAGE_KEY]: serializeHistoryDraft(historyEditDraft, schoolHistoryModel.rawSaved)
    };
    return buildSchoolHistoryModel({ year: activeYear, adminReports: liveReports, studentMaster, useKhmerNumerals });
  }, [isEditingHistory, historyEditDraft, schoolHistoryModel, adminReports, activeYear, studentMaster, useKhmerNumerals]);

  const hasHistoryUnsavedChanges = useMemo(() => {
    if (!isEditingHistory || !historyEditDraft || !historyBaselineJson) return false;
    return JSON.stringify(historyEditDraft) !== historyBaselineJson;
  }, [isEditingHistory, historyEditDraft, historyBaselineJson]);

  const handleOpenHistoryEditor = useCallback(() => {
    const fresh = makeHistoryDraftFromModel(schoolHistoryModel);
    setHistoryEditDraft(fresh);
    setHistoryBaselineJson(JSON.stringify(fresh));
    setIsEditingHistory(true);
    setActiveHistorySection(null);
  }, [schoolHistoryModel]);

  const handleCloseHistoryEditor = useCallback((silent = false) => {
    if (!silent && hasHistoryUnsavedChanges) {
      if (!window.confirm('បងមានការកែប្រែប្រវត្តិសាលាដែលមិនទាន់បានរក្សាទុក។ តើបងពិតជាចង់បិទ និងបោះបង់ការកែប្រែនេះមែនទេ?')) {
        return;
      }
    }
    setIsEditingHistory(false);
    setActiveHistorySection(null);
    setHistoryEditDraft(null);
    setHistoryBaselineJson('');
  }, [hasHistoryUnsavedChanges]);

  const handleSelectHistorySection = useCallback((sectionId) => {
    if (!historyEditDraft) {
      const fresh = makeHistoryDraftFromModel(schoolHistoryModel);
      setHistoryEditDraft(fresh);
      setHistoryBaselineJson(JSON.stringify(fresh));
    }
    setIsEditingHistory(true);
    setActiveHistorySection(sectionId);
  }, [historyEditDraft, schoolHistoryModel]);

  const handleSaveHistoryEditor = (e) => {
    if (e?.preventDefault) e.preventDefault();
    if (!historyEditDraft || typeof onUpdateAdminReport !== 'function') return;
    onUpdateAdminReport(
      SCHOOL_HISTORY_STORAGE_KEY,
      serializeHistoryDraft(historyEditDraft, schoolHistoryModel.rawSaved)
    );
    setActiveHistorySection(null);
    setHistoryEditDraft(null);
    setHistoryBaselineJson('');
    showToast('បានរក្សាទុកប្រវត្តិសាលារួចរាល់!');
  };

  const totalAllGrades = gradesData.k.length + gradesData.g1.length + gradesData.g2.length + gradesData.g3.length;
  const pendingScanCount = scanQueue.filter((it) => !it.saved).length;
  const isProfilesTab = mainTab === 'profiles';
  const isEnrollTab = mainTab === 'enroll';
  const isGuardianSheet = isProfilesTab && profileSheetMode === 'guardian';
  const isScanTab = mainTab === 'scan';
  const isStatsTab = mainTab === 'stats';
  const isSchoolHistoryTab = mainTab === 'school_history';

  const overallStats = useMemo(
    () =>
      buildStudentOverallStats({
        activeYear,
        gradesData,
        adminReports,
        studentMaster
      }),
    [activeYear, gradesData, adminReports, studentMaster]
  );

  const comparisonYearInfo = useMemo(
    () => listAvailableComparisonYears({ activeYear, adminReports }),
    [activeYear, adminReports]
  );
  const [compareYearA, setCompareYearA] = useState(() => comparisonYearInfo.defaultYearA);
  const [compareYearB, setCompareYearB] = useState(() => comparisonYearInfo.defaultYearB);

  useEffect(() => {
    setCompareYearA(comparisonYearInfo.defaultYearA);
    setCompareYearB(comparisonYearInfo.defaultYearB);
  }, [activeYear, comparisonYearInfo.defaultYearA, comparisonYearInfo.defaultYearB]);

  const yearComparisonData = useMemo(
    () =>
      buildStudentYearComparison({
        yearA: compareYearA,
        yearB: compareYearB,
        activeYear,
        gradesData,
        adminReports,
        studentMaster
      }),
    [compareYearA, compareYearB, activeYear, gradesData, adminReports, studentMaster]
  );
  const isNewYear = yNum > 2026;
  const canDockRightProfileBookmark = !isMobile && viewportWidth >= 1320;
  const profileDesktopScale =
    canDockRightProfileBookmark && !rowModal && viewportWidth < 1740 ? 0.84 : undefined;

  const activeStatsPaperMeta = useMemo(
    () => getStatsPaperMeta(selectedStatsPaper, overallStats, useKhmerNumerals),
    [selectedStatsPaper, overallStats, useKhmerNumerals]
  );

  const savedEnrollFormTemplate = useMemo(
    () => resolveEnrollFormTemplate(rawSaved?.enrollFormTemplate || enrollCfg?.enrollFormTemplate || null),
    [rawSaved?.enrollFormTemplate, enrollCfg?.enrollFormTemplate]
  );

  const liveEnrollFormTemplate = useMemo(
    () => (enrollTemplateDraft ? resolveEnrollFormTemplate(enrollTemplateDraft) : savedEnrollFormTemplate),
    [enrollTemplateDraft, savedEnrollFormTemplate]
  );

  useEffect(() => {
    setSelectedStatsPaper('summary');
    setEnrollTemplateDraft(null);
  }, [activeYear]);

  useEffect(() => {
    if (mainTab !== 'enroll') setEnrollTemplateDraft(null);
  }, [mainTab]);

  const activeHistorySecObj = useMemo(
    () => HISTORY_EDIT_SECTIONS.find((s) => s.id === activeHistorySection) || null,
    [activeHistorySection]
  );

  const pcDockedLayout = useMemo(
    () =>
      computePcDockedLayout({
        isMobile,
        enabled: Boolean(
          canEdit &&
            !isExportingPdf &&
            ((isSchoolHistoryTab && isEditingHistory && activeHistorySection) ||
              ((isProfilesTab || isEnrollTab || isStatsTab) && rowModal) ||
              (isEnrollTab && enrollTemplateDraft))
        ),
        isWide: Boolean(isSchoolHistoryTab && activeHistorySecObj?.wide),
        viewportWidth
      }),
    [isMobile, canEdit, isSchoolHistoryTab, isEditingHistory, activeHistorySection, activeHistorySecObj, isProfilesTab, isEnrollTab, isStatsTab, rowModal, enrollTemplateDraft, viewportWidth, isExportingPdf]
  );
  const activeRows = useMemo(
    () => (gradesData[gradeTab] || []),
    [gradesData, gradeTab]
  );
  const activeGradeLabel = GRADE_TABS.find((t) => t.id === gradeTab)?.label || '';

  const photoGalleryClassTabs = useMemo(
    () =>
      GRADE_TABS.map((gt) => ({
        id: gt.id,
        label: gt.label,
        short: gt.short,
        students: (gradesData[gt.id] || []).map((r) => ({ ...r, __gradeKey: gt.id }))
      })),
    [gradesData]
  );

  const filteredRows = useMemo(() => {
    const byStatus = activeRows.filter((r) => statusFilter === 'all' || r.status === statusFilter);
    return filterAndRankKhmerSearch(byStatus, searchQuery, (r) => [
      r.name,
      r.studentId,
      r.fatherName,
      r.motherName,
      r.abbotName,
      r.village,
      r.commune,
      r.province,
      r.guardianVillage,
      r.guardianCommune,
      r.guardianDistrict,
      r.guardianProvince,
      r.fatherVillage,
      r.motherVillage,
      r.templeVillage,
      r.templeCommune,
      r.templeDistrict,
      r.templeProvince,
      r.guardianPhone,
      r.secondaryPhone,
      r.thirdPhone
    ]);
  }, [activeRows, searchQuery, statusFilter]);

  const commitGrades = useCallback(
    (nextGrades, msg) => {
      if (typeof onUpdateAdminReport !== 'function') return;
      onUpdateAdminReport(storageKey, {
        ...(rawSaved || {}),
        id: `admin-${storageKey}`,
        studentProfilesV1: true,
        seededStudentIds2026: true,
        seededStudentIds2026GapFillV2: true,
        seededStudentIds2026CompleteV3: true,
        ...nextGrades
      });
      publishReturningStudentDirectory(activeYear, nextGrades).catch(() => {});
      if (msg) showToast(msg);
    },
    [onUpdateAdminReport, storageKey, rawSaved, activeYear, showToast]
  );

  const allGradeEnrollRows = useMemo(() => {
    const out = [];
    GRADE_TABS.forEach((gt) => {
      (gradesData[gt.id] || []).forEach((r) => {
        out.push({
          ...r,
          __gradeKey: gt.id,
          __gradeLabel: gt.label,
          __enrollKey: `${gt.id}:${r.id}`,
          __checklist: evaluateStudentEnrollChecklist(r)
        });
      });
    });
    return out;
  }, [gradesData]);

  const enrollStats = useMemo(() => {
    const scoped =
      enrollGradeScope === 'all'
        ? allGradeEnrollRows
        : allGradeEnrollRows.filter((r) => r.__gradeKey === enrollGradeScope);
    let paid = 0;
    let unpaid = 0;
    let missingPersonal = 0;
    let missingGuardian = 0;
    let complete = 0;
    let missPhoto = 0;
    let missDob = 0;
    let missBirthplace = 0;
    let missName = 0;
    let missGuardianName = 0;
    let missParentPhone = 0;
    let missAbbotPhone = 0;
    scoped.forEach((r) => {
      const c = r.__checklist;
      if (c.paidDone) paid += 1;
      else unpaid += 1;
      if (!c.personalDone) {
        missingPersonal += 1;
        const pKeys = c.personalMissingKeys || [];
        if (pKeys.includes('photo')) missPhoto += 1;
        if (pKeys.includes('dob')) missDob += 1;
        if (pKeys.includes('birthplace')) missBirthplace += 1;
        if (pKeys.includes('name')) missName += 1;
      }
      if (!c.guardianDone) {
        missingGuardian += 1;
        const gKeys = c.guardianMissingKeys || [];
        if (gKeys.includes('guardian_name')) missGuardianName += 1;
        if (gKeys.includes('parent_phone')) missParentPhone += 1;
        if (gKeys.includes('abbot_phone')) missAbbotPhone += 1;
      }
      if (c.allDone) complete += 1;
    });
    return {
      total: scoped.length,
      paid,
      unpaid,
      missingPersonal,
      missingGuardian,
      complete,
      missPhoto,
      missDob,
      missBirthplace,
      missName,
      missGuardianName,
      missParentPhone,
      missAbbotPhone
    };
  }, [allGradeEnrollRows, enrollGradeScope]);

  const filteredEnrollRows = useMemo(() => {
    const byStatus = allGradeEnrollRows.filter((r) => {
      if (enrollGradeScope !== 'all' && r.__gradeKey !== enrollGradeScope) return false;
      const c = r.__checklist;
      if (enrollStatusFilter === 'missing_personal') {
        if (c.personalDone) return false;
        if (enrollSubFilter !== 'all' && !(c.personalMissingKeys || []).includes(enrollSubFilter)) return false;
      }
      if (enrollStatusFilter === 'missing_guardian') {
        if (c.guardianDone) return false;
        if (enrollSubFilter !== 'all' && !(c.guardianMissingKeys || []).includes(enrollSubFilter)) return false;
      }
      if (enrollStatusFilter === 'unpaid' && c.paidDone) return false;
      if (enrollStatusFilter === 'paid' && !c.paidDone) return false;
      if (enrollStatusFilter === 'complete' && !c.allDone) return false;
      return true;
    });
    return filterAndRankKhmerSearch(byStatus, searchQuery, (r) => [
      r.name,
      r.studentId,
      r.__gradeLabel,
      r.guardianPhone
    ]);
  }, [allGradeEnrollRows, enrollGradeScope, enrollStatusFilter, enrollSubFilter, searchQuery]);

  const selectedEnrollStudent = useMemo(() => {
    if (!selectedEnrollKey) return null;
    return allGradeEnrollRows.find((r) => r.__enrollKey === selectedEnrollKey) || null;
  }, [allGradeEnrollRows, selectedEnrollKey]);

  const handleToggleStudentEnrollPaid = useCallback(
    (gKey, rowId) => {
      if (!canEdit || !gKey || !rowId) return;
      let nextPaidState = false;
      let studentName = '';
      const list = (gradesData[gKey] || []).map((r) => {
        if (r.id !== rowId) return r;
        nextPaidState = !Boolean(r.enrollFeePaid);
        studentName = r.name || '';
        return {
          ...r,
          enrollFeePaid: nextPaidState,
          enrollFeeAmount: nextPaidState ? Number(r.enrollFeeAmount) || DEFAULT_ENROLL_FEE_KHR : 0,
          enrollFeePaidAt: nextPaidState ? new Date().toISOString() : ''
        };
      });
      const nextGrades = { ...gradesData, [gKey]: list };
      commitGrades(
        nextGrades,
        nextPaidState
          ? `បានធីក «បង់លុយរួច» ជូន ${studentName} (Sync ទៅ Link ភ្លាម!)`
          : `បានដកធីកបង់លុយរបស់ ${studentName}`
      );
    },
    [canEdit, gradesData, commitGrades]
  );

  // Delete a student row in New Academic Years (> 2026) — also dismisses & deletes cloud online submission so it never resurrects!
  const handleDeleteNewYearStudent = useCallback(
    (row, overrideGradeKey = null) => {
      if (!canEdit || !isNewYear || !row || typeof onUpdateAdminReport !== 'function') return;
      const gKey = overrideGradeKey || row.__gradeKey || gradeTab;
      if (!window.confirm(`តើបងពិតជាចង់លុប «${row.name || 'សមណសិស្សនេះ'}» ចេញពីបញ្ជីឆ្នាំ ${fmtNum(yNum)} មែនទេ?`)) {
        return;
      }
      const nextList = (gradesData[gKey] || []).filter((x) => x.id !== row.id);
      const nextGrades = { ...gradesData, [gKey]: nextList };
      const subIdsToRemove = Array.from(
        new Set(
          [
            row.onlineSubmissionId,
            row.lastReturningSubId,
            ...(Array.isArray(row.mergedOnlineSubIds) ? row.mergedOnlineSubIds : [])
          ].filter(Boolean)
        )
      );
      const nextDismissed = Array.from(
        new Set([...(Array.isArray(rawSaved?.dismissedEnrollIds) ? rawSaved.dismissedEnrollIds : []), ...subIdsToRemove])
      );
      subIdsToRemove.forEach((sid) => {
        deleteOnlineStudentEnrollment(sid).catch(() => {});
      });
      onUpdateAdminReport(storageKey, {
        ...(rawSaved || {}),
        id: `admin-${storageKey}`,
        studentProfilesV1: true,
        seededStudentIds2026: true,
        seededStudentIds2026GapFillV2: true,
        seededStudentIds2026CompleteV3: true,
        dismissedEnrollIds: nextDismissed,
        ...nextGrades
      });
      publishReturningStudentDirectory(activeYear, nextGrades).catch(() => {});
      if (selectedEnrollKey === `${gKey}:${row.id}`) {
        setSelectedEnrollKey('');
      }
      if (rowModal?.form?.id === row.id) {
        setRowModal(null);
      }
      showToast(`បានលុប «${row.name || ''}» ចេញពីបញ្ជីឆ្នាំ ${fmtNum(yNum)} រួចរាល់`);
    },
    [canEdit, isNewYear, gradeTab, fmtNum, yNum, gradesData, rawSaved, onUpdateAdminReport, storageKey, activeYear, selectedEnrollKey, rowModal, showToast]
  );

  // Auto-keep Supabase returning-student directory in sync with live gradesData (so `/enroll/YYYY` always sees latest father/mother/abbot/address/photo/phone/payment)
  useEffect(() => {
    if (!canEdit || !rawSaved || totalAllGrades === 0) return undefined;
    const sig = `${activeYear}|${['k', 'g1', 'g2', 'g3']
      .map((gk) =>
        (gradesData[gk] || [])
          .map((r) => `${r.id}:${r.studentId || ''}:${r.name || ''}:${r.nameLatin || ''}:${r.monkRank || ''}:${r.vassa || ''}:${r.templeName || ''}:${r.templeVillage || ''}:${r.templeCommune || ''}:${r.templeDistrict || ''}:${r.templeProvince || ''}:${r.monkDocNo || ''}:${r.fatherName || ''}:${r.motherName || ''}:${r.abbotName || ''}:${r.fatherVillage || ''}:${r.fatherCommune || ''}:${r.fatherDistrict || ''}:${r.fatherProvince || ''}:${r.motherVillage || ''}:${r.motherCommune || ''}:${r.motherDistrict || ''}:${r.motherProvince || ''}:${r.guardianVillage || ''}:${r.guardianCommune || ''}:${r.guardianDistrict || ''}:${r.guardianProvince || ''}:${r.guardianPhone || ''}:${r.guardianPhoneOwner || ''}:${r.secondaryPhone || ''}:${r.thirdPhone || ''}:${r.photoUrl || ''}:${r.enrollFormPhotoUrl || ''}:${r.birthCertPhotoUrl || ''}:${r.enrollFeePaid ? '1' : '0'}:${r.enrollFeeAmount || 0}:${r.submittedByDeviceId || ''}`)
          .join(',')
      )
      .join('|')}`;
    if (lastPublishedDirSigRef.current === sig) return undefined;
    const timer = setTimeout(() => {
      lastPublishedDirSigRef.current = sig;
      publishReturningStudentDirectory(activeYear, gradesData).catch(() => {});
    }, 850);
    return () => clearTimeout(timer);
  }, [canEdit, rawSaved, totalAllGrades, activeYear, gradesData]);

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

  // Active students missing an ID (for 1-click sequential ID generation starting after max existing ID)
  const autoIdPlan = useMemo(
    () => buildAutoStudentIdPlan(gradesData, { activeMasterNameSet, extraRecords: studentMaster }),
    [gradesData, activeMasterNameSet, studentMaster]
  );

  const onlineEnrolledCount = useMemo(() => {
    let cnt = 0;
    ['k', 'g1', 'g2', 'g3'].forEach((gKey) => {
      (gradesData[gKey] || []).forEach((r) => {
        if (r?.submittedVia === 'online' || r?.reEnrolledOnlineYear === String(yNum)) cnt += 1;
      });
    });
    return cnt;
  }, [gradesData, yNum]);

  const handleOpenEnrollLinkModal = () => {
    setEnrollModalOpen(true);
    publishReturningStudentDirectory(activeYear, gradesData).catch(() => {});
    window.dispatchEvent(new Event('student-online-enroll-refresh'));
  };

  const handleToggleEnrollOpen = async () => {
    if (!canEdit || savingEnrollCfg) return;
    setSavingEnrollCfg(true);
    try {
      const next = await saveStudentEnrollConfig(activeYear, { isOpen: !enrollCfg.isOpen, pinCode: enrollPinDraft.trim() });
      setEnrollCfg({ isOpen: next.isOpen, pinCode: next.pinCode, enrollFormTemplate: next.enrollFormTemplate || null });
      if (next.isOpen) publishReturningStudentDirectory(activeYear, gradesData).catch(() => {});
      showToast(next.isOpen ? 'បានបើក Link ចុះឈ្មោះសិស្ស Online ហើយ' : 'បានបិទ Link ចុះឈ្មោះសិស្ស Online បណ្ដោះអាសន្ន');
    } catch (err) {
      alert(err?.message || 'មិនអាចផ្លាស់ប្ដូរស្ថានភាព Link បានទេ');
    } finally {
      setSavingEnrollCfg(false);
    }
  };

  const handleSaveEnrollPin = async () => {
    if (!canEdit || savingEnrollCfg) return;
    setSavingEnrollCfg(true);
    try {
      const next = await saveStudentEnrollConfig(activeYear, { isOpen: enrollCfg.isOpen, pinCode: enrollPinDraft.trim() });
      setEnrollCfg({ isOpen: next.isOpen, pinCode: next.pinCode, enrollFormTemplate: next.enrollFormTemplate || null });
      showToast(next.pinCode ? `បានកំណត់កូដសម្ងាត់៖ ${next.pinCode}` : 'បានដកកូដសម្ងាត់ (បើកផ្ទាល់ដោយមិនបាច់កូដ)');
    } catch (err) {
      alert(err?.message || 'មិនអាចរក្សាទុកកូដសម្ងាត់បានទេ');
    } finally {
      setSavingEnrollCfg(false);
    }
  };

  const handleCopyEnrollLink = async () => {
    try {
      await navigator.clipboard.writeText(publicEnrollUrl);
      setCopiedEnrollLink(true);
      showToast('បានចម្លង Link ចុះឈ្មោះសិស្ស Online រួចរាល់!');
      setTimeout(() => setCopiedEnrollLink(false), 2200);
    } catch {
      window.prompt('សូមចម្លង Link ខាងក្រោម៖', publicEnrollUrl);
    }
  };

  const handleShareEnrollTelegram = () => {
    const pinNote = enrollCfg.pinCode ? `\nកូដសម្ងាត់៖ ${enrollCfg.pinCode}` : '';
    const msg = `សូមជម្រាបជូន! សូមចុច Link ខាងក្រោមដើម្បីចុះឈ្មោះចូលរៀនសមណសិស្ស (ទាំងសិស្សថ្មី និងសិស្សចាស់) ឆ្នាំសិក្សា ${academicYearRange} នៃសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង៖${pinNote}`;
    const tgUrl = `https://t.me/share/url?url=${encodeURIComponent(publicEnrollUrl)}&text=${encodeURIComponent(msg)}`;
    window.open(tgUrl, '_blank', 'noopener,noreferrer');
  };

  const handleRefreshEnrollOnline = () => {
    setCheckingEnrollOnline(true);
    publishReturningStudentDirectory(activeYear, gradesData).catch(() => {});
    window.dispatchEvent(new Event('student-online-enroll-refresh'));
    setTimeout(() => {
      setCheckingEnrollOnline(false);
      showToast('បានផ្ទៀងផ្ទាត់ពាក្យសិស្ស Online និងបច្ចុប្បន្នភាពបញ្ជីសិស្សចាស់រួចរាល់');
    }, 850);
  };

  const handleApplyAutoStudentIds = () => {
    if (autoIdPlan.length === 0) {
      setAutoIdModalOpen(false);
      return;
    }
    const assignByKey = new Map(autoIdPlan.map((a) => [`${a.gradeKey}:${a.rowId}`, a.assignedId]));
    const nextGrades = {
      k: (gradesData.k || []).map((r) => {
        const assigned = assignByKey.get(`k:${r.id}`);
        return assigned ? { ...r, studentId: assigned } : r;
      }),
      g1: (gradesData.g1 || []).map((r) => {
        const assigned = assignByKey.get(`g1:${r.id}`);
        return assigned ? { ...r, studentId: assigned } : r;
      }),
      g2: (gradesData.g2 || []).map((r) => {
        const assigned = assignByKey.get(`g2:${r.id}`);
        return assigned ? { ...r, studentId: assigned } : r;
      }),
      g3: (gradesData.g3 || []).map((r) => {
        const assigned = assignByKey.get(`g3:${r.id}`);
        return assigned ? { ...r, studentId: assigned } : r;
      })
    };
    commitGrades(nextGrades, `បានចេញ ID សម្គាល់បន្តជូនសិស្សសកម្ម ${fmtNum(autoIdPlan.length)} អង្គ/នាក់ រួចរាល់!`);
    publishReturningStudentDirectory(activeYear, nextGrades).catch(() => {});
    setAutoIdModalOpen(false);
  };

  const handleUpdateStudentPhoto = useCallback(
    (student, nextPhotoUrl) => {
      if (!student) return;
      const gKey =
        (student.__gradeKey && gradesData[student.__gradeKey] ? student.__gradeKey : null) ||
        (student.__galleryClassId && gradesData[student.__galleryClassId] ? student.__galleryClassId : null) ||
        GRADE_TABS.find((gt) => (gradesData[gt.id] || []).some((r) => r.id === student.id))?.id ||
        gradeTab;
      const list = (gradesData[gKey] || []).map((r) =>
        r.id === student.id ? { ...r, photoUrl: nextPhotoUrl || '' } : r
      );
      const nextGrades = { ...gradesData, [gKey]: list };
      commitGrades(
        nextGrades,
        nextPhotoUrl ? `បានរក្សាទុករូបថត ៤×៦ របស់ ${student.name}` : `បានលុបរូបថតរបស់ ${student.name}`
      );
      if (singlePhotoStudent && singlePhotoStudent.id === student.id) {
        setSinglePhotoStudent({ ...singlePhotoStudent, photoUrl: nextPhotoUrl || '' });
      }
      publishReturningStudentDirectory(activeYear, nextGrades).catch(() => {});
    },
    [gradeTab, gradesData, commitGrades, singlePhotoStudent, activeYear]
  );

  const handleUpdateStudentDocPhoto = useCallback(
    (student, docField, nextPhotoUrl) => {
      if (!student || (docField !== 'birthCertPhotoUrl' && docField !== 'enrollFormPhotoUrl')) return;
      const gKey =
        (student.__gradeKey && gradesData[student.__gradeKey] ? student.__gradeKey : null) ||
        (student.__galleryClassId && gradesData[student.__galleryClassId] ? student.__galleryClassId : null) ||
        GRADE_TABS.find((gt) => (gradesData[gt.id] || []).some((r) => r.id === student.id))?.id ||
        gradeTab;
      const list = (gradesData[gKey] || []).map((r) =>
        r.id === student.id ? { ...r, [docField]: nextPhotoUrl || '' } : r
      );
      const nextGrades = { ...gradesData, [gKey]: list };
      const label = docField === 'enrollFormPhotoUrl' ? 'ពាក្យសុំចុះឈ្មោះ' : 'សំបុត្រកំណើត';
      commitGrades(
        nextGrades,
        nextPhotoUrl ? `បានរក្សាទុករូប${label} របស់ ${student.name}` : `បានលុបរូប${label} របស់ ${student.name}`
      );
      publishReturningStudentDirectory(activeYear, nextGrades).catch(() => {});
    },
    [gradeTab, gradesData, commitGrades, activeYear]
  );

  const handleDrawerPhotoPick = async (file) => {
    if (!file || !rowModal) return;
    setDrawerPhotoBusy(true);
    try {
      const oldUrl = rowModal.form.photoUrl || '';
      const origSavedUrl = rowModal.origPhotos?.photoUrl || '';
      const { publicUrl } = await uploadPortrait4x6ToStorage(file, {
        category: 'students',
        entityHint: rowModal.form.studentId || rowModal.form.id || 'student'
      });
      setRowModal((p) =>
        p
          ? {
              ...p,
              tempUploadedUrls: Array.from(new Set([...(p.tempUploadedUrls || []), publicUrl])),
              form: { ...p.form, photoUrl: publicUrl }
            }
          : p
      );
      // NEVER delete the saved original photo until the user clicks Save — only clean up an unsaved temp upload!
      if (oldUrl && oldUrl !== publicUrl && oldUrl !== origSavedUrl) {
        deletePhotoFromStorageByUrl(oldUrl).catch(() => {});
      }
      showToast('បានផ្ទុករូបថត ៤×៦ ទៅ Cloud រួចរាល់');
    } catch (err) {
      alert(err?.message || '⚠️ មិនអាចផ្ទុករូបភាពទៅ Cloud បានទេ សូមពិនិត្យ Supabase Storage!');
    } finally {
      setDrawerPhotoBusy(false);
    }
  };

  const handleDrawerDocPhotoPick = async (file, slot) => {
    if (!file || !rowModal) return;
    const isEnrollDoc = slot === 'enrollForm';
    const fieldKey = isEnrollDoc ? 'enrollFormPhotoUrl' : 'birthCertPhotoUrl';
    setDrawerDocBusySlot(slot);
    try {
      const oldUrl = rowModal.form[fieldKey] || '';
      const origSavedUrl = rowModal.origPhotos?.[fieldKey] || '';
      const baseHint = rowModal.form.studentId || rowModal.form.id || 'student';
      const { publicUrl } = await uploadDocumentPhotoToStorage(file, {
        category: 'students',
        entityHint: `${baseHint}_${isEnrollDoc ? 'enroll' : 'birthcert'}`
      });
      setRowModal((p) =>
        p
          ? {
              ...p,
              tempUploadedUrls: Array.from(new Set([...(p.tempUploadedUrls || []), publicUrl])),
              form: { ...p.form, [fieldKey]: publicUrl }
            }
          : p
      );
      // NEVER delete the saved original photo until Save — only clean up an unsaved temp upload!
      if (oldUrl && oldUrl !== publicUrl && oldUrl !== origSavedUrl) {
        deletePhotoFromStorageByUrl(oldUrl).catch(() => {});
      }
      showToast(isEnrollDoc ? 'បានរក្សាទុករូបពាក្យសុំចុះឈ្មោះ' : 'បានរក្សាទុករូបសំបុត្រកំណើត');
    } catch (err) {
      alert(err?.message || '⚠️ មិនអាចផ្ទុករូបឯកសារទៅ Cloud បានទេ!');
    } finally {
      setDrawerDocBusySlot(null);
    }
  };

  const handleSaveEnrollTemplate = useCallback(async () => {
    if (!canEdit || !enrollTemplateDraft) return;
    const cleanTpl = resolveEnrollFormTemplate(enrollTemplateDraft);
    if (typeof onUpdateAdminReport === 'function') {
      onUpdateAdminReport(storageKey, {
        ...(rawSaved || {}),
        id: `admin-${storageKey}`,
        studentProfilesV1: true,
        seededStudentIds2026: true,
        seededStudentIds2026GapFillV2: true,
        seededStudentIds2026CompleteV3: true,
        ...gradesData,
        enrollFormTemplate: cleanTpl
      });
    }
    setEnrollCfg((prev) => ({ ...prev, enrollFormTemplate: cleanTpl }));
    setEnrollTemplateDraft(null);
    showToast('បានរក្សាទុកអត្ថន័យគម្រោងឆ្អឹងពាក្យសុំចុះឈ្មោះរួចរាល់!');
    try {
      await saveStudentEnrollConfig(activeYear, { enrollFormTemplate: cleanTpl });
    } catch {
      // Admin report state is already persisted locally & to Cloud sync
    }
  }, [canEdit, enrollTemplateDraft, onUpdateAdminReport, storageKey, rawSaved, gradesData, activeYear, showToast]);

  const openEditRowDrawer = useCallback(
    (row, overrideGradeKey = null, initialTab = null) => {
      if (!row) return;
      setEnrollTemplateDraft(null);
      const resolvedGradeKey = overrideGradeKey || row.__gradeKey || gradeTab;
      const cleanRow = { ...row };
      delete cleanRow.__gradeKey;
      delete cleanRow.__gradeLabel;
      delete cleanRow.__enrollKey;
      delete cleanRow.__checklist;
      const inferredAbbot =
        row.guardianType === 'abbot' ||
        (Boolean(String(row.abbotName || '').trim()) &&
          !String(row.fatherName || '').trim() &&
          !String(row.motherName || '').trim());
      setDrawerTab(initialTab || (isGuardianSheet ? 'guardian' : 'personal'));
      setRowModal({
        gradeKey: resolvedGradeKey,
        isNew: false,
        origPhotos: {
          photoUrl: row.photoUrl || '',
          enrollFormPhotoUrl: row.enrollFormPhotoUrl || '',
          birthCertPhotoUrl: row.birthCertPhotoUrl || ''
        },
        tempUploadedUrls: [],
        form: {
          ...cleanRow,
          guardianType: inferredAbbot ? 'abbot' : 'parents',
          fatherName: row.fatherName || '',
          motherName: row.motherName || '',
          abbotName: row.abbotName || '',
          fatherVillage: row.fatherVillage || (!inferredAbbot && !row.motherVillage ? row.guardianVillage || '' : ''),
          fatherCommune: row.fatherCommune || (!inferredAbbot && !row.motherCommune ? row.guardianCommune || '' : ''),
          fatherDistrict: row.fatherDistrict || (!inferredAbbot && !row.motherDistrict ? row.guardianDistrict || '' : ''),
          fatherProvince: row.fatherProvince || (!inferredAbbot && !row.motherProvince ? row.guardianProvince || '' : ''),
          motherVillage: row.motherVillage || '',
          motherCommune: row.motherCommune || '',
          motherDistrict: row.motherDistrict || '',
          motherProvince: row.motherProvince || '',
          guardianVillage: row.guardianVillage || '',
          guardianCommune: row.guardianCommune || '',
          guardianDistrict: row.guardianDistrict || '',
          guardianProvince: row.guardianProvince || '',
          guardianPhoneOwner: resolveGuardianPhoneOwner({
            ...row,
            guardianType: inferredAbbot ? 'abbot' : 'parents'
          }),
          secondaryPhone: row.secondaryPhone || '',
          secondaryPhoneOwner: resolveSecondaryPhoneOwner(row),
          thirdPhone: row.thirdPhone || '',
          thirdPhoneOwner: resolveThirdPhoneOwner(row),
          nameLatin: row.nameLatin || '',
          monkRank: row.monkRank || '',
          vassa: row.vassa || '',
          templeName: row.templeName || '',
          templeVillage: row.templeVillage || (inferredAbbot ? row.guardianVillage || '' : ''),
          templeCommune: row.templeCommune || (inferredAbbot ? row.guardianCommune || '' : ''),
          templeDistrict: row.templeDistrict || (inferredAbbot ? row.guardianDistrict || '' : ''),
          templeProvince: row.templeProvince || (inferredAbbot ? row.guardianProvince || '' : ''),
          monkDocType: row.monkDocType || '',
          monkDocNo: row.monkDocNo || '',
          studentRole: row.studentRole || '',
          studyPlace: row.studyPlace || '',
          enrollFormPhotoUrl: row.enrollFormPhotoUrl || '',
          birthCertPhotoUrl: row.birthCertPhotoUrl || '',
          enrollFeePaid: Boolean(row.enrollFeePaid),
          enrollFeeAmount: Number(row.enrollFeeAmount) || 0
        }
      });
    },
    [gradeTab, isGuardianSheet]
  );

  const handleQuickTogglePhoneOwner = useCallback(
    (rowId, which = 'primary') => {
      if (!canEdit) return;
      let nextLabel = '';
      const list = (gradesData[gradeTab] || []).map((r) => {
        if (r.id !== rowId) return r;
        if (which === 'third') {
          const cur = r?.thirdPhoneOwner === 'parents' ? 'parents' : 'abbot';
          const next = cur === 'abbot' ? 'parents' : 'abbot';
          nextLabel = next === 'abbot' ? '(វត្ត)' : '(ឪ/ម)';
          return { ...r, thirdPhoneOwner: next };
        }
        if (which === 'secondary') {
          const cur = resolveSecondaryPhoneOwner(r);
          const next = cur === 'abbot' ? 'parents' : 'abbot';
          nextLabel = next === 'abbot' ? '(វត្ត)' : '(ឪ/ម)';
          return { ...r, secondaryPhoneOwner: next };
        }
        const cur = resolveGuardianPhoneOwner(r);
        const next = cur === 'abbot' ? 'parents' : 'abbot';
        nextLabel = next === 'abbot' ? '(វត្ត)' : '(ឪ/ម)';
        return { ...r, guardianPhoneOwner: next };
      });
      commitGrades({ ...gradesData, [gradeTab]: list }, `បានប្ដូរស្លាកលេខទៅជា ${nextLabel}`);
    },
    [canEdit, gradesData, gradeTab, commitGrades]
  );

  const checkDuplicateStudentBeforeSave = useCallback(
    ({ excludeId = null, name = '', dob = '', studentId = '' }) => {
      const targetNameKey = normalizeStudentNameKey(name);
      const targetId = toArabicDigits(String(studentId || '')).trim();
      const targetDob = toArabicDigits(String(dob || '')).replace(/\s+/g, '').trim();

      let idConflict = null;
      let nameConflict = null;

      for (const gt of GRADE_TABS) {
        const rows = gradesData[gt.id] || [];
        for (const row of rows) {
          if (!row || (excludeId && row.id === excludeId)) continue;
          const rowId = toArabicDigits(String(row.studentId || '')).trim();
          if (targetId && rowId && rowId === targetId && !idConflict) {
            idConflict = { row, gradeLabel: gt.label };
          }
          const rowNameKey = normalizeStudentNameKey(row.name);
          if (targetNameKey && rowNameKey && rowNameKey === targetNameKey && !nameConflict) {
            nameConflict = { row, gradeLabel: gt.label };
          }
        }
      }

      if (idConflict) {
        alert(
          `⚠️ លេខ ID «${targetId}» មានម្ចាស់រួចហើយ!\n` +
            `• សមណសិស្ស៖ ${idConflict.row.name} (${idConflict.gradeLabel})\n` +
            `សូមប្ដូរទៅប្រើលេខ ID ផ្សេង ដើម្បីកុំឱ្យជាន់គ្នា។`
        );
        return false;
      }

      if (nameConflict) {
        const existingDob = toArabicDigits(String(nameConflict.row.dob || '')).replace(/\s+/g, '').trim();
        const isSameOrUnknownDob = !targetDob || !existingDob || targetDob === existingDob;
        if (isSameOrUnknownDob) {
          alert(
            `⚠️ ឈ្មោះ «${nameConflict.row.name}» មានក្នុង ${nameConflict.gradeLabel} រួចហើយ!\n` +
              `សូមពិនិត្យឡើងវិញ ដើម្បីកុំឱ្យស្ទួនទិន្នន័យសមណសិស្សដដែល។`
          );
          return false;
        }
        const okDifferentPerson = window.confirm(
          `⚠️ មានសមណសិស្សឈ្មោះ «${nameConflict.row.name}» ក្នុង ${nameConflict.gradeLabel} រួចហើយ (កើតថ្ងៃ ${nameConflict.row.dob})។\n` +
            `តើសមណសិស្សថ្មីនេះពិតជាអង្គ/នាក់ផ្សេងគ្នាដែលឈ្មោះដូចគ្នាមែនទេ?`
        );
        if (!okDifferentPerson) return false;
      }

      return true;
    },
    [gradesData]
  );

  const handleSaveRow = () => {
    if (!rowModal) return;
    const name = String(rowModal.form.name || '').trim();
    if (!name) {
      alert('សូមបញ្ចូលគោត្តនាម-នាមសមណសិស្ស!');
      return;
    }
    const cleanDob = toArabicDigits(String(rowModal.form.dob || '')).trim();
    const cleanStudentId = toArabicDigits(String(rowModal.form.studentId || '')).trim();
    if (
      !checkDuplicateStudentBeforeSave({
        excludeId: rowModal.isNew ? null : rowModal.form.id,
        name,
        dob: cleanDob,
        studentId: cleanStudentId
      })
    ) {
      return;
    }
    const gKey = rowModal.gradeKey;
    const list = [...(gradesData[gKey] || [])];
    const gType = rowModal.form.guardianType === 'abbot' ? 'abbot' : 'parents';
    const gOwner = rowModal.form.guardianPhoneOwner === 'abbot' ? 'abbot' : 'parents';
    const secOwner =
      rowModal.form.secondaryPhoneOwner === 'abbot' || rowModal.form.secondaryPhoneOwner === 'parents'
        ? rowModal.form.secondaryPhoneOwner
        : gOwner === 'abbot'
          ? 'parents'
          : 'abbot';
    const thirdOwner = rowModal.form.thirdPhoneOwner === 'parents' ? 'parents' : 'abbot';
    const clean = {
      ...rowModal.form,
      name,
      dob: cleanDob,
      age: toArabicDigits(String(rowModal.form.age || '')).trim(),
      studentId: cleanStudentId,
      guardianType: gType,
      fatherName: String(rowModal.form.fatherName || '').trim(),
      motherName: String(rowModal.form.motherName || '').trim(),
      abbotName: String(rowModal.form.abbotName || '').trim(),
      fatherVillage: String(rowModal.form.fatherVillage || '').trim(),
      fatherCommune: String(rowModal.form.fatherCommune || '').trim(),
      fatherDistrict: String(rowModal.form.fatherDistrict || '').trim(),
      fatherProvince: String(rowModal.form.fatherProvince || '').trim(),
      motherVillage: String(rowModal.form.motherVillage || '').trim(),
      motherCommune: String(rowModal.form.motherCommune || '').trim(),
      motherDistrict: String(rowModal.form.motherDistrict || '').trim(),
      motherProvince: String(rowModal.form.motherProvince || '').trim(),
      templeVillage: String(rowModal.form.templeVillage || '').trim(),
      templeCommune: String(rowModal.form.templeCommune || '').trim(),
      templeDistrict: String(rowModal.form.templeDistrict || '').trim(),
      templeProvince: String(rowModal.form.templeProvince || '').trim(),
      guardianVillage: String(
        gType === 'abbot'
          ? rowModal.form.templeVillage || ''
          : rowModal.form.fatherVillage || rowModal.form.motherVillage || rowModal.form.templeVillage || ''
      ).trim(),
      guardianCommune: String(
        gType === 'abbot'
          ? rowModal.form.templeCommune || ''
          : rowModal.form.fatherCommune || rowModal.form.motherCommune || rowModal.form.templeCommune || ''
      ).trim(),
      guardianDistrict: String(
        gType === 'abbot'
          ? rowModal.form.templeDistrict || ''
          : rowModal.form.fatherDistrict || rowModal.form.motherDistrict || rowModal.form.templeDistrict || ''
      ).trim(),
      guardianProvince: String(
        gType === 'abbot'
          ? rowModal.form.templeProvince || ''
          : rowModal.form.fatherProvince || rowModal.form.motherProvince || rowModal.form.templeProvince || ''
      ).trim(),
      guardianPhone: toArabicDigits(String(rowModal.form.guardianPhone || '')).trim(),
      guardianPhoneOwner: gOwner,
      secondaryPhone: toArabicDigits(String(rowModal.form.secondaryPhone || '')).trim(),
      secondaryPhoneOwner: secOwner,
      thirdPhone: toArabicDigits(String(rowModal.form.thirdPhone || '')).trim(),
      thirdPhoneOwner: thirdOwner
    };
    if (rowModal.isNew) list.push(clean);
    else {
      const idx = list.findIndex((r) => r.id === clean.id);
      if (idx >= 0) list[idx] = clean;
      else list.push(clean);
    }
    const nextGrades = { ...gradesData, [gKey]: list };
    commitGrades(nextGrades, rowModal.isNew ? 'បានបន្ថែមប្រវត្តិរូបសមណសិស្ស' : 'បានរក្សាទុកប្រវត្តិរូប');
    publishReturningStudentDirectory(activeYear, nextGrades).catch(() => {});
    // Now that Save succeeded, safely clean up any replaced/deleted original cloud photos
    const origP = rowModal.origPhotos || {};
    ['photoUrl', 'enrollFormPhotoUrl', 'birthCertPhotoUrl'].forEach((fk) => {
      const oldSaved = origP[fk];
      if (oldSaved && oldSaved !== (clean[fk] || '')) {
        deletePhotoFromStorageByUrl(oldSaved).catch(() => {});
      }
    });
    setRowModal(null);
  };

  const handleCancelRowModal = () => {
    if (rowModal) {
      const origSet = new Set(Object.values(rowModal.origPhotos || {}).filter(Boolean));
      (rowModal.tempUploadedUrls || []).forEach((u) => {
        if (u && !origSet.has(u)) {
          deletePhotoFromStorageByUrl(u).catch(() => {});
        }
      });
    }
    setRowModal(null);
  };

  const handleInlineSaveGuardianRow = (rowId, values) => {
    const name = String(values?.name || '').trim();
    if (!name) {
      showToast('ឈ្មោះមិនអាចទទេបានទេ');
      return;
    }
    const existingRow = (gradesData[gradeTab] || []).find((r) => r.id === rowId);
    if (
      existingRow &&
      normalizeStudentNameKey(name) !== normalizeStudentNameKey(existingRow.name) &&
      !checkDuplicateStudentBeforeSave({
        excludeId: rowId,
        name,
        dob: existingRow.dob || '',
        studentId: ''
      })
    ) {
      return;
    }
    const fName = String(values.fatherName || '').trim();
    const mName = String(values.motherName || '').trim();
    const aName = String(values.abbotName || '').trim();
    const gType = fName || mName ? 'parents' : aName ? 'abbot' : 'parents';
    const gOwner = values?.guardianPhoneOwner === 'abbot' ? 'abbot' : 'parents';
    const secOwner =
      values?.secondaryPhoneOwner === 'abbot' || values?.secondaryPhoneOwner === 'parents'
        ? values.secondaryPhoneOwner
        : gOwner === 'abbot'
          ? 'parents'
          : 'abbot';
    const thirdOwner = values?.thirdPhoneOwner === 'parents' ? 'parents' : 'abbot';
    const list = (gradesData[gradeTab] || []).map((r) =>
      r.id === rowId
        ? {
            ...r,
            name,
            guardianType: gType,
            fatherName: fName,
            motherName: mName,
            abbotName: aName,
            fatherVillage: String(values.fatherVillage || '').trim(),
            fatherCommune: String(values.fatherCommune || '').trim(),
            fatherDistrict: String(values.fatherDistrict || '').trim(),
            fatherProvince: String(values.fatherProvince || '').trim(),
            motherVillage: String(values.motherVillage || '').trim(),
            motherCommune: String(values.motherCommune || '').trim(),
            motherDistrict: String(values.motherDistrict || '').trim(),
            motherProvince: String(values.motherProvince || '').trim(),
            templeVillage: String(values.templeVillage || '').trim(),
            templeCommune: String(values.templeCommune || '').trim(),
            templeDistrict: String(values.templeDistrict || '').trim(),
            templeProvince: String(values.templeProvince || '').trim(),
            guardianVillage: String(values.fatherVillage || values.motherVillage || values.templeVillage || '').trim(),
            guardianCommune: String(values.fatherCommune || values.motherCommune || values.templeCommune || '').trim(),
            guardianDistrict: String(values.fatherDistrict || values.motherDistrict || values.templeDistrict || '').trim(),
            guardianProvince: String(values.fatherProvince || values.motherProvince || values.templeProvince || '').trim(),
            guardianPhone: toArabicDigits(String(values.guardianPhone || '')).trim(),
            guardianPhoneOwner: gOwner,
            secondaryPhone: toArabicDigits(String(values.secondaryPhone || '')).trim(),
            secondaryPhoneOwner: secOwner,
            thirdPhone: toArabicDigits(String(values.thirdPhone || '')).trim(),
            thirdPhoneOwner: thirdOwner
          }
        : r
    );
    commitGrades({ ...gradesData, [gradeTab]: list }, 'បានរក្សាទុកព័ត៌មានអាណាព្យាបាល');
  };

  const handleInlineSaveRow = (rowId, values) => {
    const name = String(values?.name || '').trim();
    if (!name) {
      showToast('ឈ្មោះមិនអាចទទេបានទេ');
      return;
    }
    const cleanDob = toArabicDigits(String(values.dob || '')).trim();
    const cleanStudentId = toArabicDigits(String(values.studentId || '')).trim();
    if (
      !checkDuplicateStudentBeforeSave({
        excludeId: rowId,
        name,
        dob: cleanDob,
        studentId: cleanStudentId
      })
    ) {
      return;
    }
    const list = (gradesData[gradeTab] || []).map((r) =>
      r.id === rowId
        ? {
            ...r,
            name,
            gender: values.gender || 'បព្វជិត',
            status: values.status || 'ថ្មី',
            dob: cleanDob,
            age: toArabicDigits(String(values.age || '')).trim(),
            village: String(values.village || '').trim(),
            commune: String(values.commune || '').trim(),
            district: String(values.district || '').trim(),
            province: String(values.province || '').trim(),
            studentId: cleanStudentId,
            guardianPhone: toArabicDigits(String(values.guardianPhone || '')).trim()
          }
        : r
    );
    commitGrades({ ...gradesData, [gradeTab]: list }, 'បានរក្សាទុកប្រវត្តិរូប');
  };

  const handleCommitScannedProfiles = useCallback(
    (entries = []) => {
      if (!Array.isArray(entries) || entries.length === 0) return;
      const next = {
        k: [...(gradesData.k || [])],
        g1: [...(gradesData.g1 || [])],
        g2: [...(gradesData.g2 || [])],
        g3: [...(gradesData.g3 || [])]
      };
      const ts = Date.now();
      let added = 0;
      let merged = 0;
      const normalizedNewEntries = [];

      entries.forEach((entry, idx) => {
        const gKey = ['k', 'g1', 'g2', 'g3'].includes(entry?.gradeKey) ? entry.gradeKey : gradeTab;
        const p = entry?.profile || {};
        const name = String(p.name || '').trim();
        if (!name) return;

        const cleanPatch = {
          name,
          nameLatin: String(p.nameLatin || '').trim().toUpperCase(),
          gender: p.gender || 'បព្វជិត',
          monkRank: String(p.monkRank || '').trim(),
          vassa: toArabicDigits(String(p.vassa || '')).trim(),
          templeName: String(p.templeName || '').trim(),
          templeVillage: String(p.templeVillage || '').trim(),
          templeCommune: String(p.templeCommune || '').trim(),
          templeDistrict: String(p.templeDistrict || '').trim(),
          templeProvince: String(p.templeProvince || '').trim(),
          monkDocType: String(p.monkDocType || '').trim(),
          monkDocNo: toArabicDigits(String(p.monkDocNo || '')).trim(),
          studentRole: String(p.studentRole || '').trim(),
          studyPlace: String(p.studyPlace || '').trim(),
          status: p.status || 'ថ្មី',
          dob: toArabicDigits(String(p.dob || '')).trim(),
          age: toArabicDigits(String(p.age || '')).trim(),
          village: String(p.village || '').trim(),
          commune: String(p.commune || '').trim(),
          district: String(p.district || '').trim(),
          province: String(p.province || '').trim(),
          studentId: String(p.studentId || '').trim(),
          fatherName: String(p.fatherName || '').trim(),
          motherName: String(p.motherName || '').trim(),
          fatherVillage: String(p.fatherVillage || '').trim(),
          fatherCommune: String(p.fatherCommune || '').trim(),
          fatherDistrict: String(p.fatherDistrict || '').trim(),
          fatherProvince: String(p.fatherProvince || '').trim(),
          motherVillage: String(p.motherVillage || '').trim(),
          motherCommune: String(p.motherCommune || '').trim(),
          motherDistrict: String(p.motherDistrict || '').trim(),
          motherProvince: String(p.motherProvince || '').trim(),
          guardianVillage: String(p.guardianVillage || p.fatherVillage || p.motherVillage || '').trim(),
          guardianCommune: String(p.guardianCommune || p.fatherCommune || p.motherCommune || '').trim(),
          guardianDistrict: String(p.guardianDistrict || p.fatherDistrict || p.motherDistrict || '').trim(),
          guardianProvince: String(p.guardianProvince || p.fatherProvince || p.motherProvince || '').trim(),
          guardianPhone: toArabicDigits(String(p.guardianPhone || '')).trim(),
          guardianPhoneOwner: p.guardianPhoneOwner === 'abbot' ? 'abbot' : 'parents',
          secondaryPhone: toArabicDigits(String(p.secondaryPhone || '')).trim(),
          secondaryPhoneOwner: p.secondaryPhoneOwner === 'parents' ? 'parents' : 'abbot',
          thirdPhone: toArabicDigits(String(p.thirdPhone || '')).trim(),
          thirdPhoneOwner: p.thirdPhoneOwner === 'parents' ? 'parents' : 'abbot',
          photoUrl: String(p.photoUrl || '').trim(),
          enrollFormPhotoUrl: String(p.enrollFormPhotoUrl || '').trim(),
          birthCertPhotoUrl: String(p.birthCertPhotoUrl || '').trim()
        };

        // Smart-Merge: if student with the same name already exists in any grade, merge fields & attach doc photo in-place (ZERO duplicates!)
        const nameKey = normalizeStudentNameKey(name);
        let foundHit = null;
        for (const bk of ['k', 'g1', 'g2', 'g3']) {
          const hitIdx = next[bk].findIndex((r) => normalizeStudentNameKey(r?.name) === nameKey);
          if (hitIdx >= 0) {
            foundHit = { bk, hitIdx, row: next[bk][hitIdx] };
            break;
          }
        }

        if (foundHit) {
          const cur = foundHit.row;
          next[foundHit.bk][foundHit.hitIdx] = {
            ...cur,
            nameLatin: cleanPatch.nameLatin || cur.nameLatin || '',
            monkRank: cleanPatch.monkRank || cur.monkRank || '',
            vassa: cleanPatch.vassa || cur.vassa || '',
            templeName: cleanPatch.templeName || cur.templeName || '',
            templeVillage: cleanPatch.templeVillage || cur.templeVillage || '',
            templeCommune: cleanPatch.templeCommune || cur.templeCommune || '',
            templeDistrict: cleanPatch.templeDistrict || cur.templeDistrict || '',
            templeProvince: cleanPatch.templeProvince || cur.templeProvince || '',
            monkDocType: cleanPatch.monkDocType || cur.monkDocType || '',
            monkDocNo: cleanPatch.monkDocNo || cur.monkDocNo || '',
            studentRole: cleanPatch.studentRole || cur.studentRole || '',
            studyPlace: cleanPatch.studyPlace || cur.studyPlace || '',
            dob: cur.dob || cleanPatch.dob || '',
            age: cur.age || cleanPatch.age || '',
            village: cur.village || cleanPatch.village || '',
            commune: cur.commune || cleanPatch.commune || '',
            district: cur.district || cleanPatch.district || '',
            province: cur.province || cleanPatch.province || '',
            fatherName: cur.fatherName || cleanPatch.fatherName || '',
            motherName: cur.motherName || cleanPatch.motherName || '',
            fatherVillage: cur.fatherVillage || cleanPatch.fatherVillage || '',
            fatherCommune: cur.fatherCommune || cleanPatch.fatherCommune || '',
            fatherDistrict: cur.fatherDistrict || cleanPatch.fatherDistrict || '',
            fatherProvince: cur.fatherProvince || cleanPatch.fatherProvince || '',
            motherVillage: cur.motherVillage || cleanPatch.motherVillage || '',
            motherCommune: cur.motherCommune || cleanPatch.motherCommune || '',
            motherDistrict: cur.motherDistrict || cleanPatch.motherDistrict || '',
            motherProvince: cur.motherProvince || cleanPatch.motherProvince || '',
            guardianVillage: cur.guardianVillage || cleanPatch.guardianVillage || '',
            guardianCommune: cur.guardianCommune || cleanPatch.guardianCommune || '',
            guardianDistrict: cur.guardianDistrict || cleanPatch.guardianDistrict || '',
            guardianProvince: cur.guardianProvince || cleanPatch.guardianProvince || '',
            guardianPhone: cur.guardianPhone || cleanPatch.guardianPhone || '',
            guardianPhoneOwner: cur.guardianPhone ? cur.guardianPhoneOwner || 'parents' : cleanPatch.guardianPhoneOwner,
            secondaryPhone: cur.secondaryPhone || cleanPatch.secondaryPhone || '',
            secondaryPhoneOwner: cur.secondaryPhone ? cur.secondaryPhoneOwner || 'abbot' : cleanPatch.secondaryPhoneOwner,
            thirdPhone: cur.thirdPhone || cleanPatch.thirdPhone || '',
            thirdPhoneOwner: cur.thirdPhone ? cur.thirdPhoneOwner || 'abbot' : cleanPatch.thirdPhoneOwner,
            photoUrl: cur.photoUrl || cleanPatch.photoUrl || '',
            enrollFormPhotoUrl: cleanPatch.enrollFormPhotoUrl || cur.enrollFormPhotoUrl || '',
            birthCertPhotoUrl: cleanPatch.birthCertPhotoUrl || cur.birthCertPhotoUrl || ''
          };
          merged += 1;
        } else {
          const profileObj = {
            id: `prof-${gKey}-scan-${ts}-${idx}`,
            ...cleanPatch
          };
          next[gKey].push(profileObj);
          normalizedNewEntries.push({ gradeKey: gKey, profile: profileObj });
          added += 1;
        }
      });

      if (added > 0 || merged > 0) {
        if (normalizedNewEntries.length > 0 && typeof onSyncScannedToMaster === 'function') {
          onSyncScannedToMaster({
            storageKey,
            nextGrades: next,
            entries: normalizedNewEntries
          });
          publishReturningStudentDirectory(activeYear, next).catch(() => {});
          showToast(
            merged > 0
              ? `បានបញ្ចូលថ្មី ${fmtNum(added)} អង្គ និងផ្គុំភ្ជាប់រូប ${fmtNum(merged)} អង្គ`
              : `បានបញ្ចូល ${fmtNum(added)} អង្គ + ភ្ជាប់រូបឯកសារស្វ័យប្រវត្តិ`
          );
        } else {
          commitGrades(
            next,
            merged > 0
              ? `បានផ្គុំបំពេញទិន្នន័យ និងភ្ជាប់រូបឯកសារជូន ${fmtNum(merged)} អង្គ រួចរាល់!`
              : `បានបញ្ចូលប្រវត្តិរូប ${fmtNum(added)} អង្គ/នាក់`
          );
        }
      }
    },
    [gradesData, gradeTab, commitGrades, fmtNum, onSyncScannedToMaster, storageKey, activeYear, showToast]
  );

  const handleInlineSaveHistoryRow = useCallback(
    (rowIdx, updatedRow) => {
      if (typeof onUpdateAdminReport !== 'function') return;
      const saved = (adminReports && adminReports[SCHOOL_HISTORY_STORAGE_KEY]) || {};
      const baseRows = (schoolHistoryModel.rows || []).map((r) => ({
        academicYear: r.academicYear,
        gradeKindergarten: r.gradeKindergarten,
        grade1: r.grade1,
        grade2: r.grade2,
        grade3: r.grade3,
        note: r.note || ''
      }));
      if (rowIdx < 0 || rowIdx >= baseRows.length) return;
      baseRows[rowIdx] = { ...baseRows[rowIdx], ...updatedRow };
      onUpdateAdminReport(SCHOOL_HISTORY_STORAGE_KEY, {
        ...saved,
        id: `admin-${SCHOOL_HISTORY_STORAGE_KEY}`,
        rows: baseRows,
        updatedAt: new Date().toISOString()
      });
      showToast('បានរក្សាទុកតារាងប្រវត្តិសាលា');
    },
    [onUpdateAdminReport, adminReports, schoolHistoryModel.rows, showToast]
  );

  const handleInlineDeleteHistoryRow = useCallback(
    (rowIdx, row) => {
      if (typeof onUpdateAdminReport !== 'function') return;
      if (!window.confirm(`លុបជួរឆ្នាំសិក្សា «${row?.academicYearDisplay || row?.academicYear || ''}» ចេញពីប្រវត្តិសាលា?`)) return;
      const saved = (adminReports && adminReports[SCHOOL_HISTORY_STORAGE_KEY]) || {};
      const baseRows = (schoolHistoryModel.rows || []).map((r) => ({
        academicYear: r.academicYear,
        gradeKindergarten: r.gradeKindergarten,
        grade1: r.grade1,
        grade2: r.grade2,
        grade3: r.grade3,
        note: r.note || ''
      }));
      const nextRows = baseRows.filter((_, i) => i !== rowIdx);
      onUpdateAdminReport(SCHOOL_HISTORY_STORAGE_KEY, {
        ...saved,
        id: `admin-${SCHOOL_HISTORY_STORAGE_KEY}`,
        rows: nextRows,
        updatedAt: new Date().toISOString()
      });
      showToast('បានលុបជួរចេញពីប្រវត្តិសាលា');
    },
    [onUpdateAdminReport, adminReports, schoolHistoryModel.rows, showToast]
  );

  const isRowRemovedFromActive = useCallback(
    (row) => {
      const nameKey = normalizeStudentNameKey(row?.name);
      return Boolean(
        row?.removedFromActive ||
          (activeMasterNameSet.size > 0 && nameKey && !activeMasterNameSet.has(nameKey))
      );
    },
    [activeMasterNameSet]
  );

  const removedInActiveGradeCount = useMemo(
    () => activeRows.filter((r) => isRowRemovedFromActive(r)).length,
    [activeRows, isRowRemovedFromActive]
  );

  const handleImportExcel = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const XLSX = await import('xlsx');
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const next = { ...gradesData };
      const mapSheets = [
        [/មត្តេយ្យ/, 'k'],
        [/ទី១|ទី ១|1/, 'g1'],
        [/ទី២|ទី ២|2/, 'g2'],
        [/ទី៣|ទី ៣|3/, 'g3']
      ];
      let importedTotal = 0;
      let skippedDupRows = 0;
      let clearedDupIds = 0;
      const seenNameDobKeys = new Set();
      const seenStudentIds = new Set();
      for (const sName of wb.SheetNames) {
        const hit = mapSheets.find(([re]) => re.test(sName));
        if (!hit) continue;
        const gKey = hit[1];
        const rows = XLSX.utils.sheet_to_json(wb.Sheets[sName], { header: 1, defval: '', raw: true });
        const headerCandidates = [rows[0] || [], rows[1] || [], rows[2] || [], rows[3] || []];
        const headerRowText = headerCandidates.flat().map((c) => String(c || ''));
        const hasSeparateParents = headerRowText.some((h) => h.includes('ឪពុក')) && headerRowText.some((h) => h.includes('ម្ដាយ') || h.includes('ម្តាយ'));
        const isLeadingIdCol =
          !hasSeparateParents &&
          headerCandidates.some((hr) => /\bid\b|សម្គាល់|អត្តលេខ/i.test(String(hr[1] || '').trim()));
        const hasStudentIdCol = !hasSeparateParents && headerRowText.some((h) => /\bid\b|សម្គាល់|អត្តលេខ/i.test(h));
        const list = [];
        for (let i = 2; i < rows.length; i++) {
          const r = rows[i] || [];
          const nameIdx = isLeadingIdCol ? 2 : 1;
          const name = String(r[nameIdx] || '').trim();
          if (!name || name.includes('គោត្តនាម')) continue;
          const dobIdx = isLeadingIdCol ? 5 : 4;
          let dob = String(r[dobIdx] || '').trim();
          if (typeof r[dobIdx] === 'number' && r[dobIdx] > 20000) {
            const d = XLSX.SSF.parse_date_code(r[dobIdx]);
            if (d) dob = `${String(d.d).padStart(2, '0')}/${String(d.m).padStart(2, '0')}/${d.y}`;
          }
          let studentId = toArabicDigits(
            isLeadingIdCol
              ? String(r[1] || '').trim()
              : hasStudentIdCol
                ? String(r[10] || '').trim()
                : ''
          ).trim();
          const nameKey = normalizeStudentNameKey(name);
          const dobKey = toArabicDigits(dob).replace(/\s+/g, '').trim();
          const dupRowKey = `${nameKey}|${dobKey}`;
          if (nameKey && seenNameDobKeys.has(dupRowKey)) {
            skippedDupRows += 1;
            continue;
          }
          if (nameKey) seenNameDobKeys.add(dupRowKey);
          if (studentId) {
            if (seenStudentIds.has(studentId)) {
              studentId = '';
              clearedDupIds += 1;
            } else {
              seenStudentIds.add(studentId);
            }
          }
          const fatherName = hasSeparateParents ? String(r[10] || '').trim() : '';
          const motherName = hasSeparateParents ? String(r[11] || '').trim() : '';
          const phoneColIdx = hasSeparateParents ? 12 : isLeadingIdCol || hasStudentIdCol ? 11 : 10;
          const rawPhone = toArabicDigits(String(r[phoneColIdx] || '')).replace(/[^0-9]/g, '');
          const off = isLeadingIdCol ? 1 : 0;
          list.push({
            id: `prof-${gKey}-imp-${list.length + 1}`,
            name,
            gender: String(r[2 + off] || 'បព្វជិត').trim(),
            status: String(r[3 + off] || '').trim() === 'ចាស' ? 'ចាស់' : (String(r[3 + off] || 'ថ្មី').trim() || 'ថ្មី'),
            dob,
            age: String(r[5 + off] || '').trim(),
            village: String(r[6 + off] || '').trim(),
            commune: String(r[7 + off] || '').trim(),
            district: String(r[8 + off] || '').trim(),
            province: String(r[9 + off] || '').trim(),
            studentId,
            fatherName,
            motherName,
            guardianPhone: /^[1-9]\d{7,9}$/.test(rawPhone) ? `0${rawPhone}` : rawPhone
          });
        }
        if (list.length > 0) {
          next[gKey] = list;
          importedTotal += list.length;
        }
      }
      if (importedTotal === 0) throw new Error('រកមិនឃើញទិន្នន័យប្រវត្តិរូបសមណសិស្សក្នុងឯកសារ Excel នេះទេ!');
      const dedupeNote =
        skippedDupRows > 0 || clearedDupIds > 0
          ? ` (បានច្រោះស្ទួន ${fmtNum(skippedDupRows)} ជួរ${clearedDupIds > 0 ? ` • ដក ID ជាន់ ${fmtNum(clearedDupIds)}` : ''})`
          : '';
      commitGrades(next, `បាន Import ប្រវត្តិរូបសមណសិស្ស ${fmtNum(importedTotal)} អង្គ/នាក់${dedupeNote}`);
    } catch (err) {
      alert(err?.message || 'មិនអាច Import ឯកសារ Excel បានទេ');
    }
  };

  const docId = isStatsTab
    ? 'printable-student-overall-stats'
    : isEnrollTab
      ? 'printable-student-enroll-form'
      : isProfilesTab
        ? isGuardianSheet
          ? 'printable-student-guardians-document'
          : 'printable-student-profiles-document'
        : 'printable-school-history-clone';
  const offId = isStatsTab
    ? 'offscreen-student-overall-stats'
    : isEnrollTab
      ? 'offscreen-student-enroll-form'
      : isProfilesTab
        ? isGuardianSheet
          ? 'offscreen-student-guardians-document'
          : 'offscreen-student-profiles-document'
        : 'offscreen-school-history-clone';

  const handleDownloadPdf = async () => {
    const el = document.getElementById(docId) || document.getElementById(offId);
    if (!el) return;
    setIsExportingPdf(true);
    try {
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      await exportElementToPdf(
        el,
        isStatsTab
          ? `${activeStatsPaperMeta.filePrefix}_${activeYear}.pdf`
          : isEnrollTab
            ? `ពាក្យសុំចុះឈ្មោះ_${isMobile ? 'ទម្រង់ទទេ' : selectedEnrollStudent?.name || 'ទម្រង់ទទេ'}_${activeYear}.pdf`
            : isProfilesTab
              ? isGuardianSheet
                ? `ព័ត៌មានអាណាព្យាបាល_${activeGradeLabel}_${activeYear}.pdf`
                : `ប្រវត្តិរូបសមណសិស្ស_${activeGradeLabel}_${activeYear}.pdf`
              : `ប្រវត្តិសង្ខេបសាលា_${activeYear}.pdf`,
        { isMobile }
      );
    } catch (err) {
      alert(err?.message || 'មិនអាចបង្កើតឯកសារ PDF បានទេ!');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownloadWord = async () => {
    if (isStatsTab) {
      const st = overallStats;
      if (selectedStatsPaper === 'comparison' && yearComparisonData) {
        const cmp = yearComparisonData;
        const yAKh = fmtNum(cmp.yearA);
        const yBKh = fmtNum(cmp.yearB);
        const rangeA = `${yAKh}-${fmtNum(cmp.yearA + 1)}`;
        const rangeB = `${yBKh}-${fmtNum(cmp.yearB + 1)}`;
        const fmtDiffW = (val, isCurr = false) => {
          const n = Number(val || 0);
          if (n === 0) return fmtNum(0);
          const absTxt = isCurr ? fmtNum(Math.abs(n).toLocaleString('en-US')) : fmtNum(Math.abs(n));
          return n > 0 ? `+${absTxt}` : `-${absTxt}`;
        };
        const fmtPctW = (p) => (p === null || p === undefined ? '—' : p === 0 ? `${fmtNum(0)}%` : p > 0 ? `+${fmtNum(p)}%` : `-${fmtNum(Math.abs(p))}%`);
        await exportGenericAdminDocToWord({
          fileName: `តារាងប្រៀបធៀបសមណសិស្ស_${cmp.yearA}_${cmp.yearB}.docx`,
          orientation: 'portrait',
          centeredKingdomHeader: true,
          hideRoyalHeader: false,
          mobileWysiwyg: isMobile,
          titleBlocks: [
            { text: `តារាងប្រៀបធៀបស្ថិតិសមណសិស្ស ឆ្នាំសិក្សា ${rangeA} និង ${rangeB}`, sizePt: DOC_TYPOGRAPHY.titleMain.wordPt, moul: true },
            { text: 'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម ខេត្តកំពង់ចាម', sizePt: DOC_TYPOGRAPHY.titleSchool.wordPt, moul: false }
          ],
          table: {
            colPercents: [15, 11.5, 11.5, 11.5, 11.5, 11.5, 10.5, 17],
            headerRows: [
              [
                { text: 'កម្រិតថ្នាក់', rowSpan: 2 },
                { text: `ឆ្នាំ ${rangeA}`, colSpan: 2 },
                { text: `ឆ្នាំ ${rangeB}`, colSpan: 2 },
                { text: 'កើន / ថយ', rowSpan: 2 },
                { text: 'ភាគរយ', rowSpan: 2 },
                { text: `ថ្មី / ចាស់ (${rangeB})`, rowSpan: 2 }
              ],
              [
                { text: 'សរុប', sub: true },
                { text: 'សកម្ម', sub: true },
                { text: 'សរុប', sub: true },
                { text: 'សកម្ម', sub: true }
              ]
            ],
            rows: [
              ...cmp.gradeRows.map((g) => [
                { text: g.label, align: 'left' },
                { text: fmtNum(g.totalA), align: 'center' },
                { text: fmtNum(g.activeA), align: 'center' },
                { text: fmtNum(g.totalB), align: 'center' },
                { text: fmtNum(g.activeB), align: 'center' },
                { text: fmtDiffW(g.diffTotal), align: 'center' },
                { text: fmtPctW(g.pctTotal), align: 'center' },
                { text: `${fmtNum(g.newB)} / ${fmtNum(g.oldB)}`, align: 'center' }
              ]),
              [
                { text: 'សរុបរួម', align: 'left' },
                { text: fmtNum(cmp.totals.totalA), align: 'center' },
                { text: fmtNum(cmp.totals.activeA), align: 'center' },
                { text: fmtNum(cmp.totals.totalB), align: 'center' },
                { text: fmtNum(cmp.totals.activeB), align: 'center' },
                { text: fmtDiffW(cmp.totals.diffTotal), align: 'center' },
                { text: fmtPctW(cmp.totals.pctTotal), align: 'center' },
                { text: `${fmtNum(cmp.totals.newB)} / ${fmtNum(cmp.totals.oldB)}`, align: 'center' }
              ]
            ]
          },
          afterTableParagraphs: cmp.indicatorRows.map((ind) => ({
            text: `• ${ind.label}៖ ឆ្នាំ ${rangeA} = ${ind.isCurrency ? fmtNum(Number(ind.valA || 0).toLocaleString('en-US')) : fmtNum(ind.valA)} ${ind.unit} | ឆ្នាំ ${rangeB} = ${ind.isCurrency ? fmtNum(Number(ind.valB || 0).toLocaleString('en-US')) : fmtNum(ind.valB)} ${ind.unit} (${fmtDiffW(ind.diff, ind.isCurrency)} ${ind.unit})`,
            bold: ind.id === 'total' || ind.id === 'active',
            sizePt: DOC_TYPOGRAPHY.signatureDate.wordPt,
            align: 'left'
          }))
        });
        return;
      }
      if (selectedStatsPaper !== 'summary') {
        const listRows = st.lists[selectedStatsPaper] || [];
        const isPrevOnly = activeStatsPaperMeta.isPrevYearList;
        await exportGenericAdminDocToWord({
          fileName: `${activeStatsPaperMeta.filePrefix}_${activeYear}.docx`,
          orientation: 'portrait',
          centeredKingdomHeader: true,
          hideRoyalHeader: false,
          mobileWysiwyg: isMobile,
          titleBlocks: [
            { text: activeStatsPaperMeta.title, sizePt: DOC_TYPOGRAPHY.titleMain.wordPt, moul: true },
            { text: 'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម ខេត្តកំពង់ចាម', sizePt: DOC_TYPOGRAPHY.titleSchool.wordPt, moul: false }
          ],
          table: {
            colPercents: isPrevOnly ? [5.2, 19.3, 10, 9, 27.5, 13, 16] : [5.2, 19.3, 8.5, 9, 29, 13, 16],
            headerRows: [
              [
                { text: 'ល.រ' },
                { text: 'គោត្តនាម-នាម' },
                { text: isPrevOnly ? 'ថ្នាក់ឆ្នាំមុន' : 'ថ្នាក់' },
                { text: 'ID សម្គាល់' },
                { text: 'ស្ថានភាព / កំណត់សម្គាល់' },
                { text: 'រាជធានី/ខេត្ត' },
                { text: 'លេខទូរស័ព្ទ' }
              ]
            ],
            rows: listRows.map((s, idx) => [
              { text: fmtNum(idx + 1), align: 'center' },
              { text: s.name || '', align: 'left' },
              { text: (isPrevOnly ? s.__prevGradeShort || s.__gradeShort : s.__gradeShort) || '—', align: 'center' },
              { text: s.studentId || '—', align: 'center' },
              { text: buildStatsRowStatusNote(s, selectedStatsPaper), align: 'left' },
              { text: s.province || '—', align: 'center' },
              { text: s.guardianPhone ? fmtNum(s.guardianPhone) : '—', align: 'center' }
            ])
          },
          afterTableParagraphs: [
            {
              text: `សរុបចំនួន៖ ${fmtNum(listRows.length)} អង្គ/នាក់`,
              bold: true,
              sizePt: DOC_TYPOGRAPHY.signatureDate.wordPt,
              align: 'left'
            }
          ]
        });
        return;
      }
      const t = st.totals;
      const hasPrev = st.hasPrevYearComparison;
      const colPercents = hasPrev ? [18, 10, 10, 9, 9, 10, 10, 12, 12] : [22, 14, 13, 13, 13, 13, 12];
      const headerRow = hasPrev
        ? [
            { text: 'កម្រិតថ្នាក់' },
            { text: `ឆ្នាំ ${fmtNum(st.prevYear)}` },
            { text: `ឆ្នាំ ${fmtNum(st.year)}` },
            { text: 'ថ្មី' },
            { text: 'ចាស់' },
            { text: 'មិនទាន់មក' },
            { text: 'បង់រួច' },
            { text: 'មិនទាន់បង់' },
            { text: 'រង់ចាំ ID' }
          ]
        : [
            { text: 'កម្រិតថ្នាក់' },
            { text: 'សរុប' },
            { text: 'សិស្សថ្មី' },
            { text: 'សិស្សចាស់' },
            { text: 'បង់លុយរួច' },
            { text: 'មិនទាន់បង់' },
            { text: 'រង់ចាំ ID' }
          ];
      const bodyRows = [
        ...st.gradeBreakdown.map((g) =>
          hasPrev
            ? [
                { text: g.label, align: 'left' },
                { text: fmtNum(g.prevActive), align: 'center' },
                { text: fmtNum(g.currentTotal), align: 'center' },
                { text: fmtNum(g.newCount), align: 'center' },
                { text: fmtNum(g.oldCount), align: 'center' },
                { text: g.gradeKey === 'g3' ? '—' : fmtNum(g.notYetFromPrev), align: 'center' },
                { text: fmtNum(g.paidCount), align: 'center' },
                { text: fmtNum(g.unpaidCount), align: 'center' },
                { text: fmtNum(g.pendingIdCount), align: 'center' }
              ]
            : [
                { text: g.label, align: 'left' },
                { text: fmtNum(g.currentTotal), align: 'center' },
                { text: fmtNum(g.newCount), align: 'center' },
                { text: fmtNum(g.oldCount), align: 'center' },
                { text: fmtNum(g.paidCount), align: 'center' },
                { text: fmtNum(g.unpaidCount), align: 'center' },
                { text: fmtNum(g.pendingIdCount), align: 'center' }
              ]
        ),
        hasPrev
          ? [
              { text: 'សរុបរួម', align: 'left' },
              { text: fmtNum(t.prevActiveAll), align: 'center' },
              { text: fmtNum(t.currentTotal), align: 'center' },
              { text: fmtNum(t.newCount), align: 'center' },
              { text: fmtNum(t.oldCount), align: 'center' },
              { text: fmtNum(t.notYetEnrolledCount), align: 'center' },
              { text: fmtNum(t.paidCount), align: 'center' },
              { text: fmtNum(t.unpaidCount), align: 'center' },
              { text: fmtNum(t.pendingIdCount), align: 'center' }
            ]
          : [
              { text: 'សរុបរួម', align: 'left' },
              { text: fmtNum(t.currentTotal), align: 'center' },
              { text: fmtNum(t.newCount), align: 'center' },
              { text: fmtNum(t.oldCount), align: 'center' },
              { text: fmtNum(t.paidCount), align: 'center' },
              { text: fmtNum(t.unpaidCount), align: 'center' },
              { text: fmtNum(t.pendingIdCount), align: 'center' }
            ]
      ];
      await exportGenericAdminDocToWord({
        fileName: `ស្ថិតិរួមសមណសិស្ស_${activeYear}.docx`,
        orientation: 'portrait',
        centeredKingdomHeader: true,
        hideRoyalHeader: false,
        mobileWysiwyg: isMobile,
        titleBlocks: [
          { text: `របាយការណ៍ស្ថិតិរួមសមណសិស្ស ឆ្នាំសិក្សា ${academicYearRange}`, sizePt: DOC_TYPOGRAPHY.titleMain.wordPt, moul: true },
          { text: 'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម ខេត្តកំពង់ចាម', sizePt: DOC_TYPOGRAPHY.titleSchool.wordPt, moul: false }
        ],
        table: {
          colPercents,
          headerRows: [headerRow],
          rows: bodyRows
        },
        afterTableParagraphs: [
          {
            text: `• សរុបសមណសិស្ស៖ ${fmtNum(t.currentTotal)} អង្គ (សិស្សថ្មី ${fmtNum(t.newCount)} អង្គ • សិស្សចាស់ ${fmtNum(t.oldCount)} អង្គ • បង់លុយរួច ${fmtNum(t.paidCount)} អង្គ)`,
            bold: true,
            sizePt: DOC_TYPOGRAPHY.signatureDate.wordPt,
            align: 'left'
          },
          ...(hasPrev
            ? [
                {
                  text: `• សិស្សឆ្នាំមុនមិនទាន់មកចុះឈ្មោះ៖ ${fmtNum(t.notYetEnrolledCount)} អង្គ (មិនរាប់អ្នកចប់ទី៣ ${fmtNum(t.graduatedPrevCount)} អង្គ) • ធ្លាប់លុបឈ្មោះត្រឡប់មកវិញ៖ ${fmtNum(t.prevRemovedReturnedCount)} អង្គ`,
                  bold: false,
                  sizePt: DOC_TYPOGRAPHY.signatureDate.wordPt,
                  align: 'left'
                }
              ]
            : []),
          {
            text: `• ឯកសារ & ព័ត៌មានខ្វះ៖ ខ្វះរូប ៤×៦ ${fmtNum(t.missingPhoto4x6Count)} • ខ្វះលេខ ${fmtNum(t.missingPhoneCount ?? 0)} • ខ្វះឈ្មោះ ម/ឪ ${fmtNum(t.missingParentNameCount ?? 0)} • ខ្វះក្រដាសចុះឈ្មោះ ${fmtNum(t.missingEnrollFormCount)} • ខ្វះសំបុត្រកំណើត ${fmtNum(t.missingBirthCertCount)}`,
            bold: false,
            sizePt: DOC_TYPOGRAPHY.signatureDate.wordPt,
            align: 'left'
          }
        ]
      });
      return;
    }
    if (isEnrollTab) {
      const targetEnrollStu = isMobile ? null : selectedEnrollStudent;
      await exportStudentEnrollFormToWord(targetEnrollStu, {
        gradeKey: targetEnrollStu?.__gradeKey || '',
        activeYear,
        useKhmerNumerals,
        fileName: `ពាក្យសុំចុះឈ្មោះ_${targetEnrollStu?.name || 'ទម្រង់ទទេ'}_${activeYear}.docx`,
        mobileWysiwyg: isMobile,
        template: liveEnrollFormTemplate
      });
      return;
    }
    if (!isProfilesTab) {
      await exportSchoolHistoryToWord(liveSchoolHistoryModel, { mobileWysiwyg: isMobile });
      return;
    }
    const exportRows = searchQuery || statusFilter !== 'all' ? filteredRows : activeRows;
    if (isGuardianSheet) {
      const hasParentsCnt = exportRows.filter((r) => Boolean(String(r.fatherName || '').trim() || String(r.motherName || '').trim())).length;
      const hasAbbotCnt = exportRows.filter((r) => Boolean(String(r.abbotName || '').trim())).length;
      await exportGenericAdminDocToWord({
        fileName: `ព័ត៌មានអាណាព្យាបាល_${activeGradeLabel}_${activeYear}.docx`,
        orientation: 'landscape',
        centeredKingdomHeader: false,
        hideRoyalHeader: true,
        mobileWysiwyg: isMobile,
        titleBlocks: [
          { text: `បញ្ជីព័ត៌មានអាណាព្យាបាលសមណសិស្ស ${activeGradeLabel} ឆ្នាំសិក្សា ${academicYearRange}`, sizePt: 12.5, moul: true },
          { text: 'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម ខេត្តកំពង់ចាម', sizePt: 10.5, moul: false }
        ],
        table: {
          colPercents: [3.5, 15.5, 25.5, 10, 10, 10, 9.5, 16],
          headerRows: [
            [
              { text: 'ល.រ', rowSpan: 2 },
              { text: 'គោត្តនាម-នាម', rowSpan: 2 },
              { text: 'ឈ្មោះអាណាព្យាបាល', rowSpan: 2 },
              { text: 'ទីតាំង/អាសយដ្ឋានអាណាព្យាបាល', colSpan: 4 },
              { text: 'លេខទូរស័ព្ទ', rowSpan: 2 }
            ],
            [
              { text: 'ភូមិ', sub: true },
              { text: 'ឃុំ/សង្កាត់', sub: true },
              { text: 'ស្រុក/ខណ្ឌ', sub: true },
              { text: 'រាជធានី/ខេត្ត', sub: true }
            ]
          ],
          rows: exportRows.map((r, i) => [
            { text: fmtNum(i + 1), align: 'center' },
            { text: r.name, align: 'left' },
            { text: formatGuardianNamesMultiline(r), align: 'left' },
            { text: formatGuardianAddrFieldMultiline(r, 'Village'), align: 'center' },
            { text: formatGuardianAddrFieldMultiline(r, 'Commune'), align: 'center' },
            { text: formatGuardianAddrFieldMultiline(r, 'District'), align: 'center' },
            { text: formatGuardianAddrFieldMultiline(r, 'Province'), align: 'center' },
            { text: formatGuardianPhonesMultiline(r, fmtNum), align: 'center' }
          ])
        },
        afterTableParagraphs: [
          {
            text: `សរុបសមណសិស្ស${activeGradeLabel}៖ ${fmtNum(exportRows.length)} អង្គ/នាក់ (មានឈ្មោះឪពុកម្ដាយ ${fmtNum(hasParentsCnt)} • មានឈ្មោះព្រះគ្រូចៅអធិការ ${fmtNum(hasAbbotCnt)})`,
            bold: true,
            sizePt: 10.5,
            align: 'left'
          },
          {
            text: GUARDIAN_PHONE_LEGEND,
            bold: false,
            sizePt: 9.5,
            align: 'left'
          }
        ]
      });
      return;
    }
    await exportGenericAdminDocToWord({
      fileName: `ប្រវត្តិរូបសមណសិស្ស_${activeGradeLabel}_${activeYear}.docx`,
      orientation: 'landscape',
      centeredKingdomHeader: false,
      hideRoyalHeader: true,
      mobileWysiwyg: isMobile,
      titleBlocks: [
        { text: `ប្រវត្តិរូបសមណសិស្ស ${activeGradeLabel} ឆ្នាំសិក្សា ${academicYearRange}`, sizePt: 12.5, moul: true },
        { text: 'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម ខេត្តកំពង់ចាម', sizePt: 10.5, moul: false }
      ],
      table: {
        colPercents: [3.5, 5.5, 15, 5.5, 4.5, 9, 4, 10.5, 10.5, 10.5, 10.5, 11],
        headerRows: [
          [
            { text: 'ល.រ', rowSpan: 2 },
            { text: 'ID', rowSpan: 2 },
            { text: 'គោត្តនាម-នាម', rowSpan: 2 },
            { text: 'ភេទ', rowSpan: 2 },
            { text: 'សិស្ស', rowSpan: 2 },
            { text: 'ថ្ងៃខែឆ្នាំកំណើត', rowSpan: 2 },
            { text: 'អាយុ', rowSpan: 2 },
            { text: 'ទីកន្លែងកំណើត', colSpan: 4 },
            { text: 'លេខទូរស័ព្ទ', rowSpan: 2 }
          ],
          [
            { text: 'ភូមិ', sub: true },
            { text: 'ឃុំ/សង្កាត់', sub: true },
            { text: 'ស្រុក/ខណ្ឌ', sub: true },
            { text: 'រាជធានី/ខេត្ត', sub: true }
          ]
        ],
        rows: exportRows.map((r, i) => [
          { text: fmtNum(i + 1), align: 'center' },
          { text: r.studentId || '', align: 'center' },
          { text: r.name, align: 'left' },
          { text: r.gender, align: 'center' },
          { text: r.status, align: 'center' },
          { text: fmtNum(r.dob), align: 'center' },
          { text: fmtNum(r.age), align: 'center' },
          { text: r.village, align: 'center' },
          { text: r.commune, align: 'center' },
          { text: r.district, align: 'center' },
          { text: r.province, align: 'center' },
          { text: fmtNum(r.guardianPhone), align: 'center' }
        ])
      },
      afterTableParagraphs: [
        {
          text: `សរុបសមណសិស្ស${activeGradeLabel}៖ ${fmtNum(exportRows.length)} អង្គ/នាក់`,
          bold: true,
          sizePt: 10.5,
          align: 'left'
        }
      ]
    });
  };

  const handleDownloadExcel = async () => {
    if (isStatsTab) {
      const st = overallStats;
      const t = st.totals;
      const summaryRows = [
        ...st.gradeBreakdown.map((g) => [
          g.label,
          st.hasPrevYearComparison ? fmtNum(g.prevActive) : '—',
          fmtNum(g.currentTotal),
          fmtNum(g.newCount),
          fmtNum(g.oldCount),
          st.hasPrevYearComparison ? (g.gradeKey === 'g3' ? '—' : fmtNum(g.notYetFromPrev)) : '—',
          fmtNum(g.paidCount),
          fmtNum(g.unpaidCount),
          fmtNum(g.pendingIdCount)
        ]),
        [
          'សរុបរួម',
          st.hasPrevYearComparison ? fmtNum(t.prevActiveAll) : '—',
          fmtNum(t.currentTotal),
          fmtNum(t.newCount),
          fmtNum(t.oldCount),
          st.hasPrevYearComparison ? fmtNum(t.notYetEnrolledCount) : '—',
          fmtNum(t.paidCount),
          fmtNum(t.unpaidCount),
          fmtNum(t.pendingIdCount)
        ]
      ];
      const notYetRows = st.lists.notYetEnrolled.map((s, i) => [
        fmtNum(i + 1),
        s.name || '',
        s.__prevGradeLabel || '',
        s.__expectedNextGrade || '',
        s.studentId || '',
        s.guardianPhone ? fmtNum(s.guardianPhone) : '',
        s.province || ''
      ]);
      const removedTrackingRows = [
        ...st.lists.prevRemovedReturned.map((s) => ({
          ...s,
          __statusText: 'ត្រឡប់មកចុះឈ្មោះវិញ',
          __gradeInfo: `${s.__prevGradeShort} → ${s.__currentGradeLabel}`
        })),
        ...(st.hasPrevYearComparison ? st.lists.prevRemovedStillOut : st.lists.removedCurrent).map((s) => ({
          ...s,
          __statusText: st.hasPrevYearComparison ? 'ធ្លាប់លុបឆ្នាំមុន (មិនទាន់ត្រឡប់)' : 'លុបឈ្មោះ/បោះបង់ឆ្នាំនេះ',
          __gradeInfo: s.__prevGradeLabel || s.__gradeLabel || ''
        }))
      ].map((s, i) => [
        fmtNum(i + 1),
        s.name || '',
        s.__gradeInfo,
        s.__statusText,
        s.studentId || '',
        s.guardianPhone ? fmtNum(s.guardianPhone) : '',
        s.province || ''
      ]);
      const provRows = st.demographics.byProvince.map((p, i) => [fmtNum(i + 1), p.label, fmtNum(p.count)]);

      await exportMultiSheetAdminExcel(
        [
          {
            sheetName: 'សង្ខេបតាមថ្នាក់',
            orientation: 'landscape',
            titleLines: [
              `របាយការណ៍ស្ថិតិរួមសមណសិស្ស ឆ្នាំសិក្សា ${academicYearRange}`,
              'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម ខេត្តកំពង់ចាម'
            ],
            colWidths: [18, 13, 13, 11, 11, 13, 12, 12, 12],
            headerRows: [
              [
                { text: 'កម្រិតថ្នាក់' },
                { text: `ឆ្នាំ ${fmtNum(st.prevYear)}` },
                { text: `ឆ្នាំ ${fmtNum(st.year)} សរុប` },
                { text: 'សិស្សថ្មី' },
                { text: 'សិស្សចាស់' },
                { text: 'មិនទាន់មក' },
                { text: 'បង់លុយរួច' },
                { text: 'មិនទាន់បង់' },
                { text: 'រង់ចាំ ID' }
              ]
            ],
            colAligns: ['left', 'center', 'center', 'center', 'center', 'center', 'center', 'center', 'center'],
            rows: summaryRows,
            afterTableLines: [
              `សរុបទឹកប្រាក់ចុះឈ្មោះបានទទួល៖ ${fmtNum(Number(t.totalCollectedKhr || 0).toLocaleString('en-US'))} រៀល • ធ្លាប់លុបត្រឡប់មកវិញ៖ ${fmtNum(t.prevRemovedReturnedCount)} អង្គ`
            ]
          },
          {
            sheetName: 'ប្រៀបធៀបឆ្នាំ',
            orientation: 'landscape',
            titleLines: [
              `តារាងប្រៀបធៀបស្ថិតិសមណសិស្ស ឆ្នាំសិក្សា ${fmtNum(yearComparisonData.yearA)}-${fmtNum(yearComparisonData.yearA + 1)} និង ${fmtNum(yearComparisonData.yearB)}-${fmtNum(yearComparisonData.yearB + 1)}`,
              'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម ខេត្តកំពង់ចាម'
            ],
            colWidths: [18, 14, 14, 14, 14, 12, 11, 20],
            headerRows: [
              [
                { text: 'កម្រិតថ្នាក់', rowSpan: 2 },
                { text: `ឆ្នាំ ${fmtNum(yearComparisonData.yearA)}-${fmtNum(yearComparisonData.yearA + 1)}`, colSpan: 2 },
                { text: `ឆ្នាំ ${fmtNum(yearComparisonData.yearB)}-${fmtNum(yearComparisonData.yearB + 1)}`, colSpan: 2 },
                { text: 'កើន / ថយ', rowSpan: 2 },
                { text: 'ភាគរយ (%)', rowSpan: 2 },
                { text: `ថ្មី / ចាស់ (${fmtNum(yearComparisonData.yearB)}-${fmtNum(yearComparisonData.yearB + 1)})`, rowSpan: 2 }
              ],
              [
                { text: 'សរុប', sub: true },
                { text: 'សកម្ម', sub: true },
                { text: 'សរុប', sub: true },
                { text: 'សកម្ម', sub: true }
              ]
            ],
            colAligns: ['left', 'center', 'center', 'center', 'center', 'center', 'center', 'center'],
            rows: [
              ...yearComparisonData.gradeRows.map((g) => [
                g.label,
                fmtNum(g.totalA),
                fmtNum(g.activeA),
                fmtNum(g.totalB),
                fmtNum(g.activeB),
                g.diffTotal > 0 ? `+${fmtNum(g.diffTotal)}` : g.diffTotal < 0 ? `-${fmtNum(Math.abs(g.diffTotal))}` : fmtNum(0),
                g.pctTotal === null ? '—' : g.pctTotal > 0 ? `+${fmtNum(g.pctTotal)}%` : g.pctTotal < 0 ? `-${fmtNum(Math.abs(g.pctTotal))}%` : `${fmtNum(0)}%`,
                `${fmtNum(g.newB)} / ${fmtNum(g.oldB)}`
              ]),
              [
                'សរុបរួម',
                fmtNum(yearComparisonData.totals.totalA),
                fmtNum(yearComparisonData.totals.activeA),
                fmtNum(yearComparisonData.totals.totalB),
                fmtNum(yearComparisonData.totals.activeB),
                yearComparisonData.totals.diffTotal > 0
                  ? `+${fmtNum(yearComparisonData.totals.diffTotal)}`
                  : yearComparisonData.totals.diffTotal < 0
                    ? `-${fmtNum(Math.abs(yearComparisonData.totals.diffTotal))}`
                    : fmtNum(0),
                yearComparisonData.totals.pctTotal === null
                  ? '—'
                  : yearComparisonData.totals.pctTotal > 0
                    ? `+${fmtNum(yearComparisonData.totals.pctTotal)}%`
                    : yearComparisonData.totals.pctTotal < 0
                      ? `-${fmtNum(Math.abs(yearComparisonData.totals.pctTotal))}%`
                      : `${fmtNum(0)}%`,
                `${fmtNum(yearComparisonData.totals.newB)} / ${fmtNum(yearComparisonData.totals.oldB)}`
              ]
            ]
          },
          {
            sheetName: 'មិនទាន់ចុះឈ្មោះ',
            orientation: 'landscape',
            titleLines: [
              `បញ្ជីសមណសិស្សឆ្នាំ ${fmtNum(st.prevYear)} មិនទាន់មកចុះឈ្មោះឆ្នាំ ${fmtNum(st.year)}`,
              `សរុប ${fmtNum(notYetRows.length)} អង្គ (មិនរាប់អ្នកចប់ថ្នាក់ទី៣)`
            ],
            colWidths: [7, 24, 15, 16, 13, 18, 16],
            headerRows: [[{ text: 'ល.រ' }, { text: 'គោត្តនាម-នាម' }, { text: 'ថ្នាក់ឆ្នាំមុន' }, { text: 'ត្រូវឡើងថ្នាក់' }, { text: 'ID សម្គាល់' }, { text: 'លេខទូរស័ព្ទ' }, { text: 'ខេត្ត' }]],
            colAligns: ['center', 'left', 'center', 'center', 'center', 'center', 'center'],
            rows: notYetRows.length > 0 ? notYetRows : [['—', 'គ្មានសិស្សមិនទាន់ចុះឈ្មោះទេ', '', '', '', '', '']]
          },
          {
            sheetName: 'លុបឈ្មោះ-ត្រឡប់វិញ',
            orientation: 'landscape',
            titleLines: [
              `តាមដានសមណសិស្សលុបឈ្មោះ និងត្រឡប់មកចុះឈ្មោះវិញ ឆ្នាំសិក្សា ${academicYearRange}`,
              `ត្រឡប់មកវិញ ${fmtNum(t.prevRemovedReturnedCount)} អង្គ`
            ],
            colWidths: [7, 24, 18, 28, 13, 18, 16],
            headerRows: [[{ text: 'ល.រ' }, { text: 'គោត្តនាម-នាម' }, { text: 'ថ្នាក់' }, { text: 'ស្ថានភាព' }, { text: 'ID សម្គាល់' }, { text: 'លេខទូរស័ព្ទ' }, { text: 'ខេត្ត' }]],
            colAligns: ['center', 'left', 'center', 'left', 'center', 'center', 'center'],
            rows: removedTrackingRows.length > 0 ? removedTrackingRows : [['—', 'គ្មានទិន្នន័យ', '', '', '', '', '']]
          },
          {
            sheetName: 'តាមខេត្ត',
            orientation: 'portrait',
            titleLines: [`ស្ថិតិសមណសិស្សតាមរាជធានី / ខេត្ត ឆ្នាំសិក្សា ${academicYearRange}`],
            colWidths: [8, 28, 16],
            headerRows: [[{ text: 'ល.រ' }, { text: 'រាជធានី / ខេត្ត' }, { text: 'ចំនួន (អង្គ/នាក់)' }]],
            colAligns: ['center', 'left', 'center'],
            rows: provRows.length > 0 ? provRows : [['—', 'មិនទាន់មានទិន្នន័យ', '០']]
          }
        ],
        `ស្ថិតិរួមសមណសិស្ស_${activeYear}.xlsx`
      );
      return;
    }
    if (!isProfilesTab) {
      await exportSchoolHistoryToExcel(liveSchoolHistoryModel, {}, { mobileWysiwyg: isMobile });
      return;
    }
    if (isGuardianSheet) {
      const sheets = [
        ['k', 'មត្តេយ្យ'],
        ['g1', 'ថ្នាក់ទី១'],
        ['g2', 'ថ្នាក់ទី២'],
        ['g3', 'ថ្នាក់ទី៣']
      ].map(([gKey, label]) => {
        const gRows = gradesData[gKey] || [];
        const hasParentsCnt = gRows.filter((r) => Boolean(String(r.fatherName || '').trim() || String(r.motherName || '').trim())).length;
        const hasAbbotCnt = gRows.filter((r) => Boolean(String(r.abbotName || '').trim())).length;
        const rowsData = gRows.map((r, i) => [
          fmtNum(i + 1),
          r.name,
          formatGuardianNamesMultiline(r),
          formatGuardianAddrFieldMultiline(r, 'Village'),
          formatGuardianAddrFieldMultiline(r, 'Commune'),
          formatGuardianAddrFieldMultiline(r, 'District'),
          formatGuardianAddrFieldMultiline(r, 'Province'),
          formatGuardianPhonesMultiline(r, fmtNum)
        ]);
        return {
          sheetName: label,
          orientation: 'landscape',
          titleLines: [
            `បញ្ជីព័ត៌មានអាណាព្យាបាលសមណសិស្ស ${label} ឆ្នាំសិក្សា ${academicYearRange}`,
            'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម ខេត្តកំពង់ចាម'
          ],
          colWidths: [6, 22, 32, 14, 14, 14, 14, 22],
          headerRows: [
            [
              { text: 'ល.រ', rowSpan: 2 },
              { text: 'គោត្តនាម-នាម', rowSpan: 2 },
              { text: 'ឈ្មោះអាណាព្យាបាល', rowSpan: 2 },
              { text: 'ទីតាំង/អាសយដ្ឋានអាណាព្យាបាល', colSpan: 4 },
              { text: 'លេខទូរស័ព្ទ', rowSpan: 2 }
            ],
            [
              { text: 'ភូមិ', sub: true },
              { text: 'ឃុំ/សង្កាត់', sub: true },
              { text: 'ស្រុក/ខណ្ឌ', sub: true },
              { text: 'រាជធានី/ខេត្ត', sub: true }
            ]
          ],
          colAligns: ['center', 'left', 'left', 'center', 'center', 'center', 'center', 'center'],
          rows: rowsData,
          afterTableLines: [
            `សរុបសមណសិស្ស${label}៖ ${fmtNum(gRows.length)} អង្គ/នាក់ (មានឈ្មោះឪពុកម្ដាយ ${fmtNum(hasParentsCnt)} • មានឈ្មោះព្រះគ្រូចៅអធិការ ${fmtNum(hasAbbotCnt)})`,
            GUARDIAN_PHONE_LEGEND
          ]
        };
      });
      await exportMultiSheetAdminExcel(sheets, `ព័ត៌មានអាណាព្យាបាល៤ថ្នាក់_${activeYear}.xlsx`);
      return;
    }
    const sheets = [
      ['k', 'មត្តេយ្យ'],
      ['g1', 'ថ្នាក់ទី១'],
      ['g2', 'ថ្នាក់ទី២'],
      ['g3', 'ថ្នាក់ទី៣']
    ].map(([gKey, label]) => {
      const gRows = gradesData[gKey] || [];
      return {
        sheetName: label,
        orientation: 'landscape',
        titleLines: [
          `ប្រវត្តិរូបសមណសិស្ស ${label} ឆ្នាំសិក្សា ${academicYearRange}`,
          'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម ខេត្តកំពង់ចាម'
        ],
        colWidths: [6, 9, 22, 9, 8, 14, 7, 15, 15, 15, 15, 16],
        headerRows: [
          [
            { text: 'ល.រ', rowSpan: 2 },
            { text: 'ID', rowSpan: 2 },
            { text: 'គោត្តនាម-នាម', rowSpan: 2 },
            { text: 'ភេទ', rowSpan: 2 },
            { text: 'សិស្ស', rowSpan: 2 },
            { text: 'ថ្ងៃខែឆ្នាំកំណើត', rowSpan: 2 },
            { text: 'អាយុ', rowSpan: 2 },
            { text: 'ទីកន្លែងកំណើត', colSpan: 4 },
            { text: 'លេខទូរស័ព្ទ', rowSpan: 2 }
          ],
          [
            { text: 'ភូមិ', sub: true },
            { text: 'ឃុំ/សង្កាត់', sub: true },
            { text: 'ស្រុក/ខណ្ឌ', sub: true },
            { text: 'រាជធានី/ខេត្ត', sub: true }
          ]
        ],
        colAligns: ['center', 'center', 'left', 'center', 'center', 'center', 'center', 'center', 'center', 'center', 'center', 'center'],
        rows: gRows.map((r, i) => [
          fmtNum(i + 1),
          r.studentId || '',
          r.name,
          r.gender,
          r.status,
          fmtNum(r.dob),
          fmtNum(r.age),
          r.village,
          r.commune,
          r.district,
          r.province,
          fmtNum(r.guardianPhone)
        ]),
        afterTableLines: [`សរុបសមណសិស្ស${label}៖ ${fmtNum(gRows.length)} អង្គ/នាក់`]
      };
    });
    await exportMultiSheetAdminExcel(sheets, `ប្រវត្តិរូបសមណសិស្ស៤ថ្នាក់_${activeYear}.xlsx`);
  };

  const showMobileCards = isMobile && !mobilePreviewA4;

  useRegisterMobileSubTabs('history_profile', isMobile, {
    activeId: mainTab,
    tabs: [
      {
        id: 'profiles',
        label: 'ប្រវត្តិសិស្ស',
        icon: Users,
        iconColor: '#334155',
        iconBg: '#e2e8f0',
        activeGrad: 'linear-gradient(135deg, #475569 0%, #1e293b 100%)',
        activeBg: '#f1f5f9',
        activeBorder: '#94a3b8',
        glow: 'rgba(30, 41, 59, 0.3)',
        badge: fmtNum(totalAllGrades)
      },
      {
        id: 'enroll',
        label: 'ចុះឈ្មោះ',
        icon: FileText,
        iconColor: '#0284c7',
        iconBg: '#e0f2fe',
        activeGrad: 'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)',
        activeBg: '#f0f9ff',
        activeBorder: '#7dd3fc',
        glow: 'rgba(2, 132, 199, 0.3)',
        badge: null
      },
      {
        id: 'scan',
        label: 'Scan',
        icon: Camera,
        iconColor: '#4f46e5',
        iconBg: '#e0e7ff',
        activeGrad: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)',
        activeBg: '#eef2ff',
        activeBorder: '#a5b4fc',
        glow: 'rgba(79, 70, 229, 0.3)',
        badge: pendingScanCount > 0 ? fmtNum(pendingScanCount) : null
      },
      {
        id: 'stats',
        label: 'ស្ថិតិរួម',
        icon: BarChart3,
        iconColor: '#0d9488',
        iconBg: '#ccfbf1',
        activeGrad: 'linear-gradient(135deg, #14b8a6 0%, #0f766e 100%)',
        activeBg: '#f0fdfa',
        activeBorder: '#5eead4',
        glow: 'rgba(15, 118, 110, 0.3)',
        badge:
          overallStats.hasPrevYearComparison && overallStats.totals.notYetEnrolledCount > 0
            ? fmtNum(overallStats.totals.notYetEnrolledCount)
            : null
      },
      {
        id: 'school_history',
        label: 'ប្រវត្តិសាលា',
        icon: BookOpen,
        iconColor: '#b45309',
        iconBg: '#fef3c7',
        activeGrad: 'linear-gradient(135deg, #d97706 0%, #b45309 100%)',
        activeBg: '#fffbeb',
        activeBorder: '#fcd34d',
        glow: 'rgba(180, 83, 9, 0.3)',
        badge: null
      }
    ],
    onSelect: (tabId) => {
      if (tabId !== 'school_history' && isEditingHistory) handleCloseHistoryEditor(true);
      setMainTab(tabId);
    }
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: isMobile ? 10 : 14 }}>
      <PhotoStorageAlertBanner canEdit={canEdit} isMobile={isMobile} />
      <input ref={fileInputRef} type="file" accept=".xlsx,.xlsm,.xls" onChange={handleImportExcel} style={{ display: 'none' }} />

      {/* Top Toolbar (Unified ExamApplicationView Gold-Standard Layout; hidden on Mobile Scan tab so capture buttons sit cleanly at the top) */}
      {!(isMobile && isScanTab) && (
      <div
        className="no-print admin-report-paper-shift"
        style={{
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: 16,
          padding: isMobile ? '9px 10px' : '16px 20px',
          boxShadow: '0 2px 10px rgba(15, 23, 42, 0.05)',
          ...(pcDockedLayout.isDocked ? pcDockedLayout.boxStyle : {})
        }}
      >
        {/* Row 1: 5 Full-Width Segmented Mode Tabs (PC only; Mobile uses fixed Bottom Navigation Bar) */}
        {!isMobile && (
        <div
          role="tablist"
          aria-label="ផ្នែកប្រវត្តិរូបសិស្ស ស្ថិតិរួម និងប្រវត្តិសាលា"
          style={
            isMobile
              ? {
                  display: 'flex',
                  alignItems: 'center',
                  gap: 5,
                  overflowX: 'auto',
                  scrollbarWidth: 'none',
                  paddingBottom: isScanTab ? 0 : 10,
                  borderBottom: isScanTab ? 'none' : '1px solid #e2e8f0',
                  WebkitOverflowScrolling: 'touch'
                }
              : {
                  display: 'grid',
                  gridTemplateColumns: 'repeat(5, 1fr)',
                  gap: 8,
                  paddingBottom: isScanTab ? 0 : 12,
                  borderBottom: isScanTab ? 'none' : '1px solid #e2e8f0'
                }
          }
        >
          {[
            {
              id: 'profiles',
              label: isMobile ? 'ប្រវត្តិសិស្ស' : 'ប្រវត្តិរូបសិស្ស',
              icon: <Users size={isMobile ? 13 : 15} style={{ flexShrink: 0 }} />,
              badge: fmtNum(totalAllGrades),
              activeBg: 'linear-gradient(135deg, #475569 0%, #1e293b 100%)',
              activeBorder: '#1e293b',
              activeShadow: '0 3px 9px rgba(30, 41, 59, 0.24)'
            },
            {
              id: 'enroll',
              label: isMobile ? 'ចុះឈ្មោះ' : 'ពាក្យសុំចុះឈ្មោះ',
              icon: <FileText size={isMobile ? 13 : 15} style={{ flexShrink: 0 }} />,
              badge: null,
              activeBg: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
              activeBorder: '#0369a1',
              activeShadow: '0 3px 9px rgba(2, 132, 199, 0.26)'
            },
            {
              id: 'scan',
              label: 'Scan',
              icon: <Camera size={isMobile ? 13 : 15} style={{ flexShrink: 0 }} />,
              badge: pendingScanCount > 0 ? fmtNum(pendingScanCount) : null,
              activeBg: 'linear-gradient(135deg, #475569 0%, #1e293b 100%)',
              activeBorder: '#1e293b',
              activeShadow: '0 3px 9px rgba(30, 41, 59, 0.24)'
            },
            {
              id: 'stats',
              label: 'ស្ថិតិរួម',
              icon: <BarChart3 size={isMobile ? 13 : 15} style={{ flexShrink: 0 }} />,
              badge:
                overallStats.hasPrevYearComparison && overallStats.totals.notYetEnrolledCount > 0
                  ? fmtNum(overallStats.totals.notYetEnrolledCount)
                  : null,
              activeBg: 'linear-gradient(135deg, #0f766e 0%, #0d9488 100%)',
              activeBorder: '#0f766e',
              activeShadow: '0 3px 9px rgba(15, 118, 110, 0.28)'
            },
            {
              id: 'school_history',
              label: 'ប្រវត្តិសាលា',
              icon: <BookOpen size={isMobile ? 13 : 15} style={{ flexShrink: 0 }} />,
              badge: null,
              activeBg: 'linear-gradient(135deg, #475569 0%, #1e293b 100%)',
              activeBorder: '#1e293b',
              activeShadow: '0 3px 9px rgba(30, 41, 59, 0.24)'
            }
          ].map((btn) => {
            const active = mainTab === btn.id;
            return (
              <button
                key={btn.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  if (btn.id !== 'school_history' && isEditingHistory) handleCloseHistoryEditor(true);
                  setMainTab(btn.id);
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: isMobile ? 4 : 6,
                  height: isMobile ? 35 : 40,
                  padding: isMobile ? '0 9px' : '0 10px',
                  flex: isMobile ? '0 0 auto' : undefined,
                  borderRadius: 11,
                  border: `1.5px solid ${active ? btn.activeBorder : '#cbd5e1'}`,
                  background: active ? btn.activeBg : '#f8fafc',
                  color: active ? '#ffffff' : '#1e293b',
                  fontSize: isMobile ? 11.4 : 13.2,
                  fontWeight: 800,
                  fontFamily: 'inherit',
                  whiteSpace: 'nowrap',
                  cursor: 'pointer',
                  boxShadow: active ? btn.activeShadow : 'none'
                }}
              >
                {btn.icon}
                <span>{btn.label}</span>
                {btn.badge !== null && (
                  <span
                    style={{
                      fontSize: isMobile ? 10 : 11,
                      padding: isMobile ? '0.5px 5.5px' : '1px 7px',
                      borderRadius: 999,
                      background: active ? 'rgba(255,255,255,0.22)' : '#e2e8f0',
                      color: active ? '#ffffff' : '#334155'
                    }}
                  >
                    {btn.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        )}

        {/* Row 2 (Centered): Actions + Joined Export Pill Strip */}
        {!isScanTab && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: isMobile ? 6 : 0, marginTop: isMobile ? 0 : 11 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexWrap: isMobile ? 'nowrap' : 'wrap',
              gap: isMobile ? 4 : 12,
              width: isMobile ? '100%' : undefined
            }}
          >
            {canEdit && (isProfilesTab || (!isMobile && isEnrollTab) || isSchoolHistoryTab) && (
              <div style={{ display: 'flex', alignItems: 'center', gap: isMobile ? 4 : 6, flexWrap: isMobile ? 'nowrap' : 'wrap', flexShrink: 0 }}>
                {!isMobile && isEnrollTab && (
                  <button
                    type="button"
                    onClick={handleOpenEnrollLinkModal}
                    title="Link ដាក់ពាក្យសិស្ស Online"
                    aria-label="Link ដាក់ពាក្យសិស្ស Online"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6,
                      background: enrollCfg.isOpen ? 'linear-gradient(135deg, #0f766e 0%, #0d9488 100%)' : '#64748b',
                      border: 'none',
                      color: '#ffffff',
                      padding: '8px 13px',
                      borderRadius: 8,
                      fontSize: 12.5,
                      fontWeight: 700,
                      fontFamily: 'inherit',
                      cursor: 'pointer',
                      boxShadow: enrollCfg.isOpen ? '0 2px 8px rgba(15, 118, 110, 0.25)' : 'none',
                      flexShrink: 0
                    }}
                  >
                    <span style={{ width: 7, height: 7, borderRadius: '50%', background: enrollCfg.isOpen ? '#99f6e4' : '#cbd5e1', flexShrink: 0 }} />
                    <Link2 size={14} />
                    <span>Link ដាក់ពាក្យសិស្ស Online</span>
                    {onlineEnrolledCount > 0 && (
                      <span style={{ background: 'rgba(255,255,255,0.24)', padding: '1px 6px', borderRadius: 999, fontSize: 11, fontWeight: 800 }}>
                        {fmtNum(onlineEnrolledCount)}
                      </span>
                    )}
                  </button>
                )}
                {isProfilesTab && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setDrawerTab('personal');
                        setRowModal({
                          gradeKey: gradeTab,
                          isNew: true,
                          origPhotos: {},
                          tempUploadedUrls: [],
                          form: {
                            id: `prof-${gradeTab}-${Date.now()}`,
                            name: '',
                            gender: 'បព្វជិត',
                            status: 'ថ្មី',
                            dob: '',
                            age: '',
                            village: '',
                            commune: '',
                            district: '',
                            province: 'កំពង់ចាម',
                            studentId: '',
                            guardianType: 'parents',
                            fatherName: '',
                            motherName: '',
                            abbotName: '',
                            guardianVillage: '',
                            guardianCommune: '',
                            guardianDistrict: '',
                            guardianProvince: 'កំពង់ចាម',
                            guardianPhone: '',
                            guardianPhoneOwner: 'parents',
                            secondaryPhone: '',
                            secondaryPhoneOwner: 'abbot',
                            thirdPhone: '',
                            thirdPhoneOwner: 'abbot'
                          }
                        });
                      }}
                      title="បន្ថែមប្រវត្តិសិស្ស"
                      aria-label="បន្ថែមប្រវត្តិសិស្ស"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: isMobile ? 3.5 : 5,
                        background: '#334155',
                        border: 'none',
                        color: '#ffffff',
                        height: isMobile ? 34 : undefined,
                        padding: isMobile ? '0 9px' : '8px 13px',
                        borderRadius: 8,
                        fontSize: isMobile ? 11.4 : 12.5,
                        fontWeight: 700,
                        fontFamily: 'inherit',
                        whiteSpace: 'nowrap',
                        cursor: 'pointer',
                        flexShrink: 0
                      }}
                    >
                      <Plus size={14} />
                      <span>{isMobile ? 'បន្ថែម' : 'បន្ថែមប្រវត្តិសិស្ស'}</span>
                    </button>
                    {!isMobile && (
                      <>
                        <button type="button" onClick={() => fileInputRef.current?.click()} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: '#f8fafc', border: '1px solid #cbd5e1', color: '#334155', padding: '8px 12px', borderRadius: 8, fontSize: 12.5, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}>
                          <Upload size={14} /> Import Excel
                        </button>
                        <button
                          type="button"
                          onClick={handleOpenEnrollLinkModal}
                          title="Link ដាក់ពាក្យសិស្ស Online"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 6,
                            background: enrollCfg.isOpen ? 'linear-gradient(135deg, #0f766e 0%, #0d9488 100%)' : '#64748b',
                            border: 'none',
                            color: '#ffffff',
                            padding: '8px 13px',
                            borderRadius: 8,
                            fontSize: 12.5,
                            fontWeight: 700,
                            fontFamily: 'inherit',
                            cursor: 'pointer',
                            boxShadow: enrollCfg.isOpen ? '0 2px 8px rgba(15, 118, 110, 0.25)' : 'none',
                            flexShrink: 0
                          }}
                        >
                          <span style={{ width: 7, height: 7, borderRadius: '50%', background: enrollCfg.isOpen ? '#99f6e4' : '#cbd5e1', flexShrink: 0 }} />
                          <Link2 size={14} />
                          <span>Link ដាក់ពាក្យសិស្ស Online</span>
                          {onlineEnrolledCount > 0 && (
                            <span style={{ background: 'rgba(255,255,255,0.24)', padding: '1px 6px', borderRadius: 999, fontSize: 11, fontWeight: 800 }}>
                              {fmtNum(onlineEnrolledCount)}
                            </span>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setPhotoGalleryOpen(true)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 5,
                            background: '#f5f3ff',
                            border: '1px solid #c4b5fd',
                            color: '#6d28d9',
                            padding: '8px 12px',
                            borderRadius: 8,
                            fontSize: 12.2,
                            fontWeight: 800,
                            fontFamily: 'inherit',
                            whiteSpace: 'nowrap',
                            cursor: 'pointer',
                            flexShrink: 0
                          }}
                          title="មើល និងថត/Upload រូបថត ៤×៦ លោកបង"
                        >
                          <ImageIcon size={14} style={{ flexShrink: 0 }} />
                          <span>{`រូបសិស្ស (${fmtNum(activeRows.filter((r) => isValidPhotoSrc(r.photoUrl)).length)}/${fmtNum(activeRows.length)})`}</span>
                        </button>
                      </>
                    )}
                    {!isMobile && autoIdPlan.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setAutoIdModalOpen(true)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                          background: '#eff6ff',
                          border: '1px solid #93c5fd',
                          color: '#1d4ed8',
                          padding: '8px 12px',
                          borderRadius: 8,
                          fontSize: 12.2,
                          fontWeight: 800,
                          fontFamily: 'inherit',
                          cursor: 'pointer'
                        }}
                        title="ចេញលេខ ID សម្គាល់បន្តស្វ័យប្រវត្តិជូនសិស្សសកម្មដែលមិនទាន់មាន ID"
                      >
                        <Tag size={13.5} />
                        <span>ចេញ ID បន្ត ({fmtNum(autoIdPlan.length)})</span>
                      </button>
                    )}
                  </>
                )}
                {isSchoolHistoryTab && (
                  <button
                    type="button"
                    onClick={() => (isEditingHistory ? handleCloseHistoryEditor() : handleOpenHistoryEditor())}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: isMobile ? 4 : 5,
                      background: isEditingHistory ? '#0284c7' : '#f8fafc',
                      border: `1px solid ${isEditingHistory ? '#0369a1' : '#cbd5e1'}`,
                      color: isEditingHistory ? '#ffffff' : '#1e293b',
                      height: isMobile ? 34 : undefined,
                      padding: isMobile ? '0 9px' : '8px 13px',
                      borderRadius: 8,
                      fontSize: isMobile ? 11.4 : 12.5,
                      fontWeight: 700,
                      fontFamily: 'inherit',
                      whiteSpace: 'nowrap',
                      cursor: 'pointer',
                      flexShrink: 0
                    }}
                  >
                    <Edit3 size={isMobile ? 13.5 : 14} />
                    <span>{isMobile ? (isEditingHistory ? 'បិទ Edit' : 'កែប្រែ') : (isEditingHistory ? 'បិទ Edit Mode' : 'របៀបកែប្រែ')}</span>
                  </button>
                )}
              </div>
            )}

            <JoinedExportBar
              isMobile={isMobile}
              compactMobileRow={isMobile}
              canExportOffice={canExportOffice}
              canDownloadPdf={canDownloadPdf}
              onDownloadExcel={isEnrollTab ? null : handleDownloadExcel}
              onDownloadWord={handleDownloadWord}
              onDownloadPdf={handleDownloadPdf}
              onPrint={onPrint}
              isExportingPdf={isExportingPdf}
              excelLabel={isProfilesTab ? 'Excel (4 Sheets)' : isStatsTab ? 'Excel (5 Sheets)' : 'Excel'}
              reportTitle={
                isStatsTab
                  ? `${activeStatsPaperMeta.filePrefix}_${activeYear}`
                  : isEnrollTab
                    ? `ពាក្យសុំចុះឈ្មោះ_${selectedEnrollStudent?.name || 'ទម្រង់ទទេ'}`
                    : isProfilesTab
                      ? isGuardianSheet
                        ? `ព័ត៌មានអាណាព្យាបាល_${activeGradeLabel}`
                        : `ប្រវត្តិរូបសមណសិស្ស_${activeGradeLabel}`
                      : `ប្រវត្តិសង្ខេបសាលា_${activeYear}`
              }
            />

            {/* Mobile: Online Link button placed right beside PDF / Telegram / Print on the exact same row */}
            {isMobile && canEdit && (isProfilesTab || isEnrollTab) && (
              <button
                type="button"
                onClick={handleOpenEnrollLinkModal}
                title="Link ដាក់ពាក្យសិស្ស Online"
                aria-label="Link ដាក់ពាក្យសិស្ស Online"
                style={{
                  position: 'relative',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: 34,
                  height: 34,
                  padding: 0,
                  borderRadius: 9,
                  border: 'none',
                  background: enrollCfg.isOpen ? 'linear-gradient(135deg, #0f766e 0%, #0d9488 100%)' : '#64748b',
                  color: '#ffffff',
                  cursor: 'pointer',
                  boxShadow: enrollCfg.isOpen ? '0 2px 6px rgba(15, 118, 110, 0.25)' : 'none',
                  flexShrink: 0
                }}
              >
                <Link2 size={15.5} />
                {onlineEnrolledCount > 0 && (
                  <span
                    style={{
                      position: 'absolute',
                      top: -5,
                      right: -5,
                      background: '#dc2626',
                      color: '#ffffff',
                      padding: '0 4px',
                      minWidth: 15,
                      height: 15,
                      lineHeight: '15px',
                      textAlign: 'center',
                      borderRadius: 999,
                      fontSize: 9.5,
                      fontWeight: 800,
                      border: '1.5px solid #ffffff'
                    }}
                  >
                    {fmtNum(onlineEnrolledCount)}
                  </span>
                )}
              </button>
            )}
          </div>

          {isMobile && canEdit && isProfilesTab && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <button
                type="button"
                onClick={() => setPhotoGalleryOpen(true)}
                title="មើល និងថត/Upload រូបថត ៤×៦ លោកបង"
                aria-label="រូបសិស្ស"
                style={{
                  flex: 1,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 5,
                  height: 30,
                  padding: '0 10px',
                  borderRadius: 8,
                  border: '1px solid #c4b5fd',
                  background: '#f5f3ff',
                  color: '#6d28d9',
                  fontSize: 11.5,
                  fontWeight: 800,
                  fontFamily: 'inherit',
                  whiteSpace: 'nowrap',
                  cursor: 'pointer'
                }}
              >
                <ImageIcon size={13.5} style={{ flexShrink: 0 }} />
                <span>រូបសិស្ស</span>
              </button>
              {autoIdPlan.length > 0 && (
                <button
                  type="button"
                  onClick={() => setAutoIdModalOpen(true)}
                  style={{
                    flex: 1,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 5,
                    height: 30,
                    background: '#eff6ff',
                    border: '1px solid #93c5fd',
                    color: '#1d4ed8',
                    padding: '0 10px',
                    borderRadius: 8,
                    fontSize: 11.5,
                    fontWeight: 800,
                    fontFamily: 'inherit',
                    whiteSpace: 'nowrap',
                    cursor: 'pointer'
                  }}
                  title="ចេញលេខ ID សម្គាល់បន្តស្វ័យប្រវត្តិជូនសិស្សសកម្មដែលមិនទាន់មាន ID"
                >
                  <Tag size={13} />
                  <span>ចេញ ID បន្ត ({fmtNum(autoIdPlan.length)})</span>
                </button>
              )}
            </div>
          )}
          </div>
        )}

        {/* Row 3 (Centered): 4 Grade Sub-Tabs (PC only; Mobile combines Grade selector with Search row) */}
        {!isMobile && isProfilesTab && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7, flexWrap: 'wrap', marginTop: 11, paddingTop: 11, borderTop: '1px dashed #e2e8f0' }}>
            {GRADE_TABS.map((tab) => {
              const active = gradeTab === tab.id;
              const count = (gradesData[tab.id] || []).length;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => { setGradeTab(tab.id); setSearchQuery(''); setStatusFilter('all'); }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '7px 14px',
                    borderRadius: 10,
                    border: `1.5px solid ${active ? '#334155' : '#cbd5e1'}`,
                    background: active ? 'linear-gradient(135deg, #475569 0%, #1e293b 100%)' : '#f8fafc',
                    color: active ? '#ffffff' : '#1e293b',
                    fontSize: 12.8,
                    fontWeight: 700,
                    fontFamily: 'inherit',
                    cursor: 'pointer'
                  }}
                >
                  <span>{tab.label}</span>
                  <span style={{ fontSize: 11, padding: '1px 7px', borderRadius: 999, background: active ? 'rgba(255,255,255,0.22)' : '#e2e8f0' }}>
                    {fmtNum(count)}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Row 4: Search, Grade (Mobile), New/Old Filter & Live Summary (Standard Student/Guardian Sheets) */}
        {isProfilesTab && (
          isMobile ? (
            <div style={{ marginTop: 9, paddingTop: 9, borderTop: '1px dashed #e2e8f0', display: 'flex', flexDirection: 'column', gap: 7 }}>
              {/* Mobile Row 2: Search Box + Grade Selector in 1 single row */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'nowrap', width: '100%' }}>
                <div style={{ position: 'relative', flex: '1 1 0', minWidth: 0 }}>
                  <Search size={14} color="#64748b" style={{ position: 'absolute', left: 9, top: 10, pointerEvents: 'none' }} />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={isGuardianSheet ? 'ស្វែងរកឈ្មោះ ឪពុកម្ដាយ ទូរស័ព្ទ...' : 'ស្វែងរកឈ្មោះ ID ភូមិ ទូរស័ព្ទ...'}
                    style={{ ...inputStyle, height: 34, paddingLeft: 28, paddingRight: 8, fontSize: 12.2, width: '100%' }}
                  />
                </div>
                <MobileCustomSelect
                  aria-label="ជ្រើសរើសថ្នាក់"
                  value={gradeTab}
                  onChange={(e) => {
                    setGradeTab(e.target.value);
                    setSearchQuery('');
                    setStatusFilter('all');
                  }}
                  style={{
                    height: 34,
                    padding: '0 10px',
                    borderRadius: 9,
                    border: '1.5px solid #334155',
                    background: 'linear-gradient(135deg, #475569 0%, #1e293b 100%)',
                    color: '#ffffff',
                    fontSize: 12,
                    fontWeight: 700,
                    fontFamily: 'inherit',
                    cursor: 'pointer',
                    flexShrink: 0,
                    minWidth: 112,
                    maxWidth: 132
                  }}
                >
                  {GRADE_TABS.map((tab) => {
                    const count = (gradesData[tab.id] || []).length;
                    return (
                      <option key={tab.id} value={tab.id}>
                        {tab.short} ({fmtNum(count)})
                      </option>
                    );
                  })}
                </MobileCustomSelect>
              </div>

              {/* Mobile Row 3: Segmented ទាំងអស់ | សិស្សថ្មី | សិស្សចាស់ in 1 clean bar */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, 1fr)',
                  gap: 3,
                  padding: 3,
                  borderRadius: 10,
                  background: '#f1f5f9',
                  border: '1px solid #e2e8f0',
                  width: '100%',
                  boxSizing: 'border-box'
                }}
              >
                {[{ id: 'all', label: 'ទាំងអស់' }, { id: 'ថ្មី', label: 'សិស្សថ្មី' }, { id: 'ចាស់', label: 'សិស្សចាស់' }].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setStatusFilter(opt.id)}
                    style={{
                      height: 28,
                      padding: '0 6px',
                      borderRadius: 7,
                      border: 'none',
                      background: statusFilter === opt.id ? '#334155' : 'transparent',
                      color: statusFilter === opt.id ? '#ffffff' : '#475569',
                      fontSize: 11.6,
                      fontWeight: 700,
                      fontFamily: 'inherit',
                      whiteSpace: 'nowrap',
                      cursor: 'pointer',
                      width: '100%',
                      boxShadow: statusFilter === opt.id ? '0 1px 3px rgba(15, 23, 42, 0.16)' : 'none'
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {/* Compact 1-row live summary + removed badge + Mobile Guardian expand toggle */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'nowrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 5, minWidth: 0, overflow: 'hidden' }}>
                  <span style={{ fontSize: 11.4, fontWeight: 700, color: '#475569', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    សរុប {fmtNum(activeRows.length)}
                    {removedInActiveGradeCount > 0
                      ? ` (សកម្ម ${fmtNum(activeRows.length - removedInActiveGradeCount)})`
                      : ' អង្គ'}
                  </span>
                  {removedInActiveGradeCount > 0 && (
                    <span
                      title={`ផ្ទៃពណ៌ (${fmtNum(removedInActiveGradeCount)} អង្គ) = បានលុបចោល/បោះបង់ • ព្រីន/PDF ចេញស-ខ្មៅធម្មតា`}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 3,
                        fontSize: 10.4,
                        fontWeight: 800,
                        padding: '1.5px 7px',
                        borderRadius: 999,
                        background: '#ffe4e6',
                        border: '1px solid #fda4af',
                        color: '#9f1239',
                        whiteSpace: 'nowrap',
                        flexShrink: 0
                      }}
                    >
                      ● លុប {fmtNum(removedInActiveGradeCount)}
                    </span>
                  )}
                </div>
                {isGuardianSheet && (
                  <button
                    type="button"
                    onClick={() => setExpandAllGuardians((v) => !v)}
                    aria-pressed={expandAllGuardians}
                    title={expandAllGuardians ? 'បង្រួមគ្រប់ជួរមក ១ ជួរវិញ' : 'បើកមើលទិន្នន័យទាំង ៣ ជួរគ្រប់ឈ្មោះ'}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      height: 27,
                      padding: '0 9px',
                      borderRadius: 999,
                      border: `1px solid ${expandAllGuardians ? '#0f766e' : '#0284c7'}`,
                      background: expandAllGuardians ? '#0f766e' : '#f0f9ff',
                      color: expandAllGuardians ? '#ffffff' : '#0369a1',
                      fontSize: 11.2,
                      fontWeight: 800,
                      fontFamily: 'inherit',
                      whiteSpace: 'nowrap',
                      flexShrink: 0,
                      cursor: 'pointer'
                    }}
                  >
                    {expandAllGuardians ? <ChevronDown size={12.5} /> : <Eye size={12.5} />}
                    <span>{expandAllGuardians ? 'បង្រួម' : 'ទាំង ៣ ជួរ'}</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
          <div
            style={{
              marginTop: 10,
              paddingTop: 10,
              borderTop: '1px solid #f1f5f9',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              flexWrap: 'nowrap'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: '1 1 auto', minWidth: 0 }}>
              <div style={{ position: 'relative', flex: '1 1 180px', minWidth: 150, maxWidth: 260 }}>
                <Search size={14} color="#64748b" style={{ position: 'absolute', left: 9, top: 9, pointerEvents: 'none' }} />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    isGuardianSheet
                      ? 'ស្វែងរកឈ្មោះ ឪពុកម្ដាយ វត្ត ភូមិ...'
                      : 'ស្វែងរកឈ្មោះ ID ភូមិ ខេត្ត ទូរស័ព្ទ...'
                  }
                  style={{ ...inputStyle, height: 32, paddingLeft: 29, paddingRight: 8, fontSize: 12.2 }}
                />
              </div>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 2,
                  padding: 2,
                  borderRadius: 999,
                  background: '#f1f5f9',
                  border: '1px solid #e2e8f0',
                  flexShrink: 0
                }}
              >
                {[{ id: 'all', label: 'ទាំងអស់' }, { id: 'ថ្មី', label: 'សិស្សថ្មី' }, { id: 'ចាស់', label: 'សិស្សចាស់' }].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setStatusFilter(opt.id)}
                    style={{
                      height: 26,
                      padding: '0 10px',
                      borderRadius: 999,
                      border: 'none',
                      background: statusFilter === opt.id ? '#334155' : 'transparent',
                      color: statusFilter === opt.id ? '#ffffff' : '#475569',
                      fontSize: 11.8,
                      fontWeight: 700,
                      fontFamily: 'inherit',
                      whiteSpace: 'nowrap',
                      cursor: 'pointer'
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              {isGuardianSheet && (
                <button
                  type="button"
                  onClick={() => setExpandAllGuardians((v) => !v)}
                  aria-pressed={expandAllGuardians}
                  title={expandAllGuardians ? 'បង្រួមគ្រប់ជួរមក ១ ជួរវិញ' : 'បើកមើលទិន្នន័យទាំង ៣ ជួរគ្រប់ឈ្មោះសិស្ស'}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    height: 30,
                    padding: '0 10px',
                    borderRadius: 999,
                    border: `1px solid ${expandAllGuardians ? '#0f766e' : '#0284c7'}`,
                    background: expandAllGuardians ? '#0f766e' : '#f0f9ff',
                    color: expandAllGuardians ? '#ffffff' : '#0369a1',
                    fontSize: 11.8,
                    fontWeight: 800,
                    fontFamily: 'inherit',
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                    cursor: 'pointer'
                  }}
                >
                  {expandAllGuardians ? <ChevronDown size={13} /> : <Eye size={13} />}
                  <span>{expandAllGuardians ? 'បង្រួម' : 'ទាំង ៣ ជួរ'}</span>
                </button>
              )}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexShrink: 0 }}>
              {removedInActiveGradeCount > 0 && (
                <span
                  title={`ផ្ទៃពណ៌ (${fmtNum(removedInActiveGradeCount)} អង្គ) = បានលុបចោល/បោះបង់ • ព្រីន/PDF ចេញស-ខ្មៅធម្មតា`}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    height: 26,
                    fontSize: 11.2,
                    fontWeight: 800,
                    padding: '0 9px',
                    borderRadius: 999,
                    background: '#ffe4e6',
                    border: '1px solid #fda4af',
                    color: '#9f1239',
                    whiteSpace: 'nowrap',
                    cursor: 'help'
                  }}
                >
                  ● លុបចោល {fmtNum(removedInActiveGradeCount)}
                </span>
              )}
              <div style={{ fontSize: 12, fontWeight: 700, color: '#475569', whiteSpace: 'nowrap' }}>
                សរុប {fmtNum(activeRows.length)}
                {removedInActiveGradeCount > 0
                  ? ` (សកម្ម ${fmtNum(activeRows.length - removedInActiveGradeCount)})`
                  : ' អង្គ'}
              </div>
            </div>
          </div>
          )
        )}
      </div>
      )}

      {/* Main Content */}
      {isScanTab ? (
        <BirthCertificateScanPanel
          queue={scanQueue}
          setQueue={setScanQueue}
          defaultGradeKey={gradeTab}
          gradesData={gradesData}
          activeYear={activeYear}
          useKhmerNumerals={useKhmerNumerals}
          isMobile={isMobile}
          canEdit={canEdit}
          onCommitProfiles={handleCommitScannedProfiles}
          onJumpToGrade={(gKey) => {
            if (['k', 'g1', 'g2', 'g3'].includes(gKey)) setGradeTab(gKey);
            setMainTab('profiles');
          }}
        />
      ) : isStatsTab ? (
        <div
          className="admin-report-paper-shift"
          style={{
            paddingBottom: isMobile && rowModal ? '52vh' : 0,
            ...(pcDockedLayout.isDocked ? pcDockedLayout.boxStyle : {})
          }}
        >
          <StudentOverallStatsPanel
            key={`stats-panel-${activeYear}`}
            stats={overallStats}
            comparisonData={yearComparisonData}
            comparisonYears={comparisonYearInfo.years}
            compareYearA={compareYearA}
            compareYearB={compareYearB}
            onChangeCompareYearA={setCompareYearA}
            onChangeCompareYearB={setCompareYearB}
            selectedPaper={selectedStatsPaper}
            onSelectPaper={setSelectedStatsPaper}
            isMobile={isMobile}
            canEdit={canEdit}
            isExportingPdf={isExportingPdf}
            useKhmerNumerals={useKhmerNumerals}
            docId={docId}
            onOpenEditStudent={(stu, gKey) => openEditRowDrawer(stu, gKey)}
            onJumpToEnrollStudent={(stu) => {
              setSelectedEnrollKey(`${stu.__gradeKey}:${stu.id}`);
              setMainTab('enroll');
            }}
            onQuickSaveStudent={(stu, gKey, patch) => {
              if (!stu || !gKey || !patch || Object.keys(patch).length === 0) return;
              const targetKey = gKey || stu.__gradeKey || gradeTab;
              const prevRow = (gradesData[targetKey] || []).find((r) => r.id === stu.id);
              const list = (gradesData[targetKey] || []).map((r) =>
                r.id === stu.id ? { ...r, ...patch } : r
              );
              const nextGrades = { ...gradesData, [targetKey]: list };
              commitGrades(nextGrades, `បានបំពេញព័ត៌មាន ${stu.name} រួចរាល់`);
              publishReturningStudentDirectory(activeYear, nextGrades).catch(() => {});
              // Safely delete replaced cloud photos ONLY AFTER user saved!
              if (prevRow) {
                ['photoUrl', 'enrollFormPhotoUrl', 'birthCertPhotoUrl'].forEach((fk) => {
                  if (Object.prototype.hasOwnProperty.call(patch, fk)) {
                    const oldSaved = prevRow[fk] || '';
                    if (oldSaved && oldSaved !== (patch[fk] || '')) {
                      deletePhotoFromStorageByUrl(oldSaved).catch(() => {});
                    }
                  }
                });
              }
            }}
            onUploadQuickPhoto={async (stu, slot, file) => {
              if (!stu || !file) return null;
              const baseHint = stu.studentId || stu.id || 'student';
              if (slot === 'photo4x6') {
                return uploadPortrait4x6ToStorage(file, {
                  category: 'students',
                  entityHint: baseHint
                });
              }
              const isEnrollDoc = slot === 'enrollForm';
              return uploadDocumentPhotoToStorage(file, {
                category: 'students',
                entityHint: `${baseHint}_${isEnrollDoc ? 'enroll' : 'birthcert'}`
              });
            }}
          />
        </div>
      ) : isSchoolHistoryTab ? (
        <>
          {canEdit && isEditingHistory && (
            <>
              <ReportEditModeBar
                sections={HISTORY_EDIT_SECTIONS}
                activeSectionId={activeHistorySection}
                onSelectSection={handleSelectHistorySection}
                onCloseEditMode={(silent = false) => handleCloseHistoryEditor(silent)}
                isMobile={isMobile}
                savedToastText={toastMsg}
                theme="sky"
                supportsReorder={false}
                headerHeight={headerHeight}
                pcLayoutStyle={pcDockedLayout.isDocked ? pcDockedLayout.boxStyle : null}
                compact={pcDockedLayout.isDocked}
              />
              <ReportSectionDrawer
                isOpen={Boolean(activeHistorySection)}
                isMobile={isMobile}
                sections={HISTORY_EDIT_SECTIONS}
                activeSectionId={activeHistorySection}
                onSelectSection={handleSelectHistorySection}
                onSave={handleSaveHistoryEditor}
                onCancel={() => {
                  if (hasHistoryUnsavedChanges) {
                    if (!window.confirm('បោះបង់ការកែប្រែប្រវត្តិសាលាដែលមិនទាន់រក្សាទុក?')) return;
                  }
                  setActiveHistorySection(null);
                  setHistoryEditDraft(null);
                  setHistoryBaselineJson('');
                }}
                theme="sky"
                headerHeight={headerHeight}
                drawerWidthPx={pcDockedLayout.isDocked ? pcDockedLayout.drawerWidth : null}
                hasUnsavedChanges={hasHistoryUnsavedChanges}
              >
                <HistorySectionEditorContent
                  sectionId={activeHistorySection}
                  historyEditDraft={historyEditDraft}
                  setHistoryEditDraft={setHistoryEditDraft}
                  isMobile={isMobile}
                  fmtNum={fmtNum}
                />
              </ReportSectionDrawer>
            </>
          )}
          <div
            className="admin-report-paper-shift"
            style={{
              paddingBottom: isMobile && isEditingHistory && activeHistorySection ? '52vh' : 0,
              ...(pcDockedLayout.isDocked ? pcDockedLayout.boxStyle : {})
            }}
          >
            <A4SheetScaler key="school-history-a4" orientation="portrait">
              <OfficialSchoolHistoryDocument
                id={docId}
                historyModel={liveSchoolHistoryModel}
                editMode={canEdit && isEditingHistory && !isExportingPdf}
                canEdit={canEdit && !isExportingPdf}
                activeEditSection={activeHistorySection}
                onSelectEditSection={handleSelectHistorySection}
                useKhmerNumerals={useKhmerNumerals}
                onInlineSaveRow={handleInlineSaveHistoryRow}
                onInlineDeleteRow={handleInlineDeleteHistoryRow}
              />
            </A4SheetScaler>
          </div>
        </>
      ) : isEnrollTab ? (
        <div
          className="admin-report-paper-shift"
          style={{
            display: isMobile ? 'flex' : 'grid',
            flexDirection: isMobile ? 'column' : undefined,
            gridTemplateColumns: isMobile ? undefined : 'minmax(0, 1.08fr) minmax(0, 0.92fr)',
            alignItems: isMobile ? undefined : 'start',
            gap: 14,
            paddingBottom: isMobile && rowModal ? '52vh' : 0,
            ...(pcDockedLayout.isDocked ? pcDockedLayout.boxStyle : {})
          }}
        >
          {/* LEFT PANE: PC always side-by-side | Mobile /m ALWAYS shows Tracking Table (Image 2) unless user clicks «ក្រដាសទទេ» */}
          {(!isMobile || !mobileBlankFormOpen) && (
          <div className="no-print" style={{ minWidth: 0, background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 16, padding: isMobile ? 10 : 14, boxShadow: '0 2px 10px rgba(15, 23, 42, 0.04)', display: 'flex', flexDirection: 'column', gap: 10 }}>
            {/* Clickable 6-Box Summary & Status Filter Strip (PC: 6-col native; Mobile /m: all 6 boxes in 1 SINGLE ROW!) */}
            {(() => {
              const sixBoxGrid = (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: isMobile ? 5 : 6 }}>
                  {[
                    { id: 'all', label: 'សរុប', count: enrollStats.total, bg: '#f8fafc', border: '#cbd5e1', activeBg: '#0f172a', activeBorder: '#0f172a', color: '#0f172a', subColor: '#475569' },
                    { id: 'missing_personal', label: '☐ ខ្វះប្រវត្តិ', count: enrollStats.missingPersonal, bg: '#fff7ed', border: '#fed7aa', activeBg: '#ea580c', activeBorder: '#ea580c', color: '#c2410c', subColor: '#c2410c' },
                    { id: 'missing_guardian', label: '☐ ខ្វះអាណា', count: enrollStats.missingGuardian, bg: '#fef2f2', border: '#fecaca', activeBg: '#dc2626', activeBorder: '#dc2626', color: '#b91c1c', subColor: '#b91c1c' },
                    { id: 'unpaid', label: '☐ មិនទាន់បង់', count: enrollStats.unpaid, bg: '#fffbeb', border: '#fcd34d', activeBg: '#d97706', activeBorder: '#d97706', color: '#b45309', subColor: '#b45309' },
                    { id: 'paid', label: '☑ បានបង់', count: enrollStats.paid, bg: '#ecfdf5', border: '#6ee7b7', activeBg: '#059669', activeBorder: '#059669', color: '#047857', subColor: '#047857' },
                    { id: 'complete', label: '🌟 គ្រប់ ៣', count: enrollStats.complete, bg: '#eff6ff', border: '#93c5fd', activeBg: '#2563eb', activeBorder: '#2563eb', color: '#1d4ed8', subColor: '#1d4ed8' }
                  ].map((card) => {
                    const active = enrollStatusFilter === card.id;
                    return (
                      <button
                        key={card.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          setEnrollStatusFilter((prev) => (prev === card.id && card.id !== 'all' ? 'all' : card.id));
                          setEnrollSubFilter('all');
                        }}
                        title={`ចុចដើម្បីច្រោះ៖ ${card.label}`}
                        style={{
                          padding: isMobile ? '7px 7px' : '6px 8px',
                          borderRadius: 10,
                          border: `1.5px solid ${active ? card.activeBorder : card.border}`,
                          background: active ? card.activeBg : card.bg,
                          color: active ? '#ffffff' : card.color,
                          textAlign: 'left',
                          fontFamily: 'inherit',
                          cursor: 'pointer',
                          boxShadow: active ? '0 3px 10px rgba(15, 23, 42, 0.16)' : 'none',
                          transition: 'all 0.15s ease',
                          minWidth: 0
                        }}
                      >
                        <div
                          style={{
                            fontSize: isMobile ? 12.2 : 10.4,
                            fontWeight: 800,
                            color: active ? 'rgba(255, 255, 255, 0.92)' : card.subColor,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis'
                          }}
                        >
                          {card.label}
                        </div>
                        <div style={{ fontSize: isMobile ? 18 : 15, fontWeight: 900, lineHeight: 1.25, marginTop: 1, whiteSpace: 'nowrap' }}>
                          {fmtNum(card.count)} <span style={{ fontSize: isMobile ? 12.5 : 11.2, fontWeight: 700 }}>អង្គ</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              );
              return isMobile ? <MobileScaledRow designWidth={630}>{sixBoxGrid}</MobileScaledRow> : sixBoxGrid;
            })()}

            {/* Detailed Sub-Filter Bar for «ខ្វះប្រវត្តិ» & «ខ្វះអាណា» — Filter exact missing item in 1 tap! */}
            {enrollStatusFilter === 'missing_personal' && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 5,
                  padding: '6px 9px',
                  borderRadius: 10,
                  background: '#fff7ed',
                  border: '1px solid #fed7aa'
                }}
              >
                <span style={{ fontSize: 11.4, fontWeight: 800, color: '#9a3412', marginRight: 2 }}>
                  ច្រោះតាមមុខខ្វះ៖
                </span>
                {[
                  { id: 'all', label: `ទាំងអស់ (${fmtNum(enrollStats.missingPersonal)})` },
                  { id: 'photo', label: `រូប ៤×៦ (${fmtNum(enrollStats.missPhoto)})` },
                  { id: 'dob', label: `ថ្ងៃកំណើត (${fmtNum(enrollStats.missDob)})` },
                  { id: 'birthplace', label: `ទីកន្លែងកើត (${fmtNum(enrollStats.missBirthplace)})` },
                  ...(enrollStats.missName > 0 ? [{ id: 'name', label: `ឈ្មោះ (${fmtNum(enrollStats.missName)})` }] : [])
                ].map((chip) => {
                  const active = enrollSubFilter === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => setEnrollSubFilter(chip.id)}
                      style={{
                        padding: '3.5px 9px',
                        borderRadius: 999,
                        border: `1.5px solid ${active ? '#ea580c' : '#fdba74'}`,
                        background: active ? '#ea580c' : '#ffffff',
                        color: active ? '#ffffff' : '#9a3412',
                        fontSize: 11.4,
                        fontWeight: 800,
                        fontFamily: 'inherit',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>
            )}

            {enrollStatusFilter === 'missing_guardian' && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 5,
                  padding: '6px 9px',
                  borderRadius: 10,
                  background: '#fef2f2',
                  border: '1px solid #fecaca'
                }}
              >
                <span style={{ fontSize: 11.4, fontWeight: 800, color: '#991b1b', marginRight: 2 }}>
                  ច្រោះតាមមុខខ្វះ៖
                </span>
                {[
                  { id: 'all', label: `ទាំងអស់ (${fmtNum(enrollStats.missingGuardian)})` },
                  { id: 'guardian_name', label: `ឈ្មោះ (${fmtNum(enrollStats.missGuardianName)})` },
                  { id: 'parent_phone', label: `លេខម៉ែឪ (${fmtNum(enrollStats.missParentPhone)})` },
                  { id: 'abbot_phone', label: `លេខចៅអធិការ (${fmtNum(enrollStats.missAbbotPhone)})` }
                ].map((chip) => {
                  const active = enrollSubFilter === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => setEnrollSubFilter(chip.id)}
                      style={{
                        padding: '3.5px 9px',
                        borderRadius: 999,
                        border: `1.5px solid ${active ? '#dc2626' : '#fca5a5'}`,
                        background: active ? '#dc2626' : '#ffffff',
                        color: active ? '#ffffff' : '#991b1b',
                        fontSize: 11.4,
                        fontWeight: 800,
                        fontFamily: 'inherit',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Search + Grade Scope */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 7 }}>
              <div style={{ position: 'relative', flex: '1 1 180px' }}>
                <Search size={14} color="#64748b" style={{ position: 'absolute', left: 10, top: 10, pointerEvents: 'none' }} />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ស្វែងរកឈ្មោះ ឬ ID ឬទូរស័ព្ទ..."
                  style={{ ...inputStyle, height: 34, paddingLeft: 30, fontSize: 12.2 }}
                />
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, alignItems: 'center' }}>
                {[{ id: 'all', label: 'គ្រប់ថ្នាក់' }, ...GRADE_TABS.map((g) => ({ id: g.id, label: g.short }))].map((g) => {
                  const active = enrollGradeScope === g.id;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setEnrollGradeScope(g.id)}
                      style={{
                        padding: '4px 9px',
                        borderRadius: 999,
                        border: `1.5px solid ${active ? '#0369a1' : '#cbd5e1'}`,
                        background: active ? '#e0f2fe' : '#f8fafc',
                        color: active ? '#0369a1' : '#334155',
                        fontSize: 11.4,
                        fontWeight: 800,
                        fontFamily: 'inherit',
                        cursor: 'pointer'
                      }}
                    >
                      {g.label}
                    </button>
                  );
                })}
                {isMobile && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedEnrollKey('');
                      setEnrollPreviewMode('a4');
                      setMobileBlankFormOpen(true);
                    }}
                    title="បើកក្រដាសពាក្យសុំចុះឈ្មោះទទេ ដើម្បី Print ឬ Download"
                    style={{
                      padding: '4px 10px',
                      borderRadius: 999,
                      border: '1.5px solid #0f766e',
                      background: '#f0fdfa',
                      color: '#0f766e',
                      fontSize: 11.4,
                      fontWeight: 800,
                      fontFamily: 'inherit',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      cursor: 'pointer',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    <FileText size={12.5} />
                    <span>ក្រដាសទទេ</span>
                  </button>
                )}
              </div>
            </div>

            {/* Mobile 📱: Auto-Scaled Full Crisp Table (all 8 columns fit cleanly, zero right cut-off) | PC: Scrollable Crisp Table */}
            {(() => {
              const enrollTableContent =
                filteredEnrollRows.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: 28, color: '#64748b', fontSize: 13 }}>
                    មិនមានឈ្មោះសមណសិស្សដែលត្រូវនឹងការស្វែងរកទេ
                  </div>
                ) : (
                  <table
                    style={{
                      width: '100%',
                      borderCollapse: 'separate',
                      borderSpacing: 0,
                      fontSize: 12.2
                    }}
                  >
                    <thead>
                      <tr>
                        <th style={{ position: isMobile ? 'static' : 'sticky', top: 0, zIndex: 2, width: 32, padding: '8px 5px', background: '#f1f5f9', color: '#334155', fontSize: 11.2, fontWeight: 800, textAlign: 'center', borderBottom: '1.5px solid #cbd5e1', borderRight: '1px solid #e2e8f0', whiteSpace: 'nowrap' }}>ល.រ</th>
                        <th style={{ position: isMobile ? 'static' : 'sticky', top: 0, zIndex: 2, width: 48, padding: '8px 5px', background: '#f1f5f9', color: '#334155', fontSize: 11.2, fontWeight: 800, textAlign: 'center', borderBottom: '1.5px solid #cbd5e1', borderRight: '1px solid #e2e8f0', whiteSpace: 'nowrap' }}>ID</th>
                        <th style={{ position: isMobile ? 'static' : 'sticky', top: 0, zIndex: 2, padding: '8px 8px', background: '#f1f5f9', color: '#334155', fontSize: 11.2, fontWeight: 800, textAlign: 'left', borderBottom: '1.5px solid #cbd5e1', borderRight: '1px solid #e2e8f0', whiteSpace: 'nowrap' }}>គោត្តនាម-នាម</th>
                        <th style={{ position: isMobile ? 'static' : 'sticky', top: 0, zIndex: 2, width: 58, padding: '8px 5px', background: '#f1f5f9', color: '#334155', fontSize: 11.2, fontWeight: 800, textAlign: 'center', borderBottom: '1.5px solid #cbd5e1', borderRight: '1px solid #e2e8f0', whiteSpace: 'nowrap' }}>ថ្នាក់</th>
                        <th style={{ position: isMobile ? 'static' : 'sticky', top: 0, zIndex: 2, minWidth: 56, padding: '8px 5px', background: '#f1f5f9', color: '#334155', fontSize: 11.2, fontWeight: 800, textAlign: 'center', borderBottom: '1.5px solid #cbd5e1', borderRight: '1px solid #e2e8f0', whiteSpace: 'nowrap' }}>ប្រវត្តិរូប</th>
                        <th style={{ position: isMobile ? 'static' : 'sticky', top: 0, zIndex: 2, minWidth: 116, padding: '8px 5px', background: '#f1f5f9', color: '#334155', fontSize: 11.2, fontWeight: 800, textAlign: 'center', borderBottom: '1.5px solid #cbd5e1', borderRight: '1px solid #e2e8f0', whiteSpace: 'nowrap' }}>អាណាព្យាបាល</th>
                        <th style={{ position: isMobile ? 'static' : 'sticky', top: 0, zIndex: 2, width: 80, padding: '8px 5px', background: '#f1f5f9', color: '#334155', fontSize: 11.2, fontWeight: 800, textAlign: 'center', borderBottom: '1.5px solid #cbd5e1', borderRight: canEdit ? '1px solid #e2e8f0' : 'none', whiteSpace: 'nowrap' }}>បង់លុយ</th>
                        {canEdit && (
                          <th style={{ position: isMobile ? 'static' : 'sticky', top: 0, zIndex: 2, width: !isMobile && isNewYear ? 62 : 36, padding: '8px 5px', background: '#f1f5f9', color: '#334155', fontSize: 11.2, fontWeight: 800, textAlign: 'center', borderBottom: '1.5px solid #cbd5e1', whiteSpace: 'nowrap' }}>កែ</th>
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {filteredEnrollRows.map((r, idx) => {
                        const c = r.__checklist;
                        const isSelected = selectedEnrollKey === r.__enrollKey;
                        const shortGrade = GRADE_TABS.find((gt) => gt.id === r.__gradeKey)?.short || r.__gradeLabel;
                        const rowBg = isSelected
                          ? '#e0f2fe'
                          : c.allDone
                            ? '#f0fdf4'
                            : idx % 2 === 1
                              ? '#f8fafc'
                              : '#ffffff';
                        const photoCount =
                          (isValidPhotoSrc(r.enrollFormPhotoUrl) ? 1 : 0) +
                          (isValidPhotoSrc(r.birthCertPhotoUrl) ? 1 : 0);
                        return (
                          <tr
                            key={r.__enrollKey}
                            onClick={() => {
                              setSelectedEnrollKey(r.__enrollKey);
                            }}
                            style={{
                              background: rowBg,
                              cursor: 'pointer'
                            }}
                          >
                            <td
                              style={{
                                padding: '7px 5px',
                                textAlign: 'center',
                                fontWeight: 800,
                                fontSize: 11.4,
                                color: isSelected ? '#0369a1' : '#475569',
                                borderBottom: '1px solid #e2e8f0',
                                borderRight: '1px solid #f1f5f9',
                                boxShadow: isSelected ? 'inset 3px 0 0 #0284c7' : 'none',
                                whiteSpace: 'nowrap'
                              }}
                            >
                              {fmtNum(idx + 1)}
                            </td>
                            <td
                              style={{
                              padding: '7px 5px',
                              textAlign: 'center',
                              fontFamily: 'monospace',
                              fontSize: 11.4,
                              fontWeight: 700,
                              color: r.studentId ? '#334155' : '#94a3b8',
                              borderBottom: '1px solid #e2e8f0',
                              borderRight: '1px solid #f1f5f9',
                              whiteSpace: 'nowrap'
                            }}
                          >
                            {r.studentId || '—'}
                          </td>
                          <td
                            style={{
                              padding: '7px 8px',
                              textAlign: 'left',
                              borderBottom: '1px solid #e2e8f0',
                              borderRight: '1px solid #f1f5f9',
                              maxWidth: 185
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: 5, minWidth: 0 }}>
                              <span
                                style={{
                                  fontSize: 12.6,
                                  fontWeight: 800,
                                  color: '#0f172a',
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis'
                                }}
                                title={r.name}
                              >
                                {r.name}
                              </span>
                              {photoCount > 0 && (
                                <span
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedEnrollKey(r.__enrollKey);
                                    setEnrollPreviewMode('docs');
                                    if (isMobile && !mobilePreviewA4 && onToggleMobilePreviewA4) {
                                      onToggleMobilePreviewA4();
                                    }
                                  }}
                                  title="មានរូបឯកសារថតភ្លាមភ្ជាប់មកជាមួយ (ចុចដើម្បីមើលរូប)"
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 2,
                                    fontSize: 10,
                                    fontWeight: 800,
                                    padding: '1px 5px',
                                    borderRadius: 999,
                                    background: '#ccfbf1',
                                    color: '#0f766e',
                                    whiteSpace: 'nowrap',
                                    flexShrink: 0,
                                    cursor: 'pointer'
                                  }}
                                >
                                  <Camera size={10} />
                                  {fmtNum(photoCount)}
                                </span>
                              )}
                            </div>
                          </td>
                          <td
                            style={{
                              padding: '7px 5px',
                              textAlign: 'center',
                              borderBottom: '1px solid #e2e8f0',
                              borderRight: '1px solid #f1f5f9',
                              whiteSpace: 'nowrap'
                            }}
                          >
                            <span style={{ fontSize: 10.6, fontWeight: 800, padding: '2px 7px', borderRadius: 999, background: '#e0f2fe', color: '#0369a1' }}>
                              {shortGrade}
                            </span>
                          </td>
                          <td
                            onClick={(e) => {
                              if (!c.personalDone && canEdit) {
                                e.stopPropagation();
                                setSelectedEnrollKey(r.__enrollKey);
                                openEditRowDrawer(r, r.__gradeKey, 'personal');
                              }
                            }}
                            style={{
                              padding: '5px 4px',
                              textAlign: 'center',
                              borderBottom: '1px solid #e2e8f0',
                              borderRight: '1px solid #f1f5f9'
                            }}
                          >
                            {c.personalDone ? (
                              <span
                                title="ប្រវត្តិរូបផ្ទាល់ខ្លួនគ្រប់រួចរាល់ (ឈ្មោះ • រូប ៤×៦ • ថ្ងៃកំណើត • ទីកន្លែងកើត)"
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  width: 24,
                                  height: 24,
                                  borderRadius: 6,
                                  border: '1.5px solid #6ee7b7',
                                  background: '#ecfdf5',
                                  color: '#047857'
                                }}
                              >
                                <CheckSquare size={13} />
                              </span>
                            ) : (
                              <div
                                title={`ខ្វះ៖ ${c.personalMissing.join(', ')}${canEdit ? ' (ចុចដើម្បីបំពេញ)' : ''}`}
                                style={{
                                  display: 'inline-flex',
                                  flexWrap: 'wrap',
                                  justifyContent: 'center',
                                  gap: 2.5,
                                  cursor: canEdit ? 'pointer' : 'default'
                                }}
                              >
                                {(c.personalMissingItems || []).map((item) => (
                                  <span
                                    key={item.key}
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      padding: '1.5px 5.5px',
                                      borderRadius: 5,
                                      border: '1px solid #fdba74',
                                      background: '#fff7ed',
                                      color: '#c2410c',
                                      fontSize: 10.2,
                                      fontWeight: 800,
                                      whiteSpace: 'nowrap',
                                      lineHeight: 1.3
                                    }}
                                  >
                                    {item.shortLabel}
                                  </span>
                                ))}
                              </div>
                            )}
                          </td>
                          <td
                            onClick={(e) => {
                              if (!c.guardianDone && canEdit) {
                                e.stopPropagation();
                                setSelectedEnrollKey(r.__enrollKey);
                                openEditRowDrawer(r, r.__gradeKey, 'guardian');
                              }
                            }}
                            style={{
                              padding: '5px 4px',
                              textAlign: 'center',
                              borderBottom: '1px solid #e2e8f0',
                              borderRight: '1px solid #f1f5f9'
                            }}
                          >
                            {c.guardianDone ? (
                              <span
                                title={
                                  c.isAbbotGuardian
                                    ? 'ព័ត៌មានព្រះគ្រូចៅអធិការគ្រប់រួចរាល់'
                                    : 'ព័ត៌មានអាណាព្យាបាលគ្រប់រួចរាល់'
                                }
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  gap: 3,
                                  padding: c.isAbbotGuardian ? '2px 6px' : 0,
                                  width: c.isAbbotGuardian ? 'auto' : 24,
                                  height: 24,
                                  borderRadius: 6,
                                  border: '1.5px solid #6ee7b7',
                                  background: '#ecfdf5',
                                  color: '#047857',
                                  fontSize: 10.2,
                                  fontWeight: 800,
                                  whiteSpace: 'nowrap'
                                }}
                              >
                                <CheckSquare size={13} />
                                {c.isAbbotGuardian && <span>ចៅអធិការ</span>}
                              </span>
                            ) : (
                              <div
                                title={`ខ្វះ៖ ${c.guardianMissing.join(', ')}${canEdit ? ' (ចុចដើម្បីបំពេញ)' : ''}`}
                                style={{
                                  display: 'inline-flex',
                                  flexWrap: 'wrap',
                                  justifyContent: 'center',
                                  gap: 2.5,
                                  cursor: canEdit ? 'pointer' : 'default'
                                }}
                              >
                                {(c.guardianMissingItems || []).map((item) => (
                                  <span
                                    key={item.key}
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      padding: '1.5px 5.5px',
                                      borderRadius: 5,
                                      border: '1px solid #fca5a5',
                                      background: '#fef2f2',
                                      color: '#b91c1c',
                                      fontSize: 10.2,
                                      fontWeight: 800,
                                      whiteSpace: 'nowrap',
                                      lineHeight: 1.3
                                    }}
                                  >
                                    {item.shortLabel}
                                  </span>
                                ))}
                              </div>
                            )}
                          </td>
                          <td
                            onClick={(e) => e.stopPropagation()}
                            style={{
                              padding: '6px 5px',
                              textAlign: 'center',
                              borderBottom: '1px solid #e2e8f0',
                              borderRight: canEdit ? '1px solid #f1f5f9' : 'none',
                              whiteSpace: 'nowrap'
                            }}
                          >
                            <button
                              type="button"
                              disabled={!canEdit}
                              onClick={() => handleToggleStudentEnrollPaid(r.__gradeKey, r.id)}
                              title={canEdit ? 'ចុចធីក/ដកធីកស្ថានភាពបង់លុយ (Sync ទៅ Link ភ្លាម)' : 'ស្ថានភាពបង់លុយ'}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 3,
                                padding: '3px 7px',
                                borderRadius: 7,
                                border: `1.5px solid ${c.paidDone ? '#059669' : '#f59e0b'}`,
                                background: c.paidDone ? '#059669' : '#fffbeb',
                                color: c.paidDone ? '#ffffff' : '#b45309',
                                fontSize: 10.6,
                                fontWeight: 800,
                                fontFamily: 'inherit',
                                cursor: canEdit ? 'pointer' : 'default',
                                whiteSpace: 'nowrap'
                              }}
                            >
                              {c.paidDone ? <CheckSquare size={12} /> : <Square size={12} />}
                              <span>{c.paidDone ? 'បានបង់' : 'បង់លុយ'}</span>
                            </button>
                          </td>
                          {canEdit && (
                            <td
                              onClick={(e) => e.stopPropagation()}
                              style={{
                                padding: '6px 5px',
                                textAlign: 'center',
                                borderBottom: '1px solid #e2e8f0',
                                whiteSpace: 'nowrap'
                              }}
                            >
                              <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedEnrollKey(r.__enrollKey);
                                    openEditRowDrawer(r, r.__gradeKey);
                                  }}
                                  title="កែព័ត៌មានសមណសិស្ស"
                                  style={{
                                    width: 25,
                                    height: 25,
                                    borderRadius: 6,
                                    border: '1px solid #cbd5e1',
                                    background: '#ffffff',
                                    color: '#334155',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    cursor: 'pointer'
                                  }}
                                >
                                  <Edit3 size={12} />
                                </button>
                                {!isMobile && isNewYear && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteNewYearStudent(r, r.__gradeKey)}
                                    title="លុបសមណសិស្សនេះ (ឆ្នាំថ្មី)"
                                    style={{
                                      width: 25,
                                      height: 25,
                                      borderRadius: 6,
                                      border: '1px solid #fecaca',
                                      background: '#fef2f2',
                                      color: '#dc2626',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      cursor: 'pointer'
                                    }}
                                  >
                                    <Trash2 size={12} />
                                  </button>
                                )}
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                );

              if (isMobile) {
                return <MobileScaledTableFrame designWidth={585}>{enrollTableContent}</MobileScaledTableFrame>;
              }

              return (
                <div
                  style={{
                    maxHeight: 'calc(100vh - 285px)',
                    minHeight: 440,
                    overflowY: 'auto',
                    overflowX: 'auto',
                    border: '1px solid #cbd5e1',
                    borderRadius: 12,
                    background: '#ffffff'
                  }}
                >
                  {enrollTableContent}
                </div>
              );
            })()}
          </div>
          )}

          {/* RIGHT PANE: PC Sticky Side-by-Side | Mobile /m ONLY renders Blank A4 Form when user clicks «ក្រដាសទទេ» */}
          {(() => {
            const livePreviewEnrollStudent = isMobile
              ? null
              : selectedEnrollStudent && rowModal?.form?.id === selectedEnrollStudent.id
                ? { ...selectedEnrollStudent, ...rowModal.form }
                : selectedEnrollStudent;
            const liveEnrollPhotoUrl = livePreviewEnrollStudent?.enrollFormPhotoUrl || '';
            const liveBirthCertPhotoUrl = livePreviewEnrollStudent?.birthCertPhotoUrl || '';
            const hasEnrollPhoto = isValidPhotoSrc(liveEnrollPhotoUrl);
            const hasBirthCertPhoto = isValidPhotoSrc(liveBirthCertPhotoUrl);
            const attachedDocsCount = (hasEnrollPhoto ? 1 : 0) + (hasBirthCertPhoto ? 1 : 0);
            const effectivePreviewMode = livePreviewEnrollStudent ? enrollPreviewMode : 'a4';

            // On Mobile when viewing Tracking Table, keep offscreen BLANK A4 form mounted so top-bar Word/PDF/Print work cleanly
            if (isMobile && !mobileBlankFormOpen) {
              return (
                <div className="offscreen-print-container" aria-hidden="true">
                  <OfficialStudentEnrollFormDocument
                    id={offId}
                    student={null}
                    gradeKey=""
                    activeYear={activeYear}
                    useKhmerNumerals={useKhmerNumerals}
                    template={liveEnrollFormTemplate}
                  />
                </div>
              );
            }

            const handleOpenEnrollPaperEdit = () => {
              if (!canEdit || isExportingPdf) return;
              if (livePreviewEnrollStudent) {
                setEnrollTemplateDraft(null);
                openEditRowDrawer(livePreviewEnrollStudent, livePreviewEnrollStudent.__gradeKey);
              } else {
                setRowModal(null);
                setEnrollTemplateDraft(resolveEnrollFormTemplate(savedEnrollFormTemplate));
              }
            };

            return (
              <div
                style={{
                  minWidth: 0,
                  position: isMobile ? 'static' : 'sticky',
                  top: isMobile ? undefined : Math.max(78, headerHeight + 10),
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8
                }}
              >
                <div
                  className="no-print"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 7,
                    padding: '8px 11px',
                    borderRadius: 12,
                    background: '#ffffff',
                    border: '1px solid #cbd5e1',
                    fontSize: 12.2,
                    fontWeight: 800,
                    color: '#0f172a'
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    <FileText size={14} color="#0284c7" style={{ flexShrink: 0 }} />
                    <span>
                      {livePreviewEnrollStudent
                        ? `ក្រដាស៖ ${livePreviewEnrollStudent.name} (${livePreviewEnrollStudent.__gradeLabel})`
                        : 'ក្រដាសទទេ៖ ពាក្យសុំចុះឈ្មោះចូលរៀន'}
                    </span>
                  </span>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexShrink: 0, flexWrap: 'wrap' }}>
                    {isMobile ? (
                      <>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={handleOpenEnrollPaperEdit}
                            title="កែអត្ថន័យ ឬបន្ថែមលើគម្រោងឆ្អឹងក្រដាសពាក្យសុំចុះឈ្មោះ"
                            style={{
                              height: 29,
                              padding: '0 10px',
                              borderRadius: 8,
                              border: `1.5px solid ${enrollTemplateDraft ? '#0284c7' : '#0f766e'}`,
                              background: enrollTemplateDraft ? '#0284c7' : '#f0fdfa',
                              color: enrollTemplateDraft ? '#ffffff' : '#0f766e',
                              fontSize: 11.4,
                              fontWeight: 800,
                              fontFamily: 'inherit',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                              cursor: 'pointer',
                              whiteSpace: 'nowrap'
                            }}
                          >
                            <Edit3 size={12} /> កែគម្រោងឆ្អឹង
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setMobileBlankFormOpen(false)}
                          style={{
                            height: 29,
                            padding: '0 10px',
                            borderRadius: 8,
                            border: '1.5px solid #cbd5e1',
                            background: '#f8fafc',
                            color: '#1e293b',
                            fontSize: 11.4,
                            fontWeight: 800,
                            fontFamily: 'inherit',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            cursor: 'pointer',
                            whiteSpace: 'nowrap'
                          }}
                        >
                          ← បញ្ជី
                        </button>
                      </>
                    ) : (
                      <>
                        {livePreviewEnrollStudent && (
                          <button
                            type="button"
                            onClick={() => setEnrollPreviewMode((prev) => (prev === 'docs' ? 'a4' : 'docs'))}
                            style={{
                              height: 27,
                              padding: '0 9px',
                              borderRadius: 7,
                              border: `1.5px solid ${effectivePreviewMode === 'docs' ? '#0284c7' : '#0f766e'}`,
                              background: effectivePreviewMode === 'docs' ? '#0284c7' : '#f0fdfa',
                              color: effectivePreviewMode === 'docs' ? '#ffffff' : '#0f766e',
                              fontSize: 11.2,
                              fontWeight: 800,
                              fontFamily: 'inherit',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4.5,
                              cursor: 'pointer',
                              whiteSpace: 'nowrap'
                            }}
                          >
                            {effectivePreviewMode === 'docs' ? (
                              <>
                                <FileText size={12} /> ក្រដាស A4
                              </>
                            ) : (
                              <>
                                <Camera size={12} /> ឯកសារភ្ជាប់
                                {attachedDocsCount > 0 && (
                                  <span style={{ padding: '0 5px', borderRadius: 999, background: '#0f766e', color: '#ffffff', fontSize: 10 }}>
                                    {fmtNum(attachedDocsCount)}
                                  </span>
                                )}
                              </>
                            )}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedEnrollKey('');
                            setEnrollPreviewMode('a4');
                          }}
                          style={{
                            height: 27,
                            padding: '0 9px',
                            borderRadius: 7,
                            border: `1.5px solid ${!livePreviewEnrollStudent ? '#0f766e' : '#cbd5e1'}`,
                            background: !livePreviewEnrollStudent ? '#0f766e' : '#f8fafc',
                            color: !livePreviewEnrollStudent ? '#ffffff' : '#334155',
                            fontSize: 11.2,
                            fontWeight: 800,
                            fontFamily: 'inherit',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4.5,
                            cursor: 'pointer',
                            whiteSpace: 'nowrap'
                          }}
                        >
                          <FileText size={12} />
                          <span>ក្រដាសទទេ</span>
                        </button>
                        {!livePreviewEnrollStudent && canEdit && (
                          <button
                            type="button"
                            onClick={handleOpenEnrollPaperEdit}
                            title="កែអត្ថន័យ ឬបន្ថែមលើគម្រោងឆ្អឹងក្រដាសពាក្យសុំចុះឈ្មោះ"
                            style={{
                              height: 27,
                              padding: '0 9px',
                              borderRadius: 7,
                              border: `1.5px solid ${enrollTemplateDraft ? '#0284c7' : '#0f766e'}`,
                              background: enrollTemplateDraft ? '#0284c7' : '#f0fdfa',
                              color: enrollTemplateDraft ? '#ffffff' : '#0f766e',
                              fontSize: 11.2,
                              fontWeight: 800,
                              fontFamily: 'inherit',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4.5,
                              cursor: 'pointer',
                              whiteSpace: 'nowrap',
                              flexShrink: 0
                            }}
                          >
                            <Edit3 size={12} /> កែគម្រោងឆ្អឹង
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {effectivePreviewMode === 'a4' ? (
                  <div
                    onDoubleClick={handleOpenEnrollPaperEdit}
                    onTouchEnd={() => {
                      if (!isMobile || !canEdit || isExportingPdf) return;
                      const nowTs = Date.now();
                      if (nowTs - lastEnrollPaperTapRef.current < 340) {
                        lastEnrollPaperTapRef.current = 0;
                        handleOpenEnrollPaperEdit();
                      } else {
                        lastEnrollPaperTapRef.current = nowTs;
                      }
                    }}
                    title={
                      canEdit
                        ? selectedEnrollStudent
                          ? 'ចុច ២ ដង (Double-Click) លើក្រដាសដើម្បីកែព័ត៌មានសមណសិស្ស'
                          : 'ចុច ២ ដង (Double-Click) លើក្រដាសទទេដើម្បីកែអត្ថន័យគម្រោងឆ្អឹង'
                        : undefined
                    }
                    style={{ cursor: canEdit ? 'pointer' : 'default' }}
                  >
                    <A4SheetScaler key={`student-enroll-a4-${selectedEnrollKey || 'blank'}-${pcDockedLayout.isDocked ? 'docked' : 'full'}`} orientation="portrait">
                      <OfficialStudentEnrollFormDocument
                        id={docId}
                        student={livePreviewEnrollStudent}
                        gradeKey={livePreviewEnrollStudent?.__gradeKey || ''}
                        activeYear={activeYear}
                        useKhmerNumerals={useKhmerNumerals}
                        template={liveEnrollFormTemplate}
                      />
                    </A4SheetScaler>
                  </div>
                ) : (
                  <>
                    {/* Unified Preview of BOTH Captured Documents (ពាក្យចុះឈ្មោះ + សំបុត្រកំណើត) */}
                    <div
                      className="no-print"
                      style={{
                        background: '#ffffff',
                        border: '1px solid #cbd5e1',
                        borderRadius: 14,
                        padding: 12,
                        display: 'grid',
                        gridTemplateColumns: isMobile || pcDockedLayout.isDocked ? '1fr' : '1fr 1fr',
                        gap: 11,
                        boxShadow: '0 4px 16px rgba(15, 23, 42, 0.08)'
                      }}
                    >
                      {[
                        {
                          key: 'enrollForm',
                          title: '១. រូបពាក្យសុំចុះឈ្មោះ',
                          url: liveEnrollPhotoUrl,
                          hasImg: hasEnrollPhoto,
                          accent: '#0369a1'
                        },
                        {
                          key: 'birthCert',
                          title: '២. រូបសំបុត្រកំណើត',
                          url: liveBirthCertPhotoUrl,
                          hasImg: hasBirthCertPhoto,
                          accent: '#0f766e'
                        }
                      ].map((doc) => (
                        <div
                          key={doc.key}
                          style={{
                            borderRadius: 11,
                            border: `1.5px solid ${doc.hasImg ? '#99f6e4' : '#e2e8f0'}`,
                            background: '#f8fafc',
                            padding: 9,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 8
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                            <span style={{ fontSize: 12.2, fontWeight: 800, color: doc.accent }}>{doc.title}</span>
                            {doc.hasImg && (
                              <button
                                type="button"
                                onClick={() =>
                                  setDocLightbox({
                                    url: doc.url,
                                    title: doc.title,
                                    studentName: selectedEnrollStudent?.name || ''
                                  })
                                }
                                style={{
                                  height: 25,
                                  padding: '0 8px',
                                  borderRadius: 7,
                                  border: '1px solid #cbd5e1',
                                  background: '#ffffff',
                                  color: '#0f172a',
                                  fontSize: 11,
                                  fontWeight: 800,
                                  fontFamily: 'inherit',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 4,
                                  cursor: 'pointer'
                                }}
                              >
                                <ExternalLink size={11.5} /> ពង្រីក
                              </button>
                            )}
                          </div>
                          {doc.hasImg ? (
                            <div
                              onClick={() =>
                                setDocLightbox({
                                  url: doc.url,
                                  title: doc.title,
                                  studentName: selectedEnrollStudent?.name || ''
                                })
                              }
                              title="ចុចពង្រីកពេញអេក្រង់"
                              style={{
                                width: '100%',
                                maxHeight: isMobile ? 340 : 420,
                                overflow: 'auto',
                                borderRadius: 9,
                                background: '#0f172a',
                                cursor: 'zoom-in'
                              }}
                            >
                              <img src={doc.url} alt={doc.title} style={{ width: '100%', height: 'auto', display: 'block', objectFit: 'contain' }} />
                            </div>
                          ) : (
                            <div style={{ padding: '28px 12px', textAlign: 'center', color: '#64748b', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, background: '#ffffff', borderRadius: 9, border: '1.5px dashed #cbd5e1' }}>
                              <Camera size={24} color="#94a3b8" />
                              <div style={{ fontSize: 11.8, fontWeight: 700, color: '#475569' }}>មិនទាន់មានរូបទេ</div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                    {/* Keep offscreen A4 paper available for 1-click Print / PDF even while viewing document photos */}
                    <div className="offscreen-print-container" aria-hidden="true">
                      <OfficialStudentEnrollFormDocument
                        id={offId}
                        student={livePreviewEnrollStudent}
                        gradeKey={livePreviewEnrollStudent?.__gradeKey || ''}
                        activeYear={activeYear}
                        useKhmerNumerals={useKhmerNumerals}
                        template={liveEnrollFormTemplate}
                      />
                    </div>
                  </>
                )}
              </div>
            );
          })()}
        </div>
      ) : showMobileCards ? (
        <>
          {/* Mobile Top Romduol Bookmark Strip for ១. ប្រវត្តិសិស្ស | ២. អាណាព្យាបាល */}
          <RightPaperBookmarkRail
            isMobile
            variant="romduol-3d"
            items={PROFILE_RIGHT_BOOKMARKS}
            activeId={profileSheetMode}
            onSelect={(id) => setProfileSheetMode(id)}
            canEdit={false}
            useKhmerNumerals={useKhmerNumerals}
            accent="sky"
            getLabel={(it) => it.label}
          />
          <div className="no-print teacher-hr-romduol-mobile-body" style={{ display: 'flex', flexDirection: 'column', gap: 7, paddingBottom: isMobile && rowModal ? '52vh' : 0 }}>
            {isGuardianSheet && (
              <div
                style={{
                  fontSize: 11.5,
                  fontWeight: 700,
                  color: '#115e59',
                  background: '#f0fdfa',
                  border: '1px solid #99f6e4',
                  borderRadius: 10,
                  padding: '7px 10px',
                  lineHeight: 1.5
                }}
              >
                {GUARDIAN_PHONE_LEGEND}
              </div>
            )}
            {filteredRows.map((r, idx) => {
              const isRemoved = isRowRemovedFromActive(r);
              const rowGuardianEntries = getGuardianNameEntries(r);
              const hasParents = Boolean(String(r.fatherName || '').trim() || String(r.motherName || '').trim());
              const hasAbbot = Boolean(String(r.abbotName || '').trim());
              const rowPhoneEntries = getGuardianPhoneEntries(r, fmtNum);
              const fatherAddrLine = formatParentFullAddress(r, 'father');
              const motherAddrLine = formatParentFullAddress(r, 'mother');
              const templeAddrLine = formatParentFullAddress(r, 'temple');
              const guardianAddr = formatParentFullAddress(r, 'guardian');
              return (
              <div
                key={r.id}
                style={{
                  background: isRemoved ? '#fff1f2' : '#ffffff',
                  border: isRemoved ? '1px solid #fda4af' : '1px solid #e2e8f0',
                  borderRadius: 12,
                  padding: '10px 11px'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 9 }}>
                  <button
                    type="button"
                    onClick={() => setSinglePhotoStudent(r)}
                    title="ចុចមើល ឬដាក់រូបថត ៤×៦"
                    style={{
                      width: 48,
                      height: 58,
                      borderRadius: 8,
                      border: isValidPhotoSrc(r.photoUrl) ? '1.5px solid #0f766e' : '1.5px dashed #cbd5e1',
                      background: '#f8fafc',
                      padding: 0,
                      overflow: 'hidden',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#94a3b8',
                      flexShrink: 0,
                      cursor: 'pointer'
                    }}
                  >
                    {isValidPhotoSrc(r.photoUrl) ? (
                      <img src={r.photoUrl} alt={r.name} crossOrigin="anonymous" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                    ) : (
                      <User size={18} />
                    )}
                  </button>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 11.5, fontWeight: 800, background: isRemoved ? '#fecdd3' : '#e2e8f0', color: isRemoved ? '#9f1239' : '#1e293b', borderRadius: 6, padding: '1px 6px' }}>{fmtNum(idx + 1)}</span>
                      <strong style={{ fontSize: 14, color: isRemoved ? '#881337' : '#0f172a' }}>{r.name}</strong>
                      {isGuardianSheet ? (
                        <span
                          style={{
                            fontSize: 10.6,
                            fontWeight: 800,
                            padding: '1px 7px',
                            borderRadius: 999,
                            background: hasAbbot && !hasParents ? '#fef3c7' : '#f0fdfa',
                            color: hasAbbot && !hasParents ? '#92400e' : '#0f766e',
                            border: `1px solid ${hasAbbot && !hasParents ? '#fcd34d' : '#99f6e4'}`
                          }}
                        >
                          {hasParents && hasAbbot ? 'ឪពុកម្ដាយ + វត្ត' : hasAbbot ? 'ព្រះគ្រូចៅអធិការ' : 'ឪពុកម្ដាយ'}
                        </span>
                      ) : (
                        <span style={{ fontSize: 10.8, fontWeight: 700, padding: '1px 7px', borderRadius: 999, background: r.status === 'ថ្មី' ? '#ecfdf5' : '#eff6ff', color: r.status === 'ថ្មី' ? '#047857' : '#1d4ed8' }}>{r.status}</span>
                      )}
                      {!isGuardianSheet && (r.submittedVia === 'online' || r.reEnrolledOnlineYear === String(yNum)) && (
                        <span style={{ fontSize: 10.2, fontWeight: 800, padding: '1px 7px', borderRadius: 999, background: '#ccfbf1', color: '#0f766e' }}>
                          {r.reEnrolledOnlineYear === String(yNum) ? 'បន្ត Online' : 'Online'}
                        </span>
                      )}
                      {isRemoved && (
                        <span style={{ fontSize: 10.5, fontWeight: 700, padding: '1px 7px', borderRadius: 999, background: '#ffe4e6', border: '1px solid #fda4af', color: '#9f1239' }}>
                          លុបចោល / បោះបង់
                        </span>
                      )}
                    </div>

                    {isGuardianSheet ? (
                      <>
                        {rowGuardianEntries.length > 0 ? (
                          <div style={{ fontSize: 12.2, color: '#334155', marginTop: 4, display: 'flex', flexDirection: 'column', gap: 2 }}>
                            {rowGuardianEntries.map((entry) => (
                              <div key={entry.key} style={{ color: entry.key === 'abbot' ? '#92400e' : '#1e293b' }}>
                                <span style={{ fontWeight: 800, color: entry.key === 'abbot' ? '#b45309' : '#0f766e' }}>
                                  {entry.tag}
                                </span>{' '}
                                <strong>{entry.name}</strong>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 4 }}>— មិនទាន់បំពេញឈ្មោះអាណាព្យាបាល</div>
                        )}
                        {(fatherAddrLine || motherAddrLine || templeAddrLine) ? (
                          <div style={{ fontSize: 11.4, color: '#64748b', marginTop: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
                            {fatherAddrLine && motherAddrLine && fatherAddrLine === motherAddrLine ? (
                              <div><strong style={{ color: '#0f766e' }}>(ឪ/ម)</strong> {fatherAddrLine}</div>
                            ) : (
                              <>
                                {fatherAddrLine && <div><strong style={{ color: '#0f766e' }}>(ឪ)</strong> {fatherAddrLine}</div>}
                                {motherAddrLine && <div><strong style={{ color: '#0369a1' }}>(ម)</strong> {motherAddrLine}</div>}
                              </>
                            )}
                            {templeAddrLine && <div><strong style={{ color: '#b45309' }}>(វត្ត)</strong> {templeAddrLine}</div>}
                          </div>
                        ) : (
                          <div style={{ fontSize: 11.6, color: '#64748b', marginTop: 3 }}>
                            ទីតាំង៖ {guardianAddr || '— មិនទាន់បំពេញ'}
                          </div>
                        )}
                        {rowPhoneEntries.length > 0 && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 5 }}>
                            {rowPhoneEntries.map((entry) => (
                              <span key={entry.which} style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                                <a
                                  href={`tel:${toArabicDigits(entry.phoneRaw).replace(/[^0-9+]/g, '')}`}
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 4,
                                    fontSize: 12,
                                    fontWeight: 700,
                                    color: entry.owner === 'abbot' ? '#b45309' : '#047857',
                                    textDecoration: 'none',
                                    background: entry.owner === 'abbot' ? '#fffbeb' : '#ecfdf5',
                                    border: `1px solid ${entry.owner === 'abbot' ? '#fde68a' : '#a7f3d0'}`,
                                    padding: '3px 8px',
                                    borderRadius: 999
                                  }}
                                >
                                  <Phone size={12} /> {entry.text}
                                </a>
                                {canEdit && (
                                  <button
                                    type="button"
                                    onClick={() => handleQuickTogglePhoneOwner(r.id, entry.which)}
                                    title="ប្ដូរស្លាក (ឪ/ម) ⇄ (វត្ត)"
                                    style={{
                                      height: 24,
                                      padding: '0 6px',
                                      borderRadius: 999,
                                      border: '1px solid #cbd5e1',
                                      background: '#f8fafc',
                                      color: '#334155',
                                      fontSize: 10.5,
                                      fontWeight: 700,
                                      fontFamily: 'inherit',
                                      cursor: 'pointer'
                                    }}
                                  >
                                    ⇄ {entry.owner === 'abbot' ? '(ឪ/ម)' : '(វត្ត)'}
                                  </button>
                                )}
                              </span>
                            ))}
                          </div>
                        )}
                      </>
                    ) : (
                      <>
                        <div style={{ fontSize: 12, color: '#475569', marginTop: 4 }}>
                          កើត៖ {fmtNum(r.dob)} (អាយុ {fmtNum(r.age)})
                        </div>
                        <div style={{ fontSize: 11.8, color: '#64748b', marginTop: 2 }}>
                          {[r.village && `ភូមិ${r.village}`, r.commune, r.district, r.province].filter(Boolean).join(' • ')}
                        </div>
                        {r.studentId && (
                          <div style={{ fontSize: 11.8, color: '#334155', marginTop: 3, fontWeight: 700 }}>
                            ID៖ {r.studentId}
                          </div>
                        )}
                        {r.guardianPhone && (
                          <a
                            href={`tel:${toArabicDigits(String(r.guardianPhone || '')).replace(/[^0-9+]/g, '')}`}
                            style={{ display: 'inline-flex', alignItems: 'center', gap: 4, marginTop: 5, fontSize: 12, fontWeight: 700, color: '#047857', textDecoration: 'none', background: '#ecfdf5', padding: '3px 8px', borderRadius: 999 }}
                          >
                            <Phone size={12} /> {fmtNum(r.guardianPhone)}
                          </a>
                        )}
                      </>
                    )}
                  </div>
                  {canEdit && (
                    <div style={{ display: 'flex', gap: 5 }}>
                      <button type="button" onClick={() => openEditRowDrawer(r)} style={{ width: 29, height: 29, borderRadius: 8, border: '1px solid #cbd5e1', background: '#f8fafc', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }} title="កែប្រវត្តិរូបនេះ"><Edit3 size={13} /></button>
                    </div>
                  )}
                </div>
              </div>
              );
            })}
          </div>
          <div className="offscreen-print-container" aria-hidden="true">
            {isGuardianSheet ? (
              <OfficialStudentGuardiansDoc
                id={offId}
                gradeLabel={activeGradeLabel}
                academicYearRange={academicYearRange}
                rows={searchQuery || statusFilter !== 'all' ? filteredRows : activeRows}
                useKhmerNumerals={useKhmerNumerals}
                activeMasterNameSet={activeMasterNameSet}
                expandAll={expandAllGuardians}
                isExportingPdf
              />
            ) : (
              <OfficialStudentProfilesDoc
                id={offId}
                gradeLabel={activeGradeLabel}
                academicYearRange={academicYearRange}
                rows={searchQuery || statusFilter !== 'all' ? filteredRows : activeRows}
                useKhmerNumerals={useKhmerNumerals}
                activeMasterNameSet={activeMasterNameSet}
                isExportingPdf
              />
            )}
          </div>
        </>
      ) : (
        <div
          className="admin-report-paper-shift teacher-hr-romduol-paper-host teacher-hr-romduol-mobile-body"
          style={{
            paddingBottom: isMobile && rowModal ? '52vh' : 0,
            ...(pcDockedLayout.isDocked ? pcDockedLayout.boxStyle : {})
          }}
        >
          {/* Mobile A4 Preview or Narrow PC (<1460px): tucked top Romduol Bookmark Strip */}
          {(isMobile || !canDockRightProfileBookmark) && !isExportingPdf && (
            <RightPaperBookmarkRail
              isMobile
              variant="romduol-3d"
              items={PROFILE_RIGHT_BOOKMARKS}
              activeId={profileSheetMode}
              onSelect={(id) => setProfileSheetMode(id)}
              canEdit={false}
              useKhmerNumerals={useKhmerNumerals}
              accent="sky"
              getLabel={(it) => it.label}
            />
          )}
          <A4SheetScaler
            key={isGuardianSheet ? 'student-guardians-a4' : 'student-profiles-a4'}
            orientation="landscape"
            desktopScale={profileDesktopScale}
            rightOverlay={
              canDockRightProfileBookmark && !isExportingPdf ? (
                <RightPaperBookmarkRail
                  variant="romduol-3d"
                  items={PROFILE_RIGHT_BOOKMARKS}
                  activeId={profileSheetMode}
                  onSelect={(id) => setProfileSheetMode(id)}
                  canEdit={false}
                  isDrawerOpen={Boolean(rowModal)}
                  useKhmerNumerals={useKhmerNumerals}
                  accent="sky"
                  getLabel={(it) => it.label}
                />
              ) : null
            }
          >
            {isGuardianSheet ? (
              <OfficialStudentGuardiansDoc
                id={docId}
                gradeLabel={activeGradeLabel}
                academicYearRange={academicYearRange}
                rows={searchQuery || statusFilter !== 'all' ? filteredRows : activeRows}
                useKhmerNumerals={useKhmerNumerals}
                activeMasterNameSet={activeMasterNameSet}
                isExportingPdf={isExportingPdf}
                canEdit={canEdit && !isExportingPdf}
                expandAll={expandAllGuardians}
                onInlineSaveRow={handleInlineSaveGuardianRow}
                onOpenEditDrawer={openEditRowDrawer}
                onQuickTogglePhoneOwner={handleQuickTogglePhoneOwner}
              />
            ) : (
              <OfficialStudentProfilesDoc
                id={docId}
                gradeLabel={activeGradeLabel}
                academicYearRange={academicYearRange}
                rows={searchQuery || statusFilter !== 'all' ? filteredRows : activeRows}
                useKhmerNumerals={useKhmerNumerals}
                activeMasterNameSet={activeMasterNameSet}
                isExportingPdf={isExportingPdf}
                canEdit={canEdit && !isExportingPdf}
                onInlineSaveRow={handleInlineSaveRow}
                onDeleteRow={!isMobile && canEdit && isNewYear && !isExportingPdf ? (row) => handleDeleteNewYearStudent(row, gradeTab) : null}
              />
            )}
          </A4SheetScaler>
        </div>
      )}

      {/* Smart 3-Tab Docked Side / Bottom Drawer for Student Profile (/mp) */}
      {rowModal && (() => {
        const form = rowModal.form;
        const liveChk = evaluateStudentEnrollChecklist(form);
        const isLayStudent = form.gender === 'ប្រុស' || form.gender === 'ស្រី';
        const isAbbotMode = form.guardianType === 'abbot';
        const patchForm = (patch) =>
          setRowModal((p) => (p ? { ...p, form: { ...p.form, ...(typeof patch === 'function' ? patch(p.form) : patch) } } : p));

        const handleSmartDobChange = (rawVal) => {
          const ascii = toArabicDigits(String(rawVal || ''));
          const yrMatch = ascii.match(/(?:^|\D)((?:19|20)\d{2})(?:\D|$)/);
          let nextAge = form.age || '';
          if (yrMatch) {
            const birthYr = parseInt(yrMatch[1], 10);
            const refYr = parseInt(String(activeYear || new Date().getFullYear()), 10) || new Date().getFullYear();
            const calc = refYr - birthYr;
            if (calc >= 4 && calc <= 60) nextAge = String(calc);
          }
          patchForm({ dob: rawVal, age: nextAge });
        };

        const handleSmartGenderChange = (nextGender) => {
          const lay = nextGender === 'ប្រុស' || nextGender === 'ស្រី';
          patchForm({
            gender: nextGender,
            studentRole: lay ? 'សិស្ស' : 'សមណៈសិស្ស',
            ...(lay ? { monkRank: '', vassa: '', monkDocNo: '' } : {})
          });
        };

        const handleSmartGuardianMode = (mode) => {
          if (mode === 'abbot') {
            patchForm((cur) => ({
              guardianType: 'abbot',
              guardianPhoneOwner: !String(cur.guardianPhone || '').trim() ? 'abbot' : cur.guardianPhoneOwner || 'abbot'
            }));
          } else {
            patchForm((cur) => ({
              guardianType: 'parents',
              guardianPhoneOwner: !String(cur.guardianPhone || '').trim() ? 'parents' : cur.guardianPhoneOwner || 'parents'
            }));
          }
        };

        const handleSmartMonkRank = (rank) => {
          patchForm({
            monkRank: rank,
            ...(rank === 'ភិក្ខុ' ? { monkDocType: 'ឆាយា' } : rank === 'សាមណេរ' ? { monkDocType: 'សង្ឃដីកា' } : {})
          });
        };

        const handleSmartMonkDocType = (docType) => {
          patchForm({
            monkDocType: docType,
            ...(docType === 'ឆាយា' ? { monkRank: 'ភិក្ខុ' } : docType === 'សង្ឃដីកា' ? { monkRank: 'សាមណេរ' } : {})
          });
        };

        const primaryOwner = form.guardianPhoneOwner === 'abbot' ? 'abbot' : 'parents';
        const secondaryOwner =
          form.secondaryPhoneOwner === 'abbot' || form.secondaryPhoneOwner === 'parents'
            ? form.secondaryPhoneOwner
            : primaryOwner === 'abbot'
              ? 'parents'
              : 'abbot';
        const thirdOwner = form.thirdPhoneOwner === 'parents' ? 'parents' : 'abbot';
        const hasLegacyThirdPhone = Boolean(String(form.thirdPhone || '').trim());

        const drawerTabsDef = [
          {
            id: 'personal',
            label: '១. ប្រវត្តិ & រូប',
            done: liveChk.personalDone,
            missCount: (liveChk.personalMissingItems || []).length
          },
          {
            id: 'guardian',
            label: '២. អាណាព្យាបាល',
            done: liveChk.guardianDone,
            missCount: (liveChk.guardianMissingItems || []).length
          },
          {
            id: 'monastic',
            label: isLayStudent ? '៣. ការសិក្សា' : '៣. បព្វជិត / វត្ត',
            done: true,
            missCount: 0
          }
        ];

        return (
          <ReportSectionDrawer
            isOpen
            isMobile={isMobile}
            sections={[
              {
                id: 'student_profile',
                label: rowModal.isNew
                  ? 'បន្ថែមប្រវត្តិរូបសមណសិស្ស'
                  : form.name
                    ? `កែ៖ ${form.name}`
                    : 'កែប្រវត្តិរូបសមណសិស្ស'
              }
            ]}
            activeSectionId="student_profile"
            onSelectSection={() => {}}
            onSave={handleSaveRow}
            onCancel={handleCancelRowModal}
            onDelete={null}
            theme="sky"
            headerHeight={headerHeight}
            drawerWidthPx={pcDockedLayout.isDocked ? pcDockedLayout.drawerWidth : null}
          >
            {/* Persistent hidden file inputs (mounted across all tabs so camera/upload refs always work) */}
            <input ref={drawerPhotoCameraRef} type="file" accept="image/*" capture="environment" style={{ display: 'none' }} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) handleDrawerPhotoPick(f); }} />
            <input ref={drawerPhotoUploadRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) handleDrawerPhotoPick(f); }} />
            <input ref={drawerEnrollDocCameraRef} type="file" accept="image/*" capture="environment" style={{ display: 'none' }} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) handleDrawerDocPhotoPick(f, 'enrollForm'); }} />
            <input ref={drawerBirthCertCameraRef} type="file" accept="image/*" capture="environment" style={{ display: 'none' }} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) handleDrawerDocPhotoPick(f, 'birthCert'); }} />

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {/* Top Smart Status & Payment Quick-Toggle Strip */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 6,
                  padding: '7px 9px',
                  borderRadius: 10,
                  background: liveChk.allDone ? '#ecfdf5' : '#f8fafc',
                  border: `1.5px solid ${liveChk.allDone ? '#6ee7b7' : '#e2e8f0'}`
                }}
              >
                <button
                  type="button"
                  onClick={() =>
                    patchForm((cur) => {
                      const nextPaid = !cur.enrollFeePaid;
                      return {
                        enrollFeePaid: nextPaid,
                        enrollFeeAmount: nextPaid ? Number(cur.enrollFeeAmount) || DEFAULT_ENROLL_FEE_KHR : 0,
                        enrollFeePaidAt: nextPaid ? cur.enrollFeePaidAt || new Date().toISOString() : ''
                      };
                    })
                  }
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    height: 28,
                    padding: '0 9px',
                    borderRadius: 8,
                    border: `1.5px solid ${form.enrollFeePaid ? '#059669' : '#f59e0b'}`,
                    background: form.enrollFeePaid ? '#059669' : '#fffbeb',
                    color: form.enrollFeePaid ? '#ffffff' : '#b45309',
                    fontSize: 11.4,
                    fontWeight: 800,
                    fontFamily: 'inherit',
                    cursor: 'pointer'
                  }}
                >
                  {form.enrollFeePaid ? <CheckSquare size={13} /> : <Square size={13} />}
                  <span>{form.enrollFeePaid ? 'បានបង់លុយ' : 'មិនទាន់បង់លុយ'}</span>
                </button>

                <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                  {liveChk.allDone ? (
                    <span style={{ fontSize: 11.2, fontWeight: 800, color: '#047857' }}>🌟 គ្រប់ព័ត៌មានទាំង ៣!</span>
                  ) : (
                    <>
                      {!liveChk.personalDone && (
                        <button
                          type="button"
                          onClick={() => setDrawerTab('personal')}
                          style={{
                            padding: '2px 7px',
                            borderRadius: 999,
                            border: '1px solid #fdba74',
                            background: '#fff7ed',
                            color: '#c2410c',
                            fontSize: 10.6,
                            fontWeight: 800,
                            fontFamily: 'inherit',
                            cursor: 'pointer'
                          }}
                        >
                          ខ្វះ៖ {(liveChk.personalMissingItems || []).map((i) => i.shortLabel).join(', ')}
                        </button>
                      )}
                      {!liveChk.guardianDone && (
                        <button
                          type="button"
                          onClick={() => setDrawerTab('guardian')}
                          style={{
                            padding: '2px 7px',
                            borderRadius: 999,
                            border: '1px solid #fca5a5',
                            background: '#fef2f2',
                            color: '#b91c1c',
                            fontSize: 10.6,
                            fontWeight: 800,
                            fontFamily: 'inherit',
                            cursor: 'pointer'
                          }}
                        >
                          ខ្វះ៖ {(liveChk.guardianMissingItems || []).map((i) => i.shortLabel).join(', ')}
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* 3 Smart Section Tabs */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 5, padding: 3, borderRadius: 11, background: '#f1f5f9', border: '1px solid #cbd5e1' }}>
                {drawerTabsDef.map((tab) => {
                  const active = drawerTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setDrawerTab(tab.id)}
                      style={{
                        height: 33,
                        padding: '0 6px',
                        borderRadius: 8,
                        border: 'none',
                        background: active ? '#0369a1' : 'transparent',
                        color: active ? '#ffffff' : '#334155',
                        fontSize: 11.4,
                        fontWeight: 800,
                        fontFamily: 'inherit',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 4,
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                        boxShadow: active ? '0 2px 6px rgba(3, 105, 161, 0.22)' : 'none'
                      }}
                    >
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{tab.label}</span>
                      {tab.missCount > 0 ? (
                        <span
                          style={{
                            minWidth: 16,
                            height: 16,
                            padding: '0 4px',
                            borderRadius: 999,
                            background: active ? '#fef08a' : '#fee2e2',
                            color: active ? '#854d0e' : '#b91c1c',
                            fontSize: 10,
                            fontWeight: 900,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                          }}
                        >
                          {fmtNum(tab.missCount)}
                        </span>
                      ) : tab.id !== 'monastic' ? (
                        <span style={{ fontSize: 10.5, color: active ? '#86efac' : '#059669' }}>✓</span>
                      ) : null}
                    </button>
                  );
                })}
              </div>

              {/* TAB 1: Personal Info & Compact 3-in-1 Photo Strip */}
              {drawerTab === 'personal' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                  {/* Compact 3-Photo Row (4x6 Profile + Enroll Form + Birth Cert) */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 7 }}>
                    {/* 4x6 Portrait */}
                    <div style={{ padding: 7, borderRadius: 10, border: `1.5px solid ${isValidPhotoSrc(form.photoUrl) ? '#6ee7b7' : '#fdba74'}`, background: isValidPhotoSrc(form.photoUrl) ? '#f0fdfa' : '#fff7ed', display: 'flex', flexDirection: 'column', gap: 5 }}>
                      <div style={{ fontSize: 11, fontWeight: 800, color: isValidPhotoSrc(form.photoUrl) ? '#0f766e' : '#c2410c', textAlign: 'center', whiteSpace: 'nowrap' }}>
                        រូប ៤×៦ {!isValidPhotoSrc(form.photoUrl) && '*'}
                      </div>
                      <button
                        type="button"
                        onClick={() => (isValidPhotoSrc(form.photoUrl) ? setDocLightbox({ url: form.photoUrl, title: 'រូបថត ៤×៦', studentName: form.name || '' }) : drawerPhotoUploadRef.current?.click())}
                        style={{ width: '100%', height: 62, padding: 0, borderRadius: 7, border: isValidPhotoSrc(form.photoUrl) ? '1.5px solid #0f766e' : '1px dashed #fb923c', background: '#ffffff', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#9a3412', fontSize: 10.2, fontWeight: 700, cursor: 'pointer' }}
                      >
                        {isValidPhotoSrc(form.photoUrl) ? (
                          <img src={form.photoUrl} alt="៤×៦" crossOrigin="anonymous" style={{ width: '100%', height: '100%', objectFit: 'contain', background: '#f8fafc', display: 'block' }} />
                        ) : (
                          'គ្មានរូប ៤×៦'
                        )}
                      </button>
                      <div style={{ display: 'flex', gap: 3.5 }}>
                        <button type="button" disabled={drawerPhotoBusy} onClick={() => drawerPhotoCameraRef.current?.click()} title="ថតរូប ៤×៦ ភ្លាម" style={{ flex: 1, height: 25, padding: '0 4px', borderRadius: 6, border: 'none', background: '#0f766e', color: '#ffffff', fontSize: 10.5, fontWeight: 700, fontFamily: 'inherit', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 3, cursor: 'pointer' }}>
                          <Camera size={11} /> ថត
                        </button>
                        <button type="button" disabled={drawerPhotoBusy} onClick={() => drawerPhotoUploadRef.current?.click()} title="ជ្រើសរូបពីម៉ាស៊ីន" style={{ flex: 1, height: 25, padding: '0 4px', borderRadius: 6, border: '1px solid #cbd5e1', background: '#ffffff', color: '#0f172a', fontSize: 10.5, fontWeight: 700, fontFamily: 'inherit', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 2, cursor: 'pointer' }}>
                          <Upload size={10.5} /> រូប
                        </button>
                        {isValidPhotoSrc(form.photoUrl) && (
                          <button
                            type="button"
                            onClick={() => {
                              const oldUrl = form.photoUrl;
                              patchForm({ photoUrl: '' });
                              // Only delete immediately if it was an unsaved temp upload; saved original is deleted on Save!
                              if (oldUrl && oldUrl !== (rowModal.origPhotos?.photoUrl || '')) {
                                deletePhotoFromStorageByUrl(oldUrl).catch(() => {});
                              }
                            }}
                            title="លុបរូប ៤×៦"
                            style={{ width: 25, height: 25, borderRadius: 6, border: '1px solid #fecaca', background: '#fef2f2', color: '#dc2626', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0 }}
                          >
                            <Trash2 size={11} />
                          </button>
                        )}
                      </div>
                      {isValidPhotoSrc(form.enrollFormPhotoUrl) && (
                        <button
                          type="button"
                          disabled={drawerPhotoBusy}
                          onClick={() => setDrawerCropOpen(true)}
                          title="កាត់យករូប ៤×៦ ចេញពីក្រដាសពាក្យសុំចុះឈ្មោះ"
                          style={{
                            width: '100%',
                            height: 25,
                            padding: '0 4px',
                            borderRadius: 6,
                            border: isValidPhotoSrc(form.photoUrl) ? '1px solid #5eead4' : 'none',
                            background: isValidPhotoSrc(form.photoUrl)
                              ? '#ffffff'
                              : 'linear-gradient(135deg, #0d9488 0%, #059669 100%)',
                            color: isValidPhotoSrc(form.photoUrl) ? '#0f766e' : '#ffffff',
                            fontSize: 10.2,
                            fontWeight: 800,
                            fontFamily: 'inherit',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 3,
                            cursor: drawerPhotoBusy ? 'wait' : 'pointer',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis'
                          }}
                        >
                          <Scissors size={10.5} style={{ flexShrink: 0 }} /> កាត់ពីពាក្យ
                        </button>
                      )}
                    </div>

                    {/* Enroll Form & Birth Cert Slots */}
                    {[
                      { slot: 'enrollForm', field: 'enrollFormPhotoUrl', title: 'ពាក្យចុះឈ្មោះ', refObj: drawerEnrollDocCameraRef, accent: '#0369a1' },
                      { slot: 'birthCert', field: 'birthCertPhotoUrl', title: 'សំបុត្រកំណើត', refObj: drawerBirthCertCameraRef, accent: '#0f766e' }
                    ].map((doc) => {
                      const docUrl = form[doc.field] || '';
                      const hasImg = isValidPhotoSrc(docUrl);
                      const isBusy = drawerDocBusySlot === doc.slot;
                      return (
                        <div key={doc.slot} style={{ padding: 7, borderRadius: 10, border: `1px solid ${hasImg ? '#99f6e4' : '#e2e8f0'}`, background: hasImg ? '#f0fdfa' : '#f8fafc', display: 'flex', flexDirection: 'column', gap: 5 }}>
                          <div style={{ fontSize: 11, fontWeight: 800, color: '#334155', textAlign: 'center', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {doc.title}
                          </div>
                          <button
                            type="button"
                            disabled={!hasImg}
                            onClick={() => hasImg && setDocLightbox({ url: docUrl, title: `រូបថត${doc.title}`, studentName: form.name || '' })}
                            style={{ width: '100%', height: 62, padding: 0, borderRadius: 7, border: hasImg ? `1.5px solid ${doc.accent}` : '1px dashed #cbd5e1', background: '#ffffff', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94a3b8', fontSize: 10.2, fontWeight: 700, cursor: hasImg ? 'pointer' : 'default' }}
                          >
                            {hasImg ? (
                              <img src={docUrl} alt={doc.title} style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }} />
                            ) : (
                              'មិនទាន់មាន'
                            )}
                          </button>
                          <div style={{ display: 'flex', gap: 3.5 }}>
                            <button
                              type="button"
                              disabled={Boolean(drawerDocBusySlot)}
                              onClick={() => doc.refObj.current?.click()}
                              style={{ flex: 1, height: 25, padding: '0 4px', borderRadius: 6, border: 'none', background: doc.accent, color: '#ffffff', fontSize: 10.5, fontWeight: 700, fontFamily: 'inherit', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 3, cursor: 'pointer' }}
                            >
                              <Camera size={11} /> {isBusy ? '...' : 'ថត'}
                            </button>
                            {hasImg && (
                              <button
                                type="button"
                                onClick={() => {
                                  const oldUrl = docUrl;
                                  patchForm({ [doc.field]: '' });
                                  // Only delete immediately if unsaved temp upload; saved original is deleted on Save!
                                  if (oldUrl && oldUrl !== (rowModal.origPhotos?.[doc.field] || '')) {
                                    deletePhotoFromStorageByUrl(oldUrl).catch(() => {});
                                  }
                                }}
                                title={`លុបរូប${doc.title}`}
                                style={{ width: 25, height: 25, borderRadius: 6, border: '1px solid #fecaca', background: '#fef2f2', color: '#dc2626', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0 }}
                              >
                                <Trash2 size={11} />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Row 1: Khmer Name + ID */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1.85fr 0.85fr', gap: 8 }}>
                    <div>
                      <label style={labelStyle}>គោត្តនាម-នាម *</label>
                      <input type="text" value={form.name || ''} onChange={(e) => patchForm({ name: e.target.value })} style={inputStyle} />
                    </div>
                    <div>
                      <label style={labelStyle}>ID</label>
                      <input type="text" value={form.studentId || ''} onChange={(e) => patchForm({ studentId: e.target.value })} placeholder="1325" style={inputStyle} />
                    </div>
                  </div>

                  {/* Row 2: Latin Name + Gender (Smart Sync) + Status */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1.45fr 0.9fr 0.75fr', gap: 8 }}>
                    <div>
                      <label style={labelStyle}>អក្សរឡាតាំង</label>
                      <input type="text" placeholder="SOK DARA" value={form.nameLatin || ''} onChange={(e) => patchForm({ nameLatin: e.target.value.toUpperCase() })} style={inputStyle} />
                    </div>
                    <div>
                      <label style={labelStyle}>ភេទ</label>
                      <MobileCustomSelect value={form.gender || 'បព្វជិត'} onChange={(e) => handleSmartGenderChange(e.target.value)} style={inputStyle}>
                        <option value="បព្វជិត">បព្វជិត</option>
                        <option value="ប្រុស">ប្រុស</option>
                        <option value="ស្រី">ស្រី</option>
                      </MobileCustomSelect>
                    </div>
                    <div>
                      <label style={labelStyle}>សិស្ស</label>
                      <MobileCustomSelect value={form.status || 'ថ្មី'} onChange={(e) => patchForm({ status: e.target.value })} style={inputStyle}>
                        <option value="ថ្មី">ថ្មី</option>
                        <option value="ចាស់">ចាស់</option>
                      </MobileCustomSelect>
                    </div>
                  </div>

                  {/* Row 3: DOB (Auto-Calculates Age!) + Age */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 0.7fr', gap: 8 }}>
                    <div>
                      <label style={labelStyle}>ថ្ងៃខែឆ្នាំកំណើត (គណនាអាយុ Auto)</label>
                      <input type="text" value={form.dob || ''} onChange={(e) => handleSmartDobChange(e.target.value)} placeholder="dd/mm/yyyy" style={inputStyle} />
                    </div>
                    <div>
                      <label style={labelStyle}>អាយុ</label>
                      <input type="text" value={form.age || ''} onChange={(e) => patchForm({ age: e.target.value })} placeholder="Auto" style={inputStyle} />
                    </div>
                  </div>

                  {/* Birthplace 2x2 Compact Card */}
                  <div style={{ padding: '8px 10px', borderRadius: 10, border: '1px solid #e2e8f0', background: '#f8fafc', display: 'flex', flexDirection: 'column', gap: 7 }}>
                    <div style={{ fontSize: 11.8, fontWeight: 800, color: '#334155' }}>ទីកន្លែងកំណើតសិស្ស</div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 7 }}>
                      <div><label style={labelStyle}>ភូមិ</label><input type="text" value={form.village || ''} onChange={(e) => patchForm({ village: e.target.value })} style={inputStyle} /></div>
                      <div><label style={labelStyle}>ឃុំ/សង្កាត់</label><input type="text" value={form.commune || ''} onChange={(e) => patchForm({ commune: e.target.value })} style={inputStyle} /></div>
                      <div><label style={labelStyle}>ស្រុក/ខណ្ឌ</label><input type="text" value={form.district || ''} onChange={(e) => patchForm({ district: e.target.value })} style={inputStyle} /></div>
                      <div><label style={labelStyle}>រាជធានី/ខេត្ត</label><input type="text" value={form.province || ''} onChange={(e) => patchForm({ province: e.target.value })} style={inputStyle} /></div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: Smart Guardian / Abbot + Unified Collapsible Phones + Quick Address */}
              {drawerTab === 'guardian' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                  {/* Smart Mode Toggle: Parents vs Abbot */}
                  <div style={{ padding: '9px 10px', borderRadius: 11, border: '1.5px solid #99f6e4', background: '#f0fdfa', display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                      <span style={{ fontSize: 12, fontWeight: 800, color: '#0f766e' }}>ប្រភេទអាណាព្យាបាល</span>
                      <div style={{ display: 'inline-flex', padding: 2.5, borderRadius: 999, background: '#ffffff', border: '1px solid #99f6e4', gap: 3 }}>
                        {[
                          { id: 'parents', label: 'ឪពុកម្ដាយ' },
                          { id: 'abbot', label: 'ចៅអធិការ' }
                        ].map((m) => {
                          const active = (isAbbotMode ? 'abbot' : 'parents') === m.id;
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => handleSmartGuardianMode(m.id)}
                              style={{
                                height: 26,
                                padding: '0 11px',
                                borderRadius: 999,
                                border: 'none',
                                background: active ? (m.id === 'abbot' ? '#b45309' : '#0f766e') : 'transparent',
                                color: active ? '#ffffff' : '#334155',
                                fontSize: 11.4,
                                fontWeight: 800,
                                fontFamily: 'inherit',
                                cursor: 'pointer'
                              }}
                            >
                              {m.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {isAbbotMode ? (
                      <div>
                        <label style={labelStyle}>ឈ្មោះព្រះគ្រូចៅអធិការ *</label>
                        <input
                          type="text"
                          value={form.abbotName || ''}
                          onChange={(e) => patchForm({ abbotName: e.target.value })}
                          placeholder="ឧ. ព្រះធម្មសាលវង្ស សា វិរៈ ឬ ភិក្ខុ..."
                          style={inputStyle}
                        />
                        <div style={{ fontSize: 10.8, color: '#0f766e', marginTop: 4 }}>
                          💡 របៀបចៅអធិការ៖ បំពេញតែឈ្មោះ និងលេខចៅអធិការគ្រប់គ្រាន់ហើយ (មិនទាមទារម៉ែឪ)។
                        </div>
                      </div>
                    ) : (
                      <>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                          <div>
                            <label style={labelStyle}>ឈ្មោះឪពុក</label>
                            <input type="text" value={form.fatherName || ''} onChange={(e) => patchForm({ fatherName: e.target.value })} placeholder="គោត្តនាម-នាមឪពុក" style={inputStyle} />
                          </div>
                          <div>
                            <label style={labelStyle}>ឈ្មោះម្ដាយ</label>
                            <input type="text" value={form.motherName || ''} onChange={(e) => patchForm({ motherName: e.target.value })} placeholder="គោត្តនាម-នាមម្ដាយ" style={inputStyle} />
                          </div>
                        </div>
                        {Boolean(String(form.abbotName || '').trim()) && (
                          <div>
                            <label style={labelStyle}>ឈ្មោះព្រះគ្រូចៅអធិការ (បន្ថែម)</label>
                            <input type="text" value={form.abbotName || ''} onChange={(e) => patchForm({ abbotName: e.target.value })} style={inputStyle} />
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  {/* Unified Smart Phones Block (Always 2 Direct Inputs: (ឪ/ម) & (វត្ត)) */}
                  <div style={{ padding: '9px 10px', borderRadius: 11, border: '1px solid #cbd5e1', background: '#ffffff', display: 'flex', flexDirection: 'column', gap: 7 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                      <span style={{ fontSize: 12, fontWeight: 800, color: '#0f172a' }}>លេខទូរស័ព្ទទំនាក់ទំនង (២ ប្រឡោះ)</span>
                    </div>

                    {/* Phone 1 with inline Owner Pill */}
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      <button
                        type="button"
                        onClick={() => patchForm({ guardianPhoneOwner: primaryOwner === 'abbot' ? 'parents' : 'abbot' })}
                        title="ចុចប្ដូរម្ចាស់លេខទី ១៖ (ឪ/ម) ⇄ (វត្ត)"
                        style={{
                          height: 36,
                          padding: '0 10px',
                          borderRadius: 8,
                          border: `1.5px solid ${primaryOwner === 'abbot' ? '#b45309' : '#047857'}`,
                          background: primaryOwner === 'abbot' ? '#fef3c7' : '#dcfce7',
                          color: primaryOwner === 'abbot' ? '#92400e' : '#065f46',
                          fontSize: 11.6,
                          fontWeight: 800,
                          fontFamily: 'inherit',
                          whiteSpace: 'nowrap',
                          cursor: 'pointer',
                          flexShrink: 0
                        }}
                      >
                        {primaryOwner === 'abbot' ? '(វត្ត)' : '(ឪ/ម)'}
                      </button>
                      <input
                        type="text"
                        value={form.guardianPhone || ''}
                        onChange={(e) => patchForm({ guardianPhone: e.target.value })}
                        placeholder={primaryOwner === 'abbot' ? 'លេខព្រះគ្រូចៅអធិការ...' : 'លេខទូរស័ព្ទម៉ែឪ...'}
                        style={{ ...inputStyle, flex: 1 }}
                      />
                    </div>

                    {/* Phone 2 directly visible with inline Owner Pill */}
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      <button
                        type="button"
                        onClick={() => patchForm({ secondaryPhoneOwner: secondaryOwner === 'abbot' ? 'parents' : 'abbot' })}
                        title="ចុចប្ដូរម្ចាស់លេខទី ២៖ (ឪ/ម) ⇄ (វត្ត)"
                        style={{
                          height: 36,
                          padding: '0 10px',
                          borderRadius: 8,
                          border: `1.5px solid ${secondaryOwner === 'abbot' ? '#b45309' : '#047857'}`,
                          background: secondaryOwner === 'abbot' ? '#fef3c7' : '#dcfce7',
                          color: secondaryOwner === 'abbot' ? '#92400e' : '#065f46',
                          fontSize: 11.6,
                          fontWeight: 800,
                          fontFamily: 'inherit',
                          whiteSpace: 'nowrap',
                          cursor: 'pointer',
                          flexShrink: 0
                        }}
                      >
                        {secondaryOwner === 'abbot' ? '(វត្ត)' : '(ឪ/ម)'}
                      </button>
                      <input
                        type="text"
                        value={form.secondaryPhone || ''}
                        onChange={(e) => patchForm({ secondaryPhone: e.target.value })}
                        placeholder={secondaryOwner === 'abbot' ? 'លេខចៅអធិការ (ទី ២)...' : 'លេខម៉ែឪ (ទី ២)...'}
                        style={{ ...inputStyle, flex: 1 }}
                      />
                    </div>

                    {/* Legacy Phone 3: shown ONLY if this student already had a saved 3rd number so user can edit or delete it cleanly */}
                    {hasLegacyThirdPhone && (
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        <button
                          type="button"
                          onClick={() => patchForm({ thirdPhoneOwner: thirdOwner === 'abbot' ? 'parents' : 'abbot' })}
                          title="ចុចប្ដូរម្ចាស់លេខទី ៣៖ (ឪ/ម) ⇄ (វត្ត)"
                          style={{
                            height: 36,
                            padding: '0 10px',
                            borderRadius: 8,
                            border: `1.5px solid ${thirdOwner === 'abbot' ? '#b45309' : '#047857'}`,
                            background: thirdOwner === 'abbot' ? '#fef3c7' : '#dcfce7',
                            color: thirdOwner === 'abbot' ? '#92400e' : '#065f46',
                            fontSize: 11.6,
                            fontWeight: 800,
                            fontFamily: 'inherit',
                            whiteSpace: 'nowrap',
                            cursor: 'pointer',
                            flexShrink: 0
                          }}
                        >
                          {thirdOwner === 'abbot' ? '(វត្ត)' : '(ឪ/ម)'}
                        </button>
                        <input
                          type="text"
                          value={form.thirdPhone || ''}
                          onChange={(e) => patchForm({ thirdPhone: e.target.value })}
                          placeholder="លេខទី ៣..."
                          style={{ ...inputStyle, flex: 1 }}
                        />
                        <button
                          type="button"
                          onClick={() => patchForm({ thirdPhone: '' })}
                          title="លុបលេខទី ៣ ចេញ"
                          style={{
                            width: 34,
                            height: 36,
                            borderRadius: 8,
                            border: '1px solid #fecaca',
                            background: '#fef2f2',
                            color: '#dc2626',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            flexShrink: 0
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Guardian Address: 3 Blocks — (ឪ) Father, (ម) Mother, (វត្ត) Temple/Abbot */}
                  {isAbbotMode ? (
                    <div style={{ padding: '8px 10px', borderRadius: 10, border: '1px solid #fcd34d', background: '#fffbeb', display: 'flex', flexDirection: 'column', gap: 7 }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                        <span style={{ fontSize: 11.8, fontWeight: 800, color: '#92400e' }}>(វត្ត) អាសយដ្ឋានព្រះគ្រូចៅអធិការ / វត្ត</span>
                        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            onClick={() =>
                              patchForm((cur) => ({
                                templeVillage: cur.village || '',
                                templeCommune: cur.commune || '',
                                templeDistrict: cur.district || '',
                                templeProvince: cur.province || '',
                                guardianVillage: cur.village || '',
                                guardianCommune: cur.commune || '',
                                guardianDistrict: cur.district || '',
                                guardianProvince: cur.province || ''
                              }))
                            }
                            style={{ height: 24, padding: '0 8px', borderRadius: 6, border: '1px solid #0f766e', background: '#ffffff', color: '#0f766e', fontSize: 10.8, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}
                          >
                            ដូចកំណើតសិស្ស
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              patchForm({
                                templeVillage: 'បឹងស្នាយ',
                                templeCommune: 'សំបួរមាស',
                                templeDistrict: 'ក្រុងកំពង់ចាម',
                                templeProvince: 'កំពង់ចាម',
                                guardianVillage: 'បឹងស្នាយ',
                                guardianCommune: 'សំបួរមាស',
                                guardianDistrict: 'ក្រុងកំពង់ចាម',
                                guardianProvince: 'កំពង់ចាម'
                              })
                            }
                            style={{ height: 24, padding: '0 8px', borderRadius: 6, border: '1px solid #b45309', background: '#ffffff', color: '#92400e', fontSize: 10.8, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}
                          >
                            វត្តខេមវ័ន
                          </button>
                        </div>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 7 }}>
                        <div><label style={labelStyle}>ភូមិ (វត្ត)</label><input type="text" value={form.templeVillage || ''} onChange={(e) => patchForm({ templeVillage: e.target.value, guardianVillage: e.target.value })} style={inputStyle} /></div>
                        <div><label style={labelStyle}>ឃុំ/សង្កាត់</label><input type="text" value={form.templeCommune || ''} onChange={(e) => patchForm({ templeCommune: e.target.value, guardianCommune: e.target.value })} style={inputStyle} /></div>
                        <div><label style={labelStyle}>ស្រុក/ខណ្ឌ</label><input type="text" value={form.templeDistrict || ''} onChange={(e) => patchForm({ templeDistrict: e.target.value, guardianDistrict: e.target.value })} style={inputStyle} /></div>
                        <div><label style={labelStyle}>រាជធានី/ខេត្ត</label><input type="text" value={form.templeProvince || ''} onChange={(e) => patchForm({ templeProvince: e.target.value, guardianProvince: e.target.value })} style={inputStyle} /></div>
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {/* Father Address */}
                      <div style={{ padding: '8px 10px', borderRadius: 10, border: '1px solid #99f6e4', background: '#f0fdfa', display: 'flex', flexDirection: 'column', gap: 7 }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                          <span style={{ fontSize: 11.6, fontWeight: 800, color: '#0f766e' }}>(ឪ) ទីតាំងកំណើតឪពុក</span>
                          <button
                            type="button"
                            onClick={() =>
                              patchForm((cur) => ({
                                fatherVillage: cur.village || '',
                                fatherCommune: cur.commune || '',
                                fatherDistrict: cur.district || '',
                                fatherProvince: cur.province || ''
                              }))
                            }
                            style={{ height: 23, padding: '0 8px', borderRadius: 6, border: '1px solid #0f766e', background: '#ffffff', color: '#0f766e', fontSize: 10.6, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}
                          >
                            ដូចកំណើតសិស្ស
                          </button>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 7 }}>
                          <div><label style={labelStyle}>ភូមិ (ឪពុក)</label><input type="text" value={form.fatherVillage || ''} onChange={(e) => patchForm({ fatherVillage: e.target.value })} style={inputStyle} /></div>
                          <div><label style={labelStyle}>ឃុំ/សង្កាត់</label><input type="text" value={form.fatherCommune || ''} onChange={(e) => patchForm({ fatherCommune: e.target.value })} style={inputStyle} /></div>
                          <div><label style={labelStyle}>ស្រុក/ខណ្ឌ</label><input type="text" value={form.fatherDistrict || ''} onChange={(e) => patchForm({ fatherDistrict: e.target.value })} style={inputStyle} /></div>
                          <div><label style={labelStyle}>រាជធានី/ខេត្ត</label><input type="text" value={form.fatherProvince || ''} onChange={(e) => patchForm({ fatherProvince: e.target.value })} style={inputStyle} /></div>
                        </div>
                      </div>

                      {/* Mother Address */}
                      <div style={{ padding: '8px 10px', borderRadius: 10, border: '1px solid #bae6fd', background: '#f0f9ff', display: 'flex', flexDirection: 'column', gap: 7 }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                          <span style={{ fontSize: 11.6, fontWeight: 800, color: '#0369a1' }}>(ម) ទីតាំងកំណើតម្ដាយ</span>
                          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              onClick={() =>
                                patchForm((cur) => ({
                                  motherVillage: cur.fatherVillage || '',
                                  motherCommune: cur.fatherCommune || '',
                                  motherDistrict: cur.fatherDistrict || '',
                                  motherProvince: cur.fatherProvince || ''
                                }))
                              }
                              style={{ height: 23, padding: '0 8px', borderRadius: 6, border: '1px solid #0369a1', background: '#ffffff', color: '#0369a1', fontSize: 10.6, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}
                            >
                              ដូចឪពុក
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                patchForm((cur) => ({
                                  motherVillage: cur.village || '',
                                  motherCommune: cur.commune || '',
                                  motherDistrict: cur.district || '',
                                  motherProvince: cur.province || ''
                                }))
                              }
                              style={{ height: 23, padding: '0 8px', borderRadius: 6, border: '1px solid #0f766e', background: '#ffffff', color: '#0f766e', fontSize: 10.6, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}
                            >
                              ដូចកំណើតសិស្ស
                            </button>
                          </div>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 7 }}>
                          <div><label style={labelStyle}>ភូមិ (ម្ដាយ)</label><input type="text" value={form.motherVillage || ''} onChange={(e) => patchForm({ motherVillage: e.target.value })} style={inputStyle} /></div>
                          <div><label style={labelStyle}>ឃុំ/សង្កាត់</label><input type="text" value={form.motherCommune || ''} onChange={(e) => patchForm({ motherCommune: e.target.value })} style={inputStyle} /></div>
                          <div><label style={labelStyle}>ស្រុក/ខណ្ឌ</label><input type="text" value={form.motherDistrict || ''} onChange={(e) => patchForm({ motherDistrict: e.target.value })} style={inputStyle} /></div>
                          <div><label style={labelStyle}>រាជធានី/ខេត្ត</label><input type="text" value={form.motherProvince || ''} onChange={(e) => patchForm({ motherProvince: e.target.value })} style={inputStyle} /></div>
                        </div>
                      </div>

                      {/* Temple / Abbot Address (3rd slot matching (វត្ត)) */}
                      <div style={{ padding: '8px 10px', borderRadius: 10, border: '1px solid #fcd34d', background: '#fffbeb', display: 'flex', flexDirection: 'column', gap: 7 }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                          <span style={{ fontSize: 11.6, fontWeight: 800, color: '#92400e' }}>(វត្ត) ទីតាំងវត្ត / ព្រះគ្រូចៅអធិការ</span>
                          <button
                            type="button"
                            onClick={() =>
                              patchForm({
                                templeVillage: 'បឹងស្នាយ',
                                templeCommune: 'សំបួរមាស',
                                templeDistrict: 'ក្រុងកំពង់ចាម',
                                templeProvince: 'កំពង់ចាម'
                              })
                            }
                            style={{ height: 23, padding: '0 8px', borderRadius: 6, border: '1px solid #b45309', background: '#ffffff', color: '#92400e', fontSize: 10.6, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}
                          >
                            វត្តខេមវ័ន
                          </button>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 7 }}>
                          <div><label style={labelStyle}>ភូមិ (វត្ត)</label><input type="text" value={form.templeVillage || ''} onChange={(e) => patchForm({ templeVillage: e.target.value })} style={inputStyle} /></div>
                          <div><label style={labelStyle}>ឃុំ/សង្កាត់</label><input type="text" value={form.templeCommune || ''} onChange={(e) => patchForm({ templeCommune: e.target.value })} style={inputStyle} /></div>
                          <div><label style={labelStyle}>ស្រុក/ខណ្ឌ</label><input type="text" value={form.templeDistrict || ''} onChange={(e) => patchForm({ templeDistrict: e.target.value })} style={inputStyle} /></div>
                          <div><label style={labelStyle}>រាជធានី/ខេត្ត</label><input type="text" value={form.templeProvince || ''} onChange={(e) => patchForm({ templeProvince: e.target.value })} style={inputStyle} /></div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: Smart Monastic / Temple Info (Auto-Hides Monk Fields for Lay Students + 3-Way Sync!) */}
              {drawerTab === 'monastic' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                  {isLayStudent ? (
                    <div style={{ padding: '10px 11px', borderRadius: 11, border: '1px solid #cbd5e1', background: '#f8fafc', display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: '#475569' }}>
                        សិស្សគ្រហស្ថ ({form.gender}) — ប្រព័ន្ធលាក់ផ្នែកបួស/វស្សាស្វ័យប្រវត្តិ។
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '0.9fr 1.4fr', gap: 8 }}>
                        <div>
                          <label style={labelStyle}>ឋានៈសិក្សា</label>
                          <MobileCustomSelect
                            value={form.studentRole === 'និស្សិត' ? 'សិស្ស' : form.studentRole || 'សិស្ស'}
                            onChange={(e) => patchForm({ studentRole: e.target.value })}
                            style={inputStyle}
                          >
                            <option value="សិស្ស">សិស្ស</option>
                            <option value="សមណៈសិស្ស">សមណៈសិស្ស</option>
                          </MobileCustomSelect>
                        </div>
                        <div>
                          <label style={labelStyle}>ទីកន្លែងស្នាក់នៅ / សិក្សា</label>
                          <input type="text" placeholder="ភូមិ / វត្ត..." value={form.studyPlace || ''} onChange={(e) => patchForm({ studyPlace: e.target.value })} style={inputStyle} />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div style={{ padding: '10px 11px', borderRadius: 11, border: '1.5px solid #93c5fd', background: '#eff6ff', display: 'flex', flexDirection: 'column', gap: 9 }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                        <span style={{ fontSize: 12.2, fontWeight: 800, color: '#1d4ed8' }}>ព័ត៌មានបព្វជិត & វត្ត (Smart Auto-Sync)</span>
                        <button
                          type="button"
                          onClick={() =>
                            patchForm({
                              templeName: 'វត្តខេមវ័ន (បឹងស្នាយ)',
                              studyPlace: 'វត្តខេមវ័ន (បឹងស្នាយ)',
                              templeVillage: 'បឹងស្នាយ',
                              templeCommune: 'សំបួរមាស',
                              templeDistrict: 'ក្រុងកំពង់ចាម',
                              templeProvince: 'កំពង់ចាម'
                            })
                          }
                          style={{ height: 24, padding: '0 8px', borderRadius: 6, border: '1px solid #b45309', background: '#fffbeb', color: '#92400e', fontSize: 10.8, fontWeight: 800, fontFamily: 'inherit', cursor: 'pointer' }}
                        >
                          ⚡ បំពេញវត្តខេមវ័ន
                        </button>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 0.65fr 1fr 1.1fr', gap: 7 }}>
                        <div>
                          <label style={labelStyle}>បួសជា</label>
                          <MobileCustomSelect value={form.monkRank || ''} onChange={(e) => handleSmartMonkRank(e.target.value)} style={inputStyle}>
                            <option value="">—</option>
                            <option value="សាមណេរ">សាមណេរ</option>
                            <option value="ភិក្ខុ">ភិក្ខុ</option>
                          </MobileCustomSelect>
                        </div>
                        <div>
                          <label style={labelStyle}>វស្សា</label>
                          <input type="text" placeholder="២" value={form.vassa || ''} onChange={(e) => patchForm({ vassa: e.target.value })} style={inputStyle} />
                        </div>
                        <div>
                          <label style={labelStyle}>ប្រភេទ</label>
                          <MobileCustomSelect value={form.monkDocType || 'សង្ឃដីកា'} onChange={(e) => handleSmartMonkDocType(e.target.value)} style={inputStyle}>
                            <option value="សង្ឃដីកា">សង្ឃដីកា</option>
                            <option value="ឆាយា">ឆាយា</option>
                          </MobileCustomSelect>
                        </div>
                        <div>
                          <label style={labelStyle}>លេខ</label>
                          <input type="text" placeholder="០៩៥២៧៥" value={form.monkDocNo || ''} onChange={(e) => patchForm({ monkDocNo: e.target.value })} style={inputStyle} />
                        </div>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                        <div>
                          <label style={labelStyle}>នៅវត្ត (បួស)</label>
                          <input type="text" placeholder="ឈ្មោះវត្ត..." value={form.templeName || ''} onChange={(e) => patchForm({ templeName: e.target.value })} style={inputStyle} />
                        </div>
                        <div>
                          <label style={labelStyle}>គង់/សិក្សានៅ</label>
                          <input type="text" placeholder="វត្តខេមវ័ន (បឹងស្នាយ)" value={form.studyPlace || ''} onChange={(e) => patchForm({ studyPlace: e.target.value })} style={inputStyle} />
                        </div>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 7 }}>
                        <div><label style={labelStyle}>ភូមិ (វត្តបួស)</label><input type="text" value={form.templeVillage || ''} onChange={(e) => patchForm({ templeVillage: e.target.value })} style={inputStyle} /></div>
                        <div><label style={labelStyle}>ឃុំ/សង្កាត់ (វត្តបួស)</label><input type="text" value={form.templeCommune || ''} onChange={(e) => patchForm({ templeCommune: e.target.value })} style={inputStyle} /></div>
                        <div><label style={labelStyle}>ស្រុក/ក្រុង (វត្តបួស)</label><input type="text" value={form.templeDistrict || ''} onChange={(e) => patchForm({ templeDistrict: e.target.value })} style={inputStyle} /></div>
                        <div><label style={labelStyle}>រាជធានី/ខេត្ត (វត្តបួស)</label><input type="text" value={form.templeProvince || ''} onChange={(e) => patchForm({ templeProvince: e.target.value })} style={inputStyle} /></div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </ReportSectionDrawer>
        );
      })()}

      {/* Docked Side / Bottom Drawer for Blank-Paper Skeleton Template Editor (Live A4 Preview — /mp) */}
      {isEnrollTab && enrollTemplateDraft && (
        <ReportSectionDrawer
          isOpen
          isMobile={isMobile}
          sections={[{ id: 'enroll_tpl', label: 'កែអត្ថន័យគម្រោងឆ្អឹង (ពាក្យសុំចុះឈ្មោះ)' }]}
          activeSectionId="enroll_tpl"
          onSelectSection={() => {}}
          onSave={handleSaveEnrollTemplate}
          onCancel={() => setEnrollTemplateDraft(null)}
          onDelete={null}
          theme="sky"
          headerHeight={headerHeight}
          drawerWidthPx={pcDockedLayout.isDocked ? pcDockedLayout.drawerWidth : null}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
            {/* Top Tip + Reset to Default */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '8px 10px', borderRadius: 10, background: '#f0f9ff', border: '1px solid #bae6fd' }}>
              <div style={{ fontSize: 11.8, fontWeight: 700, color: '#0369a1', lineHeight: 1.5 }}>
                កែអត្ថន័យខាងក្រោមនឹងឃើញផ្ទាល់លើក្រដាសភ្លាមៗ — ចុចរក្សាទុក ដើម្បីអនុវត្តលើគ្រប់សិស្ស និង Link Online។
              </div>
              <button
                type="button"
                onClick={() => setEnrollTemplateDraft(resolveEnrollFormTemplate(DEFAULT_ENROLL_FORM_TEMPLATE))}
                title="កំណត់អត្ថន័យគម្រោងឆ្អឹងដូចដើមវិញ"
                style={{
                  height: 30,
                  padding: '0 9px',
                  borderRadius: 8,
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#334155',
                  fontSize: 11.5,
                  fontWeight: 800,
                  fontFamily: 'inherit',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  flexShrink: 0
                }}
              >
                <RotateCcw size={12.5} /> កំណត់ដូចដើម
              </button>
            </div>

            {/* 1. Title & School Subtitle */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7, padding: 10, borderRadius: 10, border: '1px solid #e2e8f0', background: '#f8fafc' }}>
              <div style={{ fontSize: 12.2, fontWeight: 800, color: '#0f172a' }}>១. ក្បាលចំណងជើងក្រដាស</div>
              <div>
                <label style={labelStyle}>ចំណងជើងធំ</label>
                <input
                  type="text"
                  value={enrollTemplateDraft.mainTitle || ''}
                  onChange={(e) => setEnrollTemplateDraft((p) => (p ? { ...p, mainTitle: e.target.value } : p))}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>ចំណងជើងរង (ឈ្មោះសាលា មុនពាក្យ «ថ្នាក់ទី...»)</label>
                <input
                  type="text"
                  value={enrollTemplateDraft.schoolSubtitle || ''}
                  onChange={(e) => setEnrollTemplateDraft((p) => (p ? { ...p, schoolSubtitle: e.target.value } : p))}
                  style={inputStyle}
                />
              </div>
            </div>

            {/* 2. Greeting & Salutation */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7, padding: 10, borderRadius: 10, border: '1px solid #e2e8f0', background: '#f8fafc' }}>
              <div style={{ fontSize: 12.2, fontWeight: 800, color: '#0f172a' }}>២. ពាក្យគោរពជូន</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <div>
                  <label style={labelStyle}>ជួរទី១ (កណ្ដាល)</label>
                  <input
                    type="text"
                    value={enrollTemplateDraft.greetingTop || ''}
                    onChange={(e) => setEnrollTemplateDraft((p) => (p ? { ...p, greetingTop: e.target.value } : p))}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>ពាក្យគោរពខាងស្ដាំ</label>
                  <input
                    type="text"
                    value={enrollTemplateDraft.salutation || ''}
                    onChange={(e) => setEnrollTemplateDraft((p) => (p ? { ...p, salutation: e.target.value } : p))}
                    style={inputStyle}
                  />
                </div>
              </div>
              <div>
                <label style={labelStyle}>ជួរទី២ (គោរពជូនអ្នកទទួល)</label>
                <input
                  type="text"
                  value={enrollTemplateDraft.greetingRecipient || ''}
                  onChange={(e) => setEnrollTemplateDraft((p) => (p ? { ...p, greetingRecipient: e.target.value } : p))}
                  style={inputStyle}
                />
              </div>
            </div>

            {/* 3. Body Request Paragraphs */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7, padding: 10, borderRadius: 10, border: '1px solid #e2e8f0', background: '#f8fafc' }}>
              <div style={{ fontSize: 12.2, fontWeight: 800, color: '#0f172a' }}>៣. ខ្លឹមសារស្នើសុំ (៣ កថាខណ្ឌ)</div>
              <div>
                <label style={labelStyle}>កថាខណ្ឌទី១ (ឆ្នាំសិក្សា {academicYearRange} នឹងភ្ជាប់នៅខាងចុងស្វ័យប្រវត្តិ)</label>
                <textarea
                  rows={3}
                  value={enrollTemplateDraft.bodyParagraph1Prefix || ''}
                  onChange={(e) => setEnrollTemplateDraft((p) => (p ? { ...p, bodyParagraph1Prefix: e.target.value } : p))}
                  style={{ ...inputStyle, height: 'auto', padding: '7px 10px', lineHeight: 1.55, resize: 'vertical' }}
                />
              </div>
              <div>
                <label style={labelStyle}>កថាខណ្ឌទី២</label>
                <textarea
                  rows={2}
                  value={enrollTemplateDraft.bodyParagraph2 || ''}
                  onChange={(e) => setEnrollTemplateDraft((p) => (p ? { ...p, bodyParagraph2: e.target.value } : p))}
                  style={{ ...inputStyle, height: 'auto', padding: '7px 10px', lineHeight: 1.55, resize: 'vertical' }}
                />
              </div>
              <div>
                <label style={labelStyle}>កថាខណ្ឌទី៣</label>
                <textarea
                  rows={2}
                  value={enrollTemplateDraft.bodyParagraph3 || ''}
                  onChange={(e) => setEnrollTemplateDraft((p) => (p ? { ...p, bodyParagraph3: e.target.value } : p))}
                  style={{ ...inputStyle, height: 'auto', padding: '7px 10px', lineHeight: 1.55, resize: 'vertical' }}
                />
              </div>
            </div>

            {/* 4. Attachments List */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7, padding: 10, borderRadius: 10, border: '1px solid #e2e8f0', background: '#f8fafc' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ fontSize: 12.2, fontWeight: 800, color: '#0f172a' }}>៤. ឯកសារភ្ជាប់មកជាមួយ</span>
                <button
                  type="button"
                  onClick={() =>
                    setEnrollTemplateDraft((p) => {
                      if (!p) return p;
                      const list = Array.isArray(p.attachments) ? p.attachments : [];
                      const nextIdxKh = toKhmerDigits(list.length + 1);
                      return {
                        ...p,
                        attachments: [...list, { label: `${nextIdxKh}.`, unit: '១ច្បាប់។' }]
                      };
                    })
                  }
                  style={{
                    height: 27,
                    padding: '0 9px',
                    borderRadius: 7,
                    border: 'none',
                    background: '#0f766e',
                    color: '#ffffff',
                    fontSize: 11.4,
                    fontWeight: 800,
                    fontFamily: 'inherit',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    cursor: 'pointer'
                  }}
                >
                  <Plus size={12.5} /> បន្ថែមជួរ
                </button>
              </div>
              <div>
                <label style={labelStyle}>ចំណងជើងឯកសារភ្ជាប់</label>
                <input
                  type="text"
                  value={enrollTemplateDraft.attachmentsHeading || ''}
                  onChange={(e) => setEnrollTemplateDraft((p) => (p ? { ...p, attachmentsHeading: e.target.value } : p))}
                  style={inputStyle}
                />
              </div>
              {(enrollTemplateDraft.attachments || []).map((att, attIdx) => (
                <div key={`tpl-att-${attIdx}`} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <input
                    type="text"
                    placeholder="ឈ្មោះឯកសារភ្ជាប់ (ឧ. ១.សំបុត្របញ្ជាក់កំណើត)"
                    value={att.label || ''}
                    onChange={(e) =>
                      setEnrollTemplateDraft((p) => {
                        if (!p) return p;
                        const nextList = [...(p.attachments || [])];
                        nextList[attIdx] = { ...nextList[attIdx], label: e.target.value };
                        return { ...p, attachments: nextList };
                      })
                    }
                    style={{ ...inputStyle, flex: 1 }}
                  />
                  <input
                    type="text"
                    placeholder="១ច្បាប់។"
                    value={att.unit || ''}
                    onChange={(e) =>
                      setEnrollTemplateDraft((p) => {
                        if (!p) return p;
                        const nextList = [...(p.attachments || [])];
                        nextList[attIdx] = { ...nextList[attIdx], unit: e.target.value };
                        return { ...p, attachments: nextList };
                      })
                    }
                    style={{ ...inputStyle, width: 92, flexShrink: 0 }}
                  />
                  <button
                    type="button"
                    title="លុបជួរនេះ"
                    onClick={() =>
                      setEnrollTemplateDraft((p) => {
                        if (!p) return p;
                        return { ...p, attachments: (p.attachments || []).filter((_, i) => i !== attIdx) };
                      })
                    }
                    style={{
                      width: 34,
                      height: 36,
                      borderRadius: 8,
                      border: '1px solid #fecaca',
                      background: '#fef2f2',
                      color: '#dc2626',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      flexShrink: 0
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>

            {/* 5. Place & Signature Title */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7, padding: 10, borderRadius: 10, border: '1px solid #e2e8f0', background: '#f8fafc' }}>
              <div style={{ fontSize: 12.2, fontWeight: 800, color: '#0f172a' }}>៥. ទីកន្លែង និងហត្ថលេខា</div>
              <div style={{ display: 'grid', gridTemplateColumns: '0.85fr 1.15fr', gap: 8 }}>
                <div>
                  <label style={labelStyle}>ឈ្មោះទីកន្លែង</label>
                  <input
                    type="text"
                    placeholder="ខេមវ័ន"
                    value={enrollTemplateDraft.defaultPlace || ''}
                    onChange={(e) => setEnrollTemplateDraft((p) => (p ? { ...p, defaultPlace: e.target.value } : p))}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>ចំណងជើងហត្ថលេខា</label>
                  <input
                    type="text"
                    placeholder="ហត្ថលេខា និងឈ្មោះសាមីខ្លួន"
                    value={enrollTemplateDraft.signatureTitle || ''}
                    onChange={(e) => setEnrollTemplateDraft((p) => (p ? { ...p, signatureTitle: e.target.value } : p))}
                    style={inputStyle}
                  />
                </div>
              </div>
            </div>
          </div>
        </ReportSectionDrawer>
      )}

      {/* Online Student Enrollment Link Modal (PC + Mobile /pm) */}
      {enrollModalOpen && (
        <div
          className="no-print"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEnrollModalOpen(false);
          }}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 2100,
            background: 'rgba(15, 23, 42, 0.58)',
            display: 'flex',
            alignItems: isMobile ? 'flex-end' : 'center',
            justifyContent: 'center',
            padding: isMobile ? 0 : 16
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: isMobile ? '100%' : 510,
              background: '#ffffff',
              color: '#0f172a',
              borderRadius: isMobile ? '20px 20px 0 0' : 18,
              padding: isMobile ? '18px 16px 26px' : '22px 22px',
              boxShadow: '0 24px 60px rgba(15, 23, 42, 0.35)',
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
              maxHeight: '90dvh',
              overflowY: 'auto'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                <div style={{ width: 36, height: 36, borderRadius: 10, background: 'linear-gradient(135deg, #0f766e 0%, #0d9488 100%)', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <Link2 size={18} />
                </div>
                <div>
                  <div style={{ fontSize: 15.5, fontWeight: 800, color: '#0f172a' }}>
                    Link ចុះឈ្មោះសមណសិស្ស Online
                  </div>
                  <div style={{ fontSize: 12, color: '#64748b' }}>
                    ទទួលទាំងសិស្សថ្មី (រងចាំ Test) និងសិស្សចាស់ (រក្សា ID ដើម គ្មានស្ទួន)
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEnrollModalOpen(false)}
                style={{ width: 34, height: 34, borderRadius: 9, border: '1px solid #e2e8f0', background: '#f8fafc', color: '#334155', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0 }}
              >
                <X size={18} />
              </button>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                padding: '12px 14px',
                borderRadius: 12,
                background: enrollCfg.isOpen ? '#f0fdfa' : '#fef2f2',
                border: `1.5px solid ${enrollCfg.isOpen ? '#5eead4' : '#fecaca'}`
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                {enrollCfg.isOpen ? <Unlock size={18} color="#0f766e" /> : <Lock size={18} color="#dc2626" />}
                <div>
                  <div style={{ fontSize: 13.5, fontWeight: 800, color: enrollCfg.isOpen ? '#115e59' : '#991b1b' }}>
                    {enrollCfg.isOpen ? 'កំពុងបើកទទួលពាក្យសិស្ស Online' : 'បានបិទ Link បណ្ដោះអាសន្ន'}
                  </div>
                  <div style={{ fontSize: 11.8, color: '#475569' }}>
                    {enrollCfg.isOpen
                      ? 'សិស្សថ្មីចូលបញ្ជី «រងចាំ Test» • សិស្សចាស់វាយ ID ឬឈ្មោះដើម្បីបន្តការសិក្សា'
                      : 'អ្នកបើក Link នឹងឃើញសារថាប្រព័ន្ធបានបិទ'}
                  </div>
                </div>
              </div>
              {canEdit && (
                <button
                  type="button"
                  disabled={savingEnrollCfg}
                  onClick={handleToggleEnrollOpen}
                  style={{
                    height: 34,
                    padding: '0 12px',
                    borderRadius: 9,
                    border: 'none',
                    background: enrollCfg.isOpen ? '#dc2626' : '#0f766e',
                    color: '#ffffff',
                    fontSize: 12.2,
                    fontWeight: 700,
                    fontFamily: 'inherit',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap'
                  }}
                >
                  {enrollCfg.isOpen ? 'បិទ Link' : 'បើក Link'}
                </button>
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <label style={{ fontSize: 12.5, fontWeight: 700, color: '#334155' }}>
                តំណភ្ជាប់ផ្ញើឱ្យសិស្ស/អាណាព្យាបាល (ឆ្នាំ {fmtNum(activeYear)})៖
              </label>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  type="text"
                  readOnly
                  value={publicEnrollUrl}
                  onFocus={(e) => e.target.select()}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    height: 40,
                    padding: '0 11px',
                    borderRadius: 10,
                    border: '1.5px solid #cbd5e1',
                    background: '#f8fafc',
                    color: '#0f172a',
                    fontSize: 13,
                    fontFamily: 'monospace'
                  }}
                />
                <button
                  type="button"
                  onClick={handleCopyEnrollLink}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    height: 40,
                    padding: '0 14px',
                    borderRadius: 10,
                    border: 'none',
                    background: copiedEnrollLink ? '#0f766e' : '#0f172a',
                    color: '#ffffff',
                    fontSize: 12.8,
                    fontWeight: 700,
                    fontFamily: 'inherit',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap'
                  }}
                >
                  {copiedEnrollLink ? <Check size={15} /> : <Copy size={15} />}
                  <span>{copiedEnrollLink ? 'បានចម្លង!' : 'ចម្លង Link'}</span>
                </button>
              </div>

              {isLocalhostOrigin && (
                <div style={{ fontSize: 11.8, color: '#b45309', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 9, padding: '7px 10px', lineHeight: 1.5 }}>
                  💡 កំពុងបើកលើ <code>localhost</code> — ពេលផ្ញើឱ្យសិស្សនៅខាងក្រៅ សូមចម្លង Link ពីគេហទំព័រ Online (Vercel) របស់បង។
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 2 }}>
                <button
                  type="button"
                  onClick={handleShareEnrollTelegram}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    height: 40,
                    borderRadius: 10,
                    border: 'none',
                    background: '#0284c7',
                    color: '#ffffff',
                    fontSize: 13,
                    fontWeight: 700,
                    fontFamily: 'inherit',
                    cursor: 'pointer'
                  }}
                >
                  <Send size={15} /> ផ្ញើតាម Telegram
                </button>
                <button
                  type="button"
                  onClick={() => window.open(publicEnrollUrl, '_blank', 'noopener,noreferrer')}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    height: 40,
                    borderRadius: 10,
                    border: '1.5px solid #cbd5e1',
                    background: '#ffffff',
                    color: '#0f172a',
                    fontSize: 13,
                    fontWeight: 700,
                    fontFamily: 'inherit',
                    cursor: 'pointer'
                  }}
                >
                  <ExternalLink size={15} /> បើកសាកល្បង
                </button>
              </div>
            </div>

            {canEdit && (
              <div style={{ paddingTop: 10, borderTop: '1px dashed #e2e8f0', display: 'flex', flexDirection: 'column', gap: 7 }}>
                <label style={{ fontSize: 12.5, fontWeight: 700, color: '#334155' }}>
                  កូដសម្ងាត់ខ្លីការពារ Spam (ជម្រើស — ទុកទទេ = បើកផ្ទាល់)៖
                </label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    type="text"
                    placeholder="ឧ. 2026 (ឬទុកទទេ)"
                    value={enrollPinDraft}
                    onChange={(e) => setEnrollPinDraft(e.target.value)}
                    style={{ ...inputStyle, height: 38, flex: 1 }}
                  />
                  <button
                    type="button"
                    disabled={savingEnrollCfg}
                    onClick={handleSaveEnrollPin}
                    style={{
                      height: 38,
                      padding: '0 14px',
                      borderRadius: 8,
                      border: 'none',
                      background: '#0f766e',
                      color: '#ffffff',
                      fontSize: 12.5,
                      fontWeight: 700,
                      fontFamily: 'inherit',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    រក្សាទុកកូដ
                  </button>
                </div>
              </div>
            )}

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingTop: 10, borderTop: '1px solid #e2e8f0' }}>
              <div style={{ fontSize: 12.5, color: '#475569' }}>
                បានចុះឈ្មោះតាម Online៖{' '}
                <strong style={{ color: '#0f766e' }}>{fmtNum(onlineEnrolledCount)} អង្គ/នាក់</strong>
              </div>
              <button
                type="button"
                disabled={checkingEnrollOnline}
                onClick={handleRefreshEnrollOnline}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  height: 34,
                  padding: '0 12px',
                  borderRadius: 8,
                  border: '1px solid #cbd5e1',
                  background: '#f8fafc',
                  color: '#0f172a',
                  fontSize: 12.2,
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  cursor: 'pointer'
                }}
              >
                <RefreshCw size={13.5} />
                <span>{checkingEnrollOnline ? 'កំពុងឆែក...' : 'ឆែកពាក្យថ្មីឥឡូវ'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Auto-Assign Next Sequential Student IDs Preview Modal (PC + Mobile /pm) */}
      {autoIdModalOpen && (
        <div
          className="no-print"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAutoIdModalOpen(false);
          }}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 2100,
            background: 'rgba(15, 23, 42, 0.58)',
            display: 'flex',
            alignItems: isMobile ? 'flex-end' : 'center',
            justifyContent: 'center',
            padding: isMobile ? 0 : 16
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: isMobile ? '100%' : 480,
              background: '#ffffff',
              color: '#0f172a',
              borderRadius: isMobile ? '20px 20px 0 0' : 18,
              padding: isMobile ? '18px 16px 26px' : '22px 22px',
              boxShadow: '0 24px 60px rgba(15, 23, 42, 0.35)',
              display: 'flex',
              flexDirection: 'column',
              gap: 13,
              maxHeight: '88dvh',
              overflowY: 'auto'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                <div style={{ width: 34, height: 34, borderRadius: 10, background: '#1d4ed8', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Tag size={17} />
                </div>
                <div>
                  <div style={{ fontSize: 15, fontWeight: 800, color: '#0f172a' }}>
                    ចេញលេខ ID សម្គាល់បន្តស្វ័យប្រវត្តិ
                  </div>
                  <div style={{ fontSize: 12, color: '#64748b' }}>
                    ផ្ដល់ជូនតែសិស្សសកម្មដែលមិនទាន់មាន ID (មិនប៉ះ ID ចាស់ទេ)
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAutoIdModalOpen(false)}
                style={{ width: 32, height: 32, borderRadius: 8, border: '1px solid #e2e8f0', background: '#f8fafc', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <X size={16} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 280, overflowY: 'auto', padding: '4px 0' }}>
              {autoIdPlan.map((item, idx) => (
                <div
                  key={`${item.gradeKey}-${item.rowId}`}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: '8px 11px',
                    borderRadius: 10,
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    fontSize: 13.2
                  }}
                >
                  <div>
                    <strong>{fmtNum(idx + 1)}. {item.name}</strong>{' '}
                    <span style={{ fontSize: 11.5, color: '#64748b' }}>({item.gradeLabel})</span>
                  </div>
                  <span style={{ padding: '2px 9px', borderRadius: 999, background: '#dbeafe', color: '#1d4ed8', fontWeight: 800, fontFamily: 'monospace' }}>
                    {item.assignedId}
                  </span>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', paddingTop: 6, borderTop: '1px solid #e2e8f0' }}>
              <button
                type="button"
                onClick={() => setAutoIdModalOpen(false)}
                style={{ height: 40, padding: '0 16px', borderRadius: 10, border: '1px solid #cbd5e1', background: '#ffffff', color: '#334155', fontSize: 13, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}
              >
                បោះបង់
              </button>
              <button
                type="button"
                onClick={handleApplyAutoStudentIds}
                style={{ height: 40, padding: '0 18px', borderRadius: 10, border: 'none', background: '#1d4ed8', color: '#ffffff', fontSize: 13.5, fontWeight: 800, fontFamily: 'inherit', cursor: 'pointer' }}
              >
                បញ្ជាក់ចេញ ID ({fmtNum(autoIdPlan.length)} អង្គ/នាក់)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4x6 Student Photo Gallery & Single Lightbox Modal (PC + Mobile /mp) */}
      <StudentPhotoGalleryModal
        isOpen={photoGalleryOpen || Boolean(singlePhotoStudent)}
        onClose={() => {
          setPhotoGalleryOpen(false);
          setSinglePhotoStudent(null);
        }}
        baseTitle="រូបសិស្សបច្ចុប្បន្ន"
        title="រូបសិស្សបច្ចុប្បន្ន"
        singleStudent={singlePhotoStudent}
        students={activeRows}
        classTabs={photoGalleryClassTabs}
        initialClassId={gradeTab}
        canEdit={canEdit}
        isMobile={isMobile}
        useKhmerNumerals={useKhmerNumerals}
        onUpdatePhoto={handleUpdateStudentPhoto}
        onUpdateDocPhoto={handleUpdateStudentDocPhoto}
      />

      {/* Fullscreen Document Photo Lightbox (Enrollment Form / Birth Certificate) */}
      {/* Interactive 4x6 Portrait Cropper from Saved Enrollment Form */}
      <PortraitCropModal
        isOpen={Boolean(drawerCropOpen && rowModal && isValidPhotoSrc(rowModal.form?.enrollFormPhotoUrl))}
        sourceUrl={rowModal?.form?.enrollFormPhotoUrl || ''}
        studentName={rowModal?.form?.name || ''}
        isMobile={isMobile}
        busy={drawerPhotoBusy}
        onClose={() => setDrawerCropOpen(false)}
        onConfirm={async ({ dataUrl }) => {
          await handleDrawerPhotoPick(dataUrl);
          setDrawerCropOpen(false);
        }}
      />

      {docLightbox && (
        <div
          className="no-print"
          onClick={() => setDocLightbox(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1600,
            background: 'rgba(15, 23, 42, 0.86)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: 780,
              maxHeight: '92vh',
              background: '#ffffff',
              borderRadius: 16,
              padding: 14,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              boxShadow: '0 24px 60px rgba(0,0,0,0.45)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 14.5, fontWeight: 800, color: '#0f172a' }}>{docLightbox.title}</div>
                {docLightbox.studentName && (
                  <div style={{ fontSize: 12, color: '#64748b', fontWeight: 700 }}>សមណសិស្ស៖ {docLightbox.studentName}</div>
                )}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <a
                  href={docLightbox.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ height: 32, padding: '0 10px', borderRadius: 8, border: '1px solid #cbd5e1', background: '#f8fafc', color: '#0f172a', fontSize: 12, fontWeight: 700, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 5 }}
                >
                  <ExternalLink size={13} /> បើករូបពេញ
                </a>
                <button
                  type="button"
                  onClick={() => setDocLightbox(null)}
                  style={{ width: 32, height: 32, borderRadius: 8, border: 'none', background: '#f1f5f9', color: '#334155', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                >
                  <X size={18} />
                </button>
              </div>
            </div>
            <div style={{ overflow: 'auto', maxHeight: '78vh', background: '#0f172a', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <img src={docLightbox.url} alt={docLightbox.title} style={{ maxWidth: '100%', maxHeight: '76vh', objectFit: 'contain', display: 'block' }} />
            </div>
          </div>
        </div>
      )}

      {toastMsg && (
        <div className="no-print" style={{ position: 'fixed', left: '50%', bottom: isMobile ? 92 : 28, transform: 'translateX(-50%)', background: 'rgba(15, 23, 42, 0.94)', color: '#ffffff', padding: '9px 16px', borderRadius: 10, fontSize: 13, fontWeight: 700, zIndex: 1500, pointerEvents: 'none' }}>
          ✓ {toastMsg}
        </div>
      )}
    </div>
  );
}
