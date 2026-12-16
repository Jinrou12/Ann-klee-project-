import React, { useState, useMemo, useCallback, useRef } from 'react';
import {
  ClipboardList,
  Users,
  Plus,
  Edit3,
  Trash2,
  ArrowLeft,
  CheckCircle2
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
import { INITIAL_PRIMARY_STATS_2026 } from '../utils/schoolAdminData';
import { buildSharedTeacherRoster } from '../utils/crossModuleSync';
import { toKhmerDigits } from '../utils/khmerNumerals';
import { KHMER_SOLAR_MONTHS, getMonthEndReportDates } from '../utils/khmerCalendar';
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

const SIEMREAP_FONT = "'Khmer OS Siemreap', 'Siemreap', 'Battambang', sans-serif";
const MOUL_FONT = "'Khmer OS Muol Light', 'Khmer OS Moul Light', 'Khmer OS Muol', 'Moul', serif";

const MINUTES_EDIT_SECTIONS = [
  { id: 'title', shortLabel: 'ប្រធានបទ', label: 'ក្បាលឯកសារ និងប្រធានបទប្រជុំ' },
  { id: 'opening', shortLabel: 'សេចក្ដីផ្ដើម', label: 'សេចក្ដីផ្ដើមប្រជុំ (ពេលវេលា ប្រធាន សមាសភាព)' },
  { id: 'agenda', shortLabel: 'របៀបវារៈ', label: 'របៀបវារៈប្រជុំ' },
  { id: 'preface', shortLabel: 'កិច្ចចាប់ផ្ដើម', label: 'កិច្ចចាប់ផ្ដើម / នមស្ការ និងមតិស្វាគមន៍' },
  { id: 'discussions', shortLabel: 'ខ្លឹមសារពិភាក្សា', label: 'ខ្លឹមសារពិភាក្សាតាមរបៀបវារៈ' },
  { id: 'closing', shortLabel: 'បិទអង្គប្រជុំ', label: 'ការអានកំណត់ហេតុឡើងវិញ និងម៉ោងបញ្ចប់' },
  { id: 'signatures', shortLabel: 'ហត្ថលេខា', label: 'កាលបរិច្ឆេទ និងហត្ថលេខា' }
];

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

function buildDefaultMeetingState(monthKey = '2026-06') {
  const [yStr, mStr] = String(monthKey || '2026-06').split('-');
  const y = parseInt(yStr, 10) || 2026;
  const m = Math.max(1, Math.min(12, parseInt(mStr, 10) || 6));
  const monthName = KHMER_SOLAR_MONTHS[m - 1] || 'មិថុនា';
  const dates = getMonthEndReportDates(monthKey);

  const attendees = INITIAL_PRIMARY_STATS_2026.managementStaff.map((st, idx) => ({
    id: `att-${monthKey}-${idx + 1}`,
    name: st.name,
    gender: st.gender,
    role: st.role || 'គ្រូបង្រៀន',
    status: 'វត្តមាន', // 'វត្តមាន' | 'សុំច្បាប់' | 'អវត្តមាន'
    phone: '',
    note: ''
  }));

  return {
    id: `admin-${getMeetingMinutesStorageKey(monthKey)}`,
    meetingMinutesV1: true,
    monthKey,
    minutes: {
      leftLine1: 'មន្ទីរធម្មការនិងសាសនាខេត្តកំពង់ចាម',
      leftLine2: 'ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង',
      leftLine3: 'ក្រុងកំពង់ចាម',
      attendanceLeftLine1: 'មន្ទីរធម្មការនិងសាសនាខេត្តកំពង់ចាម',
      attendanceLeftLine2: 'ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង',
      attendanceLeftLine3: 'ក្រុងកំពង់ចាម',
      attendanceSignerTitle: 'អ្នកយកវត្តមាន',
      titleLine1: 'កំណត់ហេតុប្រជុំ',
      titleLine2: 'ស្ដីពី',
      subject: `អនុវត្តការងារប្រចាំខែ${monthName} ឆ្នាំ${toKhmerDigits(y)}`,
      schoolSubtitle: 'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម ខេត្តកំពង់ចាម',
      openingParagraph: `នៅរសៀលម៉ោងបួននិងដប់នាទី ថ្ងៃចន្ទ ដប់ប្រាំកើត ខែបឋមាសាឍ ឆ្នាំមមី អដ្ឋស័ក ពុទ្ធសករាជពីរពាន់ប្រាំរយចិតសិប ត្រូវនឹងថ្ងៃទីម្ភៃប្រាំបួន ខែ${monthName} គ្រិស្ដសករាជ${toKhmerDigits(y)} សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម ខេត្តកំពង់ចាម បានបើកកិច្ចប្រជុំពិភាក្សាស្តីពី ការអនុវត្តការងារប្រចាំខែ${monthName} ឆ្នាំ${toKhmerDigits(y)} ក្រោមអធិបតីភាព ព្រះបុណ្ណមេធា វ៉ាន់ សុក ព្រះនាយកសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម និងមានសមាសភាពចូលរួមពីមន្ត្រី លោកគ្រូ អ្នកគ្រូ ប្រមាណ ដប់បួន អង្គ/នាក់។ កិច្ចប្រជុំនេះផ្តោតសំខាន់លើរបៀបវារៈចំនួន ៤ គឺ៖`,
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
      lunarDate: dates.lunarDateText || 'ថ្ងៃចន្ទ ១៥កើត ខែបឋមាសាឍ ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០',
      solarDate: dates.solarDateTextFinance || `វត្តខេមវ័ន ថ្ងៃទី២៩ ខែ${monthName} ឆ្នាំ${toKhmerDigits(y)}`,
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
  fontSize: 14.5,
  textAlign: 'center',
  verticalAlign: 'middle',
  padding: '7px 4px',
  color: '#000000',
  background: '#ffffff'
};

const tdStyle = {
  fontFamily: SIEMREAP_FONT,
  fontWeight: 400,
  fontSize: 14.5,
  verticalAlign: 'middle',
  padding: '6px 6px',
  color: '#000000',
  background: '#ffffff'
};

function OfficialMeetingMinutesDocument({
  id = 'printable-meeting-minutes-document',
  data,
  editMode = false,
  canEdit = false,
  activeEditSection = null,
  onSelectEditSection = null,
  isMobile = false
}) {
  const m = data.minutes;
  const zoneProps = {
    editMode,
    canEdit,
    activeSectionId: activeEditSection,
    onSelectSection: onSelectEditSection,
    isMobile
  };
  return (
    <div
      id={id}
      className="printable-document"
      data-orientation="portrait"
      data-print-unwrap-zones="true"
      style={{ background: '#ffffff', color: '#000000', fontFamily: SIEMREAP_FONT, fontSize: 12.8, lineHeight: 1.85 }}
    >
        {/* Letterhead & Title */}
        <ReportEditableZone {...zoneProps} sectionId="title" label="ប្រធានបទ">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
            <div style={{ width: '52%', textAlign: 'center', paddingTop: 14, lineHeight: 1.55 }}>
              <img src="/logo-red.png" alt="Logo" style={{ width: 68, height: 68, objectFit: 'contain', display: 'block', margin: '0 auto 4px' }} />
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12 }}>{m.leftLine1}</div>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 11.4 }}>{m.leftLine2}</div>
              {m.leftLine3 ? <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 11.4 }}>{m.leftLine3}</div> : null}
            </div>
            <div style={{ width: '44%', textAlign: 'center', lineHeight: 1.5 }}>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14 }}>ព្រះរាជាណាចក្រកម្ពុជា</div>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 13 }}>ជាតិ{'\u00A0\u00A0'}សាសនា{'\u00A0\u00A0'}ព្រះមហាក្សត្រ</div>
              <div style={{ marginTop: 2 }}>
                <KhmerRoyalDivider width={106} height={8} color="#000000" />
              </div>
            </div>
          </div>

          <div style={{ textAlign: 'center', marginBottom: 12, lineHeight: 1.6 }}>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14.2 }}>{m.titleLine1}</div>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 13 }}>{m.titleLine2}</div>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 13 }}>{m.subject}</div>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12 }}>{m.schoolSubtitle}</div>
          </div>
        </ReportEditableZone>

        {/* Body */}
        <div data-print-unwrap="true" style={{ fontFamily: SIEMREAP_FONT, fontSize: 12.8, lineHeight: 1.85 }}>
          <ReportEditableZone {...zoneProps} sectionId="opening" label="សេចក្ដីផ្ដើម">
            <p style={{ textIndent: '34px', margin: '0 0 8px' }}>
              <KhmerInlineFormatted text={m.openingParagraph} />
            </p>
          </ReportEditableZone>

          <ReportEditableZone {...zoneProps} sectionId="agenda" label="របៀបវារៈ">
            <div style={{ paddingLeft: 42, marginBottom: 10 }}>
              {(m.agendaItems || []).map((item, idx) => (
                <div key={idx} style={{ fontWeight: 700, marginBottom: 2 }}>
                  <KhmerInlineFormatted text={item} />
                </div>
              ))}
            </div>
          </ReportEditableZone>

          {(m.prefaceParagraph || editMode) && (
            <ReportEditableZone {...zoneProps} sectionId="preface" label="កិច្ចចាប់ផ្ដើម">
              <p style={{ textIndent: '34px', margin: '0 0 8px', minHeight: editMode ? 22 : undefined }}>
                <KhmerInlineFormatted text={m.prefaceParagraph} />
              </p>
            </ReportEditableZone>
          )}

          <ReportEditableZone {...zoneProps} sectionId="discussions" label="ខ្លឹមសារពិភាក្សា">
            {(m.discussions || []).map((disc, idx) => (
              <p key={idx} style={{ textIndent: '34px', margin: '0 0 8px', whiteSpace: 'pre-line' }}>
                <KhmerInlineFormatted text={disc} />
              </p>
            ))}
          </ReportEditableZone>

          {(m.closingParagraph || m.endTimeParagraph || editMode) && (
            <ReportEditableZone {...zoneProps} sectionId="closing" label="បិទអង្គប្រជុំ">
              {m.closingParagraph && (
                <p style={{ textIndent: '34px', margin: '0 0 8px' }}>
                  <KhmerInlineFormatted text={m.closingParagraph} />
                </p>
              )}
              {m.endTimeParagraph && (
                <p style={{ textIndent: '34px', margin: '0 0 14px' }}>
                  <KhmerInlineFormatted text={m.endTimeParagraph} />
                </p>
              )}
            </ReportEditableZone>
          )}
        </div>

        {/* Dual Signatures */}
        <ReportEditableZone {...zoneProps} sectionId="signatures" label="ហត្ថលេខា">
          <div className="signature-block avoid-break" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginTop: 20, lineHeight: 1.65 }}>
            <div style={{ width: '48%', textAlign: 'center', paddingTop: 18 }}>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.2 }}>{m.chairSeenLine}</div>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.8, marginTop: 6 }}>{m.chairTitle}</div>
            </div>
            <div style={{ width: '48%', textAlign: 'center' }}>
              <div style={{ fontFamily: SIEMREAP_FONT, fontSize: 12 }}>{m.lunarDate}</div>
              <div style={{ fontFamily: SIEMREAP_FONT, fontSize: 12 }}>{m.solarDate}</div>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.8, marginTop: 4 }}>{m.secretaryTitle}</div>
            </div>
          </div>
        </ReportEditableZone>
    </div>
  );
}

function OfficialMeetingAttendanceDocument({
  id = 'printable-meeting-attendance-document',
  data,
  useKhmerNumerals,
  canEdit = false,
  onInlineSaveAttendee = null,
  onDeleteAttendee = null
}) {
  const [editingRowId, setEditingRowId] = useState(null);
  const [rowDraft, setRowDraft] = useState(null);
  const m = data.minutes;
  const attendees = data.attendees || [];
  const fmt = (n) => (useKhmerNumerals ? toKhmerDigits(n) : String(n));

  const canInline = Boolean(canEdit && onInlineSaveAttendee);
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

  return (
    <div
      id={id}
      className="printable-document"
      data-orientation="portrait"
      data-print-unwrap-zones="true"
      style={{ background: '#ffffff', color: '#000000', fontFamily: SIEMREAP_FONT, fontSize: 12.8, lineHeight: 1.85 }}
    >
        {/* Authentic Top-Centered Kingdom + Left-Below Ministry/School (Source 03. តារាងវត្តមានចុះវត្តមានប្រជុំ.xlsx) */}
        <div style={{ textAlign: 'center', lineHeight: 1.5, marginBottom: 4 }}>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 15 }}>ព្រះរាជាណាចក្រកម្ពុជា</div>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14.5 }}>ជាតិ{'\u00A0\u00A0'}សាសនា{'\u00A0\u00A0'}ព្រះមហាក្សត្រ</div>
          <div style={{ marginTop: 2 }}>
            <KhmerRoyalDivider width={116} height={9} color="#000000" />
          </div>
        </div>

        <div style={{ marginBottom: 10, lineHeight: 1.55, textAlign: 'left' }}>
          <div style={{ display: 'inline-block', textAlign: 'center' }}>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.8 }}>{attLeft1}</div>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.8 }}>{attLeft2}</div>
            {attLeft3 ? <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.8 }}>{attLeft3}</div> : null}
          </div>
        </div>

        <div style={{ textAlign: 'center', marginBottom: 10, lineHeight: 1.65 }}>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 15.5 }}>បញ្ជីវត្តមានអង្គប្រជុំ</div>
          <div style={{ fontFamily: SIEMREAP_FONT, fontSize: 14.8, textAlign: 'left', marginTop: 4 }}>
            ស្ដីពី៖ {m.subject}
          </div>
        </div>

        <table
          className={`official-grid new-module-print-table${canInline ? ' has-inline-action-col' : ''}`}
          style={{ width: '100%', tableLayout: 'fixed' }}
        >
          <colgroup>
            <col style={{ width: '7%' }} />
            <col style={{ width: '25%' }} />
            <col style={{ width: '10%' }} />
            <col style={{ width: '23%' }} />
            <col style={{ width: '19%' }} />
            <col style={{ width: '16%' }} />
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
                    gender: a.gender || 'បព្វជិត',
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
                      a.name
                    )}
                  </td>
                  <td style={{ ...tdStyle, textAlign: 'center', padding: isEditing ? '3px 3px' : tdStyle.padding }}>
                    {isEditing && activeDraft ? (
                      <InlineCellSelect
                        align="center"
                        value={activeDraft.values.gender}
                        options={['បព្វជិត', 'ប្រុស', 'ស្រី']}
                        onChange={(v) => setVal('gender', v)}
                        onEnter={commitEdit}
                        onEscape={closeEdit}
                        autoFocus={activeDraft.focus === 'gender'}
                      />
                    ) : (
                      a.gender
                    )}
                  </td>
                  <td style={{ ...tdStyle, textAlign: 'left', padding: isEditing ? '3px 4px' : tdStyle.padding }}>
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
                  <td style={{ ...tdStyle, textAlign: 'center', padding: isEditing ? '3px 4px' : tdStyle.padding }}>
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
        <div className="signature-block avoid-break" style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 22, lineHeight: 1.65 }}>
          <div style={{ width: '54%', textAlign: 'center' }}>
            <div style={{ fontFamily: SIEMREAP_FONT, fontSize: 14.5 }}>{m.lunarDate}</div>
            <div style={{ fontFamily: SIEMREAP_FONT, fontSize: 14.5 }}>{m.solarDate}</div>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 15, marginTop: 4 }}>{attSignerTitle}</div>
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
  const defaults = useMemo(() => {
    const base = buildDefaultMeetingState(currentMonthKey);
    if (Array.isArray(liveSchoolStaff) && liveSchoolStaff.length > 0) {
      return {
        ...base,
        attendees: liveSchoolStaff.map((st, idx) => ({
          id: `att-${currentMonthKey}-${idx + 1}`,
          name: st.name || '',
          gender: st.gender || 'បព្វជិត',
          role: st.role || 'គ្រូបង្រៀន',
          status: 'វត្តមាន',
          phone: st.phone || '',
          note: ''
        }))
      };
    }
    return base;
  }, [currentMonthKey, liveSchoolStaff]);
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
    return {
      ...defaults,
      ...(rawSaved || {}),
      minutes: {
        ...defaults.minutes,
        ...rawMin,
        leftLine2: minSplit.l2,
        leftLine3: minSplit.l3,
        attendanceLeftLine2: attSplit.l2,
        attendanceLeftLine3: attSplit.l3
      },
      attendees: Array.isArray(rawSaved?.attendees) ? rawSaved.attendees : defaults.attendees
    };
  }, [defaults, rawSaved]);

  const commitData = useCallback(
    (nextData, msg) => {
      if (typeof onUpdateAdminReport !== 'function') return;
      onUpdateAdminReport(storageKey, nextData);
      if (msg) showToast(msg);
    },
    [onUpdateAdminReport, storageKey, showToast]
  );

  const fmtNum = (n) => (useKhmerNumerals ? toKhmerDigits(n) : String(n));
  const presentCount = data.attendees.filter((a) => a.status === 'វត្តមាន').length;

  const cycleAttendeeStatus = (attId) => {
    const order = ['វត្តមាន', 'សុំច្បាប់', 'អវត្តមាន'];
    const nextAtt = data.attendees.map((a) => {
      if (a.id !== attId) return a;
      const nextStatus = order[(order.indexOf(a.status) + 1) % order.length];
      return { ...a, status: nextStatus };
    });
    commitData({ ...data, attendees: nextAtt });
  };

  const handleSaveAttendee = () => {
    if (!attModal) return;
    const name = String(attModal.form.name || '').trim();
    if (!name) {
      alert('សូមបញ្ចូលឈ្មោះសមាសភាពចូលរួម!');
      return;
    }
    const cleanForm = { ...attModal.form, name };
    const nextAtt = attModal.isNew
      ? [...data.attendees, cleanForm]
      : data.attendees.map((a) => (a.id === cleanForm.id ? cleanForm : a));
    commitData({ ...data, attendees: nextAtt }, attModal.isNew ? 'បានបន្ថែមឈ្មោះចូលរួមប្រជុំ' : 'បានរក្សាទុកការកែប្រែ');
    setAttModal(null);
  };

  const handleInlineSaveAttendee = (attId, values) => {
    const name = String(values?.name || '').trim();
    if (!name) {
      showToast('ឈ្មោះមិនអាចទទេបានទេ');
      return;
    }
    const nextAtt = data.attendees.map((a) =>
      a.id === attId
        ? {
            ...a,
            name,
            gender: values.gender || 'បព្វជិត',
            role: String(values.role || '').trim(),
            phone: String(values.phone || '').trim(),
            status: values.status || 'វត្តមាន',
            note: String(values.note || '').trim()
          }
        : a
    );
    commitData({ ...data, attendees: nextAtt }, 'បានរក្សាទុកការកែប្រែវត្តមាន');
  };

  const handleDeleteAttendee = (att) => {
    if (!window.confirm(`លុបឈ្មោះ «${att.name}» ចេញពីបញ្ជីវត្តមាន?`)) return;
    commitData({ ...data, attendees: data.attendees.filter((a) => a.id !== att.id) }, 'បានលុបឈ្មោះចេញពីបញ្ជីវត្តមាន');
    if (attModal?.form?.id === att.id) setAttModal(null);
  };

  const liveData = useMemo(() => {
    if (subTab === 'minutes' && isEditingMinutes && minutesDraft) {
      return { ...data, minutes: serializeMinutesDraft(minutesDraft) };
    }
    return data;
  }, [data, subTab, isEditingMinutes, minutesDraft]);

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
      ((subTab === 'minutes' && isEditingMinutes && activeMinutesSection) || (subTab === 'attendance' && attModal))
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
      await exportGenericAdminDocToWord({
        fileName: `កំណត់ហេតុប្រជុំ_${currentMonthKey}.docx`,
        orientation: 'portrait',
        showLogo: true,
        logoPath: '/logo-red.png',
        logoWidthPx: 68,
        logoHeightPx: 68,
        bodySizePt: 11.5,
        mobileWysiwyg: isMobile,
        leftHeaderLines: [m.leftLine1, m.leftLine2, m.leftLine3].filter(Boolean),
        titleLines: [m.titleLine1, m.titleLine2, m.subject, m.schoolSubtitle],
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
            text: disc,
            indent: true,
            align: 'both'
          })),
          m.closingParagraph ? { text: m.closingParagraph, indent: true, align: 'both' } : null,
          m.endTimeParagraph ? { text: m.endTimeParagraph, indent: true, align: 'both' } : null
        ].filter(Boolean),
        signatures: {
          leftLines: [
            { text: m.chairSeenLine, moul: true },
            { text: m.chairTitle, moul: true, spaceBefore: 60 }
          ],
          rightLines: [
            { text: m.lunarDate },
            { text: m.solarDate },
            { text: m.secretaryTitle, moul: true, spaceBefore: 50 }
          ]
        }
      });
    } else {
      const attLeft1 = m.attendanceLeftLine1 || 'មន្ទីរធម្មការនិងសាសនាខេត្តកំពង់ចាម';
      const attLeft2 = m.attendanceLeftLine2 || 'ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង';
      const attLeft3 = m.attendanceLeftLine3 ?? 'ក្រុងកំពង់ចាម';
      const attSigner = m.attendanceSignerTitle || 'អ្នកយកវត្តមាន';
      await exportGenericAdminDocToWord({
        fileName: `បញ្ជីវត្តមានអង្គប្រជុំ_${currentMonthKey}.docx`,
        orientation: 'portrait',
        headerLayout: 'kingdom_center_org_left',
        showLogo: false,
        mobileWysiwyg: isMobile,
        leftHeaderLines: [attLeft1, attLeft2, attLeft3].filter(Boolean),
        titleBlocks: [
          { text: 'បញ្ជីវត្តមានអង្គប្រជុំ', sizePt: 12, moul: true },
          { text: `ស្ដីពី៖ ${m.subject}`, sizePt: 11, moul: false, align: 'left' }
        ],
        table: {
          colPercents: [7, 25, 10, 23, 19, 16],
          fontSizePt: 11,
          headers: ['ល.រ', 'គោត្តនាម-នាម', 'ភេទ', 'តួនាទី', 'លេខទូរសព្ទ', 'ហត្ថលេខា'],
          rows: data.attendees.map((a, i) => [
            { text: fmtNum(i + 1), align: 'center' },
            { text: a.name, align: 'left' },
            { text: a.gender, align: 'center' },
            { text: a.role, align: 'left' },
            { text: a.phone || '', align: 'center' },
            { text: a.note || '', align: 'center' }
          ])
        },
        signatures: {
          leftLines: [],
          rightLines: [
            { text: m.lunarDate, sizePt: 11 },
            { text: m.solarDate, sizePt: 11 },
            { text: attSigner, moul: true, sizePt: 11, spaceBefore: 50 }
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
    await exportGenericAdminSheetToExcel({
      fileName: `បញ្ជីវត្តមានអង្គប្រជុំ_${currentMonthKey}.xlsx`,
      sheetName: 'វត្តមានអង្គប្រជុំ',
      orientation: 'portrait',
      leftHeaderLines: [attLeft1, attLeft2, attLeft3].filter(Boolean),
      titleLines: ['បញ្ជីវត្តមានអង្គប្រជុំ', `ស្ដីពី៖ ${m.subject}`],
      colWidths: [7, 24, 10, 24, 20, 16],
      headers: ['ល.រ', 'គោត្តនាម-នាម', 'ភេទ', 'តួនាទី', 'លេខទូរសព្ទ', 'ហត្ថលេខា'],
      rows: data.attendees.map((a, i) => [fmtNum(i + 1), a.name, a.gender, a.role, a.phone || '', a.note || '']),
      colAligns: ['center', 'left', 'center', 'left', 'center', 'center'],
      signatures: {
        rightLunar: m.lunarDate,
        rightSolar: m.solarDate,
        rightTitle: attSigner
      }
    });
  };

  const showMobileCards = isMobile && !mobilePreviewA4;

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
                  វត្តមាន {fmtNum(presentCount)}/{fmtNum(data.attendees.length)} អង្គ/នាក់
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
              {onBackToMain && (
                <button type="button" onClick={onBackToMain} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, height: 32, padding: '0 12px', borderRadius: 999, border: '1px solid #cbd5e1', background: '#f8fafc', color: '#334155', fontSize: 12.2, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}>
                  <ArrowLeft size={14} /> <span>ត្រឡប់</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Row 1: 2 Full-Width Segmented Mode Tabs */}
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
            { id: 'attendance', label: `បញ្ជីវត្តមានប្រជុំ (${fmtNum(presentCount)}/${fmtNum(data.attendees.length)})`, icon: Users }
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

        {/* Row 2 (Centered): Actions + Joined Export Pill Strip */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: isMobile ? 8 : 12, marginTop: 11 }}>
          {canEdit && (subTab === 'attendance' || (isMobile && subTab === 'minutes')) && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              {isMobile && subTab === 'minutes' && (
                <button
                  type="button"
                  onClick={() => (isEditingMinutes ? closeMinutesEditMode(false) : openMinutesEditor())}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    background: isEditingMinutes ? '#0f172a' : '#0891b2',
                    border: 'none',
                    color: '#ffffff',
                    padding: '7px 11px',
                    borderRadius: 8,
                    fontSize: 12.5,
                    fontWeight: 700,
                    fontFamily: 'inherit',
                    cursor: 'pointer'
                  }}
                >
                  <Edit3 size={14} /> {isEditingMinutes ? 'បិទ Edit Mode' : 'កែកំណត់ហេតុប្រជុំ'}
                </button>
              )}
              {subTab === 'attendance' && (
                <button
                  type="button"
                  onClick={() =>
                    setAttModal({
                      isNew: true,
                      form: { id: `att-${Date.now()}`, name: '', gender: 'បព្វជិត', role: 'គ្រូបង្រៀន', status: 'វត្តមាន', note: '' }
                    })
                  }
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: '#0891b2', border: 'none', color: '#ffffff', padding: isMobile ? '7px 11px' : '8px 13px', borderRadius: 8, fontSize: 12.5, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}
                >
                  <Plus size={14} /> បន្ថែមសមាសភាព
                </button>
              )}
            </div>
          )}

          <JoinedExportBar
            isMobile={isMobile}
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

        {/* Quick 1-click attendance checklist on PC when on attendance tab */}
        {!isMobile && subTab === 'attendance' && canEdit && (
          <div style={{ marginTop: 10, padding: '8px 10px', borderRadius: 10, background: '#f8fafc', border: '1px solid #e2e8f0', display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {data.attendees.map((a) => {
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
                <label style={labelStyle}>សេចក្ដីផ្ដើមប្រជុំ (ពេលវេលា ប្រធាន សមាសភាព)</label>
                <KhmerRichTextarea
                  rows={8}
                  value={minutesDraft.openingParagraph || ''}
                  onChange={(val) => setMinutesDraft((p) => ({ ...p, openingParagraph: val }))}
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
                <div>
                  <label style={labelStyle}>ថ្ងៃចន្ទគតិ</label>
                  <input type="text" value={minutesDraft.lunarDate || ''} onChange={(e) => setMinutesDraft((p) => ({ ...p, lunarDate: e.target.value }))} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>ថ្ងៃសុរិយគតិ</label>
                  <input type="text" value={minutesDraft.solarDate || ''} onChange={(e) => setMinutesDraft((p) => ({ ...p, solarDate: e.target.value }))} style={inputStyle} />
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
                <select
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
                </select>
              </div>
            )}
            <div>
              <label style={labelStyle}>គោត្តនាម-នាម *</label>
              <input type="text" value={attModal.form.name} onChange={(e) => setAttModal((p) => ({ ...p, form: { ...p.form, name: e.target.value } }))} style={inputStyle} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <div>
                <label style={labelStyle}>ភេទ</label>
                <select value={attModal.form.gender} onChange={(e) => setAttModal((p) => ({ ...p, form: { ...p.form, gender: e.target.value } }))} style={inputStyle}>
                  <option value="បព្វជិត">បព្វជិត</option>
                  <option value="ប្រុស">ប្រុស</option>
                  <option value="ស្រី">ស្រី</option>
                </select>
              </div>
              <div>
                <label style={labelStyle}>ស្ថានភាព</label>
                <select value={attModal.form.status} onChange={(e) => setAttModal((p) => ({ ...p, form: { ...p.form, status: e.target.value } }))} style={inputStyle}>
                  <option value="វត្តមាន">វត្តមាន</option>
                  <option value="សុំច្បាប់">សុំច្បាប់</option>
                  <option value="អវត្តមាន">អវត្តមាន</option>
                </select>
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
              {data.attendees.map((a, idx) => (
                <div key={a.id} style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 12, padding: '9px 11px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div>
                    <div style={{ fontSize: 13.8, fontWeight: 800, color: '#0f172a' }}>{fmtNum(idx + 1)}. {a.name}</div>
                    <div style={{ fontSize: 12, color: '#64748b' }}>{a.role} ({a.gender})</div>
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
              ))}
            </div>
          )}
          </div>

          <div className="offscreen-print-container" aria-hidden="true">
            {subTab === 'minutes' ? (
              <OfficialMeetingMinutesDocument id="offscreen-meeting-minutes-document" data={liveData} />
            ) : (
              <OfficialMeetingAttendanceDocument id="offscreen-meeting-attendance-document" data={data} useKhmerNumerals={useKhmerNumerals} />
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
                editMode={canEdit && isEditingMinutes && !isExportingPdf}
                canEdit={canEdit && !isExportingPdf}
                activeEditSection={activeMinutesSection}
                onSelectEditSection={selectMinutesSection}
                isMobile={isMobile}
              />
            ) : (
              <OfficialMeetingAttendanceDocument
                id="printable-meeting-attendance-document"
                data={data}
                useKhmerNumerals={useKhmerNumerals}
                canEdit={canEdit && !isExportingPdf}
                onInlineSaveAttendee={handleInlineSaveAttendee}
                onDeleteAttendee={handleDeleteAttendee}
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
