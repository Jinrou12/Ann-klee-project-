import React, { useState, useMemo, useRef, useCallback } from 'react';
import {
  FileSignature,
  Plus,
  Edit3,
  Trash2,
  FileText,
  FileSpreadsheet,
  Printer,
  ArrowLeft,
  ArrowUpDown,
  Settings,
  Search,
  CheckCircle2,
  Coins,
  Camera
} from 'lucide-react';
import OfficialExamApplicationDocument from './OfficialExamApplicationDocument';
import ExamApplicationMobileCards from './ExamApplicationMobileCards';
import DhammaExamScanPanel from './DhammaExamScanPanel';
import A4SheetScaler from './A4SheetScaler';
import MobileCustomSelect from './mobile/MobileCustomSelect';
import { useRegisterMobileSubTabs } from '../utils/mobileSubTabBus';
import PaliExamListDocument from './PaliExamListDocument';
import TelegramSendMenu from './TelegramSendMenu';
import ReportSectionDrawer, { ReportEditModeBar } from './ReportSectionDrawer';
import { computePcDockedLayout } from '../utils/pcDockedLayout';
import { useDockedEditViewport } from '../utils/useDockedEditViewport';
import { normalizeStudentNameKey } from '../utils/studentMaster';
import { filterAndRankKhmerSearch } from '../utils/khmerPhoneticSearch';
import {
  EXAM_CLASS_META,
  EXAM_GENDERS,
  EXAM_MONTH_OPTIONS,
  buildExamApplicationModel,
  buildDefaultExamApplicationState,
  sortCandidatesKhmer
} from '../utils/examApplicationBuilder';
import {
  buildPaliExamModel,
  buildDefaultPaliExamState
} from '../utils/paliExamData';
import { exportElementToPdf } from '../utils/pdfExporter';
import {
  exportExamApplicationToWord,
  exportGenericAdminDocToWord
} from '../utils/wordExporter';
import {
  exportExamApplicationToExcel,
  exportGenericAdminSheetToExcel
} from '../utils/excelExporter';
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

const EXAM_META_SECTIONS = [
  { id: 'header', shortLabel: 'ក្បាល & ចំណងជើង', label: 'ក្បាលឯកសារ និងចំណងជើងបញ្ជី' },
  { id: 'signatures', shortLabel: 'ហត្ថលេខា', label: 'កាលបរិច្ឆេទ និងហត្ថលេខា (ឆ្វេង-ស្ដាំ)' }
];

const PALI_META_SECTIONS = [
  { id: 'header', shortLabel: 'ក្បាល & ចំណងជើង', label: 'ក្បាលឯកសារ និងចំណងជើងបញ្ជី (បាលីរង)' },
  { id: 'signatures', shortLabel: 'ហត្ថលេខា', label: 'កាលបរិច្ឆេទ និងហត្ថលេខា (បាលីរង)' }
];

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
  currentMonthKey = '',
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
  const [examTrack, setExamTrack] = useState('dhamma'); // 'dhamma' | 'scan' | 'pali' (/mp: PC & Mobile)
  const [dhammaScanQueue, setDhammaScanQueue] = useState([]);
  const [activeSubTab, setActiveSubTab] = useState('tri'); // 'all' | 'tri' | 'tho' | 'ek' | 'summary' | 'fee'
  const [searchQuery, setSearchQuery] = useState('');
  const [genderFilter, setGenderFilter] = useState('all');
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [toastMsg, setToastMsg] = useState('');

  // Docked Edit Drawers (Dhamma)
  const [candModal, setCandModal] = useState(null); // { classKey, isNew, form }
  const [feeModalOpen, setFeeModalOpen] = useState(false);
  const [feeDraft, setFeeDraft] = useState([]);
  const [metaModalOpen, setMetaModalOpen] = useState(false);
  const [activeMetaSection, setActiveMetaSection] = useState('header');
  const [metaDraft, setMetaDraft] = useState(null);

  // Docked Edit Drawers (Pali)
  const [paliCandModal, setPaliCandModal] = useState(null); // { isNew, form }
  const [paliMetaOpen, setPaliMetaOpen] = useState(false);
  const [activePaliMetaSection, setActivePaliMetaSection] = useState('header');
  const [paliMetaDraft, setPaliMetaDraft] = useState(null);
  const { viewportWidth, headerHeight } = useDockedEditViewport(isMobile);

  const toastTimerRef = useRef(null);
  const prevNonBookmarkTabRef = useRef('tri');

  const showToast = useCallback((msg) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(''), 2800);
  }, []);

  const paliModel = useMemo(
    () =>
      buildPaliExamModel({
        year: activeYear,
        adminReports,
        studentMaster,
        useKhmerNumerals
      }),
    [activeYear, adminReports, studentMaster, useKhmerNumerals]
  );

  const examModel = useMemo(
    () =>
      buildExamApplicationModel({
        year: activeYear,
        adminReports,
        livePaliCount: paliModel.rows.length,
        useKhmerNumerals
      }),
    [activeYear, adminReports, paliModel.rows.length, useKhmerNumerals]
  );

  const isPaliTrack = examTrack === 'pali';
  const isScanTrack = examTrack === 'scan';
  const isDhammaTrack = examTrack === 'dhamma';
  const pendingScanCount = dhammaScanQueue.filter((it) => !it.saved).length;
  const effectiveSubTab = isMobile && activeSubTab === 'all' ? 'tri' : activeSubTab;
  const isAllTab = !isMobile && effectiveSubTab === 'all';
  const isBookmarkMode = !isMobile && (effectiveSubTab === 'summary' || effectiveSubTab === 'fee');
  const isClassTab = effectiveSubTab === 'tri' || effectiveSubTab === 'tho' || effectiveSubTab === 'ek';
  const activeClass = isClassTab ? examModel.classes[effectiveSubTab] : null;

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
  const closeAllDrawers = useCallback(() => {
    setCandModal(null);
    setFeeModalOpen(false);
    setMetaModalOpen(false);
    setPaliCandModal(null);
    setPaliMetaOpen(false);
  }, []);

  const openAddCandidate = useCallback((classKey = activeSubTab) => {
    closeAllDrawers();
    const validKey = classKey === 'tri' || classKey === 'tho' || classKey === 'ek' ? classKey : 'tri';
    setCandModal({
      classKey: validKey,
      isNew: true,
      form: makeEmptyCandidate(validKey)
    });
  }, [activeSubTab, closeAllDrawers]);

  const openEditCandidate = useCallback((classKey, row) => {
    closeAllDrawers();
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
  }, [closeAllDrawers]);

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
    closeAllDrawers();
    const snap = buildStorageSnapshot();
    setFeeDraft(snap.feeRows.map((r) => ({ ...r })));
    setFeeModalOpen(true);
  }, [buildStorageSnapshot, closeAllDrawers]);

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

  const handleInlineEditFeeRow = useCallback(
    (rowId, patch) => {
      const snap = buildStorageSnapshot();
      snap.feeRows = (snap.feeRows || []).map((r) => {
        if (r.id !== rowId) return r;
        const nextLabel = String(patch.label ?? r.label ?? '').trim() || r.label;
        const nextCount = Math.max(0, Math.round(parseKhmerNumber(patch.count ?? r.count)));
        const nextUnitPrice = Math.max(0, Math.round(parseKhmerNumber(patch.unitPrice ?? r.unitPrice)));
        const nextSync = patch.countEdited ? false : Boolean(r.linkedClassKey && r.syncWithClassCount);
        return {
          ...r,
          label: nextLabel,
          count: nextCount,
          unitPrice: nextUnitPrice,
          syncWithClassCount: nextSync,
          ...(patch.countEdited && !r.linkedClassKey ? { manualCountOverride: true } : {}),
          note: String(patch.note ?? r.note ?? '').trim()
        };
      });
      commitExamPayload(snap, 'បានរក្សាទុកជួរចំណូលលក់ពាក្យប្រឡង');
    },
    [buildStorageSnapshot, commitExamPayload]
  );

  const handleDeleteFeeRow = useCallback(
    (row) => {
      if (!row || row.linkedClassKey) return;
      if (!window.confirm(`តើបងពិតជាចង់លុបជួរ «${row.label}» មែនទេ?`)) return;
      const snap = buildStorageSnapshot();
      snap.feeRows = (snap.feeRows || []).filter((r) => r.id !== row.id);
      commitExamPayload(snap, 'បានលុបជួរចំណូលលក់ពាក្យប្រឡង');
    },
    [buildStorageSnapshot, commitExamPayload]
  );

  // Header & Signatures Editor
  const openMetaModal = useCallback(() => {
    closeAllDrawers();
    const snap = buildStorageSnapshot();
    setMetaDraft({
      header: { ...snap.header },
      signatures: { ...snap.signatures }
    });
    setActiveMetaSection('header');
    setMetaModalOpen(true);
  }, [buildStorageSnapshot, closeAllDrawers]);

  const handleSaveMetaDraft = useCallback(() => {
    if (!metaDraft) return;
    const snap = buildStorageSnapshot();
    snap.header = { ...snap.header, ...metaDraft.header };
    snap.signatures = { ...snap.signatures, ...metaDraft.signatures };
    commitExamPayload(snap, 'បានរក្សាទុកក្បាលឯកសារ និងហត្ថលេខា');
    setMetaModalOpen(false);
  }, [metaDraft, buildStorageSnapshot, commitExamPayload]);

  // Pali storage snapshot & mutators
  const buildPaliSnapshot = useCallback(() => {
    const base = buildDefaultPaliExamState(activeYear);
    const saved = paliModel.rawSaved || {};
    return {
      ...base,
      ...saved,
      id: `admin-${paliModel.storageKey}`,
      paliExamV1: true,
      year: paliModel.year,
      header: { ...base.header, ...(saved.header || {}) },
      signatures: { ...base.signatures, ...(saved.signatures || {}) },
      excludedNameKeys: Array.isArray(saved.excludedNameKeys) ? [...saved.excludedNameKeys] : [],
      rows: paliModel.rows.map((r) => ({
        id: r.id,
        name: r.name,
        gender: r.gender,
        day: r.day,
        month: r.month,
        year: r.year,
        commune: r.commune,
        district: r.district,
        province: r.province,
        school: r.school,
        note: r.note || '',
        ...(r.manualExtra ? { manualExtra: true } : {})
      }))
    };
  }, [activeYear, paliModel]);

  const commitPaliPayload = useCallback(
    (nextPayload, toastMessage) => {
      if (typeof onUpdateAdminReport === 'function') {
        onUpdateAdminReport(paliModel.storageKey, {
          ...nextPayload,
          updatedAt: new Date().toISOString()
        });
        if (toastMessage) showToast(toastMessage);
      }
    },
    [onUpdateAdminReport, paliModel.storageKey, showToast]
  );

  const openAddPaliCandidate = useCallback(() => {
    closeAllDrawers();
    setPaliCandModal({
      isNew: true,
      form: {
        id: `pali-${Date.now()}`,
        name: '',
        gender: 'បព្វជិត',
        day: '',
        month: '',
        year: '',
        commune: '',
        district: '',
        province: 'កំពង់ចាម',
        school: 'ព.ប.ក ហ៊ុន ណេង',
        note: ''
      }
    });
  }, [closeAllDrawers]);

  const openEditPaliCandidate = useCallback((row) => {
    closeAllDrawers();
    setPaliCandModal({
      isNew: false,
      form: {
        id: row.id,
        name: row.name || '',
        gender: row.gender || 'បព្វជិត',
        day: row.day || '',
        month: row.month || '',
        year: row.year || '',
        commune: row.commune || '',
        district: row.district || '',
        province: row.province || '',
        school: row.school || 'ព.ប.ក ហ៊ុន ណេង',
        note: row.note || ''
      }
    });
  }, [closeAllDrawers]);

  const handleSavePaliCandidate = useCallback(() => {
    if (!paliCandModal) return;
    const { isNew, form } = paliCandModal;
    if (!String(form.name || '').trim()) {
      alert('សូមបញ្ចូល គោត្តនាម-នាម បេក្ខជន!');
      return;
    }
    const snap = buildPaliSnapshot();
    const trimmedName = String(form.name || '').trim();
    const nameKey = normalizeStudentNameKey(trimmedName);
    const existsInMaster = (studentMaster || []).some(
      (s) =>
        normalizeStudentNameKey(s?.name) === nameKey ||
        (Array.isArray(s?.aliases) && s.aliases.some((al) => normalizeStudentNameKey(al) === nameKey))
    );
    const cleaned = {
      id: form.id || `pali-${Date.now()}`,
      name: trimmedName,
      gender: form.gender || 'បព្វជិត',
      day: String(form.day || '').trim(),
      month: String(form.month || '').trim(),
      year: String(form.year || '').trim(),
      commune: String(form.commune || '').trim(),
      district: String(form.district || '').trim(),
      province: String(form.province || '').trim(),
      school: String(form.school || '').trim() || 'ព.ប.ក ហ៊ុន ណេង',
      note: String(form.note || '').trim(),
      ...(!existsInMaster ? { manualExtra: true } : {})
    };
    snap.excludedNameKeys = (snap.excludedNameKeys || []).filter((k) => normalizeStudentNameKey(k) !== nameKey);
    if (isNew) {
      snap.rows.push(cleaned);
    } else {
      snap.rows = snap.rows.map((r) => (r.id === cleaned.id ? cleaned : r));
    }
    commitPaliPayload(snap, isNew ? 'បានបន្ថែមបេក្ខជនបាលីរងរួចរាល់' : 'បានរក្សាទុកព័ត៌មានបេក្ខជនបាលីរង');
    setPaliCandModal(null);
  }, [paliCandModal, buildPaliSnapshot, commitPaliPayload, studentMaster]);

  const handleInlineEditPaliRow = useCallback(
    (rowId, values) => {
      const trimmedName = String(values?.name || '').trim();
      if (!trimmedName) {
        showToast('ឈ្មោះមិនអាចទទេបានទេ');
        return;
      }
      const snap = buildPaliSnapshot();
      snap.rows = snap.rows.map((r) =>
        r.id === rowId
          ? {
              ...r,
              name: trimmedName,
              gender: values.gender || 'បព្វជិត',
              day: String(values.day || '').replace(/[០-៩]/g, (d) => String('០១២៣៤៥៦៧៨៩'.indexOf(d))).trim(),
              month: String(values.month || '').trim(),
              year: String(values.year || '').replace(/[០-៩]/g, (d) => String('០១២៣៤៥៦៧៨៩'.indexOf(d))).trim(),
              commune: String(values.commune || '').trim(),
              district: String(values.district || '').trim(),
              province: String(values.province || '').trim(),
              school: String(values.school || '').trim() || 'ព.ប.ក ហ៊ុន ណេង',
              note: String(values.note || '').trim()
            }
          : r
      );
      commitPaliPayload(snap, 'បានរក្សាទុកព័ត៌មានបេក្ខជនបាលីរង');
    },
    [buildPaliSnapshot, commitPaliPayload, showToast]
  );

  const handleDeletePaliCandidate = useCallback(
    (row) => {
      if (!window.confirm(`តើបងពិតជាចង់លុបបេក្ខជន "${row.name}" ចេញពីក្រដាសប្រឡងបាលីរងមែនទេ?`)) return;
      const snap = buildPaliSnapshot();
      const delKey = normalizeStudentNameKey(row.name);
      snap.rows = snap.rows.filter((r) => r.id !== row.id);
      if (delKey && !row.manualExtra) {
        snap.excludedNameKeys = Array.from(new Set([...(snap.excludedNameKeys || []), delKey]));
      }
      commitPaliPayload(snap, 'បានលុបបេក្ខជនបាលីរងរួចរាល់');
      setPaliCandModal(null);
    },
    [buildPaliSnapshot, commitPaliPayload]
  );

  const handleCommitScannedDhammaCandidates = useCallback(
    (entries = []) => {
      if (!Array.isArray(entries) || entries.length === 0) return;
      const snap = buildStorageSnapshot();
      const ts = Date.now();
      let added = 0;
      entries.forEach((entry, idx) => {
        const clsKey = ['tri', 'tho', 'ek'].includes(entry?.classKey) ? entry.classKey : 'tri';
        const c = entry?.candidate || {};
        const name = String(c.name || '').trim();
        if (!name) return;
        snap.classes[clsKey] = [
          ...(snap.classes[clsKey] || []),
          {
            id: `${clsKey}-scan-${ts}-${idx}`,
            name,
            gender: c.gender || 'បព្វជិត',
            birthDay: String(c.birthDay || '').trim(),
            birthMonth: String(c.birthMonth || '').trim(),
            birthYear: String(c.birthYear || '').trim(),
            vassa: c.gender === 'បព្វជិត' ? String(c.vassa || '').trim() : '',
            monkTitle: c.gender === 'បព្វជិត' ? String(c.monkTitle || '').trim() : '',
            pagoda: String(c.pagoda || '').trim(),
            commune: String(c.commune || '').trim(),
            district: String(c.district || '').trim(),
            province: String(c.province || '').trim(),
            note: String(c.note || '').trim()
          }
        ];
        added += 1;
      });
      if (added > 0) {
        commitExamPayload(snap, `បានបញ្ចូលបេក្ខជនធម្មវិន័យពី Scan ចំនួន ${fmtNum(added)} អង្គ/នាក់`);
      }
    },
    [buildStorageSnapshot, commitExamPayload, fmtNum]
  );

  const handleSortPaliCandidates = useCallback(() => {
    const snap = buildPaliSnapshot();
    snap.rows = sortCandidatesKhmer(snap.rows);
    commitPaliPayload(snap, 'បានតម្រៀបបញ្ជីបាលីរងតាមអក្ខរក្រម ក→អ');
  }, [buildPaliSnapshot, commitPaliPayload]);

  const openPaliMetaModal = useCallback(() => {
    closeAllDrawers();
    const snap = buildPaliSnapshot();
    setPaliMetaDraft({
      header: { ...snap.header },
      signatures: { ...snap.signatures }
    });
    setActivePaliMetaSection('header');
    setPaliMetaOpen(true);
  }, [buildPaliSnapshot, closeAllDrawers]);

  const handleSavePaliMeta = useCallback(() => {
    if (!paliMetaDraft) return;
    const snap = buildPaliSnapshot();
    snap.header = { ...snap.header, ...paliMetaDraft.header };
    snap.signatures = { ...snap.signatures, ...paliMetaDraft.signatures };
    commitPaliPayload(snap, 'បានរក្សាទុកក្បាលឯកសារ និងហត្ថលេខាបាលីរង');
    setPaliMetaOpen(false);
  }, [paliMetaDraft, buildPaliSnapshot, commitPaliPayload]);

  // Exports (PDF / Word / Excel / Telegram)
  const activeTabLabel = isPaliTrack
    ? 'សាលាបាលីរង'
    : [...PC_SUB_TABS, ...SUB_TABS].find((t) => t.id === effectiveSubTab)?.shortLabel ||
      SUB_TABS.find((t) => t.id === effectiveSubTab)?.label ||
      'បញ្ជីប្រឡង';
  const activePdfFileName = isPaliTrack
    ? `បញ្ជីប្រឡងសាលាបាលីរង_${paliModel.year}.pdf`
    : `ដាក់ពាក្យប្រឡង_${activeTabLabel}_${examModel.year}.pdf`;
  const activeTelegramTitle = isPaliTrack
    ? `បញ្ជីប្រឡងសាលាបាលីរង ${paliModel.header.academicYearLine}`
    : `ដាក់ពាក្យប្រឡង (${activeTabLabel}) ឆ្នាំសិក្សា ${examModel.academicYearRange}`;

  const liveExamModel = useMemo(() => {
    if (!metaModalOpen || !metaDraft) return examModel;
    const snap = buildStorageSnapshot();
    snap.header = { ...snap.header, ...metaDraft.header };
    snap.signatures = { ...snap.signatures, ...metaDraft.signatures };
    return buildExamApplicationModel({
      year: activeYear,
      adminReports: { ...(adminReports || {}), [examModel.storageKey]: snap },
      livePaliCount: paliModel.rows.length,
      useKhmerNumerals
    });
  }, [metaModalOpen, metaDraft, examModel, buildStorageSnapshot, activeYear, adminReports, paliModel.rows.length, useKhmerNumerals]);

  const livePaliModel = useMemo(() => {
    if (!paliMetaOpen || !paliMetaDraft) return paliModel;
    const snap = buildPaliSnapshot();
    snap.header = { ...snap.header, ...paliMetaDraft.header };
    snap.signatures = { ...snap.signatures, ...paliMetaDraft.signatures };
    return buildPaliExamModel({
      year: activeYear,
      adminReports: { ...(adminReports || {}), [paliModel.storageKey]: snap },
      studentMaster,
      useKhmerNumerals
    });
  }, [paliMetaOpen, paliMetaDraft, paliModel, buildPaliSnapshot, activeYear, adminReports, studentMaster, useKhmerNumerals]);

  const handleDownloadPdf = useCallback(async () => {
    const target = isPaliTrack
      ? document.getElementById('printable-pali-exam-list') ||
        document.getElementById('offscreen-pali-exam-list')
      : document.getElementById('printable-exam-application-document') ||
        document.getElementById('offscreen-exam-application-document');
    if (!target) {
      alert('រកមិនឃើញផ្ទាំងក្រដាស A4 សម្រាប់ផលិត PDF ទេ!');
      return;
    }
    setIsExportingPdf(true);
    try {
      // Wait 2 animation frames so any active inline editor cleanly closes before html2canvas captures
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      await exportElementToPdf(target, activePdfFileName, { isMobile });
    } catch (err) {
      alert(err?.message || 'មិនអាចបង្កើតឯកសារ PDF បានទេ!');
    } finally {
      setIsExportingPdf(false);
    }
  }, [isPaliTrack, activePdfFileName, isMobile]);

  const handleDownloadWord = useCallback(async () => {
    try {
      if (isPaliTrack) {
        await exportGenericAdminDocToWord({
          fileName: `បញ្ជីប្រឡងសាលាបាលីរង_${livePaliModel.year}.docx`,
          orientation: 'portrait',
          mobileWysiwyg: isMobile,
          leftHeaderLines: [
            livePaliModel.header.ministry,
            livePaliModel.header.department,
            livePaliModel.header.provinceLine
          ],
          titleLines: [
            livePaliModel.header.docTitle,
            livePaliModel.header.academicYearLine,
            livePaliModel.header.districtLabel
          ],
          table: {
            headerRows: [
              [
                { text: 'ល.រ', rowSpan: 2 },
                { text: 'គោត្តនាម-នាម', rowSpan: 2 },
                { text: 'ភេទ', rowSpan: 2 },
                { text: 'ថ្ងៃខែឆ្នាំកំណើត', colSpan: 3 },
                { text: 'ទីកន្លែងកំណើត', colSpan: 3 },
                { text: 'គ្រឹស្ថានសិក្សា', rowSpan: 2 },
                { text: 'ផ្សេងៗ', rowSpan: 2 }
              ],
              [
                { text: 'ថ្ងៃ', sub: true },
                { text: 'ខែ', sub: true },
                { text: 'ឆ្នាំ', sub: true },
                { text: 'ឃុំ/សង្កាត់', sub: true },
                { text: 'ស្រុក/ក្រុង', sub: true },
                { text: 'ខេត្ត', sub: true }
              ]
            ],
            colPercents: [4.2, 16.2, 7.8, 4.2, 7.4, 7.8, 10.8, 10.8, 9.4, 15.4, 6.0],
            fontSizePt: 10,
            headerFontSizePt: 9.6,
            colAligns: ['center', 'left', 'center', 'center', 'center', 'center', 'center', 'center', 'center', 'center', 'center'],
            rows: livePaliModel.rows.map((r) => [
              r.noText,
              { text: r.name, align: 'left' },
              r.gender,
              r.dayText,
              r.month,
              r.yearText,
              r.commune,
              r.district,
              r.province,
              r.school,
              r.note || ''
            ])
          },
          signatures: {
            leftLines: [
              { text: livePaliModel.signatures.approverSeenLine, moul: false },
              { text: livePaliModel.signatures.approverLunarDate },
              { text: livePaliModel.signatures.approverSolarDate },
              { text: livePaliModel.signatures.approverTitle, moul: true, spaceBefore: 60 }
            ].filter((l) => String(l.text || '').trim()),
            rightLines: [
              { text: livePaliModel.signatures.preparerLunarDate },
              { text: livePaliModel.signatures.preparerSolarDate },
              { text: livePaliModel.signatures.preparerTitle, moul: true, spaceBefore: 60 }
            ].filter((l) => String(l.text || '').trim())
          }
        });
        return;
      }
      await exportExamApplicationToWord(liveExamModel, effectiveSubTab, { mobileWysiwyg: isMobile });
    } catch (err) {
      alert(err?.message || 'មិនអាចបង្កើតឯកសារ Word បានទេ!');
    }
  }, [isPaliTrack, livePaliModel, liveExamModel, effectiveSubTab, isMobile]);

  const handleDownloadExcel = useCallback(async () => {
    try {
      if (isPaliTrack) {
        await exportGenericAdminSheetToExcel({
          fileName: `បញ្ជីប្រឡងសាលាបាលីរង_${livePaliModel.year}.xlsx`,
          sheetName: `បាលីរង_${livePaliModel.year}`,
          orientation: 'portrait',
          leftHeaderLines: [
            livePaliModel.header.ministry,
            livePaliModel.header.department,
            livePaliModel.header.provinceLine
          ],
          titleLines: [
            livePaliModel.header.docTitle,
            livePaliModel.header.academicYearLine,
            livePaliModel.header.districtLabel
          ],
          headerRows: [
            [
              { text: 'ល.រ', rowSpan: 2 },
              { text: 'គោត្តនាម-នាម', rowSpan: 2 },
              { text: 'ភេទ', rowSpan: 2 },
              { text: 'ថ្ងៃខែឆ្នាំកំណើត', colSpan: 3 },
              { text: 'ទីកន្លែងកំណើត', colSpan: 3 },
              { text: 'គ្រឹស្ថានសិក្សា', rowSpan: 2 },
              { text: 'ផ្សេងៗ', rowSpan: 2 }
            ],
            [
              { text: 'ថ្ងៃ', sub: true },
              { text: 'ខែ', sub: true },
              { text: 'ឆ្នាំ', sub: true },
              { text: 'ឃុំ/សង្កាត់', sub: true },
              { text: 'ស្រុក/ក្រុង', sub: true },
              { text: 'ខេត្ត', sub: true }
            ]
          ],
          colWidths: [5.5, 21, 10.5, 5.5, 10, 10, 14.5, 14.5, 12.5, 20, 9],
          colAligns: ['center', 'left', 'center', 'center', 'center', 'center', 'center', 'center', 'center', 'center', 'center'],
          rows: livePaliModel.rows.map((r) => [
            r.noText,
            r.name,
            r.gender,
            r.dayText,
            r.month,
            r.yearText,
            r.commune,
            r.district,
            r.province,
            r.school,
            r.note || ''
          ]),
          signatures: {
            leftSeen: livePaliModel.signatures.approverSeenLine,
            leftLunar: livePaliModel.signatures.approverLunarDate,
            leftSolar: livePaliModel.signatures.approverSolarDate,
            leftTitle: livePaliModel.signatures.approverTitle,
            rightLunar: livePaliModel.signatures.preparerLunarDate,
            rightSolar: livePaliModel.signatures.preparerSolarDate,
            rightTitle: livePaliModel.signatures.preparerTitle
          }
        });
        return;
      }
      await exportExamApplicationToExcel(liveExamModel);
    } catch (err) {
      alert(err?.message || 'មិនអាចបង្កើតឯកសារ Excel បានទេ!');
    }
  }, [isPaliTrack, livePaliModel, liveExamModel]);

  // PC filtered search matches (quick lookup above A4 sheet)
  const pcQuickMatches = useMemo(() => {
    if (!isClassTab || !activeClass) return [];
    const q = String(searchQuery || '').trim();
    if (!q && genderFilter === 'all') return [];
    const byGender = activeClass.rows.filter((r) => genderFilter === 'all' || r.gender === genderFilter);
    return filterAndRankKhmerSearch(byGender, q, (r) => [r.name, r.monkTitle, r.pagoda]);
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

  const isAnyDrawerOpen = Boolean(
    canEdit &&
      !isExportingPdf &&
      (candModal || feeModalOpen || (metaModalOpen && metaDraft) || paliCandModal || (paliMetaOpen && paliMetaDraft))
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

  const isFeeSyncedToSchool = Boolean(examModel.rawSaved?.syncFeeToSchoolFinance);
  const handleToggleSyncFeeToSchool = () => {
    const snap = buildStorageSnapshot();
    const nextEnabled = !Boolean(snap.syncFeeToSchoolFinance);
    const resolvedMonth =
      currentMonthKey && String(currentMonthKey).startsWith(`${activeYear}-`)
        ? currentMonthKey
        : `${activeYear}-10`;
    snap.syncFeeToSchoolFinance = nextEnabled;
    snap.syncFeeMonthKey = snap.syncFeeMonthKey || resolvedMonth;
    snap.syncFeeCachedTotal = Number(examModel?.feeIncome?.grandTotal?.totalAmount) || 0;
    commitExamPayload(
      snap,
      nextEnabled
        ? 'បានភ្ជាប់ចំណូលលក់ពាក្យប្រឡង ចូល «ចំណូល-ចំណាយ» រួចរាល់'
        : 'បានដកចំណូលលក់ពាក្យប្រឡង ចេញពី «ចំណូល-ចំណាយ» រួចរាល់'
    );
  };

  const mobileExamBottomActiveId =
    examTrack === 'dhamma' && effectiveSubTab === 'fee' ? 'fee' : examTrack;

  useRegisterMobileSubTabs('exam_application', isMobile, {
    activeId: mobileExamBottomActiveId,
    tabs: [
      {
        id: 'dhamma',
        label: 'ធម្មវិន័យ',
        icon: FileSignature,
        iconColor: '#4f46e5',
        iconBg: '#e0e7ff',
        activeGrad: 'linear-gradient(135deg, #6366f1 0%, #3730a3 100%)',
        activeBg: '#eef2ff',
        activeBorder: '#a5b4fc',
        glow: 'rgba(79, 70, 229, 0.3)',
        badge: null
      },
      {
        id: 'scan',
        label: 'Scan ពាក្យ',
        icon: Camera,
        iconColor: '#0284c7',
        iconBg: '#e0f2fe',
        activeGrad: 'linear-gradient(135deg, #0ea5e9 0%, #0369a1 100%)',
        activeBg: '#f0f9ff',
        activeBorder: '#7dd3fc',
        glow: 'rgba(2, 132, 199, 0.3)',
        badge: pendingScanCount > 0 ? fmtNum(pendingScanCount) : null
      },
      {
        id: 'pali',
        label: 'សាលាបាលីរង',
        icon: FileText,
        iconColor: '#7c3aed',
        iconBg: '#ede9fe',
        activeGrad: 'linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%)',
        activeBg: '#f5f3ff',
        activeBorder: '#c4b5fd',
        glow: 'rgba(124, 58, 237, 0.3)',
        badge: fmtNum(livePaliModel.rows.length)
      },
      {
        id: 'fee',
        label: 'ចំណូល',
        icon: Coins,
        iconColor: '#059669',
        iconBg: '#d1fae5',
        activeGrad: 'linear-gradient(135deg, #10b981 0%, #047857 100%)',
        activeBg: '#ecfdf5',
        activeBorder: '#6ee7b7',
        glow: 'rgba(5, 150, 105, 0.3)',
        badge: examModel.feeIncome.grandTotal.countText
      }
    ],
    onSelect: (tabId) => {
      closeAllDrawers();
      if (tabId === 'fee') {
        setExamTrack('dhamma');
        handleSelectTab('fee');
        return;
      }
      if (tabId === 'dhamma') {
        setExamTrack('dhamma');
        if (activeSubTab === 'fee') {
          const fallbackClass =
            prevNonBookmarkTabRef.current && ['tri', 'tho', 'ek'].includes(prevNonBookmarkTabRef.current)
              ? prevNonBookmarkTabRef.current
              : 'tri';
          handleSelectTab(fallbackClass);
        }
        return;
      }
      setExamTrack(tabId);
    }
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: isMobile ? 10 : 14 }}>
      {/* ================================================================== */}
      {/* TOP MODULE HEADER & CONTROLS CARD                                  */}
      {/* ================================================================== */}
      <div
        className="no-print admin-report-paper-shift"
        style={{
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: 16,
          padding: isMobile ? '12px 12px' : '16px 20px',
          boxShadow: '0 2px 10px rgba(15, 23, 42, 0.05)',
          ...(pcDockedLayout.isDocked ? pcDockedLayout.boxStyle : {})
        }}
      >
        {/* Row 1: Track Switcher (ដាក់ពាក្យប្រឡងធម្មវិន័យ | ដាក់ពាក្យប្រឡងសាលាបាលីរង) on BOTH PC & Mobile (/mp) */}
        {isMobile && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'nowrap',
              gap: 8,
              paddingBottom: 10,
              marginBottom: 10,
              borderBottom: '1px solid #e2e8f0'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0, flex: 1 }}>
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 10,
                  background:
                    isDhammaTrack && effectiveSubTab === 'fee'
                      ? 'linear-gradient(135deg, #10b981 0%, #047857 100%)'
                      : 'linear-gradient(135deg, #4f46e5 0%, #3730a3 100%)',
                  color: '#ffffff',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow:
                    isDhammaTrack && effectiveSubTab === 'fee'
                      ? '0 3px 8px rgba(5, 150, 105, 0.28)'
                      : '0 3px 8px rgba(79, 70, 229, 0.28)',
                  flexShrink: 0
                }}
              >
                {isDhammaTrack && effectiveSubTab === 'fee' ? <Coins size={18} /> : <FileSignature size={18} />}
              </div>
              <div style={{ minWidth: 0 }}>
                <h2 style={{ margin: 0, fontSize: 14.2, fontWeight: 800, color: '#0f172a', lineHeight: 1.3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {isPaliTrack
                    ? 'ដាក់ពាក្យប្រឡងសាលាបាលីរង'
                    : effectiveSubTab === 'fee'
                      ? 'ចំណូលលក់ពាក្យប្រឡង'
                      : 'ដាក់ពាក្យប្រឡងធម្មវិន័យ (ត្រី-ទោ-ឯក)'}
                </h2>
                <div style={{ fontSize: 11, color: '#64748b', marginTop: 1.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {isPaliTrack
                    ? `${paliModel.header.academicYearLine} • សរុប ${paliModel.counts.totalText} អង្គ/នាក់`
                    : `ឆ្នាំសិក្សា ${examModel.academicYearRange} • សរុប ${examModel.summary.totals.grandTotalText} អង្គ • ${examModel.feeIncome.grandTotal.totalAmountText}`}
                </div>
              </div>
            </div>

            {isDhammaTrack && effectiveSubTab !== 'fee' && (
              <button
                type="button"
                onClick={() => {
                  if (effectiveSubTab === 'summary') {
                    const backTab =
                      prevNonBookmarkTabRef.current && ['tri', 'tho', 'ek'].includes(prevNonBookmarkTabRef.current)
                        ? prevNonBookmarkTabRef.current
                        : 'tri';
                    handleSelectTab(backTab);
                  } else {
                    handleSelectTab('summary');
                  }
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 4,
                  height: 31,
                  padding: '0 9px',
                  borderRadius: 9,
                  border: `1.5px solid ${effectiveSubTab === 'summary' ? '#4f46e5' : '#cbd5e1'}`,
                  background:
                    effectiveSubTab === 'summary'
                      ? 'linear-gradient(135deg, #4f46e5 0%, #3730a3 100%)'
                      : '#f8fafc',
                  color: effectiveSubTab === 'summary' ? '#ffffff' : '#1e293b',
                  fontSize: 11.4,
                  fontWeight: 800,
                  fontFamily: 'inherit',
                  whiteSpace: 'nowrap',
                  cursor: 'pointer',
                  flexShrink: 0,
                  boxShadow: effectiveSubTab === 'summary' ? '0 2px 6px rgba(79, 70, 229, 0.25)' : 'none'
                }}
              >
                <span>សង្ខេប</span>
                <span
                  style={{
                    fontSize: 10,
                    fontWeight: 800,
                    padding: '0.5px 5px',
                    borderRadius: 999,
                    background: effectiveSubTab === 'summary' ? 'rgba(255,255,255,0.22)' : '#e2e8f0',
                    color: effectiveSubTab === 'summary' ? '#ffffff' : '#334155'
                  }}
                >
                  {examModel.summary.totals.grandTotalText}
                </span>
              </button>
            )}
          </div>
        )}

        {!isMobile && (
        <div
          role="tablist"
          aria-label="ប្រភេទការប្រឡង"
          style={{
            display: 'grid',
            gridTemplateColumns: isMobile ? '1fr 0.72fr 1fr' : '1.2fr 0.75fr 1.2fr',
            gap: isMobile ? 6 : 10,
            paddingBottom: isScanTrack ? 0 : 12,
            borderBottom: isScanTrack ? 'none' : '1px solid #e2e8f0'
          }}
        >
          {[
            {
              id: 'dhamma',
              label: isMobile ? 'ធម្មវិន័យ' : 'ដាក់ពាក្យប្រឡងធម្មវិន័យ',
              badge: isMobile ? null : examModel.summary.totals.grandTotalText
            },
            {
              id: 'scan',
              label: 'Scan',
              icon: Camera,
              badge: pendingScanCount > 0 ? fmtNum(pendingScanCount) : null
            },
            {
              id: 'pali',
              label: isMobile ? 'សាលាបាលីរង' : 'ដាក់ពាក្យប្រឡងសាលាបាលីរង',
              badge: fmtNum(livePaliModel.rows.length)
            }
          ].map((track) => {
            const active = examTrack === track.id;
            const TrackIcon = track.icon || null;
            return (
              <button
                key={track.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  closeAllDrawers();
                  setExamTrack(track.id);
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: isMobile ? 4 : 7,
                  height: isMobile ? 36 : 40,
                  padding: isMobile ? '0 6px' : '0 14px',
                  borderRadius: 11,
                  border: `1.5px solid ${active ? '#4338ca' : '#cbd5e1'}`,
                  background: active
                    ? 'linear-gradient(135deg, #4f46e5 0%, #3730a3 100%)'
                    : '#f8fafc',
                  color: active ? '#ffffff' : '#1e293b',
                  fontSize: isMobile ? 11.8 : 13.6,
                  fontWeight: 800,
                  fontFamily: 'inherit',
                  whiteSpace: 'nowrap',
                  cursor: 'pointer',
                  boxShadow: active ? '0 3px 9px rgba(79, 70, 229, 0.28)' : 'none',
                  transition: 'all 0.16s ease'
                }}
              >
                {TrackIcon && <TrackIcon size={isMobile ? 13.5 : 15} style={{ flexShrink: 0 }} />}
                <span>{track.label}</span>
                {track.badge !== null && (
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
                    {track.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        )}

        {/* Row 3: Action Toolbar (Edit, Export Excel/Word/PDF, Telegram, Print) — Active on Dhamma & Pali (hidden on Scan) */}
        {!isScanTrack && (
        isMobile ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns:
                  (canEdit && (isPaliTrack || isClassTab || effectiveSubTab === 'fee')) && canDownloadPdf
                    ? '1.02fr 0.85fr 1.25fr 0.88fr'
                    : canDownloadPdf
                      ? '0.95fr 1.25fr 0.95fr'
                      : '1fr',
                gap: 5,
                width: '100%'
              }}
            >
              {canEdit && isPaliTrack && (
                <button
                  type="button"
                  onClick={openAddPaliCandidate}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 3,
                    background: '#4f46e5',
                    border: 'none',
                    color: '#ffffff',
                    padding: '8px 4px',
                    borderRadius: 8,
                    fontSize: 11.5,
                    fontWeight: 700,
                    fontFamily: 'inherit',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    width: '100%'
                  }}
                >
                  <Plus size={13.5} />
                  <span>បន្ថែម</span>
                </button>
              )}
              {canEdit && !isPaliTrack && isClassTab && (
                <button
                  type="button"
                  onClick={() => openAddCandidate(effectiveSubTab)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 3,
                    background: '#4f46e5',
                    border: 'none',
                    color: '#ffffff',
                    padding: '8px 4px',
                    borderRadius: 8,
                    fontSize: 11.5,
                    fontWeight: 700,
                    fontFamily: 'inherit',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    width: '100%'
                  }}
                >
                  <Plus size={13.5} />
                  <span>បន្ថែម</span>
                </button>
              )}
              {canEdit && !isPaliTrack && effectiveSubTab === 'fee' && (
                <button
                  type="button"
                  onClick={openFeeModal}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 3,
                    background: '#059669',
                    border: 'none',
                    color: '#ffffff',
                    padding: '8px 4px',
                    borderRadius: 8,
                    fontSize: 11.5,
                    fontWeight: 700,
                    fontFamily: 'inherit',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    width: '100%'
                  }}
                >
                  <Coins size={13.5} />
                  <span>កែចំណូល</span>
                </button>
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
                      justifyContent: 'center',
                      gap: 3,
                      background: 'linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)',
                      border: 'none',
                      color: '#ffffff',
                      padding: '8px 4px',
                      borderRadius: 8,
                      whiteSpace: 'nowrap',
                      fontSize: 11.5,
                      fontWeight: 700,
                      fontFamily: 'inherit',
                      cursor: isExportingPdf ? 'wait' : 'pointer',
                      width: '100%'
                    }}
                  >
                    <FileText size={13.5} />
                    <span>{isExportingPdf ? '...' : 'PDF'}</span>
                  </button>

                  <TelegramSendMenu
                    compact
                    fullWidth
                    onExportPdf={handleDownloadPdf}
                    onExportWord={handleDownloadWord}
                    onExportExcel={handleDownloadExcel}
                    reportTitle={activeTelegramTitle}
                    buttonStyle={{
                      padding: '8px 4px',
                      borderRadius: 8,
                      fontSize: 11.5,
                      gap: 3,
                      whiteSpace: 'nowrap'
                    }}
                  />

                  <button
                    type="button"
                    onClick={() => {
                      if (isAllTab && showMobileCards) {
                        handleDownloadPdf();
                        return;
                      }
                      if (typeof onPrint === 'function') onPrint();
                      else window.print();
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 3,
                      background: '#0f172a',
                      border: 'none',
                      color: '#ffffff',
                      padding: '8px 4px',
                      borderRadius: 8,
                      whiteSpace: 'nowrap',
                      fontSize: 11.5,
                      fontWeight: 700,
                      fontFamily: 'inherit',
                      cursor: 'pointer',
                      width: '100%'
                    }}
                  >
                    <Printer size={13.5} />
                    <span>Print</span>
                  </button>
                </>
              )}
            </div>

            {canEdit && !isPaliTrack && effectiveSubTab === 'fee' && (
              <button
                type="button"
                onClick={handleToggleSyncFeeToSchool}
                title="ចុចដើម្បីភ្ជាប់ ឬដកចំណូលលក់ពាក្យប្រឡង ចូលក្នុងតារាង «ចំណូល-ចំណាយ» ប្រចាំថ្ងៃ"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 5,
                  background: isFeeSyncedToSchool ? '#ecfdf5' : '#f8fafc',
                  border: `1.5px solid ${isFeeSyncedToSchool ? '#10b981' : '#cbd5e1'}`,
                  color: isFeeSyncedToSchool ? '#047857' : '#475569',
                  padding: '6px 10px',
                  borderRadius: 8,
                  fontSize: 11.8,
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  cursor: 'pointer',
                  width: '100%'
                }}
              >
                <CheckCircle2 size={13.5} />
                <span>{isFeeSyncedToSchool ? '✓ ចូលសាលា (ប្រចាំថ្ងៃ)' : '+ ចូលសាលា (ប្រចាំថ្ងៃ)'}</span>
              </button>
            )}
          </div>
        ) : (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexWrap: 'wrap',
            gap: 14,
            marginTop: 11
          }}
        >
          {/* Left Editing Actions */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            {canEdit && isPaliTrack && (
              <>
                <button
                  type="button"
                  onClick={openAddPaliCandidate}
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
                  onClick={handleSortPaliCandidates}
                  title="តម្រៀបតាមអក្ខរក្រមខ្មែរ (ក→អ)"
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

            {canEdit && !isPaliTrack && isClassTab && (
              <>
                <button
                  type="button"
                  onClick={() => openAddCandidate(effectiveSubTab)}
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

            {canEdit && !isPaliTrack && effectiveSubTab === 'fee' && (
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

            {canEdit && !isPaliTrack && effectiveSubTab === 'fee' && (
              <button
                type="button"
                onClick={handleToggleSyncFeeToSchool}
                title="ចុចដើម្បីភ្ជាប់ ឬដកចំណូលលក់ពាក្យប្រឡង ចូលក្នុងតារាង «ចំណូល-ចំណាយ» ប្រចាំថ្ងៃ"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  background: isFeeSyncedToSchool ? '#ecfdf5' : '#f8fafc',
                  border: `1.5px solid ${isFeeSyncedToSchool ? '#10b981' : '#cbd5e1'}`,
                  color: isFeeSyncedToSchool ? '#047857' : '#475569',
                  padding: isMobile ? '7px 10px' : '7px 12px',
                  borderRadius: 8,
                  fontSize: 12.2,
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  cursor: 'pointer'
                }}
              >
                <CheckCircle2 size={14} />
                <span>{isFeeSyncedToSchool ? '✓ ចូលសាលា (ប្រចាំថ្ងៃ)' : '+ ចូលសាលា (ប្រចាំថ្ងៃ)'}</span>
              </button>
            )}

            {canEdit && (
              <button
                type="button"
                onClick={isPaliTrack ? openPaliMetaModal : openMetaModal}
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
                <span>ក្បាល/ហត្ថលេខា</span>
              </button>
            )}
          </div>

          {/* Right Export / Print Actions */}
          <div
            style={{
              display: 'flex',
              alignItems: 'stretch',
              justifyContent: 'center',
              gap: isMobile ? 5 : 0,
              flexWrap: isMobile ? 'wrap' : 'nowrap',
              borderRadius: isMobile ? 0 : 10,
              boxShadow: isMobile ? 'none' : '0 2px 6px rgba(15, 23, 42, 0.18)'
            }}
          >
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
                    borderRadius: isMobile ? 8 : '10px 0 0 10px',
                    whiteSpace: 'nowrap',
                    fontSize: 12.5,
                    fontWeight: 700,
                    fontFamily: 'inherit',
                    cursor: 'pointer'
                  }}
                >
                  <FileSpreadsheet size={15} />
                  <span>{isMobile ? 'Excel' : isPaliTrack ? 'Excel' : 'Excel (5 Sheets)'}</span>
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
                    borderRadius: isMobile ? 8 : '0',
                    whiteSpace: 'nowrap',
                    borderLeft: isMobile ? 'none' : '1px solid rgba(255,255,255,0.45)',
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
                    padding: isMobile ? '7px 10px' : '8px 13px',
                    borderRadius: isMobile ? 8 : canExportOffice ? '0' : '10px 0 0 10px',
                    whiteSpace: 'nowrap',
                    borderLeft: isMobile || !canExportOffice ? 'none' : '1px solid rgba(255,255,255,0.45)',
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
                  reportTitle={activeTelegramTitle}
                  buttonStyle={{
                    padding: isMobile ? '7px 10px' : '8px 12px',
                    borderRadius: isMobile ? 8 : 0,
                    whiteSpace: 'nowrap',
                    borderLeft: isMobile ? 'none' : '1px solid rgba(255,255,255,0.45)'
                  }}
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
                    padding: '8px 13px',
                    borderRadius: '0 10px 10px 0',
                    whiteSpace: 'nowrap',
                    borderLeft: '1px solid rgba(255,255,255,0.45)',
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
        )
        )}

        {isPaliTrack && (
          <div
            style={{
              marginTop: 10,
              padding: '6px 12px',
              borderRadius: 9,
              background: '#eef2ff',
              border: '1px solid #c7d2fe',
              color: '#3730a3',
              fontSize: isMobile ? 11.4 : 12.2,
              fontWeight: 700,
              textAlign: 'center'
            }}
          >
            🔗 ភ្ជាប់ស្វ័យប្រវត្តិពីទិន្នន័យសមណសិស្សបច្ចុប្បន្ន (សរុប {fmtNum(livePaliModel.rows.length)} អង្គ) — ពេលលុបសិស្សពី «បញ្ជីសិស្សមេ» នឹងបាត់ពីក្រដាសនេះស្វ័យប្រវត្តិ
          </div>
        )}

        {isDhammaTrack && (
          <>

        {/* Row 2: PC shows 4 tabs (ទាំងអស់ | ថ្នាក់ត្រី | ថ្នាក់ទោ | ថ្នាក់ឯក) + summary/fee in right bookmarks; Mobile shows 3 class pills (ត្រី | ទោ | ឯក) */}
        {(!isMobile || effectiveSubTab !== 'fee') && (
        <div
          style={
            isMobile
              ? {
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, 1fr)',
                  gap: 5,
                  marginTop: 9,
                  padding: '4px',
                  borderRadius: 11,
                  background: '#f1f5f9',
                  border: '1px solid #e2e8f0'
                }
              : {
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  flexWrap: 'wrap',
                  justifyContent: 'center',
                  marginTop: 12,
                  paddingTop: 11,
                  borderTop: '1px dashed #e2e8f0'
                }
          }
        >
          {(isMobile
            ? visibleSubTabs.filter((t) => t.id === 'tri' || t.id === 'tho' || t.id === 'ek')
            : visibleSubTabs
          ).map((tab) => {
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
                  justifyContent: 'center',
                  width: isMobile ? '100%' : undefined,
                  gap: isMobile ? 4 : 6,
                  padding: isMobile ? '6px 6px' : '8px 14px',
                  borderRadius: isMobile ? 8 : 10,
                  border: isMobile
                    ? (active ? '1px solid #4f46e5' : '1px solid transparent')
                    : `1.5px solid ${active ? '#4f46e5' : '#cbd5e1'}`,
                  background: active
                    ? 'linear-gradient(135deg, #4f46e5 0%, #3730a3 100%)'
                    : isMobile ? '#ffffff' : '#f8fafc',
                  color: active ? '#ffffff' : '#1e293b',
                  fontSize: isMobile ? 11.8 : 13,
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  whiteSpace: 'nowrap',
                  cursor: 'pointer',
                  boxShadow: active ? '0 2px 6px rgba(79, 70, 229, 0.25)' : 'none'
                }}
              >
                <span>{isMobile ? tab.shortLabel : tab.label}</span>
                <span
                  style={{
                    fontSize: isMobile ? 10.2 : 11,
                    fontWeight: 800,
                    padding: isMobile ? '0.5px 5.5px' : '1px 7px',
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
        )}

        {/* PC Quick Search & Edit Mode Hint Bar (never printed) */}
        {!isMobile && isClassTab && (
          <div
            style={{
              marginTop: 11,
              padding: '8px 11px',
              borderRadius: 10,
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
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

            <div style={{ fontSize: 12, color: '#475569', fontWeight: 600 }}>
              {`${activeClass?.label}៖ សរុប ${activeClass?.counts.totalText} (បព្វជិត ${activeClass?.counts.monkText} • ប្រុស ${activeClass?.counts.maleText} • ស្រី ${activeClass?.counts.femaleText})`}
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

      {/* Edit Mode Bar for Meta Header & Signatures (Dhamma / Pali) */}
      {canEdit && !isExportingPdf && metaModalOpen && metaDraft && (
        <ReportEditModeBar
          sections={EXAM_META_SECTIONS}
          activeSectionId={activeMetaSection}
          onSelectSection={setActiveMetaSection}
          onCloseEditMode={() => setMetaModalOpen(false)}
          isMobile={isMobile}
          savedToastText={toastMsg}
          theme="amber"
          supportsReorder={false}
          headerHeight={headerHeight}
          pcLayoutStyle={pcDockedLayout.isDocked ? pcDockedLayout.boxStyle : null}
          compact={pcDockedLayout.isDocked}
        />
      )}
      {canEdit && !isExportingPdf && paliMetaOpen && paliMetaDraft && (
        <ReportEditModeBar
          sections={PALI_META_SECTIONS}
          activeSectionId={activePaliMetaSection}
          onSelectSection={setActivePaliMetaSection}
          onCloseEditMode={() => setPaliMetaOpen(false)}
          isMobile={isMobile}
          savedToastText={toastMsg}
          theme="amber"
          supportsReorder={false}
          headerHeight={headerHeight}
          pcLayoutStyle={pcDockedLayout.isDocked ? pcDockedLayout.boxStyle : null}
          compact={pcDockedLayout.isDocked}
        />
      )}

      {/* ================================================================== */}
      {/* MAIN CONTENT: PALI TRACK vs MOBILE CARDS vs OFFICIAL A4            */}
      {/* ================================================================== */}
      <div
        className="admin-report-paper-shift"
        style={{
          paddingBottom: isMobile && isAnyDrawerOpen ? '52vh' : 0,
          ...(pcDockedLayout.isDocked ? pcDockedLayout.boxStyle : {})
        }}
      >
      {isScanTrack ? (
        <DhammaExamScanPanel
          queue={dhammaScanQueue}
          setQueue={setDhammaScanQueue}
          defaultClassKey={isClassTab ? effectiveSubTab : 'tri'}
          examClasses={examModel.classes}
          activeYear={activeYear}
          useKhmerNumerals={useKhmerNumerals}
          isMobile={isMobile}
          canEdit={canEdit}
          onCommitCandidates={handleCommitScannedDhammaCandidates}
          onJumpToClass={(clsKey) => {
            if (['tri', 'tho', 'ek'].includes(clsKey)) setActiveSubTab(clsKey);
            setExamTrack('dhamma');
          }}
        />
      ) : isPaliTrack ? (
        showMobileCards ? (
          <>
            <div className="no-print" style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
              {livePaliModel.rows.length === 0 ? (
                <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 14, padding: 24, textAlign: 'center', color: '#64748b', fontSize: 13 }}>
                  មិនទាន់មានបេក្ខជនប្រឡងសាលាបាលីរងសម្រាប់ឆ្នាំនេះនៅឡើយទេ
                </div>
              ) : (
                livePaliModel.rows.map((row) => (
                  <div
                    key={row.id}
                    style={{
                      background: '#ffffff',
                      border: '1px solid #e2e8f0',
                      borderRadius: 13,
                      padding: '10px 12px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 14, fontWeight: 800, color: '#0f172a' }}>
                        {row.noText}. {row.name}{' '}
                        <span style={{ fontSize: 11.5, fontWeight: 700, color: '#4338ca' }}>({row.gender})</span>
                      </div>
                      <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                        កំណើត៖ {row.dayText} {row.month} {row.yearText} • {row.commune}, {row.district}, {row.province}
                      </div>
                      <div style={{ fontSize: 11.5, color: '#475569', marginTop: 1 }}>{row.school}</div>
                    </div>
                    {canEdit && (
                      <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                        <button
                          type="button"
                          onClick={() => openEditPaliCandidate(row)}
                          style={{ border: '1px solid #c7d2fe', background: '#eef2ff', color: '#4338ca', borderRadius: 8, width: 32, height: 32, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
                          title="កែប្រែ"
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePaliCandidate(row)}
                          style={{ border: '1px solid #fecaca', background: '#fef2f2', color: '#dc2626', borderRadius: 8, width: 32, height: 32, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
                          title="លុប"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
            <div className="offscreen-print-container" aria-hidden="true">
              <PaliExamListDocument id="offscreen-pali-exam-list" paliModel={livePaliModel} canEdit={false} />
            </div>
          </>
        ) : (
          <A4SheetScaler orientation="portrait" desktopScale={1}>
            <PaliExamListDocument
              id="printable-pali-exam-list"
              paliModel={livePaliModel}
              canEdit={canEdit && !isExportingPdf}
              onEditRow={openEditPaliCandidate}
              onEditPaliRowField={handleInlineEditPaliRow}
              onDeleteRow={handleDeletePaliCandidate}
              onEditMeta={openPaliMetaModal}
            />
          </A4SheetScaler>
        )
      ) : showMobileCards ? (
        <>
          <ExamApplicationMobileCards
            examModel={liveExamModel}
            activeSubTab={effectiveSubTab}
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

          {/* Offscreen authentic A4 sheet(s) for Mobile Clean PDF Print / Download / Telegram (matches PC 1:1 including All 5-sheet tab) */}
          <div className="offscreen-print-container" aria-hidden="true">
            {isAllTab ? (
              <div
                id="offscreen-exam-application-document"
                data-multi-printable-docs="true"
                style={{ display: 'flex', flexDirection: 'column', gap: 0 }}
              >
                {ALL_EXAM_DOC_TABS.map((tabId) => (
                  <OfficialExamApplicationDocument
                    key={tabId}
                    id={`offscreen-exam-application-sheet-${tabId}`}
                    examModel={liveExamModel}
                    activeSubTab={tabId}
                    canEdit={false}
                    editMode={false}
                  />
                ))}
              </div>
            ) : (
              <OfficialExamApplicationDocument
                id="offscreen-exam-application-document"
                examModel={liveExamModel}
                activeSubTab={effectiveSubTab}
                canEdit={false}
                editMode={false}
              />
            )}
          </div>
        </>
      ) : isAllTab ? (
        <div
          id="printable-exam-application-document"
          data-multi-printable-docs="true"
          style={{ display: 'flex', flexDirection: 'column', gap: 18 }}
        >
          {ALL_EXAM_DOC_TABS.map((tabId, idx) => (
              <A4SheetScaler
                key={tabId}
                orientation={tabId === 'summary' ? 'landscape' : 'portrait'}
                desktopScale={1}
                rightOverlay={idx === 0 ? renderRightHangingBookmarks() : null}
              >
                <OfficialExamApplicationDocument
                  id={`printable-exam-application-sheet-${tabId}`}
                  examModel={liveExamModel}
                  activeSubTab={tabId}
                  canEdit={canEdit && !isExportingPdf}
                  editMode={false}
                  onClickCandidateRow={openEditCandidate}
                  onDeleteCandidateRow={handleDeleteCandidate}
                  onEditCandidateField={handleInlineEditField}
                  onClickFeeRow={() => openFeeModal()}
                  onEditFeeRow={handleInlineEditFeeRow}
                  onDeleteFeeRow={handleDeleteFeeRow}
                  onEditMeta={openMetaModal}
                />
              </A4SheetScaler>
            ))}
        </div>
      ) : (
        <A4SheetScaler
          orientation={effectiveSubTab === 'summary' ? 'landscape' : 'portrait'}
          desktopScale={1}
          rightOverlay={renderRightHangingBookmarks()}
        >
          <OfficialExamApplicationDocument
            id="printable-exam-application-document"
            examModel={liveExamModel}
            activeSubTab={effectiveSubTab}
            canEdit={canEdit && !isExportingPdf}
            editMode={false}
            onClickCandidateRow={openEditCandidate}
            onDeleteCandidateRow={handleDeleteCandidate}
            onEditCandidateField={handleInlineEditField}
            onClickFeeRow={() => openFeeModal()}
            onEditFeeRow={handleInlineEditFeeRow}
            onDeleteFeeRow={handleDeleteFeeRow}
            onEditMeta={openMetaModal}
          />
        </A4SheetScaler>
      )}
      </div>

      {/* ================================================================== */}
      {/* DOCKED DRAWER 1: ADD / EDIT CANDIDATE                              */}
      {/* ================================================================== */}
      {candModal && (
        <ReportSectionDrawer
          isOpen
          isMobile={isMobile}
          sections={[
            {
              id: 'cand',
              label: `${candModal.isNew ? 'បន្ថែមបេក្ខជនថ្មី' : 'កែប្រែព័ត៌មានបេក្ខជន'} (${EXAM_CLASS_META.find((c) => c.key === candModal.classKey)?.label || ''})`
            }
          ]}
          activeSectionId="cand"
          onSelectSection={() => {}}
          onSave={handleSaveCandidate}
          onCancel={() => setCandModal(null)}
          onDelete={!candModal.isNew ? () => handleDeleteCandidate(candModal.classKey, candModal.form) : null}
          deleteLabel="លុបឈ្មោះ"
          theme="sky"
          headerHeight={headerHeight}
          drawerWidthPx={pcDockedLayout.isDocked ? pcDockedLayout.drawerWidth : null}
        >
            {/* Optional quick pick from School Student Master */}
            {candModal.isNew && Array.isArray(studentMaster) && studentMaster.length > 0 && (
              <div style={{ marginBottom: 12, padding: '8px 10px', borderRadius: 10, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                <label style={{ ...fieldLabelStyle, color: '#4f46e5' }}>
                  ជ្រើសរើសរហ័សពីបញ្ជីសមណសិស្សសាលា (មិនបង្ខំ)
                </label>
                <MobileCustomSelect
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
                </MobileCustomSelect>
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
                <MobileCustomSelect
                  value={candModal.form.gender}
                  onChange={(e) =>
                    setCandModal((p) => ({ ...p, form: { ...p.form, gender: e.target.value } }))
                  }
                  style={fieldInputStyle}
                >
                  {EXAM_GENDERS.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </MobileCustomSelect>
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
                <MobileCustomSelect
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
                </MobileCustomSelect>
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
        </ReportSectionDrawer>
      )}

      {/* ================================================================== */}
      {/* DOCKED DRAWER 2: EDIT FEE INCOME TABLE                             */}
      {/* ================================================================== */}
      {feeModalOpen && (
        <ReportSectionDrawer
          isOpen
          isMobile={isMobile}
          sections={[{ id: 'fee', label: 'កែតារាងចំណូលពីការលក់ពាក្យប្រឡង' }]}
          activeSectionId="fee"
          onSelectSection={() => {}}
          onSave={handleSaveFeeDraft}
          onCancel={() => setFeeModalOpen(false)}
          theme="amber"
          headerHeight={headerHeight}
          drawerWidthPx={pcDockedLayout.isDocked ? pcDockedLayout.drawerWidth : null}
        >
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
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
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
        </ReportSectionDrawer>
      )}

      {/* ================================================================== */}
      {/* DOCKED DRAWER 3: EDIT HEADER & SIGNATURES (LIVE A4 PREVIEW)        */}
      {/* ================================================================== */}
      {metaModalOpen && metaDraft && (
        <ReportSectionDrawer
          isOpen
          isMobile={isMobile}
          sections={EXAM_META_SECTIONS}
          activeSectionId={activeMetaSection}
          onSelectSection={setActiveMetaSection}
          onSave={handleSaveMetaDraft}
          onCancel={() => setMetaModalOpen(false)}
          theme="amber"
          headerHeight={headerHeight}
          drawerWidthPx={pcDockedLayout.isDocked ? pcDockedLayout.drawerWidth : null}
        >
            {activeMetaSection === 'header' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                <div>
                  <label style={fieldLabelStyle}>ក្រសួង</label>
                  <input type="text" value={metaDraft.header.ministry || ''} onChange={(e) => setMetaDraft((p) => ({ ...p, header: { ...p.header, ministry: e.target.value } }))} style={fieldInputStyle} />
                </div>
                <div>
                  <label style={fieldLabelStyle}>មន្ទីរ</label>
                  <input type="text" value={metaDraft.header.department || ''} onChange={(e) => setMetaDraft((p) => ({ ...p, header: { ...p.header, department: e.target.value } }))} style={fieldInputStyle} />
                </div>
                <div>
                  <label style={fieldLabelStyle}>ខេត្ត/រាជធានី (ក្បាលខាងឆ្វេង)</label>
                  <input type="text" value={metaDraft.header.provinceLine || ''} onChange={(e) => setMetaDraft((p) => ({ ...p, header: { ...p.header, provinceLine: e.target.value } }))} style={fieldInputStyle} />
                </div>
                <div>
                  <label style={fieldLabelStyle}>ក្រុង/ស្រុក (លើតារាង)</label>
                  <input type="text" value={metaDraft.header.districtLabel || ''} onChange={(e) => setMetaDraft((p) => ({ ...p, header: { ...p.header, districtLabel: e.target.value } }))} style={fieldInputStyle} />
                </div>
                <div>
                  <label style={fieldLabelStyle}>ចំណងជើងបញ្ជីបេក្ខជន</label>
                  <input type="text" value={metaDraft.header.docTitle || ''} onChange={(e) => setMetaDraft((p) => ({ ...p, header: { ...p.header, docTitle: e.target.value } }))} style={fieldInputStyle} />
                </div>
                <div>
                  <label style={fieldLabelStyle}>បន្ទាត់ឆ្នាំសិក្សា</label>
                  <input type="text" value={metaDraft.header.academicYearLine || ''} onChange={(e) => setMetaDraft((p) => ({ ...p, header: { ...p.header, academicYearLine: e.target.value } }))} style={fieldInputStyle} />
                </div>
              </div>
            )}
            {activeMetaSection === 'signatures' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ fontSize: 13, fontWeight: 800, color: '#3730a3' }}>ហត្ថលេខាខាងឆ្វេង (អ្នកឯកភាព)</div>
                <div>
                  <label style={fieldLabelStyle}>ឃ្លាឯកភាព</label>
                  <input type="text" value={metaDraft.signatures.approverSeenLine || ''} onChange={(e) => setMetaDraft((p) => ({ ...p, signatures: { ...p.signatures, approverSeenLine: e.target.value } }))} style={fieldInputStyle} />
                </div>
                <div>
                  <label style={fieldLabelStyle}>ថ្ងៃចន្ទគតិ (ឆ្វេង)</label>
                  <input type="text" value={metaDraft.signatures.approverLunarDate || ''} onChange={(e) => setMetaDraft((p) => ({ ...p, signatures: { ...p.signatures, approverLunarDate: e.target.value } }))} style={fieldInputStyle} />
                </div>
                <div>
                  <label style={fieldLabelStyle}>ថ្ងៃសុរិយគតិ (ឆ្វេង)</label>
                  <input type="text" value={metaDraft.signatures.approverSolarDate || ''} onChange={(e) => setMetaDraft((p) => ({ ...p, signatures: { ...p.signatures, approverSolarDate: e.target.value } }))} style={fieldInputStyle} />
                </div>
                <div>
                  <label style={fieldLabelStyle}>តួនាទី (ឆ្វេង)</label>
                  <input type="text" value={metaDraft.signatures.approverTitle || ''} onChange={(e) => setMetaDraft((p) => ({ ...p, signatures: { ...p.signatures, approverTitle: e.target.value } }))} style={fieldInputStyle} />
                </div>
                <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: 10, fontSize: 13, fontWeight: 800, color: '#3730a3' }}>ហត្ថលេខាខាងស្ដាំ (អ្នកធ្វើតារាង)</div>
                <div>
                  <label style={fieldLabelStyle}>ថ្ងៃចន្ទគតិ (ស្ដាំ)</label>
                  <input type="text" value={metaDraft.signatures.preparerLunarDate || ''} onChange={(e) => setMetaDraft((p) => ({ ...p, signatures: { ...p.signatures, preparerLunarDate: e.target.value } }))} style={fieldInputStyle} />
                </div>
                <div>
                  <label style={fieldLabelStyle}>ថ្ងៃសុរិយគតិ (ស្ដាំ)</label>
                  <input type="text" value={metaDraft.signatures.preparerSolarDate || ''} onChange={(e) => setMetaDraft((p) => ({ ...p, signatures: { ...p.signatures, preparerSolarDate: e.target.value } }))} style={fieldInputStyle} />
                </div>
                <div>
                  <label style={fieldLabelStyle}>តួនាទី (ស្ដាំ)</label>
                  <input type="text" value={metaDraft.signatures.preparerTitle || ''} onChange={(e) => setMetaDraft((p) => ({ ...p, signatures: { ...p.signatures, preparerTitle: e.target.value } }))} style={fieldInputStyle} />
                </div>
              </div>
            )}
        </ReportSectionDrawer>
      )}

      {/* ================================================================== */}
      {/* DOCKED DRAWER 4: PALI CANDIDATE ADD / EDIT                         */}
      {/* ================================================================== */}
      {paliCandModal && (
        <ReportSectionDrawer
          isOpen
          isMobile={isMobile}
          sections={[{ id: 'pali_cand', label: paliCandModal.isNew ? 'បន្ថែមបេក្ខជនបាលីរង' : 'កែប្រែបេក្ខជនបាលីរង' }]}
          activeSectionId="pali_cand"
          onSelectSection={() => {}}
          onSave={handleSavePaliCandidate}
          onCancel={() => setPaliCandModal(null)}
          onDelete={!paliCandModal.isNew ? () => handleDeletePaliCandidate(paliCandModal.form) : null}
          theme="sky"
          headerHeight={headerHeight}
          drawerWidthPx={pcDockedLayout.isDocked ? pcDockedLayout.drawerWidth : null}
        >
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 9 }}>
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={fieldLabelStyle}>គោត្តនាម-នាម *</label>
                <input
                  type="text"
                  value={paliCandModal.form.name}
                  onChange={(e) => setPaliCandModal((p) => ({ ...p, form: { ...p.form, name: e.target.value } }))}
                  style={fieldInputStyle}
                />
              </div>
              <div>
                <label style={fieldLabelStyle}>ភេទ</label>
                <MobileCustomSelect
                  value={paliCandModal.form.gender}
                  onChange={(e) => setPaliCandModal((p) => ({ ...p, form: { ...p.form, gender: e.target.value } }))}
                  style={fieldInputStyle}
                >
                  {EXAM_GENDERS.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </MobileCustomSelect>
              </div>
              <div>
                <label style={fieldLabelStyle}>ថ្ងៃកំណើត</label>
                <input
                  type="text"
                  value={paliCandModal.form.day}
                  onChange={(e) => setPaliCandModal((p) => ({ ...p, form: { ...p.form, day: e.target.value } }))}
                  style={fieldInputStyle}
                />
              </div>
              <div>
                <label style={fieldLabelStyle}>ខែកំណើត</label>
                <MobileCustomSelect
                  value={paliCandModal.form.month}
                  onChange={(e) => setPaliCandModal((p) => ({ ...p, form: { ...p.form, month: e.target.value } }))}
                  style={fieldInputStyle}
                >
                  <option value="">—</option>
                  {EXAM_MONTH_OPTIONS.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </MobileCustomSelect>
              </div>
              <div>
                <label style={fieldLabelStyle}>ឆ្នាំកំណើត</label>
                <input
                  type="text"
                  value={paliCandModal.form.year}
                  onChange={(e) => setPaliCandModal((p) => ({ ...p, form: { ...p.form, year: e.target.value } }))}
                  style={fieldInputStyle}
                />
              </div>
              <div>
                <label style={fieldLabelStyle}>ឃុំ/សង្កាត់</label>
                <input
                  type="text"
                  value={paliCandModal.form.commune}
                  onChange={(e) => setPaliCandModal((p) => ({ ...p, form: { ...p.form, commune: e.target.value } }))}
                  style={fieldInputStyle}
                />
              </div>
              <div>
                <label style={fieldLabelStyle}>ស្រុក/ក្រុង</label>
                <input
                  type="text"
                  value={paliCandModal.form.district}
                  onChange={(e) => setPaliCandModal((p) => ({ ...p, form: { ...p.form, district: e.target.value } }))}
                  style={fieldInputStyle}
                />
              </div>
              <div>
                <label style={fieldLabelStyle}>ខេត្ត</label>
                <input
                  type="text"
                  value={paliCandModal.form.province}
                  onChange={(e) => setPaliCandModal((p) => ({ ...p, form: { ...p.form, province: e.target.value } }))}
                  style={fieldInputStyle}
                />
              </div>
              <div>
                <label style={fieldLabelStyle}>គ្រឹស្ថានសិក្សា</label>
                <input
                  type="text"
                  value={paliCandModal.form.school}
                  onChange={(e) => setPaliCandModal((p) => ({ ...p, form: { ...p.form, school: e.target.value } }))}
                  style={fieldInputStyle}
                />
              </div>
            </div>
        </ReportSectionDrawer>
      )}

      {/* ================================================================== */}
      {/* DOCKED DRAWER 5: PALI HEADER & SIGNATURES (LIVE A4 PREVIEW)        */}
      {/* ================================================================== */}
      {paliMetaOpen && paliMetaDraft && (
        <ReportSectionDrawer
          isOpen
          isMobile={isMobile}
          sections={PALI_META_SECTIONS}
          activeSectionId={activePaliMetaSection}
          onSelectSection={setActivePaliMetaSection}
          onSave={handleSavePaliMeta}
          onCancel={() => setPaliMetaOpen(false)}
          theme="amber"
          headerHeight={headerHeight}
          drawerWidthPx={pcDockedLayout.isDocked ? pcDockedLayout.drawerWidth : null}
        >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
              {(activePaliMetaSection === 'header'
                ? [
                    ['header', 'ministry', 'ក្រសួង'],
                    ['header', 'department', 'មន្ទីរ'],
                    ['header', 'provinceLine', 'ខេត្ត'],
                    ['header', 'docTitle', 'ចំណងជើងបញ្ជី'],
                    ['header', 'academicYearLine', 'ឆ្នាំសិក្សា'],
                    ['header', 'districtLabel', 'ក្រុង/ស្រុក']
                  ]
                : [
                    ['signatures', 'approverSeenLine', 'ពាក្យឯកភាព (ឆ្វេង)'],
                    ['signatures', 'approverLunarDate', 'ថ្ងៃចន្ទគតិ (ឆ្វេង)'],
                    ['signatures', 'approverSolarDate', 'ថ្ងៃសុរិយគតិ (ឆ្វេង)'],
                    ['signatures', 'approverTitle', 'តួនាទីអ្នកឯកភាព (ឆ្វេង)'],
                    ['signatures', 'preparerLunarDate', 'ថ្ងៃចន្ទគតិ (ស្ដាំ)'],
                    ['signatures', 'preparerSolarDate', 'ថ្ងៃសុរិយគតិ (ស្ដាំ)'],
                    ['signatures', 'preparerTitle', 'តួនាទីអ្នកធ្វើតារាង (ស្ដាំ)']
                  ]
              ).map(([section, key, label]) => (
                <div key={`${section}-${key}`}>
                  <label style={fieldLabelStyle}>{label}</label>
                  <input
                    type="text"
                    value={paliMetaDraft[section][key] || ''}
                    onChange={(e) =>
                      setPaliMetaDraft((prev) => ({
                        ...prev,
                        [section]: { ...prev[section], [key]: e.target.value }
                      }))
                    }
                    style={fieldInputStyle}
                  />
                </div>
              ))}
            </div>
        </ReportSectionDrawer>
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
