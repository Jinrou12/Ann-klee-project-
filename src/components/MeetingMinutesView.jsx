import React, { useState, useMemo, useCallback, useRef } from 'react';
import {
  ClipboardList,
  Users,
  Plus,
  Edit3,
  Trash2,
  FileText,
  FileSpreadsheet,
  Printer,
  ArrowLeft,
  Save,
  X,
  RotateCcw,
  CheckCircle2
} from 'lucide-react';
import KhmerRoyalDivider from './KhmerRoyalDivider';
import A4SheetScaler, { PrintMarginFrame } from './A4SheetScaler';
import TelegramSendMenu from './TelegramSendMenu';
import { INITIAL_PRIMARY_STATS_2026 } from '../utils/schoolAdminData';
import { toKhmerDigits } from '../utils/khmerNumerals';
import { KHMER_SOLAR_MONTHS, getMonthEndReportDates } from '../utils/khmerCalendar';
import { exportGenericAdminDocToWord } from '../utils/wordExporter';
import { exportGenericAdminSheetToExcel } from '../utils/excelExporter';
import { exportElementToPdf } from '../utils/pdfExporter';

const SIEMREAP_FONT = "'Khmer OS Siemreap', 'Siemreap', 'Battambang', sans-serif";
const MOUL_FONT = "'Khmer OS Muol Light', 'Khmer OS Moul Light', 'Khmer OS Muol', 'Moul', serif";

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
      leftLine1: 'សាលាអនុគណក្រុងកំពង់ចាម',
      leftLine2: 'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម',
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
      lunarDate: dates.lunarDate || 'ថ្ងៃចន្ទ ១៥កើត ខែបឋមាសាឍ ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០',
      solarDate: dates.solarDate || `វត្តខេមវ័ន ថ្ងៃទី២៩ ខែ${monthName} ឆ្នាំ${toKhmerDigits(y)}`,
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
  fontSize: 12,
  textAlign: 'center',
  verticalAlign: 'middle',
  padding: '6px 4px',
  color: '#000000',
  background: '#ffffff'
};

const tdStyle = {
  fontFamily: SIEMREAP_FONT,
  fontWeight: 400,
  fontSize: 12.5,
  verticalAlign: 'middle',
  padding: '5px 6px',
  color: '#000000',
  background: '#ffffff'
};

function OfficialMeetingMinutesDocument({ id = 'printable-meeting-minutes-document', data }) {
  const m = data.minutes;
  return (
    <div id={id} className="printable-document" data-orientation="portrait" style={{ background: '#ffffff', color: '#000000' }}>
      <PrintMarginFrame isLandscape={false}>
        {/* Letterhead */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
          <div style={{ width: '52%', textAlign: 'center', paddingTop: 14, lineHeight: 1.55 }}>
            <img src="/logo.png" alt="Logo" style={{ width: 52, height: 52, objectFit: 'contain', display: 'block', margin: '0 auto 4px' }} />
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12 }}>{m.leftLine1}</div>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 11.4 }}>{m.leftLine2}</div>
          </div>
          <div style={{ width: '44%', textAlign: 'center', lineHeight: 1.5 }}>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14 }}>ព្រះរាជាណាចក្រកម្ពុជា</div>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 13 }}>ជាតិ{'\u00A0\u00A0'}សាសនា{'\u00A0\u00A0'}ព្រះមហាក្សត្រ</div>
            <div style={{ marginTop: 2 }}>
              <KhmerRoyalDivider width={106} height={8} color="#000000" />
            </div>
          </div>
        </div>

        {/* Title */}
        <div style={{ textAlign: 'center', marginBottom: 12, lineHeight: 1.6 }}>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14.2 }}>{m.titleLine1}</div>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 13 }}>{m.titleLine2}</div>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 13 }}>{m.subject}</div>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12 }}>{m.schoolSubtitle}</div>
        </div>

        {/* Body */}
        <div style={{ fontFamily: SIEMREAP_FONT, fontSize: 12.8, lineHeight: 1.85 }}>
          <p style={{ textIndent: '34px', margin: '0 0 8px' }}>{m.openingParagraph}</p>

          <div style={{ paddingLeft: 42, marginBottom: 10 }}>
            {(m.agendaItems || []).map((item, idx) => (
              <div key={idx} style={{ fontWeight: 700, marginBottom: 2 }}>{item}</div>
            ))}
          </div>

          {m.prefaceParagraph && <p style={{ textIndent: '34px', margin: '0 0 8px' }}>{m.prefaceParagraph}</p>}

          {(m.discussions || []).map((disc, idx) => (
            <p key={idx} style={{ textIndent: '34px', margin: '0 0 8px', whiteSpace: 'pre-line' }}>
              {disc}
            </p>
          ))}

          {m.closingParagraph && <p style={{ textIndent: '34px', margin: '0 0 8px' }}>{m.closingParagraph}</p>}
          {m.endTimeParagraph && <p style={{ textIndent: '34px', margin: '0 0 14px' }}>{m.endTimeParagraph}</p>}
        </div>

        {/* Dual Signatures */}
        <div className="avoid-break" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginTop: 20, lineHeight: 1.65 }}>
          <div style={{ width: '48%', textAlign: 'center', paddingTop: 22 }}>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.2 }}>{m.chairSeenLine}</div>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.8, marginTop: 6 }}>{m.chairTitle}</div>
          </div>
          <div style={{ width: '48%', textAlign: 'center' }}>
            <div style={{ fontFamily: SIEMREAP_FONT, fontSize: 12 }}>{m.lunarDate}</div>
            <div style={{ fontFamily: SIEMREAP_FONT, fontSize: 12 }}>{m.solarDate}</div>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.8, marginTop: 4 }}>{m.secretaryTitle}</div>
          </div>
        </div>
      </PrintMarginFrame>
    </div>
  );
}

function OfficialMeetingAttendanceDocument({ id = 'printable-meeting-attendance-document', data, useKhmerNumerals }) {
  const m = data.minutes;
  const fmt = (n) => (useKhmerNumerals ? toKhmerDigits(n) : String(n));
  const presentCount = (data.attendees || []).filter((a) => a.status === 'វត្តមាន').length;
  const leaveCount = (data.attendees || []).filter((a) => a.status === 'សុំច្បាប់').length;
  const absentCount = (data.attendees || []).filter((a) => a.status === 'អវត្តមាន').length;

  return (
    <div id={id} className="printable-document" data-orientation="portrait" style={{ background: '#ffffff', color: '#000000' }}>
      <PrintMarginFrame isLandscape={false}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
          <div style={{ width: '52%', textAlign: 'center', paddingTop: 14, lineHeight: 1.55 }}>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12 }}>{m.leftLine1}</div>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 11.4 }}>{m.leftLine2}</div>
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
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14 }}>បញ្ជីវត្តមានប្រជុំ</div>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.6 }}>ស្ដីពី {m.subject}</div>
        </div>

        <table className="official-grid" style={{ width: '100%', tableLayout: 'fixed' }}>
          <colgroup>
            <col style={{ width: '7%' }} />
            <col style={{ width: '28%' }} />
            <col style={{ width: '11%' }} />
            <col style={{ width: '21%' }} />
            <col style={{ width: '13%' }} />
            <col style={{ width: '20%' }} />
          </colgroup>
          <thead>
            <tr>
              <th style={thStyle}>ល.រ</th>
              <th style={thStyle}>គោត្តនាម-នាម</th>
              <th style={thStyle}>ភេទ</th>
              <th style={thStyle}>តួនាទី</th>
              <th style={thStyle}>វត្តមាន</th>
              <th style={thStyle}>ហត្ថលេខា/ផ្សេងៗ</th>
            </tr>
          </thead>
          <tbody>
            {(data.attendees || []).map((a, idx) => (
              <tr key={a.id}>
                <td style={{ ...tdStyle, textAlign: 'center' }}>{fmt(idx + 1)}</td>
                <td style={{ ...tdStyle, textAlign: 'left' }}>{a.name}</td>
                <td style={{ ...tdStyle, textAlign: 'center' }}>{a.gender}</td>
                <td style={{ ...tdStyle, textAlign: 'left' }}>{a.role}</td>
                <td style={{ ...tdStyle, textAlign: 'center', fontWeight: a.status === 'វត្តមាន' ? 700 : 400 }}>{a.status}</td>
                <td style={{ ...tdStyle, textAlign: 'center' }}>{a.note}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div style={{ marginTop: 8, fontFamily: SIEMREAP_FONT, fontSize: 12.2 }}>
          សរុបសមាសភាព៖ <strong>{fmt(data.attendees.length)} អង្គ/នាក់</strong> (វត្តមាន <strong>{fmt(presentCount)}</strong> • សុំច្បាប់ <strong>{fmt(leaveCount)}</strong> • អវត្តមាន <strong>{fmt(absentCount)}</strong>)
        </div>

        <div className="avoid-break" style={{ display: 'flex', justifyContent: 'space-between', marginTop: 22, lineHeight: 1.65 }}>
          <div style={{ width: '48%', textAlign: 'center', paddingTop: 20 }}>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.2 }}>{m.chairSeenLine}</div>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.8, marginTop: 6 }}>{m.chairTitle}</div>
          </div>
          <div style={{ width: '48%', textAlign: 'center' }}>
            <div style={{ fontFamily: SIEMREAP_FONT, fontSize: 12 }}>{m.lunarDate}</div>
            <div style={{ fontFamily: SIEMREAP_FONT, fontSize: 12 }}>{m.solarDate}</div>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.8, marginTop: 4 }}>{m.secretaryTitle}</div>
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

const textareaStyle = { ...inputStyle, height: 'auto', padding: '8px 10px', lineHeight: 1.6 };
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
  onResetSynthesizedReport,
  onBackToMain
}) {
  const [subTab, setSubTab] = useState('minutes'); // 'minutes' | 'attendance'
  const [minutesModalOpen, setMinutesModalOpen] = useState(false);
  const [minutesDraft, setMinutesDraft] = useState(null);
  const [attModal, setAttModal] = useState(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const toastRef = useRef(null);

  const showToast = useCallback((msg) => {
    setToastMsg(msg);
    if (toastRef.current) clearTimeout(toastRef.current);
    toastRef.current = setTimeout(() => setToastMsg(''), 2600);
  }, []);

  const storageKey = getMeetingMinutesStorageKey(currentMonthKey);
  const defaults = useMemo(() => buildDefaultMeetingState(currentMonthKey), [currentMonthKey]);
  const rawSaved = adminReports?.[storageKey] || null;
  const hasCustomOverride = Boolean(rawSaved && typeof rawSaved === 'object');

  const data = useMemo(
    () => ({
      ...defaults,
      ...(rawSaved || {}),
      minutes: { ...defaults.minutes, ...(rawSaved?.minutes || {}) },
      attendees: Array.isArray(rawSaved?.attendees) ? rawSaved.attendees : defaults.attendees
    }),
    [defaults, rawSaved]
  );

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

  const handleDeleteAttendee = (att) => {
    if (!window.confirm(`លុបឈ្មោះ «${att.name}» ចេញពីបញ្ជីវត្តមាន?`)) return;
    commitData({ ...data, attendees: data.attendees.filter((a) => a.id !== att.id) }, 'បានលុបឈ្មោះចេញពីបញ្ជីវត្តមាន');
    if (attModal?.form?.id === att.id) setAttModal(null);
  };

  const openMinutesEditor = () => {
    setMinutesDraft({
      ...data.minutes,
      agendaText: (data.minutes.agendaItems || []).join('\n'),
      discussionsText: (data.minutes.discussions || []).join('\n\n')
    });
    setMinutesModalOpen(true);
  };

  const handleSaveMinutes = () => {
    if (!minutesDraft) return;
    const { agendaText, discussionsText, ...rest } = minutesDraft;
    const nextMinutes = {
      ...rest,
      agendaItems: String(agendaText || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean),
      discussions: String(discussionsText || '').split(/\r?\n\s*\r?\n/).map((s) => s.trim()).filter(Boolean)
    };
    commitData({ ...data, minutes: nextMinutes }, 'បានរក្សាទុកកំណត់ហេតុប្រជុំរួចរាល់');
    setMinutesModalOpen(false);
  };

  const docId = subTab === 'minutes' ? 'printable-meeting-minutes-document' : 'printable-meeting-attendance-document';
  const offId = subTab === 'minutes' ? 'offscreen-meeting-minutes-document' : 'offscreen-meeting-attendance-document';

  const handleDownloadPdf = async () => {
    const el = document.getElementById(docId) || document.getElementById(offId);
    if (!el) return;
    setIsExportingPdf(true);
    try {
      await exportElementToPdf(
        el,
        `${subTab === 'minutes' ? 'កំណត់ហេតុប្រជុំ' : 'បញ្ជីវត្តមានប្រជុំ'}_${currentMonthKey}.pdf`,
        { isMobile }
      );
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownloadWord = async () => {
    const m = data.minutes;
    if (subTab === 'minutes') {
      await exportGenericAdminDocToWord({
        fileName: `កំណត់ហេតុប្រជុំ_${currentMonthKey}.docx`,
        orientation: 'portrait',
        showLogo: true,
        mobileWysiwyg: isMobile,
        leftHeaderLines: [m.leftLine1, m.leftLine2],
        titleLines: [m.titleLine1, m.titleLine2, m.subject, m.schoolSubtitle],
        paragraphs: [
          m.openingParagraph,
          ...(m.agendaItems || []),
          m.prefaceParagraph,
          ...(m.discussions || []),
          m.closingParagraph,
          m.endTimeParagraph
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
      await exportGenericAdminDocToWord({
        fileName: `បញ្ជីវត្តមានប្រជុំ_${currentMonthKey}.docx`,
        orientation: 'portrait',
        showLogo: false,
        mobileWysiwyg: isMobile,
        leftHeaderLines: [m.leftLine1, m.leftLine2],
        titleLines: ['បញ្ជីវត្តមានប្រជុំ', `ស្ដីពី ${m.subject}`],
        table: {
          colPercents: [7, 28, 11, 21, 13, 20],
          headers: ['ល.រ', 'គោត្តនាម-នាម', 'ភេទ', 'តួនាទី', 'វត្តមាន', 'ហត្ថលេខា/ផ្សេងៗ'],
          rows: data.attendees.map((a, i) => [
            { text: fmtNum(i + 1), align: 'center' },
            { text: a.name, align: 'left' },
            { text: a.gender, align: 'center' },
            { text: a.role, align: 'left' },
            { text: a.status, align: 'center', bold: a.status === 'វត្តមាន' },
            { text: a.note || '', align: 'center' }
          ])
        },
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
    }
  };

  const handleDownloadExcel = async () => {
    const m = data.minutes;
    await exportGenericAdminSheetToExcel({
      fileName: `បញ្ជីវត្តមានប្រជុំ_${currentMonthKey}.xlsx`,
      sheetName: 'វត្តមានប្រជុំ',
      orientation: 'portrait',
      leftHeaderLines: [m.leftLine1, m.leftLine2],
      titleLines: ['បញ្ជីវត្តមានប្រជុំ', `ស្ដីពី ${m.subject}`],
      colWidths: [7, 24, 11, 20, 13, 18],
      headers: ['ល.រ', 'គោត្តនាម-នាម', 'ភេទ', 'តួនាទី', 'វត្តមាន', 'ហត្ថលេខា/ផ្សេងៗ'],
      rows: data.attendees.map((a, i) => [fmtNum(i + 1), a.name, a.gender, a.role, a.status, a.note || '']),
      colAligns: ['center', 'left', 'center', 'left', 'center', 'center'],
      signatures: {
        leftSeen: m.chairSeenLine,
        leftTitle: m.chairTitle,
        rightLunar: m.lunarDate,
        rightSolar: m.solarDate,
        rightTitle: m.secretaryTitle
      }
    });
  };

  const showMobileCards = isMobile && !mobilePreviewA4;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: isMobile ? 10 : 14 }}>
      {/* Top Toolbar */}
      <div className="no-print" style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 16, padding: isMobile ? '12px' : '16px 20px', boxShadow: '0 2px 10px rgba(15, 23, 42, 0.05)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, paddingBottom: 12, borderBottom: '1px solid #e2e8f0' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: isMobile ? 38 : 42, height: isMobile ? 38 : 42, borderRadius: 11, background: 'linear-gradient(135deg, #0891b2 0%, #155e75 100%)', color: '#ffffff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <ClipboardList size={isMobile ? 19 : 21} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: isMobile ? 15.5 : 18, fontWeight: 800, color: '#0f172a' }}>
                វត្តមានប្រជុំ និងកំណត់ហេតុប្រជុំ
              </h2>
              <div style={{ fontSize: isMobile ? 11.5 : 12.5, color: '#64748b', marginTop: 2 }}>
                {data.minutes.subject} • វត្តមាន {fmtNum(presentCount)}/{fmtNum(data.attendees.length)} អង្គ/នាក់
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
            {canEdit && hasCustomOverride && (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('ស្ដារកំណត់ហេតុ និងបញ្ជីវត្តមានខែនេះទៅដើមវិញ?')) {
                    if (onResetSynthesizedReport) onResetSynthesizedReport(storageKey);
                    showToast('បានស្ដារទិន្នន័យដើម');
                  }
                }}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 5, height: 32, padding: '0 10px', borderRadius: 999, border: '1px solid #fed7aa', background: '#fff7ed', color: '#c2410c', fontSize: 12, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}
              >
                <RotateCcw size={13} /> ស្ដារដើម
              </button>
            )}
            {onBackToMain && (
              <button type="button" onClick={onBackToMain} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, height: 32, padding: '0 12px', borderRadius: 999, border: '1px solid #cbd5e1', background: '#f8fafc', color: '#334155', fontSize: 12.2, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}>
                <ArrowLeft size={14} /> <span>{isMobile ? 'ត្រឡប់' : 'ត្រឡប់ផ្ទាំងដើម'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Sub-Tabs */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 11 }}>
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
                onClick={() => setSubTab(tab.id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '8px 13px',
                  borderRadius: 10,
                  border: `1.5px solid ${active ? '#0891b2' : '#cbd5e1'}`,
                  background: active ? 'linear-gradient(135deg, #0891b2 0%, #155e75 100%)' : '#f8fafc',
                  color: active ? '#ffffff' : '#1e293b',
                  fontSize: 13,
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  cursor: 'pointer'
                }}
              >
                <Icon size={15} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Actions */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginTop: 11, paddingTop: 11, borderTop: '1px dashed #e2e8f0' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
            {canEdit && subTab === 'minutes' && (
              <button type="button" onClick={openMinutesEditor} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: '#0891b2', border: 'none', color: '#ffffff', padding: '8px 13px', borderRadius: 8, fontSize: 12.5, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}>
                <Edit3 size={14} /> កែកំណត់ហេតុប្រជុំ
              </button>
            )}
            {canEdit && subTab === 'attendance' && (
              <button
                type="button"
                onClick={() =>
                  setAttModal({
                    isNew: true,
                    form: { id: `att-${Date.now()}`, name: '', gender: 'បព្វជិត', role: 'គ្រូបង្រៀន', status: 'វត្តមាន', note: '' }
                  })
                }
                style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: '#0891b2', border: 'none', color: '#ffffff', padding: '8px 13px', borderRadius: 8, fontSize: 12.5, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}
              >
                <Plus size={14} /> បន្ថែមសមាសភាព
              </button>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
            {canExportOffice && (
              <>
                {subTab === 'attendance' && (
                  <button type="button" onClick={handleDownloadExcel} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: '#15803d', border: 'none', color: '#ffffff', padding: '8px 12px', borderRadius: 8, fontSize: 12.5, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}>
                    <FileSpreadsheet size={15} /> Excel
                  </button>
                )}
                <button type="button" onClick={handleDownloadWord} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: '#1d4ed8', border: 'none', color: '#ffffff', padding: '8px 12px', borderRadius: 8, fontSize: 12.5, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}>
                  <FileText size={15} /> Word
                </button>
              </>
            )}
            {canDownloadPdf && (
              <>
                <button type="button" onClick={handleDownloadPdf} disabled={isExportingPdf} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: 'linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)', border: 'none', color: '#ffffff', padding: '8px 12px', borderRadius: 8, fontSize: 12.5, fontWeight: 700, fontFamily: 'inherit', cursor: isExportingPdf ? 'wait' : 'pointer' }}>
                  <FileText size={15} /> {isExportingPdf ? 'កំពុងផលិត...' : 'PDF'}
                </button>
                <TelegramSendMenu
                  onExportPdf={handleDownloadPdf}
                  onExportWord={handleDownloadWord}
                  onExportExcel={subTab === 'attendance' ? handleDownloadExcel : undefined}
                  reportTitle={subTab === 'minutes' ? `កំណត់ហេតុប្រជុំ (${currentMonthKey})` : `វត្តមានប្រជុំ (${currentMonthKey})`}
                  buttonStyle={{ padding: '8px 11px', borderRadius: 8 }}
                />
                <button type="button" onClick={() => (typeof onPrint === 'function' ? onPrint() : window.print())} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: '#0f172a', border: 'none', color: '#ffffff', padding: '8px 12px', borderRadius: 8, fontSize: 12.5, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}>
                  <Printer size={15} /> Print
                </button>
              </>
            )}
          </div>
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

      {/* Main Content */}
      {showMobileCards ? (
        <>
          {subTab === 'minutes' ? (
            <div className="no-print" style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 14, padding: 14, display: 'flex', flexDirection: 'column', gap: 9 }}>
              <div style={{ fontFamily: MOUL_FONT, fontSize: 14.5, color: '#0e7490', textAlign: 'center' }}>
                {data.minutes.titleLine1} — {data.minutes.subject}
              </div>
              <div style={{ fontSize: 13, color: '#1e293b', lineHeight: 1.75 }}>{data.minutes.openingParagraph}</div>
              <div style={{ background: '#f0f9ff', border: '1px solid #bae6fd', borderRadius: 10, padding: 10 }}>
                <div style={{ fontWeight: 800, fontSize: 12.8, color: '#0369a1', marginBottom: 4 }}>របៀបវារៈប្រជុំ</div>
                {(data.minutes.agendaItems || []).map((ag, i) => (
                  <div key={i} style={{ fontSize: 12.8, color: '#0f172a', fontWeight: 700, lineHeight: 1.6 }}>{ag}</div>
                ))}
              </div>
              {(data.minutes.discussions || []).map((d, i) => (
                <div key={i} style={{ fontSize: 12.8, color: '#334155', lineHeight: 1.7, borderLeft: '3px solid #0891b2', paddingLeft: 9 }}>
                  {d}
                </div>
              ))}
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
                      <button type="button" onClick={() => setAttModal({ isNew: false, form: { ...a } })} style={{ width: 29, height: 29, borderRadius: 8, border: '1px solid #cbd5e1', background: '#f8fafc', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Edit3 size={13} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="offscreen-print-container" aria-hidden="true">
            {subTab === 'minutes' ? (
              <OfficialMeetingMinutesDocument id="offscreen-meeting-minutes-document" data={data} />
            ) : (
              <OfficialMeetingAttendanceDocument id="offscreen-meeting-attendance-document" data={data} useKhmerNumerals={useKhmerNumerals} />
            )}
          </div>
        </>
      ) : (
        <A4SheetScaler orientation="portrait">
          {subTab === 'minutes' ? (
            <OfficialMeetingMinutesDocument id="printable-meeting-minutes-document" data={data} />
          ) : (
            <OfficialMeetingAttendanceDocument id="printable-meeting-attendance-document" data={data} useKhmerNumerals={useKhmerNumerals} />
          )}
        </A4SheetScaler>
      )}

      {/* Minutes Modal */}
      {minutesModalOpen && minutesDraft && (
        <div onClick={() => setMinutesModalOpen(false)} style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.56)', zIndex: 1400, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 14 }}>
          <div onClick={(e) => e.stopPropagation()} style={{ width: '100%', maxWidth: 660, maxHeight: '90vh', overflowY: 'auto', background: '#ffffff', borderRadius: 16, padding: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>កែកំណត់ហេតុប្រជុំ</h3>
              <button type="button" onClick={() => setMinutesModalOpen(false)} style={{ border: 'none', background: '#f1f5f9', borderRadius: 8, width: 30, height: 30, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><X size={16} /></button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
              <div>
                <label style={labelStyle}>ប្រធានបទប្រជុំ (ស្ដីពី)</label>
                <input type="text" value={minutesDraft.subject || ''} onChange={(e) => setMinutesDraft((p) => ({ ...p, subject: e.target.value }))} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>សេចក្ដីផ្ដើមប្រជុំ (ពេលវេលា ប្រធាន សមាសភាព)</label>
                <textarea rows={4} value={minutesDraft.openingParagraph || ''} onChange={(e) => setMinutesDraft((p) => ({ ...p, openingParagraph: e.target.value }))} style={textareaStyle} />
              </div>
              <div>
                <label style={labelStyle}>របៀបវារៈ (១ បន្ទាត់ = ១ របៀបវារៈ)</label>
                <textarea rows={4} value={minutesDraft.agendaText || ''} onChange={(e) => setMinutesDraft((p) => ({ ...p, agendaText: e.target.value }))} style={textareaStyle} />
              </div>
              <div>
                <label style={labelStyle}>ខ្លឹមសារពិភាក្សាតាមរបៀបវារៈ (ដកបន្ទាត់ទំនេររវាងកថាខណ្ឌ)</label>
                <textarea rows={6} value={minutesDraft.discussionsText || ''} onChange={(e) => setMinutesDraft((p) => ({ ...p, discussionsText: e.target.value }))} style={textareaStyle} />
              </div>
              <div>
                <label style={labelStyle}>សេចក្ដីបញ្ចប់ & ម៉ោងបិទអង្គប្រជុំ</label>
                <textarea rows={3} value={minutesDraft.endTimeParagraph || ''} onChange={(e) => setMinutesDraft((p) => ({ ...p, endTimeParagraph: e.target.value }))} style={textareaStyle} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: 8 }}>
                <div>
                  <label style={labelStyle}>ថ្ងៃចន្ទគតិ</label>
                  <input type="text" value={minutesDraft.lunarDate || ''} onChange={(e) => setMinutesDraft((p) => ({ ...p, lunarDate: e.target.value }))} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>ថ្ងៃសុរិយគតិ</label>
                  <input type="text" value={minutesDraft.solarDate || ''} onChange={(e) => setMinutesDraft((p) => ({ ...p, solarDate: e.target.value }))} style={inputStyle} />
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
              <button type="button" onClick={() => setMinutesModalOpen(false)} style={{ padding: '8px 14px', borderRadius: 9, border: '1px solid #cbd5e1', background: '#f8fafc', fontSize: 13, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}>បោះបង់</button>
              <button type="button" onClick={handleSaveMinutes} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '8px 16px', borderRadius: 9, border: 'none', background: '#0891b2', color: '#ffffff', fontSize: 13, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}><Save size={14} /> រក្សាទុក</button>
            </div>
          </div>
        </div>
      )}

      {/* Attendee Modal */}
      {attModal && (
        <div onClick={() => setAttModal(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.56)', zIndex: 1400, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 14 }}>
          <div onClick={(e) => e.stopPropagation()} style={{ width: '100%', maxWidth: 440, background: '#ffffff', borderRadius: 16, padding: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>{attModal.isNew ? 'បន្ថែមសមាសភាពប្រជុំ' : 'កែព័ត៌មានសមាសភាព'}</h3>
              <button type="button" onClick={() => setAttModal(null)} style={{ border: 'none', background: '#f1f5f9', borderRadius: 8, width: 30, height: 30, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><X size={16} /></button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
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
                <label style={labelStyle}>ផ្សេងៗ</label>
                <input type="text" value={attModal.form.note} onChange={(e) => setAttModal((p) => ({ ...p, form: { ...p.form, note: e.target.value } }))} style={inputStyle} />
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 16 }}>
              {!attModal.isNew ? (
                <button type="button" onClick={() => handleDeleteAttendee(attModal.form)} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '8px 12px', borderRadius: 9, border: '1px solid #fecaca', background: '#fef2f2', color: '#dc2626', fontSize: 13, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}><Trash2 size={14} /> លុប</button>
              ) : <div />}
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" onClick={() => setAttModal(null)} style={{ padding: '8px 14px', borderRadius: 9, border: '1px solid #cbd5e1', background: '#f8fafc', fontSize: 13, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}>បោះបង់</button>
                <button type="button" onClick={handleSaveAttendee} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '8px 16px', borderRadius: 9, border: 'none', background: '#0891b2', color: '#ffffff', fontSize: 13, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}><Save size={14} /> រក្សាទុក</button>
              </div>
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
