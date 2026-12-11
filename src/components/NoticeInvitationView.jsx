import React, { useState, useMemo, useCallback, useRef } from 'react';
import {
  Mail,
  Bell,
  Plus,
  Edit3,
  Trash2,
  FileText,
  Printer,
  ArrowLeft,
  Save,
  X,
  RotateCcw
} from 'lucide-react';
import KhmerRoyalDivider from './KhmerRoyalDivider';
import A4SheetScaler, { PrintMarginFrame } from './A4SheetScaler';
import TelegramSendMenu from './TelegramSendMenu';
import { toKhmerDigits } from '../utils/khmerNumerals';
import { exportGenericAdminDocToWord } from '../utils/wordExporter';
import { exportElementToPdf } from '../utils/pdfExporter';

const SIEMREAP_FONT = "'Khmer OS Siemreap', 'Siemreap', 'Battambang', sans-serif";
const MOUL_FONT = "'Khmer OS Muol Light', 'Khmer OS Moul Light', 'Khmer OS Muol', 'Moul', serif";

function getNoticeInvitationStorageKey(year = '2026') {
  const y = String(year || '2026').replace(/[^0-9]/g, '') || '2026';
  return `notice-invitation-${y}`;
}

function buildDefaultNoticeInvitationState(year = '2026') {
  return {
    id: `admin-${getNoticeInvitationStorageKey(year)}`,
    noticeInvitationV1: true,
    year: String(year || '2026'),
    notices: [
      {
        id: 'notice-1',
        schoolLine1: 'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង',
        schoolLine2: 'ក្រុងកំពង់ចាម',
        docNo: '០២៨/២៦',
        docSuffix: 'ព.ប.ហ.ណ',
        titleMain: 'សេចក្ដីប្រគេន-ជូនដំណឹង',
        titleSub: 'ស្ដីពី៖',
        subject: 'ការឈប់សម្រាកព្រះរាជពិធីបុណ្យអុំទូក បណ្ដែតប្រទីប និងសំពះព្រះខែ អកអំបុក',
        reference:
          'អនុក្រឹត្យលេខ១៦៧ អនក្រ.បក ចុះថ្ងៃទី៥ ខែកញ្ញា ឆ្នាំ២០២៥ ស្ដីពីប្រតិទិនឈប់សម្រាកការងាររបស់មន្ត្រីរាជការ និយោជិក កម្មករ ប្រចាំឆ្នាំ២០២៦ របស់រាជរដ្ឋាភិបាល។',
        body:
          'គណៈគ្រប់គ្រងសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម សូមប្រគេន-ជូនដំណឹងដល់មន្ត្រី គ្រូ និងសមណសិស្សទាំងអស់ឱ្យបានជ្រាបថា៖ សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម ត្រូវឈប់សម្រាកចំនួន ០៣ថ្ងៃ គឺចាប់ពីថ្ងៃ១៤-១៦កើត ខែកត្តិក ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០ ត្រូវនឹងថ្ងៃទី២៣-២៥ ខែវិច្ឆិកា ឆ្នាំ២០២៦ ដើម្បីអបអរសាទរព្រះរាជពិធីបុណ្យអុំទូក បណ្ដែតប្រទីប និងសំពះព្រះខែ អកអំបុក។',
        noteLine:
          'សូមមន្ត្រី គ្រូ និងសមណសិស្ស ចូលបម្រើការងារ និងសិក្សាធម្មតាវិញ នៅថ្ងៃព្រហស្បតិ៍ ខែកត្តិក ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០ ត្រូវនឹងថ្ងៃទី២៦ ខែវិច្ឆិកា ឆ្នាំ២០២៦ ជាកំណត់។',
        closing:
          'អាស្រ័យដូចបានប្រគេន-ជម្រាបជូនដូចខាងលើ សូមមន្ត្រី គ្រូ និងសមណសិស្សទាំងអស់ជ្រាបជាព័ត៌មាន។',
        lunarDate: 'ថ្ងៃសុក្រ ១១កើត ខែកត្តិក ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០',
        solarDate: 'វត្តខេមវ័ន ថ្ងៃទី២០ ខែវិច្ឆិកា ឆ្នាំ២០២៦',
        signerTitle: 'នាយកសាលា',
        footerAddress: 'អាសយដ្ឋាន៖ វត្តខេមវ័ន(បឹងស្នាយ) ភូមិបឹងបាសាក់ សង្កាត់សំបួរមាស ក្រុងកំពង់ចាម ខេត្តកំពង់ចាម',
        footerSocial: 'Facebook Page: https://www.facebook.com/hnbps.edu.kc',
        showWatermark: true
      }
    ],
    invitations: [
      {
        id: 'inv-1',
        ministryLine: 'មន្ទីរធម្មការ និងសាសនា ខេត្តកំពង់ចាម',
        schoolLine: 'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម',
        docNoLine: 'លេខ...........................ព.ប.ហ.ណ',
        salutation: 'សូមថ្វាយបង្គំ',
        recipient: 'ព្រះ.................................................ព្រះវិន័យធរអនុគណក្រុងកំពង់ចាម',
        subject: 'សូមនិមន្តចូលរួមកម្មវិធី..................................................។',
        purpose: 'និមន្តចូលរួមជាអធិបតីកម្មវិធី..................................................។',
        dateLine: 'ថ្ងៃ......... ខែ.............. ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០ ត្រូវនឹងថ្ងៃទី......... ខែ.......... ឆ្នាំ២០២៦',
        timeLine: 'វេលាម៉ោង............ នាទី..............។',
        location: 'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង វត្តខេមវ័ន(បឹងស្នាយ) ក្រុងកំពង់ចាម។',
        lunarDate: 'ថ្ងៃ.......................... ខែ...................... ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០',
        solarDate: 'កំពង់ចាម, ថ្ងៃទី.......... ខែ........... ឆ្នាំ២០២៦',
        signerTitle: 'ព្រះនាយក'
      }
    ]
  };
}

function OfficialNoticeDocument({ id = 'printable-notice-document', notice }) {
  if (!notice) return null;
  const watermarkRows = Array.from({ length: 18 });

  return (
    <div
      id={id}
      className="printable-document"
      data-orientation="portrait"
      style={{ background: '#ffffff', color: '#000000', position: 'relative', overflow: 'hidden', boxSizing: 'border-box' }}
    >
      {/* Subtle School Watermark matching source .docx */}
      {notice.showWatermark !== false && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: '14mm 12mm',
            overflow: 'hidden',
            pointerEvents: 'none',
            opacity: 0.055,
            fontFamily: SIEMREAP_FONT,
            fontSize: 11.5,
            lineHeight: 3.1,
            color: '#1e3a8a',
            userSelect: 'none',
            zIndex: 0
          }}
        >
          {watermarkRows.map((_, i) => (
            <div key={i} style={{ whiteSpace: 'nowrap' }}>
              សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង {'\u00A0\u00A0\u00A0'} សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង {'\u00A0\u00A0\u00A0'} សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង
            </div>
          ))}
        </div>
      )}

      <div style={{ position: 'relative', zIndex: 1 }}>
        <PrintMarginFrame isLandscape={false}>
          {/* Letterhead */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 }}>
            <div style={{ width: '50%', textAlign: 'center', paddingTop: 14, lineHeight: 1.55 }}>
              <img
                src="/logo.png"
                alt="Logo"
                style={{ width: 58, height: 58, objectFit: 'contain', display: 'block', margin: '0 auto 4px' }}
              />
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.2 }}>{notice.schoolLine1}</div>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12 }}>{notice.schoolLine2}</div>
              <div style={{ fontFamily: SIEMREAP_FONT, fontSize: 12.2, marginTop: 2 }}>
                លេខ៖ {notice.docNo || '..............'} {notice.docSuffix || 'ព.ប.ហ.ណ'}
              </div>
            </div>

            <div style={{ width: '46%', textAlign: 'center', lineHeight: 1.5 }}>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14.5 }}>ព្រះរាជាណាចក្រកម្ពុជា</div>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 13.5 }}>
                ជាតិ{'\u00A0\u00A0'}សាសនា{'\u00A0\u00A0'}ព្រះមហាក្សត្រ
              </div>
              <div style={{ marginTop: 2 }}>
                <KhmerRoyalDivider width={112} height={8} color="#000000" />
              </div>
            </div>
          </div>

          {/* Centered Title */}
          <div style={{ textAlign: 'center', marginBottom: 16, lineHeight: 1.65 }}>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 15 }}>{notice.titleMain}</div>
            {notice.titleSub && (
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 13.5 }}>{notice.titleSub}</div>
            )}
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 13.2, marginTop: 2 }}>{notice.subject}</div>
          </div>

          {/* Reference */}
          {notice.reference && (
            <div style={{ display: 'flex', gap: 10, marginBottom: 12, fontFamily: SIEMREAP_FONT, fontSize: 13, lineHeight: 1.85 }}>
              <span style={{ fontFamily: MOUL_FONT, fontWeight: 400, whiteSpace: 'nowrap' }}>យោង៖</span>
              <span>{notice.reference}</span>
            </div>
          )}

          {/* Main Body */}
          <p
            style={{
              fontFamily: SIEMREAP_FONT,
              fontSize: 13.2,
              lineHeight: 1.9,
              textIndent: '38px',
              margin: '0 0 12px',
              textAlign: 'left',
              whiteSpace: 'pre-line'
            }}
          >
            {notice.body}
          </p>

          {/* Note / Confirmation */}
          {notice.noteLine && (
            <p
              style={{
                fontFamily: SIEMREAP_FONT,
                fontSize: 13.2,
                lineHeight: 1.9,
                textIndent: '38px',
                margin: '0 0 12px'
              }}
            >
              <strong style={{ fontWeight: 700 }}>បញ្ជាក់៖ </strong>
              {notice.noteLine}
            </p>
          )}

          {/* Closing */}
          {notice.closing && (
            <p
              style={{
                fontFamily: SIEMREAP_FONT,
                fontSize: 13.2,
                lineHeight: 1.9,
                textIndent: '38px',
                margin: '0 0 18px'
              }}
            >
              {notice.closing}
            </p>
          )}

          {/* Right Signature */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 18 }}>
            <div style={{ width: '54%', textAlign: 'center', lineHeight: 1.7 }}>
              <div style={{ fontFamily: SIEMREAP_FONT, fontSize: 12.5 }}>{notice.lunarDate}</div>
              <div style={{ fontFamily: SIEMREAP_FONT, fontSize: 12.5 }}>{notice.solarDate}</div>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 13.5, marginTop: 6 }}>
                {notice.signerTitle}
              </div>
            </div>
          </div>

          {/* School Footer */}
          {(notice.footerAddress || notice.footerSocial) && (
            <div
              style={{
                marginTop: 72,
                paddingTop: 8,
                borderTop: '1px solid #475569',
                textAlign: 'center',
                fontFamily: SIEMREAP_FONT,
                fontSize: 10.8,
                lineHeight: 1.6,
                color: '#1e293b'
              }}
            >
              {notice.footerAddress && <div>{notice.footerAddress}</div>}
              {notice.footerSocial && <div>{notice.footerSocial}</div>}
            </div>
          )}
        </PrintMarginFrame>
      </div>
    </div>
  );
}

function OfficialInvitationDocument({ id = 'printable-invitation-document', inv }) {
  if (!inv) return null;

  const rowStyle = {
    display: 'flex',
    alignItems: 'baseline',
    gap: 10,
    fontFamily: SIEMREAP_FONT,
    fontSize: 13.5,
    lineHeight: 1.95,
    marginBottom: 10
  };
  const labelColStyle = {
    fontFamily: MOUL_FONT,
    fontWeight: 400,
    width: 112,
    flexShrink: 0
  };

  return (
    <div
      id={id}
      className="printable-document"
      data-orientation="portrait"
      style={{ background: '#ffffff', color: '#000000', boxSizing: 'border-box' }}
    >
      <PrintMarginFrame isLandscape={false}>
        {/* Letterhead */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 22 }}>
          <div style={{ width: '52%', textAlign: 'center', paddingTop: 22, lineHeight: 1.6 }}>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.2 }}>{inv.ministryLine}</div>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 11.8 }}>{inv.schoolLine}</div>
            <div style={{ fontFamily: SIEMREAP_FONT, fontSize: 12.2, marginTop: 2 }}>{inv.docNoLine}</div>
          </div>

          <div style={{ width: '44%', textAlign: 'center', lineHeight: 1.5 }}>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14.5 }}>ព្រះរាជាណាចក្រកម្ពុជា</div>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 13.5 }}>
              ជាតិ{'\u00A0\u00A0'}សាសនា{'\u00A0\u00A0'}ព្រះមហាក្សត្រ
            </div>
            <div style={{ marginTop: 2 }}>
              <KhmerRoyalDivider width={110} height={8} color="#000000" />
            </div>
          </div>
        </div>

        {/* Salutation & Recipient */}
        <div style={{ textAlign: 'center', marginBottom: 22, lineHeight: 1.8 }}>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14.2 }}>{inv.salutation}</div>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 13.2, marginTop: 4 }}>{inv.recipient}</div>
        </div>

        {/* Structured Invitation Rows */}
        <div style={{ padding: '0 8px' }}>
          <div style={rowStyle}>
            <span style={labelColStyle}>កម្មវត្ថុ</span>
            <span>៖ {inv.subject}</span>
          </div>
          <div style={rowStyle}>
            <span style={labelColStyle}>ដើម្បី</span>
            <span>៖ {inv.purpose}</span>
          </div>
          <div style={rowStyle}>
            <span style={labelColStyle}>កាលបរិច្ឆេទ</span>
            <div>
              <div>៖ {inv.dateLine}</div>
              {inv.timeLine && <div style={{ paddingLeft: 14 }}>{inv.timeLine}</div>}
            </div>
          </div>
          <div style={rowStyle}>
            <span style={labelColStyle}>ទីកន្លែង</span>
            <span>៖ {inv.location}</span>
          </div>
        </div>

        {/* Signature */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 38 }}>
          <div style={{ width: '54%', textAlign: 'center', lineHeight: 1.75 }}>
            <div style={{ fontFamily: SIEMREAP_FONT, fontSize: 12.8 }}>{inv.lunarDate}</div>
            <div style={{ fontFamily: SIEMREAP_FONT, fontSize: 12.8 }}>{inv.solarDate}</div>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 13.5, marginTop: 8 }}>
              {inv.signerTitle}
            </div>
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

const textareaStyle = {
  ...inputStyle,
  height: 'auto',
  padding: '8px 10px',
  lineHeight: 1.6
};

const labelStyle = {
  display: 'block',
  fontSize: 12,
  fontWeight: 700,
  color: '#334155',
  marginBottom: 4
};

export default function NoticeInvitationView({
  activeYear = '2026',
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
  const [subTab, setSubTab] = useState('notice'); // 'notice' | 'invitation'
  const [selectedNoticeId, setSelectedNoticeId] = useState('notice-1');
  const [selectedInvId, setSelectedInvId] = useState('inv-1');
  const [editorDraft, setEditorDraft] = useState(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const toastRef = useRef(null);

  const showToast = useCallback((msg) => {
    setToastMsg(msg);
    if (toastRef.current) clearTimeout(toastRef.current);
    toastRef.current = setTimeout(() => setToastMsg(''), 2600);
  }, []);

  const storageKey = getNoticeInvitationStorageKey(activeYear);
  const defaults = useMemo(() => buildDefaultNoticeInvitationState(activeYear), [activeYear]);
  const rawSaved = adminReports?.[storageKey] || null;
  const hasCustomOverride = Boolean(rawSaved && typeof rawSaved === 'object');

  const notices = useMemo(
    () => (Array.isArray(rawSaved?.notices) && rawSaved.notices.length > 0 ? rawSaved.notices : defaults.notices),
    [rawSaved, defaults]
  );
  const invitations = useMemo(
    () =>
      Array.isArray(rawSaved?.invitations) && rawSaved.invitations.length > 0
        ? rawSaved.invitations
        : defaults.invitations,
    [rawSaved, defaults]
  );

  const activeNotice = notices.find((n) => n.id === selectedNoticeId) || notices[0];
  const activeInv = invitations.find((i) => i.id === selectedInvId) || invitations[0];

  const commitState = useCallback(
    (nextNotices, nextInvs, msg) => {
      if (typeof onUpdateAdminReport !== 'function') return;
      onUpdateAdminReport(storageKey, {
        ...defaults,
        ...(rawSaved || {}),
        notices: nextNotices,
        invitations: nextInvs
      });
      if (msg) showToast(msg);
    },
    [onUpdateAdminReport, storageKey, defaults, rawSaved, showToast]
  );

  const openEditor = (isNew = false) => {
    if (subTab === 'notice') {
      const base = isNew
        ? {
            ...defaults.notices[0],
            id: `notice-${Date.now()}`,
            docNo: '',
            subject: '..................................................'
          }
        : { ...activeNotice };
      setEditorDraft({ type: 'notice', isNew, form: base });
    } else {
      const base = isNew
        ? { ...defaults.invitations[0], id: `inv-${Date.now()}` }
        : { ...activeInv };
      setEditorDraft({ type: 'invitation', isNew, form: base });
    }
  };

  const handleSaveEditor = () => {
    if (!editorDraft) return;
    if (editorDraft.type === 'notice') {
      const next = editorDraft.isNew
        ? [...notices, editorDraft.form]
        : notices.map((n) => (n.id === editorDraft.form.id ? editorDraft.form : n));
      commitState(next, invitations, editorDraft.isNew ? 'បានបង្កើតសេចក្ដីជូនដំណឹងថ្មី' : 'បានរក្សាទុកសេចក្ដីជូនដំណឹង');
      setSelectedNoticeId(editorDraft.form.id);
    } else {
      const next = editorDraft.isNew
        ? [...invitations, editorDraft.form]
        : invitations.map((i) => (i.id === editorDraft.form.id ? editorDraft.form : i));
      commitState(notices, next, editorDraft.isNew ? 'បានបង្កើតលិខិតនិមន្ត/អញ្ជើញថ្មី' : 'បានរក្សាទុកលិខិតនិមន្ត/អញ្ជើញ');
      setSelectedInvId(editorDraft.form.id);
    }
    setEditorDraft(null);
  };

  const handleDeleteCurrent = () => {
    if (subTab === 'notice') {
      if (notices.length <= 1) {
        alert('ត្រូវរក្សាទុកយ៉ាងហោចណាស់ ១ សេចក្ដីជូនដំណឹង!');
        return;
      }
      if (!window.confirm('តើបងពិតជាចង់លុបសេចក្ដីជូនដំណឹងនេះមែនទេ?')) return;
      const next = notices.filter((n) => n.id !== activeNotice.id);
      commitState(next, invitations, 'បានលុបសេចក្ដីជូនដំណឹង');
      setSelectedNoticeId(next[0].id);
    } else {
      if (invitations.length <= 1) {
        alert('ត្រូវរក្សាទុកយ៉ាងហោចណាស់ ១ លិខិតនិមន្ត/អញ្ជើញ!');
        return;
      }
      if (!window.confirm('តើបងពិតជាចង់លុបលិខិតនេះមែនទេ?')) return;
      const next = invitations.filter((i) => i.id !== activeInv.id);
      commitState(notices, next, 'បានលុបលិខិតនិមន្ត/អញ្ជើញ');
      setSelectedInvId(next[0].id);
    }
  };

  const docId = subTab === 'notice' ? 'printable-notice-document' : 'printable-invitation-document';
  const offscreenId = subTab === 'notice' ? 'offscreen-notice-document' : 'offscreen-invitation-document';
  const activeFileBase =
    subTab === 'notice'
      ? `សេចក្ដីជូនដំណឹង_${activeYear}`
      : `លិខិតនិមន្ត_អញ្ជើញ_${activeYear}`;

  const handleDownloadPdf = async () => {
    const el = document.getElementById(docId) || document.getElementById(offscreenId);
    if (!el) return;
    setIsExportingPdf(true);
    try {
      await exportElementToPdf(el, `${activeFileBase}.pdf`, { isMobile });
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownloadWord = async () => {
    if (subTab === 'notice') {
      await exportGenericAdminDocToWord({
        fileName: `${activeFileBase}.docx`,
        orientation: 'portrait',
        showLogo: true,
        mobileWysiwyg: isMobile,
        leftHeaderLines: [
          activeNotice.schoolLine1,
          activeNotice.schoolLine2,
          `លេខ៖ ${activeNotice.docNo || '..............'} ${activeNotice.docSuffix || 'ព.ប.ហ.ណ'}`
        ],
        titleLines: [activeNotice.titleMain, activeNotice.titleSub, activeNotice.subject].filter(Boolean),
        paragraphs: [
          activeNotice.reference ? `យោង៖ ${activeNotice.reference}` : '',
          activeNotice.body,
          activeNotice.noteLine ? `បញ្ជាក់៖ ${activeNotice.noteLine}` : '',
          activeNotice.closing
        ].filter(Boolean),
        signatures: {
          leftLines: [],
          rightLines: [
            { text: activeNotice.lunarDate },
            { text: activeNotice.solarDate },
            { text: activeNotice.signerTitle, moul: true, spaceBefore: 60 }
          ]
        },
        footerLines: [activeNotice.footerAddress, activeNotice.footerSocial].filter(Boolean)
      });
    } else {
      await exportGenericAdminDocToWord({
        fileName: `${activeFileBase}.docx`,
        orientation: 'portrait',
        showLogo: false,
        mobileWysiwyg: isMobile,
        leftHeaderLines: [activeInv.ministryLine, activeInv.schoolLine, activeInv.docNoLine],
        titleLines: [activeInv.salutation, activeInv.recipient],
        paragraphs: [
          `កម្មវត្ថុ ៖ ${activeInv.subject}`,
          `ដើម្បី ៖ ${activeInv.purpose}`,
          `កាលបរិច្ឆេទ ៖ ${activeInv.dateLine} ${activeInv.timeLine || ''}`,
          `ទីកន្លែង ៖ ${activeInv.location}`
        ],
        signatures: {
          leftLines: [],
          rightLines: [
            { text: activeInv.lunarDate },
            { text: activeInv.solarDate },
            { text: activeInv.signerTitle, moul: true, spaceBefore: 60 }
          ]
        }
      });
    }
  };

  const showMobileCards = isMobile && !mobilePreviewA4;
  const fmtNum = (n) => (useKhmerNumerals ? toKhmerDigits(n) : String(n));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: isMobile ? 10 : 14 }}>
      {/* Top Toolbar */}
      <div
        className="no-print"
        style={{
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: 16,
          padding: isMobile ? '12px' : '16px 20px',
          boxShadow: '0 2px 10px rgba(15, 23, 42, 0.05)'
        }}
      >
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
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: isMobile ? 38 : 42,
                height: isMobile ? 38 : 42,
                borderRadius: 11,
                background: 'linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%)',
                color: '#ffffff',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <Mail size={isMobile ? 19 : 21} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: isMobile ? 15.5 : 18, fontWeight: 800, color: '#0f172a' }}>
                សេចក្ដីជូនដំណឹង និងលិខិតនិមន្ត/អញ្ជើញ
              </h2>
              <div style={{ fontSize: isMobile ? 11.5 : 12.5, color: '#64748b', marginTop: 2 }}>
                ឆ្នាំសិក្សា {fmtNum(activeYear)} • សេចក្ដីជូនដំណឹង ({fmtNum(notices.length)}) • លិខិតនិមន្ត/អញ្ជើញ ({fmtNum(invitations.length)})
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
            {canEdit && hasCustomOverride && (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('ស្ដារគំរូសេចក្ដីជូនដំណឹង/លិខិតនិមន្តដើមវិញ?')) {
                    if (onResetSynthesizedReport) onResetSynthesizedReport(storageKey);
                    showToast('បានស្ដារគំរូដើមវិញ');
                  }
                }}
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
                <RotateCcw size={13} /> ស្ដារដើម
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
                  fontSize: 12.2,
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  cursor: 'pointer'
                }}
              >
                <ArrowLeft size={14} /> <span>{isMobile ? 'ត្រឡប់' : 'ត្រឡប់ផ្ទាំងដើម'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Sub-Tabs */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 11 }}>
          {[
            { id: 'notice', label: 'សេចក្ដីប្រគេន-ជូនដំណឹង', icon: Bell, count: notices.length },
            { id: 'invitation', label: 'លិខិតនិមន្ត / អញ្ជើញ', icon: Mail, count: invitations.length }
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
                  border: `1.5px solid ${active ? '#7c3aed' : '#cbd5e1'}`,
                  background: active ? 'linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%)' : '#f8fafc',
                  color: active ? '#ffffff' : '#1e293b',
                  fontSize: 13,
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  cursor: 'pointer'
                }}
              >
                <Icon size={15} />
                <span>{tab.label}</span>
                <span style={{ fontSize: 11, padding: '1px 7px', borderRadius: 999, background: active ? 'rgba(255,255,255,0.22)' : '#e2e8f0' }}>
                  {fmtNum(tab.count)}
                </span>
              </button>
            );
          })}
        </div>

        {/* Saved Archive Picker + Actions */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 8,
            marginTop: 11,
            paddingTop: 11,
            borderTop: '1px dashed #e2e8f0'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
            <select
              value={subTab === 'notice' ? activeNotice?.id : activeInv?.id}
              onChange={(e) =>
                subTab === 'notice' ? setSelectedNoticeId(e.target.value) : setSelectedInvId(e.target.value)
              }
              style={{ ...inputStyle, width: 'auto', minWidth: isMobile ? 160 : 240, maxWidth: 320, height: 34 }}
            >
              {(subTab === 'notice' ? notices : invitations).map((item, idx) => (
                <option key={item.id} value={item.id}>
                  {fmtNum(idx + 1)}. {(item.subject || item.recipient || 'លិខិត').slice(0, 42)}
                </option>
              ))}
            </select>

            {canEdit && (
              <>
                <button
                  type="button"
                  onClick={() => openEditor(false)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: '#7c3aed', border: 'none', color: '#ffffff', padding: '8px 12px', borderRadius: 8, fontSize: 12.5, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}
                >
                  <Edit3 size={14} /> កែខ្លឹមសារ
                </button>
                <button
                  type="button"
                  onClick={() => openEditor(true)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: '#f5f3ff', border: '1px solid #c4b5fd', color: '#6d28d9', padding: '8px 11px', borderRadius: 8, fontSize: 12.5, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}
                >
                  <Plus size={14} /> បង្កើតថ្មី
                </button>
                <button
                  type="button"
                  onClick={handleDeleteCurrent}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', padding: '8px 10px', borderRadius: 8, fontSize: 12.5, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}
                >
                  <Trash2 size={14} />
                </button>
              </>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
            {canExportOffice && (
              <button
                type="button"
                onClick={handleDownloadWord}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: '#1d4ed8', border: 'none', color: '#ffffff', padding: '8px 12px', borderRadius: 8, fontSize: 12.5, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}
              >
                <FileText size={15} /> Word
              </button>
            )}
            {canDownloadPdf && (
              <>
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  disabled={isExportingPdf}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: 'linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)', border: 'none', color: '#ffffff', padding: '8px 12px', borderRadius: 8, fontSize: 12.5, fontWeight: 700, fontFamily: 'inherit', cursor: isExportingPdf ? 'wait' : 'pointer' }}
                >
                  <FileText size={15} /> {isExportingPdf ? 'កំពុងផលិត...' : 'PDF'}
                </button>
                <TelegramSendMenu
                  onExportPdf={handleDownloadPdf}
                  onExportWord={handleDownloadWord}
                  reportTitle={subTab === 'notice' ? activeNotice.subject : 'លិខិតនិមន្ត-អញ្ជើញ'}
                  buttonStyle={{ padding: '8px 11px', borderRadius: 8 }}
                />
                <button
                  type="button"
                  onClick={() => (typeof onPrint === 'function' ? onPrint() : window.print())}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: '#0f172a', border: 'none', color: '#ffffff', padding: '8px 12px', borderRadius: 8, fontSize: 12.5, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}
                >
                  <Printer size={15} /> Print
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Main Preview */}
      {showMobileCards ? (
        <>
          <div
            className="no-print"
            style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 14, padding: 14, display: 'flex', flexDirection: 'column', gap: 9 }}
          >
            {subTab === 'notice' ? (
              <>
                <div style={{ fontFamily: MOUL_FONT, fontSize: 14.5, color: '#5b21b6', textAlign: 'center' }}>
                  {activeNotice.titleMain}
                </div>
                <div style={{ fontSize: 13.5, fontWeight: 800, color: '#0f172a', textAlign: 'center' }}>
                  {activeNotice.subject}
                </div>
                {activeNotice.reference && (
                  <div style={{ fontSize: 12.5, color: '#475569', background: '#f8fafc', padding: 9, borderRadius: 9 }}>
                    <strong>យោង៖</strong> {activeNotice.reference}
                  </div>
                )}
                <div style={{ fontSize: 13.2, color: '#1e293b', lineHeight: 1.75 }}>{activeNotice.body}</div>
                {activeNotice.noteLine && (
                  <div style={{ fontSize: 12.8, color: '#0f172a', background: '#fffbeb', border: '1px solid #fde68a', padding: 9, borderRadius: 9 }}>
                    <strong>បញ្ជាក់៖</strong> {activeNotice.noteLine}
                  </div>
                )}
                <div style={{ fontSize: 12, color: '#64748b', textAlign: 'right' }}>
                  {activeNotice.lunarDate}<br />{activeNotice.solarDate} • <strong>{activeNotice.signerTitle}</strong>
                </div>
              </>
            ) : (
              <>
                <div style={{ fontFamily: MOUL_FONT, fontSize: 14, color: '#5b21b6', textAlign: 'center' }}>
                  {activeInv.salutation}
                </div>
                <div style={{ fontSize: 13.5, fontWeight: 800, color: '#0f172a', textAlign: 'center' }}>
                  {activeInv.recipient}
                </div>
                <div style={{ fontSize: 13, color: '#1e293b', lineHeight: 1.8 }}>
                  <div><strong>កម្មវត្ថុ៖</strong> {activeInv.subject}</div>
                  <div><strong>ដើម្បី៖</strong> {activeInv.purpose}</div>
                  <div><strong>កាលបរិច្ឆេទ៖</strong> {activeInv.dateLine} {activeInv.timeLine}</div>
                  <div><strong>ទីកន្លែង៖</strong> {activeInv.location}</div>
                </div>
                <div style={{ fontSize: 12, color: '#64748b', textAlign: 'right' }}>
                  {activeInv.lunarDate}<br />{activeInv.solarDate} • <strong>{activeInv.signerTitle}</strong>
                </div>
              </>
            )}
          </div>

          <div className="offscreen-print-container" aria-hidden="true">
            {subTab === 'notice' ? (
              <OfficialNoticeDocument id="offscreen-notice-document" notice={activeNotice} />
            ) : (
              <OfficialInvitationDocument id="offscreen-invitation-document" inv={activeInv} />
            )}
          </div>
        </>
      ) : (
        <A4SheetScaler orientation="portrait">
          {subTab === 'notice' ? (
            <OfficialNoticeDocument id="printable-notice-document" notice={activeNotice} />
          ) : (
            <OfficialInvitationDocument id="printable-invitation-document" inv={activeInv} />
          )}
        </A4SheetScaler>
      )}

      {/* Editor Modal */}
      {editorDraft && (
        <div
          onClick={() => setEditorDraft(null)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.56)', zIndex: 1400, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 14 }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ width: '100%', maxWidth: 620, maxHeight: '90vh', overflowY: 'auto', background: '#ffffff', borderRadius: 16, padding: 18 }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#0f172a' }}>
                {editorDraft.type === 'notice' ? 'កែសេចក្ដីប្រគេន-ជូនដំណឹង' : 'កែលិខិតនិមន្ត / អញ្ជើញ'}
              </h3>
              <button type="button" onClick={() => setEditorDraft(null)} style={{ border: 'none', background: '#f1f5f9', borderRadius: 8, width: 30, height: 30, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                <X size={16} />
              </button>
            </div>

            {editorDraft.type === 'notice' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div>
                    <label style={labelStyle}>លេខលិខិត</label>
                    <input type="text" value={editorDraft.form.docNo || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, docNo: e.target.value } }))} style={inputStyle} />
                  </div>
                  <div>
                    <label style={labelStyle}>ចំណងជើងធំ</label>
                    <input type="text" value={editorDraft.form.titleMain || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, titleMain: e.target.value } }))} style={inputStyle} />
                  </div>
                </div>
                <div>
                  <label style={labelStyle}>ស្ដីពី (ប្រធានបទ)</label>
                  <input type="text" value={editorDraft.form.subject || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, subject: e.target.value } }))} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>យោង៖</label>
                  <textarea rows={2} value={editorDraft.form.reference || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, reference: e.target.value } }))} style={textareaStyle} />
                </div>
                <div>
                  <label style={labelStyle}>ខ្លឹមសារជូនដំណឹង</label>
                  <textarea rows={4} value={editorDraft.form.body || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, body: e.target.value } }))} style={textareaStyle} />
                </div>
                <div>
                  <label style={labelStyle}>បញ្ជាក់៖</label>
                  <textarea rows={2} value={editorDraft.form.noteLine || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, noteLine: e.target.value } }))} style={textareaStyle} />
                </div>
                <div>
                  <label style={labelStyle}>កថាខណ្ឌបញ្ចប់</label>
                  <input type="text" value={editorDraft.form.closing || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, closing: e.target.value } }))} style={inputStyle} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: 8 }}>
                  <div>
                    <label style={labelStyle}>ថ្ងៃចន្ទគតិ</label>
                    <input type="text" value={editorDraft.form.lunarDate || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, lunarDate: e.target.value } }))} style={inputStyle} />
                  </div>
                  <div>
                    <label style={labelStyle}>ថ្ងៃសុរិយគតិ</label>
                    <input type="text" value={editorDraft.form.solarDate || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, solarDate: e.target.value } }))} style={inputStyle} />
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, alignItems: 'center' }}>
                  <div>
                    <label style={labelStyle}>តួនាទីហត្ថលេខា</label>
                    <input type="text" value={editorDraft.form.signerTitle || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, signerTitle: e.target.value } }))} style={inputStyle} />
                  </div>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700, paddingTop: 16, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={editorDraft.form.showWatermark !== false}
                      onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, showWatermark: e.target.checked } }))}
                    />
                    បង្ហាញផ្ទៃ Watermark សាលា
                  </label>
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div>
                    <label style={labelStyle}>ពាក្យគោរព (និមន្ត / អញ្ជើញ)</label>
                    <select
                      value={editorDraft.form.salutation || 'សូមថ្វាយបង្គំ'}
                      onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, salutation: e.target.value } }))}
                      style={inputStyle}
                    >
                      <option value="សូមថ្វាយបង្គំ">សូមថ្វាយបង្គំ (និមន្តព្រះសង្ឃ)</option>
                      <option value="សូមគោរពអញ្ជើញ">សូមគោរពអញ្ជើញ (គ្រហស្ថ/មន្ត្រី)</option>
                      <option value="សូមនិមន្ត និងគោរពអញ្ជើញ">សូមនិមន្ត និងគោរពអញ្ជើញ</option>
                    </select>
                  </div>
                  <div>
                    <label style={labelStyle}>លេខលិខិត</label>
                    <input type="text" value={editorDraft.form.docNoLine || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, docNoLine: e.target.value } }))} style={inputStyle} />
                  </div>
                </div>
                <div>
                  <label style={labelStyle}>គោរពជូន / ព្រះនាម</label>
                  <input type="text" value={editorDraft.form.recipient || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, recipient: e.target.value } }))} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>កម្មវត្ថុ៖</label>
                  <textarea rows={2} value={editorDraft.form.subject || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, subject: e.target.value } }))} style={textareaStyle} />
                </div>
                <div>
                  <label style={labelStyle}>ដើម្បី៖</label>
                  <textarea rows={2} value={editorDraft.form.purpose || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, purpose: e.target.value } }))} style={textareaStyle} />
                </div>
                <div>
                  <label style={labelStyle}>កាលបរិច្ឆេទ៖</label>
                  <input type="text" value={editorDraft.form.dateLine || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, dateLine: e.target.value } }))} style={inputStyle} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div>
                    <label style={labelStyle}>វេលាម៉ោង</label>
                    <input type="text" value={editorDraft.form.timeLine || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, timeLine: e.target.value } }))} style={inputStyle} />
                  </div>
                  <div>
                    <label style={labelStyle}>តួនាទីហត្ថលេខា</label>
                    <input type="text" value={editorDraft.form.signerTitle || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, signerTitle: e.target.value } }))} style={inputStyle} />
                  </div>
                </div>
                <div>
                  <label style={labelStyle}>ទីកន្លែង៖</label>
                  <input type="text" value={editorDraft.form.location || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, location: e.target.value } }))} style={inputStyle} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: 8 }}>
                  <div>
                    <label style={labelStyle}>ថ្ងៃចន្ទគតិ (ចុះហត្ថលេខា)</label>
                    <input type="text" value={editorDraft.form.lunarDate || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, lunarDate: e.target.value } }))} style={inputStyle} />
                  </div>
                  <div>
                    <label style={labelStyle}>ថ្ងៃសុរិយគតិ (ចុះហត្ថលេខា)</label>
                    <input type="text" value={editorDraft.form.solarDate || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, solarDate: e.target.value } }))} style={inputStyle} />
                  </div>
                </div>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
              <button type="button" onClick={() => setEditorDraft(null)} style={{ padding: '8px 14px', borderRadius: 9, border: '1px solid #cbd5e1', background: '#f8fafc', color: '#334155', fontSize: 13, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}>
                បោះបង់
              </button>
              <button type="button" onClick={handleSaveEditor} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '8px 16px', borderRadius: 9, border: 'none', background: '#7c3aed', color: '#ffffff', fontSize: 13, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}>
                <Save size={14} /> រក្សាទុក
              </button>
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
