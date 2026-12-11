import React, { useState, useMemo, useRef, useCallback } from 'react';
import {
  FileSignature,
  Plus,
  Edit3,
  Trash2,
  FileText,
  FileSpreadsheet,
  Printer,
  RotateCcw,
  ArrowLeft,
  ArrowUpDown,
  Settings,
  X,
  Save,
  Search,
  CheckCircle2,
  Coins
} from 'lucide-react';
import OfficialExamApplicationDocument from './OfficialExamApplicationDocument';
import ExamApplicationMobileCards from './ExamApplicationMobileCards';
import A4SheetScaler from './A4SheetScaler';
import PaliExamListDocument from './PaliExamListDocument';
import TelegramSendMenu from './TelegramSendMenu';
import {
  EXAM_CLASS_META,
  EXAM_GENDERS,
  EXAM_MONTH_OPTIONS,
  buildExamApplicationModel,
  buildDefaultExamApplicationState,
  sortCandidatesKhmer,
  importExamWorkbookFile
} from '../utils/examApplicationBuilder';
import { exportElementToPdf } from '../utils/pdfExporter';
import { exportExamApplicationToWord } from '../utils/wordExporter';
import { exportExamApplicationToExcel } from '../utils/excelExporter';
import { toKhmerDigits, parseKhmerNumber } from '../utils/khmerNumerals';

const SUB_TABS = [
  { id: 'tri', label: 'ថ្នាក់ត្រី', shortLabel: 'ត្រី' },
  { id: 'tho', label: 'ថ្នាក់ទោ', shortLabel: 'ទោ' },
  { id: 'ek', label: 'ថ្នាក់ឯក', shortLabel: 'ឯក' },
  { id: 'summary', label: 'តារាងសង្ខេប', shortLabel: 'សង្ខេប' },
  { id: 'fee', label: 'ចំណូលលក់ពាក្យ', shortLabel: 'ចំណូល' }
];

const PC_SUB_TABS = [
  { id: 'all', label: 'ទាំងអស់ (All)', shortLabel: 'ទាំងអស់' },
  { id: 'tri', label: 'ថ្នាក់ត្រី', shortLabel: 'ត្រី' },
  { id: 'tho', label: 'ថ្នាក់ទោ', shortLabel: 'ទោ' },
  { id: 'ek', label: 'ថ្នាក់ឯក', shortLabel: 'ឯក' }
];

const ALL_EXAM_DOC_TABS = ['tri', 'tho', 'ek', 'summary', 'fee'];

const modalOverlayStyle = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(15, 23, 42, 0.56)',
  backdropFilter: 'blur(3px)',
  zIndex: 1400,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: 14
};

const drawerOverlayStyle = {
  position: 'fixed',
  top: 78,
  right: 0,
  bottom: 0,
  width: 380,
  zIndex: 1400,
  display: 'flex',
  alignItems: 'stretch',
  justifyContent: 'flex-end',
  padding: 0,
  pointerEvents: 'none'
};

const drawerCardStyle = {
  maxWidth: 380,
  maxHeight: 'none',
  height: '100%',
  borderRadius: '14px 0 0 0',
  borderLeft: '1px solid #cbd5e1',
  boxShadow: '-8px 0 24px rgba(15, 23, 42, 0.18)',
  boxSizing: 'border-box',
  pointerEvents: 'auto'
};

const fieldLabelStyle = {
  display: 'block',
  fontSize: 12,
  fontWeight: 700,
  color: '#334155',
  marginBottom: 4
};

const fieldInputStyle = {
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

function makeEmptyCandidate(classKey) {
  return {
    id: `${classKey}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: '',
    gender: 'បព្វជិត',
    birthDay: '',
    birthMonth: '',
    birthYear: '',
    vassa: '',
    monkTitle: '',
    pagoda: 'ខេមវ័ន',
    commune: 'សំបួរមាស',
    district: 'កំពង់ចាម',
    province: 'កំពង់ចាម',
    note: ''
  };
}

export default function ExamApplicationView({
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
  onResetSynthesizedReport,
  onBackToMain
}) {
  const [examTrack, setExamTrack] = useState('dhamma'); // 'dhamma' | 'pali' (PC track toggle)
  const [activeSubTab, setActiveSubTab] = useState('tri'); // 'tri' | 'tho' | 'ek' | 'summary' | 'fee'
  const [editMode] = useState(false); // click-to-edit-table mode is permanently off (inline double-click edit instead)
  const [searchQuery, setSearchQuery] = useState('');
  const [genderFilter, setGenderFilter] = useState('all');
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [, setIsImporting] = useState(false);
  const [toastMsg, setToastMsg] = useState('');

  // Modals
  const [candModal, setCandModal] = useState(null); // { classKey, isNew, form }
  const [feeModalOpen, setFeeModalOpen] = useState(false);
  const [feeDraft, setFeeDraft] = useState([]);
  const [metaModalOpen, setMetaModalOpen] = useState(false);
  const [metaDraft, setMetaDraft] = useState(null);

  const fileInputRef = useRef(null);
  const toastTimerRef = useRef(null);
  const prevNonBookmarkTabRef = useRef('tri');

  const showToast = useCallback((msg) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(''), 2800);
  }, []);

  const examModel = useMemo(
    () =>
      buildExamApplicationModel({
        year: activeYear,
        adminReports,
        useKhmerNumerals
      }),
    [activeYear, adminReports, useKhmerNumerals]
  );

  const isPaliTrack = !isMobile && examTrack === 'pali';
  const isAllTab = !isMobile && activeSubTab === 'all';
  const isBookmarkMode = !isMobile && (activeSubTab === 'summary' || activeSubTab === 'fee');
  const isClassTab = activeSubTab === 'tri' || activeSubTab === 'tho' || activeSubTab === 'ek';
  const isLandscape = isClassTab;
  const activeClass = isClassTab ? examModel.classes[activeSubTab] : null;

  const handleSelectTab = useCallback((nextTabId) => {
    if (nextTabId === 'all' || nextTabId === 'tri' || nextTabId === 'tho' || nextTabId === 'ek') {
      prevNonBookmarkTabRef.current = nextTabId;
    }
    setActiveSubTab(nextTabId);
    setSearchQuery('');
    setGenderFilter('all');
  }, []);

  const handleToggleBookmark = useCallback((bmId) => {
    if (activeSubTab === bmId) {
      setActiveSubTab(prevNonBookmarkTabRef.current || 'tri');
    } else {
      if (activeSubTab !== 'summary' && activeSubTab !== 'fee') {
        prevNonBookmarkTabRef.current = activeSubTab;
      }
      setActiveSubTab(bmId);
    }
    setSearchQuery('');
    setGenderFilter('all');
  }, [activeSubTab]);
  const fmtNum = useCallback(
    (n) => (useKhmerNumerals ? toKhmerDigits(n) : String(n)),
    [useKhmerNumerals]
  );

  // Build mutable storage snapshot from current model
  const buildStorageSnapshot = useCallback(() => {
    const base = buildDefaultExamApplicationState(activeYear);
    const saved = examModel.rawSaved || {};
    return {
      ...base,
      ...saved,
      id: `admin-${examModel.storageKey}`,
      examAppV1: true,
      year: examModel.year,
      header: {
        ...base.header,
        ...(saved.header || {})
      },
      classes: {
        tri: (examModel.classes.tri?.rows || []).map((r) => ({
          id: r.id,
          name: r.name,
          gender: r.gender,
          birthDay: r.birthDay,
          birthMonth: r.birthMonth,
          birthYear: r.birthYear,
          vassa: r.vassa,
          monkTitle: r.monkTitle,
          pagoda: r.pagoda,
          commune: r.commune,
          district: r.district,
          province: r.province,
          note: r.note
        })),
        tho: (examModel.classes.tho?.rows || []).map((r) => ({
          id: r.id,
          name: r.name,
          gender: r.gender,
          birthDay: r.birthDay,
          birthMonth: r.birthMonth,
          birthYear: r.birthYear,
          vassa: r.vassa,
          monkTitle: r.monkTitle,
          pagoda: r.pagoda,
          commune: r.commune,
          district: r.district,
          province: r.province,
          note: r.note
        })),
        ek: (examModel.classes.ek?.rows || []).map((r) => ({
          id: r.id,
          name: r.name,
          gender: r.gender,
          birthDay: r.birthDay,
          birthMonth: r.birthMonth,
          birthYear: r.birthYear,
          vassa: r.vassa,
          monkTitle: r.monkTitle,
          pagoda: r.pagoda,
          commune: r.commune,
          district: r.district,
          province: r.province,
          note: r.note
        }))
      },
      feeRows: (examModel.feeIncome.rows || []).map((r) => ({
        id: r.id,
        label: r.label,
        linkedClassKey: r.linkedClassKey,
        syncWithClassCount: r.syncWithClassCount,
        count: r.count,
        unitPrice: r.unitPrice,
        group: r.group,
        note: r.note
      })),
      signatures: {
        ...base.signatures,
        ...(saved.signatures || {})
      }
    };
  }, [activeYear, examModel]);

  const commitExamPayload = useCallback(
    (nextPayload, toastText) => {
      if (typeof onUpdateAdminReport === 'function') {
        onUpdateAdminReport(examModel.storageKey, nextPayload);
        if (toastText) showToast(toastText);
      }
    },
    [onUpdateAdminReport, examModel.storageKey, showToast]
  );

  // Candidate CRUD
  const openAddCandidate = useCallback((classKey = activeSubTab) => {
    const validKey = classKey === 'tri' || classKey === 'tho' || classKey === 'ek' ? classKey : 'tri';
    setCandModal({
      classKey: validKey,
      isNew: true,
      form: makeEmptyCandidate(validKey)
    });
  }, [activeSubTab]);

  const openEditCandidate = useCallback((classKey, row) => {
    setCandModal({
      classKey,
      isNew: false,
      form: {
        id: row.id,
        name: row.name || '',
        gender: row.gender || 'បព្វជិត',
        birthDay: row.birthDay || '',
        birthMonth: row.birthMonth || '',
        birthYear: row.birthYear || '',
        vassa: row.vassa || '',
        monkTitle: row.monkTitle || '',
        pagoda: row.pagoda || '',
        commune: row.commune || '',
        district: row.district || '',
        province: row.province || '',
        note: row.note || ''
      }
    });
  }, []);

  const handleSaveCandidate = useCallback(() => {
    if (!candModal) return;
    const trimmedName = String(candModal.form.name || '').trim();
    if (!trimmedName) {
      alert('សូមបញ្ចូលគោត្តនាម-នាមបេក្ខជនជាមុនសិន!');
      return;
    }
    const snap = buildStorageSnapshot();
    const list = [...(snap.classes[candModal.classKey] || [])];
    const cleanForm = { ...candModal.form, name: trimmedName };
    if (candModal.isNew) {
      list.push(cleanForm);
    } else {
      const idx = list.findIndex((item) => item.id === cleanForm.id);
      if (idx >= 0) list[idx] = cleanForm;
      else list.push(cleanForm);
    }
    snap.classes[candModal.classKey] = list;
    commitExamPayload(snap, candModal.isNew ? 'បានបន្ថែមបេក្ខជនថ្មីរួចរាល់' : 'បានរក្សាទុកការកែប្រែបេក្ខជន');
    setCandModal(null);
  }, [candModal, buildStorageSnapshot, commitExamPayload]);

  const handleInlineEditField = useCallback(
    (classKey, rowId, patch) => {
      const snap = buildStorageSnapshot();
      const list = [...(snap.classes[classKey] || [])];
      const idx = list.findIndex((item) => item.id === rowId);
      if (idx < 0) return;
      if ('name' in patch && !String(patch.name || '').trim()) {
        showToast('ឈ្មោះមិនអាចទទេបានទេ');
        return;
      }
      list[idx] = { ...list[idx], ...patch };
      snap.classes[classKey] = list;
      commitExamPayload(snap, '');
    },
    [buildStorageSnapshot, commitExamPayload, showToast]
  );

  const handleDeleteCandidate = useCallback(
    (classKey, row) => {
      if (!window.confirm(`តើបងពិតជាចង់លុបឈ្មោះបេក្ខជន «${row.name}» មែនទេ?`)) return;
      const snap = buildStorageSnapshot();
      snap.classes[classKey] = (snap.classes[classKey] || []).filter((item) => item.id !== row.id);
      commitExamPayload(snap, `បានលុប «${row.name}» រួចរាល់`);
      if (candModal && candModal.form?.id === row.id) setCandModal(null);
    },
    [buildStorageSnapshot, commitExamPayload, candModal]
  );

  const handleSortActiveClass = useCallback(() => {
    if (!isClassTab) return;
    const snap = buildStorageSnapshot();
    snap.classes[activeSubTab] = sortCandidatesKhmer(snap.classes[activeSubTab] || []);
    commitExamPayload(snap, 'បានតម្រៀបឈ្មោះតាមអក្ខរក្រមខ្មែរ (ក→អ) រួចរាល់');
  }, [isClassTab, activeSubTab, buildStorageSnapshot, commitExamPayload]);

  // Fee Income Table Editor
  const openFeeModal = useCallback(() => {
    const snap = buildStorageSnapshot();
    setFeeDraft(snap.feeRows.map((r) => ({ ...r })));
    setFeeModalOpen(true);
  }, [buildStorageSnapshot]);

  const handleSaveFeeDraft = useCallback(() => {
    const snap = buildStorageSnapshot();
    snap.feeRows = (feeDraft || []).map((r, idx) => ({
      id: r.id || `fee-${idx + 1}`,
      label: String(r.label || '').trim() || `ខ្ទង់ទី ${idx + 1}`,
      linkedClassKey: r.linkedClassKey || null,
      syncWithClassCount: Boolean(r.linkedClassKey && r.syncWithClassCount),
      count: Math.max(0, Math.round(parseKhmerNumber(r.count))),
      unitPrice: Math.max(0, Math.round(parseKhmerNumber(r.unitPrice))),
      group: r.group || (r.linkedClassKey ? 'dhamma' : 'bali'),
      note: String(r.note || '').trim()
    }));
    commitExamPayload(snap, 'បានរក្សាទុកតារាងចំណូលលក់ពាក្យប្រឡង');
    setFeeModalOpen(false);
  }, [feeDraft, buildStorageSnapshot, commitExamPayload]);

  // Header & Signatures Editor
  const openMetaModal = useCallback(() => {
    const snap = buildStorageSnapshot();
    setMetaDraft({
      header: { ...snap.header },
      signatures: { ...snap.signatures }
    });
    setMetaModalOpen(true);
  }, [buildStorageSnapshot]);

  const handleSaveMetaDraft = useCallback(() => {
    if (!metaDraft) return;
    const snap = buildStorageSnapshot();
    snap.header = { ...snap.header, ...metaDraft.header };
    snap.signatures = { ...snap.signatures, ...metaDraft.signatures };
    commitExamPayload(snap, 'បានរក្សាទុកក្បាលឯកសារ និងហត្ថលេខា');
    setMetaModalOpen(false);
  }, [metaDraft, buildStorageSnapshot, commitExamPayload]);

  // Import .xlsx / .xlsm
  const handleImportFileChange = useCallback(
    async (e) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      setIsImporting(true);
      try {
        const snap = buildStorageSnapshot();
        const imported = await importExamWorkbookFile(file, snap);
        const { importedSummary, ...payloadToSave } = imported;
        commitExamPayload(
          payloadToSave,
          `បានបញ្ចូលពី Excel រួចរាល់ (ត្រី ${fmtNum(importedSummary.tri)} • ទោ ${fmtNum(importedSummary.tho)} • ឯក ${fmtNum(importedSummary.ek)})`
        );
      } catch (err) {
        alert(err?.message || 'មិនអាចអានឯកសារ Excel នេះបានទេ!');
      } finally {
        setIsImporting(false);
      }
    },
    [buildStorageSnapshot, commitExamPayload, fmtNum]
  );

  // Reset year data to default
  const handleResetToDefault = useCallback(() => {
    if (!window.confirm('តើបងចង់ស្ដារទិន្នន័យបញ្ជីប្រឡងឆ្នាំសិក្សានេះ ទៅជាទិន្នន័យដើមវិញមែនទេ?')) return;
    if (typeof onResetSynthesizedReport === 'function') {
      onResetSynthesizedReport(examModel.storageKey);
      showToast('បានស្ដារទិន្នន័យដើមរួចរាល់');
    }
  }, [onResetSynthesizedReport, examModel.storageKey, showToast]);

  // Exports (PDF / Word / Excel / Telegram)
  const activeTabLabel =
    [...PC_SUB_TABS, ...SUB_TABS].find((t) => t.id === activeSubTab)?.shortLabel ||
    SUB_TABS.find((t) => t.id === activeSubTab)?.label ||
    'បញ្ជីប្រឡង';
  const activePdfFileName = `ដាក់ពាក្យប្រឡង_${activeTabLabel}_${examModel.year}.pdf`;
  const activeTelegramTitle = `ដាក់ពាក្យប្រឡង (${activeTabLabel}) ឆ្នាំសិក្សា ${examModel.academicYearRange}`;

  const handleDownloadPdf = useCallback(async () => {
    const target =
      document.getElementById('printable-exam-application-document') ||
      document.getElementById('offscreen-exam-application-document');
    if (!target) {
      alert('រកមិនឃើញផ្ទាំងក្រដាស A4 សម្រាប់ផលិត PDF ទេ!');
      return;
    }
    setIsExportingPdf(true);
    try {
      await exportElementToPdf(target, activePdfFileName, { isMobile });
    } finally {
      setIsExportingPdf(false);
    }
  }, [activePdfFileName, isMobile]);

  const handleDownloadWord = useCallback(async () => {
    await exportExamApplicationToWord(examModel, activeSubTab, { mobileWysiwyg: isMobile });
  }, [examModel, activeSubTab, isMobile]);

  const handleDownloadExcel = useCallback(async () => {
    await exportExamApplicationToExcel(examModel);
  }, [examModel]);

  // PC filtered search matches (quick lookup above A4 sheet)
  const pcQuickMatches = useMemo(() => {
    if (!isClassTab || !activeClass) return [];
    const q = String(searchQuery || '').trim().toLowerCase();
    if (!q && genderFilter === 'all') return [];
    return activeClass.rows.filter((r) => {
      if (genderFilter !== 'all' && r.gender !== genderFilter) return false;
      if (!q) return true;
      return (
        String(r.name || '').toLowerCase().includes(q) ||
        String(r.monkTitle || '').toLowerCase().includes(q) ||
        String(r.pagoda || '').toLowerCase().includes(q)
      );
    });
  }, [isClassTab, activeClass, searchQuery, genderFilter]);

  const showMobileCards = isMobile && !mobilePreviewA4;
  const visibleSubTabs = isMobile ? SUB_TABS : PC_SUB_TABS;

  // PC-only Right-Edge Hanging Bookmarks (តារាងសង្ខេប + ចំណូលលក់ពាក្យ) — slim vertical-text swallowtail ribbons stacked 1 column hugging the right edge
  const renderRightHangingBookmarks = () => {
    if (isMobile) return null;
    const bookmarks = [
      {
        id: 'summary',
        label: 'តារាងសង្ខេប',
        badge: examModel.summary.totals.grandTotalText,
        wind: 'a',
        gradient: 'linear-gradient(180deg, #e11d48 0%, #be123c 58%, #9f1239 100%)',
        activeGradient: 'linear-gradient(180deg, #f43f5e 0%, #e11d48 52%, #be123c 100%)',
        minHeight: 150,
        cordOffsetTop: 0
      },
      {
        id: 'fee',
        label: 'ចំណូលលក់ពាក្យ',
        badge: examModel.feeIncome.grandTotal.countText,
        wind: 'b',
        gradient: 'linear-gradient(180deg, #059669 0%, #047857 58%, #065f46 100%)',
        activeGradient: 'linear-gradient(180deg, #10b981 0%, #059669 52%, #047857 100%)',
        minHeight: 190,
        cordOffsetTop: 160
      }
    ];

    return (
      <div
        className="no-print exam-right-bookmarks-rail"
        data-has-active={isBookmarkMode ? 'true' : 'false'}
        aria-label="ឯកសារសង្ខេប និងចំណូលលក់ពាក្យ"
        style={{
          position: 'absolute',
          top: 18,
          left: 'calc(100% + 4px)',
          width: 112,
          height: 430,
          pointerEvents: 'none',
          zIndex: 25
        }}
      >
        {bookmarks.map((bm) => {
          const active = activeSubTab === bm.id;
          const dimmed = isBookmarkMode && !active;
          return (
            <div
              key={bm.id}
              className="exam-bookmark-shell"
              data-active={active ? 'true' : 'false'}
              data-dimmed={dimmed ? 'true' : 'false'}
              style={{
                position: 'absolute',
                top: bm.cordOffsetTop,
                left: 0,
                width: 41,
                pointerEvents: 'none'
              }}
            >
              {/* Tiny Brass Tack & Hand-Tied Hanging Loop hugging A4 paper's right edge */}
              <svg
                aria-hidden="true"
                width="44"
                height="24"
                viewBox="0 0 44 24"
                style={{
                  display: 'block',
                  overflow: 'visible',
                  marginBottom: -9,
                  pointerEvents: 'none'
                }}
              >
                {/* Tiny pin anchored right at the A4 sheet edge */}
                <circle cx="-4" cy="11.5" r={active ? 3.6 : 3} fill={active ? '#fbbf24' : '#d97706'} stroke="#78350f" strokeWidth="1.1" />
                <circle cx="-4.7" cy="10.8" r="1" fill="#fef3c7" />
                {/* Straighter taut connecting cord from paper edge to bookmark eyelet */}
                <path
                  d="M -1.2 11.8 L 19.5 14.5 Q 22 15 22 21"
                  fill="none"
                  stroke={active ? '#f59e0b' : '#334155'}
                  strokeWidth={active ? '1.8' : '1.5'}
                  strokeLinecap="round"
                />
                <path
                  d="M 19.5 14.5 Q 21.5 11.5 22.8 15 L 22 21"
                  fill="none"
                  stroke={active ? '#d97706' : '#1e293b'}
                  strokeWidth="1.2"
                  strokeLinecap="round"
                />
              </svg>

              {/* Slim Vertical Hanging Swallowtail Bookmark with Gentle Breeze Animation */}
              <button
                type="button"
                className="exam-bookmark-tag"
                data-wind={bm.wind}
                data-active={active ? 'true' : 'false'}
                onClick={() => handleToggleBookmark(bm.id)}
                title={
                  active
                    ? `${bm.label} (កំពុងបើក • ចុចម្ដងទៀតដើម្បីត្រឡប់ទៅវិញ)`
                    : `${bm.label} (${bm.badge}) • ចុចដើម្បីបើកក្រដាស`
                }
                style={{
                  position: 'relative',
                  width: 41,
                  minHeight: bm.minHeight,
                  padding: '22px 4px 24px',
                  border: 'none',
                  background: active ? bm.activeGradient : bm.gradient,
                  color: '#ffffff',
                  cursor: 'pointer',
                  pointerEvents: 'auto',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 7,
                  textAlign: 'center',
                  fontFamily: 'inherit',
                  clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% calc(100% - 13px), 0 100%)',
                  WebkitClipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% calc(100% - 13px), 0 100%)',
                  boxShadow: active
                    ? 'inset 0 2px 0 rgba(253, 224, 71, 0.85), inset 1.5px 0 0 rgba(254, 249, 195, 0.55), inset -1.5px 0 0 rgba(254, 249, 195, 0.35)'
                    : 'inset 0 1.5px 0 rgba(255, 255, 255, 0.4)',
                  transformOrigin: '50% 7px',
                  outline: 'none'
                }}
              >
                {/* Top Eyelet Punch Hole (soft gold tint when selected) */}
                <span
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    top: 6,
                    left: '50%',
                    transform: 'translateX(-50%)',
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    background: active ? '#fef08a' : '#e2e8f0',
                    border: active ? '1.5px solid #92400e' : '1.4px solid rgba(15, 23, 42, 0.48)',
                    boxShadow: active ? '0 0 4px rgba(253, 224, 71, 0.7)' : 'inset 0 1px 2px rgba(15, 23, 42, 0.35)'
                  }}
                />
                {/* Soft Vertical Silk Highlight */}
                <span
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    inset: 0,
                    background: active
                      ? 'linear-gradient(90deg, rgba(255,255,255,0.26) 0%, rgba(255,255,255,0.05) 45%, rgba(15,23,42,0.12) 100%)'
                      : 'linear-gradient(90deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.03) 42%, rgba(15,23,42,0.16) 100%)',
                    pointerEvents: 'none'
                  }}
                />
                {active && (
                  <span
                    aria-hidden="true"
                    style={{
                      position: 'relative',
                      width: 15,
                      height: 15,
                      borderRadius: '50%',
                      background: '#fef08a',
                      color: '#78350f',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: '0 1px 3px rgba(15, 23, 42, 0.28)'
                    }}
                  >
                    <ArrowLeft size={10} strokeWidth={2.6} />
                  </span>
                )}
                <span
                  style={{
                    position: 'relative',
                    writingMode: 'vertical-rl',
                    textOrientation: 'mixed',
                    whiteSpace: 'nowrap',
                    fontSize: 15.5,
                    fontWeight: 800,
                    lineHeight: 1.2,
                    letterSpacing: '0.02em',
                    textShadow: '0 1px 2px rgba(15, 23, 42, 0.3)'
                  }}
                >
                  {active ? 'ត្រឡប់មកវិញ' : bm.label}
                </span>
              </button>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: isMobile ? 10 : 14 }}>
      {/* Hidden File Input for .xlsx/.xlsm Import */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xlsm,.xls"
        onChange={handleImportFileChange}
        style={{ display: 'none' }}
      />

      {/* ================================================================== */}
      {/* TOP MODULE HEADER & CONTROLS CARD                                  */}
      {/* ================================================================== */}
      <div
        className="no-print"
        style={{
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: 16,
          padding: isMobile ? '12px 12px' : '16px 20px',
          boxShadow: '0 2px 10px rgba(15, 23, 42, 0.05)'
        }}
      >
        {/* Row 1: PC keeps ONLY 2 buttons (ដាក់ពាក្យប្រឡងធម្មវិន័យ | ដាក់ពាក្យប្រឡងសាលាបាលីរង); Mobile stays unchanged */}
        {isMobile ? (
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
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 11,
                  background: 'linear-gradient(135deg, #4f46e5 0%, #3730a3 100%)',
                  color: '#ffffff',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 3px 8px rgba(79, 70, 229, 0.28)',
                  flexShrink: 0
                }}
              >
                <FileSignature size={19} />
              </div>
              <div style={{ minWidth: 0 }}>
                <h2 style={{ margin: 0, fontSize: 15.5, fontWeight: 800, color: '#0f172a', lineHeight: 1.3 }}>
                  ដាក់ពាក្យប្រឡងធម្មវិន័យ (ត្រី-ទោ-ឯក)
                </h2>
                <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 2 }}>
                  ឆ្នាំសិក្សា {examModel.academicYearRange} • សរុប {examModel.summary.totals.grandTotalText} អង្គ/នាក់ • ចំណូល {examModel.feeIncome.grandTotal.totalAmountText}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
              {canEdit && examModel.hasCustomOverride && (
                <button
                  type="button"
                  onClick={handleResetToDefault}
                  title="ស្ដារទិន្នន័យដើមវិញ"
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
                    fontSize: 15.5,
                    fontWeight: 700,
                    fontFamily: 'inherit',
                    cursor: 'pointer'
                  }}
                >
                  <ArrowLeft size={14} />
                  <span>ត្រឡប់</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div
            role="tablist"
            aria-label="ប្រភេទការប្រឡង"
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 10,
              paddingBottom: isPaliTrack ? 0 : 12,
              borderBottom: isPaliTrack ? 'none' : '1px solid #e2e8f0'
            }}
          >
            {[
              { id: 'dhamma', label: 'ដាក់ពាក្យប្រឡងធម្មវិន័យ' },
              { id: 'pali', label: 'ដាក់ពាក្យប្រឡងសាលាបាលីរង' }
            ].map((track) => {
              const active = examTrack === track.id;
              return (
                <button
                  key={track.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setExamTrack(track.id)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    height: 40,
                    padding: '0 18px',
                    borderRadius: 11,
                    border: `1.5px solid ${active ? '#4338ca' : '#cbd5e1'}`,
                    background: active
                      ? 'linear-gradient(135deg, #4f46e5 0%, #3730a3 100%)'
                      : '#f8fafc',
                    color: active ? '#ffffff' : '#1e293b',
                    fontSize: 13.8,
                    fontWeight: 800,
                    fontFamily: 'inherit',
                    cursor: 'pointer',
                    boxShadow: active ? '0 3px 9px rgba(79, 70, 229, 0.28)' : 'none',
                    transition: 'all 0.16s ease'
                  }}
                >
                  {track.label}
                </button>
              );
            })}
          </div>
        )}

        {!isPaliTrack && (
          <>
        {/* Row 3: Action Toolbar (Edit, Import, Export Excel/Word/PDF, Telegram, Print) */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexWrap: isMobile ? 'wrap' : 'nowrap',
            gap: 14,
            marginTop: 11
          }}
        >
          {/* Left Editing Actions */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: isMobile ? 'wrap' : 'nowrap' }}>
            {canEdit && isClassTab && (
              <>
                <button
                  type="button"
                  onClick={() => openAddCandidate(activeSubTab)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    background: '#4f46e5',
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
                  <span>បន្ថែមបេក្ខជន</span>
                </button>

                <button
                  type="button"
                  onClick={handleSortActiveClass}
                  title="តម្រៀបបេក្ខជនតាមអក្ខរក្រមខ្មែរ (ក→អ)"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    background: '#f8fafc',
                    border: '1px solid #cbd5e1',
                    color: '#334155',
                    padding: isMobile ? '7px 10px' : '8px 12px',
                    borderRadius: 8,
                    fontSize: 12.5,
                    fontWeight: 700,
                    fontFamily: 'inherit',
                    cursor: 'pointer'
                  }}
                >
                  <ArrowUpDown size={14} />
                  <span>តម្រៀប ក→អ</span>
                </button>
              </>
            )}

            {canEdit && activeSubTab === 'fee' && (
              <button
                type="button"
                onClick={openFeeModal}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  background: '#059669',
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
                <Coins size={15} />
                <span>កែតារាងចំណូល</span>
              </button>
            )}

            {canEdit && isMobile && (
              <>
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
                    padding: isMobile ? '7px 10px' : '8px 12px',
                    borderRadius: 8,
                    fontSize: 12.5,
                    fontWeight: 700,
                    fontFamily: 'inherit',
                    cursor: 'pointer'
                  }}
                >
                  <Settings size={14} />
                  <span>{isMobile ? 'ក្បាល/ហត្ថលេខា' : 'កែក្បាល/ហត្ថលេខា'}</span>
                </button>
              </>
            )}
          </div>

          {/* Right Export / Print Actions */}
          <div style={{ display: 'flex', alignItems: 'stretch', gap: 0, flexWrap: 'nowrap', borderRadius: 10, boxShadow: '0 2px 6px rgba(15, 23, 42, 0.18)' }}>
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
                    padding: isMobile ? '7px 10px' : '8px 13px',
                    borderRadius: '10px 0 0 10px', whiteSpace: 'nowrap',
                    fontSize: 12.5,
                    fontWeight: 700,
                    fontFamily: 'inherit',
                    cursor: 'pointer'
                  }}
                >
                  <FileSpreadsheet size={15} />
                  <span>{isMobile ? 'Excel' : 'Excel (5 Sheets)'}</span>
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
                    padding: isMobile ? '7px 10px' : '8px 13px',
                    borderRadius: '0', whiteSpace: 'nowrap', borderLeft: '1px solid rgba(255,255,255,0.45)',
                    fontSize: 12.5,
                    fontWeight: 700,
                    fontFamily: 'inherit',
                    cursor: 'pointer'
                  }}
                >
                  <FileText size={15} />
                  <span>{isMobile ? 'Word' : 'Word'}</span>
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
                    padding: isMobile ? '7px 10px' : '8px 13px',
                    borderRadius: '0', whiteSpace: 'nowrap', borderLeft: '1px solid rgba(255,255,255,0.45)',
                    fontSize: 12.5,
                    fontWeight: 700,
                    fontFamily: 'inherit',
                    cursor: isExportingPdf ? 'wait' : 'pointer'
                  }}
                >
                  <FileText size={15} />
                  <span>{isExportingPdf ? 'កំពុងផលិត...' : isMobile ? 'PDF' : 'PDF'}</span>
                </button>

                <TelegramSendMenu
                  onExportPdf={handleDownloadPdf}
                  onExportWord={handleDownloadWord}
                  onExportExcel={handleDownloadExcel}
                  reportTitle={activeTelegramTitle}
                  buttonStyle={{ padding: isMobile ? '7px 10px' : '8px 12px', borderRadius: 0, whiteSpace: 'nowrap', borderLeft: '1px solid rgba(255,255,255,0.45)' }}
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
                    padding: isMobile ? '7px 10px' : '8px 13px',
                    borderRadius: '0 10px 10px 0', whiteSpace: 'nowrap', borderLeft: '1px solid rgba(255,255,255,0.45)',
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

        {/* Row 2: PC shows 4 tabs (ទាំងអស់ | ថ្នាក់ត្រី | ថ្នាក់ទោ | ថ្នាក់ឯក) + summary/fee in right bookmarks; Mobile keeps 5 tabs */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            flexWrap: 'wrap',
            justifyContent: 'center',
            marginTop: 12,
            paddingTop: 11,
            borderTop: '1px dashed #e2e8f0'
          }}
        >
          {visibleSubTabs.map((tab) => {
            const active = activeSubTab === tab.id;
            const badge =
              tab.id === 'all'
                ? examModel.summary.totals.grandTotalText
                : tab.id === 'tri' || tab.id === 'tho' || tab.id === 'ek'
                  ? examModel.classes[tab.id]?.counts.totalText
                  : tab.id === 'summary'
                    ? examModel.summary.totals.grandTotalText
                    : examModel.feeIncome.grandTotal.countText;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSelectTab(tab.id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: isMobile ? '7px 10px' : '8px 14px',
                  borderRadius: 10,
                  border: `1.5px solid ${active ? '#4f46e5' : '#cbd5e1'}`,
                  background: active
                    ? 'linear-gradient(135deg, #4f46e5 0%, #3730a3 100%)'
                    : '#f8fafc',
                  color: active ? '#ffffff' : '#1e293b',
                  fontSize: isMobile ? 12.2 : 13,
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  cursor: 'pointer',
                  boxShadow: active ? '0 2px 6px rgba(79, 70, 229, 0.25)' : 'none'
                }}
              >
                <span>{isMobile ? tab.shortLabel : tab.label}</span>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 800,
                    padding: '1px 7px',
                    borderRadius: 999,
                    background: active ? 'rgba(255,255,255,0.22)' : '#e2e8f0',
                    color: active ? '#ffffff' : '#334155'
                  }}
                >
                  {badge}
                </span>
              </button>
            );
          })}
        </div>

        {/* PC Quick Search & Edit Mode Hint Bar (never printed) */}
        {!isMobile && isClassTab && (
          <div
            style={{
              marginTop: 11,
              padding: '8px 11px',
              borderRadius: 10,
              background: editMode ? '#fffbeb' : '#f8fafc',
              border: `1px solid ${editMode ? '#fcd34d' : '#e2e8f0'}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              flexWrap: 'wrap'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: '1 1 280px', minWidth: 220 }}>
              <div style={{ position: 'relative', flex: 1, maxWidth: 340 }}>
                <Search size={14} color="#64748b" style={{ position: 'absolute', left: 10, top: 10, pointerEvents: 'none' }} />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`ស្វែងរកឈ្មោះ នាមបញ្ញត្តិ ឬវត្ត ក្នុង${activeClass?.label}...`}
                  style={{ ...fieldInputStyle, height: 34, paddingLeft: 30, fontSize: 12.5 }}
                />
              </div>

              {[{ id: 'all', label: 'ទាំងអស់' }, ...EXAM_GENDERS.map((g) => ({ id: g, label: g }))].map((opt) => {
                const active = genderFilter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setGenderFilter(opt.id)}
                    style={{
                      padding: '4px 10px',
                      borderRadius: 999,
                      border: `1px solid ${active ? '#4f46e5' : '#cbd5e1'}`,
                      background: active ? '#4f46e5' : '#ffffff',
                      color: active ? '#ffffff' : '#334155',
                      fontSize: 12,
                      fontWeight: 700,
                      fontFamily: 'inherit',
                      cursor: 'pointer'
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div style={{ fontSize: 12, color: editMode ? '#92400e' : '#475569', fontWeight: 600 }}>
              {editMode
                ? '💡 កំពុងបើករបៀបកែប្រែ៖ ចុចលើជួរឈ្មោះណាមួយលើក្រដាស A4 ដើម្បីកែ ឬលុបភ្លាមៗ'
                : `${activeClass?.label}៖ សរុប ${activeClass?.counts.totalText} (បព្វជិត ${activeClass?.counts.monkText} • ប្រុស ${activeClass?.counts.maleText} • ស្រី ${activeClass?.counts.femaleText})`}
            </div>

            {pcQuickMatches.length > 0 && (
              <div
                style={{
                  width: '100%',
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 6,
                  paddingTop: 8,
                  borderTop: '1px dashed #cbd5e1'
                }}
              >
                {pcQuickMatches.slice(0, 12).map((row) => (
                  <div
                    key={row.id}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      padding: '4px 9px',
                      borderRadius: 8,
                      background: '#ffffff',
                      border: '1px solid #cbd5e1',
                      fontSize: 12
                    }}
                  >
                    <strong>{row.noText}. {row.name}</strong>
                    <span style={{ color: '#64748b' }}>({row.gender})</span>
                    {canEdit && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditCandidate(activeSubTab, row)}
                          style={{ border: 'none', background: 'transparent', color: '#4f46e5', cursor: 'pointer', padding: 2 }}
                          title="កែប្រែ"
                        >
                          <Edit3 size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCandidate(activeSubTab, row)}
                          style={{ border: 'none', background: 'transparent', color: '#dc2626', cursor: 'pointer', padding: 2 }}
                          title="លុប"
                        >
                          <Trash2 size={13} />
                        </button>
                      </>
                    )}
                  </div>
                ))}
                {pcQuickMatches.length > 12 && (
                  <span style={{ fontSize: 11.5, color: '#64748b', alignSelf: 'center' }}>
                    +{fmtNum(pcQuickMatches.length - 12)} ទៀត...
                  </span>
                )}
              </div>
            )}
          </div>
        )}
          </>
        )}
      </div>

      {/* ================================================================== */}
      {/* MAIN CONTENT: PALI PLACEHOLDER vs MOBILE CARDS vs OFFICIAL A4      */}
      {/* ================================================================== */}
      {isPaliTrack ? (
        <A4SheetScaler orientation="portrait" desktopScale={1}>
          <PaliExamListDocument />
        </A4SheetScaler>
      ) : showMobileCards ? (
        <>
          <ExamApplicationMobileCards
            examModel={examModel}
            activeSubTab={activeSubTab}
            searchQuery={searchQuery}
            onChangeSearch={setSearchQuery}
            genderFilter={genderFilter}
            onChangeGenderFilter={setGenderFilter}
            canEdit={canEdit}
            onAddCandidate={openAddCandidate}
            onEditCandidate={openEditCandidate}
            onDeleteCandidate={handleDeleteCandidate}
            onEditFeeTable={openFeeModal}
          />

          {/* Offscreen authentic A4 sheet for Mobile Clean PDF Print / Download / Telegram */}
          <div className="offscreen-print-container" aria-hidden="true">
            <OfficialExamApplicationDocument
              id="offscreen-exam-application-document"
              examModel={examModel}
              activeSubTab={activeSubTab}
              canEdit={false}
              editMode={false}
            />
          </div>
        </>
      ) : isAllTab ? (
        <div
          id="printable-exam-application-document"
          data-multi-printable-docs="true"
          style={{ display: 'flex', flexDirection: 'column', gap: 18 }}
        >
          {ALL_EXAM_DOC_TABS.map((tabId, idx) => {
            const tabIsLandscape = tabId === 'tri' || tabId === 'tho' || tabId === 'ek';
            return (
              <A4SheetScaler
                key={tabId}
                orientation={tabIsLandscape ? 'landscape' : 'portrait'}
                desktopScale={tabIsLandscape ? 0.7071 : 1}
                rightOverlay={idx === 0 ? renderRightHangingBookmarks() : null}
              >
                <OfficialExamApplicationDocument
                  id={`printable-exam-application-sheet-${tabId}`}
                  examModel={examModel}
                  activeSubTab={tabId}
                  canEdit={canEdit && !isExportingPdf}
                  editMode={editMode && !isExportingPdf}
                  onClickCandidateRow={openEditCandidate}
                  onEditCandidateField={isMobile ? null : handleInlineEditField}
                  onClickFeeRow={() => openFeeModal()}
                  onEditMeta={isMobile ? null : openMetaModal}
                />
              </A4SheetScaler>
            );
          })}
        </div>
      ) : (
        <A4SheetScaler
          orientation={isLandscape ? 'landscape' : 'portrait'}
          desktopScale={isLandscape ? 0.7071 : 1}
          rightOverlay={renderRightHangingBookmarks()}
        >
          <OfficialExamApplicationDocument
            id="printable-exam-application-document"
            examModel={examModel}
            activeSubTab={activeSubTab}
            canEdit={canEdit && !isExportingPdf}
            editMode={editMode && !isExportingPdf}
            onClickCandidateRow={openEditCandidate}
                  onEditCandidateField={isMobile ? null : handleInlineEditField}
            onClickFeeRow={() => openFeeModal()}
                  onEditMeta={isMobile ? null : openMetaModal}
          />
        </A4SheetScaler>
      )}

      {/* ================================================================== */}
      {/* MODAL 1: ADD / EDIT CANDIDATE                                      */}
      {/* ================================================================== */}
      {candModal && (
        <div style={isMobile ? modalOverlayStyle : drawerOverlayStyle} onClick={() => setCandModal(null)}>
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: 560,
              maxHeight: '90vh',
              overflowY: 'auto',
              background: '#ffffff',
              borderRadius: 16,
              padding: isMobile ? '16px 14px' : '20px 22px',
              boxShadow: '0 18px 40px rgba(15, 23, 42, 0.25)',
              ...(isMobile ? {} : drawerCardStyle)
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#0f172a' }}>
                {candModal.isNew ? 'បន្ថែមបេក្ខជនថ្មី' : 'កែប្រែព័ត៌មានបេក្ខជន'} (
                {EXAM_CLASS_META.find((c) => c.key === candModal.classKey)?.label})
              </h3>
              <button
                type="button"
                onClick={() => setCandModal(null)}
                style={{ border: 'none', background: '#f1f5f9', borderRadius: 8, width: 30, height: 30, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <X size={16} />
              </button>
            </div>

            {/* Optional quick pick from School Student Master */}
            {candModal.isNew && Array.isArray(studentMaster) && studentMaster.length > 0 && (
              <div style={{ marginBottom: 12, padding: '8px 10px', borderRadius: 10, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                <label style={{ ...fieldLabelStyle, color: '#4f46e5' }}>
                  ជ្រើសរើសរហ័សពីបញ្ជីសមណសិស្សសាលា (មិនបង្ខំ)
                </label>
                <select
                  defaultValue=""
                  onChange={(e) => {
                    const picked = studentMaster.find((s) => s.id === e.target.value);
                    if (!picked) return;
                    setCandModal((prev) => ({
                      ...prev,
                      form: {
                        ...prev.form,
                        name: picked.name || prev.form.name,
                        gender: picked.gender === 'សមណសិស្ស' ? 'បព្វជិត' : (picked.gender || 'បព្វជិត')
                      }
                    }));
                  }}
                  style={fieldInputStyle}
                >
                  <option value="">-- ជ្រើសឈ្មោះសមណសិស្សដើម្បីបំពេញស្វ័យប្រវត្តិ --</option>
                  {studentMaster.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.name} (ថ្នាក់ {st.grade})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '2fr 1fr', gap: 10 }}>
              <div>
                <label style={fieldLabelStyle}>គោត្តនាម-នាម *</label>
                <input
                  type="text"
                  value={candModal.form.name}
                  onChange={(e) =>
                    setCandModal((p) => ({ ...p, form: { ...p.form, name: e.target.value } }))
                  }
                  placeholder="ឧ. ឃិន សៀវមិញ"
                  style={fieldInputStyle}
                />
              </div>
              <div>
                <label style={fieldLabelStyle}>ភេទ</label>
                <select
                  value={candModal.form.gender}
                  onChange={(e) =>
                    setCandModal((p) => ({ ...p, form: { ...p.form, gender: e.target.value } }))
                  }
                  style={fieldInputStyle}
                >
                  {EXAM_GENDERS.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.5fr 1.2fr', gap: 8, marginTop: 10 }}>
              <div>
                <label style={fieldLabelStyle}>ថ្ងៃកំណើត</label>
                <input
                  type="text"
                  value={candModal.form.birthDay}
                  onChange={(e) =>
                    setCandModal((p) => ({ ...p, form: { ...p.form, birthDay: e.target.value } }))
                  }
                  placeholder="ឧ. 8"
                  style={fieldInputStyle}
                />
              </div>
              <div>
                <label style={fieldLabelStyle}>ខែកំណើត</label>
                <select
                  value={candModal.form.birthMonth}
                  onChange={(e) =>
                    setCandModal((p) => ({ ...p, form: { ...p.form, birthMonth: e.target.value } }))
                  }
                  style={fieldInputStyle}
                >
                  <option value="">-- ជ្រើសខែ --</option>
                  {EXAM_MONTH_OPTIONS.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={fieldLabelStyle}>ឆ្នាំកំណើត</label>
                <input
                  type="text"
                  value={candModal.form.birthYear}
                  onChange={(e) =>
                    setCandModal((p) => ({ ...p, form: { ...p.form, birthYear: e.target.value } }))
                  }
                  placeholder="ឧ. 2011"
                  style={fieldInputStyle}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 10, marginTop: 10 }}>
              <div>
                <label style={fieldLabelStyle}>វស្សា (បព្វជិត)</label>
                <input
                  type="text"
                  value={candModal.form.vassa}
                  onChange={(e) =>
                    setCandModal((p) => ({ ...p, form: { ...p.form, vassa: e.target.value } }))
                  }
                  placeholder="ឧ. 2"
                  style={fieldInputStyle}
                />
              </div>
              <div>
                <label style={fieldLabelStyle}>នាមបញ្ញត្តិ (បព្វជិត)</label>
                <input
                  type="text"
                  value={candModal.form.monkTitle}
                  onChange={(e) =>
                    setCandModal((p) => ({ ...p, form: { ...p.form, monkTitle: e.target.value } }))
                  }
                  placeholder="ឧ. ចិត្តសាមណេរោ"
                  style={fieldInputStyle}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 10 }}>
              <div>
                <label style={fieldLabelStyle}>វត្ត</label>
                <input
                  type="text"
                  value={candModal.form.pagoda}
                  onChange={(e) =>
                    setCandModal((p) => ({ ...p, form: { ...p.form, pagoda: e.target.value } }))
                  }
                  style={fieldInputStyle}
                />
              </div>
              <div>
                <label style={fieldLabelStyle}>ឃុំ/សង្កាត់</label>
                <input
                  type="text"
                  value={candModal.form.commune}
                  onChange={(e) =>
                    setCandModal((p) => ({ ...p, form: { ...p.form, commune: e.target.value } }))
                  }
                  style={fieldInputStyle}
                />
              </div>
              <div>
                <label style={fieldLabelStyle}>ក្រុង/ស្រុក</label>
                <input
                  type="text"
                  value={candModal.form.district}
                  onChange={(e) =>
                    setCandModal((p) => ({ ...p, form: { ...p.form, district: e.target.value } }))
                  }
                  style={fieldInputStyle}
                />
              </div>
              <div>
                <label style={fieldLabelStyle}>រាជធានី/ខេត្ត</label>
                <input
                  type="text"
                  value={candModal.form.province}
                  onChange={(e) =>
                    setCandModal((p) => ({ ...p, form: { ...p.form, province: e.target.value } }))
                  }
                  style={fieldInputStyle}
                />
              </div>
            </div>

            <div style={{ marginTop: 10 }}>
              <label style={fieldLabelStyle}>ផ្សេងៗ</label>
              <input
                type="text"
                value={candModal.form.note}
                onChange={(e) =>
                  setCandModal((p) => ({ ...p, form: { ...p.form, note: e.target.value } }))
                }
                placeholder="កំណត់សម្គាល់បន្ថែម..."
                style={fieldInputStyle}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 16, gap: 8 }}>
              {!candModal.isNew ? (
                <button
                  type="button"
                  onClick={() => handleDeleteCandidate(candModal.classKey, candModal.form)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    padding: '8px 13px',
                    borderRadius: 9,
                    border: '1px solid #fecaca',
                    background: '#fef2f2',
                    color: '#dc2626',
                    fontSize: 13,
                    fontWeight: 700,
                    fontFamily: 'inherit',
                    cursor: 'pointer'
                  }}
                >
                  <Trash2 size={14} />
                  <span>លុបឈ្មោះ</span>
                </button>
              ) : (
                <div />
              )}

              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  onClick={() => setCandModal(null)}
                  style={{
                    padding: '8px 14px',
                    borderRadius: 9,
                    border: '1px solid #cbd5e1',
                    background: '#f8fafc',
                    color: '#334155',
                    fontSize: 13,
                    fontWeight: 700,
                    fontFamily: 'inherit',
                    cursor: 'pointer'
                  }}
                >
                  បោះបង់
                </button>
                <button
                  type="button"
                  onClick={handleSaveCandidate}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    padding: '8px 16px',
                    borderRadius: 9,
                    border: 'none',
                    background: '#4f46e5',
                    color: '#ffffff',
                    fontSize: 13,
                    fontWeight: 700,
                    fontFamily: 'inherit',
                    cursor: 'pointer'
                  }}
                >
                  <Save size={14} />
                  <span>រក្សាទុក</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* MODAL 2: EDIT FEE INCOME TABLE                                     */}
      {/* ================================================================== */}
      {feeModalOpen && (
        <div style={isMobile ? modalOverlayStyle : drawerOverlayStyle} onClick={() => setFeeModalOpen(false)}>
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: 640,
              maxHeight: '90vh',
              overflowY: 'auto',
              background: '#ffffff',
              borderRadius: 16,
              padding: isMobile ? '16px 14px' : '20px 22px',
              boxShadow: '0 18px 40px rgba(15, 23, 42, 0.25)',
              ...(isMobile ? {} : drawerCardStyle)
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#0f172a' }}>
                កែតារាងចំណូលពីការលក់ពាក្យប្រឡង
              </h3>
              <button
                type="button"
                onClick={() => setFeeModalOpen(false)}
                style={{ border: 'none', background: '#f1f5f9', borderRadius: 8, width: 30, height: 30, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <X size={16} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {feeDraft.map((row, idx) => {
                const liveCount = row.linkedClassKey ? (examModel.classes[row.linkedClassKey]?.counts.total || 0) : null;
                return (
                  <div
                    key={row.id}
                    style={{
                      border: '1px solid #e2e8f0',
                      borderRadius: 11,
                      padding: 10,
                      background: '#f8fafc'
                    }}
                  >
                    <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr 1fr' : '1.4fr 0.9fr 1fr 1fr', gap: 8 }}>
                      <div>
                        <label style={fieldLabelStyle}>បរិយាយ</label>
                        <input
                          type="text"
                          value={row.label}
                          onChange={(e) => {
                            const next = [...feeDraft];
                            next[idx] = { ...next[idx], label: e.target.value };
                            setFeeDraft(next);
                          }}
                          style={fieldInputStyle}
                        />
                      </div>
                      <div>
                        <label style={fieldLabelStyle}>ចំនួន</label>
                        <input
                          type="number"
                          min="0"
                          disabled={Boolean(row.linkedClassKey && row.syncWithClassCount)}
                          value={row.linkedClassKey && row.syncWithClassCount ? liveCount : row.count}
                          onChange={(e) => {
                            const next = [...feeDraft];
                            next[idx] = { ...next[idx], count: e.target.value };
                            setFeeDraft(next);
                          }}
                          style={{
                            ...fieldInputStyle,
                            background: row.linkedClassKey && row.syncWithClassCount ? '#e2e8f0' : '#ffffff'
                          }}
                        />
                      </div>
                      <div>
                        <label style={fieldLabelStyle}>តម្លៃរាយ (រៀល)</label>
                        <input
                          type="number"
                          min="0"
                          step="1000"
                          value={row.unitPrice}
                          onChange={(e) => {
                            const next = [...feeDraft];
                            next[idx] = { ...next[idx], unitPrice: e.target.value };
                            setFeeDraft(next);
                          }}
                          style={fieldInputStyle}
                        />
                      </div>
                      <div>
                        <label style={fieldLabelStyle}>ផ្សេងៗ</label>
                        <input
                          type="text"
                          value={row.note}
                          onChange={(e) => {
                            const next = [...feeDraft];
                            next[idx] = { ...next[idx], note: e.target.value };
                            setFeeDraft(next);
                          }}
                          style={fieldInputStyle}
                        />
                      </div>
                    </div>

                    {row.linkedClassKey && (
                      <label
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          marginTop: 7,
                          fontSize: 12,
                          fontWeight: 700,
                          color: '#047857',
                          cursor: 'pointer'
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={Boolean(row.syncWithClassCount)}
                          onChange={(e) => {
                            const next = [...feeDraft];
                            next[idx] = {
                              ...next[idx],
                              syncWithClassCount: e.target.checked,
                              count: e.target.checked ? liveCount : next[idx].count
                            };
                            setFeeDraft(next);
                          }}
                        />
                        <CheckCircle2 size={13} />
                        <span>ទាញចំនួនស្វ័យប្រវត្តិពីបញ្ជី{row.label} ({fmtNum(liveCount)} អង្គ/នាក់)</span>
                      </label>
                    )}
                  </div>
                );
              })}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
              <button
                type="button"
                onClick={() => setFeeModalOpen(false)}
                style={{
                  padding: '8px 14px',
                  borderRadius: 9,
                  border: '1px solid #cbd5e1',
                  background: '#f8fafc',
                  color: '#334155',
                  fontSize: 13,
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  cursor: 'pointer'
                }}
              >
                បោះបង់
              </button>
              <button
                type="button"
                onClick={handleSaveFeeDraft}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '8px 16px',
                  borderRadius: 9,
                  border: 'none',
                  background: '#059669',
                  color: '#ffffff',
                  fontSize: 13,
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  cursor: 'pointer'
                }}
              >
                <Save size={14} />
                <span>រក្សាទុក</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* MODAL 3: EDIT HEADER & SIGNATURES                                  */}
      {/* ================================================================== */}
      {metaModalOpen && metaDraft && (
        <div style={isMobile ? modalOverlayStyle : drawerOverlayStyle} onClick={() => setMetaModalOpen(false)}>
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: 600,
              maxHeight: '90vh',
              overflowY: 'auto',
              background: '#ffffff',
              borderRadius: 16,
              padding: isMobile ? '16px 14px' : '20px 22px',
              boxShadow: '0 18px 40px rgba(15, 23, 42, 0.25)',
              ...(isMobile ? {} : drawerCardStyle)
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#0f172a' }}>
                កែក្បាលឯកសារ និងហត្ថលេខា
              </h3>
              <button
                type="button"
                onClick={() => setMetaModalOpen(false)}
                style={{ border: 'none', background: '#f1f5f9', borderRadius: 8, width: 30, height: 30, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <X size={16} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
              <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: 8 }}>
                <div>
                  <label style={fieldLabelStyle}>ក្រសួង</label>
                  <input
                    type="text"
                    value={metaDraft.header.ministry || ''}
                    onChange={(e) =>
                      setMetaDraft((p) => ({ ...p, header: { ...p.header, ministry: e.target.value } }))
                    }
                    style={fieldInputStyle}
                  />
                </div>
                <div>
                  <label style={fieldLabelStyle}>មន្ទីរ</label>
                  <input
                    type="text"
                    value={metaDraft.header.department || ''}
                    onChange={(e) =>
                      setMetaDraft((p) => ({ ...p, header: { ...p.header, department: e.target.value } }))
                    }
                    style={fieldInputStyle}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: 8 }}>
                <div>
                  <label style={fieldLabelStyle}>ខេត្ត/រាជធានី (ក្បាលខាងឆ្វេង)</label>
                  <input
                    type="text"
                    value={metaDraft.header.provinceLine || ''}
                    onChange={(e) =>
                      setMetaDraft((p) => ({ ...p, header: { ...p.header, provinceLine: e.target.value } }))
                    }
                    style={fieldInputStyle}
                  />
                </div>
                <div>
                  <label style={fieldLabelStyle}>ក្រុង/ស្រុក (លើតារាង)</label>
                  <input
                    type="text"
                    value={metaDraft.header.districtLabel || ''}
                    onChange={(e) =>
                      setMetaDraft((p) => ({ ...p, header: { ...p.header, districtLabel: e.target.value } }))
                    }
                    style={fieldInputStyle}
                  />
                </div>
              </div>

              <div>
                <label style={fieldLabelStyle}>ចំណងជើងបញ្ជីបេក្ខជន</label>
                <input
                  type="text"
                  value={metaDraft.header.docTitle || ''}
                  onChange={(e) =>
                    setMetaDraft((p) => ({ ...p, header: { ...p.header, docTitle: e.target.value } }))
                  }
                  style={fieldInputStyle}
                />
              </div>

              <div>
                <label style={fieldLabelStyle}>បន្ទាត់ឆ្នាំសិក្សា</label>
                <input
                  type="text"
                  value={metaDraft.header.academicYearLine || ''}
                  onChange={(e) =>
                    setMetaDraft((p) => ({ ...p, header: { ...p.header, academicYearLine: e.target.value } }))
                  }
                  style={fieldInputStyle}
                />
              </div>

              <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: 10, marginTop: 4 }}>
                <div style={{ fontSize: 13, fontWeight: 800, color: '#3730a3', marginBottom: 6 }}>
                  ហត្ថលេខាខាងឆ្វេង (អ្នកឯកភាព)
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: 8 }}>
                  <div>
                    <label style={fieldLabelStyle}>ឃ្លាឯកភាព</label>
                    <input
                      type="text"
                      value={metaDraft.signatures.approverSeenLine || ''}
                      onChange={(e) =>
                        setMetaDraft((p) => ({ ...p, signatures: { ...p.signatures, approverSeenLine: e.target.value } }))
                      }
                      style={fieldInputStyle}
                    />
                  </div>
                  <div>
                    <label style={fieldLabelStyle}>តួនាទី</label>
                    <input
                      type="text"
                      value={metaDraft.signatures.approverTitle || ''}
                      onChange={(e) =>
                        setMetaDraft((p) => ({ ...p, signatures: { ...p.signatures, approverTitle: e.target.value } }))
                      }
                      style={fieldInputStyle}
                    />
                  </div>
                  <div>
                    <label style={fieldLabelStyle}>ថ្ងៃចន្ទគតិ</label>
                    <input
                      type="text"
                      value={metaDraft.signatures.approverLunarDate || ''}
                      onChange={(e) =>
                        setMetaDraft((p) => ({ ...p, signatures: { ...p.signatures, approverLunarDate: e.target.value } }))
                      }
                      style={fieldInputStyle}
                    />
                  </div>
                  <div>
                    <label style={fieldLabelStyle}>ថ្ងៃសុរិយគតិ</label>
                    <input
                      type="text"
                      value={metaDraft.signatures.approverSolarDate || ''}
                      onChange={(e) =>
                        setMetaDraft((p) => ({ ...p, signatures: { ...p.signatures, approverSolarDate: e.target.value } }))
                      }
                      style={fieldInputStyle}
                    />
                  </div>
                </div>
              </div>

              <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: 10, marginTop: 4 }}>
                <div style={{ fontSize: 13, fontWeight: 800, color: '#3730a3', marginBottom: 6 }}>
                  ហត្ថលេខាខាងស្ដាំ (អ្នកធ្វើតារាង)
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: 8 }}>
                  <div>
                    <label style={fieldLabelStyle}>ថ្ងៃចន្ទគតិ</label>
                    <input
                      type="text"
                      value={metaDraft.signatures.preparerLunarDate || ''}
                      onChange={(e) =>
                        setMetaDraft((p) => ({ ...p, signatures: { ...p.signatures, preparerLunarDate: e.target.value } }))
                      }
                      style={fieldInputStyle}
                    />
                  </div>
                  <div>
                    <label style={fieldLabelStyle}>ថ្ងៃសុរិយគតិ</label>
                    <input
                      type="text"
                      value={metaDraft.signatures.preparerSolarDate || ''}
                      onChange={(e) =>
                        setMetaDraft((p) => ({ ...p, signatures: { ...p.signatures, preparerSolarDate: e.target.value } }))
                      }
                      style={fieldInputStyle}
                    />
                  </div>
                  <div>
                    <label style={fieldLabelStyle}>តួនាទី</label>
                    <input
                      type="text"
                      value={metaDraft.signatures.preparerTitle || ''}
                      onChange={(e) =>
                        setMetaDraft((p) => ({ ...p, signatures: { ...p.signatures, preparerTitle: e.target.value } }))
                      }
                      style={fieldInputStyle}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
              <button
                type="button"
                onClick={() => setMetaModalOpen(false)}
                style={{
                  padding: '8px 14px',
                  borderRadius: 9,
                  border: '1px solid #cbd5e1',
                  background: '#f8fafc',
                  color: '#334155',
                  fontSize: 13,
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  cursor: 'pointer'
                }}
              >
                បោះបង់
              </button>
              <button
                type="button"
                onClick={handleSaveMetaDraft}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '8px 16px',
                  borderRadius: 9,
                  border: 'none',
                  background: '#4f46e5',
                  color: '#ffffff',
                  fontSize: 13,
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  cursor: 'pointer'
                }}
              >
                <Save size={14} />
                <span>រក្សាទុក</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Toast */}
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
            boxShadow: '0 6px 18px rgba(15, 23, 42, 0.3)',
            pointerEvents: 'none',
            maxWidth: '92vw',
            textAlign: 'center'
          }}
        >
          ✓ {toastMsg}
        </div>
      )}
    </div>
  );
}
