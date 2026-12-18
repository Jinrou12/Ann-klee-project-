import React, { useState, useMemo, useCallback, useRef, useEffect, useLayoutEffect } from 'react';
import {
  ClipboardList,
  Users,
  Plus,
  Edit3,
  Trash2,
  ArrowLeft,
  CheckCircle2,
  RotateCcw,
  UserPlus,
  FileText
} from 'lucide-react';
import KhmerRoyalDivider from './KhmerRoyalDivider';
import A4SheetScaler from './A4SheetScaler';
import MobileCustomSelect from './mobile/MobileCustomSelect';
import { useRegisterMobileSubTabs } from '../utils/mobileSubTabBus';
import JoinedExportBar from './JoinedExportBar';
import ReportSectionDrawer, { ReportEditModeBar } from './ReportSectionDrawer';
import ReportEditableZone, { renderBlocksWithEditZones } from './ReportEditableZone';
import KhmerRichTextarea from './KhmerRichTextarea';
import KhmerInlineFormatted from './KhmerInlineFormatted';
import KhmerJustifiedLine from './KhmerJustifiedLine';
import {
  subscribeKhmerFontReady,
  getKhmerFontVersion,
  computeKhmerParagraphFlowLines
} from '../utils/khmerJustifyEngine';
import {
  DOC_FONTS,
  DOC_A4_METRICS,
  DOC_TYPOGRAPHY,
  getSingleLineAutoFitStyle,
  getDottedBlankStyle
} from '../utils/documentTypographyStandard';
import { computePcDockedLayout } from '../utils/pcDockedLayout';
import { useDockedEditViewport } from '../utils/useDockedEditViewport';
import { INITIAL_PRIMARY_STATS_2026 } from '../utils/schoolAdminData';
import { buildSharedTeacherRoster } from '../utils/crossModuleSync';
import { toKhmerDigits } from '../utils/khmerNumerals';
import {
  KHMER_SOLAR_MONTHS,
  getMonthEndReportDates,
  getLiveTodayKhmerDates,
  replaceOpeningParagraphDatePhrase
} from '../utils/khmerCalendar';
import { useLiveTodayKey } from '../utils/useLiveTodayKey';
import { cleanFillableInput, isBlankOrDotPlaceholder } from '../utils/fillableFieldHelpers';
import { exportGenericAdminDocToWord } from '../utils/wordExporter';
import { exportGenericAdminSheetToExcel } from '../utils/excelExporter';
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
const MINUTES_A4 = DOC_A4_METRICS.portrait;
const DEFAULT_BLANK_ATTENDANCE_ROWS = 18;
const ATTENDANCE_DOTTED_LINE_FILL = '.'.repeat(240);
const ATTENDANCE_DOTTED_LINE_1_EXCEL = `ស្ដីពី៖${'.'.repeat(191)}`;
const ATTENDANCE_DOTTED_LINE_2_EXCEL = '.'.repeat(200);
const ATTENDANCE_DOTTED_LINE_1_WORD = `ស្ដីពី៖${'.'.repeat(162)}`;
const ATTENDANCE_DOTTED_LINE_2_WORD = '.'.repeat(172);

function buildBlankAttendanceRows(monthKey = '2026-06', count = DEFAULT_BLANK_ATTENDANCE_ROWS) {
  return Array.from({ length: count }, (_, idx) => ({
    id: `att-${monthKey}-blank-${idx + 1}`,
    name: '',
    gender: '',
    role: '',
    status: 'វត្តមាន',
    phone: '',
    note: ''
  }));
}

function buildAttendanceBlankDates(monthKey = '2026-06', useKhmerNumerals = true) {
  const dates = getMonthEndReportDates(monthKey, { useKhmerNumerals });
  return {
    blankLunar: `ថ្ងៃ................ ខែ........... ឆ្នាំ${dates.zodiac} ${dates.sak} ព.ស.${dates.beYear}`,
    blankSolar: `កំពង់ចាម ត្រូវនឹងថ្ងៃទី.......... ខែ.......... ឆ្នាំ${dates.yearKhmer}`,
    monthLunar: dates.lunarDateText,
    monthSolar: dates.solarDateTextFinance
  };
}

function resolveAttendanceDateDisplay(rawVal, fallbackDotted) {
  const s = String(rawVal ?? '').trim();
  if (!s) return fallbackDotted;
  if (isBlankOrDotPlaceholder(s)) {
    // Keep explicit structured dotted template if user saved one, otherwise default source format
    return /ថ្ងៃ|កំពង់ចាម/.test(s) ? s : fallbackDotted;
  }
  return s;
}

function isUntouchedLegacyAutoStaff(attendees, liveSchoolStaff) {
  if (!Array.isArray(attendees) || attendees.length === 0) return false;
  const baselineSources = [
    INITIAL_PRIMARY_STATS_2026.managementStaff || [],
    Array.isArray(liveSchoolStaff) ? liveSchoolStaff : []
  ].filter((src) => src.length > 0);
  return baselineSources.some((src) => {
    if (attendees.length !== src.length) return false;
    return attendees.every((att, idx) => {
      const ref = src[idx];
      return (
        String(att?.name || '').trim() === String(ref?.name || '').trim() &&
        !String(att?.phone || '').trim() &&
        !String(att?.note || '').trim() &&
        (att?.status || 'វត្តមាន') === 'វត្តមាន'
      );
    });
  });
}

const MINUTES_EDIT_SECTIONS = [
  { id: 'title', shortLabel: 'ប្រធានបទ', label: 'ក្បាលឯកសារ និងប្រធានបទប្រជុំ' },
  { id: 'opening', shortLabel: 'សេចក្ដីផ្ដើម', label: 'សេចក្ដីផ្ដើមប្រជុំ (ពេលវេលា ប្រធាន សមាសភាព)' },
  { id: 'agenda', shortLabel: 'របៀបវារៈ', label: 'របៀបវារៈប្រជុំ' },
  { id: 'preface', shortLabel: 'កិច្ចចាប់ផ្ដើម', label: 'កិច្ចចាប់ផ្ដើម / នមស្ការ និងមតិស្វាគមន៍' },
  { id: 'discussions', shortLabel: 'ខ្លឹមសារពិភាក្សា', label: 'ខ្លឹមសារពិភាក្សាតាមរបៀបវារៈ' },
  { id: 'closing', shortLabel: 'បិទអង្គប្រជុំ', label: 'ការអានកំណត់ហេតុឡើងវិញ និងម៉ោងបញ្ចប់' },
  { id: 'signatures', shortLabel: 'ហត្ថលេខា', label: 'កាលបរិច្ឆេទ និងហត្ថលេខា' }
];

const MINUTES_SECTION_LABELS = Object.fromEntries(
  MINUTES_EDIT_SECTIONS.map((s) => [s.id, s.shortLabel || s.label])
);

function formatDiscussionWithBoldLead(text = '') {
  const s = String(text ?? '');
  if (!s.trim() || /^\*\*/.test(s.trim())) return s;
  return s.replace(/^(\s*)(របៀបវារៈទី[០-៩0-9]+\s*៖)/, '$1**$2**');
}

function makeMinutesDraft(minutes) {
  return {
    ...minutes,
    agendaText: (minutes.agendaItems || []).join('\n'),
    discussionsText: (minutes.discussions || []).join('\n\n')
  };
}

function serializeMinutesDraft(draft) {
  const { agendaText, discussionsText, ...rest } = draft;
  return {
    ...rest,
    agendaItems: String(agendaText || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean),
    discussions: String(discussionsText || '').split(/\r?\n\s*\r?\n/).map((s) => s.trim()).filter(Boolean)
  };
}

function getMeetingMinutesStorageKey(monthKey = '2026-06') {
  return `meeting-minutes-${monthKey || '2026-06'}`;
}

function buildDefaultMeetingState(monthKey = '2026-06', liveDates = null) {
  const [yStr, mStr] = String(monthKey || '2026-06').split('-');
  const y = parseInt(yStr, 10) || 2026;
  const m = Math.max(1, Math.min(12, parseInt(mStr, 10) || 6));
  const monthName = KHMER_SOLAR_MONTHS[m - 1] || 'មិថុនា';
  const todayDates = liveDates || getLiveTodayKhmerDates(new Date());

  const attendees = buildBlankAttendanceRows(monthKey, DEFAULT_BLANK_ATTENDANCE_ROWS);

  return {
    id: `admin-${getMeetingMinutesStorageKey(monthKey)}`,
    meetingMinutesV1: true,
    attendanceTemplateV2: true,
    attendanceCustomized: false,
    monthKey,
    minutes: {
      autoLiveDate: true,
      leftLine1: 'មន្ទីរធម្មការនិងសាសនាខេត្តកំពង់ចាម',
      leftLine2: 'ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង',
      leftLine3: 'ក្រុងកំពង់ចាម',
      attendanceLeftLine1: 'មន្ទីរធម្មការនិងសាសនាខេត្តកំពង់ចាម',
      attendanceLeftLine2: 'ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង',
      attendanceLeftLine3: 'ក្រុងកំពង់ចាម',
      attendanceSubject: '',
      attendanceSubjectLine2: '',
      attendanceLunarDate: '',
      attendanceSolarDate: '',
      attendanceSignerTitle: 'អ្នកយកវត្តមាន',
      titleLine1: 'កំណត់ហេតុប្រជុំ',
      titleLine2: 'ស្ដីពី',
      subject: `អនុវត្តការងារប្រចាំខែ${monthName} ឆ្នាំ${toKhmerDigits(y)}`,
      schoolSubtitle: 'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម ខេត្តកំពង់ចាម',
      openingParagraph: `នៅរសៀលម៉ោងបួននិងដប់នាទី ${todayDates.formalOpeningDatePhrase} សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម ខេត្តកំពង់ចាម បានបើកកិច្ចប្រជុំពិភាក្សាស្តីពី ការអនុវត្តការងារប្រចាំខែ${monthName} ឆ្នាំ${toKhmerDigits(y)} ក្រោមអធិបតីភាព ព្រះបុណ្ណមេធា វ៉ាន់ សុក ព្រះនាយកសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម និងមានសមាសភាពចូលរួមពីមន្ត្រី លោកគ្រូ អ្នកគ្រូ ប្រមាណ ដប់បួន អង្គ/នាក់។ កិច្ចប្រជុំនេះផ្តោតសំខាន់លើរបៀបវារៈចំនួន ៤ គឺ៖`,
      agendaItems: [
        '១. ពង្រឹងការបង្រៀន និងរៀន ក្រមសីលធម៌',
        '២. បូកសរុបវត្តមានសិស្ស គ្រូ មន្ត្រី',
        '៣. ពិភាក្សាលើបញ្ហាការប្រឈមក្នុងការអនុវត្តការងារ',
        '៤. លើកទិសដៅលើការងារត្រូវអនុវត្តខែបន្ទាប់'
      ],
      prefaceParagraph:
        'ជាកិច្ចចាប់ផ្ដើម ព្រះបុណ្ណមេធា វ៉ាន់ សុក ប្រធានអង្គប្រជុំ បានដឹកនាំនមស្ការព្រះរតនត្រ័យដោយសង្ខេប។ បន្ទាប់មកមានមតិស្វាគមន៍ទៅកាន់អង្គប្រជុំ ហើយបើកកិច្ចប្រជុំពិភាក្សាលើរបៀបវារៈខាងលើដូចខាងក្រោម៖',
      discussions: [
        'របៀបវារៈទី១៖ ជាកិច្ចចាប់ផ្ដើម ព្រះបុណ្ណមេធា វ៉ាន់ សុក ព្រះនាយកសាលា និងជាព្រះប្រធានអង្គប្រជុំ បានលើកឡើងពីការពង្រឹងវិន័យ សីលធម៌ និងគុណភាពបង្រៀនប្រចាំថ្ងៃ។',
        'របៀបវារៈទី២៖ ក្រុមការងាររដ្ឋបាលបានរាយការណ៍បូកសរុបវត្តមានសមណសិស្ស គ្រូបង្រៀន និងមន្ត្រីប្រចាំខែ។',
        'របៀបវារៈទី៣៖ អង្គប្រជុំបានពិភាក្សា និងស្វែងរកដំណោះស្រាយលើបញ្ហាប្រឈមក្នុងការបង្រៀន និងការគ្រប់គ្រងថ្នាក់រៀន។',
        'របៀបវារៈទី៤៖ អង្គប្រជុំបានឯកភាពលើកទិសដៅការងារសម្រាប់អនុវត្តក្នុងខែបន្ទាប់។'
      ],
      closingParagraph:
        'មុននឹងបញ្ចប់កិច្ចពិភាក្សា អ្នកកត់ត្រាក៏បានអានកំណត់ហេតុឡើងវិញដល់អង្គប្រជុំ ក្រោយពីបានស្តាប់ការអានកំណត់ហេតុរួចហើយ សមាសភាពចូលរួមក៏បានចុះហត្ថលេខាលើបញ្ជីវត្តមានប្រជុំ ប្រធានអង្គប្រជុំក៏បានចុះហត្ថលេខាលើកំណត់ហេតុប្រជុំ។ ជាចុងក្រោយប្រធានអង្គប្រជុំបានថ្លែងអំណរគុណដល់សមាសភាពចូលរួម ហើយបិទអង្គប្រជុំនិងផ្សាយមេត្តាធម៌ជាកិច្ចបញ្ចប់កម្មវិធីប្រជុំ។',
      endTimeParagraph:
        'អង្គប្រជុំបានបញ្ចប់នៅវេលាម៉ោងប្រាំ និងដប់ប្រាំពីរនាទី នាថ្ងៃខែឆ្នាំដដែល ក្រោមបរិយាកាសរីករាយ និងស្និទ្ធស្នាលប្រកបដោយស្មារតីឯកភាព និងការទទួលខុសត្រូវខ្ពស់។',
      lunarDate: todayDates.lunarDateText,
      solarDate: todayDates.solarDateWat,
      secretaryTitle: 'អ្នកធ្វើកំណត់ហេតុ',
      chairSeenLine: 'បានឃើញ និងឯកភាព',
      chairTitle: 'ប្រធានអង្គប្រជុំ'
    },
    attendees
  };
}

const thStyle = {
  fontFamily: MOUL_FONT,
  fontWeight: 400,
  fontSize: 14,
  textAlign: 'center',
  verticalAlign: 'middle',
  padding: '5px 4px',
  height: 34,
  color: '#000000',
  background: 'transparent'
};

const tdStyle = {
  fontFamily: SIEMREAP_FONT,
  fontWeight: 400,
  fontSize: 14,
  verticalAlign: 'middle',
  padding: '4px 6px',
  height: 34,
  color: '#000000',
  background: 'transparent'
};

function OfficialMeetingMinutesDocument({
  id = 'printable-meeting-minutes-document',
  data,
  useKhmerNumerals = true,
  editMode = false,
  canEdit = false,
  activeEditSection = null,
  onSelectEditSection = null,
  isMobile = false
}) {
  const m = data.minutes;
  const measureContainerRef = useRef(null);
  const measureHeaderRef = useRef(null);
  const [measuredHeights, setMeasuredHeights] = useState(null);
  const [measuredHeaderHeight, setMeasuredHeaderHeight] = useState(290);
  const [fontVersion, setFontVersion] = useState(() => getKhmerFontVersion());

  useEffect(() => subscribeKhmerFontReady(setFontVersion), []);

  const fmt = (n) => (useKhmerNumerals ? toKhmerDigits(n) : String(n));
  const T = DOC_TYPOGRAPHY;

  const { page1HeaderNode, flowBlocks } = useMemo(() => {
    if (!m || fontVersion < 0) return { page1HeaderNode: null, flowBlocks: [] };

    const leftLine1Fit = getSingleLineAutoFitStyle(m.leftLine1, {
      baseFontSize: T.orgLeft.screenPx,
      maxChars: 34,
      minFontSize: 12.2
    });
    const leftLine2Fit = getSingleLineAutoFitStyle(m.leftLine2, {
      baseFontSize: T.orgLeft.subLinePx,
      maxChars: 36,
      minFontSize: 12
    });
    const leftLine3Fit = getSingleLineAutoFitStyle(m.leftLine3, {
      baseFontSize: T.orgLeft.subLinePx,
      maxChars: 36,
      minFontSize: 12
    });

    const headerNode = (
      <ReportEditableZone
        editMode={editMode}
        canEdit={canEdit}
        sectionId="title"
        label={MINUTES_SECTION_LABELS.title}
        activeSectionId={activeEditSection}
        onSelectSection={onSelectEditSection}
        isMobile={isMobile}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
          <div style={{ width: '55%', textAlign: 'center', paddingTop: 10, lineHeight: T.orgLeft.lineHeight }}>
            <img
              src="/logo-red.png"
              alt="Logo"
              style={{ width: 68, height: 68, objectFit: 'contain', display: 'block', margin: '0 auto 5px' }}
            />
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, ...leftLine1Fit }}>{m.leftLine1}</div>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, ...leftLine2Fit }}>{m.leftLine2}</div>
            {m.leftLine3 ? (
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, ...leftLine3Fit }}>{m.leftLine3}</div>
            ) : null}
          </div>
          <div style={{ width: '43%', textAlign: 'center', lineHeight: T.kingdom.lineHeight }}>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: T.kingdom.screenPx, whiteSpace: 'nowrap' }}>
              ព្រះរាជាណាចក្រកម្ពុជា
            </div>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: T.motto.screenPx, whiteSpace: 'nowrap' }}>
              ជាតិ{'\u00A0\u00A0'}សាសនា{'\u00A0\u00A0'}ព្រះមហាក្សត្រ
            </div>
            <div style={{ marginTop: 2 }}>
              <KhmerRoyalDivider width={114} height={8} color="#000000" />
            </div>
          </div>
        </div>

        <div style={{ textAlign: 'center', marginBottom: 12, lineHeight: T.titleMain.lineHeight }}>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: T.titleMain.screenPx }}>{m.titleLine1}</div>
          {m.titleLine2 ? (
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: T.titleSub.screenPx }}>{m.titleLine2}</div>
          ) : null}
          {m.subject ? (
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: T.titleSub.screenPx }}>{m.subject}</div>
          ) : null}
          {m.schoolSubtitle ? (
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: T.titleSchool.screenPx }}>
              {m.schoolSubtitle}
            </div>
          ) : null}
        </div>
      </ReportEditableZone>
    );

    const blocks = [];
    const pushFlowParagraphs = (paragraphs, { idPrefix, editSectionId, marginBottom = T.body.paragraphGapPx }) => {
      const cleanParas = (paragraphs || []).filter((p) => String(p ?? '').trim().length > 0);
      if (!cleanParas.length) return;
      const lineItems = computeKhmerParagraphFlowLines({
        paragraphs: cleanParas,
        idPrefix,
        maxWidthPx: MINUTES_A4.contentWidthPx,
        firstLineIndent: T.body.firstLineIndentPx,
        fontSize: T.body.screenPx,
        lineHeight: T.body.lineHeight,
        fontFamily: SIEMREAP_FONT,
        moulFontFamily: MOUL_FONT,
        paragraphMarginBottom: marginBottom,
        blankLineHeightPx: 18
      });
      lineItems.forEach((item) => {
        if (item.kind === 'blank') {
          blocks.push({
            id: item.id,
            editSectionId,
            isFlowLine: true,
            estPx: item.estPx,
            node: <div key={item.id} aria-hidden="true" style={{ height: item.heightPx }} />
          });
        } else {
          blocks.push({
            id: item.id,
            editSectionId,
            isFlowLine: true,
            estPx: item.estPx,
            node: (
              <KhmerJustifiedLine
                key={item.id}
                line={item.line}
                spaceW={item.spaceW}
                leftIndent={item.leftIndent}
                marginBottom={item.marginBottom}
                fontSize={T.body.screenPx}
                lineHeight={T.body.lineHeight}
                fontFamily={SIEMREAP_FONT}
                moulFontFamily={MOUL_FONT}
              />
            )
          });
        }
      });
    };

    // 1. Opening paragraph
    pushFlowParagraphs([m.openingParagraph], { idPrefix: 'min-open', editSectionId: 'opening' });

    // 2. Agenda items (indented bold list)
    const agendaList = (m.agendaItems || []).filter((item) => String(item || '').trim().length > 0);
    agendaList.forEach((item, idx) => {
      const isLast = idx === agendaList.length - 1;
      blocks.push({
        id: `min-agenda-${idx}`,
        editSectionId: 'agenda',
        estPx: 30,
        node: (
          <div
            key={`min-agenda-${idx}`}
            style={{
              paddingLeft: 42,
              fontFamily: SIEMREAP_FONT,
              fontSize: T.body.screenPx,
              fontWeight: 700,
              lineHeight: 1.72,
              marginBottom: isLast ? 8 : 2
            }}
          >
            <KhmerInlineFormatted text={item} />
          </div>
        )
      });
    });

    // 3. Preface paragraph
    if (String(m.prefaceParagraph || '').trim()) {
      pushFlowParagraphs([m.prefaceParagraph], { idPrefix: 'min-preface', editSectionId: 'preface' });
    } else if (editMode) {
      blocks.push({
        id: 'min-preface-empty',
        editSectionId: 'preface',
        estPx: 26,
        node: <div key="min-preface-empty" style={{ minHeight: 24, marginBottom: 6 }} />
      });
    }

    // 4. Discussions
    const discList = (m.discussions || [])
      .map((d) => formatDiscussionWithBoldLead(d))
      .filter((d) => String(d || '').trim().length > 0);
    if (discList.length > 0) {
      pushFlowParagraphs(discList, { idPrefix: 'min-disc', editSectionId: 'discussions' });
    } else if (editMode) {
      blocks.push({
        id: 'min-disc-empty',
        editSectionId: 'discussions',
        estPx: 26,
        node: <div key="min-disc-empty" style={{ minHeight: 24, marginBottom: 6 }} />
      });
    }

    // 5. Closing & End-time paragraphs
    const closingParas = [m.closingParagraph, m.endTimeParagraph].filter((p) => String(p || '').trim().length > 0);
    if (closingParas.length > 0) {
      pushFlowParagraphs(closingParas, { idPrefix: 'min-close', editSectionId: 'closing', marginBottom: 8 });
    } else if (editMode) {
      blocks.push({
        id: 'min-close-empty',
        editSectionId: 'closing',
        estPx: 26,
        node: <div key="min-close-empty" style={{ minHeight: 24, marginBottom: 6 }} />
      });
    }

    // 6. Dual Signatures (atomic block — never split mid-signature)
    const lunarFit = getSingleLineAutoFitStyle(m.lunarDate, {
      baseFontSize: T.signatureDate.screenPx,
      maxChars: 48,
      minFontSize: 12.5
    });
    const solarFit = getSingleLineAutoFitStyle(m.solarDate, {
      baseFontSize: T.signatureDate.screenPx,
      maxChars: 46,
      minFontSize: 12.5
    });
    blocks.push({
      id: 'min-signatures',
      editSectionId: 'signatures',
      estPx: 145,
      node: (
        <div
          key="min-signatures"
          className="signature-block avoid-break"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            marginTop: 18,
            paddingBottom: 24,
            lineHeight: T.signatureDate.lineHeight
          }}
        >
          <div style={{ width: '44%', textAlign: 'center', paddingTop: 22 }}>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: T.motto.screenPx, whiteSpace: 'nowrap' }}>
              {m.chairSeenLine}
            </div>
            <div
              style={{
                fontFamily: MOUL_FONT,
                fontWeight: 400,
                fontSize: T.signatureTitle.screenPx,
                marginTop: 6,
                whiteSpace: 'nowrap'
              }}
            >
              {m.chairTitle}
            </div>
          </div>
          <div style={{ width: '54%', textAlign: 'center' }}>
            <div style={{ fontFamily: SIEMREAP_FONT, ...lunarFit }}>{m.lunarDate}</div>
            <div style={{ fontFamily: SIEMREAP_FONT, ...solarFit }}>{m.solarDate}</div>
            <div
              style={{
                fontFamily: MOUL_FONT,
                fontWeight: 400,
                fontSize: T.signatureTitle.screenPx,
                marginTop: 5,
                whiteSpace: 'nowrap'
              }}
            >
              {m.secretaryTitle}
            </div>
          </div>
        </div>
      )
    });

    return { page1HeaderNode: headerNode, flowBlocks: blocks };
  }, [m, fontVersion, editMode, canEdit, activeEditSection, onSelectEditSection, isMobile, T]);

  useLayoutEffect(() => {
    const measureNow = () => {
      const el = measureContainerRef.current;
      if (!el) return;
      const children = Array.from(el.children);
      const elRect = el.getBoundingClientRect();
      const scaleFactor = el.offsetWidth > 0 && elRect.width > 0 ? elRect.width / el.offsetWidth : 1;
      const getH = (node) => {
        if (!node) return 0;
        const r = node.getBoundingClientRect();
        return scaleFactor > 0 ? r.height / scaleFactor : r.height;
      };
      const heights = children.map(getH);
      setMeasuredHeights((prev) => {
        if (prev && prev.length === heights.length && prev.every((v, i) => Math.abs(v - heights[i]) <= 0.5)) {
          return prev;
        }
        return heights;
      });
      if (measureHeaderRef.current) {
        const hdrH = Math.max(200, getH(measureHeaderRef.current));
        setMeasuredHeaderHeight((prev) => (Math.abs(prev - hdrH) > 0.5 ? hdrH : prev));
      }
    };
    measureNow();
    if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
      document.fonts.ready.then(measureNow).catch(() => {});
    }
  }, [flowBlocks, fontVersion]);

  const pages = useMemo(() => {
    if (!page1HeaderNode) return [];
    const maxPageH = MINUTES_A4.maxContentHeightPx;
    const firstPageAvailablePx = Math.max(240, maxPageH - measuredHeaderHeight - 6);
    const allPages = [[{ id: '__p1_header__', node: page1HeaderNode }]];
    let currentPage = allPages[0];
    let usedPx = 0;
    let currentLimitPx = firstPageAvailablePx;

    const getBlockH = (idx) => {
      const blk = flowBlocks[idx];
      if (measuredHeights && measuredHeights[idx] > 0) {
        return blk?.isFlowLine ? measuredHeights[idx] : measuredHeights[idx] + 2;
      }
      return blk?.estPx || 28;
    };

    for (let i = 0; i < flowBlocks.length; i++) {
      const blk = flowBlocks[i];
      const h = getBlockH(i);
      if (usedPx > 0 && usedPx + h > currentLimitPx) {
        currentPage = [];
        allPages.push(currentPage);
        usedPx = 0;
        currentLimitPx = maxPageH;
      }
      currentPage.push({
        id: blk.id,
        editSectionId: blk.editSectionId,
        node: blk.node
      });
      usedPx += h;
    }
    return allPages;
  }, [page1HeaderNode, flowBlocks, measuredHeights, measuredHeaderHeight]);

  const totalPages = pages.length;

  return (
    <div
      id={id}
      className="admin-multi-page-wrapper"
      data-orientation="portrait"
      style={{
        width: `${MINUTES_A4.widthPx}px`,
        margin: '0 auto',
        background: 'transparent',
        padding: 0,
        boxShadow: 'none',
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 18
      }}
    >
      {/* Hidden DOM Measurement Probe (exact 682px inner width matching 794 - 56*2) */}
      <div
        aria-hidden="true"
        className="admin-a4-measure-probe"
        style={{
          position: 'fixed',
          top: 0,
          left: -10000,
          width: MINUTES_A4.contentWidthPx,
          minWidth: MINUTES_A4.contentWidthPx,
          maxWidth: MINUTES_A4.contentWidthPx,
          visibility: 'hidden',
          pointerEvents: 'none',
          fontFamily: SIEMREAP_FONT,
          fontSize: T.body.screenPx,
          lineHeight: T.body.lineHeight
        }}
      >
        <div ref={measureHeaderRef} style={{ display: 'flow-root' }}>
          {page1HeaderNode}
        </div>
        <div ref={measureContainerRef}>
          {flowBlocks.map((b) => (
            <div key={`m-${b.id}`} style={{ display: 'flow-root' }}>
              {b.node}
            </div>
          ))}
        </div>
      </div>

      {/* Rendered Pure-White Discrete A4 Pages (Word-Style Line-by-Line Pagination) */}
      {pages.map((pageBlocks, idx) => {
        const pageNum = idx + 1;
        const isLastPage = pageNum === totalPages;
        return (
          <div
            key={pageNum}
            className={`admin-a4-page-sheet${isLastPage ? ' is-last-page' : ''}`}
            data-orientation="portrait"
            style={{
              position: 'relative',
              width: MINUTES_A4.widthPx,
              minWidth: MINUTES_A4.widthPx,
              maxWidth: MINUTES_A4.widthPx,
              height: MINUTES_A4.heightPx,
              minHeight: MINUTES_A4.heightPx,
              maxHeight: MINUTES_A4.heightPx,
              background: '#ffffff',
              overflow: 'hidden',
              boxShadow: '0 10px 28px rgba(15, 23, 42, 0.16), 0 0 0 1px rgba(0, 0, 0, 0.06)',
              borderRadius: 2,
              boxSizing: 'border-box',
              fontFamily: SIEMREAP_FONT,
              fontSize: T.body.screenPx,
              lineHeight: T.body.lineHeight,
              color: '#000000',
              margin: '0 auto',
              flexShrink: 0,
              WebkitPrintColorAdjust: 'exact',
              printColorAdjust: 'exact'
            }}
          >
            <div
              style={{
                position: 'relative',
                zIndex: 1,
                padding: `${MINUTES_A4.padTopPx}px ${MINUTES_A4.padRightPx}px ${MINUTES_A4.padBottomPx}px ${MINUTES_A4.padLeftPx}px`,
                width: '100%',
                height: '100%',
                boxSizing: 'border-box',
                overflow: 'hidden'
              }}
            >
              {renderBlocksWithEditZones(pageBlocks, {
                editMode,
                canEdit,
                activeSectionId: activeEditSection,
                onSelectSection: onSelectEditSection,
                sectionLabels: MINUTES_SECTION_LABELS,
                isMobile
              })}
            </div>

            {totalPages > 1 && (
              <div
                style={{
                  position: 'absolute',
                  bottom: 18,
                  left: 0,
                  right: 0,
                  textAlign: 'center',
                  fontFamily: SIEMREAP_FONT,
                  fontSize: T.pageFooter.screenPx,
                  color: '#000000',
                  pointerEvents: 'none'
                }}
              >
                ទំព័រទី{fmt(pageNum)} នៃ{fmt(totalPages)}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function OfficialMeetingAttendanceDocument({
  id = 'printable-meeting-attendance-document',
  data,
  currentMonthKey = '2026-06',
  useKhmerNumerals,
  canEdit = false,
  onInlineSaveAttendee = null,
  onDeleteAttendee = null,
  onOpenHeaderEdit = null
}) {
  const [editingRowId, setEditingRowId] = useState(null);
  const [rowDraft, setRowDraft] = useState(null);
  const m = data.minutes;
  const attendees = data.attendees || [];
  const fmt = (n) => (useKhmerNumerals ? toKhmerDigits(n) : String(n));

  const canInline = Boolean(canEdit && onInlineSaveAttendee);
  const canEditHeader = Boolean(canEdit && onOpenHeaderEdit);
  const activeDraft =
    canInline && rowDraft && attendees.some((a) => a.id === rowDraft.rowId) ? rowDraft : null;
  const activeEditingId = activeDraft ? editingRowId : null;

  const closeEdit = () => {
    setEditingRowId(null);
    setRowDraft(null);
  };

  const commitEdit = () => {
    if (!activeDraft || !onInlineSaveAttendee) return closeEdit();
    onInlineSaveAttendee(activeDraft.rowId, activeDraft.values);
    closeEdit();
  };

  const attLeft1 = m.attendanceLeftLine1 || 'មន្ទីរធម្មការនិងសាសនាខេត្តកំពង់ចាម';
  const attLeft2 = m.attendanceLeftLine2 || 'ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង';
  const attLeft3 = m.attendanceLeftLine3 ?? 'ក្រុងកំពង់ចាម';
  const attSignerTitle = m.attendanceSignerTitle || 'អ្នកយកវត្តមាន';
  const attSubject1 = cleanFillableInput(m.attendanceSubject).trim();
  const attSubject2 = cleanFillableInput(m.attendanceSubjectLine2).trim();
  const hasTypedSubject = Boolean(attSubject1 || attSubject2);
  const blankDates = buildAttendanceBlankDates(currentMonthKey, useKhmerNumerals);
  const attLunarDisplay = resolveAttendanceDateDisplay(m.attendanceLunarDate, blankDates.blankLunar);
  const attSolarDisplay = resolveAttendanceDateDisplay(m.attendanceSolarDate, blankDates.blankSolar);

  return (
    <div
      id={id}
      className="printable-document"
      data-orientation="portrait"
      data-print-unwrap-zones="true"
      style={{ background: '#ffffff', color: '#000000', fontFamily: SIEMREAP_FONT, fontSize: 12.8, lineHeight: 1.7 }}
    >
        {/* Authentic Top-Centered Kingdom + Left-Below Ministry/School (Source 03. តារាងវត្តមានចុះវត្តមានប្រជុំ.xlsx) */}
        <div
          onDoubleClick={canEditHeader ? onOpenHeaderEdit : undefined}
          title={canEditHeader ? 'ចុចពីរដងដើម្បីកែក្បាលឯកសារ និងប្រធានបទ' : undefined}
          style={canEditHeader ? { cursor: 'pointer' } : undefined}
        >
          <div style={{ textAlign: 'center', lineHeight: 1.45, marginBottom: 2 }}>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14.5 }}>ព្រះរាជាណាចក្រកម្ពុជា</div>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14 }}>ជាតិ{'\u00A0\u00A0'}សាសនា{'\u00A0\u00A0'}ព្រះមហាក្សត្រ</div>
            <div style={{ marginTop: 1 }}>
              <KhmerRoyalDivider width={116} height={9} color="#000000" />
            </div>
          </div>

          <div style={{ marginBottom: 4, lineHeight: 1.42, textAlign: 'left' }}>
            <div style={{ display: 'inline-block', textAlign: 'center' }}>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.2 }}>{attLeft1}</div>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.2 }}>{attLeft2}</div>
              {attLeft3 ? <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.2 }}>{attLeft3}</div> : null}
            </div>
          </div>

          <div style={{ textAlign: 'center', marginBottom: 6 }}>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 15, lineHeight: 1.5, marginBottom: 3 }}>
              បញ្ជីវត្តមានអង្គប្រជុំ
            </div>

            {hasTypedSubject ? (
              <div style={{ fontFamily: SIEMREAP_FONT, fontSize: 14.2, textAlign: 'left', lineHeight: 1.65 }}>
                <div>ស្ដីពី៖ {attSubject1}</div>
                {attSubject2 ? <div>{attSubject2}</div> : null}
              </div>
            ) : (
              <div style={{ fontFamily: SIEMREAP_FONT, fontSize: 14.2, textAlign: 'left', lineHeight: 1.56 }}>
                <div style={{ display: 'flex', alignItems: 'baseline', width: '100%' }}>
                  <span style={{ whiteSpace: 'nowrap', flexShrink: 0 }}>ស្ដីពី៖</span>
                  <span
                    style={{
                      ...getDottedBlankStyle('body'),
                      flex: 1,
                      minWidth: 0,
                      display: 'block',
                      overflow: 'hidden',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {ATTENDANCE_DOTTED_LINE_FILL}
                  </span>
                </div>
                <div
                  style={{
                    ...getDottedBlankStyle('body'),
                    width: '100%',
                    overflow: 'hidden',
                    whiteSpace: 'nowrap'
                  }}
                >
                  {ATTENDANCE_DOTTED_LINE_FILL}
                </div>
              </div>
            )}
          </div>
        </div>

        <table
          className={`official-grid new-module-print-table${canInline ? ' has-inline-action-col' : ''}`}
          style={{ width: '100%', tableLayout: 'fixed' }}
        >
          <colgroup>
            <col style={{ width: '7%' }} />
            <col style={{ width: '22.4%' }} />
            <col style={{ width: '9.3%' }} />
            <col style={{ width: '25.5%' }} />
            <col style={{ width: '20.6%' }} />
            <col style={{ width: '15.2%' }} />
            <InlineActionCol show={canInline} width={30} />
          </colgroup>
          <thead>
            <tr>
              <th style={thStyle}>ល.រ</th>
              <th style={thStyle}>គោត្តនាម-នាម</th>
              <th style={thStyle}>ភេទ</th>
              <th style={thStyle}>តួនាទី</th>
              <th style={thStyle}>លេខទូរសព្ទ</th>
              <th style={thStyle}>ហត្ថលេខា</th>
              <InlineActionTh show={canInline} width={30} />
            </tr>
          </thead>
          <tbody>
            {attendees.map((a, idx) => {
              const isEditing = canInline && activeEditingId === a.id;
              const startEdit = (focus = 'name') => {
                if (!canInline || isEditing) return;
                setEditingRowId(a.id);
                setRowDraft({
                  rowId: a.id,
                  focus,
                  values: {
                    name: a.name || '',
                    gender: a.gender || '',
                    role: a.role || '',
                    phone: a.phone || '',
                    status: a.status || 'វត្តមាន',
                    note: a.note || ''
                  }
                });
              };
              const setVal = (field, val) =>
                setRowDraft((prev) => (prev ? { ...prev, values: { ...prev.values, [field]: val } } : prev));
              return (
                <tr
                  key={a.id}
                  onDoubleClick={
                    canInline && !isEditing
                      ? (e) => {
                          const td = e.target.closest ? e.target.closest('td') : null;
                          const idxCol = td ? Array.prototype.indexOf.call(td.parentNode.children, td) : 1;
                          const fields = ['no', 'name', 'gender', 'role', 'phone', 'note'];
                          const focus = fields[idxCol] && fields[idxCol] !== 'no' ? fields[idxCol] : 'name';
                          startEdit(focus);
                        }
                      : undefined
                  }
                  title={canInline && !isEditing ? 'ចុចពីរដងដើម្បីកែជួរនេះ' : undefined}
                  style={canInline && !isEditing ? { cursor: 'pointer' } : undefined}
                >
                  <td style={{ ...tdStyle, textAlign: 'center' }}>{fmt(idx + 1)}</td>
                  <td style={{ ...tdStyle, textAlign: 'left', padding: isEditing ? '2px 4px' : tdStyle.padding }}>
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
                      a.name
                    )}
                  </td>
                  <td style={{ ...tdStyle, textAlign: 'center', padding: isEditing ? '2px 3px' : tdStyle.padding }}>
                    {isEditing && activeDraft ? (
                      <InlineCellSelect
                        align="center"
                        value={activeDraft.values.gender}
                        options={['', 'បព្វជិត', 'ប្រុស', 'ស្រី']}
                        onChange={(v) => setVal('gender', v)}
                        onEnter={commitEdit}
                        onEscape={closeEdit}
                        autoFocus={activeDraft.focus === 'gender'}
                      />
                    ) : (
                      a.gender
                    )}
                  </td>
                  <td style={{ ...tdStyle, textAlign: 'left', padding: isEditing ? '2px 4px' : tdStyle.padding }}>
                    {isEditing && activeDraft ? (
                      <InlineCellInput
                        align="left"
                        value={activeDraft.values.role}
                        onChange={(v) => setVal('role', v)}
                        onEnter={commitEdit}
                        onEscape={closeEdit}
                        autoFocus={activeDraft.focus === 'role'}
                      />
                    ) : (
                      a.role
                    )}
                  </td>
                  <td style={{ ...tdStyle, textAlign: 'center', padding: isEditing ? '2px 4px' : tdStyle.padding }}>
                    {isEditing && activeDraft ? (
                      <InlineCellInput
                        align="center"
                        value={activeDraft.values.phone}
                        onChange={(v) => setVal('phone', v)}
                        onEnter={commitEdit}
                        onEscape={closeEdit}
                        autoFocus={activeDraft.focus === 'phone'}
                      />
                    ) : (
                      a.phone || ''
                    )}
                  </td>
                  <td style={{ ...tdStyle, textAlign: 'center', padding: isEditing ? '2px 4px' : tdStyle.padding }}>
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
                      a.note
                    )}
                  </td>
                  <InlineActionTd
                    show={canInline}
                    isEditing={isEditing}
                    onDone={commitEdit}
                    onDelete={onDeleteAttendee ? () => onDeleteAttendee(a) : null}
                  />
                </tr>
              );
            })}
          </tbody>
        </table>

        {/* Single Right-Side Signature Block (Exact match to source 03 drawing1.xml: អ្នកយកវត្តមាន) */}
        <div
          className="signature-block avoid-break"
          onDoubleClick={canEditHeader ? onOpenHeaderEdit : undefined}
          title={canEditHeader ? 'ចុចពីរដងដើម្បីកែកាលបរិច្ឆេទ និងហត្ថលេខា' : undefined}
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            marginTop: 14,
            lineHeight: 1.55,
            ...(canEditHeader ? { cursor: 'pointer' } : {})
          }}
        >
          <div style={{ width: '54%', textAlign: 'center' }}>
            <div
              style={{
                ...(isBlankOrDotPlaceholder(attLunarDisplay) ? getDottedBlankStyle('meta') : { fontFamily: SIEMREAP_FONT, fontWeight: 400 }),
                ...getSingleLineAutoFitStyle(attLunarDisplay, { baseFontSize: DOC_TYPOGRAPHY.dottedBlank.metaPx, maxChars: 54, minFontSize: 12.2 })
              }}
            >
              {attLunarDisplay}
            </div>
            <div
              style={{
                ...(isBlankOrDotPlaceholder(attSolarDisplay) ? getDottedBlankStyle('meta') : { fontFamily: SIEMREAP_FONT, fontWeight: 400 }),
                ...getSingleLineAutoFitStyle(attSolarDisplay, { baseFontSize: DOC_TYPOGRAPHY.dottedBlank.metaPx, maxChars: 50, minFontSize: 12.2 })
              }}
            >
              {attSolarDisplay}
            </div>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14.5, marginTop: 4, whiteSpace: 'nowrap' }}>
              {attSignerTitle}
            </div>
          </div>
        </div>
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

const labelStyle = { display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 4 };

export default function MeetingMinutesView({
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
  const [subTab, setSubTab] = useState('minutes'); // 'minutes' | 'attendance'
  const [isEditingMinutes, setIsEditingMinutes] = useState(false);
  const [activeMinutesSection, setActiveMinutesSection] = useState(null);
  const [minutesDraft, setMinutesDraft] = useState(null);
  const [minutesBaselineJson, setMinutesBaselineJson] = useState('');
  const [attModal, setAttModal] = useState(null);
  const [attHeaderModal, setAttHeaderModal] = useState(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const toastRef = useRef(null);
  const { viewportWidth, headerHeight } = useDockedEditViewport(isMobile);

  const showToast = useCallback((msg) => {
    setToastMsg(msg);
    if (toastRef.current) clearTimeout(toastRef.current);
    toastRef.current = setTimeout(() => setToastMsg(''), 2600);
  }, []);

  const storageKey = getMeetingMinutesStorageKey(currentMonthKey);
  const activeYear = String(currentMonthKey || '2026-06').split('-')[0] || '2026';
  const sharedTeacherRoster = useMemo(
    () => buildSharedTeacherRoster({ year: activeYear, monthKey: currentMonthKey, adminReports }),
    [activeYear, currentMonthKey, adminReports]
  );
  const liveSchoolStaff = adminReports?.[`school-classroom-admin-${activeYear}`]?.stats?.managementStaff;
  const schoolStaffList = useMemo(() => {
    if (Array.isArray(liveSchoolStaff) && liveSchoolStaff.length > 0) return liveSchoolStaff;
    return INITIAL_PRIMARY_STATS_2026.managementStaff || [];
  }, [liveSchoolStaff]);
  const liveTodayKey = useLiveTodayKey();
  const liveToday = useMemo(() => {
    const [ty, tm, td] = liveTodayKey.split('-').map(Number);
    return getLiveTodayKhmerDates(new Date(ty, tm - 1, td), { useKhmerNumerals });
  }, [liveTodayKey, useKhmerNumerals]);
  const defaults = useMemo(
    () => buildDefaultMeetingState(currentMonthKey, liveToday),
    [currentMonthKey, liveToday]
  );
  const rawSaved = adminReports?.[storageKey] || null;

  const data = useMemo(() => {
    const rawMin = rawSaved?.minutes || {};
    const splitLine = (raw2, raw3, def2, def3) => {
      if (raw3 !== undefined) return { l2: raw2 ?? def2, l3: raw3 };
      if (typeof raw2 === 'string') {
        const m = raw2.trim().match(/^(.*?)\s*(ក្រុងកំពង់ចាម)$/);
        if (m && m[1].trim()) return { l2: m[1].trim(), l3: m[2] };
        if (raw2.trim() !== def2) return { l2: raw2, l3: '' };
      }
      return { l2: raw2 ?? def2, l3: def3 };
    };
    const minSplit = splitLine(rawMin.leftLine2, rawMin.leftLine3, defaults.minutes.leftLine2, defaults.minutes.leftLine3);
    const attSplit = splitLine(
      rawMin.attendanceLeftLine2,
      rawMin.attendanceLeftLine3,
      defaults.minutes.attendanceLeftLine2,
      defaults.minutes.attendanceLeftLine3
    );
    const shouldUpgradeLegacyAutoStaff =
      Boolean(rawSaved) &&
      !rawSaved.attendanceTemplateV2 &&
      !rawSaved.attendanceCustomized &&
      isUntouchedLegacyAutoStaff(rawSaved.attendees, liveSchoolStaff);
    const resolvedAttendees =
      Array.isArray(rawSaved?.attendees) && !shouldUpgradeLegacyAutoStaff
        ? rawSaved.attendees
        : defaults.attendees;
    const isAutoLiveDate = rawMin.autoLiveDate !== false;
    const mergedOpening = rawMin.openingParagraph ?? defaults.minutes.openingParagraph;
    const resolvedOpening = isAutoLiveDate
      ? replaceOpeningParagraphDatePhrase(mergedOpening, liveToday)
      : mergedOpening;
    return {
      ...defaults,
      ...(rawSaved || {}),
      minutes: {
        ...defaults.minutes,
        ...rawMin,
        autoLiveDate: isAutoLiveDate,
        openingParagraph: resolvedOpening,
        lunarDate: isAutoLiveDate ? liveToday.lunarDateText : (rawMin.lunarDate ?? liveToday.lunarDateText),
        solarDate: isAutoLiveDate ? liveToday.solarDateWat : (rawMin.solarDate ?? liveToday.solarDateWat),
        leftLine2: minSplit.l2,
        leftLine3: minSplit.l3,
        attendanceLeftLine2: attSplit.l2,
        attendanceLeftLine3: attSplit.l3
      },
      attendees: resolvedAttendees
    };
  }, [defaults, rawSaved, liveSchoolStaff, liveToday]);

  const commitData = useCallback(
    (nextData, msg) => {
      if (typeof onUpdateAdminReport !== 'function') return;
      onUpdateAdminReport(storageKey, nextData);
      if (msg) showToast(msg);
    },
    [onUpdateAdminReport, storageKey, showToast]
  );

  const fmtNum = (n) => (useKhmerNumerals ? toKhmerDigits(n) : String(n));
  const filledAttendees = useMemo(
    () => data.attendees.filter((a) => String(a?.name || '').trim().length > 0),
    [data.attendees]
  );
  const filledCount = filledAttendees.length;
  const presentCount = filledAttendees.filter((a) => a.status === 'វត្តមាន').length;

  const openAttendanceHeaderEditor = useCallback(() => {
    const m = data.minutes;
    setAttModal(null);
    setAttHeaderModal({
      attendanceLeftLine1: m.attendanceLeftLine1 || 'មន្ទីរធម្មការនិងសាសនាខេត្តកំពង់ចាម',
      attendanceLeftLine2: m.attendanceLeftLine2 || 'ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង',
      attendanceLeftLine3: m.attendanceLeftLine3 ?? 'ក្រុងកំពង់ចាម',
      attendanceSubject: cleanFillableInput(m.attendanceSubject),
      attendanceSubjectLine2: cleanFillableInput(m.attendanceSubjectLine2),
      attendanceLunarDate: cleanFillableInput(m.attendanceLunarDate),
      attendanceSolarDate: cleanFillableInput(m.attendanceSolarDate),
      attendanceSignerTitle: m.attendanceSignerTitle || 'អ្នកយកវត្តមាន'
    });
  }, [data.minutes]);

  const handleSaveAttendanceHeader = () => {
    if (!attHeaderModal) return;
    commitData(
      {
        ...data,
        attendanceTemplateV2: true,
        attendanceCustomized: true,
        minutes: {
          ...data.minutes,
          attendanceLeftLine1: String(attHeaderModal.attendanceLeftLine1 || '').trim() || 'មន្ទីរធម្មការនិងសាសនាខេត្តកំពង់ចាម',
          attendanceLeftLine2: String(attHeaderModal.attendanceLeftLine2 || '').trim() || 'ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង',
          attendanceLeftLine3: String(attHeaderModal.attendanceLeftLine3 ?? '').trim(),
          attendanceSubject: String(attHeaderModal.attendanceSubject || '').trim(),
          attendanceSubjectLine2: String(attHeaderModal.attendanceSubjectLine2 || '').trim(),
          attendanceLunarDate: String(attHeaderModal.attendanceLunarDate || '').trim(),
          attendanceSolarDate: String(attHeaderModal.attendanceSolarDate || '').trim(),
          attendanceSignerTitle: String(attHeaderModal.attendanceSignerTitle || '').trim() || 'អ្នកយកវត្តមាន'
        }
      },
      'បានរក្សាទុកក្បាល និងប្រធានបទបញ្ជីវត្តមាន'
    );
    setAttHeaderModal(null);
  };

  const handleLoadSchoolStaffToAttendance = () => {
    if (!schoolStaffList.length) return;
    if (
      filledCount > 0 &&
      !window.confirm(`ជំនួសបញ្ជីបច្ចុប្បន្នដោយឈ្មោះគ្រូ/គណៈគ្រប់គ្រងសាលាទាំង ${fmtNum(schoolStaffList.length)} អង្គ/នាក់?`)
    ) {
      return;
    }
    const pulled = schoolStaffList.map((st, idx) => ({
      id: `att-${currentMonthKey}-staff-${idx + 1}`,
      name: st.name || '',
      gender: st.gender || 'បព្វជិត',
      role: st.role || 'គ្រូបង្រៀន',
      status: 'វត្តមាន',
      phone: st.phone || '',
      note: ''
    }));
    commitData(
      { ...data, attendanceTemplateV2: true, attendanceCustomized: true, attendees: pulled },
      `បានទាញឈ្មោះគ្រូសាលា ${fmtNum(pulled.length)} អង្គ/នាក់`
    );
  };

  const handleResetBlankAttendance = () => {
    const hasHeaderText = Boolean(
      cleanFillableInput(data.minutes.attendanceSubject).trim() ||
        cleanFillableInput(data.minutes.attendanceSubjectLine2).trim() ||
        cleanFillableInput(data.minutes.attendanceLunarDate).trim() ||
        cleanFillableInput(data.minutes.attendanceSolarDate).trim()
    );
    if (
      (filledCount > 0 || hasHeaderText) &&
      !window.confirm('សម្អាតបញ្ជីវត្តមានត្រឡប់ជាក្រដាសទទេ ១:១ (១៨ ជួរ + ស្ដីពី៖ ចុចៗ ២ ជួរ)?')
    ) {
      return;
    }
    commitData(
      {
        ...data,
        attendanceTemplateV2: true,
        attendanceCustomized: true,
        minutes: {
          ...data.minutes,
          attendanceSubject: '',
          attendanceSubjectLine2: '',
          attendanceLunarDate: '',
          attendanceSolarDate: ''
        },
        attendees: buildBlankAttendanceRows(currentMonthKey, DEFAULT_BLANK_ATTENDANCE_ROWS)
      },
      'បានប្ដូរជាក្រដាសទទេ ១:១ (១៨ ជួរ)'
    );
    setAttModal(null);
    setAttHeaderModal(null);
  };

  const cycleAttendeeStatus = (attId) => {
    const order = ['វត្តមាន', 'សុំច្បាប់', 'អវត្តមាន'];
    const nextAtt = data.attendees.map((a) => {
      if (a.id !== attId) return a;
      const nextStatus = order[(order.indexOf(a.status) + 1) % order.length];
      return { ...a, status: nextStatus };
    });
    commitData({ ...data, attendanceTemplateV2: true, attendanceCustomized: true, attendees: nextAtt });
  };

  const handleSaveAttendee = () => {
    if (!attModal) return;
    const name = String(attModal.form.name || '').trim();
    if (!name) {
      alert('សូមបញ្ចូលឈ្មោះសមាសភាពចូលរួម!');
      return;
    }
    const cleanForm = { ...attModal.form, name };
    let nextAtt;
    if (attModal.isNew) {
      const firstBlankIdx = data.attendees.findIndex(
        (a) =>
          !String(a?.name || '').trim() &&
          !String(a?.role || '').trim() &&
          !String(a?.phone || '').trim() &&
          !String(a?.note || '').trim()
      );
      if (firstBlankIdx >= 0) {
        nextAtt = data.attendees.map((a, idx) => (idx === firstBlankIdx ? { ...cleanForm, id: a.id } : a));
      } else {
        nextAtt = [...data.attendees, cleanForm];
      }
    } else {
      nextAtt = data.attendees.map((a) => (a.id === cleanForm.id ? cleanForm : a));
    }
    commitData(
      { ...data, attendanceTemplateV2: true, attendanceCustomized: true, attendees: nextAtt },
      attModal.isNew ? 'បានបន្ថែមឈ្មោះចូលរួមប្រជុំ' : 'បានរក្សាទុកការកែប្រែ'
    );
    setAttModal(null);
  };

  const handleInlineSaveAttendee = (attId, values) => {
    const name = String(values?.name || '').trim();
    const role = String(values?.role || '').trim();
    const phone = String(values?.phone || '').trim();
    const note = String(values?.note || '').trim();
    const gender = String(values?.gender || '').trim();
    const nextAtt = data.attendees.map((a) =>
      a.id === attId
        ? {
            ...a,
            name,
            gender: !name && !role && !phone && !note ? '' : gender,
            role,
            phone,
            status: values.status || 'វត្តមាន',
            note
          }
        : a
    );
    commitData(
      { ...data, attendanceTemplateV2: true, attendanceCustomized: true, attendees: nextAtt },
      'បានរក្សាទុកការកែប្រែវត្តមាន'
    );
  };

  const handleDeleteAttendee = (att) => {
    const label = String(att?.name || '').trim() ? `ឈ្មោះ «${att.name}»` : 'ជួរទទេនេះ';
    if (!window.confirm(`លុប${label} ចេញពីបញ្ជីវត្តមាន?`)) return;
    commitData(
      {
        ...data,
        attendanceTemplateV2: true,
        attendanceCustomized: true,
        attendees: data.attendees.filter((a) => a.id !== att.id)
      },
      'បានលុបជួរចេញពីបញ្ជីវត្តមាន'
    );
    if (attModal?.form?.id === att.id) setAttModal(null);
  };

  const liveData = useMemo(() => {
    if (subTab === 'minutes' && isEditingMinutes && minutesDraft) {
      return { ...data, minutes: serializeMinutesDraft(minutesDraft) };
    }
    if (subTab === 'attendance' && attHeaderModal) {
      return { ...data, minutes: { ...data.minutes, ...attHeaderModal } };
    }
    return data;
  }, [data, subTab, isEditingMinutes, minutesDraft, attHeaderModal]);

  const hasMinutesUnsaved = useMemo(() => {
    if (!isEditingMinutes || !minutesDraft || !minutesBaselineJson) return false;
    return JSON.stringify(minutesDraft) !== minutesBaselineJson;
  }, [isEditingMinutes, minutesDraft, minutesBaselineJson]);

  const openMinutesEditor = useCallback(() => {
    const fresh = makeMinutesDraft(data.minutes);
    setMinutesDraft(fresh);
    setMinutesBaselineJson(JSON.stringify(fresh));
    setIsEditingMinutes(true);
    setActiveMinutesSection(null);
  }, [data.minutes]);

  const selectMinutesSection = useCallback(
    (sectionId) => {
      if (!minutesDraft) {
        const fresh = makeMinutesDraft(data.minutes);
        setMinutesDraft(fresh);
        setMinutesBaselineJson(JSON.stringify(fresh));
      }
      setIsEditingMinutes(true);
      setActiveMinutesSection(sectionId);
    },
    [minutesDraft, data.minutes]
  );

  const closeMinutesEditMode = useCallback(
    (silent = false) => {
      if (!silent && hasMinutesUnsaved) {
        if (!window.confirm('បងមានការកែប្រែកំណត់ហេតុដែលមិនទាន់រក្សាទុក។ តើបងពិតជាចង់បិទ និងបោះបង់ការកែប្រែនេះមែនទេ?')) {
          return;
        }
      }
      setIsEditingMinutes(false);
      setActiveMinutesSection(null);
      setMinutesDraft(null);
      setMinutesBaselineJson('');
    },
    [hasMinutesUnsaved]
  );

  const handleSaveMinutes = () => {
    if (!minutesDraft) return;
    const nextMinutes = serializeMinutesDraft(minutesDraft);
    commitData({ ...data, minutes: nextMinutes }, 'បានរក្សាទុកកំណត់ហេតុប្រជុំរួចរាល់');
    const refreshed = makeMinutesDraft(nextMinutes);
    setMinutesDraft(refreshed);
    setMinutesBaselineJson(JSON.stringify(refreshed));
    setActiveMinutesSection(null);
  };

  const isAnyDrawerOpen = Boolean(
    canEdit &&
      !isExportingPdf &&
      ((subTab === 'minutes' && isEditingMinutes && activeMinutesSection) ||
        (subTab === 'attendance' && (attModal || attHeaderModal)))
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

  const docId = subTab === 'minutes' ? 'printable-meeting-minutes-document' : 'printable-meeting-attendance-document';
  const offId = subTab === 'minutes' ? 'offscreen-meeting-minutes-document' : 'offscreen-meeting-attendance-document';

  const handleDownloadPdf = async () => {
    const el = document.getElementById(docId) || document.getElementById(offId);
    if (!el) return;
    setIsExportingPdf(true);
    try {
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      await exportElementToPdf(
        el,
        `${subTab === 'minutes' ? 'កំណត់ហេតុប្រជុំ' : 'បញ្ជីវត្តមានប្រជុំ'}_${currentMonthKey}.pdf`,
        { isMobile }
      );
    } catch (err) {
      alert(err?.message || 'មិនអាចបង្កើតឯកសារ PDF បានទេ!');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownloadWord = async () => {
    const m = liveData.minutes;
    if (subTab === 'minutes') {
      const T = DOC_TYPOGRAPHY;
      await exportGenericAdminDocToWord({
        fileName: `កំណត់ហេតុប្រជុំ_${currentMonthKey}.docx`,
        orientation: 'portrait',
        showLogo: true,
        logoPath: '/logo-red.png',
        logoWidthPx: 68,
        logoHeightPx: 68,
        kingdomSizePt: T.kingdom.wordPt,
        mottoSizePt: T.motto.wordPt,
        leftHeaderSizePt: T.orgLeft.wordPt,
        bodySizePt: T.body.wordPt,
        mobileWysiwyg: isMobile,
        leftHeaderLines: [m.leftLine1, m.leftLine2, m.leftLine3].filter(Boolean),
        titleBlocks: [
          m.titleLine1 ? { text: m.titleLine1, sizePt: T.titleMain.wordPt, moul: true, spaceBefore: 60, spaceAfter: 10 } : null,
          m.titleLine2 ? { text: m.titleLine2, sizePt: T.titleSub.wordPt, moul: true, spaceBefore: 0, spaceAfter: 10 } : null,
          m.subject ? { text: m.subject, sizePt: T.titleSub.wordPt, moul: true, spaceBefore: 0, spaceAfter: 10 } : null,
          m.schoolSubtitle ? { text: m.schoolSubtitle, sizePt: T.titleSchool.wordPt, moul: true, spaceBefore: 0, spaceAfter: 90 } : null
        ].filter(Boolean),
        richParagraphs: [
          m.openingParagraph ? { text: m.openingParagraph, indent: true, align: 'both' } : null,
          ...(m.agendaItems || []).filter(Boolean).map((item) => ({
            text: item,
            bold: true,
            align: 'left',
            leftIndentTwips: 540,
            spaceAfter: 30
          })),
          m.prefaceParagraph ? { text: m.prefaceParagraph, indent: true, align: 'both', spaceBefore: 40 } : null,
          ...(m.discussions || []).filter(Boolean).map((disc) => ({
            text: formatDiscussionWithBoldLead(disc),
            indent: true,
            align: 'both'
          })),
          m.closingParagraph ? { text: m.closingParagraph, indent: true, align: 'both' } : null,
          m.endTimeParagraph ? { text: m.endTimeParagraph, indent: true, align: 'both' } : null
        ].filter(Boolean),
        signatures: {
          leftLines: [
            { text: m.chairSeenLine, moul: true, sizePt: T.motto.wordPt },
            { text: m.chairTitle, moul: true, sizePt: T.signatureTitle.wordPt, spaceBefore: 60 }
          ],
          rightLines: [
            { text: m.lunarDate, sizePt: T.signatureDate.wordPt },
            { text: m.solarDate, sizePt: T.signatureDate.wordPt },
            { text: m.secretaryTitle, moul: true, sizePt: T.signatureTitle.wordPt, spaceBefore: 50 }
          ]
        }
      });
    } else {
      const attLeft1 = m.attendanceLeftLine1 || 'មន្ទីរធម្មការនិងសាសនាខេត្តកំពង់ចាម';
      const attLeft2 = m.attendanceLeftLine2 || 'ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង';
      const attLeft3 = m.attendanceLeftLine3 ?? 'ក្រុងកំពង់ចាម';
      const attSigner = m.attendanceSignerTitle || 'អ្នកយកវត្តមាន';
      const attSub1 = cleanFillableInput(m.attendanceSubject).trim();
      const attSub2 = cleanFillableInput(m.attendanceSubjectLine2).trim();
      const hasTypedSub = Boolean(attSub1 || attSub2);
      const blankDates = buildAttendanceBlankDates(currentMonthKey, useKhmerNumerals);
      const attLunar = resolveAttendanceDateDisplay(m.attendanceLunarDate, blankDates.blankLunar);
      const attSolar = resolveAttendanceDateDisplay(m.attendanceSolarDate, blankDates.blankSolar);
      const wordTitleBlocks = [
        { text: 'បញ្ជីវត្តមានអង្គប្រជុំ', sizePt: 11.5, moul: true, spaceBefore: 20, spaceAfter: 30 },
        hasTypedSub
          ? { text: `ស្ដីពី៖ ${attSub1}`, sizePt: 11, moul: false, align: 'left', spaceBefore: 0, spaceAfter: attSub2 ? 10 : 60 }
          : { text: ATTENDANCE_DOTTED_LINE_1_WORD, sizePt: 11, moul: false, align: 'left', spaceBefore: 0, spaceAfter: 10 },
        ...(hasTypedSub
          ? attSub2
            ? [{ text: attSub2, sizePt: 11, moul: false, align: 'left', spaceBefore: 0, spaceAfter: 60 }]
            : []
          : [{ text: ATTENDANCE_DOTTED_LINE_2_WORD, sizePt: 11, moul: false, align: 'left', spaceBefore: 0, spaceAfter: 60 }])
      ];
      await exportGenericAdminDocToWord({
        fileName: `បញ្ជីវត្តមានអង្គប្រជុំ_${currentMonthKey}.docx`,
        orientation: 'portrait',
        headerLayout: 'kingdom_center_org_left',
        showLogo: false,
        customPageMargins: { top: 540, right: 640, bottom: 480, left: 640, header: 300, footer: 300 },
        mobileWysiwyg: isMobile,
        leftHeaderLines: [attLeft1, attLeft2, attLeft3].filter(Boolean),
        titleBlocks: wordTitleBlocks,
        table: {
          colPercents: [7, 22.4, 9.3, 25.5, 20.6, 15.2],
          fontSizePt: 11,
          headerFontSizePt: 11,
          rowHeightTwips: 460,
          headers: ['ល.រ', 'គោត្តនាម-នាម', 'ភេទ', 'តួនាទី', 'លេខទូរសព្ទ', 'ហត្ថលេខា'],
          rows: data.attendees.map((a, i) => [
            { text: fmtNum(i + 1), align: 'center' },
            { text: a.name || '', align: 'left' },
            { text: a.gender || '', align: 'center' },
            { text: a.role || '', align: 'left' },
            { text: a.phone || '', align: 'center' },
            { text: a.note || '', align: 'center' }
          ])
        },
        signatures: {
          leftLines: [],
          rightLines: [
            { text: attLunar, sizePt: 11 },
            { text: attSolar, sizePt: 11 },
            { text: attSigner, moul: true, sizePt: 11, spaceBefore: 40 }
          ]
        }
      });
    }
  };

  const handleDownloadExcel = async () => {
    const m = liveData.minutes;
    const attLeft1 = m.attendanceLeftLine1 || 'មន្ទីរធម្មការនិងសាសនាខេត្តកំពង់ចាម';
    const attLeft2 = m.attendanceLeftLine2 || 'ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង';
    const attLeft3 = m.attendanceLeftLine3 ?? 'ក្រុងកំពង់ចាម';
    const attSigner = m.attendanceSignerTitle || 'អ្នកយកវត្តមាន';
    const attSub1 = cleanFillableInput(m.attendanceSubject).trim();
    const attSub2 = cleanFillableInput(m.attendanceSubjectLine2).trim();
    const hasTypedSub = Boolean(attSub1 || attSub2);
    const blankDates = buildAttendanceBlankDates(currentMonthKey, useKhmerNumerals);
    const attLunar = resolveAttendanceDateDisplay(m.attendanceLunarDate, blankDates.blankLunar);
    const attSolar = resolveAttendanceDateDisplay(m.attendanceSolarDate, blankDates.blankSolar);
    const subtitleLeftLines = hasTypedSub
      ? [`ស្ដីពី៖ ${attSub1}`, ...(attSub2 ? [attSub2] : [])]
      : [ATTENDANCE_DOTTED_LINE_1_EXCEL, ATTENDANCE_DOTTED_LINE_2_EXCEL];
    await exportGenericAdminSheetToExcel({
      fileName: `បញ្ជីវត្តមានអង្គប្រជុំ_${currentMonthKey}.xlsx`,
      sheetName: 'វត្តមានអង្គប្រជុំ',
      orientation: 'portrait',
      headerLayout: 'kingdom_center_org_left',
      headerLeftEndCol: 2,
      leftHeaderLines: [attLeft1, attLeft2, attLeft3].filter(Boolean),
      titleLines: ['បញ្ជីវត្តមានអង្គប្រជុំ'],
      subtitleLeftLines,
      colWidths: [7, 22.5, 9.5, 25.6, 20.6, 15.3],
      minRowHeight: 27,
      headers: ['ល.រ', 'គោត្តនាម-នាម', 'ភេទ', 'តួនាទី', 'លេខទូរសព្ទ', 'ហត្ថលេខា'],
      rows: data.attendees.map((a, i) => [fmtNum(i + 1), a.name || '', a.gender || '', a.role || '', a.phone || '', a.note || '']),
      colAligns: ['center', 'left', 'center', 'left', 'center', 'center'],
      signatures: {
        rightStartCol: 3,
        rightLunar: attLunar,
        rightSolar: attSolar,
        rightTitle: attSigner
      }
    });
  };

  const showMobileCards = isMobile && !mobilePreviewA4;

  useRegisterMobileSubTabs('meeting_minutes', isMobile, {
    activeId: subTab,
    tabs: [
      {
        id: 'minutes',
        label: 'កំណត់ហេតុប្រជុំ',
        icon: ClipboardList,
        iconColor: '#0891b2',
        iconBg: '#cffafe',
        activeGrad: 'linear-gradient(135deg, #06b6d4 0%, #0e7490 100%)',
        activeBg: '#ecfeff',
        activeBorder: '#67e8f9',
        glow: 'rgba(8, 145, 178, 0.3)',
        badge: null
      },
      {
        id: 'attendance',
        label: 'បញ្ជីវត្តមានប្រជុំ',
        icon: Users,
        iconColor: '#0d9488',
        iconBg: '#ccfbf1',
        activeGrad: 'linear-gradient(135deg, #14b8a6 0%, #0f766e 100%)',
        activeBg: '#f0fdfa',
        activeBorder: '#5eead4',
        glow: 'rgba(13, 148, 136, 0.3)',
        badge: filledCount > 0 ? `${fmtNum(presentCount)}/${fmtNum(filledCount)}` : null
      }
    ],
    onSelect: (tabId) => {
      setSubTab(tabId);
      setAttModal(null);
      setAttHeaderModal(null);
      if (tabId !== 'minutes') closeMinutesEditMode(true);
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
              <div style={{ width: 38, height: 38, borderRadius: 11, background: 'linear-gradient(135deg, #0891b2 0%, #155e75 100%)', color: '#ffffff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <ClipboardList size={19} />
              </div>
              <div style={{ minWidth: 0 }}>
                <h2 style={{ margin: 0, fontSize: 15.5, fontWeight: 800, color: '#0f172a', lineHeight: 1.3 }}>
                  វត្តមានប្រជុំ/កំណត់ហេតុ
                </h2>
                <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 2 }}>
                  {filledCount > 0
                    ? `វត្តមាន ${fmtNum(presentCount)}/${fmtNum(filledCount)} អង្គ/នាក់`
                    : `ក្រដាសទទេ ១:១ (${fmtNum(data.attendees.length)} ជួរ)`}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Row 1: 2 Full-Width Segmented Mode Tabs (PC only; Mobile uses fixed Bottom Navigation Bar) */}
        {!isMobile && (
        <div
          role="tablist"
          aria-label="ផ្នែកប្រជុំ"
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: isMobile ? 8 : 10,
            paddingBottom: 12,
            borderBottom: '1px solid #e2e8f0'
          }}
        >
          {[
            { id: 'minutes', label: 'កំណត់ហេតុប្រជុំ', icon: ClipboardList },
            {
              id: 'attendance',
              label:
                filledCount > 0
                  ? `បញ្ជីវត្តមានប្រជុំ (${fmtNum(presentCount)}/${fmtNum(filledCount)})`
                  : `បញ្ជីវត្តមានប្រជុំ (ទទេ ${fmtNum(data.attendees.length)} ជួរ)`,
              icon: Users
            }
          ].map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setSubTab(tab.id);
                  setAttModal(null);
                  setAttHeaderModal(null);
                  if (tab.id !== 'minutes') closeMinutesEditMode(true);
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  height: isMobile ? 36 : 40,
                  padding: isMobile ? '0 8px' : '0 16px',
                  borderRadius: 11,
                  border: `1.5px solid ${active ? '#0e7490' : '#cbd5e1'}`,
                  background: active ? 'linear-gradient(135deg, #0891b2 0%, #155e75 100%)' : '#f8fafc',
                  color: active ? '#ffffff' : '#1e293b',
                  fontSize: isMobile ? 12.2 : 13.8,
                  fontWeight: 800,
                  fontFamily: 'inherit',
                  whiteSpace: 'nowrap',
                  cursor: 'pointer',
                  boxShadow: active ? '0 3px 9px rgba(8, 145, 178, 0.26)' : 'none'
                }}
              >
                <Icon size={15} style={{ flexShrink: 0 }} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
        )}

        {/* Row 2 (Centered): Actions + Joined Export Pill Strip */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexWrap: isMobile ? 'nowrap' : 'wrap',
            gap: isMobile ? 4 : 12,
            marginTop: isMobile ? 0 : 11,
            width: isMobile ? '100%' : undefined
          }}
        >
          {canEdit && (
            <div style={{ display: 'flex', alignItems: 'center', gap: isMobile ? 4 : 6, flexWrap: isMobile ? 'nowrap' : 'wrap', flexShrink: 0 }}>
              {subTab === 'minutes' && (
                <button
                  type="button"
                  onClick={() => (isEditingMinutes ? closeMinutesEditMode(false) : openMinutesEditor())}
                  title={isEditingMinutes ? 'បិទ Edit Mode' : 'កែកំណត់ហេតុប្រជុំ'}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: isMobile ? 4 : 5,
                    background: isEditingMinutes ? '#0f172a' : '#0891b2',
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
                  <Edit3 size={isMobile ? 13.5 : 14} />
                  <span>{isMobile ? (isEditingMinutes ? 'បិទ Edit' : 'កែប្រែ') : (isEditingMinutes ? 'បិទ Edit Mode' : 'កែកំណត់ហេតុប្រជុំ')}</span>
                </button>
              )}
              {subTab === 'attendance' && (
                <>
                  <button
                    type="button"
                    onClick={openAttendanceHeaderEditor}
                    title="កែប្រធានបទ/ក្បាល"
                    aria-label="កែប្រធានបទ/ក្បាល"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 5,
                      background: '#0f766e',
                      border: 'none',
                      color: '#ffffff',
                      width: isMobile ? 30 : undefined,
                      height: isMobile ? 34 : undefined,
                      padding: isMobile ? 0 : '8px 12px',
                      borderRadius: 8,
                      fontSize: 12.2,
                      fontWeight: 700,
                      fontFamily: 'inherit',
                      cursor: 'pointer',
                      flexShrink: 0
                    }}
                  >
                    <Edit3 size={isMobile ? 14 : 13} />
                    {!isMobile && <span>កែប្រធានបទ/ក្បាល</span>}
                  </button>
                  <button
                    type="button"
                    onClick={handleLoadSchoolStaffToAttendance}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 5,
                      background: '#f0f9ff',
                      border: '1px solid #7dd3fc',
                      color: '#0369a1',
                      width: isMobile ? 30 : undefined,
                      height: isMobile ? 34 : undefined,
                      padding: isMobile ? 0 : '7px 12px',
                      borderRadius: 8,
                      fontSize: 12.2,
                      fontWeight: 700,
                      fontFamily: 'inherit',
                      cursor: 'pointer',
                      flexShrink: 0
                    }}
                    title={`ទាញឈ្មោះគ្រូ/គណៈគ្រប់គ្រងពីរដ្ឋបាលសាលា (${fmtNum(schoolStaffList.length)})`}
                    aria-label="ទាញឈ្មោះគ្រូ"
                  >
                    <UserPlus size={isMobile ? 14 : 13} />
                    {!isMobile && <span>ទាញឈ្មោះគ្រូ ({fmtNum(schoolStaffList.length)})</span>}
                  </button>
                  {filledCount > 0 && (
                    <button
                      type="button"
                      onClick={handleResetBlankAttendance}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 5,
                        background: '#f8fafc',
                        border: '1px solid #cbd5e1',
                        color: '#334155',
                        width: isMobile ? 30 : undefined,
                        height: isMobile ? 34 : undefined,
                        padding: isMobile ? 0 : '7px 11px',
                        borderRadius: 8,
                        fontSize: 12.2,
                        fontWeight: 700,
                        fontFamily: 'inherit',
                        cursor: 'pointer',
                        flexShrink: 0
                      }}
                      title="សម្អាតត្រឡប់ជាក្រដាសទទេ ១:១ (១៨ ជួរ + ចុចៗ ២ ជួរ)"
                      aria-label="ក្រដាសទទេ"
                    >
                      <RotateCcw size={isMobile ? 14 : 13} />
                      {!isMobile && <span>ក្រដាសទទេ</span>}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setAttHeaderModal(null);
                      setAttModal({
                        isNew: true,
                        form: { id: `att-${Date.now()}`, name: '', gender: 'បព្វជិត', role: 'គ្រូបង្រៀន', status: 'វត្តមាន', phone: '', note: '' }
                      });
                    }}
                    title="បន្ថែមសមាសភាព"
                    aria-label="បន្ថែមសមាសភាព"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 5,
                      background: '#0891b2',
                      border: 'none',
                      color: '#ffffff',
                      width: isMobile ? 30 : undefined,
                      height: isMobile ? 34 : undefined,
                      padding: isMobile ? 0 : '8px 12px',
                      borderRadius: 8,
                      fontSize: 12.2,
                      fontWeight: 700,
                      fontFamily: 'inherit',
                      cursor: 'pointer',
                      flexShrink: 0
                    }}
                  >
                    <Plus size={isMobile ? 15 : 14} />
                    {!isMobile && <span>បន្ថែមសមាសភាព</span>}
                  </button>
                </>
              )}
            </div>
          )}

          <JoinedExportBar
            isMobile={isMobile}
            compactMobileRow={isMobile}
            canExportOffice={canExportOffice}
            canDownloadPdf={canDownloadPdf}
            onDownloadExcel={subTab === 'attendance' ? handleDownloadExcel : null}
            onDownloadWord={handleDownloadWord}
            onDownloadPdf={handleDownloadPdf}
            onPrint={onPrint}
            isExportingPdf={isExportingPdf}
            reportTitle={subTab === 'minutes' ? `កំណត់ហេតុប្រជុំ (${currentMonthKey})` : `វត្តមានប្រជុំ (${currentMonthKey})`}
          />
        </div>

        {/* Quick 1-click attendance checklist on PC when on attendance tab and at least 1 attendee has a name */}
        {!isMobile && subTab === 'attendance' && canEdit && filledCount > 0 && (
          <div style={{ marginTop: 10, padding: '8px 10px', borderRadius: 10, background: '#f8fafc', border: '1px solid #e2e8f0', display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {filledAttendees.map((a) => {
              const colorMap = {
                'វត្តមាន': { bg: '#ecfdf5', border: '#6ee7b7', text: '#065f46' },
                'សុំច្បាប់': { bg: '#fffbeb', border: '#fcd34d', text: '#92400e' },
                'អវត្តមាន': { bg: '#fef2f2', border: '#fca5a5', text: '#b91c1c' }
              };
              const st = colorMap[a.status] || colorMap['វត្តមាន'];
              return (
                <div key={a.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '3px 8px', borderRadius: 999, background: st.bg, border: `1px solid ${st.border}`, fontSize: 11.8 }}>
                  <button type="button" onClick={() => cycleAttendeeStatus(a.id)} title="ចុចប្ដូរស្ថានភាព វត្តមាន / សុំច្បាប់ / អវត្តមាន" style={{ border: 'none', background: 'transparent', color: st.text, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer', padding: 0 }}>
                    {a.name} ({a.status})
                  </button>
                  <button type="button" onClick={() => setAttModal({ isNew: false, form: { ...a } })} style={{ border: 'none', background: 'transparent', color: '#475569', cursor: 'pointer', padding: 1 }}>
                    <Edit3 size={11} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Image-2 Gold-Standard Edit Mode Bar + Docked Section Drawer (Minutes) */}
      {canEdit && subTab === 'minutes' && isEditingMinutes && !isExportingPdf && (
        <>
          <ReportEditModeBar
            sections={MINUTES_EDIT_SECTIONS}
            activeSectionId={activeMinutesSection}
            onSelectSection={selectMinutesSection}
            onCloseEditMode={(silent = false) => closeMinutesEditMode(silent)}
            isMobile={isMobile}
            savedToastText={toastMsg}
            theme="amber"
            supportsReorder={false}
            headerHeight={headerHeight}
            pcLayoutStyle={pcDockedLayout.isDocked ? pcDockedLayout.boxStyle : null}
            compact={pcDockedLayout.isDocked}
          />
          <ReportSectionDrawer
            isOpen={Boolean(activeMinutesSection && minutesDraft)}
            isMobile={isMobile}
            sections={MINUTES_EDIT_SECTIONS}
            activeSectionId={activeMinutesSection}
            onSelectSection={selectMinutesSection}
            onSave={handleSaveMinutes}
            onCancel={() => {
              if (hasMinutesUnsaved && !window.confirm('បោះបង់ការកែប្រែកំណត់ហេតុដែលមិនទាន់រក្សាទុក?')) return;
              setActiveMinutesSection(null);
              const fresh = makeMinutesDraft(data.minutes);
              setMinutesDraft(fresh);
              setMinutesBaselineJson(JSON.stringify(fresh));
            }}
            theme="amber"
            headerHeight={headerHeight}
            drawerWidthPx={pcDockedLayout.isDocked ? pcDockedLayout.drawerWidth : null}
            hasUnsavedChanges={hasMinutesUnsaved}
          >
            {minutesDraft && activeMinutesSection === 'title' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div>
                  <label style={labelStyle}>ស្ថាប័នបន្ទាត់ទី ១ (ឆ្វេង)</label>
                  <input type="text" value={minutesDraft.leftLine1 || ''} onChange={(e) => setMinutesDraft((p) => ({ ...p, leftLine1: e.target.value }))} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>ស្ថាប័នបន្ទាត់ទី ២ (ឆ្វេង)</label>
                  <input type="text" value={minutesDraft.leftLine2 || ''} onChange={(e) => setMinutesDraft((p) => ({ ...p, leftLine2: e.target.value }))} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>ស្ថាប័នបន្ទាត់ទី ៣ (ក្រុង/ទីតាំង)</label>
                  <input type="text" value={minutesDraft.leftLine3 || ''} onChange={(e) => setMinutesDraft((p) => ({ ...p, leftLine3: e.target.value }))} style={inputStyle} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div>
                    <label style={labelStyle}>ចំណងជើងធំ</label>
                    <input type="text" value={minutesDraft.titleLine1 || ''} onChange={(e) => setMinutesDraft((p) => ({ ...p, titleLine1: e.target.value }))} style={inputStyle} />
                  </div>
                  <div>
                    <label style={labelStyle}>បន្ទាត់ទី ២</label>
                    <input type="text" value={minutesDraft.titleLine2 || ''} onChange={(e) => setMinutesDraft((p) => ({ ...p, titleLine2: e.target.value }))} style={inputStyle} />
                  </div>
                </div>
                <div>
                  <label style={labelStyle}>ប្រធានបទប្រជុំ (ស្ដីពី)</label>
                  <input type="text" value={minutesDraft.subject || ''} onChange={(e) => setMinutesDraft((p) => ({ ...p, subject: e.target.value }))} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>ឈ្មោះសាលាខាងក្រោមប្រធានបទ</label>
                  <input type="text" value={minutesDraft.schoolSubtitle || ''} onChange={(e) => setMinutesDraft((p) => ({ ...p, schoolSubtitle: e.target.value }))} style={inputStyle} />
                </div>
              </div>
            )}
            {minutesDraft && activeMinutesSection === 'opening' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '6px 10px', borderRadius: 8, background: minutesDraft.autoLiveDate !== false ? '#ecfdf5' : '#fffbeb', border: `1px solid ${minutesDraft.autoLiveDate !== false ? '#86efac' : '#fcd34d'}`, fontSize: 12 }}>
                  <span style={{ color: minutesDraft.autoLiveDate !== false ? '#065f46' : '#92400e', fontWeight: 700 }}>
                    {minutesDraft.autoLiveDate !== false ? '✅ កាលបរិច្ឆេទ Auto តាមថ្ងៃនេះ (ចន្ទគតិ + សុរិយគតិ)' : '✏️ កាលបរិច្ឆេទកំណត់ដោយដៃ'}
                  </span>
                  {minutesDraft.autoLiveDate === false && (
                    <button
                      type="button"
                      onClick={() =>
                        setMinutesDraft((p) => ({
                          ...p,
                          autoLiveDate: true,
                          openingParagraph: replaceOpeningParagraphDatePhrase(p.openingParagraph, liveToday),
                          lunarDate: liveToday.lunarDateText,
                          solarDate: liveToday.solarDateWat
                        }))
                      }
                      style={{ border: '1px solid #059669', background: '#ffffff', color: '#047857', borderRadius: 6, padding: '3px 8px', fontSize: 11.5, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}
                    >
                      🔄 Auto ថ្ងៃនេះ
                    </button>
                  )}
                </div>
                <label style={labelStyle}>សេចក្ដីផ្ដើមប្រជុំ (ពេលវេលា ប្រធាន សមាសភាព)</label>
                <KhmerRichTextarea
                  rows={8}
                  value={minutesDraft.openingParagraph || ''}
                  onChange={(val) =>
                    setMinutesDraft((p) => {
                      const prevReplaced = replaceOpeningParagraphDatePhrase(p.openingParagraph, liveToday);
                      const nextReplaced = replaceOpeningParagraphDatePhrase(val, liveToday);
                      const datePartEdited =
                        p.autoLiveDate !== false &&
                        val !== p.openingParagraph &&
                        nextReplaced !== val &&
                        prevReplaced === p.openingParagraph;
                      return {
                        ...p,
                        openingParagraph: val,
                        autoLiveDate: datePartEdited ? false : p.autoLiveDate
                      };
                    })
                  }
                />
              </div>
            )}
            {minutesDraft && activeMinutesSection === 'agenda' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
                <label style={labelStyle}>របៀបវារៈប្រជុំ (១ បន្ទាត់ = ១ របៀបវារៈ)</label>
                <KhmerRichTextarea
                  rows={8}
                  value={minutesDraft.agendaText || ''}
                  onChange={(val) => setMinutesDraft((p) => ({ ...p, agendaText: val }))}
                />
              </div>
            )}
            {minutesDraft && activeMinutesSection === 'preface' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
                <label style={labelStyle}>កិច្ចចាប់ផ្ដើម / នមស្ការ និងមតិស្វាគមន៍</label>
                <KhmerRichTextarea
                  rows={6}
                  value={minutesDraft.prefaceParagraph || ''}
                  onChange={(val) => setMinutesDraft((p) => ({ ...p, prefaceParagraph: val }))}
                />
              </div>
            )}
            {minutesDraft && activeMinutesSection === 'discussions' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
                <label style={labelStyle}>ខ្លឹមសារពិភាក្សាតាមរបៀបវារៈ (ដកបន្ទាត់ទំនេររវាងកថាខណ្ឌ)</label>
                <KhmerRichTextarea
                  rows={12}
                  value={minutesDraft.discussionsText || ''}
                  onChange={(val) => setMinutesDraft((p) => ({ ...p, discussionsText: val }))}
                />
              </div>
            )}
            {minutesDraft && activeMinutesSection === 'closing' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div>
                  <label style={labelStyle}>ការអានកំណត់ហេតុឡើងវិញ និងបិទអង្គប្រជុំ</label>
                  <KhmerRichTextarea
                    rows={5}
                    value={minutesDraft.closingParagraph || ''}
                    onChange={(val) => setMinutesDraft((p) => ({ ...p, closingParagraph: val }))}
                  />
                </div>
                <div>
                  <label style={labelStyle}>ម៉ោងបញ្ចប់អង្គប្រជុំ</label>
                  <KhmerRichTextarea
                    rows={4}
                    value={minutesDraft.endTimeParagraph || ''}
                    onChange={(val) => setMinutesDraft((p) => ({ ...p, endTimeParagraph: val }))}
                  />
                </div>
              </div>
            )}
            {minutesDraft && activeMinutesSection === 'signatures' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '7px 10px', borderRadius: 8, background: minutesDraft.autoLiveDate !== false ? '#ecfdf5' : '#fffbeb', border: `1px solid ${minutesDraft.autoLiveDate !== false ? '#86efac' : '#fcd34d'}`, fontSize: 12 }}>
                  <span style={{ color: minutesDraft.autoLiveDate !== false ? '#065f46' : '#92400e', fontWeight: 700 }}>
                    {minutesDraft.autoLiveDate !== false ? '✅ កាលបរិច្ឆេទ Auto តាមថ្ងៃនេះ (ប្ដូរស្វ័យប្រវត្តិរាល់ថ្ងៃ)' : '✏️ កាលបរិច្ឆេទកំណត់ដោយដៃ'}
                  </span>
                  {minutesDraft.autoLiveDate === false && (
                    <button
                      type="button"
                      onClick={() =>
                        setMinutesDraft((p) => ({
                          ...p,
                          autoLiveDate: true,
                          openingParagraph: replaceOpeningParagraphDatePhrase(p.openingParagraph, liveToday),
                          lunarDate: liveToday.lunarDateText,
                          solarDate: liveToday.solarDateWat
                        }))
                      }
                      style={{ border: '1px solid #059669', background: '#ffffff', color: '#047857', borderRadius: 6, padding: '3px 8px', fontSize: 11.5, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}
                    >
                      🔄 Auto ថ្ងៃនេះ
                    </button>
                  )}
                </div>
                <div>
                  <label style={labelStyle}>ថ្ងៃចន្ទគតិ</label>
                  <input type="text" value={minutesDraft.lunarDate || ''} onChange={(e) => setMinutesDraft((p) => ({ ...p, autoLiveDate: false, lunarDate: e.target.value }))} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>ថ្ងៃសុរិយគតិ</label>
                  <input type="text" value={minutesDraft.solarDate || ''} onChange={(e) => setMinutesDraft((p) => ({ ...p, autoLiveDate: false, solarDate: e.target.value }))} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>ឃ្លាឯកភាព (ឆ្វេង)</label>
                  <input type="text" value={minutesDraft.chairSeenLine || ''} onChange={(e) => setMinutesDraft((p) => ({ ...p, chairSeenLine: e.target.value }))} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>តួនាទីហត្ថលេខាឆ្វេង</label>
                  <input type="text" value={minutesDraft.chairTitle || ''} onChange={(e) => setMinutesDraft((p) => ({ ...p, chairTitle: e.target.value }))} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>តួនាទីហត្ថលេខាស្ដាំ</label>
                  <input type="text" value={minutesDraft.secretaryTitle || ''} onChange={(e) => setMinutesDraft((p) => ({ ...p, secretaryTitle: e.target.value }))} style={inputStyle} />
                </div>
              </div>
            )}
          </ReportSectionDrawer>
        </>
      )}

      {/* Docked Drawer for Editing Attendance Header / Subject / Dates (Zero dark backdrop!) */}
      {canEdit && subTab === 'attendance' && attHeaderModal && !isExportingPdf && (
        <ReportSectionDrawer
          isOpen
          isMobile={isMobile}
          sections={[{ id: 'attHeader', label: 'កែក្បាល • ប្រធានបទ • កាលបរិច្ឆេទ (វត្តមាន)' }]}
          activeSectionId="attHeader"
          onSelectSection={() => {}}
          onSave={handleSaveAttendanceHeader}
          onCancel={() => setAttHeaderModal(null)}
          theme="sky"
          headerHeight={headerHeight}
          drawerWidthPx={pcDockedLayout.isDocked ? pcDockedLayout.drawerWidth : null}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div>
              <label style={labelStyle}>ប្រធានបទ (ស្ដីពី៖) — ជួរទី ១ (ទុកទទេ = ចេញចុចៗ ២ ជួរ ១:១)</label>
              <input
                type="text"
                placeholder="ទុកទទេ = ស្ដីពី៖.................................."
                value={attHeaderModal.attendanceSubject}
                onChange={(e) => setAttHeaderModal((p) => ({ ...p, attendanceSubject: e.target.value }))}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>ប្រធានបទ — ជួរទី ២ (បើមានបន្តជួរទី ២)</label>
              <input
                type="text"
                placeholder="ទុកទទេ = ចេញបន្ទាត់ចុចៗជួរទី ២"
                value={attHeaderModal.attendanceSubjectLine2}
                onChange={(e) => setAttHeaderModal((p) => ({ ...p, attendanceSubjectLine2: e.target.value }))}
                style={inputStyle}
              />
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => {
                  const bd = buildAttendanceBlankDates(currentMonthKey, useKhmerNumerals);
                  setAttHeaderModal((p) => ({
                    ...p,
                    attendanceSubject: data.minutes.subject || '',
                    attendanceLunarDate: bd.monthLunar,
                    attendanceSolarDate: bd.monthSolar
                  }));
                }}
                style={{ padding: '5px 10px', borderRadius: 7, border: '1px solid #99f6e4', background: '#f0fdfa', color: '#0f766e', fontSize: 11.8, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}
              >
                បំពេញប្រធានបទ & ថ្ងៃខែនេះ
              </button>
              <button
                type="button"
                onClick={() =>
                  setAttHeaderModal((p) => ({
                    ...p,
                    attendanceSubject: '',
                    attendanceSubjectLine2: '',
                    attendanceLunarDate: '',
                    attendanceSolarDate: ''
                  }))
                }
                style={{ padding: '5px 10px', borderRadius: 7, border: '1px solid #cbd5e1', background: '#f8fafc', color: '#475569', fontSize: 11.8, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}
              >
                ទុកទទេ (ចុចៗ ១:១)
              </button>
            </div>
            <div>
              <label style={labelStyle}>ថ្ងៃចន្ទគតិ (ទុកទទេ = ចេញចុចៗតាម File ដើម)</label>
              <input
                type="text"
                placeholder="ទុកទទេ = ថ្ងៃ...............ខែ............ឆ្នាំ..."
                value={attHeaderModal.attendanceLunarDate}
                onChange={(e) => setAttHeaderModal((p) => ({ ...p, attendanceLunarDate: e.target.value }))}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>ថ្ងៃសុរិយគតិ (ទុកទទេ = ចេញចុចៗតាម File ដើម)</label>
              <input
                type="text"
                placeholder="ទុកទទេ = កំពង់ចាម ត្រូវនឹងថ្ងៃទី.......ខែ.......ឆ្នាំ..."
                value={attHeaderModal.attendanceSolarDate}
                onChange={(e) => setAttHeaderModal((p) => ({ ...p, attendanceSolarDate: e.target.value }))}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>តួនាទីអ្នកចុះហត្ថលេខា</label>
              <input
                type="text"
                value={attHeaderModal.attendanceSignerTitle}
                onChange={(e) => setAttHeaderModal((p) => ({ ...p, attendanceSignerTitle: e.target.value }))}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>ស្ថាប័នបន្ទាត់ទី ១ (ឆ្វេង)</label>
              <input
                type="text"
                value={attHeaderModal.attendanceLeftLine1}
                onChange={(e) => setAttHeaderModal((p) => ({ ...p, attendanceLeftLine1: e.target.value }))}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>ស្ថាប័នបន្ទាត់ទី ២ (ឆ្វេង)</label>
              <input
                type="text"
                value={attHeaderModal.attendanceLeftLine2}
                onChange={(e) => setAttHeaderModal((p) => ({ ...p, attendanceLeftLine2: e.target.value }))}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>ស្ថាប័នបន្ទាត់ទី ៣ (ក្រុង/ទីតាំង)</label>
              <input
                type="text"
                value={attHeaderModal.attendanceLeftLine3}
                onChange={(e) => setAttHeaderModal((p) => ({ ...p, attendanceLeftLine3: e.target.value }))}
                style={inputStyle}
              />
            </div>
          </div>
        </ReportSectionDrawer>
      )}

      {/* Docked Drawer for Adding / Editing Meeting Attendee (Zero dark backdrop!) */}
      {canEdit && subTab === 'attendance' && attModal && !isExportingPdf && (
        <ReportSectionDrawer
          isOpen
          isMobile={isMobile}
          sections={[{ id: 'attendee', label: attModal.isNew ? 'បន្ថែមសមាសភាពប្រជុំ' : 'កែព័ត៌មានសមាសភាព' }]}
          activeSectionId="attendee"
          onSelectSection={() => {}}
          onSave={handleSaveAttendee}
          onCancel={() => setAttModal(null)}
          onDelete={!attModal.isNew ? () => handleDeleteAttendee(attModal.form) : null}
          theme="sky"
          headerHeight={headerHeight}
          drawerWidthPx={pcDockedLayout.isDocked ? pcDockedLayout.drawerWidth : null}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {sharedTeacherRoster.length > 0 && (
              <div>
                <label style={labelStyle}>ជ្រើសពីបញ្ជីគ្រូរួម (Auto-Sync)</label>
                <MobileCustomSelect
                  value=""
                  onChange={(e) => {
                    const picked = sharedTeacherRoster.find((t) => t.name === e.target.value);
                    if (!picked) return;
                    setAttModal((p) => ({
                      ...p,
                      form: {
                        ...p.form,
                        name: picked.name,
                        gender: picked.gender || p.form.gender || 'បព្វជិត',
                        role: picked.role || p.form.role || 'គ្រូបង្រៀន',
                        phone: picked.phone || p.form.phone || ''
                      }
                    }));
                  }}
                  style={{ ...inputStyle, background: '#f0f9ff', borderColor: '#bae6fd' }}
                >
                  <option value="">-- ជ្រើសឈ្មោះគ្រូ/មន្ត្រី ដើម្បីបំពេញស្វ័យប្រវត្តិ ({sharedTeacherRoster.length}) --</option>
                  {sharedTeacherRoster.map((t) => (
                    <option key={t.name} value={t.name}>
                      {t.name}{t.role ? ` (${t.role})` : ''}
                    </option>
                  ))}
                </MobileCustomSelect>
              </div>
            )}
            <div>
              <label style={labelStyle}>គោត្តនាម-នាម *</label>
              <input type="text" value={attModal.form.name} onChange={(e) => setAttModal((p) => ({ ...p, form: { ...p.form, name: e.target.value } }))} style={inputStyle} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <div>
                <label style={labelStyle}>ភេទ</label>
                <MobileCustomSelect value={attModal.form.gender} onChange={(e) => setAttModal((p) => ({ ...p, form: { ...p.form, gender: e.target.value } }))} style={inputStyle}>
                  <option value="បព្វជិត">បព្វជិត</option>
                  <option value="ប្រុស">ប្រុស</option>
                  <option value="ស្រី">ស្រី</option>
                </MobileCustomSelect>
              </div>
              <div>
                <label style={labelStyle}>ស្ថានភាព</label>
                <MobileCustomSelect value={attModal.form.status} onChange={(e) => setAttModal((p) => ({ ...p, form: { ...p.form, status: e.target.value } }))} style={inputStyle}>
                  <option value="វត្តមាន">វត្តមាន</option>
                  <option value="សុំច្បាប់">សុំច្បាប់</option>
                  <option value="អវត្តមាន">អវត្តមាន</option>
                </MobileCustomSelect>
              </div>
            </div>
            <div>
              <label style={labelStyle}>តួនាទី</label>
              <input type="text" value={attModal.form.role} onChange={(e) => setAttModal((p) => ({ ...p, form: { ...p.form, role: e.target.value } }))} style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>លេខទូរសព្ទ</label>
              <input type="text" value={attModal.form.phone || ''} onChange={(e) => setAttModal((p) => ({ ...p, form: { ...p.form, phone: e.target.value } }))} style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>ហត្ថលេខា / ផ្សេងៗ</label>
              <input type="text" value={attModal.form.note} onChange={(e) => setAttModal((p) => ({ ...p, form: { ...p.form, note: e.target.value } }))} style={inputStyle} />
            </div>
          </div>
        </ReportSectionDrawer>
      )}

      {/* Main Content */}
      {showMobileCards ? (
        <>
          <div style={{ paddingBottom: isMobile && isAnyDrawerOpen ? '52vh' : 0 }}>
          {subTab === 'minutes' ? (
            <div className="no-print" style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 14, padding: 14, display: 'flex', flexDirection: 'column', gap: 9 }}>
              <ReportEditableZone editMode={canEdit && isEditingMinutes} canEdit={canEdit} sectionId="title" label="ប្រធានបទ" activeSectionId={activeMinutesSection} onSelectSection={selectMinutesSection} isMobile>
                <div style={{ fontFamily: MOUL_FONT, fontSize: 14.5, color: '#0e7490', textAlign: 'center' }}>
                  {liveData.minutes.titleLine1} — {liveData.minutes.subject}
                </div>
              </ReportEditableZone>
              <ReportEditableZone editMode={canEdit && isEditingMinutes} canEdit={canEdit} sectionId="opening" label="សេចក្ដីផ្ដើម" activeSectionId={activeMinutesSection} onSelectSection={selectMinutesSection} isMobile>
                <div style={{ fontSize: 13, color: '#1e293b', lineHeight: 1.75 }}>
                  <KhmerInlineFormatted text={liveData.minutes.openingParagraph} />
                </div>
              </ReportEditableZone>
              <ReportEditableZone editMode={canEdit && isEditingMinutes} canEdit={canEdit} sectionId="agenda" label="របៀបវារៈ" activeSectionId={activeMinutesSection} onSelectSection={selectMinutesSection} isMobile>
                <div style={{ background: '#f0f9ff', border: '1px solid #bae6fd', borderRadius: 10, padding: 10 }}>
                  <div style={{ fontWeight: 800, fontSize: 12.8, color: '#0369a1', marginBottom: 4 }}>របៀបវារៈប្រជុំ</div>
                  {(liveData.minutes.agendaItems || []).map((ag, i) => (
                    <div key={i} style={{ fontSize: 12.8, color: '#0f172a', fontWeight: 700, lineHeight: 1.6 }}>
                      <KhmerInlineFormatted text={ag} />
                    </div>
                  ))}
                </div>
              </ReportEditableZone>
              <ReportEditableZone editMode={canEdit && isEditingMinutes} canEdit={canEdit} sectionId="discussions" label="ខ្លឹមសារពិភាក្សា" activeSectionId={activeMinutesSection} onSelectSection={selectMinutesSection} isMobile>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                  {(liveData.minutes.discussions || []).map((d, i) => (
                    <div key={i} style={{ fontSize: 12.8, color: '#334155', lineHeight: 1.7, borderLeft: '3px solid #0891b2', paddingLeft: 9 }}>
                      <KhmerInlineFormatted text={d} />
                    </div>
                  ))}
                </div>
              </ReportEditableZone>
            </div>
          ) : (
            <div className="no-print" style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              {filledCount === 0 ? (
                <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 14, padding: '16px 14px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
                  <div style={{ width: 42, height: 42, borderRadius: 12, background: '#f0fdfa', color: '#0f766e', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                    <FileText size={20} />
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 800, color: '#0f172a' }}>
                    ក្រដាសទទេ ១:១ ({fmtNum(data.attendees.length)} ជួរ • ស្ដីពី៖ ចុចៗ ២ ជួរ)
                  </div>
                  <div style={{ fontSize: 12.2, color: '#64748b', lineHeight: 1.55 }}>
                    រួចរាល់សម្រាប់មើល A4 ព្រីន ឬទាញយកភ្លាមៗ តាមទម្រង់ File Excel ដើម។ ឬចុច «ទាញឈ្មោះគ្រូ» ដើម្បីបំពេញឈ្មោះគ្រូសាលាស្វ័យប្រវត្តិ។
                  </div>
                </div>
              ) : (
                filledAttendees.map((a, idx) => (
                  <div key={a.id} style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 12, padding: '9px 11px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <div>
                      <div style={{ fontSize: 13.8, fontWeight: 800, color: '#0f172a' }}>{fmtNum(idx + 1)}. {a.name}</div>
                      <div style={{ fontSize: 12, color: '#64748b' }}>
                        {[a.role, a.gender ? `(${a.gender})` : ''].filter(Boolean).join(' ')}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <button
                        type="button"
                        onClick={() => canEdit && cycleAttendeeStatus(a.id)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          padding: '5px 10px',
                          borderRadius: 999,
                          border: 'none',
                          background: a.status === 'វត្តមាន' ? '#059669' : a.status === 'សុំច្បាប់' ? '#d97706' : '#dc2626',
                          color: '#ffffff',
                          fontSize: 11.8,
                          fontWeight: 700,
                          fontFamily: 'inherit',
                          cursor: canEdit ? 'pointer' : 'default'
                        }}
                      >
                        <CheckCircle2 size={12} /> {a.status}
                      </button>
                      {canEdit && (
                        <>
                          <button type="button" onClick={() => setAttModal({ isNew: false, form: { ...a } })} style={{ width: 29, height: 29, borderRadius: 8, border: '1px solid #cbd5e1', background: '#f8fafc', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                            <Edit3 size={13} />
                          </button>
                          <button type="button" onClick={() => handleDeleteAttendee(a)} style={{ width: 29, height: 29, borderRadius: 8, border: '1px solid #fecaca', background: '#fef2f2', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }} title="លុប">
                            <Trash2 size={13} color="#dc2626" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
          </div>

          <div className="offscreen-print-container" aria-hidden="true">
            {subTab === 'minutes' ? (
              <OfficialMeetingMinutesDocument
                id="offscreen-meeting-minutes-document"
                data={liveData}
                useKhmerNumerals={useKhmerNumerals}
              />
            ) : (
              <OfficialMeetingAttendanceDocument
                id="offscreen-meeting-attendance-document"
                data={liveData}
                currentMonthKey={currentMonthKey}
                useKhmerNumerals={useKhmerNumerals}
              />
            )}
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
            {subTab === 'minutes' ? (
              <OfficialMeetingMinutesDocument
                id="printable-meeting-minutes-document"
                data={liveData}
                useKhmerNumerals={useKhmerNumerals}
                editMode={canEdit && isEditingMinutes && !isExportingPdf}
                canEdit={canEdit && !isExportingPdf}
                activeEditSection={activeMinutesSection}
                onSelectEditSection={selectMinutesSection}
                isMobile={isMobile}
              />
            ) : (
              <OfficialMeetingAttendanceDocument
                id="printable-meeting-attendance-document"
                data={liveData}
                currentMonthKey={currentMonthKey}
                useKhmerNumerals={useKhmerNumerals}
                canEdit={canEdit && !isExportingPdf}
                onInlineSaveAttendee={handleInlineSaveAttendee}
                onDeleteAttendee={handleDeleteAttendee}
                onOpenHeaderEdit={openAttendanceHeaderEditor}
              />
            )}
          </A4SheetScaler>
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
