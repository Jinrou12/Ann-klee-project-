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
  Printer
} from 'lucide-react';
import OfficialWelcomeSpeechDocument, {
  ThreeDArrowBullet,
  WingdingsCheckBullet,
  FourDiamondBullet
} from './OfficialWelcomeSpeechDocument';
import OfficialAwardReportDocument from './OfficialAwardReportDocument';
import OfficialAwardFinanceDocument from './OfficialAwardFinanceDocument';
import {
  AwardReportEditorContent,
  AwardFinanceEditorContent
} from './AwardCeremonyEditors';
import {
  AwardReportMobileCards,
  AwardFinanceMobileCards
} from './AwardCeremonyMobileCards';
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
  WELCOME_SPEECH_SECTION_LABELS,
  parseStatRowColumns
} from '../utils/welcomeSpeechBuilder';
import {
  buildAwardReportModel,
  buildAwardFinanceModel,
  AWARD_REPORT_SECTION_LABELS,
  AWARD_FINANCE_SECTION_LABELS
} from '../utils/awardCeremonyBuilder';
import { exportElementToPdf } from '../utils/pdfExporter';
import {
  exportWelcomeSpeechToWord,
  exportAwardReportToWord,
  exportAwardFinanceToWord
} from '../utils/wordExporter';
import {
  exportWelcomeSpeechToExcel,
  exportAwardReportToExcel,
  exportAwardFinanceToExcel
} from '../utils/excelExporter';
import { toKhmerDigits, parseKhmerNumber, normalizeCurrency } from '../utils/khmerNumerals';
import { KHMER_SOLAR_MONTHS } from '../utils/khmerCalendar';

const WELCOME_EDIT_SECTIONS = [
  { id: 'welcome_header', label: WELCOME_SPEECH_SECTION_LABELS.welcome_header },
  { id: 'welcome_salutations', label: WELCOME_SPEECH_SECTION_LABELS.welcome_salutations },
  { id: 'welcome_background', label: WELCOME_SPEECH_SECTION_LABELS.welcome_background },
  { id: 'welcome_stats_staff', label: WELCOME_SPEECH_SECTION_LABELS.welcome_stats_staff },
  { id: 'welcome_stats_students', label: WELCOME_SPEECH_SECTION_LABELS.welcome_stats_students },
  { id: 'welcome_achievements', label: WELCOME_SPEECH_SECTION_LABELS.welcome_achievements },
  { id: 'welcome_conclusion', label: WELCOME_SPEECH_SECTION_LABELS.welcome_conclusion }
];

const REPORT_EDIT_SECTIONS = [
  { id: 'report_header', label: AWARD_REPORT_SECTION_LABELS.report_header },
  { id: 'report_staff', label: AWARD_REPORT_SECTION_LABELS.report_staff },
  { id: 'report_winners', label: AWARD_REPORT_SECTION_LABELS.report_winners },
  { id: 'report_non_winners', label: AWARD_REPORT_SECTION_LABELS.report_non_winners },
  { id: 'report_signatures', label: AWARD_REPORT_SECTION_LABELS.report_signatures }
];

const FINANCE_EDIT_SECTIONS = [
  { id: 'finance_header', label: AWARD_FINANCE_SECTION_LABELS.finance_header },
  { id: 'finance_income', label: AWARD_FINANCE_SECTION_LABELS.finance_income },
  { id: 'finance_expense', label: AWARD_FINANCE_SECTION_LABELS.finance_expense },
  { id: 'finance_signatures', label: AWARD_FINANCE_SECTION_LABELS.finance_signatures }
];

function preserveLineSpaces(str = '') {
  return String(str ?? '')
    .replace(/\u200B/g, '')
    .replace(/\t/g, '    ')
    .replace(/ +$/, '');
}

function formatLinesWithBullet(items = [], bullet = '✓') {
  return (items || [])
    .map((s) => preserveLineSpaces(s).replace(/^[>➢•▪◦✓✔-]+ ?/, ''))
    .filter((s) => s.trim().length > 0)
    .map((s) => (/^❖/.test(s.trim()) ? s.trim() : `${bullet} ${s}`))
    .join('\n');
}

function parseBulletLines(rawText = '') {
  return String(rawText || '')
    .replace(/\u200B/g, '')
    .split(/\r?\n/)
    .map((s) => preserveLineSpaces(s).replace(/^[>➢•▪◦✓✔-]+ ?/, ''))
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
          <label style={labelStyle}>ចំណងជើងកណ្ដាល (ឧ. របាយការណ៍ស្វាគមន៍)</label>
          <input
            type="text"
            value={draft.welcomeTitle}
            onChange={(e) => setDraft((prev) => ({ ...prev, welcomeTitle: e.target.value }))}
            style={inputStyle}
          />
        </div>
        <div>
          <label style={labelStyle}>អត្ថបទចំណងជើងរងពិធី (១ បន្ទាត់ = ១ ជួរអក្សរមូល)</label>
          <KhmerRichTextarea
            rows={5}
            value={draft.eventSubtitleText}
            onChange={(nextVal) => setDraft((prev) => ({ ...prev, eventSubtitleText: nextVal }))}
          />
        </div>
        <div>
          <label style={labelStyle}>បន្ទាត់កាលបរិច្ឆេទប្រារព្ធពិធី (ក្រោមចំណងជើង)</label>
          <input
            type="text"
            value={draft.eventDateLine}
            onChange={(e) => setDraft((prev) => ({ ...prev, eventDateLine: e.target.value }))}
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
            rows={9}
            maxHeight={380}
            bullet="➢"
            value={draft.salutationLinesText}
            onChange={(nextVal) => setDraft((prev) => ({ ...prev, salutationLinesText: nextVal }))}
          />
        </div>
        <div>
          <label style={labelStyle}>កថាខណ្ឌស្វាគមន៍គណៈអធិបតី</label>
          <KhmerRichTextarea
            rows={6}
            value={draft.openingWelcomeParagraph}
            onChange={(nextVal) => setDraft((prev) => ({ ...prev, openingWelcomeParagraph: nextVal }))}
            tabSpaces="        "
          />
        </div>
      </div>
    );
  }

  if (sectionId === 'welcome_background') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div>
          <label style={labelStyle}>ចំណងជើងអក្សរមូលមុនសាវតារ</label>
          <KhmerRichTextarea
            rows={2}
            value={draft.backgroundHeading}
            onChange={(nextVal) => setDraft((prev) => ({ ...prev, backgroundHeading: nextVal }))}
          />
        </div>
        <div>
          <label style={labelStyle}>កថាខណ្ឌសាវតារ (ចុច Enter ចុះកថាខណ្ឌ)</label>
          <KhmerRichTextarea
            rows={11}
            value={draft.backgroundText}
            onChange={(nextVal) => setDraft((prev) => ({ ...prev, backgroundText: nextVal }))}
            tabSpaces="        "
          />
        </div>
        <div>
          <label style={labelStyle}>បន្ទាត់សរុបរយៈពេល ១៦ ឆ្នាំ (✓)</label>
          <input
            type="text"
            value={draft.trainedStudentsSummaryLine}
            onChange={(e) => setDraft((prev) => ({ ...prev, trainedStudentsSummaryLine: e.target.value }))}
            style={inputStyle}
          />
        </div>
      </div>
    );
  }

  if (sectionId === 'welcome_stats_staff') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div>
          <label style={labelStyle}>បន្ទាត់គារវកិច្ចអក្សរមូល</label>
          <input
            type="text"
            value={draft.reportTransitionSalutation}
            onChange={(e) => setDraft((prev) => ({ ...prev, reportTransitionSalutation: e.target.value }))}
            style={inputStyle}
          />
        </div>
        <div>
          <label style={labelStyle}>កថាខណ្ឌផ្ដើមមុនចំណុច ១.</label>
          <KhmerRichTextarea
            rows={3}
            value={draft.reportTransitionIntro}
            onChange={(nextVal) => setDraft((prev) => ({ ...prev, reportTransitionIntro: nextVal }))}
            tabSpaces="        "
          />
        </div>
        <div>
          <label style={labelStyle}>ចំណងជើងផ្នែកទី ១</label>
          <input
            type="text"
            value={draft.section1Heading}
            onChange={(e) => setDraft((prev) => ({ ...prev, section1Heading: e.target.value }))}
            style={inputStyle}
          />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
          <label style={{ ...labelStyle, marginBottom: 0 }}>
            បញ្ជីស្ថានភាពបុគ្គលិក (ប្រើសញ្ញា | ដើម្បីបំបែកជួរឈរចំនួន)
          </label>
          <button
            type="button"
            onClick={() =>
              setDraft((prev) => ({
                ...prev,
                staffStatLinesText: formatLinesWithBullet(welcomeModel?.autoStaffLines || [], '✓')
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
            <span>ទាញចំនួនបុគ្គលិកស្វ័យប្រវត្តិ</span>
          </button>
        </div>
        <HangingBulletEditor
          rows={5}
          maxHeight={300}
          bullet="✓"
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
            ស្ថានភាពសមណៈសិស្ស/សិស្សតាមថ្នាក់ (ប្រើ | បំបែកជួរឈរចំនួន)
          </label>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
            <button
              type="button"
              onClick={() =>
                setDraft((prev) => ({
                  ...prev,
                  studentStatLinesText: formatLinesWithBullet(welcomeModel?.autoStudentSummaryLines || [], '✓')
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
              <span>ទាញចំនួនសមណសិស្សតាមថ្នាក់ (ទម្រង់ Zin)</span>
            </button>
          </div>
          <HangingBulletEditor
            rows={6}
            maxHeight={360}
            bullet="✓"
            value={draft.studentStatLinesText}
            onChange={(nextVal) => setDraft((prev) => ({ ...prev, studentStatLinesText: nextVal }))}
          />
        </div>
      </div>
    );
  }

  if (sectionId === 'welcome_achievements') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div>
          <label style={labelStyle}>ចំណងជើងផ្នែកទី ២</label>
          <input
            type="text"
            value={draft.section2Heading}
            onChange={(e) => setDraft((prev) => ({ ...prev, section2Heading: e.target.value }))}
            style={inputStyle}
          />
        </div>
        <div>
          <label style={labelStyle}>ចំណុចលទ្ធផលសិក្សា (✓)</label>
          <HangingBulletEditor
            rows={6}
            maxHeight={320}
            bullet="✓"
            value={draft.achievementLinesText}
            onChange={(nextVal) => setDraft((prev) => ({ ...prev, achievementLinesText: nextVal }))}
          />
        </div>
        <div>
          <label style={labelStyle}>ចំណងជើងផ្នែកទី ៣</label>
          <input
            type="text"
            value={draft.section3Heading}
            onChange={(e) => setDraft((prev) => ({ ...prev, section3Heading: e.target.value }))}
            style={inputStyle}
          />
        </div>
        <div>
          <label style={labelStyle}>បន្ទាត់ផ្ដើមផ្នែកទី ៣</label>
          <input
            type="text"
            value={draft.section3Intro}
            onChange={(e) => setDraft((prev) => ({ ...prev, section3Intro: e.target.value }))}
            style={inputStyle}
          />
        </div>
        <div>
          <label style={labelStyle}>ចំណុចគោលបំណងទាំង ៣ (✓)</label>
          <HangingBulletEditor
            rows={6}
            maxHeight={320}
            bullet="✓"
            value={draft.purposeLinesText}
            onChange={(nextVal) => setDraft((prev) => ({ ...prev, purposeLinesText: nextVal }))}
          />
        </div>
      </div>
    );
  }

  if (sectionId === 'welcome_conclusion') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div>
          <label style={labelStyle}>កថាខណ្ឌថ្លែងអំណរគុណ & ប្រគេនពរជូនពរ (ទំព័រទី ៤ • ចុច Enter ចុះកថាខណ្ឌ)</label>
          <KhmerRichTextarea
            rows={8}
            value={draft.conclusionText}
            onChange={(nextVal) => setDraft((prev) => ({ ...prev, conclusionText: nextVal }))}
            tabSpaces="        "
          />
        </div>
        <div>
          <label style={labelStyle}>បន្ទាត់បញ្ចប់អក្សរមូលទ្រេតខាងស្ដាំ</label>
          <input
            type="text"
            value={draft.finalThanksLine}
            onChange={(e) => setDraft((prev) => ({ ...prev, finalThanksLine: e.target.value }))}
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
  onPrint,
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

  const awardReportModel = useMemo(
    () =>
      buildAwardReportModel({
        year: activeYear,
        adminReports,
        useKhmerNumerals
      }),
    [activeYear, adminReports, useKhmerNumerals]
  );

  const awardFinanceModel = useMemo(
    () =>
      buildAwardFinanceModel({
        year: activeYear,
        adminReports,
        useKhmerNumerals
      }),
    [activeYear, adminReports, useKhmerNumerals]
  );

  const makeWelcomeDraftFromModel = useCallback((m) => ({
    welcomeTitle: m.welcomeTitle ?? 'របាយការណ៍ស្វាគមន៍',
    eventSubtitleText: (m.eventSubtitleLines || []).join('\n'),
    eventDateLine: m.eventDateLine || '',
    salutationLinesText: formatLinesWithBullet(m.salutationLines, '➢'),
    openingWelcomeParagraph: m.openingWelcomeParagraph || '',
    backgroundHeading: m.backgroundHeading || '',
    backgroundText: (m.backgroundParagraphs || []).join('\n'),
    trainedStudentsSummaryLine: m.trainedStudentsSummaryLine || '',
    reportTransitionSalutation: m.reportTransitionSalutation || '',
    reportTransitionIntro: m.reportTransitionIntro || '',
    section1Heading: m.section1Heading || '',
    staffStatLinesText: formatLinesWithBullet(m.staffStatLines, '✓'),
    studentStatLinesText: formatLinesWithBullet(m.studentStatLines, '✓'),
    section2Heading: m.section2Heading || '',
    achievementLinesText: formatLinesWithBullet(m.achievementLines, '✓'),
    section3Heading: m.section3Heading || '',
    section3Intro: m.section3Intro || '',
    purposeLinesText: formatLinesWithBullet(m.purposeLines, '✓'),
    conclusionText: (m.conclusionParagraphs || []).join('\n'),
    finalThanksLine: m.finalThanksLine || 'សូមអរព្រះគុណ និងសូមអរគុណ!'
  }), []);

  const makeReportDraftFromModel = useCallback((m) => ({
    header: { ...(m.header || {}) },
    staffGroups: (m.staffGroups || []).map((g) => ({
      id: g.id,
      title: g.title,
      rows: (g.rows || []).map((r) => ({
        id: r.id,
        name: r.name,
        role: r.role,
        items: r.items,
        amount: r.amount,
        currency: r.currency,
        note: r.note || ''
      }))
    })),
    winnersSectionTitle: m.rawSaved?.winnersSectionTitle || '',
    winnerRows: (m.winnerRows || []).map((w) => ({
      id: w.id,
      label: w.label,
      count: w.count,
      unit: w.unit,
      items: w.items,
      amountPerStudent: w.amountPerStudent,
      currency: w.currency,
      note: w.note || ''
    })),
    nonWinners: {
      sectionTitle: m.rawSaved?.nonWinners?.sectionTitle || '',
      count: m.nonWinners?.count ?? 60,
      unit: m.nonWinners?.unit || 'អង្គ',
      totalUnit: m.nonWinners?.totalUnit || 'អង្គ/នាក់',
      rowLabel: m.nonWinners?.rowLabel || '',
      itemsPerStudent: m.nonWinners?.itemsPerStudent || '',
      note: m.nonWinners?.note || ''
    },
    signatures: { ...(m.signatures || {}) }
  }), []);

  const makeFinanceDraftFromModel = useCallback((m) => ({
    linkedMonthKey: m.linkedMonthKey || `${activeYear}-12`,
    header: { ...(m.header || {}) },
    income: (m.incomeRows || []).map((r) => ({
      id: r.id,
      donor: r.donor,
      amount: r.amount,
      currency: r.currency,
      inKindText: r.inKindText || '',
      inKindSummaryLabel: r.inKindSummaryLabel || '',
      note: r.note || '',
      includeInSchoolIncome: r.includeInSchoolIncome !== false
    })),
    expense: (m.expenseRows || []).map((r) => ({
      id: r.id,
      desc: r.desc,
      qty: r.qty,
      unitPrice: r.unitPrice,
      total: r.total,
      currency: r.currency,
      inKindText: r.inKindText || '',
      note: r.note || '',
      includeInSchoolExpense: Boolean(r.includeInSchoolExpense)
    })),
    signatures: { ...(m.signatures || {}) }
  }), [activeYear]);

  const makeDraftForActiveTab = useCallback(
    (tab = activeDocTab) => {
      if (tab === 'report') return makeReportDraftFromModel(awardReportModel);
      if (tab === 'finance') return makeFinanceDraftFromModel(awardFinanceModel);
      return makeWelcomeDraftFromModel(welcomeModel);
    },
    [
      activeDocTab,
      awardReportModel,
      awardFinanceModel,
      welcomeModel,
      makeReportDraftFromModel,
      makeFinanceDraftFromModel,
      makeWelcomeDraftFromModel
    ]
  );

  const serializeWelcomeDraftToStorage = useCallback(
    (d) => ({
      ...(welcomeModel.rawSaved || {}),
      id: `admin-${welcomeModel.storageKey}`,
      zinTemplateV1: true,
      explicitIndentMode: true,
      welcomeTitle: String(d.welcomeTitle ?? '').trim() || 'របាយការណ៍ស្វាគមន៍',
      eventSubtitleLines: parseParagraphsPreserveBlanks(d.eventSubtitleText),
      eventDateLine: String(d.eventDateLine || '').trim(),
      salutationLines: parseBulletLines(d.salutationLinesText),
      openingWelcomeParagraph: preserveLineSpaces(d.openingWelcomeParagraph),
      backgroundHeading: String(d.backgroundHeading || '').trim(),
      backgroundParagraphs: parseParagraphsPreserveBlanks(d.backgroundText),
      trainedStudentsSummaryLine: String(d.trainedStudentsSummaryLine || '').trim(),
      reportTransitionSalutation: String(d.reportTransitionSalutation || '').trim(),
      reportTransitionIntro: preserveLineSpaces(d.reportTransitionIntro),
      section1Heading: String(d.section1Heading || '').trim(),
      staffStatLines: parseBulletLines(d.staffStatLinesText),
      studentStatLines: parseBulletLines(d.studentStatLinesText),
      section2Heading: String(d.section2Heading || '').trim(),
      achievementLines: parseBulletLines(d.achievementLinesText),
      section3Heading: String(d.section3Heading || '').trim(),
      section3Intro: preserveLineSpaces(d.section3Intro),
      purposeLines: parseBulletLines(d.purposeLinesText),
      conclusionParagraphs: parseParagraphsPreserveBlanks(d.conclusionText),
      finalThanksLine: String(d.finalThanksLine || 'សូមអរព្រះគុណ និងសូមអរគុណ!').trim()
    }),
    [welcomeModel]
  );

  const serializeReportDraftToStorage = useCallback(
    (d) => ({
      ...(awardReportModel.rawSaved || {}),
      id: `admin-${awardReportModel.storageKey}`,
      awardReportV1: true,
      header: { ...(d.header || {}) },
      staffGroups: (d.staffGroups || []).map((g) => ({
        id: g.id,
        title: String(g.title || ''),
        rows: (g.rows || []).map((r) => ({
          id: r.id,
          name: String(r.name || ''),
          role: String(r.role || ''),
          items: String(r.items || ''),
          amount: parseKhmerNumber(r.amount),
          currency: normalizeCurrency(r.currency),
          note: String(r.note || '')
        }))
      })),
      winnersSectionTitle: String(d.winnersSectionTitle || '').trim(),
      winnerRows: (d.winnerRows || []).map((w) => ({
        id: w.id,
        label: String(w.label || ''),
        count: Math.max(0, Math.round(parseKhmerNumber(w.count))),
        unit: String(w.unit || 'អង្គ').trim() || 'អង្គ',
        items: String(w.items || ''),
        amountPerStudent: parseKhmerNumber(w.amountPerStudent),
        currency: normalizeCurrency(w.currency),
        note: String(w.note || '')
      })),
      nonWinners: {
        sectionTitle: String(d.nonWinners?.sectionTitle || '').trim(),
        count: Math.max(0, Math.round(parseKhmerNumber(d.nonWinners?.count))),
        unit: String(d.nonWinners?.unit || 'អង្គ').trim() || 'អង្គ',
        totalUnit: String(d.nonWinners?.totalUnit || 'អង្គ/នាក់').trim() || 'អង្គ/នាក់',
        rowLabel: String(d.nonWinners?.rowLabel || ''),
        itemsPerStudent: String(d.nonWinners?.itemsPerStudent || ''),
        note: String(d.nonWinners?.note || '')
      },
      signatures: { ...(d.signatures || {}) }
    }),
    [awardReportModel]
  );

  const serializeFinanceDraftToStorage = useCallback(
    (d) => ({
      ...(awardFinanceModel.rawSaved || {}),
      id: `admin-${awardFinanceModel.storageKey}`,
      awardFinanceV1: true,
      linkedMonthKey:
        d.linkedMonthKey && /^\d{4}-\d{2}$/.test(String(d.linkedMonthKey))
          ? String(d.linkedMonthKey)
          : awardFinanceModel.linkedMonthKey || `${activeYear}-12`,
      header: { ...(d.header || {}) },
      income: (d.income || []).map((r) => ({
        id: r.id,
        donor: String(r.donor || ''),
        amount: parseKhmerNumber(r.amount),
        currency: normalizeCurrency(r.currency),
        inKindText: String(r.inKindText || '').trim(),
        inKindSummaryLabel: String(r.inKindSummaryLabel || '').trim(),
        note: String(r.note || ''),
        includeInSchoolIncome: r.includeInSchoolIncome !== false
      })),
      expense: (d.expense || []).map((r) => ({
        id: r.id,
        desc: String(r.desc || ''),
        qty: String(r.qty || ''),
        unitPrice: parseKhmerNumber(r.unitPrice),
        total: parseKhmerNumber(r.total),
        currency: normalizeCurrency(r.currency),
        inKindText: String(r.inKindText || '').trim(),
        note: String(r.note || ''),
        includeInSchoolExpense: Boolean(r.includeInSchoolExpense)
      })),
      signatures: { ...(d.signatures || {}) }
    }),
    [awardFinanceModel, activeYear]
  );

  // Live preview models reflecting unsaved draft edits while Edit Mode is open
  const liveWelcomeModel = useMemo(() => {
    if (activeDocTab !== 'welcome' || !isEditing || !editDraft) return welcomeModel;
    const draftPayload = serializeWelcomeDraftToStorage(editDraft);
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
    activeDocTab,
    isEditing,
    editDraft,
    welcomeModel,
    serializeWelcomeDraftToStorage,
    activeYear,
    currentMonthKey,
    adminReports,
    studentMaster,
    allFinance,
    useKhmerNumerals
  ]);

  const liveAwardReportModel = useMemo(() => {
    if (activeDocTab !== 'report' || !isEditing || !editDraft) return awardReportModel;
    const draftPayload = serializeReportDraftToStorage(editDraft);
    return buildAwardReportModel({
      year: activeYear,
      adminReports: {
        ...(adminReports || {}),
        [awardReportModel.storageKey]: draftPayload
      },
      useKhmerNumerals
    });
  }, [
    activeDocTab,
    isEditing,
    editDraft,
    awardReportModel,
    serializeReportDraftToStorage,
    activeYear,
    adminReports,
    useKhmerNumerals
  ]);

  const liveAwardFinanceModel = useMemo(() => {
    if (activeDocTab !== 'finance' || !isEditing || !editDraft) return awardFinanceModel;
    const draftPayload = serializeFinanceDraftToStorage(editDraft);
    return buildAwardFinanceModel({
      year: activeYear,
      adminReports: {
        ...(adminReports || {}),
        [awardFinanceModel.storageKey]: draftPayload
      },
      useKhmerNumerals
    });
  }, [
    activeDocTab,
    isEditing,
    editDraft,
    awardFinanceModel,
    serializeFinanceDraftToStorage,
    activeYear,
    adminReports,
    useKhmerNumerals
  ]);

  const linkedMonthLabel = useMemo(() => {
    const mKey = liveAwardFinanceModel?.linkedMonthKey || `${activeYear}-12`;
    const [yStr, mStr] = String(mKey).split('-');
    const mIdx = Math.max(0, Math.min(11, parseInt(mStr, 10) - 1));
    const mName = KHMER_SOLAR_MONTHS[mIdx] || mStr;
    return `ខែ${mName} ${useKhmerNumerals !== false ? toKhmerDigits(yStr) : yStr}`;
  }, [activeYear, useKhmerNumerals, liveAwardFinanceModel?.linkedMonthKey]);

  const applyInstantFinancePatch = useCallback(
    (patchDraftFn, toastMessage) => {
      if (!canEdit || !onUpdateAdminReport) return;
      const persistedDraft = makeFinanceDraftFromModel(awardFinanceModel);
      const nextPersistedDraft = patchDraftFn(persistedDraft);
      const payload = serializeFinanceDraftToStorage(nextPersistedDraft);
      onUpdateAdminReport(awardFinanceModel.storageKey, payload);

      if (activeDocTab === 'finance' && isEditing && editDraft) {
        setEditDraft((prev) => (prev ? patchDraftFn(prev) : prev));
        setBaselineDraftJson((prevJson) => {
          if (!prevJson) return prevJson;
          try {
            return JSON.stringify(patchDraftFn(JSON.parse(prevJson)));
          } catch {
            return prevJson;
          }
        });
      }
      if (toastMessage) showSavedToast(toastMessage);
    },
    [
      canEdit,
      onUpdateAdminReport,
      awardFinanceModel,
      makeFinanceDraftFromModel,
      serializeFinanceDraftToStorage,
      activeDocTab,
      isEditing,
      editDraft
    ]
  );

  const handleToggleAwardSchoolExpense = useCallback(
    (rowId) => {
      if (!canEdit || !rowId) return;
      const targetRow = (liveAwardFinanceModel.expenseRows || []).find((r) => r.id === rowId);
      const nextOn = !targetRow?.includeInSchoolExpense;
      applyInstantFinancePatch(
        (d) => ({
          ...d,
          expense: (d.expense || []).map((r) =>
            r.id === rowId ? { ...r, includeInSchoolExpense: !r.includeInSchoolExpense } : r
          )
        }),
        nextOn
          ? `បានបញ្ចូលទៅចំណាយសាលា (${linkedMonthLabel})!`
          : `បានដកចេញពីចំណាយសាលា (${linkedMonthLabel})!`
      );
    },
    [canEdit, liveAwardFinanceModel, linkedMonthLabel, applyInstantFinancePatch]
  );

  const handleToggleAwardSchoolIncome = useCallback(
    (rowId) => {
      if (!canEdit || !rowId) return;
      const targetRow = (liveAwardFinanceModel.incomeRows || []).find((r) => r.id === rowId);
      const nextOn = targetRow ? !targetRow.includeInSchoolIncome : true;
      applyInstantFinancePatch(
        (d) => ({
          ...d,
          income: (d.income || []).map((r) =>
            r.id === rowId ? { ...r, includeInSchoolIncome: r.includeInSchoolIncome === false } : r
          )
        }),
        nextOn
          ? `បានបូកចូលចំណូលសាលា (${linkedMonthLabel})!`
          : 'បានប្ដូរជាថវិកាវត្ត (មិនចូលចំណូលសាលា)!'
      );
    },
    [canEdit, liveAwardFinanceModel, linkedMonthLabel, applyInstantFinancePatch]
  );

  const hasUnsavedChanges = useMemo(() => {
    if (!isEditing || !editDraft || !baselineDraftJson) return false;
    return JSON.stringify(editDraft) !== baselineDraftJson;
  }, [isEditing, editDraft, baselineDraftJson]);

  const activeSectionsList = useMemo(() => {
    if (activeDocTab === 'report') return REPORT_EDIT_SECTIONS;
    if (activeDocTab === 'finance') return FINANCE_EDIT_SECTIONS;
    return WELCOME_EDIT_SECTIONS;
  }, [activeDocTab]);

  const activeHasCustomOverride =
    activeDocTab === 'report'
      ? awardReportModel.hasCustomOverride
      : activeDocTab === 'finance'
        ? awardFinanceModel.hasCustomOverride
        : welcomeModel.hasCustomOverride;

  const handleOpenEditor = (initialSection = null) => {
    const fresh = makeDraftForActiveTab(activeDocTab);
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
        const fresh = makeDraftForActiveTab(activeDocTab);
        setEditDraft(fresh);
        setBaselineDraftJson(JSON.stringify(fresh));
        setIsEditing(true);
      }
      setActiveEditSection(sectionId);
    },
    [canEdit, isEditing, editDraft, makeDraftForActiveTab, activeDocTab]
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
    if (activeDocTab === 'report') {
      const payload = serializeReportDraftToStorage(editDraft);
      onUpdateAdminReport(awardReportModel.storageKey, payload);
      setBaselineDraftJson(JSON.stringify(editDraft));
      showSavedToast('បានរក្សាទុករបាយការណ៍បែងចែកទេយ្យទាន!');
      return;
    }
    if (activeDocTab === 'finance') {
      const payload = serializeFinanceDraftToStorage(editDraft);
      onUpdateAdminReport(awardFinanceModel.storageKey, payload);
      setBaselineDraftJson(JSON.stringify(editDraft));
      showSavedToast('បានរក្សាទុកតារាងចំណូល-ចំណាយចែកបណ្ណសរសើរ!');
      return;
    }
    const payload = serializeWelcomeDraftToStorage(editDraft);
    onUpdateAdminReport(welcomeModel.storageKey, payload);
    setBaselineDraftJson(JSON.stringify(editDraft));
    showSavedToast('បានរក្សាទុកកិច្ចស្វាគមន៍!');
  };

  const handleCancelActiveDrawer = () => {
    if (baselineDraftJson) {
      try {
        setEditDraft(JSON.parse(baselineDraftJson));
      } catch {
        setEditDraft(makeDraftForActiveTab(activeDocTab));
      }
    }
    setActiveEditSection(null);
  };

  const handleResetActiveDocToAuto = () => {
    const labelMap = {
      welcome: 'កិច្ចស្វាគមន៍',
      report: 'របាយការណ៍បែងចែកទេយ្យទាន',
      finance: 'ចំណូលចំណាយចែកបណ្ណសរសើរ'
    };
    const docLabel = labelMap[activeDocTab] || 'ឯកសារនេះ';
    if (
      typeof window !== 'undefined' &&
      !window.confirm(`តើបងពិតជាចង់ស្ដារទិន្នន័យ «${docLabel}» ត្រឡប់ទៅទម្រង់ដើមវិញមែនទេ? (Ctrl+Z ត្រឡប់ក្រោយបាន)`)
    ) {
      return;
    }
    const targetKey =
      activeDocTab === 'report'
        ? awardReportModel.storageKey
        : activeDocTab === 'finance'
          ? awardFinanceModel.storageKey
          : welcomeModel.storageKey;
    if (onResetSynthesizedReport) {
      onResetSynthesizedReport(targetKey);
    }
    setIsEditing(false);
    setActiveEditSection(null);
    setEditDraft(null);
    setBaselineDraftJson('');
    showSavedToast(`បានស្ដារទិន្នន័យ «${docLabel}» ដើមវិញ!`);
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
  }, [isMobile, liveWelcomeModel, liveAwardReportModel, liveAwardFinanceModel, activeDocTab]);

  const handleDownloadPdf = async () => {
    if (isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      if (activeDocTab === 'report') {
        const targetId = isMobile
          ? '#printable-award-report-mobile-hidden'
          : '#printable-award-report-document';
        await exportElementToPdf(
          targetId,
          `${liveAwardReportModel.shortFileNameTag}.pdf`,
          isMobile ? { isMobile: true } : {}
        );
      } else if (activeDocTab === 'finance') {
        const targetId = isMobile
          ? '#printable-award-finance-mobile-hidden'
          : '#printable-award-finance-document';
        await exportElementToPdf(
          targetId,
          `${liveAwardFinanceModel.shortFileNameTag}.pdf`,
          isMobile ? { isMobile: true } : {}
        );
      } else {
        const targetId = isMobile
          ? '#printable-welcome-speech-mobile-hidden'
          : '#printable-welcome-speech-document';
        await exportElementToPdf(
          targetId,
          `${liveWelcomeModel.shortFileNameTag}.pdf`,
          isMobile ? { isMobile: true } : {}
        );
      }
    } catch (err) {
      alert('មានបញ្ហាក្នុងការទាញយក PDF: ' + (err?.message || err));
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownloadWord = async () => {
    try {
      const opts = isMobile ? { mobileWysiwyg: true } : {};
      if (activeDocTab === 'report') {
        await exportAwardReportToWord(liveAwardReportModel, opts);
      } else if (activeDocTab === 'finance') {
        await exportAwardFinanceToWord(liveAwardFinanceModel, opts);
      } else {
        await exportWelcomeSpeechToWord(liveWelcomeModel, opts);
      }
    } catch (err) {
      alert('មានបញ្ហាក្នុងការទាញយក Word: ' + (err?.message || err));
    }
  };

  const handleDownloadExcel = async () => {
    try {
      const opts = isMobile ? { mobileWysiwyg: true } : {};
      if (activeDocTab === 'report') {
        await exportAwardReportToExcel(liveAwardReportModel, metadata, opts);
      } else if (activeDocTab === 'finance') {
        await exportAwardFinanceToExcel(liveAwardFinanceModel, metadata, opts);
      } else {
        await exportWelcomeSpeechToExcel(liveWelcomeModel, metadata, opts);
      }
    } catch (err) {
      alert('មានបញ្ហាក្នុងការទាញយក Excel: ' + (err?.message || err));
    }
  };

  const activeTelegramTitle =
    activeDocTab === 'report'
      ? `របាយការណ៍បែងចែកទេយ្យទាន (ឆ្នាំ${liveAwardReportModel.yearKhmer})`
      : activeDocTab === 'finance'
        ? `ចំណូលចំណាយចែកបណ្ណសរសើរ (ឆ្នាំ${liveAwardFinanceModel.yearKhmer})`
        : `កិច្ចស្វាគមន៍ ចែកបណ្ណសរសើរ (ឆ្នាំ${liveWelcomeModel.yearKhmer})`;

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
      sub: 'តារាងបែងចែកទេយ្យទាន គ្រូ-សិស្ស',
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
            marginBottom: isMobile ? 10 : 14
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

        {/* Row 2: Action Buttons for ALL 3 Ceremony Papers (PC & Mobile /mp) */}
        {isMobile ? (
            (canEdit || canDownloadPdf) && (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns:
                    canEdit && canDownloadPdf
                      ? 'repeat(2, 1fr)'
                      : canDownloadPdf
                        ? 'repeat(3, 1fr)'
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
                    <span>{isEditing ? 'បិទ Edit Mode' : 'កែប្រែទិន្នន័យ'}</span>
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
                      reportTitle={activeTelegramTitle}
                      buttonStyle={{ padding: '9px 6px', fontSize: 12 }}
                    />

                    <button
                      type="button"
                      onClick={() => (typeof onPrint === 'function' ? onPrint() : window.print())}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 5,
                        background: '#0f172a',
                        border: 'none',
                        color: '#ffffff',
                        padding: '9px 6px',
                        borderRadius: 8,
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: 'pointer',
                        width: '100%',
                        whiteSpace: 'nowrap',
                        boxShadow: '0 2px 6px rgba(15, 23, 42, 0.22)'
                      }}
                    >
                      <Printer size={14} />
                      <span>Print</span>
                    </button>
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

                  {canEdit && activeHasCustomOverride && (
                    <button
                      type="button"
                      onClick={handleResetActiveDocToAuto}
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
                      <span>ស្ដារទិន្នន័យដើមវិញ</span>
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
                        reportTitle={activeTelegramTitle}
                        buttonStyle={{ padding: '8px 14px', borderRadius: 8 }}
                      />

                      <button
                        type="button"
                        onClick={() => (typeof onPrint === 'function' ? onPrint() : window.print())}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          background: '#0f172a',
                          border: 'none',
                          color: '#ffffff',
                          padding: '8px 14px',
                          borderRadius: 8,
                          fontSize: 13,
                          fontWeight: 700,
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

        {/* Row 3 (Tab 3 Finance Only): Monthly School Sync Summary Strip (PC & Mobile /mp, never printed) */}
        {activeDocTab === 'finance' && (
          <div
            className="no-print"
            style={{
              marginTop: isMobile ? 10 : 12,
              padding: isMobile ? '8px 10px' : '9px 12px',
              borderRadius: 10,
              background: '#f8fafc',
              border: '1px solid #cbd5e1',
              display: 'flex',
              flexDirection: 'column',
              gap: 6
            }}
          >
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: isMobile ? '1fr' : 'repeat(3, 1fr)',
                gap: 6
              }}
            >
              <div
                style={{
                  padding: '6px 9px',
                  borderRadius: 8,
                  background: '#f0fdf4',
                  border: '1px solid #86efac',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 6,
                  fontSize: 12
                }}
              >
                <span style={{ color: '#166534', fontWeight: 700 }}>ចំណូល → សាលា (Auto)</span>
                <strong style={{ color: '#15803d', whiteSpace: 'nowrap' }}>
                  {liveAwardFinanceModel.schoolIncomeTotalText}
                </strong>
              </div>

              <div
                style={{
                  padding: '6px 9px',
                  borderRadius: 8,
                  background: '#fffbeb',
                  border: '1px solid #fcd34d',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 6,
                  fontSize: 12
                }}
              >
                <span style={{ color: '#92400e', fontWeight: 700 }}>
                  ចំណាយ → សាលា ({fmtNum(liveAwardFinanceModel.schoolExpenseRows.length)} មុខ)
                </span>
                <strong style={{ color: '#b45309', whiteSpace: 'nowrap' }}>
                  {liveAwardFinanceModel.schoolExpenseTotalText}
                </strong>
              </div>

              <div
                style={{
                  padding: '6px 9px',
                  borderRadius: 8,
                  background: liveAwardFinanceModel.isDeficit ? '#fef2f2' : '#eff6ff',
                  border: `1px solid ${liveAwardFinanceModel.isDeficit ? '#fca5a5' : '#93c5fd'}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 6,
                  fontSize: 12
                }}
              >
                <span style={{ color: liveAwardFinanceModel.isDeficit ? '#991b1b' : '#1e40af', fontWeight: 700 }}>
                  សមតុល្យក្រដាសនេះ{liveAwardFinanceModel.isDeficit ? ' (លើសខ្ទង់)' : ''}
                </span>
                <strong style={{ color: liveAwardFinanceModel.isDeficit ? '#dc2626' : '#1d4ed8', whiteSpace: 'nowrap' }}>
                  {liveAwardFinanceModel.balanceText}
                </strong>
              </div>
            </div>
            <div style={{ fontSize: isMobile ? 10.6 : 11.2, color: '#475569', fontWeight: 600 }}>
              ចំណូលរត់ Auto ចូលប្រចាំខែ ({linkedMonthLabel}) • ចុច «+ ចូលសាលា» លើជួរចំណាយនីមួយៗទើបកាត់លុយសាលា (មិនជាប់ពេល Print/PDF)
            </div>
          </div>
        )}
      </div>

      {/* ================================================================== */}
      {/* EDIT MODE BAR & DRAWER FOR ALL 3 CEREMONY PAPERS                   */}
      {/* ================================================================== */}
      {canEdit && isEditing && (
        <>
          <ReportEditModeBar
            barRef={editModeBarRef}
            sections={activeSectionsList}
            activeSectionId={activeEditSection}
            onSelectSection={handleSelectEditSectionStable}
            onCloseEditMode={() => handleCloseEditMode(false)}
            onResetOverride={activeHasCustomOverride ? handleResetActiveDocToAuto : null}
            resetLabel={isMobile ? 'ស្ដារដើម' : 'ស្ដារទិន្នន័យដើមវិញ'}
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
            sections={activeSectionsList}
            activeSectionId={activeEditSection}
            onSelectSection={handleSelectEditSectionStable}
            onSave={handleSaveEditor}
            onCancel={handleCancelActiveDrawer}
            theme="amber"
            headerHeight={headerHeight}
            drawerWidthPx={pcDockedLayout.isDocked ? pcDockedLayout.drawerWidth : null}
            hasUnsavedChanges={hasUnsavedChanges}
          >
            {activeDocTab === 'report' ? (
              <AwardReportEditorContent
                sectionId={activeEditSection}
                draft={editDraft}
                setDraft={setEditDraft}
                reportModel={liveAwardReportModel}
              />
            ) : activeDocTab === 'finance' ? (
              <AwardFinanceEditorContent
                sectionId={activeEditSection}
                draft={editDraft}
                setDraft={setEditDraft}
                financeModel={liveAwardFinanceModel}
                awardReportModel={awardReportModel}
              />
            ) : (
              <WelcomeSectionEditorContent
                sectionId={activeEditSection}
                draft={editDraft}
                setDraft={setEditDraft}
                welcomeModel={liveWelcomeModel}
              />
            )}
          </ReportSectionDrawer>
        </>
      )}

      {/* ================================================================== */}
      {/* DOCUMENT BODY RENDERER (PC & Mobile /mp)                           */}
      {/* ================================================================== */}
      {!isMobile ? (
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
            className="print-reset-scale"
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
              {activeDocTab === 'report' ? (
                <OfficialAwardReportDocument
                  id="printable-award-report-document"
                  reportModel={liveAwardReportModel}
                  editMode={canEdit && isEditing && !isExportingPdf}
                  canEdit={canEdit && !isExportingPdf}
                  activeEditSection={activeEditSection}
                  onSelectEditSection={handleSelectEditSectionStable}
                  isMobile={false}
                />
              ) : activeDocTab === 'finance' ? (
                <OfficialAwardFinanceDocument
                  id="printable-award-finance-document"
                  financeModel={liveAwardFinanceModel}
                  editMode={canEdit && isEditing && !isExportingPdf}
                  canEdit={canEdit && !isExportingPdf}
                  activeEditSection={activeEditSection}
                  onSelectEditSection={handleSelectEditSectionStable}
                  onToggleSchoolIncome={handleToggleAwardSchoolIncome}
                  onToggleSchoolExpense={handleToggleAwardSchoolExpense}
                  isMobile={false}
                />
              ) : (
                <OfficialWelcomeSpeechDocument
                  id="printable-welcome-speech-document"
                  welcomeModel={liveWelcomeModel}
                  editMode={canEdit && isEditing && !isExportingPdf}
                  canEdit={canEdit && !isExportingPdf}
                  activeEditSection={activeEditSection}
                  onSelectEditSection={handleSelectEditSectionStable}
                  isMobile={false}
                />
              )}
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Hidden offscreen full-size A4 sheet (794px) on Mobile for 100% WYSIWYG PDF Export & Direct Print (Rule 11) */}
          <div
            className={mobilePreviewA4 ? 'no-print' : 'offscreen-print-container'}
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
            {activeDocTab === 'report' ? (
              <OfficialAwardReportDocument
                id="printable-award-report-mobile-hidden"
                reportModel={liveAwardReportModel}
                editMode={false}
                canEdit={false}
              />
            ) : activeDocTab === 'finance' ? (
              <OfficialAwardFinanceDocument
                id="printable-award-finance-mobile-hidden"
                financeModel={liveAwardFinanceModel}
                editMode={false}
                canEdit={false}
              />
            ) : (
              <OfficialWelcomeSpeechDocument
                id="printable-welcome-speech-mobile-hidden"
                welcomeModel={liveWelcomeModel}
                useKhmerNumerals={useKhmerNumerals}
                editMode={false}
                canEdit={false}
              />
            )}
          </div>

          {mobilePreviewA4 ? (
            <A4SheetScaler>
              {activeDocTab === 'report' ? (
                <OfficialAwardReportDocument
                  id="printable-award-report-mobile-preview"
                  reportModel={liveAwardReportModel}
                  editMode={canEdit && isEditing && !isExportingPdf}
                  canEdit={canEdit && !isExportingPdf}
                  activeEditSection={activeEditSection}
                  onSelectEditSection={handleSelectEditSectionStable}
                  isMobile
                />
              ) : activeDocTab === 'finance' ? (
                <OfficialAwardFinanceDocument
                  id="printable-award-finance-mobile-preview"
                  financeModel={liveAwardFinanceModel}
                  editMode={canEdit && isEditing && !isExportingPdf}
                  canEdit={canEdit && !isExportingPdf}
                  activeEditSection={activeEditSection}
                  onSelectEditSection={handleSelectEditSectionStable}
                  onToggleSchoolIncome={handleToggleAwardSchoolIncome}
                  onToggleSchoolExpense={handleToggleAwardSchoolExpense}
                  isMobile
                />
              ) : (
                <OfficialWelcomeSpeechDocument
                  id="printable-welcome-speech-mobile-preview"
                  welcomeModel={liveWelcomeModel}
                  editMode={canEdit && isEditing && !isExportingPdf}
                  canEdit={canEdit && !isExportingPdf}
                  activeEditSection={activeEditSection}
                  onSelectEditSection={handleSelectEditSectionStable}
                  isMobile
                />
              )}
            </A4SheetScaler>
          ) : activeDocTab === 'report' ? (
            <AwardReportMobileCards
              reportModel={liveAwardReportModel}
              canEdit={canEdit}
              isEditing={isEditing}
              activeEditSection={activeEditSection}
              onSelectEditSection={handleSelectEditSectionStable}
            />
          ) : activeDocTab === 'finance' ? (
            <AwardFinanceMobileCards
              financeModel={liveAwardFinanceModel}
              canEdit={canEdit}
              isEditing={isEditing}
              activeEditSection={activeEditSection}
              onSelectEditSection={handleSelectEditSectionStable}
              onToggleSchoolIncome={handleToggleAwardSchoolIncome}
              onToggleSchoolExpense={handleToggleAwardSchoolExpense}
            />
          ) : (
            /* Mobile Card View (📱) for [កិច្ចស្វាគមន៍] — Protected with ReportEditableZone (Double-tap or Edit Mode) */
            <div className="admin-mobile-cards-list no-print" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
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
                        marginTop: 2,
                        marginBottom: 6
                      }}
                    >
                      <img
                        src="/logo-red.png"
                        alt="Logo"
                        style={{
                          width: 44,
                          height: 56,
                          objectFit: 'contain',
                          display: 'block'
                        }}
                      />
                    </div>
                    <div
                      style={{
                        fontFamily: "'Khmer OS Muol Light', 'Moul', serif",
                        fontSize: 12.2,
                        color: '#002060',
                        marginBottom: 4
                      }}
                    >
                      មន្ទីរធម្មការ និងសាសនា ខេត្តកំពង់ចាម
                    </div>
                    <div
                      style={{
                        fontFamily: "'Khmer OS Muol Light', 'Moul', serif",
                        fontSize: 12,
                        color: '#002060',
                        marginBottom: 4
                      }}
                    >
                      ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង
                    </div>
                    <div
                      style={{
                        fontFamily: "'Khmer OS Muol Light', 'Moul', serif",
                        fontSize: 12,
                        color: '#002060',
                        marginBottom: 10
                      }}
                    >
                      ក្រុងកំពង់ចាម
                    </div>
                    <div
                      style={{
                        fontFamily: "'Khmer OS Muol Light', 'Moul', serif",
                        fontSize: 14.5,
                        color: '#002060',
                        marginBottom: 4
                      }}
                    >
                      {liveWelcomeModel.welcomeTitle || 'របាយការណ៍ស្វាគមន៍'}
                    </div>
                    {(liveWelcomeModel.eventSubtitleLines || []).map((ln, idx) => (
                      <div
                        key={idx}
                        style={{
                          fontFamily: "'Khmer OS Muol Light', 'Moul', serif",
                          fontSize: 12.2,
                          color: '#002060',
                          lineHeight: 1.65
                        }}
                      >
                        {ln}
                      </div>
                    ))}
                    {liveWelcomeModel.eventDateLine && (
                      <div
                        style={{
                          fontSize: 12.5,
                          color: '#002060',
                          marginTop: 4
                        }}
                      >
                        {liveWelcomeModel.eventDateLine}
                      </div>
                    )}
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
                            lineHeight: 1.72,
                            color: '#1e293b'
                          }}
                        >
                          <ThreeDArrowBullet />
                          <KhmerInlineFormatted text={line} />
                        </div>
                      ))}
                      {liveWelcomeModel.openingWelcomeParagraph && (
                        <div style={{ fontSize: 13.5, lineHeight: 1.75, color: '#1e293b', marginTop: 4 }}>
                          <KhmerInlineFormatted as="p" text={liveWelcomeModel.openingWelcomeParagraph} style={{ margin: 0 }} />
                        </div>
                      )}
                    </div>
                  </div>
                </ReportEditableZone>
              </div>

              {/* Card 2: សាវតារសាលា & សរុប ១៦ ឆ្នាំ */}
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
                  {liveWelcomeModel.backgroundHeading && (
                    <div
                      style={{
                        fontFamily: "'Khmer OS Muol Light', 'Moul', serif",
                        fontSize: 13.2,
                        color: '#0f172a',
                        lineHeight: 1.75,
                        marginBottom: 8,
                        whiteSpace: 'pre-line'
                      }}
                    >
                      {liveWelcomeModel.backgroundHeading}
                    </div>
                  )}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13.5, lineHeight: 1.75, color: '#1e293b' }}>
                    {(liveWelcomeModel.backgroundParagraphs || []).map((p, idx) =>
                      p && p.trim() ? (
                        <KhmerInlineFormatted key={idx} as="p" text={p} style={{ margin: 0 }} />
                      ) : (
                        <div key={idx} aria-hidden="true" style={{ height: 14 }} />
                      )
                    )}
                    {liveWelcomeModel.trainedStudentsSummaryLine && (
                      <div style={{ display: 'flex', alignItems: 'baseline', gap: 7, paddingTop: 4 }}>
                        <WingdingsCheckBullet />
                        <KhmerInlineFormatted text={liveWelcomeModel.trainedStudentsSummaryLine} />
                      </div>
                    )}
                  </div>
                </div>
              </ReportEditableZone>

              {/* Card 3: ១. ស្ថានភាពបុគ្គលិក និងសមណៈសិស្ស/សិស្ស */}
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
                  sectionId="welcome_stats_staff"
                  label={WELCOME_SPEECH_SECTION_LABELS.welcome_stats_staff}
                  activeSectionId={activeEditSection}
                  onSelectSection={handleSelectEditSectionStable}
                  isMobile
                >
                  <div>
                    {liveWelcomeModel.reportTransitionSalutation && (
                      <div
                        style={{
                          fontFamily: "'Khmer OS Muol Light', 'Moul', serif",
                          fontSize: 13.2,
                          color: '#0f172a',
                          lineHeight: 1.7,
                          marginBottom: 6
                        }}
                      >
                        {liveWelcomeModel.reportTransitionSalutation}
                      </div>
                    )}
                    {liveWelcomeModel.reportTransitionIntro && (
                      <div style={{ fontSize: 13.3, lineHeight: 1.72, color: '#334155', marginBottom: 8 }}>
                        <KhmerInlineFormatted text={liveWelcomeModel.reportTransitionIntro} />
                      </div>
                    )}
                    <div style={{ fontWeight: 800, fontSize: 14, color: '#0f172a', marginBottom: 8 }}>
                      {liveWelcomeModel.section1Heading || '១.ស្ថានភាពបុគ្គលិក និងសមណៈសិស្ស/សិស្ស'}
                    </div>
                    <div
                      style={{
                        padding: '8px 10px',
                        borderRadius: 10,
                        background: '#f8fafc',
                        border: '1px solid #e2e8f0',
                        marginBottom: 10,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 5
                      }}
                    >
                      {(liveWelcomeModel.staffStatLines || []).map((rawLine, idx) => {
                        const { isDiamond, leftText, rightText } = parseStatRowColumns(rawLine);
                        return (
                          <div key={idx} style={{ display: 'flex', alignItems: 'baseline', gap: 7, fontSize: 13.2, lineHeight: 1.68, color: '#1e293b' }}>
                            {isDiamond ? <FourDiamondBullet /> : <WingdingsCheckBullet />}
                            {rightText ? (
                              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flex: 1 }}>
                                <KhmerInlineFormatted text={leftText} />
                                <strong style={{ color: '#0f172a' }}>
                                  <KhmerInlineFormatted text={rightText} />
                                </strong>
                              </div>
                            ) : (
                              <KhmerInlineFormatted text={leftText} />
                            )}
                          </div>
                        );
                      })}
                    </div>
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
                      border: '1px solid #fde68a',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 5
                    }}
                  >
                    {(liveWelcomeModel.studentStatLines || []).map((rawLine, idx) => {
                      const { isDiamond, leftText, rightText } = parseStatRowColumns(rawLine);
                      return (
                        <div key={idx} style={{ display: 'flex', alignItems: 'baseline', gap: 7, fontSize: 13.2, lineHeight: 1.68, color: '#1e293b' }}>
                          {isDiamond ? <FourDiamondBullet /> : <WingdingsCheckBullet />}
                          {rightText ? (
                            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flex: 1 }}>
                              <KhmerInlineFormatted text={leftText} />
                              <strong style={{ color: '#92400e' }}>
                                <KhmerInlineFormatted text={rightText} />
                              </strong>
                            </div>
                          ) : (
                            <KhmerInlineFormatted text={leftText} />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </ReportEditableZone>
              </div>

              {/* Card 4: ២. លទ្ធផលសិក្សា & ៣. គោលបំណងកម្មវិធី */}
              <ReportEditableZone
                editMode={canEdit && isEditing}
                canEdit={canEdit}
                sectionId="welcome_achievements"
                label={WELCOME_SPEECH_SECTION_LABELS.welcome_achievements}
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
                  <div style={{ fontWeight: 800, fontSize: 14, color: '#0f172a', marginBottom: 6 }}>
                    {liveWelcomeModel.section2Heading || '២.លទ្ធផលសិក្សា និងស្នាដៃលេចធ្លោ'}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 12 }}>
                    {(liveWelcomeModel.achievementLines || []).map((line, idx) => (
                      <div key={idx} style={{ display: 'flex', alignItems: 'baseline', gap: 7, fontSize: 13.4, lineHeight: 1.72, color: '#1e293b' }}>
                        <WingdingsCheckBullet />
                        <KhmerInlineFormatted text={line} />
                      </div>
                    ))}
                  </div>

                  <div style={{ fontWeight: 800, fontSize: 14, color: '#0f172a', marginBottom: 4 }}>
                    {liveWelcomeModel.section3Heading || '៣.គោលបំណងនៃកម្មវិធីនាថ្ងៃនេះ'}
                  </div>
                  {liveWelcomeModel.section3Intro && (
                    <div style={{ fontSize: 13.4, lineHeight: 1.7, color: '#334155', marginBottom: 6 }}>
                      <KhmerInlineFormatted text={liveWelcomeModel.section3Intro} />
                    </div>
                  )}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {(liveWelcomeModel.purposeLines || []).map((line, idx) => (
                      <div key={idx} style={{ display: 'flex', alignItems: 'baseline', gap: 7, fontSize: 13.4, lineHeight: 1.72, color: '#1e293b' }}>
                        <WingdingsCheckBullet />
                        <KhmerInlineFormatted text={line} />
                      </div>
                    ))}
                  </div>
                </div>
              </ReportEditableZone>

              {/* Card 5: សេចក្ដីថ្លែងអំណរគុណ & ជូនពរបញ្ចប់ */}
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
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13.5, lineHeight: 1.75, color: '#1e293b' }}>
                      {(liveWelcomeModel.conclusionParagraphs || []).map((p, idx) =>
                        p && p.trim() ? (
                          <KhmerInlineFormatted key={idx} as="p" text={p} style={{ margin: 0 }} />
                        ) : (
                          <div key={idx} aria-hidden="true" style={{ height: 14 }} />
                        )
                      )}
                    </div>
                    {liveWelcomeModel.finalThanksLine && (
                      <div
                        style={{
                          marginTop: 10,
                          textAlign: 'right',
                          fontFamily: "'Khmer OS Muol Light', 'Moul', serif",
                          fontStyle: 'italic',
                          fontSize: 13.5,
                          color: '#0f172a'
                        }}
                      >
                        {liveWelcomeModel.finalThanksLine}
                      </div>
                    )}
                  </div>
                </ReportEditableZone>
              </div>
            </div>
          )}
        </>
      )}

      {/* Floating instant-save toast when toggling school sync outside Edit Mode */}
      {savedToastText && !isEditing && (
        <div
          className="no-print"
          style={{
            position: 'fixed',
            left: '50%',
            bottom: isMobile ? 96 : 28,
            transform: 'translateX(-50%)',
            background: 'rgba(15, 23, 42, 0.94)',
            color: '#ffffff',
            padding: '8px 16px',
            borderRadius: 10,
            fontSize: 13,
            fontWeight: 700,
            zIndex: 1350,
            boxShadow: '0 6px 18px rgba(15, 23, 42, 0.3)',
            pointerEvents: 'none',
            whiteSpace: 'nowrap',
            maxWidth: '92vw',
            overflow: 'hidden',
            textOverflow: 'ellipsis'
          }}
        >
          ✓ {savedToastText}
        </div>
      )}
    </div>
  );
}

