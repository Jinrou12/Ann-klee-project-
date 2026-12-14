import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import * as XLSX from 'xlsx';
import {
  History,
  Plus,
  Edit3,
  Trash2,
  Upload,
  ArrowLeft,
  Search,
  Phone,
  BookOpen,
  Camera,
  Users
} from 'lucide-react';
import A4SheetScaler from './A4SheetScaler';
import OfficialSchoolHistoryDocument from './OfficialSchoolHistoryDocument';
import BirthCertificateScanPanel from './BirthCertificateScanPanel';
import JoinedExportBar from './JoinedExportBar';
import ReportSectionDrawer, { ReportEditModeBar } from './ReportSectionDrawer';
import { HistorySectionEditorContent } from './ReportSectionEditors';
import { computePcDockedLayout } from '../utils/pcDockedLayout';
import { INITIAL_STUDENT_PROFILES_2026 } from '../utils/studentHistoryData';
import { normalizeStudentNameKey } from '../utils/studentMaster';
import { buildSchoolHistoryModel, SCHOOL_HISTORY_STORAGE_KEY } from '../utils/schoolHistoryBuilder';
import { toKhmerDigits, toArabicDigits } from '../utils/khmerNumerals';
import { exportGenericAdminDocToWord, exportSchoolHistoryToWord } from '../utils/wordExporter';
import { exportMultiSheetAdminExcel, exportSchoolHistoryToExcel } from '../utils/excelExporter';
import { exportElementToPdf } from '../utils/pdfExporter';
import {
  InlineActionCol,
  InlineActionTh,
  InlineActionTd,
  InlineCellInput,
  InlineCellSelect
} from './InlineTableEditKit';

const SIEMREAP_FONT = "'Khmer OS Siemreap', 'Siemreap', 'Battambang', sans-serif";
const MOUL_FONT = "'Khmer OS Muol Light', 'Khmer OS Moul Light', 'Khmer OS Muol', 'Moul', serif";

const GRADE_TABS = [
  { id: 'k', label: 'ថ្នាក់មត្តេយ្យ', short: 'មត្តេយ្យ' },
  { id: 'g1', label: 'ថ្នាក់ទី១', short: 'ទី១' },
  { id: 'g2', label: 'ថ្នាក់ទី២', short: 'ទី២' },
  { id: 'g3', label: 'ថ្នាក់ទី៣', short: 'ទី៣' }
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

const thStyle = {
  fontFamily: MOUL_FONT,
  fontWeight: 400,
  fontSize: 10.8,
  lineHeight: 1.52,
  textAlign: 'center',
  verticalAlign: 'middle',
  padding: '5.5px 3px',
  color: '#000000',
  background: '#ffffff'
};

const thSubStyle = {
  ...thStyle,
  fontFamily: SIEMREAP_FONT,
  fontWeight: 700,
  fontSize: 10.6,
  lineHeight: 1.48,
  padding: '4.5px 3px'
};

const tdStyle = {
  fontFamily: SIEMREAP_FONT,
  fontWeight: 400,
  fontSize: 11.2,
  lineHeight: 1.52,
  verticalAlign: 'middle',
  padding: '4.5px 4px',
  color: '#000000'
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
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14.5 }}>
            ប្រវត្តិរូបសមណសិស្ស {gradeLabel} ឆ្នាំសិក្សា {academicYearRange}
          </div>
          <div style={{ fontFamily: SIEMREAP_FONT, fontSize: 12, marginTop: 2 }}>
            សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម ខេត្តកំពង់ចាម
          </div>
        </div>

        <table
          className={`official-grid official-grid-compact${canInline ? ' has-inline-action-col' : ''}`}
          style={{ width: '100%', tableLayout: 'fixed', background: '#ffffff' }}
        >
          <colgroup>
            <col style={{ width: '3.5%' }} />
            <col style={{ width: '13.5%' }} />
            <col style={{ width: '5.5%' }} />
            <col style={{ width: '4.5%' }} />
            <col style={{ width: '8.5%' }} />
            <col style={{ width: '4%' }} />
            <col style={{ width: '9.5%' }} />
            <col style={{ width: '9%' }} />
            <col style={{ width: '9%' }} />
            <col style={{ width: '9%' }} />
            <col style={{ width: '13.5%' }} />
            <col style={{ width: '10.5%' }} />
            <InlineActionCol show={canInline} width={30} />
          </colgroup>
          <thead>
            <tr>
              <th rowSpan={2} style={thStyle}>ល.រ</th>
              <th rowSpan={2} style={thStyle}>គោត្តនាម-នាម</th>
              <th rowSpan={2} style={thStyle}>ភេទ</th>
              <th rowSpan={2} style={thStyle}>សិស្ស</th>
              <th rowSpan={2} style={thStyle}>ថ្ងៃខែឆ្នាំកំណើត</th>
              <th rowSpan={2} style={thStyle}>អាយុ</th>
              <th colSpan={4} style={thStyle}>ទីកន្លែងកំណើត</th>
              <th rowSpan={2} style={thStyle}>ឪពុក / ម្ដាយ</th>
              <th rowSpan={2} style={thStyle}>លេខទូរស័ព្ទ</th>
              <InlineActionTh show={canInline} rowSpan={2} width={30} />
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
                    fatherName: r.fatherName || '',
                    motherName: r.motherName || '',
                    guardianPhone: r.guardianPhone || ''
                  }
                });
              };
              const setVal = (field, val) =>
                setRowDraft((prev) => (prev ? { ...prev, values: { ...prev.values, [field]: val } } : prev));
              const renderCell = (field, displayText, align = 'center', kind = 'text', extraTdStyle = null) => (
                <td style={{ ...tdStyle, textAlign: align, ...(extraTdStyle || {}), padding: isEditing ? '2px 2px' : tdStyle.padding }}>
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
              const isRemoved = Boolean(
                r.removedFromActive ||
                  (activeMasterNameSet &&
                    activeMasterNameSet.size > 0 &&
                    !activeMasterNameSet.has(normalizeStudentNameKey(r.name)))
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
                          const fields = ['no', 'name', 'gender', 'status', 'dob', 'age', 'village', 'commune', 'district', 'province', 'fatherName', 'guardianPhone'];
                          const focus = fields[colIdx] && fields[colIdx] !== 'no' ? fields[colIdx] : 'name';
                          startEdit(focus);
                        }
                      : undefined
                  }
                  title={
                    canInline && !isEditing
                      ? isRemoved
                        ? 'សមណសិស្សនេះត្រូវបានដក/លុបពីបញ្ជីសកម្ម (រក្សាទុកក្នុងប្រវត្តិរូប — ព្រីន/PDF ចេញស-ខ្មៅ) • ចុចពីរដងដើម្បីកែ'
                        : 'ចុចពីរដងដើម្បីកែប្រវត្តិរូបនេះ'
                      : undefined
                  }
                  style={canInline && !isEditing ? { cursor: 'pointer' } : undefined}
                >
                  <td style={{ ...tdStyle, textAlign: 'center' }}>{fmt(idx + 1)}</td>
                  {renderCell('name', r.name, 'left')}
                  {renderCell('gender', r.gender, 'center', 'gender')}
                  {renderCell('status', r.status, 'center', 'status')}
                  {renderCell('dob', fmt(r.dob), 'center', 'text', { whiteSpace: 'nowrap', fontSize: 10.6 })}
                  {renderCell('age', fmt(r.age), 'center')}
                  {renderCell('village', r.village, 'center')}
                  {renderCell('commune', r.commune, 'center')}
                  {renderCell('district', r.district, 'center')}
                  {renderCell('province', r.province, 'center')}
                  <td style={{ ...tdStyle, textAlign: 'left', fontSize: 10.2, lineHeight: 1.38, padding: isEditing ? '2px 2px' : '3.5px 4px' }}>
                    {isEditing && activeDraft ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <InlineCellInput
                          compact
                          align="left"
                          placeholder="ឪពុក"
                          value={activeDraft.values.fatherName}
                          onChange={(v) => setVal('fatherName', v)}
                          onEnter={commitEdit}
                          onEscape={closeEdit}
                          autoFocus={activeDraft.focus === 'fatherName'}
                        />
                        <InlineCellInput
                          compact
                          align="left"
                          placeholder="ម្ដាយ"
                          value={activeDraft.values.motherName}
                          onChange={(v) => setVal('motherName', v)}
                          onEnter={commitEdit}
                          onEscape={closeEdit}
                        />
                      </div>
                    ) : r.fatherName || r.motherName ? (
                      <div>
                        {r.fatherName && <div>ឪ៖ {r.fatherName}</div>}
                        {r.motherName && <div>ម៖ {r.motherName}</div>}
                      </div>
                    ) : (
                      ''
                    )}
                  </td>
                  {renderCell('guardianPhone', fmt(r.guardianPhone), 'center', 'text', { whiteSpace: 'nowrap', fontSize: 10.5 })}
                  <InlineActionTd
                    show={canInline}
                    isEditing={isEditing}
                    onDone={commitEdit}
                    onDelete={onDeleteRow ? () => onDeleteRow(r) : null}
                  />
                </tr>
              );
            })}
          </tbody>
        </table>

        <div className="signature-block avoid-break" style={{ marginTop: 8, fontFamily: SIEMREAP_FONT, fontSize: 12 }}>
          សរុបសមណសិស្ស{gradeLabel}៖ <strong>{fmt(rows.length)} អង្គ/នាក់</strong> (សិស្សថ្មី <strong>{fmt(newCount)}</strong> • សិស្សចាស់ <strong>{fmt(oldCount)}</strong>)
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
    initialTabRequest?.tab && ['profiles', 'scan', 'school_history'].includes(initialTabRequest.tab)
      ? initialTabRequest.tab
      : 'profiles'
  ); // 'profiles' | 'scan' | 'school_history'
  const [lastTabReqSeq, setLastTabReqSeq] = useState(initialTabRequest?.seq || 0);
  if (initialTabRequest?.seq && initialTabRequest.seq !== lastTabReqSeq) {
    setLastTabReqSeq(initialTabRequest.seq);
    if (['profiles', 'scan', 'school_history'].includes(initialTabRequest.tab)) {
      setMainTab(initialTabRequest.tab);
    }
  }
  const [gradeTab, setGradeTab] = useState('k'); // 'k' | 'g1' | 'g2' | 'g3'
  const [scanQueue, setScanQueue] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'ថ្មី' | 'ចាស់'
  const [rowModal, setRowModal] = useState(null);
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
    toastRef.current = setTimeout(() => setToastMsg(''), 2600);
  }, []);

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
  const isScanTab = mainTab === 'scan';
  const isSchoolHistoryTab = mainTab === 'school_history';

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
            ((isSchoolHistoryTab && isEditingHistory && activeHistorySection) || (isProfilesTab && rowModal))
        ),
        isWide: Boolean(isSchoolHistoryTab && activeHistorySecObj?.wide),
        viewportWidth
      }),
    [isMobile, canEdit, isSchoolHistoryTab, isEditingHistory, activeHistorySection, activeHistorySecObj, isProfilesTab, rowModal, viewportWidth, isExportingPdf]
  );
  const activeRows = useMemo(
    () => (gradesData[gradeTab] || []),
    [gradesData, gradeTab]
  );
  const activeGradeLabel = GRADE_TABS.find((t) => t.id === gradeTab)?.label || '';

  const filteredRows = useMemo(() => {
    const q = String(searchQuery || '').trim().toLowerCase();
    return activeRows.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        String(r.name || '').toLowerCase().includes(q) ||
        String(r.village || '').toLowerCase().includes(q) ||
        String(r.commune || '').toLowerCase().includes(q) ||
        String(r.province || '').toLowerCase().includes(q) ||
        String(r.fatherName || '').toLowerCase().includes(q) ||
        String(r.motherName || '').toLowerCase().includes(q) ||
        String(r.guardianPhone || '').toLowerCase().includes(q)
      );
    });
  }, [activeRows, searchQuery, statusFilter]);

  const commitGrades = useCallback(
    (nextGrades, msg) => {
      if (typeof onUpdateAdminReport !== 'function') return;
      onUpdateAdminReport(storageKey, { id: `admin-${storageKey}`, studentProfilesV1: true, ...nextGrades });
      if (msg) showToast(msg);
    },
    [onUpdateAdminReport, storageKey, showToast]
  );

  const handleSaveRow = () => {
    if (!rowModal) return;
    const name = String(rowModal.form.name || '').trim();
    if (!name) {
      alert('សូមបញ្ចូលគោត្តនាម-នាមសមណសិស្ស!');
      return;
    }
    const gKey = rowModal.gradeKey;
    const list = [...(gradesData[gKey] || [])];
    const clean = { ...rowModal.form, name };
    if (rowModal.isNew) list.push(clean);
    else {
      const idx = list.findIndex((r) => r.id === clean.id);
      if (idx >= 0) list[idx] = clean;
      else list.push(clean);
    }
    commitGrades({ ...gradesData, [gKey]: list }, rowModal.isNew ? 'បានបន្ថែមប្រវត្តិរូបសមណសិស្ស' : 'បានរក្សាទុកប្រវត្តិរូប');
    setRowModal(null);
  };

  const handleInlineSaveRow = (rowId, values) => {
    const name = String(values?.name || '').trim();
    if (!name) {
      showToast('ឈ្មោះមិនអាចទទេបានទេ');
      return;
    }
    const list = (gradesData[gradeTab] || []).map((r) =>
      r.id === rowId
        ? {
            ...r,
            name,
            gender: values.gender || 'បព្វជិត',
            status: values.status || 'ថ្មី',
            dob: toArabicDigits(String(values.dob || '')).trim(),
            age: toArabicDigits(String(values.age || '')).trim(),
            village: String(values.village || '').trim(),
            commune: String(values.commune || '').trim(),
            district: String(values.district || '').trim(),
            province: String(values.province || '').trim(),
            fatherName: String(values.fatherName || '').trim(),
            motherName: String(values.motherName || '').trim(),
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
      const normalizedEntries = [];
      entries.forEach((entry, idx) => {
        const gKey = ['k', 'g1', 'g2', 'g3'].includes(entry?.gradeKey) ? entry.gradeKey : gradeTab;
        const p = entry?.profile || {};
        const name = String(p.name || '').trim();
        if (!name) return;
        const profileObj = {
          id: `prof-${gKey}-scan-${ts}-${idx}`,
          name,
          gender: p.gender || 'បព្វជិត',
          status: p.status || 'ថ្មី',
          dob: toArabicDigits(String(p.dob || '')).trim(),
          age: toArabicDigits(String(p.age || '')).trim(),
          village: String(p.village || '').trim(),
          commune: String(p.commune || '').trim(),
          district: String(p.district || '').trim(),
          province: String(p.province || '').trim(),
          fatherName: String(p.fatherName || '').trim(),
          motherName: String(p.motherName || '').trim(),
          guardianPhone: toArabicDigits(String(p.guardianPhone || '')).trim()
        };
        next[gKey].push(profileObj);
        normalizedEntries.push({ gradeKey: gKey, profile: profileObj });
        added += 1;
      });
      if (added > 0) {
        if (typeof onSyncScannedToMaster === 'function') {
          onSyncScannedToMaster({
            storageKey,
            nextGrades: next,
            entries: normalizedEntries
          });
          showToast(`បានបញ្ចូល ${fmtNum(added)} អង្គ ទៅប្រវត្តិរូប និងបញ្ជីសិស្សមេ (⏳ រង់ចាំ Test)`);
        } else {
          commitGrades(next, `បានបញ្ចូលប្រវត្តិរូបពីសំបុត្រកំណើត ${fmtNum(added)} អង្គ/នាក់`);
        }
      }
    },
    [gradesData, gradeTab, commitGrades, fmtNum, onSyncScannedToMaster, storageKey, showToast]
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

  const isRowRemovedFromActive = useCallback(
    (row) =>
      Boolean(
        row?.removedFromActive ||
          (activeMasterNameSet.size > 0 && !activeMasterNameSet.has(normalizeStudentNameKey(row?.name)))
      ),
    [activeMasterNameSet]
  );

  const removedInActiveGradeCount = useMemo(
    () => activeRows.filter((r) => isRowRemovedFromActive(r)).length,
    [activeRows, isRowRemovedFromActive]
  );

  const handleDeleteRow = (row) => {
    const alreadyRemoved = isRowRemovedFromActive(row);
    if (!alreadyRemoved) {
      if (
        !window.confirm(
          `សម្គាល់ «${row.name}» ជាឈប់/ដកឈ្មោះ (ចេញពណ៌សម្គាល់លើអេក្រង់ ដោយមិនលុបបាត់ពីប្រវត្តិរូប)?`
        )
      ) {
        return;
      }
      commitGrades(
        {
          ...gradesData,
          [gradeTab]: activeRows.map((r) => (r.id === row.id ? { ...r, removedFromActive: true } : r))
        },
        `បានសម្គាល់ «${row.name}» ជាពណ៌សម្គាល់ (រក្សាទុកក្នុងប្រវត្តិរូបដដែល)`
      );
      if (rowModal?.form?.id === row.id) setRowModal(null);
      return;
    }
    if (
      !window.confirm(
        `«${row.name}» ត្រូវបានសម្គាល់ឈប់/ដកឈ្មោះរួចហើយ (នៅរក្សាទុកក្នុងប្រវត្តិរូប)។\nតើបងពិតជាចង់លុបជួរនេះចេញជាអចិន្ត្រៃយ៍មែនទេ?`
      )
    ) {
      return;
    }
    commitGrades(
      { ...gradesData, [gradeTab]: activeRows.filter((r) => r.id !== row.id) },
      `បានលុប «${row.name}» ជាអចិន្ត្រៃយ៍`
    );
    if (rowModal?.form?.id === row.id) setRowModal(null);
  };

  const handleImportExcel = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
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
      for (const sName of wb.SheetNames) {
        const hit = mapSheets.find(([re]) => re.test(sName));
        if (!hit) continue;
        const gKey = hit[1];
        const rows = XLSX.utils.sheet_to_json(wb.Sheets[sName], { header: 1, defval: '', raw: true });
        const headerRowText = (rows[1] || []).concat(rows[2] || []).map((c) => String(c || ''));
        const hasSeparateParents = headerRowText.some((h) => h.includes('ឪពុក')) && headerRowText.some((h) => h.includes('ម្ដាយ') || h.includes('ម្តាយ'));
        const list = [];
        for (let i = 2; i < rows.length; i++) {
          const r = rows[i] || [];
          const name = String(r[1] || '').trim();
          if (!name || name.includes('គោត្តនាម')) continue;
          let dob = String(r[4] || '').trim();
          if (typeof r[4] === 'number' && r[4] > 20000) {
            const d = XLSX.SSF.parse_date_code(r[4]);
            if (d) dob = `${String(d.d).padStart(2, '0')}/${String(d.m).padStart(2, '0')}/${d.y}`;
          }
          const fatherName = hasSeparateParents ? String(r[10] || '').trim() : '';
          const motherName = hasSeparateParents ? String(r[11] || '').trim() : '';
          const rawPhone = toArabicDigits(String(r[hasSeparateParents ? 12 : 10] || '')).replace(/[^0-9]/g, '');
          list.push({
            id: `prof-${gKey}-imp-${list.length + 1}`,
            name,
            gender: String(r[2] || 'បព្វជិត').trim(),
            status: String(r[3] || '').trim() === 'ចាស' ? 'ចាស់' : (String(r[3] || 'ថ្មី').trim() || 'ថ្មី'),
            dob,
            age: String(r[5] || '').trim(),
            village: String(r[6] || '').trim(),
            commune: String(r[7] || '').trim(),
            district: String(r[8] || '').trim(),
            province: String(r[9] || '').trim(),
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
      commitGrades(next, `បាន Import ប្រវត្តិរូបសមណសិស្ស ${fmtNum(importedTotal)} អង្គ/នាក់`);
    } catch (err) {
      alert(err?.message || 'មិនអាច Import ឯកសារ Excel បានទេ');
    }
  };

  const docId = isProfilesTab ? 'printable-student-profiles-document' : 'printable-school-history-clone';
  const offId = isProfilesTab ? 'offscreen-student-profiles-document' : 'offscreen-school-history-clone';

  const handleDownloadPdf = async () => {
    const el = document.getElementById(docId) || document.getElementById(offId);
    if (!el) return;
    setIsExportingPdf(true);
    try {
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      await exportElementToPdf(
        el,
        isProfilesTab ? `ប្រវត្តិរូបសមណសិស្ស_${activeGradeLabel}_${activeYear}.pdf` : `ប្រវត្តិសង្ខេបសាលា_${activeYear}.pdf`,
        { isMobile }
      );
    } catch (err) {
      alert(err?.message || 'មិនអាចបង្កើតឯកសារ PDF បានទេ!');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownloadWord = async () => {
    if (!isProfilesTab) {
      await exportSchoolHistoryToWord(liveSchoolHistoryModel, { mobileWysiwyg: isMobile });
      return;
    }
    const exportRows = searchQuery || statusFilter !== 'all' ? filteredRows : activeRows;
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
        colPercents: [3.5, 13.5, 5.5, 4.5, 8.5, 4, 9.5, 9, 9, 9, 13.5, 10.5],
        headerRows: [
          [
            { text: 'ល.រ', rowSpan: 2 },
            { text: 'គោត្តនាម-នាម', rowSpan: 2 },
            { text: 'ភេទ', rowSpan: 2 },
            { text: 'សិស្ស', rowSpan: 2 },
            { text: 'ថ្ងៃខែឆ្នាំកំណើត', rowSpan: 2 },
            { text: 'អាយុ', rowSpan: 2 },
            { text: 'ទីកន្លែងកំណើត', colSpan: 4 },
            { text: 'ឪពុក / ម្ដាយ', rowSpan: 2 },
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
          { text: r.gender, align: 'center' },
          { text: r.status, align: 'center' },
          { text: fmtNum(r.dob), align: 'center' },
          { text: fmtNum(r.age), align: 'center' },
          { text: r.village, align: 'center' },
          { text: r.commune, align: 'center' },
          { text: r.district, align: 'center' },
          { text: r.province, align: 'center' },
          {
            text: [r.fatherName && `ឪ៖ ${r.fatherName}`, r.motherName && `ម៖ ${r.motherName}`].filter(Boolean).join('\n'),
            align: 'left'
          },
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
    if (!isProfilesTab) {
      await exportSchoolHistoryToExcel(liveSchoolHistoryModel, {}, { mobileWysiwyg: isMobile });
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
        colWidths: [6, 20, 9, 8, 13, 7, 14, 13, 13, 13, 18, 18, 16],
        headerRows: [
          [
            { text: 'ល.រ', rowSpan: 2 },
            { text: 'គោត្តនាម-នាម', rowSpan: 2 },
            { text: 'ភេទ', rowSpan: 2 },
            { text: 'សិស្ស', rowSpan: 2 },
            { text: 'ថ្ងៃខែឆ្នាំកំណើត', rowSpan: 2 },
            { text: 'អាយុ', rowSpan: 2 },
            { text: 'ទីកន្លែងកំណើត', colSpan: 4 },
            { text: 'ឈ្មោះឪពុក', rowSpan: 2 },
            { text: 'ឈ្មោះម្ដាយ', rowSpan: 2 },
            { text: 'ទូរស័ព្ទអាណាព្យាបាល', rowSpan: 2 }
          ],
          [
            { text: 'ភូមិ', sub: true },
            { text: 'ឃុំ/សង្កាត់', sub: true },
            { text: 'ស្រុក/ខណ្ឌ', sub: true },
            { text: 'រាជធានី/ខេត្ត', sub: true }
          ]
        ],
        colAligns: ['center', 'left', 'center', 'center', 'center', 'center', 'center', 'center', 'center', 'center', 'left', 'left', 'center'],
        rows: gRows.map((r, i) => [
          fmtNum(i + 1),
          r.name,
          r.gender,
          r.status,
          fmtNum(r.dob),
          fmtNum(r.age),
          r.village,
          r.commune,
          r.district,
          r.province,
          r.fatherName || '',
          r.motherName || '',
          fmtNum(r.guardianPhone)
        ]),
        afterTableLines: [`សរុបសមណសិស្ស${label}៖ ${fmtNum(gRows.length)} អង្គ/នាក់`]
      };
    });
    await exportMultiSheetAdminExcel(sheets, `ប្រវត្តិរូបសមណសិស្ស៤ថ្នាក់_${activeYear}.xlsx`);
  };

  const showMobileCards = isMobile && !mobilePreviewA4;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: isMobile ? 10 : 14 }}>
      <input ref={fileInputRef} type="file" accept=".xlsx,.xlsm,.xls" onChange={handleImportExcel} style={{ display: 'none' }} />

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
              <div style={{ width: 38, height: 38, borderRadius: 11, background: 'linear-gradient(135deg, #475569 0%, #334155 100%)', color: '#ffffff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <History size={19} />
              </div>
              <div style={{ minWidth: 0 }}>
                <h2 style={{ margin: 0, fontSize: 15.5, fontWeight: 800, color: '#0f172a', lineHeight: 1.3 }}>
                  ប្រវត្តិរូបសិស្ស/សាលា
                </h2>
                <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 2 }}>
                  ឆ្នាំសិក្សា {academicYearRange} • សរុប {fmtNum(totalAllGrades)} អង្គ/នាក់
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              {onBackToMain && (
                <button type="button" onClick={onBackToMain} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, height: 32, padding: '0 12px', borderRadius: 999, border: '1px solid #cbd5e1', background: '#f8fafc', color: '#334155', fontSize: 12.2, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}>
                  <ArrowLeft size={14} /> <span>ត្រឡប់</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Row 1: 3 Full-Width Segmented Mode Tabs (ប្រវត្តិរូបសិស្ស | Scan | ប្រវត្តិសាលា) */}
        <div
          role="tablist"
          aria-label="ផ្នែកប្រវត្តិរូបសិស្ស និងប្រវត្តិសាលា"
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr 1fr',
            gap: isMobile ? 6 : 10,
            paddingBottom: isScanTab ? 0 : 12,
            borderBottom: isScanTab ? 'none' : '1px solid #e2e8f0'
          }}
        >
          {[
            {
              id: 'profiles',
              label: 'ប្រវត្តិរូបសិស្ស',
              icon: <Users size={isMobile ? 13.5 : 15} />,
              badge: isMobile ? null : fmtNum(totalAllGrades),
              activeBg: 'linear-gradient(135deg, #475569 0%, #1e293b 100%)',
              activeBorder: '#1e293b',
              activeShadow: '0 3px 9px rgba(30, 41, 59, 0.24)'
            },
            {
              id: 'scan',
              label: 'Scan',
              icon: <Camera size={isMobile ? 13.5 : 15} />,
              badge: pendingScanCount > 0 ? fmtNum(pendingScanCount) : null,
              activeBg: 'linear-gradient(135deg, #475569 0%, #1e293b 100%)',
              activeBorder: '#1e293b',
              activeShadow: '0 3px 9px rgba(30, 41, 59, 0.24)'
            },
            {
              id: 'school_history',
              label: 'ប្រវត្តិសាលា',
              icon: <BookOpen size={isMobile ? 13.5 : 15} />,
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
                  gap: isMobile ? 4 : 7,
                  height: isMobile ? 36 : 40,
                  padding: isMobile ? '0 6px' : '0 14px',
                  borderRadius: 11,
                  border: `1.5px solid ${active ? btn.activeBorder : '#cbd5e1'}`,
                  background: active ? btn.activeBg : '#f8fafc',
                  color: active ? '#ffffff' : '#1e293b',
                  fontSize: isMobile ? 11.8 : 13.8,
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
                      fontSize: 11,
                      padding: '1px 7px',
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

        {/* Row 2 (Centered): Actions + Joined Export Pill Strip */}
        {!isScanTab && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: isMobile ? 8 : 12, marginTop: 11 }}>
            {canEdit && (isProfilesTab || (isMobile && isSchoolHistoryTab)) && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                {isProfilesTab && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setRowModal({
                          gradeKey: gradeTab,
                          isNew: true,
                          form: { id: `prof-${gradeTab}-${Date.now()}`, name: '', gender: 'បព្វជិត', status: 'ថ្មី', dob: '', age: '', village: '', commune: '', district: '', province: 'កំពង់ចាម', fatherName: '', motherName: '', guardianPhone: '' }
                        })
                      }
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: '#334155', border: 'none', color: '#ffffff', padding: isMobile ? '7px 11px' : '8px 13px', borderRadius: 8, fontSize: 12.5, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}
                    >
                      <Plus size={14} /> បន្ថែមប្រវត្តិសិស្ស
                    </button>
                    <button type="button" onClick={() => fileInputRef.current?.click()} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: '#f8fafc', border: '1px solid #cbd5e1', color: '#334155', padding: isMobile ? '7px 10px' : '8px 12px', borderRadius: 8, fontSize: 12.5, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}>
                      <Upload size={14} /> Import Excel
                    </button>
                  </>
                )}
                {isMobile && isSchoolHistoryTab && (
                  <button
                    type="button"
                    onClick={() => (isEditingHistory ? handleCloseHistoryEditor() : handleOpenHistoryEditor())}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      background: isEditingHistory ? '#0284c7' : '#f8fafc',
                      border: `1px solid ${isEditingHistory ? '#0369a1' : '#cbd5e1'}`,
                      color: isEditingHistory ? '#ffffff' : '#1e293b',
                      padding: '7px 11px',
                      borderRadius: 8,
                      fontSize: 12.5,
                      fontWeight: 700,
                      fontFamily: 'inherit',
                      cursor: 'pointer'
                    }}
                  >
                    <Edit3 size={14} />
                    <span>{isEditingHistory ? 'បិទ Edit Mode' : 'របៀបកែប្រែ'}</span>
                  </button>
                )}
              </div>
            )}

            <JoinedExportBar
              isMobile={isMobile}
              canExportOffice={canExportOffice}
              canDownloadPdf={canDownloadPdf}
              onDownloadExcel={handleDownloadExcel}
              onDownloadWord={handleDownloadWord}
              onDownloadPdf={handleDownloadPdf}
              onPrint={onPrint}
              isExportingPdf={isExportingPdf}
              excelLabel={isProfilesTab ? 'Excel (4 Sheets)' : 'Excel'}
              reportTitle={isProfilesTab ? `ប្រវត្តិរូបសមណសិស្ស_${activeGradeLabel}` : `ប្រវត្តិសង្ខេបសាលា_${activeYear}`}
            />
          </div>
        )}

        {/* Row 3 (Centered): 4 Grade Sub-Tabs */}
        {isProfilesTab && (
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
                    padding: isMobile ? '6px 10px' : '7px 14px',
                    borderRadius: 10,
                    border: `1.5px solid ${active ? '#334155' : '#cbd5e1'}`,
                    background: active ? 'linear-gradient(135deg, #475569 0%, #1e293b 100%)' : '#f8fafc',
                    color: active ? '#ffffff' : '#1e293b',
                    fontSize: isMobile ? 12 : 12.8,
                    fontWeight: 700,
                    fontFamily: 'inherit',
                    cursor: 'pointer'
                  }}
                >
                  <span>{isMobile ? tab.short : tab.label}</span>
                  <span style={{ fontSize: 11, padding: '1px 7px', borderRadius: 999, background: active ? 'rgba(255,255,255,0.22)' : '#e2e8f0' }}>
                    {fmtNum(count)}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Row 4: Search, New/Old Filter & Live Summary */}
        {isProfilesTab && (
          <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid #f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', flex: '1 1 320px' }}>
              <div style={{ position: 'relative', flex: '1 1 200px', maxWidth: 320 }}>
                <Search size={14} color="#64748b" style={{ position: 'absolute', left: 10, top: 10, pointerEvents: 'none' }} />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ស្វែងរកឈ្មោះ ភូមិ ខេត្ត ឬលេខទូរស័ព្ទ..."
                  style={{ ...inputStyle, height: 34, paddingLeft: 30, fontSize: 12.5 }}
                />
              </div>
              {[{ id: 'all', label: 'ទាំងអស់' }, { id: 'ថ្មី', label: 'សិស្សថ្មី' }, { id: 'ចាស់', label: 'សិស្សចាស់' }].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setStatusFilter(opt.id)}
                  style={{
                    padding: '4px 11px',
                    borderRadius: 999,
                    border: `1px solid ${statusFilter === opt.id ? '#334155' : '#cbd5e1'}`,
                    background: statusFilter === opt.id ? '#334155' : '#f8fafc',
                    color: statusFilter === opt.id ? '#ffffff' : '#334155',
                    fontSize: 12,
                    fontWeight: 700,
                    fontFamily: 'inherit',
                    cursor: 'pointer'
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {removedInActiveGradeCount > 0 && (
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
                  ● ផ្ទៃពណ៌ ({fmtNum(removedInActiveGradeCount)} អង្គ) = បានដក/ឈប់ • ព្រីន/PDF ចេញស-ខ្មៅធម្មតា
                </span>
              )}
              <div style={{ fontSize: 12.2, fontWeight: 700, color: '#475569' }}>
                {activeGradeLabel}៖ សរុប {fmtNum(activeRows.length)} អង្គ/នាក់
              </div>
            </div>
          </div>
        )}
      </div>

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
      ) : showMobileCards ? (
        <>
          <div className="no-print" style={{ display: 'flex', flexDirection: 'column', gap: 7, paddingBottom: isMobile && rowModal ? '52vh' : 0 }}>
            {filteredRows.map((r, idx) => {
              const isRemoved = isRowRemovedFromActive(r);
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
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 11.5, fontWeight: 800, background: isRemoved ? '#fecdd3' : '#e2e8f0', color: isRemoved ? '#9f1239' : '#1e293b', borderRadius: 6, padding: '1px 6px' }}>{fmtNum(idx + 1)}</span>
                      <strong style={{ fontSize: 14, color: isRemoved ? '#881337' : '#0f172a' }}>{r.name}</strong>
                      <span style={{ fontSize: 10.8, fontWeight: 700, padding: '1px 7px', borderRadius: 999, background: r.status === 'ថ្មី' ? '#ecfdf5' : '#eff6ff', color: r.status === 'ថ្មី' ? '#047857' : '#1d4ed8' }}>{r.status}</span>
                      {isRemoved && (
                        <span style={{ fontSize: 10.5, fontWeight: 700, padding: '1px 7px', borderRadius: 999, background: '#ffe4e6', border: '1px solid #fda4af', color: '#9f1239' }}>
                          ដកឈ្មោះ / ឈប់
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 12, color: '#475569', marginTop: 4 }}>
                      កើត៖ {fmtNum(r.dob)} (អាយុ {fmtNum(r.age)})
                    </div>
                    <div style={{ fontSize: 11.8, color: '#64748b', marginTop: 2 }}>
                      {[r.village && `ភូមិ${r.village}`, r.commune, r.district, r.province].filter(Boolean).join(' • ')}
                    </div>
                    {(r.fatherName || r.motherName) && (
                      <div style={{ fontSize: 11.8, color: '#334155', marginTop: 3, fontWeight: 600 }}>
                        {[r.fatherName && `ឪពុក៖ ${r.fatherName}`, r.motherName && `ម្ដាយ៖ ${r.motherName}`].filter(Boolean).join(' • ')}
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
                  </div>
                  {canEdit && (
                    <div style={{ display: 'flex', gap: 5 }}>
                      <button type="button" onClick={() => setRowModal({ gradeKey: gradeTab, isNew: false, form: { ...r } })} style={{ width: 29, height: 29, borderRadius: 8, border: '1px solid #cbd5e1', background: '#f8fafc', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><Edit3 size={13} /></button>
                      <button type="button" onClick={() => handleDeleteRow(r)} style={{ width: 29, height: 29, borderRadius: 8, border: '1px solid #fecaca', background: '#fef2f2', color: '#dc2626', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><Trash2 size={13} /></button>
                    </div>
                  )}
                </div>
              </div>
              );
            })}
          </div>
          <div className="offscreen-print-container" aria-hidden="true">
            <OfficialStudentProfilesDoc
              id={offId}
              gradeLabel={activeGradeLabel}
              academicYearRange={academicYearRange}
              rows={searchQuery || statusFilter !== 'all' ? filteredRows : activeRows}
              useKhmerNumerals={useKhmerNumerals}
              activeMasterNameSet={activeMasterNameSet}
              isExportingPdf
            />
          </div>
        </>
      ) : (
        <div
          className="admin-report-paper-shift"
          style={{
            paddingBottom: isMobile && rowModal ? '52vh' : 0,
            ...(pcDockedLayout.isDocked ? pcDockedLayout.boxStyle : {})
          }}
        >
          <A4SheetScaler key="student-profiles-a4" orientation="landscape">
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
              onDeleteRow={handleDeleteRow}
            />
          </A4SheetScaler>
        </div>
      )}

      {/* Docked Side / Bottom Drawer for Student Profile (Image 2 Style — Zero Dark Backdrop!) */}
      {rowModal && (
        <ReportSectionDrawer
          isOpen
          isMobile={isMobile}
          sections={[{ id: 'student_profile', label: rowModal.isNew ? 'បន្ថែមប្រវត្តិរូបសមណសិស្ស' : 'កែប្រវត្តិរូបសមណសិស្ស' }]}
          activeSectionId="student_profile"
          onSelectSection={() => {}}
          onSave={handleSaveRow}
          onCancel={() => setRowModal(null)}
          onDelete={!rowModal.isNew ? () => handleDeleteRow(rowModal.form) : null}
          theme="sky"
          headerHeight={headerHeight}
          drawerWidthPx={pcDockedLayout.isDocked ? pcDockedLayout.drawerWidth : null}
        >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: 8 }}>
                <div><label style={labelStyle}>គោត្តនាម-នាម *</label><input type="text" value={rowModal.form.name || ''} onChange={(e) => setRowModal((p) => ({ ...p, form: { ...p.form, name: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>ភេទ</label><select value={rowModal.form.gender || 'បព្វជិត'} onChange={(e) => setRowModal((p) => ({ ...p, form: { ...p.form, gender: e.target.value } }))} style={inputStyle}><option value="បព្វជិត">បព្វជិត</option><option value="ប្រុស">ប្រុស</option><option value="ស្រី">ស្រី</option></select></div>
                <div><label style={labelStyle}>សិស្ស</label><select value={rowModal.form.status || 'ថ្មី'} onChange={(e) => setRowModal((p) => ({ ...p, form: { ...p.form, status: e.target.value } }))} style={inputStyle}><option value="ថ្មី">ថ្មី</option><option value="ចាស់">ចាស់</option></select></div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <div><label style={labelStyle}>ឈ្មោះឪពុក</label><input type="text" value={rowModal.form.fatherName || ''} onChange={(e) => setRowModal((p) => ({ ...p, form: { ...p.form, fatherName: e.target.value } }))} placeholder="គោត្តនាម-នាម ឪពុក" style={inputStyle} /></div>
                <div><label style={labelStyle}>ឈ្មោះម្ដាយ</label><input type="text" value={rowModal.form.motherName || ''} onChange={(e) => setRowModal((p) => ({ ...p, form: { ...p.form, motherName: e.target.value } }))} placeholder="គោត្តនាម-នាម ម្ដាយ" style={inputStyle} /></div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.7fr 1.3fr', gap: 8 }}>
                <div><label style={labelStyle}>ថ្ងៃខែឆ្នាំកំណើត</label><input type="text" value={rowModal.form.dob || ''} onChange={(e) => setRowModal((p) => ({ ...p, form: { ...p.form, dob: e.target.value } }))} placeholder="dd/mm/yyyy" style={inputStyle} /></div>
                <div><label style={labelStyle}>អាយុ</label><input type="text" value={rowModal.form.age || ''} onChange={(e) => setRowModal((p) => ({ ...p, form: { ...p.form, age: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>ទូរស័ព្ទអាណាព្យាបាល</label><input type="text" value={rowModal.form.guardianPhone || ''} onChange={(e) => setRowModal((p) => ({ ...p, form: { ...p.form, guardianPhone: e.target.value } }))} placeholder="097..." style={inputStyle} /></div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <div><label style={labelStyle}>ភូមិ</label><input type="text" value={rowModal.form.village || ''} onChange={(e) => setRowModal((p) => ({ ...p, form: { ...p.form, village: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>ឃុំ/សង្កាត់</label><input type="text" value={rowModal.form.commune || ''} onChange={(e) => setRowModal((p) => ({ ...p, form: { ...p.form, commune: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>ស្រុក/ខណ្ឌ</label><input type="text" value={rowModal.form.district || ''} onChange={(e) => setRowModal((p) => ({ ...p, form: { ...p.form, district: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>រាជធានី/ខេត្ត</label><input type="text" value={rowModal.form.province || ''} onChange={(e) => setRowModal((p) => ({ ...p, form: { ...p.form, province: e.target.value } }))} style={inputStyle} /></div>
              </div>
            </div>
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
