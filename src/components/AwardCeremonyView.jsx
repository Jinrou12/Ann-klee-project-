import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Award,
  FileText,
  FileSpreadsheet,
  Edit3,
  BookOpen,
  DollarSign,
  RotateCcw,
  Sparkles,
  Clock
} from 'lucide-react';
import OfficialWelcomeSpeechDocument from './OfficialWelcomeSpeechDocument';
import KhmerRoyalDivider from './KhmerRoyalDivider';
import A4SheetScaler from './A4SheetScaler';
import TelegramSendMenu from './TelegramSendMenu';
import ReportEditableZone from './ReportEditableZone';
import ReportSectionDrawer, { ReportEditModeBar } from './ReportSectionDrawer';
import HangingBulletEditor from './HangingBulletEditor';
import KhmerRichTextarea from './KhmerRichTextarea';
import KhmerInlineFormatted from './KhmerInlineFormatted';
import {
  buildWelcomeSpeechModel,
  WELCOME_SPEECH_SECTION_LABELS
} from '../utils/welcomeSpeechBuilder';
import { exportElementToPdf } from '../utils/pdfExporter';
import { exportWelcomeSpeechToWord } from '../utils/wordExporter';
import { exportWelcomeSpeechToExcel } from '../utils/excelExporter';
import { toKhmerDigits } from '../utils/khmerNumerals';

const WELCOME_EDIT_SECTIONS = [
  { id: 'welcome_header', label: WELCOME_SPEECH_SECTION_LABELS.welcome_header },
  { id: 'welcome_salutations', label: WELCOME_SPEECH_SECTION_LABELS.welcome_salutations },
  { id: 'welcome_background', label: WELCOME_SPEECH_SECTION_LABELS.welcome_background },
  { id: 'welcome_stats_staff', label: WELCOME_SPEECH_SECTION_LABELS.welcome_stats_staff },
  { id: 'welcome_stats_students', label: WELCOME_SPEECH_SECTION_LABELS.welcome_stats_students },
  { id: 'welcome_conclusion', label: WELCOME_SPEECH_SECTION_LABELS.welcome_conclusion },
  { id: 'welcome_signature', label: WELCOME_SPEECH_SECTION_LABELS.welcome_signature }
];

function preserveLineSpaces(str = '') {
  return String(str ?? '')
    .replace(/\u200B/g, '')
    .replace(/\t/g, '    ')
    .replace(/ +$/, '');
}

function formatLinesWithBullet(items = [], bullet = '-') {
  return (items || [])
    .map((s) => preserveLineSpaces(s).replace(/^[>➢❖•▪◦-]+ ?/, ''))
    .filter((s) => s.trim().length > 0)
    .map((s) => `${bullet} ${s}`)
    .join('\n');
}

function parseBulletLines(rawText = '') {
  return String(rawText || '')
    .replace(/\u200B/g, '')
    .split(/\r?\n/)
    .map((s) => preserveLineSpaces(s).replace(/^[>➢❖•▪◦-]+ ?/, ''))
    .filter((s) => s.trim().length > 0);
}

function parseParagraphsPreserveBlanks(rawText = '') {
  const lines = String(rawText || '')
    .replace(/\u200B/g, '')
    .split(/\r?\n/)
    .map(preserveLineSpaces);
  while (lines.length > 0 && !lines[0].trim()) lines.shift();
  while (lines.length > 0 && !lines[lines.length - 1].trim()) lines.pop();
  return lines;
}

const inputStyle = {
  width: '100%',
  padding: '8px 10px',
  borderRadius: 8,
  border: '1px solid #cbd5e1',
  fontSize: 13.5,
  fontFamily: "'Khmer OS Siemreap', 'Battambang', sans-serif",
  color: '#0f172a',
  background: '#ffffff',
  boxSizing: 'border-box'
};

const labelStyle = {
  display: 'block',
  fontSize: 12.5,
  fontWeight: 700,
  color: '#334155',
  marginBottom: 5
};

function WelcomeSectionEditorContent({
  sectionId,
  draft,
  setDraft,
  welcomeModel
}) {
  if (!draft) return null;

  if (sectionId === 'welcome_header') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div>
          <label style={labelStyle}>លេខលិខិត (លេខ ........ ព.ប.ហ.ណ)</label>
          <input
            type="text"
            value={draft.docNumber}
            onChange={(e) => setDraft((prev) => ({ ...prev, docNumber: e.target.value }))}
            style={inputStyle}
          />
        </div>
        <div>
          <label style={labelStyle}>ចំណងជើងកណ្ដាល (ឧ. របាយការណ៍ស្វាគមន៍)</label>
          <input
            type="text"
            value={draft.welcomeTitle}
            onChange={(e) => setDraft((prev) => ({ ...prev, welcomeTitle: e.target.value }))}
            style={inputStyle}
          />
        </div>
      </div>
    );
  }

  if (sectionId === 'welcome_salutations') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div>
          <label style={labelStyle}>បន្ទាត់គារវកិច្ចស្វាគមន៍ (សញ្ញាព្រួញ ➢ • ១ បន្ទាត់ = ១ ចំណុច)</label>
          <HangingBulletEditor
            rows={10}
            maxHeight={460}
            bullet="➢"
            value={draft.salutationLinesText}
            onChange={(nextVal) => setDraft((prev) => ({ ...prev, salutationLinesText: nextVal }))}
          />
        </div>
      </div>
    );
  }

  if (sectionId === 'welcome_background') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div>
          <label style={labelStyle}>I. សាវតារ (ចុច Enter ចុះកថាខណ្ឌ • ចុច Space ឬ Tab ដើម្បីចូលបន្ទាត់)</label>
          <KhmerRichTextarea
            rows={12}
            value={draft.backgroundText}
            onChange={(nextVal) => setDraft((prev) => ({ ...prev, backgroundText: nextVal }))}
            tabSpaces="          "
          />
        </div>
      </div>
    );
  }

  if (sectionId === 'welcome_stats_staff') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
          <label style={{ ...labelStyle, marginBottom: 0 }}>
            ក. គណៈគ្រប់គ្រង មន្ត្រី និងគណៈគ្រូ (ចំនួនបច្ចុប្បន្ន)
          </label>
          <button
            type="button"
            onClick={() =>
              setDraft((prev) => ({
                ...prev,
                staffStatLinesText: formatLinesWithBullet(welcomeModel?.autoStaffLines || [], '-')
              }))
            }
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              padding: '4px 10px',
              borderRadius: 6,
              border: '1px solid #bae6fd',
              background: '#f0f9ff',
              color: '#0369a1',
              fontSize: 11.5,
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            <RotateCcw size={12} />
            <span>ទាញសង្ខេបចំនួនបច្ចុប្បន្ន (១–២ បន្ទាត់)</span>
          </button>
        </div>
        <HangingBulletEditor
          rows={5}
          maxHeight={340}
          bullet="-"
          value={draft.staffStatLinesText}
          onChange={(nextVal) => setDraft((prev) => ({ ...prev, staffStatLinesText: nextVal }))}
        />
      </div>
    );
  }

  if (sectionId === 'welcome_stats_students') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div>
          <label style={labelStyle}>
            ខ. សមណសិស្សសរុបទាំងអស់ (ទាំងឆ្នាំចាស់ និងឆ្នាំថ្មី)
          </label>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
            <button
              type="button"
              onClick={() =>
                setDraft((prev) => ({
                  ...prev,
                  studentStatLinesText: formatLinesWithBullet(welcomeModel?.autoStudentSummaryLines || [], '-')
                }))
              }
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                padding: '5px 10px',
                borderRadius: 6,
                border: '1px solid #fcd34d',
                background: '#fffbeb',
                color: '#b45309',
                fontSize: 11.5,
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              <Sparkles size={12} />
              <span>សង្ខេបសរុបឆ្នាំចាស់ + ឆ្នាំថ្មី (១–២ បន្ទាត់)</span>
            </button>
            <button
              type="button"
              onClick={() =>
                setDraft((prev) => ({
                  ...prev,
                  studentStatLinesText: formatLinesWithBullet(welcomeModel?.autoStudentYearlyLines || [], '-')
                }))
              }
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                padding: '5px 10px',
                borderRadius: 6,
                border: '1px solid #bae6fd',
                background: '#f0f9ff',
                color: '#0369a1',
                fontSize: 11.5,
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              <BookOpen size={12} />
              <span>លម្អិតគ្រប់ឆ្នាំសិក្សា (ទាំង ១៦ ឆ្នាំ)</span>
            </button>
          </div>
          <HangingBulletEditor
            rows={6}
            maxHeight={420}
            bullet="-"
            value={draft.studentStatLinesText}
            onChange={(nextVal) => setDraft((prev) => ({ ...prev, studentStatLinesText: nextVal }))}
          />
        </div>
      </div>
    );
  }

  if (sectionId === 'welcome_conclusion') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div>
          <label style={labelStyle}>III. សេចក្ដីបញ្ចប់ (ចុច Enter ចុះកថាខណ្ឌ • ចុច Space ឬ Tab ដើម្បីចូលបន្ទាត់)</label>
          <KhmerRichTextarea
            rows={8}
            value={draft.conclusionText}
            onChange={(nextVal) => setDraft((prev) => ({ ...prev, conclusionText: nextVal }))}
            tabSpaces="        "
          />
        </div>
        <div>
          <label style={labelStyle}>ឃ្លាបញ្ចប់ទី ១</label>
          <KhmerRichTextarea
            rows={2}
            value={draft.closingLine1}
            onChange={(nextVal) => setDraft((prev) => ({ ...prev, closingLine1: nextVal }))}
            tabSpaces="        "
          />
        </div>
        <div>
          <label style={labelStyle}>ឃ្លាបញ្ចប់ទី ២</label>
          <KhmerRichTextarea
            rows={2}
            value={draft.closingLine2}
            onChange={(nextVal) => setDraft((prev) => ({ ...prev, closingLine2: nextVal }))}
            tabSpaces="        "
          />
        </div>
      </div>
    );
  }

  if (sectionId === 'welcome_signature') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div>
          <label style={labelStyle}>កាលបរិច្ឆេទចន្ទគតិ</label>
          <input
            type="text"
            value={draft.lunarDateLine}
            onChange={(e) => setDraft((prev) => ({ ...prev, lunarDateLine: e.target.value }))}
            style={inputStyle}
          />
        </div>
        <div>
          <label style={labelStyle}>កាលបរិច្ឆេទសុរិយគតិ</label>
          <input
            type="text"
            value={draft.solarDateLine}
            onChange={(e) => setDraft((prev) => ({ ...prev, solarDateLine: e.target.value }))}
            style={inputStyle}
          />
        </div>
        <div>
          <label style={labelStyle}>តួនាទីអ្នកចុះហត្ថលេខា (ឧ. ព្រះនាយក)</label>
          <input
            type="text"
            value={draft.signerTitle}
            onChange={(e) => setDraft((prev) => ({ ...prev, signerTitle: e.target.value }))}
            style={inputStyle}
          />
        </div>
      </div>
    );
  }

  return null;
}

export default function AwardCeremonyView({
  currentMonthKey = '2026-07',
  activeYear = '2026',
  adminReports = {},
  studentMaster = [],
  allFinance = {},
  metadata = {},
  useKhmerNumerals = true,
  isMobile = false,
  mobilePreviewA4 = false,
  canEdit = true,
  canDownloadPdf = true,
  canExportOffice = true,
  onUpdateAdminReport,
  onResetSynthesizedReport
}) {
  // 3 Papers inside [ចែកបណ្ណសរសើរ]:
  // 1. 'welcome' -> [កិច្ចស្វាគមន៍]
  // 2. 'report'  -> [របាយការណ៍]
  // 3. 'finance' -> [ចំណូលចំណាយចែកបណ្ណសរសើរ]
  const [activeDocTab, setActiveDocTab] = useState('welcome');
  const [isEditing, setIsEditing] = useState(false);
  const [activeEditSection, setActiveEditSection] = useState(null);
  const [editDraft, setEditDraft] = useState(null);
  const [baselineDraftJson, setBaselineDraftJson] = useState('');
  const [savedToastText, setSavedToastText] = useState('');
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [headerHeight, setHeaderHeight] = useState(() => (isMobile ? 68 : 76));
  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window !== 'undefined' ? (document.documentElement?.clientWidth || window.innerWidth) : 1440
  );
  const [pcPaperHeight, setPcPaperHeight] = useState(0);

  const editModeBarRef = useRef(null);
  const pcPaperContentRef = useRef(null);
  const savedToastTimerRef = useRef(null);

  const fmtNum = (n) => (useKhmerNumerals !== false ? toKhmerDigits(n) : String(n));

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

  const showSavedToast = (msg = 'បានរក្សាទុក!') => {
    setSavedToastText(msg);
    if (savedToastTimerRef.current) clearTimeout(savedToastTimerRef.current);
    savedToastTimerRef.current = setTimeout(() => setSavedToastText(''), 2600);
  };

  useEffect(
    () => () => {
      if (savedToastTimerRef.current) clearTimeout(savedToastTimerRef.current);
    },
    []
  );

  const welcomeModel = useMemo(
    () =>
      buildWelcomeSpeechModel({
        year: activeYear,
        monthKey: currentMonthKey,
        adminReports,
        studentMaster,
        allFinance,
        useKhmerNumerals
      }),
    [activeYear, currentMonthKey, adminReports, studentMaster, allFinance, useKhmerNumerals]
  );

  const makeDraftFromModel = useCallback((m) => ({
    docNumber: m.docNumber || '......................',
    welcomeTitle: m.welcomeTitle ?? 'របាយការណ៍ស្វាគមន៍',
    salutationLinesText: formatLinesWithBullet(m.salutationLines, '➢'),
    backgroundText: (m.backgroundParagraphs || []).join('\n'),
    staffStatLinesText: formatLinesWithBullet(m.staffStatLines, '-'),
    studentStatLinesText: formatLinesWithBullet(m.studentStatLines, '-'),
    conclusionText: (m.conclusionParagraphs || []).join('\n'),
    closingLine1: m.closingLine1 || '',
    closingLine2: m.closingLine2 || '',
    lunarDateLine: m.lunarDateLine || '',
    solarDateLine: m.solarDateLine || '',
    signerTitle: m.signerTitle || 'ព្រះនាយក'
  }), []);

  const serializeDraftToStorage = useCallback(
    (d) => ({
      ...(welcomeModel.rawSaved || {}),
      id: `admin-${welcomeModel.storageKey}`,
      explicitIndentMode: true,
      compactStatsV2: true,
      docNumber: String(d.docNumber || '').trim() || '......................',
      welcomeTitle: String(d.welcomeTitle ?? '').trim() || 'របាយការណ៍ស្វាគមន៍',
      salutationLines: parseBulletLines(d.salutationLinesText),
      backgroundParagraphs: parseParagraphsPreserveBlanks(d.backgroundText),
      staffStatLines: parseBulletLines(d.staffStatLinesText),
      studentStatLines: parseBulletLines(d.studentStatLinesText),
      conclusionParagraphs: parseParagraphsPreserveBlanks(d.conclusionText),
      closingLine1: parseParagraphsPreserveBlanks(d.closingLine1).join('\n'),
      closingLine2: parseParagraphsPreserveBlanks(d.closingLine2).join('\n'),
      lunarDateLine: String(d.lunarDateLine || '').trim(),
      solarDateLine: String(d.solarDateLine || '').trim(),
      signerTitle: String(d.signerTitle || 'ព្រះនាយក').trim()
    }),
    [welcomeModel]
  );

  // Live preview model reflecting unsaved draft edits while Edit Mode is open
  const liveWelcomeModel = useMemo(() => {
    if (!isEditing || !editDraft) return welcomeModel;
    const draftPayload = serializeDraftToStorage(editDraft);
    return buildWelcomeSpeechModel({
      year: activeYear,
      monthKey: currentMonthKey,
      adminReports: {
        ...(adminReports || {}),
        [welcomeModel.storageKey]: draftPayload
      },
      studentMaster,
      allFinance,
      useKhmerNumerals
    });
  }, [
    isEditing,
    editDraft,
    welcomeModel,
    serializeDraftToStorage,
    activeYear,
    currentMonthKey,
    adminReports,
    studentMaster,
    allFinance,
    useKhmerNumerals
  ]);

  const hasUnsavedChanges = useMemo(() => {
    if (!isEditing || !editDraft || !baselineDraftJson) return false;
    return JSON.stringify(editDraft) !== baselineDraftJson;
  }, [isEditing, editDraft, baselineDraftJson]);

  const handleOpenEditor = (initialSection = null) => {
    const fresh = makeDraftFromModel(welcomeModel);
    setEditDraft(fresh);
    setBaselineDraftJson(JSON.stringify(fresh));
    setIsEditing(true);
    setActiveEditSection(initialSection);
  };

  const handleCloseEditMode = (force = false) => {
    if (!force && hasUnsavedChanges && activeEditSection) {
      const ok =
        typeof window === 'undefined' ||
        window.confirm('បងមានការកែប្រែមិនទាន់បានរក្សាទុក។ តើបងពិតជាចង់បិទ Edit Mode ដោយមិនរក្សាទុកមែនទេ?');
      if (!ok) return;
    }
    setIsEditing(false);
    setActiveEditSection(null);
    setEditDraft(null);
    setBaselineDraftJson('');
  };

  const handleSelectEditSectionStable = useCallback(
    (sectionId) => {
      if (!canEdit || !sectionId) return;
      if (!isEditing || !editDraft) {
        const fresh = makeDraftFromModel(welcomeModel);
        setEditDraft(fresh);
        setBaselineDraftJson(JSON.stringify(fresh));
        setIsEditing(true);
      }
      setActiveEditSection(sectionId);
    },
    [canEdit, isEditing, editDraft, makeDraftFromModel, welcomeModel]
  );

  // Header-aware smart auto-scroll when opening/switching focused editor sections (PC & Mobile /mp)
  useEffect(() => {
    if (!isEditing || !activeEditSection || typeof document === 'undefined' || typeof window === 'undefined') {
      return undefined;
    }
    const timer = setTimeout(() => {
      const containerSelector =
        !isMobile || mobilePreviewA4
          ? `.admin-a4-page-sheet [data-edit-section="${activeEditSection}"]`
          : `.admin-mobile-cards-list [data-edit-section="${activeEditSection}"]`;
      const targetEl = document.querySelector(containerSelector);
      if (!targetEl) return;
      const editBarH = editModeBarRef.current?.getBoundingClientRect().height || 0;
      const stickyTopOffset = Math.round(headerHeight + editBarH + (isMobile ? 12 : 16));
      const rect = targetEl.getBoundingClientRect();
      const vh = window.innerHeight || 800;

      if (isMobile) {
        const desiredTop = Math.max(0, window.scrollY + rect.top - stickyTopOffset);
        window.scrollTo({ top: desiredTop, behavior: 'smooth' });
      } else {
        const isTopHidden = rect.top < stickyTopOffset;
        const isBelowFold = rect.top > vh - 120;
        if (isTopHidden || isBelowFold) {
          const availH = Math.max(200, vh - stickyTopOffset);
          const pad = rect.height < availH * 0.72 ? Math.round((availH - rect.height) * 0.22) : 0;
          const desiredTop = Math.max(0, window.scrollY + rect.top - stickyTopOffset - pad);
          window.scrollTo({ top: desiredTop, behavior: 'smooth' });
        }
      }
    }, 70);
    return () => clearTimeout(timer);
  }, [activeEditSection, isEditing, isMobile, mobilePreviewA4, headerHeight]);

  const handleSaveEditor = () => {
    if (!editDraft || !onUpdateAdminReport) return;
    const payload = serializeDraftToStorage(editDraft);
    onUpdateAdminReport(welcomeModel.storageKey, payload);
    setBaselineDraftJson(JSON.stringify(editDraft));
    showSavedToast('បានរក្សាទុកកិច្ចស្វាគមន៍!');
  };

  const handleCancelActiveDrawer = () => {
    if (baselineDraftJson) {
      try {
        setEditDraft(JSON.parse(baselineDraftJson));
      } catch {
        setEditDraft(makeDraftFromModel(welcomeModel));
      }
    }
    setActiveEditSection(null);
  };

  const handleResetWelcomeToAuto = () => {
    if (
      typeof window !== 'undefined' &&
      !window.confirm('តើបងពិតជាចង់ស្ដារទិន្នន័យកិច្ចស្វាគមន៍ត្រឡប់ទៅទិន្នន័យស្វ័យប្រវត្តិដើមវិញមែនទេ? (Ctrl+Z ត្រឡប់ក្រោយបាន)')
    ) {
      return;
    }
    if (onResetSynthesizedReport) {
      onResetSynthesizedReport(welcomeModel.storageKey);
    }
    setIsEditing(false);
    setActiveEditSection(null);
    setEditDraft(null);
    setBaselineDraftJson('');
    showSavedToast('បានស្ដារទិន្នន័យស្វ័យប្រវត្តិដើមវិញ!');
  };

  // Viewport-aware PC Docked Side-by-Side Layout (exact parity with AdminReportView)
  const pcDockedLayout = useMemo(() => {
    if (isMobile || !canEdit || !isEditing || !activeEditSection || isExportingPdf) {
      return { isDocked: false, drawerWidth: 0, boxStyle: null, paperFitScale: 1 };
    }
    const drawerWidth = Math.round(Math.min(440, Math.max(350, viewportWidth * 0.31)));
    const containerW = Math.min(Math.max(320, viewportWidth - 40), 1160);
    const containerLeft = Math.max(20, (viewportWidth - containerW) / 2);
    const availLeftPane = Math.max(320, viewportWidth - drawerWidth);
    const availBoxW = Math.max(320, availLeftPane - 32);
    const targetBoxW = Math.min(containerW, availBoxW);
    const targetLeftInViewport = Math.max(16, Math.round((availLeftPane - targetBoxW) / 2));
    const shiftLeft = Math.round(targetLeftInViewport - containerLeft);

    const innerPaperW = Math.max(300, targetBoxW - 32);
    const paperFitScale = innerPaperW < 794 ? Math.max(0.55, innerPaperW / 794) : 1;

    return {
      isDocked: true,
      drawerWidth,
      boxStyle: {
        width: targetBoxW,
        maxWidth: targetBoxW,
        marginLeft: shiftLeft
      },
      paperFitScale
    };
  }, [isMobile, canEdit, isEditing, activeEditSection, viewportWidth, isExportingPdf]);

  useEffect(() => {
    if (isMobile || !pcPaperContentRef.current) return undefined;
    const el = pcPaperContentRef.current;
    const syncPaperH = () => {
      const h = el.offsetHeight;
      if (h > 100) setPcPaperHeight(h);
    };
    syncPaperH();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(syncPaperH);
      ro.observe(el);
      return () => ro.disconnect();
    }
    return undefined;
  }, [isMobile, liveWelcomeModel, activeDocTab]);

  const handleDownloadPdf = async () => {
    if (activeDocTab !== 'welcome') return;
    setIsExportingPdf(true);
    try {
      const targetId = isMobile
        ? '#printable-welcome-speech-mobile-hidden'
        : '#printable-welcome-speech-document';
      await exportElementToPdf(targetId, `${liveWelcomeModel.shortFileNameTag}.pdf`);
    } catch (err) {
      alert('មានបញ្ហាក្នុងការទាញយក PDF: ' + (err?.message || err));
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownloadWord = async () => {
    if (activeDocTab !== 'welcome') return;
    try {
      await exportWelcomeSpeechToWord(liveWelcomeModel);
    } catch (err) {
      alert('មានបញ្ហាក្នុងការទាញយក Word: ' + (err?.message || err));
    }
  };

  const handleDownloadExcel = async () => {
    if (activeDocTab !== 'welcome') return;
    try {
      await exportWelcomeSpeechToExcel(liveWelcomeModel, metadata);
    } catch (err) {
      alert('មានបញ្ហាក្នុងការទាញយក Excel: ' + (err?.message || err));
    }
  };

  const ceremonyTabs = [
    {
      id: 'welcome',
      label: 'កិច្ចស្វាគមន៍',
      mobileLines: ['កិច្ចស្វាគមន៍'],
      sub: 'សាវតារ & ស្ថិតិគ្រូ-សមណសិស្ស',
      Icon: BookOpen
    },
    {
      id: 'report',
      label: 'របាយការណ៍',
      mobileLines: ['របាយការណ៍'],
      sub: 'របាយការណ៍ចែកបណ្ណសរសើរ',
      Icon: FileText
    },
    {
      id: 'finance',
      label: 'ចំណូលចំណាយចែកបណ្ណសរសើរ',
      mobileLines: ['ចំណូល-ចំណាយ', 'ចែកបណ្ណសរសើរ'],
      sub: 'តារាងថវិកាពិធីចែកបណ្ណសរសើរ',
      Icon: DollarSign
    }
  ];

  const renderPendingTemplatePlaceholder = (tabTitle) => (
    <div
      style={{
        maxWidth: 794,
        margin: '0 auto',
        background: '#ffffff',
        border: '1.5px dashed #cbd5e1',
        borderRadius: 16,
        padding: isMobile ? '32px 18px' : '56px 36px',
        textAlign: 'center',
        boxShadow: '0 4px 16px rgba(15, 23, 42, 0.05)'
      }}
    >
      <div
        style={{
          width: 56,
          height: 56,
          borderRadius: '50%',
          background: '#fef3c7',
          border: '1px solid #fcd34d',
          color: '#b45309',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: 14
        }}
      >
        <Clock size={26} />
      </div>
      <div
        style={{
          fontFamily: "'Khmer OS Muol Light', 'Moul', serif",
          fontSize: isMobile ? 16 : 18,
          color: '#002060',
          marginBottom: 8
        }}
      >
        ក្រដាស «{tabTitle}»
      </div>
      <div
        style={{
          fontSize: isMobile ? 13.5 : 14.5,
          color: '#475569',
          maxWidth: 520,
          margin: '0 auto',
          lineHeight: 1.75
        }}
      >
        ក្រដាសនេះត្រូវបានរៀបចំរួចរាល់ក្នុងប្រព័ន្ធ ប៉ុន្តែ<strong>មិនទាន់មានទម្រង់ច្បាស់លាស់នៅឡើយទេ</strong>។
        នៅពេលបងមានទម្រង់លម្អិត យើងអាចដាក់បញ្ចូលទម្រង់ក្រដាស A4 និងតារាងស្វ័យប្រវត្តិភ្លាមៗ។
      </div>
    </div>
  );

  return (
    <div className="award-ceremony-workspace" style={{ paddingBottom: isMobile ? 90 : 32 }}>
      {/* ================================================================== */}
      {/* TOP CONTROL BAR: 3 Paper Buttons ([កិច្ចស្វាគមន៍] [របាយការណ៍] [ចំណូលចំណាយចែកបណ្ណសរសើរ]) */}
      {/* ================================================================== */}
      <div
        className="no-print"
        style={{
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: 14,
          padding: isMobile ? '12px' : '16px 20px',
          marginBottom: 16,
          boxShadow: '0 2px 8px rgba(15, 23, 42, 0.05)'
        }}
      >
        {/* Header Badge */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 8,
            marginBottom: isMobile ? 10 : 12
          }}
        >
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <span
              style={{
                width: 30,
                height: 30,
                borderRadius: 8,
                background: 'linear-gradient(135deg, #fef3c7 0%, #fde68a 100%)',
                border: '1px solid #f59e0b',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#b45309'
              }}
            >
              <Award size={17} strokeWidth={2.4} />
            </span>
            <div>
              <div style={{ fontSize: isMobile ? 13.5 : 15, fontWeight: 800, color: '#0f172a' }}>
                កម្មវិធីចែកបណ្ណសរសើរ (ឆ្នាំសិក្សា {fmtNum(activeYear)})
              </div>
              <div style={{ fontSize: isMobile ? 11 : 12, color: '#64748b', fontWeight: 600 }}>
                ជ្រើសរើសក្រដាសឯកសារទាំង ៣ ខាងក្រោម
              </div>
            </div>
          </div>
        </div>

        {/* Row 1: 3 Paper Selector Buttons */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: isMobile ? '1fr 0.92fr 1.28fr' : 'repeat(3, 1fr)',
            gap: isMobile ? 5 : 10,
            marginBottom: activeDocTab === 'welcome' ? (isMobile ? 10 : 14) : 0
          }}
        >
          {ceremonyTabs.map((tab) => {
            const active = activeDocTab === tab.id;
            const IconComp = tab.Icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveDocTab(tab.id);
                  handleCloseEditMode(true);
                }}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: isMobile ? 3 : 2,
                  padding: isMobile ? '8px 4px' : '10px 12px',
                  borderRadius: isMobile ? 9 : 10,
                  border: active ? '2px solid #b45309' : '1px solid #cbd5e1',
                  background: active
                    ? 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)'
                    : '#f8fafc',
                  color: active ? '#78350f' : '#334155',
                  cursor: 'pointer',
                  transition: 'all 0.18s ease',
                  boxShadow: active ? '0 2px 6px rgba(180, 83, 9, 0.15)' : 'none',
                  minWidth: 0,
                  overflow: 'hidden'
                }}
              >
                {isMobile ? (
                  <>
                    <IconComp size={14} style={{ flexShrink: 0 }} />
                    <span
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        fontSize: 11,
                        fontWeight: 800,
                        lineHeight: 1.28,
                        textAlign: 'center',
                        maxWidth: '100%',
                        overflowWrap: 'anywhere'
                      }}
                    >
                      {(tab.mobileLines || [tab.label]).map((ln, idx) => (
                        <span key={idx}>{ln}</span>
                      ))}
                    </span>
                  </>
                ) : (
                  <>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                        fontSize: 13.5,
                        fontWeight: 800,
                        lineHeight: 1.3,
                        textAlign: 'center'
                      }}
                    >
                      <IconComp size={15} style={{ flexShrink: 0 }} />
                      <span>{tab.label}</span>
                    </span>
                    <span
                      style={{
                        fontSize: 11,
                        color: active ? '#b45309' : '#64748b',
                        fontWeight: 600,
                        lineHeight: 1.25
                      }}
                    >
                      {tab.sub}
                    </span>
                  </>
                )}
              </button>
            );
          })}
        </div>

        {/* Row 2: Action Buttons for [កិច្ចស្វាគមន៍] */}
        {activeDocTab === 'welcome' &&
          (isMobile ? (
            (canEdit || canDownloadPdf) && (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns:
                    canEdit && canDownloadPdf
                      ? 'repeat(3, 1fr)'
                      : canDownloadPdf
                        ? 'repeat(2, 1fr)'
                        : '1fr',
                  gap: 6
                }}
              >
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => (isEditing ? handleCloseEditMode() : handleOpenEditor())}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 5,
                      background: isEditing ? '#b45309' : '#f1f5f9',
                      border: isEditing ? '1px solid #92400e' : '1px solid #cbd5e1',
                      color: isEditing ? '#ffffff' : '#1e293b',
                      padding: '9px 6px',
                      borderRadius: 8,
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer',
                      width: '100%',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    <Edit3 size={14} />
                    <span>{isEditing ? 'បិទ Edit Mode' : 'កែប្រែអត្ថបទ'}</span>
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
                        gap: 5,
                        background: 'linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)',
                        border: 'none',
                        color: '#ffffff',
                        padding: '9px 6px',
                        borderRadius: 8,
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: isExportingPdf ? 'wait' : 'pointer',
                        boxShadow: '0 2px 6px rgba(185, 28, 28, 0.28)',
                        width: '100%',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      <FileText size={14} />
                      <span>{isExportingPdf ? 'កំពុងផលិត...' : 'Download PDF'}</span>
                    </button>

                    <TelegramSendMenu
                      compact
                      fullWidth
                      onExportPdf={handleDownloadPdf}
                      onExportWord={handleDownloadWord}
                      onExportExcel={handleDownloadExcel}
                      reportTitle={`កិច្ចស្វាគមន៍ ចែកបណ្ណសរសើរ (ឆ្នាំ${liveWelcomeModel.yearKhmer})`}
                      buttonStyle={{ padding: '9px 6px', fontSize: 12 }}
                    />
                  </>
                )}
              </div>
            )
          ) : (
            (canEdit || canExportOffice || canDownloadPdf) && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 8
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => (isEditing ? handleCloseEditMode() : handleOpenEditor())}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        background: isEditing ? '#b45309' : '#f1f5f9',
                        border: isEditing ? '1px solid #92400e' : '1px solid #cbd5e1',
                        color: isEditing ? '#ffffff' : '#1e293b',
                        padding: '8px 14px',
                        borderRadius: 8,
                        fontSize: 13,
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      <Edit3 size={15} />
                      <span>{isEditing ? 'បិទ Edit Mode' : 'របៀបកែប្រែ (Edit Mode)'}</span>
                    </button>
                  )}

                  {canEdit && welcomeModel.hasCustomOverride && (
                    <button
                      type="button"
                      onClick={handleResetWelcomeToAuto}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        background: '#fffbeb',
                        border: '1px solid #fcd34d',
                        color: '#b45309',
                        padding: '8px 12px',
                        borderRadius: 8,
                        fontSize: 12.5,
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      <RotateCcw size={14} />
                      <span>ស្ដារទិន្នន័យស្វ័យប្រវត្តិដើមវិញ</span>
                    </button>
                  )}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  {canExportOffice && (
                    <>
                      <button
                        type="button"
                        onClick={handleDownloadExcel}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          background: '#15803d',
                          border: 'none',
                          color: '#ffffff',
                          padding: '8px 14px',
                          borderRadius: 8,
                          fontSize: 13,
                          fontWeight: 700,
                          cursor: 'pointer',
                          boxShadow: '0 2px 5px rgba(21, 128, 61, 0.22)'
                        }}
                      >
                        <FileSpreadsheet size={16} />
                        <span>Export Excel</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleDownloadWord}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          background: '#1d4ed8',
                          border: 'none',
                          color: '#ffffff',
                          padding: '8px 14px',
                          borderRadius: 8,
                          fontSize: 13,
                          fontWeight: 700,
                          cursor: 'pointer',
                          boxShadow: '0 2px 5px rgba(29, 78, 216, 0.22)'
                        }}
                      >
                        <FileText size={16} />
                        <span>Download Word</span>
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
                          gap: 6,
                          background: 'linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)',
                          border: 'none',
                          color: '#ffffff',
                          padding: '8px 15px',
                          borderRadius: 8,
                          fontSize: 13,
                          fontWeight: 700,
                          cursor: isExportingPdf ? 'wait' : 'pointer',
                          boxShadow: '0 2px 6px rgba(185, 28, 28, 0.28)'
                        }}
                      >
                        <FileText size={15} />
                        <span>{isExportingPdf ? 'កំពុងផលិត PDF...' : 'Download PDF'}</span>
                      </button>

                      <TelegramSendMenu
                        onExportPdf={handleDownloadPdf}
                        onExportWord={handleDownloadWord}
                        onExportExcel={handleDownloadExcel}
                        reportTitle={`កិច្ចស្វាគមន៍ ចែកបណ្ណសរសើរ (ឆ្នាំ${liveWelcomeModel.yearKhmer})`}
                        buttonStyle={{ padding: '8px 14px', borderRadius: 8 }}
                      />
                    </>
                  )}
                </div>
              </div>
            )
          ))}
      </div>

      {/* ================================================================== */}
      {/* EDIT MODE BAR & DRAWER FOR [កិច្ចស្វាគមន៍]                           */}
      {/* ================================================================== */}
      {activeDocTab === 'welcome' && canEdit && isEditing && (
        <>
          <ReportEditModeBar
            barRef={editModeBarRef}
            sections={WELCOME_EDIT_SECTIONS}
            activeSectionId={activeEditSection}
            onSelectSection={handleSelectEditSectionStable}
            onCloseEditMode={() => handleCloseEditMode(false)}
            onResetOverride={welcomeModel.hasCustomOverride ? handleResetWelcomeToAuto : null}
            resetLabel={isMobile ? 'ស្ដារដើម' : 'ស្ដារទិន្នន័យស្វ័យប្រវត្តិដើមវិញ'}
            isMobile={isMobile}
            savedToastText={savedToastText}
            theme="amber"
            supportsReorder={false}
            headerHeight={headerHeight}
            pcLayoutStyle={pcDockedLayout.isDocked ? pcDockedLayout.boxStyle : null}
            compact={pcDockedLayout.isDocked}
          />

          <ReportSectionDrawer
            isOpen={Boolean(activeEditSection)}
            isMobile={isMobile}
            sections={WELCOME_EDIT_SECTIONS}
            activeSectionId={activeEditSection}
            onSelectSection={handleSelectEditSectionStable}
            onSave={handleSaveEditor}
            onCancel={handleCancelActiveDrawer}
            theme="amber"
            headerHeight={headerHeight}
            drawerWidthPx={pcDockedLayout.isDocked ? pcDockedLayout.drawerWidth : null}
            hasUnsavedChanges={hasUnsavedChanges}
          >
            <WelcomeSectionEditorContent
              sectionId={activeEditSection}
              draft={editDraft}
              setDraft={setEditDraft}
              welcomeModel={liveWelcomeModel}
            />
          </ReportSectionDrawer>
        </>
      )}

      {/* ================================================================== */}
      {/* DOCUMENT BODY RENDERER (PC & Mobile /mp)                           */}
      {/* ================================================================== */}
      {activeDocTab === 'report' ? (
        renderPendingTemplatePlaceholder('របាយការណ៍ (ពិធីចែកបណ្ណសរសើរ)')
      ) : activeDocTab === 'finance' ? (
        renderPendingTemplatePlaceholder('ចំណូលចំណាយចែកបណ្ណសរសើរ')
      ) : !isMobile ? (
        <div
          className="paper-sheet-wrapper admin-report-paper-shift"
          style={{
            position: 'relative',
            display: 'flex',
            justifyContent: 'center',
            overflowX: 'visible',
            boxSizing: 'border-box',
            ...(pcDockedLayout.isDocked ? pcDockedLayout.boxStyle : {})
          }}
        >
          <div
            style={
              pcDockedLayout.paperFitScale < 0.999
                ? {
                    width: Math.round(794 * pcDockedLayout.paperFitScale),
                    height: pcPaperHeight ? Math.ceil(pcPaperHeight * pcDockedLayout.paperFitScale) : undefined,
                    margin: '0 auto',
                    position: 'relative',
                    overflow: 'visible'
                  }
                : { margin: '0 auto' }
            }
          >
            <div
              ref={pcPaperContentRef}
              style={
                pcDockedLayout.paperFitScale < 0.999
                  ? {
                      width: 794,
                      transform: `scale(${pcDockedLayout.paperFitScale})`,
                      transformOrigin: 'top left'
                    }
                  : undefined
              }
            >
              <OfficialWelcomeSpeechDocument
                id="printable-welcome-speech-document"
                welcomeModel={liveWelcomeModel}
                editMode={canEdit && isEditing && !isExportingPdf}
                canEdit={canEdit && !isExportingPdf}
                activeEditSection={activeEditSection}
                onSelectEditSection={handleSelectEditSectionStable}
                isMobile={false}
              />
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Hidden offscreen full-size A4 sheet (794px) on Mobile for 100% WYSIWYG PDF Export (Rule 11) */}
          <div
            aria-hidden="true"
            style={{
              position: 'fixed',
              top: 0,
              left: -9999,
              width: 794,
              pointerEvents: 'none',
              zIndex: -1
            }}
          >
            <OfficialWelcomeSpeechDocument
              id="printable-welcome-speech-mobile-hidden"
              welcomeModel={liveWelcomeModel}
              useKhmerNumerals={useKhmerNumerals}
              editMode={false}
              canEdit={false}
            />
          </div>

          {mobilePreviewA4 ? (
            <A4SheetScaler>
              <OfficialWelcomeSpeechDocument
                id="printable-welcome-speech-mobile-preview"
                welcomeModel={liveWelcomeModel}
                editMode={canEdit && isEditing && !isExportingPdf}
                canEdit={canEdit && !isExportingPdf}
                activeEditSection={activeEditSection}
                onSelectEditSection={handleSelectEditSectionStable}
                isMobile
              />
            </A4SheetScaler>
          ) : (
            /* Mobile Card View (📱) for [កិច្ចស្វាគមន៍] — Protected with ReportEditableZone (Double-tap or Edit Mode) */
            <div className="admin-mobile-cards-list" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {/* Card 1: Official Header & > Salutations */}
              <div
                style={{
                  background: '#ffffff',
                  border: '1px solid #e2e8f0',
                  borderRadius: 14,
                  padding: '14px 14px',
                  boxShadow: '0 2px 6px rgba(15, 23, 42, 0.04)'
                }}
              >
                <ReportEditableZone
                  editMode={canEdit && isEditing}
                  canEdit={canEdit}
                  sectionId="welcome_header"
                  label={WELCOME_SPEECH_SECTION_LABELS.welcome_header}
                  activeSectionId={activeEditSection}
                  onSelectSection={handleSelectEditSectionStable}
                  isMobile
                >
                  <div style={{ marginBottom: 12, textAlign: 'center' }}>
                    <div
                      style={{
                        fontFamily: "'Khmer OS Muol Light', 'Moul', serif",
                        color: '#002060',
                        lineHeight: 1.5,
                        marginBottom: 2
                      }}
                    >
                      <div style={{ fontSize: 13 }}>ព្រះរាជាណាចក្រកម្ពុជា</div>
                      <div style={{ fontSize: 11.2 }}>
                        ជាតិ{'\u00A0\u00A0'}សាសនា{'\u00A0\u00A0'}ព្រះមហាក្សត្រ
                      </div>
                      <KhmerRoyalDivider width={92} height={6} color="#002060" />
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'flex-start',
                        paddingLeft: 14,
                        marginTop: -8,
                        marginBottom: 6
                      }}
                    >
                      <img
                        src="/logo.png?v=nobg1"
                        alt="Logo"
                        style={{
                          width: 38,
                          height: 38,
                          objectFit: 'contain',
                          display: 'block'
                        }}
                      />
                    </div>
                    <div
                      style={{
                        fontFamily: "'Khmer OS Muol Light', 'Moul', serif",
                        fontSize: 12.5,
                        color: '#002060',
                        marginBottom: 6
                      }}
                    >
                      មន្ទីរធម្មការ និងសាសនាខេត្តកំពង់ចាម
                    </div>
                    <div
                      style={{
                        fontFamily: "'Khmer OS Muol Light', 'Moul', serif",
                        fontSize: 12,
                        color: '#002060',
                        marginBottom: 6
                      }}
                    >
                      សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម
                    </div>
                    <div
                      style={{
                        fontSize: 12.5,
                        color: '#475569',
                        marginBottom: 12
                      }}
                    >
                      លេខ {liveWelcomeModel.docNumber || '......................'}ព.ប.ហ.ណ
                    </div>
                    <div
                      style={{
                        fontFamily: "'Khmer OS Muol Light', 'Moul', serif",
                        fontSize: 15,
                        color: '#002060'
                      }}
                    >
                      {liveWelcomeModel.welcomeTitle || 'របាយការណ៍ស្វាគមន៍'}
                    </div>
                  </div>
                </ReportEditableZone>

                <ReportEditableZone
                  editMode={canEdit && isEditing}
                  canEdit={canEdit}
                  sectionId="welcome_salutations"
                  label={WELCOME_SPEECH_SECTION_LABELS.welcome_salutations}
                  activeSectionId={activeEditSection}
                  onSelectSection={handleSelectEditSectionStable}
                  isMobile
                >
                  <div style={{ paddingTop: 8, borderTop: '1px dashed #e2e8f0' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {(liveWelcomeModel.salutationLines || []).map((line, idx) => (
                        <div
                          key={idx}
                          style={{
                            display: 'flex',
                            alignItems: 'baseline',
                            gap: 7,
                            fontSize: 13.5,
                            lineHeight: 1.7,
                            color: '#1e293b'
                          }}
                        >
                          <svg
                            width="13"
                            height="13"
                            viewBox="0 0 16 16"
                            aria-hidden="true"
                            style={{ display: 'inline-block', verticalAlign: '-2px', flexShrink: 0 }}
                          >
                            <polygon points="1,2 15,8 4.6,8" fill="#ffffff" stroke="#000000" strokeWidth="1.05" strokeLinejoin="miter" />
                            <polygon points="4.6,8 15,8 1,14" fill="#000000" stroke="#000000" strokeWidth="1.05" strokeLinejoin="miter" />
                          </svg>
                          <KhmerInlineFormatted text={line} highlightMonasticTitles />
                        </div>
                      ))}
                    </div>
                  </div>
                </ReportEditableZone>
              </div>

              {/* Card 2: I. សាវតារ */}
              <ReportEditableZone
                editMode={canEdit && isEditing}
                canEdit={canEdit}
                sectionId="welcome_background"
                label={WELCOME_SPEECH_SECTION_LABELS.welcome_background}
                activeSectionId={activeEditSection}
                onSelectSection={handleSelectEditSectionStable}
                isMobile
              >
                <div
                  style={{
                    background: '#ffffff',
                    border: '1px solid #e2e8f0',
                    borderRadius: 14,
                    padding: '14px 14px',
                    boxShadow: '0 2px 6px rgba(15, 23, 42, 0.04)'
                  }}
                >
                  <div
                    style={{
                      fontFamily: "'Khmer OS Muol Light', 'Moul', serif",
                      fontSize: 14,
                      color: '#002060',
                      marginBottom: 8
                    }}
                  >
                    I. សាវតារ
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13.5, lineHeight: 1.75, color: '#1e293b' }}>
                    {(liveWelcomeModel.backgroundParagraphs || []).map((p, idx) =>
                      p && p.trim() ? (
                        <KhmerInlineFormatted key={idx} as="p" text={p} style={{ margin: 0 }} />
                      ) : (
                        <div key={idx} aria-hidden="true" style={{ height: 14 }} />
                      )
                    )}
                  </div>
                </div>
              </ReportEditableZone>

              {/* Card 3: II. ស្ថិតិ គណៈគ្រប់គ្រង គ្រូ និងសមណសិស្ស */}
              <div
                style={{
                  background: '#ffffff',
                  border: '1px solid #e2e8f0',
                  borderRadius: 14,
                  padding: '14px 14px',
                  boxShadow: '0 2px 6px rgba(15, 23, 42, 0.04)'
                }}
              >
                <div
                  style={{
                    fontFamily: "'Khmer OS Muol Light', 'Moul', serif",
                    fontSize: 14,
                    color: '#002060',
                    marginBottom: 10
                  }}
                >
                  II. ស្ថិតិ គណៈគ្រប់គ្រង គ្រូ និងសមណសិស្ស
                </div>

                <ReportEditableZone
                  editMode={canEdit && isEditing}
                  canEdit={canEdit}
                  sectionId="welcome_stats_staff"
                  label={WELCOME_SPEECH_SECTION_LABELS.welcome_stats_staff}
                  activeSectionId={activeEditSection}
                  onSelectSection={handleSelectEditSectionStable}
                  isMobile
                >
                  <div
                    style={{
                      padding: '8px 10px',
                      borderRadius: 10,
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      marginBottom: 10
                    }}
                  >
                    {(liveWelcomeModel.staffStatLines || []).length === 1 ? (
                      <div style={{ display: 'flex', gap: 6, fontSize: 13.2, lineHeight: 1.68, color: '#1e293b' }}>
                        <strong style={{ color: '#0f172a', flexShrink: 0 }}>ក.</strong>
                        <KhmerInlineFormatted text={liveWelcomeModel.staffStatLines[0]} />
                      </div>
                    ) : (
                      <>
                        <div style={{ fontWeight: 800, fontSize: 13.5, color: '#0f172a', marginBottom: 6 }}>
                          ក. គណៈគ្រប់គ្រង មន្ត្រី និងគណៈគ្រូ (បច្ចុប្បន្ន)
                        </div>
                        {(liveWelcomeModel.staffStatLines || []).map((line, idx) => (
                          <div key={idx} style={{ display: 'flex', gap: 6, fontSize: 13.2, lineHeight: 1.68, color: '#1e293b' }}>
                            <span>-</span>
                            <KhmerInlineFormatted text={line} />
                          </div>
                        ))}
                      </>
                    )}
                  </div>
                </ReportEditableZone>

                <ReportEditableZone
                  editMode={canEdit && isEditing}
                  canEdit={canEdit}
                  sectionId="welcome_stats_students"
                  label={WELCOME_SPEECH_SECTION_LABELS.welcome_stats_students}
                  activeSectionId={activeEditSection}
                  onSelectSection={handleSelectEditSectionStable}
                  isMobile
                >
                  <div
                    style={{
                      padding: '8px 10px',
                      borderRadius: 10,
                      background: '#fffbeb',
                      border: '1px solid #fde68a'
                    }}
                  >
                    {(liveWelcomeModel.studentStatLines || []).length === 1 ? (
                      <div style={{ display: 'flex', gap: 6, fontSize: 13.2, lineHeight: 1.68, color: '#1e293b' }}>
                        <strong style={{ color: '#92400e', flexShrink: 0 }}>ខ.</strong>
                        <KhmerInlineFormatted text={liveWelcomeModel.studentStatLines[0]} />
                      </div>
                    ) : (
                      <>
                        <div style={{ fontWeight: 800, fontSize: 13.5, color: '#92400e', marginBottom: 6 }}>
                          ខ. សមណសិស្ស (ទិន្នន័យទាំងឆ្នាំចាស់ និងឆ្នាំថ្មី)
                        </div>
                        {(liveWelcomeModel.studentStatLines || []).map((line, idx) => (
                          <div key={idx} style={{ display: 'flex', gap: 6, fontSize: 13.2, lineHeight: 1.68, color: '#1e293b' }}>
                            <span>-</span>
                            <KhmerInlineFormatted text={line} />
                          </div>
                        ))}
                      </>
                    )}
                  </div>
                </ReportEditableZone>
              </div>

              {/* Card 4: III. សេចក្ដីបញ្ចប់ & ហត្ថលេខា */}
              <div
                style={{
                  background: '#ffffff',
                  border: '1px solid #e2e8f0',
                  borderRadius: 14,
                  padding: '14px 14px',
                  boxShadow: '0 2px 6px rgba(15, 23, 42, 0.04)'
                }}
              >
                <ReportEditableZone
                  editMode={canEdit && isEditing}
                  canEdit={canEdit}
                  sectionId="welcome_conclusion"
                  label={WELCOME_SPEECH_SECTION_LABELS.welcome_conclusion}
                  activeSectionId={activeEditSection}
                  onSelectSection={handleSelectEditSectionStable}
                  isMobile
                >
                  <div>
                    <div
                      style={{
                        fontFamily: "'Khmer OS Muol Light', 'Moul', serif",
                        fontSize: 14,
                        color: '#002060',
                        marginBottom: 8
                      }}
                    >
                      III. សេចក្ដីបញ្ចប់
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13.5, lineHeight: 1.75, color: '#1e293b' }}>
                      {(liveWelcomeModel.conclusionParagraphs || []).map((p, idx) =>
                        p && p.trim() ? (
                          <KhmerInlineFormatted key={idx} as="p" text={p} style={{ margin: 0 }} />
                        ) : (
                          <div key={idx} aria-hidden="true" style={{ height: 14 }} />
                        )
                      )}
                      {liveWelcomeModel.closingLine1 && liveWelcomeModel.closingLine1.trim() && (
                        <KhmerInlineFormatted as="p" text={liveWelcomeModel.closingLine1} highlightMonasticTitles style={{ margin: 0 }} />
                      )}
                      {liveWelcomeModel.closingLine2 && liveWelcomeModel.closingLine2.trim() && (
                        <KhmerInlineFormatted as="p" text={liveWelcomeModel.closingLine2} highlightMonasticTitles style={{ margin: 0 }} />
                      )}
                    </div>
                  </div>
                </ReportEditableZone>

                <ReportEditableZone
                  editMode={canEdit && isEditing}
                  canEdit={canEdit}
                  sectionId="welcome_signature"
                  label={WELCOME_SPEECH_SECTION_LABELS.welcome_signature}
                  activeSectionId={activeEditSection}
                  onSelectSection={handleSelectEditSectionStable}
                  isMobile
                >
                  <div
                    style={{
                      marginTop: 12,
                      paddingTop: 10,
                      borderTop: '1px dashed #cbd5e1',
                      textAlign: 'right',
                      fontSize: 13,
                      color: '#334155',
                      lineHeight: 1.65
                    }}
                  >
                    <div>{liveWelcomeModel.lunarDateLine}</div>
                    <div>{liveWelcomeModel.solarDateLine}</div>
                    <div
                      style={{
                        fontFamily: "'Khmer OS Muol Light', 'Moul', serif",
                        color: '#002060',
                        marginTop: 4
                      }}
                    >
                      {liveWelcomeModel.signerTitle}
                    </div>
                  </div>
                </ReportEditableZone>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

