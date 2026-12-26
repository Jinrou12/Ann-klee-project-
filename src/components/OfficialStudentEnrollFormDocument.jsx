import React from 'react';
import KhmerRoyalDivider from './KhmerRoyalDivider';
import KhmerJustifiedText from './KhmerJustifiedText';
import { DOC_FONTS, DOC_TYPOGRAPHY } from '../utils/documentTypographyStandard';
import { KHMER_SOLAR_MONTHS, getBuddhistEra, getKhmerZodiac, getKhmerSak } from '../utils/khmerCalendar';
import { toKhmerDigits, toArabicDigits } from '../utils/khmerNumerals';

const SIEMREAP_FONT = DOC_FONTS.SIEMREAP;
const MOUL_FONT = DOC_FONTS.MOUL;
const T = DOC_TYPOGRAPHY;

export const DEFAULT_ENROLL_FORM_TEMPLATE = {
  templateVersion: 3,
  mainTitle: 'ពាក្យសុំចុះឈ្មោះចូលរៀន',
  schoolSubtitle: 'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម',
  greetingTop: 'ក្រាបថ្វាយបង្គំ',
  greetingRecipient: 'ព្រះនាយកពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម',
  salutation: 'ជាទីគោរពសក្ការ!',
  bodyParagraph1Prefix:
    'សូមព្រះនាយក ព្រះមេត្តាអនុញ្ញាតចុះឈ្មោះ ខ្ញុំករុណាក្នុងបញ្ជីសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម ដើម្បីសិក្សាបន្ត ក្នុងឆ្នាំ',
  bodyParagraph2:
    'អាស្រ័យដូចបានប្រគេនខាងលើ សូម ព្រះគ្រូចៅអធិការ និមន្តពិនិត្យ និងសម្រេចដោយសេចក្តីអនុគ្រោះ។',
  bodyParagraph3:
    'សូមព្រះចៅអធិការទទួលយកនូវសេចក្តីគោរពដ៏ខ្ពង់ខ្ពស់ពីខ្ញុំព្រះករុណា។',
  attachmentsHeading: 'សូមភ្ជាប់មកជាមួយនូវ៖',
  attachments: [
    { label: '១.សំបុត្របញ្ជាក់កំណើត', unit: '១ច្បាប់។' },
    { label: '២.រូបថត ៤×៦', unit: '៤សន្លឹក។' }
  ],
  defaultPlace: 'ខេមវ័ន',
  signatureTitle: 'ហត្ថលេខា និងឈ្មោះសាមីខ្លួន'
};

export function resolveEnrollFormTemplate(customTemplate = null) {
  const src = customTemplate && typeof customTemplate === 'object' ? customTemplate : {};
  const isLegacyV1 = !src.templateVersion || Number(src.templateVersion) < 2;
  const isLegacyV2 = !src.templateVersion || Number(src.templateVersion) < 3;
  const isLegacyTitlePair =
    isLegacyV1 &&
    String(src.mainTitle ?? '').trim() === 'ពាក្យសុំចុះឈ្មោះ' &&
    String(src.schoolSubtitle ?? '').trim() === 'ចូលរៀនសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង';
  const isLegacyV2Subtitle =
    isLegacyV2 &&
    String(src.schoolSubtitle ?? '').trim() === 'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង';
  const isLegacyV2Recipient =
    isLegacyV2 &&
    String(src.greetingRecipient ?? '').trim() === 'ព្រះនាយកពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង';
  const isLegacyV2Body1 =
    isLegacyV2 &&
    String(src.bodyParagraph1Prefix ?? '').trim() ===
      'សូមព្រះនាយក ព្រះមេត្តាអនុញ្ញាតចុះឈ្មោះ ខ្ញុំករុណាក្នុងបញ្ជីសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ដើម្បីសិក្សាបន្ត ក្នុងឆ្នាំ';
  const hasCustomAtts = Array.isArray(src.attachments);
  const rawAtts = hasCustomAtts ? src.attachments : DEFAULT_ENROLL_FORM_TEMPLATE.attachments;
  const cleanAtts = rawAtts
    .filter((a) => a && typeof a === 'object')
    .map((a) => ({
      label: String(a.label ?? ''),
      unit: String(a.unit ?? '')
    }));
  const isLegacySingleAtt =
    isLegacyV1 &&
    hasCustomAtts &&
    cleanAtts.length === 1 &&
    cleanAtts[0].label.trim() === '១.សំបុត្របញ្ជាក់កំណើត' &&
    cleanAtts[0].unit.trim() === '១ច្បាប់។';
  return {
    templateVersion: 3,
    mainTitle: isLegacyTitlePair
      ? DEFAULT_ENROLL_FORM_TEMPLATE.mainTitle
      : src.mainTitle !== undefined
        ? String(src.mainTitle)
        : DEFAULT_ENROLL_FORM_TEMPLATE.mainTitle,
    schoolSubtitle:
      isLegacyTitlePair || isLegacyV2Subtitle
        ? DEFAULT_ENROLL_FORM_TEMPLATE.schoolSubtitle
        : src.schoolSubtitle !== undefined
          ? String(src.schoolSubtitle)
          : DEFAULT_ENROLL_FORM_TEMPLATE.schoolSubtitle,
    greetingTop: src.greetingTop !== undefined ? String(src.greetingTop) : DEFAULT_ENROLL_FORM_TEMPLATE.greetingTop,
    greetingRecipient: isLegacyV2Recipient
      ? DEFAULT_ENROLL_FORM_TEMPLATE.greetingRecipient
      : src.greetingRecipient !== undefined
        ? String(src.greetingRecipient)
        : DEFAULT_ENROLL_FORM_TEMPLATE.greetingRecipient,
    salutation: src.salutation !== undefined ? String(src.salutation) : DEFAULT_ENROLL_FORM_TEMPLATE.salutation,
    bodyParagraph1Prefix: isLegacyV2Body1
      ? DEFAULT_ENROLL_FORM_TEMPLATE.bodyParagraph1Prefix
      : src.bodyParagraph1Prefix !== undefined
        ? String(src.bodyParagraph1Prefix)
        : DEFAULT_ENROLL_FORM_TEMPLATE.bodyParagraph1Prefix,
    bodyParagraph2:
      src.bodyParagraph2 !== undefined ? String(src.bodyParagraph2) : DEFAULT_ENROLL_FORM_TEMPLATE.bodyParagraph2,
    bodyParagraph3:
      src.bodyParagraph3 !== undefined ? String(src.bodyParagraph3) : DEFAULT_ENROLL_FORM_TEMPLATE.bodyParagraph3,
    attachmentsHeading:
      src.attachmentsHeading !== undefined
        ? String(src.attachmentsHeading)
        : DEFAULT_ENROLL_FORM_TEMPLATE.attachmentsHeading,
    attachments: isLegacySingleAtt
      ? DEFAULT_ENROLL_FORM_TEMPLATE.attachments.map((x) => ({ ...x }))
      : hasCustomAtts
        ? cleanAtts
        : DEFAULT_ENROLL_FORM_TEMPLATE.attachments.map((x) => ({ ...x })),
    defaultPlace:
      src.defaultPlace !== undefined ? String(src.defaultPlace) : DEFAULT_ENROLL_FORM_TEMPLATE.defaultPlace,
    signatureTitle:
      src.signatureTitle !== undefined ? String(src.signatureTitle) : DEFAULT_ENROLL_FORM_TEMPLATE.signatureTitle
  };
}

/* Rule 23 Print/PDF-safe solid dotted underline (replaces radial-gradient for crisp html2canvas & print) */
const DOTTED_LINE_BG = {
  borderBottom: '1px dotted #1f2937',
  background: 'transparent'
};

function parseStudentDob(rawDob) {
  const clean = toArabicDigits(String(rawDob || '')).trim();
  if (!clean) return { day: '', month: '', year: '' };
  const dmy = clean.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (dmy) {
    const mIdx = parseInt(dmy[2], 10);
    return {
      day: String(parseInt(dmy[1], 10)).padStart(2, '0'),
      month: KHMER_SOLAR_MONTHS[mIdx - 1] || dmy[2],
      year: dmy[3]
    };
  }
  const ymd = clean.match(/^(\d{4})[/.-](\d{1,2})[/.-](\d{1,2})$/);
  if (ymd) {
    const mIdx = parseInt(ymd[2], 10);
    return {
      day: String(parseInt(ymd[3], 10)).padStart(2, '0'),
      month: KHMER_SOLAR_MONTHS[mIdx - 1] || ymd[2],
      year: ymd[1]
    };
  }
  return { day: '', month: '', year: '' };
}

function getGradeNumberText(gradeKeyOrLabel, useKhmerNumerals = true) {
  const fmt = (v) => (useKhmerNumerals ? toKhmerDigits(v) : String(v ?? ''));
  const g = String(gradeKeyOrLabel || '').trim();
  if (!g) return '';
  if (g === 'k' || g.includes('មត្តេយ្យ')) return 'មត្តេយ្យ';
  if (g === 'g1' || g === '1' || g === '១' || g.includes('ទី១')) return fmt('1');
  if (g === 'g2' || g === '2' || g === '២' || g.includes('ទី២')) return fmt('2');
  if (g === 'g3' || g === '3' || g === '៣' || g.includes('ទី៣')) return fmt('3');
  return fmt(g);
}

function DottedFill({ value = '', minWidth = 42, flex = 1, align = 'center', bold = false, className = '' }) {
  const text = String(value || '').trim();
  return (
    <span
      className={className || undefined}
      style={{
        display: 'inline-block',
        flex: flex ? `${flex} 1 ${minWidth}px` : `0 0 ${minWidth}px`,
        minWidth,
        textAlign: align,
        padding: '0 4px 1px',
        fontFamily: SIEMREAP_FONT,
        fontWeight: bold && text ? 700 : 400,
        color: '#000000',
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        lineHeight: 1.55,
        ...DOTTED_LINE_BG
      }}
    >
      {text || '\u00A0'}
    </span>
  );
}

function InlineCheckBox({ checked = false }) {
  return (
    <span
      aria-checked={checked}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 15,
        height: 15,
        border: '1.2px solid #000000',
        borderRadius: 1,
        margin: '0 5px 0 3px',
        flexShrink: 0,
        position: 'relative',
        top: 1,
        background: 'transparent',
        lineHeight: 1
      }}
    >
      {checked && (
        <svg width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden="true">
          <path
            d="M2 6.3L4.7 9.1L10.2 2.8"
            stroke="#000000"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}
    </span>
  );
}

/**
 * Official Student Enrollment Application Form (ពាក្យសុំចុះឈ្មោះចូលរៀន — Image 3 1:1).
 * Canonical single portrait A4 sheet (`794px`, `.printable-document`) shared identically across:
 *   - Public `/enroll` post-submit A4 preview (PC & Mobile via A4SheetScaler)
 *   - Admin App `ប្រវត្តិរូបសិស្ស/សាលា` → Sub-tab `៣. ពាក្យសុំចុះឈ្មោះ & បង់លុយ`
 *   - Print & PDF export
 */
export default function OfficialStudentEnrollFormDocument({
  id = 'printable-student-enroll-form',
  student = null,
  gradeKey = '',
  activeYear = '2026',
  useKhmerNumerals = true,
  template = null,
  highlightExternalAttachments = false
}) {
  const tpl = resolveEnrollFormTemplate(template);
  const fmt = (v) => (useKhmerNumerals ? toKhmerDigits(v) : String(v ?? ''));
  const yNum = parseInt(String(activeYear || '2026').replace(/[^0-9]/g, ''), 10) || 2026;
  const yKh = fmt(yNum);
  const yNextKh = fmt(yNum + 1);
  const beStr = fmt(getBuddhistEra(yNum));
  const zodiac = getKhmerZodiac(yNum);
  const sak = getKhmerSak(yNum);

  const rec = student || {};
  const isBlankTemplate = !String(rec.name || '').trim();
  const dob = parseStudentDob(rec.dob);
  const gradeNum = getGradeNumberText(gradeKey || rec.targetGradeKey || rec.grade, useKhmerNumerals);
  const isKindergarten = gradeNum === 'មត្តេយ្យ';

  // Derive monk rank checkboxes (ភិក្ខុ vs សាមណេរ)
  const rawRank = String(rec.monkRank || rec.monkStatus || '').trim();
  const isBhikkhu = rawRank === 'ភិក្ខុ';
  const isSamanera =
    rawRank === 'សាមណេរ' || (!rawRank && !isBlankTemplate && (rec.gender === 'បព្វជិត' || rec.gender === 'សមណសិស្ស'));

  // Derive monastic document type checkboxes (សង្ឃដីកា vs ឆាយា) synced with ភិក្ខុ/សាមណេរ
  const rawDocType = String(rec.monkDocType || '').trim();
  const isChhaya = rawDocType === 'ឆាយា' || (!rawDocType && isBhikkhu && Boolean(rec.monkDocNo));
  const isSanghaDika = rawDocType === 'សង្ឃដីកា' || (!rawDocType && !isBhikkhu && Boolean(rec.monkDocNo));

  // Derive student role checkboxes (សមណៈសិស្ស vs សិស្ស)
  const rawStudentRole = String(rec.studentRole || '').trim();
  const isLayGender = rec.gender === 'ប្រុស' || rec.gender === 'ស្រី' || rec.gender === 'គ្រហស្ថ';
  const isLayStudent =
    rawStudentRole === 'សិស្ស' || rawStudentRole === 'និស្សិត' || (!rawStudentRole && !isBlankTemplate && isLayGender);
  const isMonkStudent =
    rawStudentRole === 'សមណៈសិស្ស' || (!rawStudentRole && !isBlankTemplate && !isLayGender);

  // Split phone numbers cleanly into Guardian/Parents vs Abbot
  const parentPhones = [];
  const abbotPhones = [];
  const pushPhone = (num, owner) => {
    const clean = String(num || '').trim();
    if (!clean) return;
    if (owner === 'abbot') abbotPhones.push(clean);
    else parentPhones.push(clean);
  };
  const primaryOwner =
    rec.guardianPhoneOwner === 'abbot' || rec.guardianPhoneOwner === 'parents'
      ? rec.guardianPhoneOwner
      : rec.guardianType === 'abbot'
        ? 'abbot'
        : 'parents';
  const secondaryOwner =
    rec.secondaryPhoneOwner === 'abbot' || rec.secondaryPhoneOwner === 'parents'
      ? rec.secondaryPhoneOwner
      : primaryOwner === 'abbot'
        ? 'parents'
        : 'abbot';
  const thirdOwner = rec.thirdPhoneOwner === 'parents' ? 'parents' : 'abbot';
  pushPhone(rec.guardianPhone, primaryOwner);
  pushPhone(rec.secondaryPhone, secondaryOwner);
  pushPhone(rec.thirdPhone, thirdOwner);

  const guardianPhoneDisplay = parentPhones.join(' , ');
  const abbotPhoneDisplay = abbotPhones.join(' , ');

  // Study place & year defaults
  const studyPlaceDisplay = String(rec.studyPlace || '').trim() || (!isBlankTemplate ? 'វត្តខេមវ័ន (បឹងស្នាយ)' : '');
  const studyYearDisplay = String(rec.studyYear || '').trim() || (!isBlankTemplate ? gradeNum : '');

  // Dates
  const lunarLine =
    String(rec.enrollLunarDate || '').trim() ||
    `ថ្ងៃ....................... ខែ................ ឆ្នាំ${zodiac} ${sak} ព.ស.${beStr}`;
  const placeName = String(rec.enrollPlace || '').trim() || tpl.defaultPlace || 'ខេមវ័ន';
  const solarLine =
    String(rec.enrollSolarDate || '').trim() ||
    `${placeName}, ថ្ងៃទី............ ខែ................ ឆ្នាំ${yKh}`;

  const rowStyle = {
    display: 'flex',
    alignItems: 'baseline',
    flexWrap: 'nowrap',
    width: '100%',
    gap: 2,
    fontFamily: SIEMREAP_FONT,
    fontSize: 14.6,
    lineHeight: 1.86,
    color: '#000000'
  };

  const lblStyle = {
    whiteSpace: 'nowrap',
    flexShrink: 0
  };

  return (
    <div
      id={id}
      className="printable-document"
      data-orientation="portrait"
      data-pdf-preserve-layout="true"
      data-spacious-single-page="true"
      style={{
        background: '#ffffff',
        color: '#000000',
        fontFamily: SIEMREAP_FONT,
        fontSize: T.body.screenPx,
        lineHeight: T.body.lineHeight
      }}
    >
      {/* Top Kingdom Header (Dead-Center) + Top-Right 4x6 Photo Box (matching Image 3) */}
      <div style={{ position: 'relative', minHeight: 112, marginBottom: 4 }}>
        <div style={{ textAlign: 'center', lineHeight: T.kingdom.lineHeight, paddingTop: 4 }}>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: T.kingdom.screenPx, whiteSpace: 'nowrap' }}>
            ព្រះរាជាណាចក្រកម្ពុជា
          </div>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: T.motto.screenPx, whiteSpace: 'nowrap' }}>
            ជាតិ{'\u00A0\u00A0\u00A0'}សាសនា{'\u00A0\u00A0\u00A0'}ព្រះមហាក្សត្រ
          </div>
          <div style={{ marginTop: 2 }}>
            <KhmerRoyalDivider width={114} height={8} color="#000000" />
          </div>
        </div>

        {/* 4x6 Student Photo Box at Top-Right */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            right: 0,
            width: 92,
            height: 112,
            border: '1px solid #475569',
            background: '#ffffff',
            overflow: 'hidden',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 11.5,
            color: '#64748b'
          }}
        >
          {rec.photoUrl ? (
            <img
              src={rec.photoUrl}
              alt="រូបថត ៤×៦"
              crossOrigin={String(rec.photoUrl).startsWith('http') ? 'anonymous' : undefined}
              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
            />
          ) : (
            'រូបថត ៤×៦'
          )}
        </div>
      </div>

      {/* Main Centered Title */}
      <div style={{ textAlign: 'center', marginBottom: 8, lineHeight: 1.65 }}>
        <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 16 }}>{tpl.mainTitle}</div>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'baseline',
            justifyContent: 'center',
            gap: 2,
            fontFamily: MOUL_FONT,
            fontWeight: 400,
            fontSize: 14,
            whiteSpace: 'nowrap'
          }}
        >
          <span>
            {tpl.schoolSubtitle} {isKindergarten ? 'ថ្នាក់' : 'ថ្នាក់ទី'}
          </span>
          <DottedFill value={gradeNum} minWidth={isKindergarten ? 76 : 48} flex={0} bold />
        </div>
      </div>

      {/* 9 Structured Fill-in-the-Blank Lines (1:1 Image 3) */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        {/* Line 1 */}
        <div style={{ ...rowStyle, paddingLeft: 28, boxSizing: 'border-box' }}>
          <span style={lblStyle}>ខ្ញុំព្រះករុណាគោត្តនាម-នាម</span>
          <DottedFill value={rec.name} minWidth={145} flex={1.6} bold />
          <span style={lblStyle}>អក្សរឡាតាំង</span>
          <DottedFill value={rec.nameLatin} minWidth={110} flex={1.2} />
          <span style={lblStyle}>ព្រះជន្ម</span>
          <DottedFill value={rec.age ? fmt(rec.age) : ''} minWidth={42} flex={0.4} />
        </div>

        {/* Line 2 */}
        <div style={rowStyle}>
          <span style={lblStyle}>ភិក្ខុ</span>
          <InlineCheckBox checked={isBhikkhu} />
          <span style={lblStyle}>សាមណេរ</span>
          <InlineCheckBox checked={isSamanera} />
          <span style={lblStyle}>កើតថ្ងៃទី</span>
          <DottedFill value={dob.day ? fmt(dob.day) : ''} minWidth={42} flex={0.55} />
          <span style={lblStyle}>ខែ</span>
          <DottedFill value={dob.month} minWidth={66} flex={0.9} />
          <span style={lblStyle}>ឆ្នាំ</span>
          <DottedFill value={dob.year ? fmt(dob.year) : ''} minWidth={56} flex={0.7} />
          <span style={lblStyle}>ភូមិ</span>
          <DottedFill value={rec.village} minWidth={90} flex={1.35} />
        </div>

        {/* Line 3 */}
        <div style={rowStyle}>
          <span style={lblStyle}>ឃុំ/សង្កាត់</span>
          <DottedFill value={rec.commune} minWidth={115} flex={1.1} />
          <span style={lblStyle}>ស្រុក/ខណ្ឌ</span>
          <DottedFill value={rec.district} minWidth={115} flex={1.1} />
          <span style={lblStyle}>រាជធានី/ខេត្ត</span>
          <DottedFill value={rec.province} minWidth={110} flex={1.1} />
        </div>

        {/* Line 4 */}
        <div style={rowStyle}>
          <span style={lblStyle}>បួសជា៖ ភិក្ខុ</span>
          <InlineCheckBox checked={isBhikkhu} />
          <span style={lblStyle}>សាមណេរ</span>
          <InlineCheckBox checked={isSamanera} />
          <span style={lblStyle}>បាន</span>
          <DottedFill value={rec.vassa ? fmt(rec.vassa) : ''} minWidth={48} flex={0.5} />
          <span style={lblStyle}>វស្សា នៅវត្ត</span>
          <DottedFill value={rec.templeName} minWidth={155} flex={1.8} />
        </div>

        {/* Line 5 */}
        <div style={rowStyle}>
          <span style={lblStyle}>ភូមិ</span>
          <DottedFill value={rec.templeVillage} minWidth={120} flex={1.1} />
          <span style={lblStyle}>ឃុំ/សង្កាត់</span>
          <DottedFill value={rec.templeCommune} minWidth={120} flex={1.1} />
          <span style={lblStyle}>ស្រុក/ក្រុង</span>
          <DottedFill value={rec.templeDistrict} minWidth={120} flex={1.1} />
        </div>

        {/* Line 6 */}
        <div style={rowStyle}>
          <span style={lblStyle}>រាជធានី/ខេត្ត</span>
          <DottedFill value={rec.templeProvince} minWidth={120} flex={1} />
          <span style={lblStyle}>កាន់លេខសង្ឃដីកា</span>
          <InlineCheckBox checked={isSanghaDika} />
          <span style={lblStyle}>ឆាយា</span>
          <InlineCheckBox checked={isChhaya} />
          <DottedFill value={rec.monkDocNo ? fmt(rec.monkDocNo) : ''} minWidth={130} flex={1.3} />
        </div>

        {/* Line 7 */}
        <div style={rowStyle}>
          <span style={lblStyle}>ជាសមណៈសិស្ស</span>
          <InlineCheckBox checked={isMonkStudent} />
          <span style={lblStyle}>សិស្ស</span>
          <InlineCheckBox checked={isLayStudent} />
          <span style={lblStyle}>នៅ</span>
          <DottedFill value={studyPlaceDisplay} minWidth={185} flex={1.9} />
          <span style={lblStyle}>ថ្នាក់ឆ្នាំទី</span>
          <DottedFill value={studyYearDisplay} minWidth={56} flex={0.55} />
        </div>

        {/* Line 8 */}
        <div style={rowStyle}>
          <span style={lblStyle}>ទូរស័ព្ទអាណាព្យាបាលលេខ៖</span>
          <DottedFill value={guardianPhoneDisplay} minWidth={220} flex={1} align="left" />
        </div>

        {/* Line 9 */}
        <div style={rowStyle}>
          <span style={lblStyle}>ទូរស័ព្ទព្រះចៅអធិការវត្តលេខ៖</span>
          <DottedFill value={abbotPhoneDisplay} minWidth={220} flex={1} align="left" />
        </div>
      </div>

      {/* Greeting Header */}
      <div style={{ textAlign: 'center', marginTop: 10, lineHeight: 1.65 }}>
        {tpl.greetingTop && <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14.5 }}>{tpl.greetingTop}</div>}
        {tpl.greetingRecipient && (
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14.5 }}>
            {tpl.greetingRecipient}
          </div>
        )}
      </div>
      {tpl.salutation && (
        <div
          style={{
            textAlign: 'right',
            fontFamily: MOUL_FONT,
            fontWeight: 400,
            fontSize: 13.8,
            marginTop: 2,
            marginBottom: 6,
            paddingRight: 4
          }}
        >
          {tpl.salutation}
        </div>
      )}

      {/* Body Request Paragraphs (Rule 12 & 22: 15px KhmerJustifiedText — never CSS text-align: justify) */}
      <div style={{ fontSize: T.body.screenPx, lineHeight: T.body.lineHeight }}>
        {tpl.bodyParagraph1Prefix && (
          <div style={{ marginBottom: 4 }}>
            <KhmerJustifiedText
              text={`${tpl.bodyParagraph1Prefix} ${isBlankTemplate ? '២០២...... ២០២......' : `**${yKh}-${yNextKh}**`}។`}
              maxWidthPx={706}
              firstLineIndent={T.body.firstLineIndentPx}
              fontSize={T.body.screenPx}
              lineHeight={T.body.lineHeight}
            />
          </div>
        )}
        {tpl.bodyParagraph2 && (
          <div style={{ marginBottom: 4 }}>
            <KhmerJustifiedText
              text={tpl.bodyParagraph2}
              maxWidthPx={706}
              firstLineIndent={T.body.firstLineIndentPx}
              fontSize={T.body.screenPx}
              lineHeight={T.body.lineHeight}
            />
          </div>
        )}
        {tpl.bodyParagraph3 && (
          <div style={{ marginBottom: 6 }}>
            <KhmerJustifiedText
              text={tpl.bodyParagraph3}
              maxWidthPx={706}
              firstLineIndent={T.body.firstLineIndentPx}
              fontSize={T.body.screenPx}
              lineHeight={T.body.lineHeight}
            />
          </div>
        )}
      </div>

      {/* Attachment Section */}
      <div style={{ marginTop: 4 }}>
        {tpl.attachmentsHeading && (
          <div style={{ marginBottom: 2 }}>
            <span
              style={{
                fontFamily: MOUL_FONT,
                fontWeight: 400,
                fontSize: 13.8,
                textDecoration: 'underline'
              }}
            >
              {tpl.attachmentsHeading}
            </span>
            {highlightExternalAttachments && (tpl.attachments || []).length > 0 && (
              <span className="public-external-paper-note">
                (ពណ៌ក្រហម = ត្រូវយកក្រដាសមកជូនសាលាផ្ទាល់)
              </span>
            )}
          </div>
        )}
        {tpl.attachments.map((att, attIdx) => (
          <div
            key={`att-${attIdx}`}
            className={
              highlightExternalAttachments
                ? 'public-external-paper-alert public-external-paper-alert--row'
                : undefined
            }
            style={rowStyle}
          >
            <span style={lblStyle}>{att.label}</span>
            <DottedFill
              value=""
              minWidth={140}
              flex={1}
              className={highlightExternalAttachments ? 'public-external-paper-dots' : ''}
            />
            {att.unit && <span style={lblStyle}>{att.unit}</span>}
          </div>
        ))}
      </div>

      {/* Date & Signature Block (Right-aligned) */}
      <div
        className="signature-block avoid-break"
        style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 10 }}
      >
        <div style={{ width: '58%', textAlign: 'center', lineHeight: 1.7 }}>
          <div style={{ fontFamily: SIEMREAP_FONT, fontSize: T.dottedBlank.metaPx, whiteSpace: 'nowrap' }}>{lunarLine}</div>
          <div style={{ fontFamily: SIEMREAP_FONT, fontSize: T.dottedBlank.metaPx, whiteSpace: 'nowrap' }}>{solarLine}</div>
          {tpl.signatureTitle && (
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: T.signatureTitle.screenPx, marginTop: 4 }}>
              {tpl.signatureTitle}
            </div>
          )}
          {!isBlankTemplate && (
            <div style={{ marginTop: 42, fontFamily: SIEMREAP_FONT, fontWeight: 700, fontSize: T.body.screenPx }}>
              {rec.name}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
