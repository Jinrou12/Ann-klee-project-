import React, { useState, useMemo, useCallback, useRef } from 'react';
import {
  Mail,
  Bell,
  Edit3,
  ArrowLeft,
  Stamp
} from 'lucide-react';
import KhmerRoyalDivider from './KhmerRoyalDivider';
import A4SheetScaler from './A4SheetScaler';
import MobileCustomSelect from './mobile/MobileCustomSelect';
import { useRegisterMobileSubTabs } from '../utils/mobileSubTabBus';
import JoinedExportBar from './JoinedExportBar';
import RightPaperBookmarkRail from './RightPaperBookmarkRail';
import ReportSectionDrawer, { ReportEditModeBar } from './ReportSectionDrawer';
import ReportEditableZone from './ReportEditableZone';
import KhmerRichTextarea from './KhmerRichTextarea';
import KhmerInlineFormatted from './KhmerInlineFormatted';
import KhmerJustifiedText from './KhmerJustifiedText';
import DraggableOfficialStampBlock from './DraggableOfficialStampBlock';
import { computePcDockedLayout } from '../utils/pcDockedLayout';
import { useDockedEditViewport } from '../utils/useDockedEditViewport';
import {
  DOC_FONTS,
  getSingleLineAutoFitStyle,
  getDottedBlankStyle
} from '../utils/documentTypographyStandard';
import { toKhmerDigits } from '../utils/khmerNumerals';
import { getLiveTodayKhmerDates } from '../utils/khmerCalendar';
import { useLiveTodayKey } from '../utils/useLiveTodayKey';
import {
  cleanFillableInput,
  cleanDocNoInput,
  displayFillable,
  getBookmarkItemLabel,
  isBlankOrDotPlaceholder
} from '../utils/fillableFieldHelpers';
import { exportGenericAdminDocToWord } from '../utils/wordExporter';
import { exportElementToPdf } from '../utils/pdfExporter';

const SIEMREAP_FONT = DOC_FONTS.SIEMREAP;
const BATTAMBANG_FONT = DOC_FONTS.BATTAMBANG;
const MOUL_FONT = DOC_FONTS.MOUL;

const NOTICE_EDIT_SECTIONS = [
  { id: 'header', shortLabel: 'ក្បាល & លេខលិខិត', label: 'ក្បាលឯកសារ លេខលិខិត Logo & Watermark' },
  { id: 'title', shortLabel: 'ចំណងជើង', label: 'ចំណងជើង និងប្រធានបទ (ស្ដីពី)' },
  { id: 'reference', shortLabel: 'យោង', label: 'ផ្នែកយោង' },
  { id: 'body', shortLabel: 'ខ្លឹមសារ', label: 'ខ្លឹមសារសេចក្ដីប្រគេន-ជូនដំណឹង' },
  { id: 'note_closing', shortLabel: 'បញ្ជាក់ & បញ្ចប់', label: 'កថាខណ្ឌបញ្ជាក់ និងបញ្ចប់' },
  { id: 'signatures', shortLabel: 'ហត្ថលេខា & ជើងទំព័រ', label: 'កាលបរិច្ឆេទ ហត្ថលេខា ត្រា និងជើងទំព័រ' }
];

const INVITATION_EDIT_SECTIONS = [
  { id: 'header', shortLabel: 'ក្បាល & លេខលិខិត', label: 'ក្បាលឯកសារ Logo និងលេខលិខិត' },
  { id: 'recipient', shortLabel: 'ចំណងជើង & អ្នកទទួល', label: 'ចំណងជើង ពាក្យគោរព និងអ្នកទទួលនិមន្ត/អញ្ជើញ' },
  { id: 'content', shortLabel: 'ដើម្បី & បញ្ចប់', label: 'គោលបំណង និងកថាខណ្ឌបញ្ចប់' },
  { id: 'schedule', shortLabel: 'កាលបរិច្ឆេទ & ទីកន្លែង', label: 'កាលបរិច្ឆេទ វេលាម៉ោង និងទីកន្លែងប្រជុំ' },
  { id: 'signatures', shortLabel: 'ហត្ថលេខា & ត្រា', label: 'កាលបរិច្ឆេទ ហត្ថលេខា និងត្រា' }
];

const DEFAULT_FOOTER_ADDRESS =
  'វត្តខេមវ័ន(បឹងស្នាយ) ភូមិបឹងបាសាក់ សង្កាត់សំបួរមាស ក្រុងកំពង់ចាម ខេត្តកំពង់ចាម';
const DEFAULT_FOOTER_SOCIAL = 'Facebook Page: https://www.facebook.com/hnbps.edu.kc';
const DEFAULT_SIGNER_NAME = 'ព្រះបុណ្ណមេធា វ៉ាន់ សុក';
const DEFAULT_VASSA_REFERENCE =
  '-អនុក្រឹត្យលេខ១៦៧ អនក្រ.បក ចុះថ្ងៃទី៥ ខែកញ្ញា ឆ្នាំ២០២៥ ស្ដីពីប្រតិទិនឈប់សម្រាកការងាររបស់មន្ត្រីរាជការ និយោជិក កម្មករ ប្រចាំឆ្នាំ២០២៦ របស់រាជរដ្ឋាភិបាល។\n-សេចក្ដីណែនាំ របស់អគ្គាធិការដ្ឋានពុទ្ធិកសិក្សាជាតិ លេខ២៥៨/២៦ ចុះថ្ងៃទី២២ ខែឧសភា ឆ្នាំ២០២៦។';

const SEEDED_NOTICE_IDS = new Set(['notice-1', 'notice-2', 'notice-3', 'notice-4', 'notice-5', 'notice-6']);
const SEEDED_INVITATION_IDS = new Set(['inv-1', 'inv-2', 'inv-3', 'inv-4']);
const LEGACY_NOTICE_DEFAULT_LUNAR = 'ថ្ងៃសុក្រ ១១កើត ខែកត្តិក ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០';
const LEGACY_NOTICE_DEFAULT_SOLAR = 'វត្តខេមវ័ន ថ្ងៃទី២០ ខែវិច្ឆិកា ឆ្នាំ២០២៦';
const LEGACY_SCHOOL_INV_DEFAULT_LUNAR = 'ថ្ងៃពុធ ៥កើត ខែភទ្របទ ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០';
const LEGACY_SCHOOL_INV_DEFAULT_SOLAR = 'កំពង់ចាម ថ្ងៃទី១៦ ខែកញ្ញាឆ្នាំ២០២៦';
const LEGACY_ANUKON_INV_DEFAULT_LUNAR = 'ថ្ងៃសុក្រ ១រោច ខែមិគសិរ ឆ្នាំខាល ចត្វាស័ក ព.ស.២៥៦៦';
const LEGACY_ANUKON_INV_DEFAULT_SOLAR = 'វត្តខេមវ័នបឹងស្នាយ ថ្ងៃទី០៩ ខែធ្នូ ឆ្នាំ២០២២';

function isAutoLiveNotice(item) {
  if (!item) return false;
  if (item.autoLiveDate === true) return true;
  if (item.autoLiveDate === false) return false;
  if (SEEDED_NOTICE_IDS.has(item.id)) return false;
  const lunar = String(item.lunarDate || '').trim();
  const solar = String(item.solarDate || '').trim();
  if (isBlankOrDotPlaceholder(lunar) && isBlankOrDotPlaceholder(solar)) return true;
  return lunar === LEGACY_NOTICE_DEFAULT_LUNAR && solar === LEGACY_NOTICE_DEFAULT_SOLAR;
}

function isAutoLiveInvitation(item) {
  if (!item) return false;
  if (item.autoLiveDate === true) return true;
  if (item.autoLiveDate === false) return false;
  if (SEEDED_INVITATION_IDS.has(item.id)) return false;
  const lunar = String(item.lunarDate || '').trim();
  const solar = String(item.solarDate || '').trim();
  if (isBlankOrDotPlaceholder(lunar) && isBlankOrDotPlaceholder(solar)) return true;
  const isLegacySchool =
    lunar === LEGACY_SCHOOL_INV_DEFAULT_LUNAR && solar === LEGACY_SCHOOL_INV_DEFAULT_SOLAR;
  const isLegacyAnukon =
    lunar === LEGACY_ANUKON_INV_DEFAULT_LUNAR && solar === LEGACY_ANUKON_INV_DEFAULT_SOLAR;
  return isLegacySchool || isLegacyAnukon;
}

function resolveNoticeDates(item, liveTodayNotice) {
  if (!item || !liveTodayNotice) return item;
  if (!isAutoLiveNotice(item)) return item;
  return {
    ...item,
    autoLiveDate: true,
    lunarDate: liveTodayNotice.lunarDateText,
    solarDate: liveTodayNotice.solarDateWat
  };
}

function resolveInvitationDates(item, liveTodaySchoolInv, liveTodayAnukonInv) {
  if (!item) return item;
  const normalized = { ...item, logoType: 'school' };
  if (!isAutoLiveInvitation(normalized)) return normalized;
  const isAnukon = normalized.variant === 'anukon';
  const targetDates = isAnukon ? liveTodayAnukonInv : liveTodaySchoolInv;
  if (!targetDates) return normalized;
  return {
    ...normalized,
    autoLiveDate: true,
    lunarDate: targetDates.lunarDateText,
    solarDate: isAnukon ? targetDates.solarDateWat : targetDates.solarDatePlace
  };
}

function renderFooterSocialLine(text = '') {
  const str = String(text || '');
  if (!str) return null;
  const parts = str.split(/(https?:\/\/\S+|www\.\S+)/gi);
  return parts.map((part, idx) =>
    /^(https?:\/\/|www\.)/i.test(part) ? (
      <span
        key={idx}
        style={{
          color: '#0563C1',
          textDecoration: 'underline',
          textUnderlineOffset: '2px'
        }}
      >
        {part}
      </span>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
}

function getShortNoticeBookmarkLabel(item, mode = 'notice') {
  if (!item) return 'លិខិតទទេ';
  if (mode !== 'notice') {
    const rec = cleanFillableInput(item.recipientsText || '').replace(/==|\*\*/g, '').trim();
    if (item.variant === 'anukon') {
      if (/សមុហ៍/.test(rec)) return 'ព្រះគ្រូសមុហ៍អនុគណ';
      if (/ធម្មធរ/.test(rec)) return 'ព្រះធម្មធរអនុគណ';
      if (/វិន័យធរ/.test(rec)) return 'ព្រះគ្រូវិន័យធរអនុគណ';
      if (rec) return rec.slice(0, 22);
      return 'និមន្តព្រះអនុគណ';
    }
    if (/លិខិតនិមន្ត\s*និងអញ្ជើញ/.test(item.titleMain || '')) return 'និមន្ត និងអញ្ជើញ';
    return getBookmarkItemLabel([item.subject, item.titleMain, item.inviterLine], 'លិខិតទទេ');
  }
  const subj = cleanFillableInput(item.subject || '').trim();
  if (!subj) {
    return getBookmarkItemLabel([item.titleMain], 'លិខិតទទេ');
  }
  if (/អកអំបុក|អុំទូក/.test(subj)) return 'អកអំបុក';
  if (/ចូលព្រះវស្សា|ចូលវស្សា/.test(subj)) return 'ចូលវស្សា';
  if (/ចេញព្រះវស្សា|ចេញវស្សា/.test(subj)) return 'ចេញវស្សា';
  if (/ឯករាជ្យជាតិ|ឯករាជជាតិ/.test(subj)) return 'ឯករាជ្យជាតិ';
  if (/រដ្ឋធម្មនុញ្ញ/.test(subj)) {
    return item.variant === 'constitution' ? 'រដ្ឋធម្មនុញ្ញ (ស-ខ្មៅ)' : 'រដ្ឋធម្មនុញ្ញ';
  }
  if (/ចូលឆ្នាំ/.test(subj)) return 'ចូលឆ្នាំថ្មី';
  if (/ភ្ជុំបិណ្ឌ/.test(subj)) return 'ភ្ជុំបិណ្ឌ';
  if (/វិសាខបូជា/.test(subj)) return 'វិសាខបូជា';
  if (/មាឃបូជា/.test(subj)) return 'មាឃបូជា';
  if (/កឋិន/.test(subj)) return 'បុណ្យកឋិន';

  const shortened = subj
    .replace(/^(?:ការឈប់សម្រាក|ឈប់សម្រាក|សេចក្ដីប្រគេន-ជូនដំណឹង|លិខិតជូនដំណឹង)\s*/u, '')
    .replace(/^(?:ស្ដីពី[៖ៈ:]?|ស្តីពី[៖ៈ:]?)\s*/u, '')
    .replace(/^(?:ក្នុងឱកាស|ព្រះរាជពិធីបុណ្យ|ពិធីបុណ្យ|បុណ្យ|ទិវាប្រកាស|ទិវា)\s*/u, '')
    .replace(/\s*(?:ខួប)?លើកទី[០-៩0-9]+.*$/u, '')
    .trim();
  return shortened || subj;
}

function getNoticeInvitationStorageKey(year = '2026') {
  const y = String(year || '2026').replace(/[^0-9]/g, '') || '2026';
  return `notice-invitation-${y}`;
}

function buildDefaultNoticeInvitationState(year = '2026') {
  return {
    id: `admin-${getNoticeInvitationStorageKey(year)}`,
    noticeInvitationV1: true,
    noticeInvitationV2: true,
    noticeInvitationV3: true,
    noticeInvitationV4: true,
    noticeInvitationV5: true,
    noticeInvitationV6: true,
    year: String(year || '2026'),
    notices: [
      {
        id: 'notice-1',
        variant: 'standard',
        ministryLine: '',
        schoolLine1: 'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង',
        schoolLine2: 'ក្រុងកំពង់ចាម',
        docNo: '០២៨/២៦',
        docSuffix: 'ព.ប.ហ.ណ',
        titleMain: 'សេចក្ដីប្រគេន-ជូនដំណឹង',
        titleSub: 'ស្ដីពីៈ',
        subject: 'ការឈប់សម្រាកព្រះរាជពិធីបុណ្យអុំទូក បណ្ដែតប្រទីប និងសំពះព្រះខែ អកអំបុក',
        subjectSizePt: 11.6,
        reference:
          'អនុក្រឹត្យលេខ១៦៧ អនក្រ.បក ចុះថ្ងៃទី៥ ខែកញ្ញា ឆ្នាំ២០២៥ ស្ដីពីប្រតិទិនឈប់សម្រាកការងារ របស់មន្ត្រីរាជការ និយោជិក កម្មករ ប្រចាំឆ្នាំ២០២៦ របស់រាជរដ្ឋាភិបាល។',
        body:
          'គណៈគ្រប់គ្រងសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម សូមប្រគេន-ជូនដំណឹងដល់មន្ត្រី គ្រូ និងសមណសិស្សទាំងអស់ឱ្យបានជ្រាបថា៖ សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម ត្រូវឈប់សម្រាកចំនួន**០៣**ថ្ងៃ គឺនៅថ្ងៃ**១៤កើត-១រោច** ខែ**កត្តិក** ឆ្នាំ**មមី អដ្ឋស័ក ព.ស.២៥៧០** ត្រូវនឹងថ្ងៃទី**២៣-២៥** ខែ**វិច្ឆិកា** ឆ្នាំ**២០២៦** **ដើម្បីអបអរសាទរព្រះរាជពិធីបុណ្យអុំទូក បណ្ដែតប្រទីប និងសំពះព្រះខែ អកអំបុក។**',
        bulletLines: [],
        noteLine:
          'សូមមន្ត្រី គ្រូ និងសមណសិស្ស ចូលបម្រើការងារ និងសិក្សាធម្មតាវិញ នៅថ្ងៃ**ព្រហស្បតិ៍ ២រោច** ខែ**កត្តិក** ឆ្នាំ**មមី អដ្ឋស័ក ព.ស.២៥៧០** ត្រូវនឹងថ្ងៃទី**២៦** ខែ**វិច្ឆិកា** ឆ្នាំ**២០២៦** ជាកំណត់។',
        closing:
          'អាស្រ័យដូចបានប្រគេន ជម្រាបជូនដូចខាងលើ សូមមន្ត្រី គ្រូ និងសមណសិស្សទាំងអស់ជ្រាបជាព័ត៌មាន។',
        lunarDate: 'ថ្ងៃសុក្រ ១១កើត ខែកត្តិក ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០',
        solarDate: 'វត្តខេមវ័ន ថ្ងៃទី២០ ខែវិច្ឆិកា ឆ្នាំ២០២៦',
        signerTitle: 'នាយកសាលា',
        signerName: DEFAULT_SIGNER_NAME,
        footerAddress: DEFAULT_FOOTER_ADDRESS,
        footerSocial: DEFAULT_FOOTER_SOCIAL,
        showLogo: true,
        showWatermark: true,
        showStampAndSignature: true
      },
      {
        id: 'notice-2',
        variant: 'standard',
        ministryLine: '',
        schoolLine1: 'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង',
        schoolLine2: 'ក្រុងកំពង់ចាម',
        docNo: '០១៦/២៦',
        docSuffix: 'ព.ប.ហ.ណ',
        titleMain: 'សេចក្ដីប្រគេន-ជូនដំណឹង',
        titleSub: 'ស្ដីពីៈ',
        subject: 'ការឈប់សម្រាកក្នុងឱកាសចូលព្រះវស្សា',
        subjectSizePt: 13,
        reference: DEFAULT_VASSA_REFERENCE,
        body:
          'គណៈគ្រប់គ្រងសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម សូមប្រគេន-ជូនដំណឹងដល់ មន្ត្រី គ្រូ និងសមណសិស្សទាំងអស់ឱ្យបានជ្រាបថា៖ សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម ត្រូវឈប់សម្រាកចំនួន**០៦**ថ្ងៃ គឺនៅថ្ងៃ**ព្រហស្បតិ៍ ០៩កើត** ខែ**ទុតិយាសាឍ** ឆ្នាំ**មមី អដ្ឋស័ក ព.ស.២៥៧០** ត្រូវនឹងថ្ងៃទី**២៣ ដល់ ២៩ ខែកក្កដា ឆ្នាំ២០២៦** ==ដើម្បីចូលរួមកិច្ចអធិដ្ឋានចូលព្រះវស្សា ដែលជាប្រពៃណីដ៏ឧត្ដុង្គឧត្តមក្នុងព្រះពុទ្ធសាសនា ។ (វិស្សមកាលតូចមុនចូលព្រះវស្សា)។==',
        bulletLines: [],
        noteLine:
          'សូមមន្ត្រី គ្រូ និងសមណសិស្ស ចូលបម្រើការងារ និងសិក្សាធម្មតាវិញ នៅថ្ងៃ**ព្រហស្បតិ៍ ១រោច** ខែ**ទុតិយាសាឍ** ឆ្នាំ**មមី អដ្ឋស័ក ព.ស.២៥៧០** ត្រូវនឹងថ្ងៃទី**៣០** ខែ**កក្កដា** ឆ្នាំ**២០២៦** ជាកំណត់។',
        closing:
          'អាស្រ័យដូចបានប្រគេន ជម្រាបជូនដូចខាងលើ សូមមន្ត្រី គ្រូ និងសមណសិស្ស ទាំងអស់ជ្រាបជាព័ត៌មាន។',
        lunarDate: 'ថ្ងៃពុធ ៨កើត ខែទុតិយាសាឍ ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០',
        solarDate: 'វត្តខេមវ័ន ថ្ងៃទី២២ ខែកក្កដា ឆ្នាំ២០២៦',
        signerTitle: 'នាយកសាលា',
        signerName: DEFAULT_SIGNER_NAME,
        footerAddress: DEFAULT_FOOTER_ADDRESS,
        footerSocial: DEFAULT_FOOTER_SOCIAL,
        showLogo: true,
        showWatermark: true,
        showStampAndSignature: true
      },
      {
        id: 'notice-3',
        variant: 'standard',
        ministryLine: '',
        schoolLine1: 'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង',
        schoolLine2: 'ក្រុងកំពង់ចាម',
        docNo: '..../២៦',
        docSuffix: 'ព.ប.ហ.ណ',
        titleMain: 'សេចក្ដីប្រគេន-ជូនដំណឹង',
        titleSub: 'ស្ដីពីៈ',
        subject: 'ការឈប់សម្រាកក្នុងឱកាសចេញព្រះវស្សា',
        subjectSizePt: 13,
        reference: DEFAULT_VASSA_REFERENCE,
        body:
          'គណៈគ្រប់គ្រងសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម សូមប្រគេន-ជូនដំណឹងដល់ មន្ត្រី គ្រូ និងសមណសិស្សទាំងអស់ឱ្យបានជ្រាបថា៖ សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម ត្រូវឈប់សម្រាកចំនួន**០៧**ថ្ងៃ គឺនៅថ្ងៃ**អង្គារ ១-៧រោច** ខែ**អស្សុជ** ឆ្នាំ**មមី អដ្ឋស័ក ព.ស.២៥៧០** ត្រូវនឹងថ្ងៃទី**២៧ តុលា ដល់ ២ វិច្ឆិកា ឆ្នាំ២០២៦** ==ដើម្បីចូលរួមកិច្ចអធិដ្ឋានចេញព្រះវស្សា ដែលជាប្រពៃណីដ៏ឧត្ដុង្គឧត្តមក្នុងព្រះពុទ្ធសាសនា។ (វិស្សមកាលតូចក្រោយចេញព្រះវស្សា)។==',
        bulletLines: [],
        noteLine:
          'សូមមន្ត្រី គ្រូ និងសមណសិស្ស ចូលបម្រើការងារ និងសិក្សាធម្មតាវិញ នៅថ្ងៃ**ចន្ទ ៧រោច** ខែ**អស្សុជ** ឆ្នាំ**មមី អដ្ឋស័ក ព.ស.២៥៧០** ត្រូវនឹងថ្ងៃទី**២** ខែ**វិច្ឆិកា** ឆ្នាំ**២០២៦** ជាកំណត់។',
        closing:
          'អាស្រ័យដូចបានប្រគេន ជម្រាបជូនដូចខាងលើ សូមមន្ត្រី គ្រូ និងសមណសិស្ស ទាំងអស់ជ្រាបជាព័ត៌មាន។',
        lunarDate: 'ថ្ងៃសុក្រ ១២កើត ខែអស្សុជ ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០',
        solarDate: 'វត្តខេមវ័ន ថ្ងៃទី២៣ ខែតុលា ឆ្នាំ២០២៦',
        signerTitle: 'នាយកសាលា',
        signerName: DEFAULT_SIGNER_NAME,
        footerAddress: DEFAULT_FOOTER_ADDRESS,
        footerSocial: DEFAULT_FOOTER_SOCIAL,
        showLogo: true,
        showWatermark: true,
        showStampAndSignature: true
      },
      {
        id: 'notice-4',
        variant: 'standard',
        ministryLine: '',
        schoolLine1: 'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង',
        schoolLine2: 'ក្រុងកំពង់ចាម',
        docNo: '០២៣/២៦',
        docSuffix: 'ព.ប.ហ.ណ',
        titleMain: 'សេចក្ដីប្រគេន-ជូនដំណឹង',
        titleSub: 'ស្ដីពីៈ',
        subject: 'ការឈប់សម្រាកពិធីបុណ្យឯករាជ្យជាតិ ខួបលើកទី៧៣',
        subjectSizePt: 12.4,
        reference:
          'អនុក្រឹត្យលេខ១៦៧ អនក្រ.បក ចុះថ្ងៃទី៥ ខែកញ្ញា ឆ្នាំ២០២៥ ស្ដីពីប្រតិទិនឈប់សម្រាកការងារ របស់មន្ត្រីរាជការ និយោជិក កម្មករ ប្រចាំឆ្នាំ២០២៦ របស់រាជរដ្ឋាភិបាល។',
        body:
          'គណៈគ្រប់គ្រងសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម សូមប្រគេន-ជូនដំណឹងដល់មន្ត្រី គ្រូ និងសមណសិស្សទាំងអស់ឱ្យបានជ្រាបថា៖ សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម ត្រូវឈប់សម្រាកចំនួន**០១**ថ្ងៃ គឺនៅថ្ងៃ**ចន្ទ ១៤រោច** ខែ**អស្សុជ** ឆ្នាំ**មមី អដ្ឋស័ក ព.ស.២៥៧០** ត្រូវនឹងថ្ងៃទី**០៩** ខែ**វិច្ឆិកា** ឆ្នាំ**២០២៦** ==ដើម្បីអបអរសាទរពិធីបុណ្យឯករាជ្យជាតិ ខួបលើកទី៧៣==។',
        bulletLines: [],
        noteLine:
          'សូមមន្ត្រី គ្រូ និងសមណសិស្ស ចូលបម្រើការងារ និងសិក្សាធម្មតាវិញ នៅថ្ងៃ**អង្គារ ១៥រោច** ខែអស្សុជ ឆ្នាំ**មមី អដ្ឋស័ក ព.ស.២៥៧០** ត្រូវនឹងថ្ងៃទី**១០** ខែ**វិច្ឆិកា** ឆ្នាំ**២០២៦** ជាកំណត់។',
        closing:
          'អាស្រ័យដូចបានប្រគេន ជម្រាបជូនដូចខាងលើ សូមមន្ត្រី គ្រូ និងសមណសិស្ស ទាំងអស់ជ្រាបជាព័ត៌មាន។',
        lunarDate: 'ថ្ងៃសុក្រ ១១រោច ខែអស្សុជ ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០',
        solarDate: 'វត្តខេមវ័ន ថ្ងៃទី៦ ខែវិច្ឆិកា ឆ្នាំ២០២៦',
        signerTitle: 'នាយកសាលា',
        signerName: DEFAULT_SIGNER_NAME,
        footerAddress: DEFAULT_FOOTER_ADDRESS,
        footerSocial: DEFAULT_FOOTER_SOCIAL,
        showLogo: true,
        showWatermark: true,
        showStampAndSignature: true
      },
      {
        id: 'notice-6',
        variant: 'standard',
        ministryLine: '',
        schoolLine1: 'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង',
        schoolLine2: 'ក្រុងកំពង់ចាម',
        docNo: '២២/២៦',
        docSuffix: 'ព.ប.ហ.ណ',
        titleMain: 'សេចក្ដីប្រគេន-ជូនដំណឹង',
        titleSub: 'ស្ដីពីៈ',
        subject: 'ការឈប់សម្រាកក្នុងឱកាស ទិវាប្រកាសរដ្ឋធម្មនុញ្ញ លើកទី៣៣',
        subjectSizePt: 12.2,
        reference:
          'តាមប្រតិទិនឈប់សម្រាកការងារ របស់មន្ត្រីរាជការ និយោជិក កម្មករ ប្រចាំឆ្នាំ២០២៦ របស់រាជរដ្ឋាភិបាល។',
        body:
          'គណៈគ្រប់គ្រងសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម សូមប្រគេន-ជូនដំណឹងដល់ មន្ត្រី គ្រូ និងសមណសិស្សទាំងអស់ឱ្យបានជ្រាបថា៖ សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម ត្រូវឈប់សម្រាកចំនួន**០១**ថ្ងៃ គឺនៅ **ថ្ងៃព្រហស្បតិ៍ ១៣កើត ខែភទ្របទ ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០** ត្រូវនឹង**ថ្ងៃទី២៤ ខែកញ្ញា ឆ្នាំ២០២៦** ==ដើម្បីអបអរសាទរទិវាប្រកាសរដ្ឋធម្មនុញ្ញ ខួបលើកទី៣៣។==',
        bulletLines: [],
        noteLine:
          'សូមមន្ត្រី គ្រូ និងសមណសិស្ស ចូលបម្រើការងារ និងសិក្សាធម្មតាវិញ នៅ**ថ្ងៃសុក្រ ១៤កើត ខែភទ្របទ ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០** ត្រូវនឹង**ថ្ងៃទី២៥ ខែកញ្ញា ឆ្នាំ២០២៦** ជាកំណត់។',
        closing:
          'អាស្រ័យដូចបានប្រគេន ជម្រាបជូនដូចខាងលើ សូមមន្ត្រី គ្រូ និងសមណសិស្ស ទាំងអស់ជ្រាបជាព័ត៌មាន។',
        lunarDate: 'ថ្ងៃពុធ ១២កើត ខែភទ្របទ ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០',
        solarDate: 'វត្តខេមវ័ន ថ្ងៃទី២៣ ខែកញ្ញា ឆ្នាំ២០២៦',
        signerTitle: 'នាយកសាលា',
        signerName: DEFAULT_SIGNER_NAME,
        footerAddress: DEFAULT_FOOTER_ADDRESS,
        footerSocial: DEFAULT_FOOTER_SOCIAL,
        showLogo: true,
        showWatermark: true,
        showStampAndSignature: true
      },
      {
        id: 'notice-5',
        variant: 'constitution',
        ministryLine: 'មន្ទីរធម្មការនិងសាសនាខេត្តកំពង់ចាម',
        schoolLine1: 'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង',
        schoolLine2: 'ក្រុងកំពង់ចាម',
        docNo: '២២/២៦',
        docSuffix: 'ព.ប.ហ.ណ',
        titleMain: 'លិខិតជូនដំណឹង',
        titleSub: 'ស្តីពី',
        subject: 'ការឈប់សម្រាកក្នុងឱកាស ទិវាប្រកាសរដ្ឋធម្មនុញ្ញ',
        subjectSizePt: 13,
        reference:
          'តាមប្រតិទិនឈប់សម្រាកការងារ របស់មន្ត្រីរាជការ និយោជិក កម្មករ ប្រចាំឆ្នាំ២០២៦ របស់រាជរដ្ឋាភិបាល។',
        body:
          'គណៈគ្រប់គ្រងសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម សូមប្រគេន-ជូនដំណឹងដល់មន្ត្រី គ្រូ និងសមណសិស្សទាំងអស់ឱ្យបានជ្រាបថា៖ សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម ត្រូវបានអនុញ្ញាតឱ្យឈប់សម្រាកចំនួន**១ថ្ងៃ** ==ដើម្បីអបអរសាទរទិវាប្រកាសរដ្ឋធម្មនុញ្ញ ខួបលើកទី៣៣។==',
        bulletLines: [
          '**កាលបរិច្ឆេទឈប់សម្រាក៖** ថ្ងៃព្រហស្បតិ៍ ១៣កើត ខែភទ្របទ ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០ ត្រូវនឹងថ្ងៃទី២៤ ខែកញ្ញា ឆ្នាំ២០២៦។',
          '**កាលបរិច្ឆេទចូលសិក្សា/ធ្វើការវិញ៖** ថ្ងៃសុក្រ ១៤កើត ខែភទ្របទ ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០ ត្រូវនឹងថ្ងៃទី២៥ ខែកញ្ញា ឆ្នាំ២០២៦។'
        ],
        noteLine: '',
        closing:
          'អាស្រ័យហេតុនេះ សូមសមណសិស្ស សិស្សានុសិស្ស លោកគ្រូ-អ្នកគ្រូ និងគ្រូបង្រៀនទាំងអស់ មេត្តាជ្រាបជាព័ត៌មាន។',
        lunarDate: 'ថ្ងៃពុធ ១២កើត ខែភទ្របទ ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០',
        solarDate: 'វត្តខេមវ័ន ថ្ងៃទី២៣ ខែកញ្ញា ឆ្នាំ២០២៦',
        signerTitle: 'នាយកសាលា',
        signerName: DEFAULT_SIGNER_NAME,
        footerAddress: '',
        footerSocial: '',
        showLogo: false,
        showWatermark: false,
        showStampAndSignature: true
      }
    ],
    invitations: [
      {
        id: 'inv-1',
        variant: 'school',
        logoType: 'school',
        ministryLine: 'មន្ទីរធម្មការ និងសាសនា ខេត្តកំពង់ចាម',
        schoolLine: 'សាលាពុទ្ធិកបឋមសិក្សាកម្រងហ៊ុន ណេង',
        schoolLine2: 'ក្រុងកំពង់ចាម',
        docNo: '០២១/២៦',
        docSuffix: 'ព.ប.ហ.ណ',
        docNoLine: 'លេខ ០២១/២៦ ព.ប.ហ.ណ',
        titleMain: 'លិខិតនិមន្ត និងអញ្ជើញ',
        inviterLine: '==ព្រះនាយក== ពុទ្ធិកបឋមសិក្សាកម្រង ==ហ៊ុន ណេង==',
        inviterSubLine: '',
        underlineInviter: false,
        salutation: 'សូមគោរពនិមន្ត និងអញ្ជើញ',
        recipientsText:
          '- ព្រះមេកុដិ ឬតំណាងមេកុដិគ្រប់កុដិ(អាណាព្យាបាលសមណសិស្ស)\n- លោកគ្រូទទួលបន្ទុកទាំង៤ថ្នាក់',
        subject: '',
        purpose: 'និមន្តនិងអញ្ជើញចូលរួមប្រជុំជាមួយគណៈគ្រប់គ្រងសាលា ស្ដីពីការសិក្សារបស់សមណសិស្ស។',
        dateLine: 'ថ្ងៃព្រហស្បតិ៍ ៦កើត ខែភទ្របទឆ្នាំមមី អដ្ឋស័ក ពុទ្ធសករាជ ២៥៧០ ត្រូវនឹងថ្ងៃទី១៧ ខែកញ្ញាឆ្នាំ២០២៦',
        timeLine: 'វេលាម៉ោង៤:០០នាទីល្ងាច។',
        location: 'ទីចាត់ការសាលាពុទ្ធិកបឋមសិក្សាកម្រង ==ហ៊ុន ណេង== ។',
        addressLine: '',
        closing:
          'សូមព្រះមេកុដិ(ដែលជាអាណាព្យាបាលសមណសិស្ស)និងលោកគ្រូបន្ទុកថ្នាក់ និមន្តនិងអញ្ជើញចូលរួមប្រជុំកុំបីអាក់ខាន។',
        lunarDate: 'ថ្ងៃពុធ ៥កើត ខែភទ្របទ ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០',
        solarDate: 'កំពង់ចាម ថ្ងៃទី១៦ ខែកញ្ញាឆ្នាំ២០២៦',
        signerTitle: 'ព្រះនាយក',
        signerName: DEFAULT_SIGNER_NAME,
        showLogo: true,
        showStampAndSignature: true
      },
      {
        id: 'inv-2',
        variant: 'anukon',
        logoType: 'school',
        ministryLine: 'សាលាអនុគណ ក្រុងកំពង់ចាម',
        schoolLine: 'វត្តខេមវ័ន បឹងស្នាយ',
        docNo: '',
        docSuffix: 'វ.ខ.វ.',
        docNoLine: 'លេខ........................វ.ខ.វ.',
        titleMain: 'លិខិតនិមន្ត',
        inviterLine: 'ព្រះធម្មសាលវង្ស សា វីរៈ ព្រះចៅអធិការ វត្តខេមវ័នបឹងស្នាយ',
        inviterSubLine: 'សង្កាត់សំបួរមាស ក្រុងកំពង់ចាម',
        underlineInviter: false,
        salutation: 'សូមនិមន្ត',
        recipientsText: 'ព្រះសិរីកិត្តិកមុនី ==ញ៉ សាវី== ព្រះគ្រូសមុហ៍អនុគណ ក្រុងកំពង់ចាម ជាទីសក្ការៈ!',
        subject: '',
        purpose: 'ជាព្រះអធិបតីក្នុងពិធីជ្រើសតាំង អាចារ្យ-គណៈកម្មការវត្តខេមវ័នបឹងស្នាយ',
        dateLine: 'អង្គារ ៥រោច ខែមិគសិរ ឆ្នាំខាល ចត្វាស័ក ព.ស.២៥៦៦',
        timeLine: 'ត្រូវនឹងថ្ងៃទី១៣ ខែធ្នូ ឆ្នាំ២០២២ វេលាម៉ោង ៧:៣០ នាទីព្រឹក។',
        location: 'នៅសាលាឆាន់ វត្តខេមវ័នបឹងស្នាយ។',
        addressLine: 'វត្តខេមវ័ន ភូមិបឹងបាសាក់ សង្កាត់សំបួរមាស ក្រុងកំពង់ចាម ខេត្តកំពង់ចាម។',
        closing: '',
        lunarDate: 'ថ្ងៃសុក្រ ១រោច ខែមិគសិរ ឆ្នាំខាល ចត្វាស័ក ព.ស.២៥៦៦',
        solarDate: 'វត្តខេមវ័នបឹងស្នាយ ថ្ងៃទី០៩ ខែធ្នូ ឆ្នាំ២០២២',
        signerTitle: 'ព្រះចៅអធិការវត្ត',
        signerName: '',
        showLogo: true,
        showStampAndSignature: false
      },
      {
        id: 'inv-3',
        variant: 'anukon',
        logoType: 'school',
        ministryLine: 'សាលាអនុគណ ក្រុងកំពង់ចាម',
        schoolLine: 'វត្តខេមវ័ន បឹងស្នាយ',
        docNo: '',
        docSuffix: 'វ.ខ.វ.',
        docNoLine: 'លេខ........................វ.ខ.វ.',
        titleMain: 'លិខិតនិមន្ត',
        inviterLine: 'ព្រះធម្មសាលវង្ស សា វីរៈ ព្រះចៅអធិការ វត្តខេមវ័នបឹងស្នាយ',
        inviterSubLine: 'សង្កាត់សំបួរមាស ក្រុងកំពង់ចាម',
        underlineInviter: false,
        salutation: 'សូមនិមន្ត',
        recipientsText: 'ព្រះលិខិតរង្សីបណ្ឌិត ==ខាន់ ខាត់== ព្រះធម្មធរអនុគណក្រុងកំពង់ចាម ជាទីសក្ការៈ!',
        subject: '',
        purpose: 'ជាព្រះអធិបតីក្នុងពិធីជ្រើសតាំង អាចារ្យ-គណៈកម្មការវត្តខេមវ័នបឹងស្នាយ',
        dateLine: 'អង្គារ ៥រោច ខែមិគសិរ ឆ្នាំខាល ចត្វាស័ក ព.ស.២៥៦៦',
        timeLine: 'ត្រូវនឹងថ្ងៃទី១៣ ខែធ្នូ ឆ្នាំ២០២២ វេលាម៉ោង ៧:៣០ នាទីព្រឹក។',
        location: 'នៅសាលាឆាន់ វត្តខេមវ័នបឹងស្នាយ។',
        addressLine: 'វត្តខេមវ័ន ភូមិបឹងបាសាក់ សង្កាត់សំបួរមាស ក្រុងកំពង់ចាម ខេត្តកំពង់ចាម។',
        closing: '',
        lunarDate: 'ថ្ងៃសុក្រ ១រោច ខែមិគសិរ ឆ្នាំខាល ចត្វាស័ក ព.ស.២៥៦៦',
        solarDate: 'វត្តខេមវ័នបឹងស្នាយ ថ្ងៃទី០៩ ខែធ្នូ ឆ្នាំ២០២២',
        signerTitle: 'ព្រះចៅអធិការវត្ត',
        signerName: '',
        showLogo: true,
        showStampAndSignature: false
      },
      {
        id: 'inv-4',
        variant: 'anukon',
        logoType: 'school',
        ministryLine: 'សាលាអនុគណ ក្រុងកំពង់ចាម',
        schoolLine: 'វត្តខេមវ័ន បឹងស្នាយ',
        docNo: '',
        docSuffix: 'វ.ខ.វ.',
        docNoLine: 'លេខ........................វ.ខ.វ.',
        titleMain: 'លិខិតនិមន្ត',
        inviterLine: 'ព្រះធម្មសាលវង្ស សា វីរៈ ព្រះចៅអធិការ វត្តខេមវ័នបឹងស្នាយ',
        inviterSubLine: 'សង្កាត់សំបួរមាស ក្រុងកំពង់ចាម',
        underlineInviter: false,
        salutation: 'សូមនិមន្ត',
        recipientsText: 'ព្រះចិត្តវិមុត្តិ ==សេខ ឧត្តមបញ្ញា== ព្រះគ្រូវិន័យធរអនុគណក្រុង ជាទីសក្ការៈ!',
        subject: '',
        purpose: 'ជាព្រះអធិបតីក្នុងពិធីជ្រើសតាំង អាចារ្យ-គណៈកម្មការវត្តខេមវ័នបឹងស្នាយ',
        dateLine: 'អង្គារ ៥រោច ខែមិគសិរ ឆ្នាំខាល ចត្វាស័ក ព.ស.២៥៦៦',
        timeLine: 'ត្រូវនឹងថ្ងៃទី១៣ ខែធ្នូ ឆ្នាំ២០២២ វេលាម៉ោង ៧:៣០ នាទីព្រឹក។',
        location: 'នៅសាលាឆាន់ វត្តខេមវ័នបឹងស្នាយ។',
        addressLine: 'វត្តខេមវ័ន ភូមិបឹងបាសាក់ សង្កាត់សំបួរមាស ក្រុងកំពង់ចាម ខេត្តកំពង់ចាម។',
        closing: '',
        lunarDate: 'ថ្ងៃសុក្រ ១រោច ខែមិគសិរ ឆ្នាំខាល ចត្វាស័ក ព.ស.២៥៦៦',
        solarDate: 'វត្តខេមវ័នបឹងស្នាយ ថ្ងៃទី០៩ ខែធ្នូ ឆ្នាំ២០២២',
        signerTitle: 'ព្រះចៅអធិការវត្ត',
        signerName: '',
        showLogo: true,
        showStampAndSignature: false
      }
    ]
  };
}

/**
 * Seamlessly upgrade legacy v1 localStorage/cloud seeds to authentic v2 templates
 * while preserving any user-created notices/invitations untouched.
 */
function hydrateNoticesList(rawSaved, defaults) {
  if (!Array.isArray(rawSaved?.notices) || rawSaved.notices.length === 0) {
    return defaults.notices;
  }
  if (rawSaved.noticeInvitationV4) {
    return rawSaved.notices;
  }
  const defaultById = new Map(defaults.notices.map((tpl) => [tpl.id, tpl]));
  const upgraded = rawSaved.notices.map((item) => {
    const base = {
      variant: 'standard',
      showLogo: item.variant !== 'constitution',
      signerName: DEFAULT_SIGNER_NAME,
      bulletLines: [],
      ...item
    };
    if (!rawSaved.noticeInvitationV2 && base.id === 'notice-1' && String(base.body || '').includes('១៤-១៦កើត')) {
      return { ...defaults.notices[0] };
    }
    const tpl = defaultById.get(base.id);
    if (!tpl) return base;
    return {
      ...base,
      subjectSizePt: tpl.subjectSizePt,
      reference:
        !String(base.reference || '').trim() || String(base.reference || '').trim() === '-'
          ? tpl.reference
          : base.reference,
      docNo:
        base.id === 'notice-4' && (!String(base.docNo || '').trim() || String(base.docNo || '').includes('....'))
          ? tpl.docNo
          : base.docNo,
      showStampAndSignature: rawSaved.noticeInvitationV3 ? Boolean(base.showStampAndSignature) : true
    };
  });
  const existingIds = new Set(upgraded.map((n) => n.id));
  const missingTpls = defaults.notices.filter((tpl) => !existingIds.has(tpl.id));
  if (missingTpls.length > 0) {
    const constIdx = upgraded.findIndex((n) => n.id === 'notice-5');
    if (constIdx >= 0) {
      upgraded.splice(constIdx, 0, ...missingTpls);
    } else {
      upgraded.push(...missingTpls);
    }
  }
  return upgraded;
}

function hydrateInvitationsList(rawSaved, defaults) {
  if (!Array.isArray(rawSaved?.invitations) || rawSaved.invitations.length === 0) {
    return defaults.invitations;
  }
  const ensureSchoolLine2 = (item) => {
    if (rawSaved.noticeInvitationV6) return item;
    if (
      item?.variant !== 'anukon' &&
      item?.schoolLine2 === undefined &&
      String(item?.schoolLine || '').includes('ហ៊ុន ណេង')
    ) {
      return { ...item, schoolLine2: 'ក្រុងកំពង់ចាម' };
    }
    return item;
  };
  if (rawSaved.noticeInvitationV5) {
    return rawSaved.invitations.map((item) => ensureSchoolLine2({ ...item, logoType: 'school' }));
  }
  const schoolTpl = defaults.invitations[0];
  const upgraded = rawSaved.invitations.map((item) => {
    if (
      item.id === 'inv-1' &&
      (String(item.recipient || '').includes('.........') ||
        String(item.salutation || '') === 'សូមថ្វាយបង្គំ' ||
        String(item.inviterLine || '') === 'ព្រះនាយក ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង')
    ) {
      return {
        ...schoolTpl,
        ...(item.stampOffsets ? { stampOffsets: item.stampOffsets } : {})
      };
    }
    return ensureSchoolLine2({
      ...schoolTpl,
      variant: item.variant || 'school',
      ...item,
      logoType: 'school',
      recipientsText: item.recipientsText || (item.recipient ? `- ${item.recipient}` : schoolTpl.recipientsText)
    });
  });
  const existingIds = new Set(upgraded.map((inv) => inv.id));
  const missingTpls = defaults.invitations.filter((tpl) => !existingIds.has(tpl.id));
  if (missingTpls.length > 0) {
    upgraded.push(...missingTpls);
  }
  return upgraded;
}

function OfficialNoticeDocument({
  id = 'printable-notice-document',
  notice,
  editMode = false,
  canEdit = false,
  activeEditSection = null,
  onSelectEditSection = null,
  onChangeStampOffsets = null,
  isMobile = false
}) {
  if (!notice) return null;
  const isConstitution = notice.variant === 'constitution';
  const showWatermark = !isConstitution && notice.showWatermark !== false;
  const showLogo = !isConstitution && notice.showLogo !== false;
  const watermarkRows = Array.from({ length: 56 });
  const zoneProps = {
    editMode,
    canEdit,
    activeSectionId: activeEditSection,
    onSelectSection: onSelectEditSection,
    isMobile
  };

  // Authentic margins matching reference PDFs 1:1 (tight top + balanced bottom footer band + wider plain B&W flow)
  const padTop = isConstitution ? 38 : 18;
  const padLeft = isConstitution ? 54 : 74;
  const padRight = isConstitution ? 42 : 48;
  const padBottom = isConstitution ? 46 : 108;
  const contentWidthPx = 794 - padLeft - padRight; // 698px constitution / 672px standard
  const bodyFontSize = isConstitution ? 15.2 : 15.6;
  const bodyLineHeight = isConstitution ? 1.78 : 1.74;

  const rawAddress = String(notice.footerAddress || '').replace(/^អាសយដ្ឋាន[៖ៈ]?\s*/, '').trim();
  const hasFooter = Boolean(rawAddress || notice.footerSocial);
  const bullets = Array.isArray(notice.bulletLines) ? notice.bulletLines.filter(Boolean) : [];
  const docNoDisplay = String(notice.docNo || '').trim();
  const titleColor = isConstitution ? '#000000' : '#0070C0';
  const subjectSizePx = Math.round(((Number(notice.subjectSizePt) || (isConstitution ? 13 : 13.5)) * 4) / 3 * 10) / 10;

  return (
    <div id={id} className="admin-multi-page-wrapper" data-orientation="portrait">
      <div
        className="admin-a4-page-sheet"
        style={{
          width: 794,
          height: 1123,
          background: '#ffffff',
          color: '#000000',
          position: 'relative',
          overflow: 'hidden',
          boxSizing: 'border-box',
          padding: `${padTop}px ${padRight}px ${padBottom}px ${padLeft}px`,
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 14px 38px rgba(15, 23, 42, 0.18), 0 0 0 1px rgba(0, 0, 0, 0.05)',
          borderRadius: 2
        }}
      >
        {/* 2-Layer Official School Watermark matching source PDFs 1:1 (visible on Screen, Print & PDF!) */}
        {showWatermark && (
          <>
            {/* Layer 1: Pale-blue #DAEEF3 Muol repeated school name grid bleeding full edge-to-edge top to bottom */}
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                top: 2,
                bottom: 0,
                left: -24,
                right: -24,
                overflow: 'hidden',
                pointerEvents: 'none',
                fontFamily: MOUL_FONT,
                fontWeight: 400,
                fontSize: 9.5,
                lineHeight: 2.18,
                color: '#DAEEF3',
                userSelect: 'none',
                zIndex: 0
              }}
            >
              {watermarkRows.map((_, i) => (
                <div key={i} style={{ whiteSpace: 'nowrap' }}>
                  សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង{'\u00A0\u00A0\u00A0'}សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង{'\u00A0\u00A0\u00A0'}សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង{'\u00A0\u00A0\u00A0'}សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង{'\u00A0\u00A0\u00A0'}សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង
                </div>
              ))}
            </div>

            {/* Layer 2: Centered large washed-out red school emblem matching reference PDFs 1:1 */}
            <img
              src="/logo-red-watermark.png"
              alt=""
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: '50%',
                top: '49.5%',
                transform: 'translate(-50%, -50%)',
                width: 650,
                height: 650,
                objectFit: 'contain',
                pointerEvents: 'none',
                userSelect: 'none',
                zIndex: 1
              }}
            />
          </>
        )}

        {/* Foreground Content (zIndex 2 above both watermark layers) */}
        <div style={{ position: 'relative', zIndex: 2, display: 'flex', flexDirection: 'column', flex: 1 }}>
          {/* Authentic Top-Centered Kingdom + Left-Pulled Red Logo & School Header */}
          <ReportEditableZone {...zoneProps} sectionId="header" label="ក្បាល & លេខលិខិត">
            <div style={{ textAlign: 'center', lineHeight: 1.48, marginBottom: isConstitution ? 2 : 0 }}>
              <div
                style={{
                  fontFamily: MOUL_FONT,
                  fontWeight: 400,
                  fontSize: isConstitution ? 18.2 : 21.3,
                  color: '#000000'
                }}
              >
                ព្រះរាជាណាចក្រកម្ពុជា
              </div>
              <div
                style={{
                  fontFamily: MOUL_FONT,
                  fontWeight: 400,
                  fontSize: isConstitution ? 17 : 18.7,
                  color: '#000000'
                }}
              >
                ជាតិ{'\u00A0\u00A0'}សាសនា{'\u00A0\u00A0'}ព្រះមហាក្សត្រ
              </div>
              <div style={{ marginTop: 1 }}>
                <KhmerRoyalDivider width={isConstitution ? 156 : 172} height={isConstitution ? 11 : 13} color="#000000" />
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-start',
                marginLeft: -(padLeft - (isConstitution ? 34 : 38)),
                marginTop: isConstitution ? -4 : -34,
                marginBottom: isConstitution ? 2 : 4
              }}
            >
              <div style={{ width: isConstitution ? 316 : 326, textAlign: 'center', lineHeight: 1.46 }}>
                {showLogo && (
                  <img
                    src="/logo-red.png"
                    alt="Logo សាលា"
                    style={{
                      width: 'auto',
                      height: 94,
                      objectFit: 'contain',
                      display: 'block',
                      margin: '0 auto 2px'
                    }}
                  />
                )}
                {notice.ministryLine && (
                  <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14.2, color: '#000000' }}>
                    {notice.ministryLine}
                  </div>
                )}
                <div
                  style={{
                    fontFamily: MOUL_FONT,
                    fontWeight: 400,
                    fontSize: isConstitution ? 14.2 : 16,
                    color: '#000000'
                  }}
                >
                  {notice.schoolLine1}
                </div>
                {notice.schoolLine2 && (
                  <div
                    style={{
                      fontFamily: MOUL_FONT,
                      fontWeight: 400,
                      fontSize: isConstitution ? 14.2 : 16,
                      color: '#000000'
                    }}
                  >
                    {notice.schoolLine2}
                  </div>
                )}
                <div
                  style={{
                    fontFamily: BATTAMBANG_FONT,
                    fontSize: isConstitution ? 13.5 : 16,
                    marginTop: 2,
                    color: '#000000',
                    display: 'inline-flex',
                    alignItems: 'baseline',
                    justifyContent: 'center'
                  }}
                >
                  <span>{isConstitution ? 'លេខ៖' : 'លេខ :'}</span>
                  {docNoDisplay ? (
                    <span
                      style={{
                        display: 'inline-block',
                        minWidth: 62,
                        borderBottom: '1.5px dotted #1e293b',
                        lineHeight: 1.12,
                        padding: '0 3px 1px',
                        margin: '0 2px',
                        fontFamily: isConstitution ? BATTAMBANG_FONT : MOUL_FONT,
                        fontWeight: 400,
                        fontSize: isConstitution ? 15.2 : 15.2,
                        color: isConstitution ? '#1F497D' : '#0070C0',
                        textAlign: 'center'
                      }}
                    >
                      {docNoDisplay}
                    </span>
                  ) : (
                    <span style={{ ...getDottedBlankStyle('meta'), color: '#000000', padding: '0 2px' }}>
                      ...........
                    </span>
                  )}
                  <span>{notice.docSuffix || 'ព.ប.ហ.ណ'}</span>
                </div>
              </div>
            </div>
          </ReportEditableZone>

          {/* Centered Title Block (Blue #0070C0 + Single Underline for Standard; Black for Constitution) */}
          <ReportEditableZone {...zoneProps} sectionId="title" label="ចំណងជើង">
            <div
              style={{
                textAlign: 'center',
                marginLeft: 0,
                marginRight: 0,
                marginTop: isConstitution ? -46 : -2,
                marginBottom: isConstitution ? 14 : 10,
                lineHeight: 1.56
              }}
            >
              <div
                style={{
                  fontFamily: MOUL_FONT,
                  fontWeight: 400,
                  fontSize: isConstitution ? 20 : 19.3,
                  color: titleColor,
                  textDecoration: isConstitution ? 'none' : 'underline',
                  textUnderlineOffset: '4px'
                }}
              >
                {notice.titleMain}
              </div>
              {notice.titleSub && (
                <div
                  style={{
                    fontFamily: MOUL_FONT,
                    fontWeight: 400,
                    fontSize: isConstitution ? 15.5 : 19.3,
                    color: titleColor,
                    textDecoration: isConstitution ? 'none' : 'underline',
                    textUnderlineOffset: '4px',
                    marginTop: 2
                  }}
                >
                  {notice.titleSub}
                </div>
              )}
              <div
                style={{
                  ...(isBlankOrDotPlaceholder(notice.subject)
                    ? getDottedBlankStyle('body')
                    : { fontFamily: MOUL_FONT, fontWeight: 400, fontSize: subjectSizePx }),
                  color: titleColor,
                  marginTop: 4
                }}
              >
                {displayFillable(notice.subject, '..................................................')}
              </div>
            </div>
          </ReportEditableZone>

          {/* Reference */}
          {(notice.reference || editMode) && (
            <ReportEditableZone {...zoneProps} sectionId="reference" label="យោង">
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 8,
                  marginBottom: 8,
                  fontFamily: BATTAMBANG_FONT,
                  fontSize: isConstitution ? 14.8 : 15.6,
                  lineHeight: 1.72,
                  color: '#000000',
                  textAlign: 'left',
                  minHeight: editMode ? 26 : undefined
                }}
              >
                <span style={{ fontFamily: MOUL_FONT, fontWeight: 400, whiteSpace: 'nowrap' }}>យោង៖</span>
                <div style={{ flex: 1, textAlign: 'left' }}>
                  <KhmerInlineFormatted text={notice.reference || ''} />
                </div>
              </div>
            </ReportEditableZone>
          )}

          {/* Main Body (True Khmer Word-Level Justified Battambang with inline Bold & Moul) */}
          <ReportEditableZone {...zoneProps} sectionId="body" label="ខ្លឹមសារ">
            <div style={{ marginBottom: bullets.length > 0 ? 10 : 8 }}>
              <KhmerJustifiedText
                text={notice.body || ''}
                maxWidthPx={contentWidthPx}
                firstLineIndent={42}
                fontSize={bodyFontSize}
                lineHeight={bodyLineHeight}
                fontFamily={BATTAMBANG_FONT}
                moulFontFamily={MOUL_FONT}
                style={{ color: '#000000' }}
              />
            </div>

            {bullets.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 12, paddingLeft: 18 }}>
                {bullets.map((line, idx) => (
                  <div
                    key={idx}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 10,
                      fontFamily: BATTAMBANG_FONT,
                      fontSize: bodyFontSize,
                      lineHeight: bodyLineHeight,
                      color: '#000000',
                      textAlign: 'left'
                    }}
                  >
                    <span style={{ flexShrink: 0, fontWeight: 700 }}>•</span>
                    <div style={{ flex: 1, textAlign: 'left' }}>
                      <KhmerInlineFormatted text={line} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </ReportEditableZone>

          {/* Note (បញ្ជាក់ ៖ — NOT indented, Moul Underlined label!) & Closing */}
          {(notice.noteLine || notice.closing || editMode) && (
            <ReportEditableZone {...zoneProps} sectionId="note_closing" label="បញ្ជាក់ & បញ្ចប់">
              {notice.noteLine && (
                <div
                  style={{
                    fontFamily: BATTAMBANG_FONT,
                    fontSize: bodyFontSize,
                    lineHeight: bodyLineHeight,
                    color: '#000000',
                    marginBottom: 8,
                    textAlign: 'left'
                  }}
                >
                  <span
                    style={{
                      fontFamily: MOUL_FONT,
                      fontWeight: 400,
                      textDecoration: 'underline',
                      textUnderlineOffset: '3px'
                    }}
                  >
                    បញ្ជាក់ ៖
                  </span>{' '}
                  <KhmerInlineFormatted text={notice.noteLine} />
                </div>
              )}
              {notice.closing && (
                <div style={{ marginBottom: 10 }}>
                  <KhmerJustifiedText
                    text={notice.closing}
                    maxWidthPx={contentWidthPx}
                    firstLineIndent={42}
                    fontSize={bodyFontSize}
                    lineHeight={bodyLineHeight}
                    fontFamily={BATTAMBANG_FONT}
                    moulFontFamily={MOUL_FONT}
                    style={{ color: '#000000' }}
                  />
                </div>
              )}
            </ReportEditableZone>
          )}

          {/* Right Signature Block + Red Circular Stamp, Blue Signature & Red Signer Name (Matches all 5 PDFs 1:1) */}
          <ReportEditableZone {...zoneProps} sectionId="signatures" label="ហត្ថលេខា & ជើងទំព័រ">
            <div
              className="signature-block avoid-break"
              style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 4, marginRight: -10 }}
            >
              <div style={{ width: '63%', textAlign: 'center', lineHeight: 1.62 }}>
                <div style={{ fontFamily: BATTAMBANG_FONT, color: '#000000', position: 'relative', zIndex: 2, ...getSingleLineAutoFitStyle(notice.lunarDate, { baseFontSize: 15.5, maxChars: 48, minFontSize: 13 }) }}>
                  {notice.lunarDate}
                </div>
                <div style={{ fontFamily: BATTAMBANG_FONT, color: '#000000', position: 'relative', zIndex: 2, ...getSingleLineAutoFitStyle(notice.solarDate, { baseFontSize: 15.5, maxChars: 46, minFontSize: 13 }) }}>
                  {notice.solarDate}
                </div>
                <DraggableOfficialStampBlock
                  variant="notice"
                  signerTitle={notice.signerTitle}
                  signerName={notice.showStampAndSignature ? (notice.signerName || DEFAULT_SIGNER_NAME) : ''}
                  signerNameColor="#FF0000"
                  signerNameFontSize={16}
                  titleFontSize={16}
                  showStampAndSignature={Boolean(notice.showStampAndSignature)}
                  offsets={notice.stampOffsets}
                  canDrag={Boolean(canEdit && onChangeStampOffsets)}
                  onChangeOffsets={onChangeStampOffsets}
                />
              </div>
            </div>
          </ReportEditableZone>

          {/* Bottom-Pinned Official School Footer (Full-Width Blue Divider + Bold Italic Label + Blue Facebook Link) */}
          {hasFooter && (
            <div
              style={{
                marginTop: 'auto',
                marginLeft: -padLeft,
                marginRight: -padRight,
                paddingTop: 7,
                paddingLeft: 18,
                paddingRight: 18,
                borderTop: '2px solid #2E75B6',
                textAlign: 'center',
                lineHeight: 1.52,
                color: '#000000'
              }}
            >
              {rawAddress && (
                <div style={{ fontFamily: BATTAMBANG_FONT, fontSize: 13.5 }}>
                  <span
                    style={{
                      fontWeight: 700,
                      fontStyle: 'italic',
                      textDecoration: 'underline',
                      textUnderlineOffset: '2px',
                      fontSynthesis: 'weight style'
                    }}
                  >
                    អាសយដ្ឋានៈ
                  </span>
                  {'  '}
                  {rawAddress}
                </div>
              )}
              {notice.footerSocial && (
                <div style={{ fontFamily: "'Times New Roman', Times, serif", fontSize: 13.5 }}>
                  {renderFooterSocialLine(notice.footerSocial)}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function DoubleUnderlinedSpan({ enabled = true, color = '#000000', children, style = null }) {
  if (!enabled) {
    return <span style={style}>{children}</span>;
  }
  return (
    <span
      style={{
        display: 'inline-block',
        borderBottom: `1px solid ${color}`,
        paddingBottom: 1.5,
        lineHeight: 1.25
      }}
    >
      <span
        style={{
          display: 'inline-block',
          borderBottom: `1px solid ${color}`,
          paddingBottom: 3,
          lineHeight: 1.25,
          ...style
        }}
      >
        {children}
      </span>
    </span>
  );
}

function renderSchoolRecipientLine(line = '') {
  const parts = String(line || '').split(/([()\-–—])/g);
  return parts.map((part, idx) =>
    /^[()\-–—]$/.test(part) ? (
      <span key={idx} style={{ fontFamily: SIEMREAP_FONT, fontWeight: 400 }}>
        {part}
      </span>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
}

function OfficialInvitationDocument({
  id = 'printable-invitation-document',
  inv,
  editMode = false,
  canEdit = false,
  activeEditSection = null,
  onSelectEditSection = null,
  onChangeStampOffsets = null,
  isMobile = false
}) {
  if (!inv) return null;
  const isAnukon = inv.variant === 'anukon';
  const INK = '#000000';
  const NAVY = '#002060';
  const zoneProps = {
    editMode,
    canEdit,
    activeSectionId: activeEditSection,
    onSelectSection: onSelectEditSection,
    isMobile
  };

  // Variant B: លិខិតនិមន្តព្រះអនុគណ (ទម្រង់លិខិតនិមន្ត + Logo សាលាក្រហម)
  if (isAnukon) {
    const logoSrc = '/logo-red.png';
    const docNoDisplay = String(inv.docNo || '').trim();
    const anukonRowStyle = {
      display: 'flex',
      alignItems: 'baseline',
      fontFamily: SIEMREAP_FONT,
      fontWeight: 400,
      fontSize: 16,
      lineHeight: 1.9,
      color: INK,
      marginBottom: 8
    };
    const anukonLabelStyle = {
      fontFamily: MOUL_FONT,
      fontWeight: 400,
      fontSize: 16,
      color: INK,
      width: 108,
      flexShrink: 0
    };
    const anukonColonStyle = {
      fontFamily: MOUL_FONT,
      fontWeight: 400,
      fontSize: 14,
      color: INK,
      width: 18,
      flexShrink: 0
    };

    return (
      <div id={id} className="admin-multi-page-wrapper" data-orientation="portrait">
        <div
          className="admin-a4-page-sheet"
          style={{
            width: 794,
            height: 1123,
            background: '#ffffff',
            color: INK,
            position: 'relative',
            overflow: 'hidden',
            boxSizing: 'border-box',
            padding: '56px 52px 52px 75px',
            display: 'flex',
            flexDirection: 'column',
            boxShadow: '0 14px 38px rgba(15, 23, 42, 0.18), 0 0 0 1px rgba(0, 0, 0, 0.05)',
            borderRadius: 2
          }}
        >
          {/* Top-Centered Kingdom + Left Wat Khemavan Logo & Header */}
          <ReportEditableZone {...zoneProps} sectionId="header" label="ក្បាល & លេខលិខិត">
            <div style={{ textAlign: 'center', marginLeft: -23, lineHeight: 1.54, color: INK }}>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 18.7, color: INK }}>
                ព្រះរាជាណាចក្រកម្ពុជា
              </div>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 17.3, color: INK }}>
                ជាតិ{'\u00A0\u00A0'}សាសនា{'\u00A0\u00A0'}ព្រះមហាក្សត្រ
              </div>
              <div style={{ marginTop: 4 }}>
                <KhmerRoyalDivider width={94} height={9} color={INK} />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-start', marginLeft: -42, marginTop: -28, marginBottom: 6 }}>
              <div style={{ width: 256, textAlign: 'center', lineHeight: 1.56, color: INK }}>
                {inv.showLogo !== false && (
                  <img
                    src={logoSrc}
                    alt="Logo សាលា"
                    style={{
                      width: 'auto',
                      height: 84,
                      objectFit: 'contain',
                      display: 'block',
                      margin: '0 auto 4px'
                    }}
                  />
                )}
                {inv.ministryLine && (
                  <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 16, color: INK, whiteSpace: 'nowrap' }}>
                    {inv.ministryLine}
                  </div>
                )}
                {inv.schoolLine && (
                  <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 16, color: INK }}>
                    {inv.schoolLine}
                  </div>
                )}
                <div style={{ fontFamily: SIEMREAP_FONT, fontWeight: 400, fontSize: 16, color: INK, marginTop: 1 }}>
                  {docNoDisplay ? (
                    <>
                      លេខ{' '}
                      <span
                        style={{
                          display: 'inline-block',
                          minWidth: 96,
                          borderBottom: '1.5px dotted #1e293b',
                          lineHeight: 1.12,
                          padding: '0 6px 1px',
                          textAlign: 'center'
                        }}
                      >
                        {docNoDisplay}
                      </span>
                      {inv.docSuffix || 'វ.ខ.វ.'}
                    </>
                  ) : (
                    <>
                      លេខ
                      <span style={{ ...getDottedBlankStyle('meta'), color: INK }}>
                        ........................
                      </span>
                      {inv.docSuffix || 'វ.ខ.វ.'}
                    </>
                  )}
                </div>
              </div>
            </div>
          </ReportEditableZone>

          {/* Center Title + Abbot Inviter + Sangkat/Krong + 2nd Tacteing Divider */}
          <ReportEditableZone {...zoneProps} sectionId="recipient" label="ចំណងជើង & អ្នកទទួល">
            <div style={{ textAlign: 'center', marginLeft: -23, marginTop: 2, marginBottom: 18, lineHeight: 1.72, color: INK }}>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 18.7, color: INK }}>
                {inv.titleMain || 'លិខិតនិមន្ត'}
              </div>
              {inv.inviterLine && (
                <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 17.3, color: INK, marginTop: 4 }}>
                  <KhmerInlineFormatted text={inv.inviterLine} moulFontFamily={MOUL_FONT} />
                </div>
              )}
              {inv.inviterSubLine && (
                <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 17.3, color: INK, marginTop: 2 }}>
                  {inv.inviterSubLine}
                </div>
              )}
              <div style={{ marginTop: 16 }}>
                <KhmerRoyalDivider width={94} height={9} color={INK} />
              </div>
            </div>

            {/* Row 1: សូមនិមន្ត */}
            <div style={anukonRowStyle}>
              <span style={anukonLabelStyle}>{inv.salutation || 'សូមនិមន្ត'}</span>
              <span style={anukonColonStyle}>៖</span>
              <span style={{ flex: 1 }}>
                <KhmerInlineFormatted text={inv.recipientsText || ''} moulFontFamily={MOUL_FONT} />
              </span>
            </div>
          </ReportEditableZone>

          {/* Row 2: ដើម្បីចូលរួម */}
          <ReportEditableZone {...zoneProps} sectionId="content" label="ដើម្បី & បញ្ចប់">
            <div style={anukonRowStyle}>
              <span style={anukonLabelStyle}>ដើម្បីចូលរួម</span>
              <span style={anukonColonStyle}>៖</span>
              <span style={{ flex: 1 }}>
                <KhmerInlineFormatted text={inv.purpose || ''} moulFontFamily={MOUL_FONT} />
              </span>
            </div>
          </ReportEditableZone>

          {/* Rows 3-5: កាលបរិច្ឆេទ / ទីកន្លែង / អាសយដ្ឋាន */}
          <ReportEditableZone {...zoneProps} sectionId="schedule" label="កាលបរិច្ឆេទ & ទីកន្លែង">
            <div style={anukonRowStyle}>
              <span style={anukonLabelStyle}>កាលបរិច្ឆេទ</span>
              <span style={anukonColonStyle}>៖</span>
              <div style={{ flex: 1 }}>
                <div>{inv.dateLine}</div>
                {inv.timeLine && <div style={{ marginTop: 6 }}>{inv.timeLine}</div>}
              </div>
            </div>
            <div style={anukonRowStyle}>
              <span style={anukonLabelStyle}>ទីកន្លែង</span>
              <span style={anukonColonStyle}>៖</span>
              <span style={{ flex: 1 }}>
                <KhmerInlineFormatted text={inv.location || ''} moulFontFamily={MOUL_FONT} />
              </span>
            </div>
            {inv.addressLine && (
              <div style={anukonRowStyle}>
                <span style={anukonLabelStyle}>អាសយដ្ឋាន</span>
                <span style={anukonColonStyle}>៖</span>
                <span style={{ flex: 1 }}>
                  <KhmerInlineFormatted text={inv.addressLine} moulFontFamily={MOUL_FONT} />
                </span>
              </div>
            )}
          </ReportEditableZone>

          {/* Right Signature Block */}
          <ReportEditableZone {...zoneProps} sectionId="signatures" label="ហត្ថលេខា & ត្រា">
            <div
              className="signature-block avoid-break"
              style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 34, marginRight: 6 }}
            >
              <div style={{ width: 392, textAlign: 'center', lineHeight: 1.88, color: INK }}>
                <div style={{ fontFamily: SIEMREAP_FONT, fontWeight: 400, fontSize: 16, color: INK, position: 'relative', zIndex: 2 }}>
                  {inv.lunarDate}
                </div>
                <div style={{ fontFamily: SIEMREAP_FONT, fontWeight: 400, fontSize: 16, color: INK, position: 'relative', zIndex: 2 }}>
                  {inv.solarDate}
                </div>
                <DraggableOfficialStampBlock
                  variant="invitation"
                  signerTitle={inv.signerTitle}
                  signerName={inv.signerName || ''}
                  signerNameColor="#FF0000"
                  signerNameFontSize={16}
                  titleFontSize={16}
                  titleColor={INK}
                  showStampAndSignature={Boolean(inv.showStampAndSignature)}
                  offsets={inv.stampOffsets}
                  canDrag={Boolean(canEdit && onChangeStampOffsets)}
                  onChangeOffsets={onChangeStampOffsets}
                />
              </div>
            </div>
          </ReportEditableZone>
        </div>
      </div>
    );
  }

  // Variant A: លិខិតនិមន្ត និងអញ្ជើញ (សាលា — 1:1 with លិខិតនិមន្ត_អញ្ជើញ_២០២៦_១.pdf / ២០២៦.pdf)
  const recipientLines = String(inv.recipientsText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const rowStyle = {
    display: 'flex',
    alignItems: 'baseline',
    fontFamily: SIEMREAP_FONT,
    fontWeight: 400,
    fontSize: 14.3,
    lineHeight: 1.84,
    color: INK,
    marginBottom: 4
  };
  const labelColStyle = {
    fontFamily: MOUL_FONT,
    fontWeight: 400,
    fontSize: 14.5,
    color: INK,
    width: 96,
    flexShrink: 0
  };
  const colonColStyle = {
    fontFamily: MOUL_FONT,
    fontWeight: 400,
    fontSize: 14.5,
    color: INK,
    width: 20,
    flexShrink: 0
  };

  return (
    <div id={id} className="admin-multi-page-wrapper" data-orientation="portrait">
      <div
        className="admin-a4-page-sheet"
        style={{
          width: 794,
          height: 1123,
          background: '#ffffff',
          color: INK,
          position: 'relative',
          overflow: 'hidden',
          boxSizing: 'border-box',
          padding: '58px 44px 46px 84px',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 14px 38px rgba(15, 23, 42, 0.18), 0 0 0 1px rgba(0, 0, 0, 0.05)',
          borderRadius: 2
        }}
      >
        {/* Top-Centered Kingdom + Left-Pulled Red Logo & School Header */}
        <ReportEditableZone {...zoneProps} sectionId="header" label="ក្បាល & លេខលិខិត">
          <div style={{ textAlign: 'center', marginLeft: -20, lineHeight: 1.54, color: INK }}>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 16, color: INK }}>
              ព្រះរាជាណាចក្រកម្ពុជា
            </div>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14.7, color: INK }}>
              ជាតិ{'\u00A0\u00A0'}សាសនា{'\u00A0\u00A0'}ព្រះមហាក្សត្រ
            </div>
            <div style={{ marginTop: 2 }}>
              <KhmerRoyalDivider width={94} height={9} color={NAVY} />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-start', marginLeft: -46, marginTop: -44, marginBottom: 0 }}>
            <div style={{ width: 294, textAlign: 'center', lineHeight: 1.54, color: INK }}>
              {inv.showLogo !== false && (
                <img
                  src="/logo-red.png"
                  alt="Logo សាលា"
                  style={{
                    width: 'auto',
                    height: 65,
                    objectFit: 'contain',
                    display: 'block',
                    margin: '0 auto 3px'
                  }}
                />
              )}
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14.5, color: INK, whiteSpace: 'nowrap' }}>
                {inv.ministryLine}
              </div>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14.5, color: INK, whiteSpace: 'nowrap' }}>
                {inv.schoolLine}
              </div>
              {inv.schoolLine2 && (
                <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14.5, color: INK, whiteSpace: 'nowrap' }}>
                  {inv.schoolLine2}
                </div>
              )}
              <div
                style={{
                  fontFamily: SIEMREAP_FONT,
                  fontWeight: 400,
                  fontSize: 14.5,
                  color: INK,
                  marginTop: 2
                }}
              >
                {inv.docNo ? (
                  <>លេខ {inv.docNo} {inv.docSuffix || 'ព.ប.ហ.ណ'}</>
                ) : (
                  <span style={{ ...getDottedBlankStyle('meta'), color: INK, whiteSpace: 'nowrap' }}>
                    {(() => {
                      const raw = String(inv.docNoLine || '').trim();
                      if (!raw) return `លេខ...................... ${inv.docSuffix || 'ព.ប.ហ.ណ'}`;
                      if (/^លេខ\s*\.{3,15}(\s|$)/.test(raw)) {
                        return raw.replace(/^លេខ\s*\.{3,15}/, 'លេខ......................');
                      }
                      return raw;
                    })()}
                  </span>
                )}
              </div>
            </div>
          </div>
        </ReportEditableZone>

        {/* Double-Underlined Title, Mixed-Font Inviter, Double-Underlined Salutation & Single-Line Recipients */}
        <ReportEditableZone {...zoneProps} sectionId="recipient" label="ចំណងជើង & អ្នកទទួល">
          <div style={{ textAlign: 'center', marginLeft: -20, marginTop: inv.schoolLine2 ? 0 : -12, marginBottom: inv.schoolLine2 ? 14 : 18, lineHeight: 1.62, color: INK }}>
            <div>
              <DoubleUnderlinedSpan
                enabled
                color={INK}
                style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 16, color: INK }}
              >
                {inv.titleMain || 'លិខិតនិមន្ត និងអញ្ជើញ'}
              </DoubleUnderlinedSpan>
            </div>
            {inv.inviterLine && (
              <div style={{ marginTop: 10 }}>
                <DoubleUnderlinedSpan
                  enabled={Boolean(inv.underlineInviter)}
                  color={INK}
                  style={{ fontFamily: SIEMREAP_FONT, fontWeight: 400, fontSize: 16, color: INK }}
                >
                  <KhmerInlineFormatted text={inv.inviterLine} moulFontFamily={MOUL_FONT} />
                </DoubleUnderlinedSpan>
              </div>
            )}
            <div style={{ marginTop: inv.schoolLine2 ? 22 : 32 }}>
              <DoubleUnderlinedSpan
                enabled
                color={INK}
                style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 16, color: INK }}
              >
                {inv.salutation}
              </DoubleUnderlinedSpan>
            </div>
          </div>

          <div
            style={{
              paddingLeft: 26,
              marginBottom: 16,
              display: 'flex',
              flexDirection: 'column',
              gap: 11
            }}
          >
            {recipientLines.map((line, i) => (
              <div
                key={i}
                style={{
                  fontFamily: MOUL_FONT,
                  fontWeight: 400,
                  fontSize: 14.5,
                  lineHeight: 1.65,
                  color: INK
                }}
              >
                {renderSchoolRecipientLine(line)}
              </div>
            ))}
          </div>
        </ReportEditableZone>

        {/* Purpose + Schedule + Location + Closing */}
        <div>
          <ReportEditableZone {...zoneProps} sectionId="content" label="ដើម្បី & បញ្ចប់">
            {inv.subject && (
              <div style={rowStyle}>
                <span style={labelColStyle}>កម្មវត្ថុ</span>
                <span style={colonColStyle}>៖</span>
                <span style={{ flex: 1 }}>
                  <KhmerInlineFormatted text={inv.subject} moulFontFamily={MOUL_FONT} />
                </span>
              </div>
            )}
            <div style={rowStyle}>
              <span style={labelColStyle}>ដើម្បី</span>
              <span style={colonColStyle}>៖</span>
              <span style={{ flex: 1, fontSize: 13.8 }}>
                <KhmerInlineFormatted text={inv.purpose || ''} moulFontFamily={MOUL_FONT} />
              </span>
            </div>
          </ReportEditableZone>

          <ReportEditableZone {...zoneProps} sectionId="schedule" label="កាលបរិច្ឆេទ & ទីកន្លែង">
            <div style={rowStyle}>
              <span style={labelColStyle}>កាលបរិច្ឆេទ</span>
              <span style={colonColStyle}>៖</span>
              <div style={{ flex: 1, maxWidth: 464 }}>
                <span>{inv.dateLine}</span>
                {inv.timeLine && <span> {inv.timeLine}</span>}
              </div>
            </div>
            <div style={rowStyle}>
              <span style={labelColStyle}>ទីកន្លែងប្រជុំ</span>
              <span style={colonColStyle}>៖</span>
              <span style={{ flex: 1 }}>
                <KhmerInlineFormatted text={inv.location || ''} moulFontFamily={MOUL_FONT} />
              </span>
            </div>
          </ReportEditableZone>

          {inv.closing && (
            <ReportEditableZone {...zoneProps} sectionId="content" label="ដើម្បី & បញ្ចប់">
              <div
                style={{
                  fontFamily: SIEMREAP_FONT,
                  fontWeight: 400,
                  fontSize: 14.3,
                  lineHeight: 1.84,
                  color: INK,
                  marginTop: 4,
                  marginRight: -16
                }}
              >
                <KhmerInlineFormatted text={inv.closing} moulFontFamily={MOUL_FONT} />
              </div>
            </ReportEditableZone>
          )}
        </div>

        {/* Right Signature Block + Red Stamp, Blue Signature & Red Signer Name */}
        <ReportEditableZone {...zoneProps} sectionId="signatures" label="ហត្ថលេខា & ត្រា">
          <div
            className="signature-block avoid-break"
            style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 62, marginRight: 10 }}
          >
            <div style={{ width: 344, textAlign: 'center', lineHeight: 1.82, color: INK }}>
              <div
                style={{
                  fontFamily: SIEMREAP_FONT,
                  fontWeight: 400,
                  fontSize: 14.5,
                  color: INK,
                  whiteSpace: 'nowrap',
                  position: 'relative',
                  zIndex: 2
                }}
              >
                {inv.lunarDate}
              </div>
              <div
                style={{
                  fontFamily: SIEMREAP_FONT,
                  fontWeight: 400,
                  fontSize: 14.5,
                  color: INK,
                  position: 'relative',
                  zIndex: 2
                }}
              >
                {inv.solarDate}
              </div>
              <DraggableOfficialStampBlock
                variant="invitation"
                signerTitle={inv.signerTitle}
                signerName={inv.signerName || DEFAULT_SIGNER_NAME}
                signerNameColor="#FF0000"
                signerNameFontSize={16}
                titleFontSize={14.7}
                titleColor={INK}
                showStampAndSignature={Boolean(inv.showStampAndSignature)}
                offsets={inv.stampOffsets}
                canDrag={Boolean(canEdit && onChangeStampOffsets)}
                onChangeOffsets={onChangeStampOffsets}
              />
            </div>
          </div>
        </ReportEditableZone>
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

const textareaStyle = {
  width: '100%',
  padding: '8px 10px',
  borderRadius: 8,
  border: '1px solid #cbd5e1',
  fontSize: 13,
  fontFamily: 'inherit',
  boxSizing: 'border-box',
  background: '#ffffff',
  color: '#0f172a',
  resize: 'vertical',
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
  onBackToMain
}) {
  const [subTab, setSubTab] = useState('notice'); // 'notice' | 'invitation'
  const [selectedNoticeId, setSelectedNoticeId] = useState('notice-1');
  const [selectedInvId, setSelectedInvId] = useState('inv-1');
  const [isEditing, setIsEditing] = useState(false);
  const [activeEditSection, setActiveEditSection] = useState(null);
  const [editorDraft, setEditorDraft] = useState(null);
  const [draftBaselineJson, setDraftBaselineJson] = useState('');
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const toastRef = useRef(null);
  const { viewportWidth, headerHeight } = useDockedEditViewport(isMobile);

  const showToast = useCallback((msg) => {
    setToastMsg(msg);
    if (toastRef.current) clearTimeout(toastRef.current);
    toastRef.current = setTimeout(() => setToastMsg(''), 2600);
  }, []);

  const storageKey = getNoticeInvitationStorageKey(activeYear);
  const defaults = useMemo(() => buildDefaultNoticeInvitationState(activeYear), [activeYear]);
  const rawSaved = adminReports?.[storageKey] || null;
  const liveTodayKey = useLiveTodayKey();
  const { liveTodayNotice, liveTodaySchoolInv, liveTodayAnukonInv } = useMemo(() => {
    const [ty, tm, td] = liveTodayKey.split('-').map(Number);
    const d = new Date(ty, tm - 1, td);
    return {
      liveTodayNotice: getLiveTodayKhmerDates(d, { watName: 'វត្តខេមវ័ន', useKhmerNumerals }),
      liveTodaySchoolInv: getLiveTodayKhmerDates(d, { placeName: 'កំពង់ចាម', useKhmerNumerals }),
      liveTodayAnukonInv: getLiveTodayKhmerDates(d, { watName: 'វត្តខេមវ័នបឹងស្នាយ', useKhmerNumerals })
    };
  }, [liveTodayKey, useKhmerNumerals]);

  const rawNotices = useMemo(() => hydrateNoticesList(rawSaved, defaults), [rawSaved, defaults]);
  const rawInvitations = useMemo(() => hydrateInvitationsList(rawSaved, defaults), [rawSaved, defaults]);
  const notices = useMemo(
    () => rawNotices.map((item) => resolveNoticeDates(item, liveTodayNotice)),
    [rawNotices, liveTodayNotice]
  );
  const invitations = useMemo(
    () => rawInvitations.map((item) => resolveInvitationDates(item, liveTodaySchoolInv, liveTodayAnukonInv)),
    [rawInvitations, liveTodaySchoolInv, liveTodayAnukonInv]
  );
  const schoolInvitations = useMemo(
    () => invitations.filter((item) => item?.variant !== 'anukon'),
    [invitations]
  );
  const anukonInvitations = useMemo(
    () => invitations.filter((item) => item?.variant === 'anukon'),
    [invitations]
  );

  const activeNotice = notices.find((n) => n.id === selectedNoticeId) || notices[0];
  const activeInv = invitations.find((i) => i.id === selectedInvId) || invitations[0];

  const commitState = useCallback(
    (nextNotices, nextInvs, msg) => {
      if (typeof onUpdateAdminReport !== 'function') return;
      onUpdateAdminReport(storageKey, {
        ...defaults,
        ...(rawSaved || {}),
        noticeInvitationV2: true,
        noticeInvitationV3: true,
        noticeInvitationV4: true,
        noticeInvitationV5: true,
        noticeInvitationV6: true,
        notices: nextNotices,
        invitations: nextInvs
      });
      if (msg) showToast(msg);
    },
    [onUpdateAdminReport, storageKey, defaults, rawSaved, showToast]
  );

  const activeSections = subTab === 'notice' ? NOTICE_EDIT_SECTIONS : INVITATION_EDIT_SECTIONS;

  const liveNotice =
    isEditing && editorDraft?.type === 'notice' ? editorDraft.form : activeNotice;
  const liveInv =
    isEditing && editorDraft?.type === 'invitation' ? editorDraft.form : activeInv;

  const hasUnsaved = useMemo(() => {
    if (!isEditing || !editorDraft || !draftBaselineJson) return false;
    return JSON.stringify(editorDraft.form) !== draftBaselineJson;
  }, [isEditing, editorDraft, draftBaselineJson]);

  const openEditor = useCallback(
    (isNew = false, initialSection = null) => {
      if (subTab === 'notice') {
        const base = isNew
          ? {
              ...defaults.notices[0],
              id: `notice-${Date.now()}`,
              docNo: '',
              subject: '',
              autoLiveDate: true,
              lunarDate: liveTodayNotice.lunarDateText,
              solarDate: liveTodayNotice.solarDateWat
            }
          : {
              ...activeNotice,
              docNo: cleanDocNoInput(activeNotice.docNo),
              subject: cleanFillableInput(activeNotice.subject)
            };
        setEditorDraft({ type: 'notice', isNew, form: base });
        setDraftBaselineJson(isNew ? '' : JSON.stringify(base));
        setIsEditing(true);
        setActiveEditSection(initialSection || (isNew ? 'title' : null));
      } else {
        const base = isNew
          ? {
              ...defaults.invitations[0],
              id: `inv-${Date.now()}`,
              logoType: 'school',
              docNo: '',
              docNoLine: '',
              autoLiveDate: true,
              lunarDate: liveTodaySchoolInv.lunarDateText,
              solarDate: liveTodaySchoolInv.solarDatePlace
            }
          : {
              ...activeInv,
              logoType: 'school',
              docNo: cleanDocNoInput(activeInv.docNo),
              docNoLine: cleanDocNoInput(activeInv.docNoLine)
            };
        setEditorDraft({ type: 'invitation', isNew, form: base });
        setDraftBaselineJson(isNew ? '' : JSON.stringify(base));
        setIsEditing(true);
        setActiveEditSection(initialSection || (isNew ? 'recipient' : null));
      }
    },
    [subTab, defaults, activeNotice, activeInv, liveTodayNotice, liveTodaySchoolInv]
  );

  const handleCreateNewSheetFromBookmark = useCallback((forcedVariant = null) => {
    if (subTab === 'notice') {
      const fresh = {
        ...defaults.notices[0],
        id: `notice-${Date.now()}`,
        docNo: '',
        subject: '',
        autoLiveDate: true,
        lunarDate: liveTodayNotice.lunarDateText,
        solarDate: liveTodayNotice.solarDateWat
      };
      const next = [fresh, ...notices];
      commitState(next, invitations, 'បានបង្កើតក្រដាសសេចក្ដីជូនដំណឹងថ្មី');
      setSelectedNoticeId(fresh.id);
      setEditorDraft({ type: 'notice', isNew: false, form: fresh });
      setDraftBaselineJson(JSON.stringify(fresh));
      setIsEditing(true);
      setActiveEditSection(null);
    } else {
      const targetVariant =
        forcedVariant === 'anukon' || forcedVariant === 'school'
          ? forcedVariant
          : activeInv?.variant === 'anukon'
            ? 'anukon'
            : 'school';
      const baseTpl =
        targetVariant === 'anukon'
          ? defaults.invitations[1] || defaults.invitations[0]
          : defaults.invitations[0];
      const targetToday = targetVariant === 'anukon' ? liveTodayAnukonInv : liveTodaySchoolInv;
      const fresh = {
        ...baseTpl,
        id: `inv-${Date.now()}`,
        logoType: 'school',
        docNo: '',
        docNoLine: '',
        autoLiveDate: true,
        lunarDate: targetToday.lunarDateText,
        solarDate: targetVariant === 'anukon' ? targetToday.solarDateWat : targetToday.solarDatePlace
      };
      const next = [fresh, ...invitations];
      commitState(
        notices,
        next,
        targetVariant === 'anukon'
          ? 'បានបង្កើតលិខិតនិមន្តវត្ត/ព្រះអនុគណថ្មី'
          : 'បានបង្កើតលិខិតនិមន្តមន្ទីរ/សាលាថ្មី'
      );
      setSelectedInvId(fresh.id);
      setEditorDraft({ type: 'invitation', isNew: false, form: fresh });
      setDraftBaselineJson(JSON.stringify(fresh));
      setIsEditing(true);
      setActiveEditSection(null);
    }
  }, [subTab, defaults, activeInv, notices, invitations, commitState, liveTodayNotice, liveTodaySchoolInv, liveTodayAnukonInv]);

  const selectEditSection = useCallback(
    (sectionId) => {
      if (!editorDraft || editorDraft.type !== subTab) {
        openEditor(false, sectionId);
        return;
      }
      setIsEditing(true);
      setActiveEditSection(sectionId);
    },
    [editorDraft, subTab, openEditor]
  );

  const closeEditMode = useCallback(
    (silent = false) => {
      if (!silent && hasUnsaved) {
        if (!window.confirm('បងមានការកែប្រែដែលមិនទាន់រក្សាទុក។ តើបងពិតជាចង់បិទ និងបោះបង់ការកែប្រែនេះមែនទេ?')) {
          return;
        }
      }
      setIsEditing(false);
      setActiveEditSection(null);
      setEditorDraft(null);
      setDraftBaselineJson('');
    },
    [hasUnsaved]
  );

  const handleSaveEditor = () => {
    if (!editorDraft) return;
    if (editorDraft.type === 'notice') {
      const next = editorDraft.isNew
        ? [editorDraft.form, ...notices]
        : notices.map((n) => (n.id === editorDraft.form.id ? editorDraft.form : n));
      commitState(next, invitations, editorDraft.isNew ? 'បានបង្កើតសេចក្ដីជូនដំណឹងថ្មី' : 'បានរក្សាទុកសេចក្ដីជូនដំណឹង');
      setSelectedNoticeId(editorDraft.form.id);
    } else {
      const next = editorDraft.isNew
        ? [editorDraft.form, ...invitations]
        : invitations.map((i) => (i.id === editorDraft.form.id ? editorDraft.form : i));
      commitState(notices, next, editorDraft.isNew ? 'បានបង្កើតលិខិតនិមន្ត/អញ្ជើញថ្មី' : 'បានរក្សាទុកលិខិតនិមន្ត/អញ្ជើញ');
      setSelectedInvId(editorDraft.form.id);
    }
    setEditorDraft((prev) => (prev ? { ...prev, isNew: false } : null));
    setDraftBaselineJson(JSON.stringify(editorDraft.form));
    setActiveEditSection(null);
  };

  const handleQuickToggleStamp = () => {
    if (isEditing && editorDraft) {
      setEditorDraft((p) => ({
        ...p,
        form: { ...p.form, showStampAndSignature: !p.form.showStampAndSignature }
      }));
      return;
    }
    if (subTab === 'notice') {
      const nextVal = !activeNotice.showStampAndSignature;
      const next = notices.map((n) =>
        n.id === activeNotice.id ? { ...n, showStampAndSignature: nextVal } : n
      );
      commitState(next, invitations, nextVal ? 'បានបើកបង្ហាញត្រា និងហត្ថលេខា' : 'បានលាក់ត្រា និងហត្ថលេខា');
    } else {
      const nextVal = !activeInv.showStampAndSignature;
      const next = invitations.map((i) =>
        i.id === activeInv.id ? { ...i, showStampAndSignature: nextVal } : i
      );
      commitState(notices, next, nextVal ? 'បានបើកបង្ហាញត្រា និងហត្ថលេខា' : 'បានលាក់ត្រា និងហត្ថលេខា');
    }
  };

  const handleChangeStampOffsets = useCallback(
    (nextOffsets) => {
      if (isEditing && editorDraft) {
        setEditorDraft((p) =>
          p ? { ...p, form: { ...p.form, stampOffsets: nextOffsets } } : p
        );
        return;
      }
      if (subTab === 'notice') {
        const next = notices.map((n) =>
          n.id === activeNotice.id ? { ...n, stampOffsets: nextOffsets } : n
        );
        commitState(next, invitations, 'បានរក្សាទុកទីតាំងត្រា/ហត្ថលេខា');
      } else {
        const next = invitations.map((i) =>
          i.id === activeInv.id ? { ...i, stampOffsets: nextOffsets } : i
        );
        commitState(notices, next, 'បានរក្សាទុកទីតាំងត្រា/ហត្ថលេខា');
      }
    },
    [isEditing, editorDraft, subTab, notices, invitations, activeNotice, activeInv, commitState]
  );

  const isDrawerOpen = Boolean(canEdit && isEditing && activeEditSection && editorDraft && !isExportingPdf);
  const pcDockedLayout = useMemo(
    () =>
      computePcDockedLayout({
        isMobile,
        enabled: isDrawerOpen,
        isWide: false,
        viewportWidth
      }),
    [isMobile, isDrawerOpen, viewportWidth]
  );

  const handleDeleteArchiveItem = (targetItem = null) => {
    if (subTab === 'notice') {
      const target = targetItem || activeNotice;
      if (notices.length <= 1) {
        alert('ត្រូវរក្សាទុកយ៉ាងហោចណាស់ ១ សេចក្ដីជូនដំណឹង!');
        return;
      }
      if (!window.confirm('តើបងពិតជាចង់លុបសេចក្ដីជូនដំណឹងនេះមែនទេ?')) return;
      const next = notices.filter((n) => n.id !== target.id);
      commitState(next, invitations, 'បានលុបសេចក្ដីជូនដំណឹង');
      if (selectedNoticeId === target.id || !next.some((n) => n.id === selectedNoticeId)) {
        setSelectedNoticeId(next[0].id);
      }
      if (editorDraft?.form?.id === target.id) closeEditMode(true);
    } else {
      const target = targetItem || activeInv;
      if (invitations.length <= 1) {
        alert('ត្រូវរក្សាទុកយ៉ាងហោចណាស់ ១ លិខិតនិមន្ត/អញ្ជើញ!');
        return;
      }
      if (!window.confirm('តើបងពិតជាចង់លុបលិខិតនេះមែនទេ?')) return;
      const next = invitations.filter((i) => i.id !== target.id);
      commitState(notices, next, 'បានលុបលិខិតនិមន្ត/អញ្ជើញ');
      if (selectedInvId === target.id || !next.some((i) => i.id === selectedInvId)) {
        setSelectedInvId(next[0].id);
      }
      if (editorDraft?.form?.id === target.id) closeEditMode(true);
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
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      await exportElementToPdf(el, `${activeFileBase}.pdf`, { isMobile });
    } catch (err) {
      alert(err?.message || 'មិនអាចបង្កើតឯកសារ PDF បានទេ!');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownloadWord = async () => {
    if (subTab === 'notice') {
      const isConstitution = liveNotice.variant === 'constitution';
      const rawAddress = String(liveNotice.footerAddress || '').replace(/^អាសយដ្ឋាន[៖ៈ]?\s*/, '').trim();
      const bullets = Array.isArray(liveNotice.bulletLines) ? liveNotice.bulletLines.filter(Boolean) : [];
      await exportGenericAdminDocToWord({
        fileName: `${activeFileBase}.docx`,
        orientation: 'portrait',
        headerLayout: 'kingdom_center_org_left',
        kingdomSizePt: isConstitution ? 12 : 16,
        mottoSizePt: isConstitution ? 12 : 14,
        showLogo: !isConstitution && liveNotice.showLogo !== false,
        logoPath: '/logo-red.png',
        logoWidthPx: 56,
        logoHeightPx: 87,
        watermarkLogoPath: !isConstitution && liveNotice.showWatermark !== false ? '/logo-red-watermark.png' : '',
        bodyFont: 'Khmer OS Battambang',
        bodySizePt: 12,
        mobileWysiwyg: isMobile,
        leftHeaderLines: [
          liveNotice.ministryLine,
          liveNotice.schoolLine1,
          liveNotice.schoolLine2,
          `លេខ៖ ${liveNotice.docNo || '..........'} ${liveNotice.docSuffix || 'ព.ប.ហ.ណ'}`
        ].filter(Boolean),
        titleBlocks: [
          {
            text: liveNotice.titleMain,
            sizePt: isConstitution ? 14 : 14.5,
            color: isConstitution ? '000000' : '0070C0',
            underline: isConstitution ? '' : 'single',
            moul: true
          },
          liveNotice.titleSub
            ? {
                text: liveNotice.titleSub,
                sizePt: isConstitution ? 12 : 14.5,
                color: isConstitution ? '000000' : '0070C0',
                underline: isConstitution ? '' : 'single',
                moul: true
              }
            : null,
          {
            text: liveNotice.subject,
            sizePt: Number(liveNotice.subjectSizePt) || (isConstitution ? 13 : 12.2),
            color: isConstitution ? '000000' : '0070C0',
            moul: true
          }
        ].filter(Boolean),
        richParagraphs: [
          liveNotice.reference ? { labelMoul: 'យោង៖ ', text: liveNotice.reference, indent: false, align: 'both' } : null,
          { text: liveNotice.body || '', indent: true, align: 'both' },
          ...bullets.map((b) => ({ text: `• ${b}`, indent: false, leftIndentTwips: 360, align: 'left' })),
          liveNotice.noteLine
            ? { labelMoul: 'បញ្ជាក់ ៖ ', labelUnderline: 'single', text: liveNotice.noteLine, indent: false, align: 'both' }
            : null,
          liveNotice.closing ? { text: liveNotice.closing, indent: true, align: 'both' } : null
        ].filter(Boolean),
        signatures: {
          leftLines: [],
          rightLines: [
            { text: liveNotice.lunarDate, sizePt: 12 },
            { text: liveNotice.solarDate, sizePt: 12 },
            { text: liveNotice.signerTitle, moul: true, sizePt: 12, spaceBefore: 80 },
            liveNotice.showStampAndSignature && (liveNotice.signerName || DEFAULT_SIGNER_NAME)
              ? { text: liveNotice.signerName || DEFAULT_SIGNER_NAME, moul: true, sizePt: 12, color: 'FF0000', spaceBefore: 720 }
              : null
          ].filter(Boolean)
        },
        footerLines: [
          rawAddress ? { text: `អាសយដ្ឋានៈ  ${rawAddress}`, sizePt: 10, color: '000000' } : null,
          liveNotice.footerSocial ? { text: liveNotice.footerSocial, sizePt: 10, color: '0563C1', underline: true } : null
        ].filter(Boolean)
      });
    } else {
      const isAnukon = liveInv.variant === 'anukon';
      const INK = '000000';
      const stripFmt = (s) => String(s || '').replace(/==|\*\*/g, '');
      if (isAnukon) {
        await exportGenericAdminDocToWord({
          fileName: `${activeFileBase}.docx`,
          orientation: 'portrait',
          headerLayout: 'kingdom_center_org_left',
          defaultColor: INK,
          headerColor: INK,
          bodyColor: INK,
          kingdomSizePt: 14,
          mottoSizePt: 13,
          showLogo: liveInv.showLogo !== false,
          logoPath: '/logo-red.png',
          logoWidthPx: 54,
          logoHeightPx: 84,
          bodyFont: 'Khmer OS Siemreap',
          bodySizePt: 12,
          mobileWysiwyg: isMobile,
          leftHeaderLines: [
            liveInv.ministryLine,
            liveInv.schoolLine,
            liveInv.schoolLine2,
            liveInv.docNo
              ? `លេខ ${liveInv.docNo} ${liveInv.docSuffix || 'វ.ខ.វ.'}`
              : `លេខ........................${liveInv.docSuffix || 'វ.ខ.វ.'}`
          ].filter(Boolean),
          titleBlocks: [
            { text: liveInv.titleMain || 'លិខិតនិមន្ត', sizePt: 14, color: INK, moul: true },
            liveInv.inviterLine ? { text: stripFmt(liveInv.inviterLine), sizePt: 13, color: INK, moul: true } : null,
            liveInv.inviterSubLine ? { text: liveInv.inviterSubLine, sizePt: 13, color: INK, moul: true } : null
          ].filter(Boolean),
          richParagraphs: [
            { labelMoul: `${liveInv.salutation || 'សូមនិមន្ត'} ៖ `, text: liveInv.recipientsText || '', sizePt: 12, color: INK, align: 'left' },
            { labelMoul: 'ដើម្បីចូលរួម ៖ ', text: liveInv.purpose || '', sizePt: 12, color: INK, align: 'left' },
            {
              labelMoul: 'កាលបរិច្ឆេទ ៖ ',
              text: [liveInv.dateLine, liveInv.timeLine].filter(Boolean).join('\n'),
              sizePt: 12,
              color: INK,
              align: 'left'
            },
            { labelMoul: 'ទីកន្លែង ៖ ', text: liveInv.location || '', sizePt: 12, color: INK, align: 'left' },
            liveInv.addressLine
              ? { labelMoul: 'អាសយដ្ឋាន ៖ ', text: liveInv.addressLine, sizePt: 12, color: INK, align: 'left' }
              : null
          ].filter(Boolean),
          signatures: {
            leftLines: [],
            rightLines: [
              { text: liveInv.lunarDate, sizePt: 12, color: INK },
              { text: liveInv.solarDate, sizePt: 12, color: INK },
              { text: liveInv.signerTitle, moul: true, sizePt: 12, color: INK, spaceBefore: 80 },
              liveInv.signerName
                ? { text: liveInv.signerName, moul: true, sizePt: 12, color: 'FF0000', spaceBefore: 640 }
                : null
            ].filter(Boolean)
          }
        });
      } else {
        const recipientLines = String(liveInv.recipientsText || '')
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean);
        await exportGenericAdminDocToWord({
          fileName: `${activeFileBase}.docx`,
          orientation: 'portrait',
          headerLayout: 'kingdom_center_org_left',
          defaultColor: INK,
          headerColor: INK,
          bodyColor: INK,
          kingdomSizePt: 12,
          mottoSizePt: 11,
          showLogo: liveInv.showLogo !== false,
          logoPath: '/logo-red.png',
          logoWidthPx: 50,
          logoHeightPx: 78,
          bodyFont: 'Khmer OS Siemreap',
          bodySizePt: 11,
          mobileWysiwyg: isMobile,
          leftHeaderLines: [
            liveInv.ministryLine,
            liveInv.schoolLine,
            liveInv.schoolLine2,
            liveInv.docNo
              ? `លេខ ${liveInv.docNo} ${liveInv.docSuffix || 'ព.ប.ហ.ណ'}`
              : (() => {
                  const raw = String(liveInv.docNoLine || '').trim();
                  if (!raw) return `លេខ...................... ${liveInv.docSuffix || 'ព.ប.ហ.ណ'}`;
                  if (/^លេខ\s*\.{3,15}(\s|$)/.test(raw)) {
                    return raw.replace(/^លេខ\s*\.{3,15}/, 'លេខ......................');
                  }
                  return raw;
                })()
          ].filter(Boolean),
          titleBlocks: [
            {
              text: liveInv.titleMain || 'លិខិតនិមន្ត និងអញ្ជើញ',
              sizePt: 12,
              color: INK,
              underline: 'double',
              moul: true
            },
            liveInv.inviterLine
              ? {
                  text: stripFmt(liveInv.inviterLine),
                  sizePt: 12,
                  color: INK,
                  underline: liveInv.underlineInviter ? 'double' : '',
                  moul: true
                }
              : null,
            {
              text: liveInv.salutation,
              sizePt: 12,
              color: INK,
              underline: 'double',
              moul: true,
              spaceBefore: 160
            }
          ].filter(Boolean),
          richParagraphs: [
            ...recipientLines.map((line) => ({
              text: line,
              moul: true,
              sizePt: 11,
              color: INK,
              indent: false,
              leftIndentTwips: 360,
              align: 'left'
            })),
            liveInv.subject
              ? { labelMoul: 'កម្មវត្ថុ ៖ ', text: liveInv.subject, sizePt: 11, color: INK, align: 'left' }
              : null,
            { labelMoul: 'ដើម្បី ៖ ', text: liveInv.purpose || '', sizePt: 11, color: INK, align: 'left' },
            {
              labelMoul: 'កាលបរិច្ឆេទ ៖ ',
              text: `${liveInv.dateLine || ''} ${liveInv.timeLine || ''}`.trim(),
              sizePt: 11,
              color: INK,
              align: 'left'
            },
            { labelMoul: 'ទីកន្លែងប្រជុំ ៖ ', text: liveInv.location || '', sizePt: 11, color: INK, align: 'left' },
            liveInv.closing
              ? { text: liveInv.closing, sizePt: 11, color: INK, indent: false, align: 'left' }
              : null
          ].filter(Boolean),
          signatures: {
            leftLines: [],
            rightLines: [
              { text: liveInv.lunarDate, sizePt: 11, color: INK },
              { text: liveInv.solarDate, sizePt: 11, color: INK },
              { text: liveInv.signerTitle, moul: true, sizePt: 11, color: INK, spaceBefore: 80 },
              liveInv.signerName
                ? {
                    text: liveInv.signerName,
                    moul: true,
                    sizePt: 12,
                    color: 'FF0000',
                    spaceBefore: 640
                  }
                : null
            ].filter(Boolean)
          }
        });
      }
    }
  };

  const showMobileCards = isMobile && !mobilePreviewA4;
  const fmtNum = (n) => (useKhmerNumerals ? toKhmerDigits(n) : String(n));
  const currentShowStamp = subTab === 'notice' ? Boolean(liveNotice?.showStampAndSignature) : Boolean(liveInv?.showStampAndSignature);

  useRegisterMobileSubTabs('notice_invitation', isMobile, {
    activeId: subTab,
    tabs: [
      {
        id: 'notice',
        label: 'សេចក្ដីប្រគេន-ជូនដំណឹង',
        icon: Bell,
        iconColor: '#7c3aed',
        iconBg: '#ede9fe',
        activeGrad: 'linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%)',
        activeBg: '#f5f3ff',
        activeBorder: '#c4b5fd',
        glow: 'rgba(124, 58, 237, 0.3)',
        badge: fmtNum(notices.length)
      },
      {
        id: 'invitation',
        label: 'លិខិតនិមន្ត / អញ្ជើញ',
        icon: Mail,
        iconColor: '#4f46e5',
        iconBg: '#e0e7ff',
        activeGrad: 'linear-gradient(135deg, #6366f1 0%, #4338ca 100%)',
        activeBg: '#eef2ff',
        activeBorder: '#a5b4fc',
        glow: 'rgba(79, 70, 229, 0.3)',
        badge: fmtNum(invitations.length)
      }
    ],
    onSelect: (tabId) => {
      setSubTab(tabId);
      closeEditMode(true);
    }
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: isMobile ? 10 : 14 }}>
      {/* Top Toolbar */}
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
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 10,
              paddingBottom: 10,
              marginBottom: 10,
              borderBottom: '1px solid #e2e8f0'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 11,
                  background: 'linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%)',
                  color: '#ffffff',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}
              >
                <Mail size={19} />
              </div>
              <div style={{ minWidth: 0 }}>
                <h2 style={{ margin: 0, fontSize: 15.5, fontWeight: 800, color: '#0f172a', lineHeight: 1.3 }}>
                  ជូនដំណឹង/លិខិតនិមន្តអញ្ជើញ
                </h2>
                <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 2 }}>
                  ជូនដំណឹង ({fmtNum(notices.length)}) • និមន្ត/អញ្ជើញ ({fmtNum(invitations.length)})
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Row 1: 2 Full-Width Segmented Mode Tabs (PC only; Mobile uses fixed Bottom Navigation Bar) */}
        {!isMobile && (
        <div
          role="tablist"
          aria-label="ប្រភេទលិខិត"
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: isMobile ? 8 : 10,
            paddingBottom: 12,
            borderBottom: '1px solid #e2e8f0'
          }}
        >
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
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setSubTab(tab.id);
                  closeEditMode(true);
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  height: isMobile ? 36 : 40,
                  padding: isMobile ? '0 8px' : '0 16px',
                  borderRadius: 11,
                  border: `1.5px solid ${active ? '#6d28d9' : '#cbd5e1'}`,
                  background: active ? 'linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%)' : '#f8fafc',
                  color: active ? '#ffffff' : '#1e293b',
                  fontSize: isMobile ? 12.2 : 13.8,
                  fontWeight: 800,
                  fontFamily: 'inherit',
                  whiteSpace: 'nowrap',
                  cursor: 'pointer',
                  boxShadow: active ? '0 3px 9px rgba(124, 58, 237, 0.26)' : 'none'
                }}
              >
                <Icon size={15} style={{ flexShrink: 0 }} />
                <span>{tab.label}</span>
                <span style={{ fontSize: 11, padding: '1px 7px', borderRadius: 999, background: active ? 'rgba(255,255,255,0.22)' : '#e2e8f0' }}>
                  {fmtNum(tab.count)}
                </span>
              </button>
            );
          })}
        </div>
        )}

        {/* Row 2 (Centered): Clean Stamp Toggle + Actions + Joined Export Pill Strip (Archive list moved to Right Bookmark Ribbon) */}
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
            <div style={{ display: 'flex', alignItems: 'center', gap: isMobile ? 4 : 6, flexWrap: isMobile ? 'nowrap' : 'wrap', justifyContent: 'center', flexShrink: 0 }}>
              <button
                type="button"
                onClick={handleQuickToggleStamp}
                title={currentShowStamp ? 'ត្រា៖ បើក (ចុចដើម្បីបិទ)' : 'ត្រា៖ បិទ (ចុចដើម្បីបើក)'}
                aria-label={currentShowStamp ? 'ត្រា៖ បើក' : 'ត្រា៖ បិទ'}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 5,
                  background: currentShowStamp ? '#dc2626' : '#fef2f2',
                  border: `1px solid ${currentShowStamp ? '#b91c1c' : '#fecaca'}`,
                  color: currentShowStamp ? '#ffffff' : '#b91c1c',
                  width: isMobile ? 34 : undefined,
                  height: isMobile ? 34 : undefined,
                  padding: isMobile ? 0 : '7px 11px',
                  borderRadius: 8,
                  fontSize: 12.2,
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  cursor: 'pointer',
                  flexShrink: 0
                }}
              >
                <Stamp size={isMobile ? 15 : 14} />
                {!isMobile && <span>{currentShowStamp ? 'ត្រា៖ បើក' : 'ត្រា៖ បិទ'}</span>}
              </button>
              <button
                type="button"
                onClick={() => (isEditing ? closeEditMode(false) : openEditor(false))}
                title={isEditing ? 'បិទ Edit Mode' : 'កែខ្លឹមសារ'}
                aria-label={isEditing ? 'បិទ Edit Mode' : 'កែខ្លឹមសារ'}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 5,
                  background: isEditing ? '#0f172a' : '#7c3aed',
                  border: 'none',
                  color: '#ffffff',
                  width: isMobile ? 34 : undefined,
                  height: isMobile ? 34 : undefined,
                  padding: isMobile ? 0 : '8px 13px',
                  borderRadius: 8,
                  fontSize: 12.5,
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  cursor: 'pointer',
                  flexShrink: 0
                }}
              >
                <Edit3 size={isMobile ? 15 : 14} />
                {!isMobile && <span>{isEditing ? 'បិទ Edit Mode' : 'កែខ្លឹមសារ'}</span>}
              </button>
            </div>
          )}

          <JoinedExportBar
            isMobile={isMobile}
            compactMobileRow={isMobile}
            canExportOffice={canExportOffice}
            canDownloadPdf={canDownloadPdf}
            onDownloadWord={handleDownloadWord}
            onDownloadPdf={handleDownloadPdf}
            onPrint={onPrint}
            isExportingPdf={isExportingPdf}
            reportTitle={subTab === 'notice' ? (activeNotice.subject || 'សេចក្ដីជូនដំណឹង') : (activeInv.titleMain || 'លិខិតនិមន្ត-អញ្ជើញ')}
          />
        </div>
      </div>

      {/* Edit Mode Bar + Docked Section Drawer */}
      {canEdit && isEditing && !isExportingPdf && (
        <>
          <ReportEditModeBar
            sections={activeSections}
            activeSectionId={activeEditSection}
            onSelectSection={selectEditSection}
            onCloseEditMode={(silent = false) => closeEditMode(silent)}
            isMobile={isMobile}
            savedToastText={toastMsg}
            theme="amber"
            supportsReorder={false}
            headerHeight={headerHeight}
            pcLayoutStyle={pcDockedLayout.isDocked ? pcDockedLayout.boxStyle : null}
            compact={pcDockedLayout.isDocked}
          />
          <ReportSectionDrawer
            isOpen={isDrawerOpen}
            isMobile={isMobile}
            sections={activeSections}
            activeSectionId={activeEditSection}
            onSelectSection={selectEditSection}
            onSave={handleSaveEditor}
            onCancel={() => {
              if (hasUnsaved && !window.confirm('បោះបង់ការកែប្រែដែលមិនទាន់រក្សាទុក?')) return;
              if (editorDraft?.isNew) {
                closeEditMode(true);
              } else {
                const base = subTab === 'notice' ? { ...activeNotice } : { ...activeInv };
                setEditorDraft({ type: subTab, isNew: false, form: base });
                setDraftBaselineJson(JSON.stringify(base));
                setActiveEditSection(null);
              }
            }}
            theme="amber"
            headerHeight={headerHeight}
            drawerWidthPx={pcDockedLayout.isDocked ? pcDockedLayout.drawerWidth : null}
            hasUnsavedChanges={hasUnsaved}
          >
            {editorDraft?.type === 'notice' && activeEditSection === 'header' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div>
                  <label style={labelStyle}>ទម្រង់លិខិត</label>
                  <MobileCustomSelect
                    value={editorDraft.form.variant || 'standard'}
                    onChange={(e) => {
                      const nextVar = e.target.value;
                      setEditorDraft((p) => ({
                        ...p,
                        form: {
                          ...p.form,
                          variant: nextVar,
                          showLogo: nextVar === 'standard',
                          showWatermark: nextVar === 'standard'
                        }
                      }));
                    }}
                    style={inputStyle}
                  >
                    <option value="standard">ទម្រង់ផ្លូវការសាលា (មាន Logo ក្រហម & Watermark ២ ស្រទាប់)</option>
                    <option value="constitution">ទម្រង់លិខិតជូនដំណឹងធម្មតា (មានឈ្មោះមន្ទីរ គ្មាន Logo/BG)</option>
                  </MobileCustomSelect>
                </div>
                {editorDraft.form.variant === 'constitution' && (
                  <div>
                    <label style={labelStyle}>មន្ទីរ / ស្ថាប័ន (បន្ទាត់ខាងលើ)</label>
                    <input type="text" value={editorDraft.form.ministryLine || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, ministryLine: e.target.value } }))} style={inputStyle} />
                  </div>
                )}
                <div>
                  <label style={labelStyle}>ឈ្មោះសាលា (បន្ទាត់ទី ១)</label>
                  <input type="text" value={editorDraft.form.schoolLine1 || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, schoolLine1: e.target.value } }))} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>ទីតាំង (បន្ទាត់ទី ២)</label>
                  <input type="text" value={editorDraft.form.schoolLine2 || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, schoolLine2: e.target.value } }))} style={inputStyle} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div>
                    <label style={labelStyle}>លេខលិខិត</label>
                    <input type="text" placeholder="ឧ. ០១៦/២៦ (ទុកទទេ = ចេញចំណុច....)" value={editorDraft.form.docNo || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, docNo: e.target.value } }))} style={inputStyle} />
                  </div>
                  <div>
                    <label style={labelStyle}>អក្សរកាត់ស្ថាប័ន</label>
                    <input type="text" value={editorDraft.form.docSuffix || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, docSuffix: e.target.value } }))} style={inputStyle} />
                  </div>
                </div>
                {editorDraft.form.variant !== 'constitution' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={editorDraft.form.showLogo !== false}
                        onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, showLogo: e.target.checked } }))}
                      />
                      បង្ហាញ Logo សាលាក្រហម
                    </label>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={editorDraft.form.showWatermark !== false}
                        onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, showWatermark: e.target.checked } }))}
                      />
                      បង្ហាញ Logo BG & Watermark សាលា (ជាប់ទាំងពេល Print/PDF)
                    </label>
                  </div>
                )}
              </div>
            )}
            {editorDraft?.type === 'notice' && activeEditSection === 'title' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div>
                  <label style={labelStyle}>ចំណងជើងធំ</label>
                  <input type="text" value={editorDraft.form.titleMain || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, titleMain: e.target.value } }))} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>បន្ទាត់ទី ២ (ស្ដីពីៈ)</label>
                  <input type="text" value={editorDraft.form.titleSub || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, titleSub: e.target.value } }))} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>ប្រធានបទ</label>
                  <input type="text" placeholder="វាយប្រធានបទសេចក្ដីជូនដំណឹង..." value={editorDraft.form.subject || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, subject: e.target.value } }))} style={inputStyle} />
                </div>
              </div>
            )}
            {editorDraft?.type === 'notice' && activeEditSection === 'reference' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
                <label style={labelStyle}>យោង៖</label>
                <KhmerRichTextarea
                  rows={5}
                  value={editorDraft.form.reference || ''}
                  onChange={(val) => setEditorDraft((p) => ({ ...p, form: { ...p.form, reference: val } }))}
                />
              </div>
            )}
            {editorDraft?.type === 'notice' && activeEditSection === 'body' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, flex: 1 }}>
                <div>
                  <label style={labelStyle}>ខ្លឹមសារសេចក្ដីប្រគេន-ជូនដំណឹង</label>
                  <KhmerRichTextarea
                    rows={8}
                    value={editorDraft.form.body || ''}
                    onChange={(val) => setEditorDraft((p) => ({ ...p, form: { ...p.form, body: val } }))}
                  />
                </div>
                <div>
                  <label style={labelStyle}>ចំណុចបញ្ជីបន្ថែម (១ បន្ទាត់ = ១ ចំណុច ទុកទទេបើមិនប្រើ)</label>
                  <textarea
                    rows={4}
                    value={Array.isArray(editorDraft.form.bulletLines) ? editorDraft.form.bulletLines.join('\n') : ''}
                    onChange={(e) =>
                      setEditorDraft((p) => ({
                        ...p,
                        form: {
                          ...p.form,
                          bulletLines: e.target.value ? e.target.value.split('\n') : []
                        }
                      }))
                    }
                    style={textareaStyle}
                  />
                </div>
              </div>
            )}
            {editorDraft?.type === 'notice' && activeEditSection === 'note_closing' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div>
                  <label style={labelStyle}>បញ្ជាក់ ៖</label>
                  <KhmerRichTextarea
                    rows={4}
                    value={editorDraft.form.noteLine || ''}
                    onChange={(val) => setEditorDraft((p) => ({ ...p, form: { ...p.form, noteLine: val } }))}
                  />
                </div>
                <div>
                  <label style={labelStyle}>កថាខណ្ឌបញ្ចប់</label>
                  <KhmerRichTextarea
                    rows={3}
                    value={editorDraft.form.closing || ''}
                    onChange={(val) => setEditorDraft((p) => ({ ...p, form: { ...p.form, closing: val } }))}
                  />
                </div>
              </div>
            )}
            {editorDraft?.type === 'notice' && activeEditSection === 'signatures' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '6px 10px',
                    borderRadius: 8,
                    background: editorDraft.form.autoLiveDate === true ? '#ecfdf5' : '#fffbeb',
                    border: `1px solid ${editorDraft.form.autoLiveDate === true ? '#86efac' : '#fcd34d'}`,
                    fontSize: 12
                  }}
                >
                  <span style={{ color: editorDraft.form.autoLiveDate === true ? '#065f46' : '#92400e', fontWeight: 700 }}>
                    {editorDraft.form.autoLiveDate === true ? '✅ Auto តាមថ្ងៃនេះ (ចន្ទគតិ + សុរិយគតិ)' : '✏️ កាលបរិច្ឆេទកំណត់ដោយដៃ'}
                  </span>
                  {editorDraft.form.autoLiveDate !== true && (
                    <button
                      type="button"
                      onClick={() =>
                        setEditorDraft((p) => ({
                          ...p,
                          form: {
                            ...p.form,
                            autoLiveDate: true,
                            lunarDate: liveTodayNotice.lunarDateText,
                            solarDate: liveTodayNotice.solarDateWat
                          }
                        }))
                      }
                      style={{
                        border: '1px solid #059669',
                        background: '#ffffff',
                        color: '#047857',
                        borderRadius: 6,
                        padding: '3px 8px',
                        fontSize: 11.5,
                        fontWeight: 700,
                        cursor: 'pointer',
                        fontFamily: 'inherit',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      🔄 Auto ថ្ងៃនេះ
                    </button>
                  )}
                </div>
                <div>
                  <label style={labelStyle}>ថ្ងៃចន្ទគតិ</label>
                  <input type="text" value={editorDraft.form.lunarDate || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, autoLiveDate: false, lunarDate: e.target.value } }))} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>ថ្ងៃសុរិយគតិ</label>
                  <input type="text" value={editorDraft.form.solarDate || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, autoLiveDate: false, solarDate: e.target.value } }))} style={inputStyle} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div>
                    <label style={labelStyle}>តួនាទីហត្ថលេខា</label>
                    <input type="text" value={editorDraft.form.signerTitle || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, signerTitle: e.target.value } }))} style={inputStyle} />
                  </div>
                  <div>
                    <label style={labelStyle}>ព្រះនាម/ឈ្មោះអ្នកចុះហត្ថលេខា</label>
                    <input type="text" value={editorDraft.form.signerName || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, signerName: e.target.value } }))} style={inputStyle} />
                  </div>
                </div>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={Boolean(editorDraft.form.showStampAndSignature)}
                    onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, showStampAndSignature: e.target.checked } }))}
                  />
                  បង្ហាញត្រាប្រថាប់ក្រហម និងហត្ថលេខាផ្លូវការ
                </label>
                <div>
                  <label style={labelStyle}>អាសយដ្ឋានជើងទំព័រ</label>
                  <input type="text" value={editorDraft.form.footerAddress || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, footerAddress: e.target.value } }))} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>តំណភ្ជាប់ Facebook / ទំនាក់ទំនង</label>
                  <input type="text" value={editorDraft.form.footerSocial || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, footerSocial: e.target.value } }))} style={inputStyle} />
                </div>
              </div>
            )}

            {editorDraft?.type === 'invitation' && activeEditSection === 'header' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div>
                  <label style={labelStyle}>ទម្រង់លិខិតនិមន្ត</label>
                  <MobileCustomSelect
                    value={editorDraft.form.variant || 'school'}
                    onChange={(e) => {
                      const nextVar = e.target.value;
                      setEditorDraft((p) => ({
                        ...p,
                        form: {
                          ...p.form,
                          variant: nextVar,
                          logoType: 'school',
                          ...(p.form.autoLiveDate === true
                            ? {
                                lunarDate:
                                  nextVar === 'anukon'
                                    ? liveTodayAnukonInv.lunarDateText
                                    : liveTodaySchoolInv.lunarDateText,
                                solarDate:
                                  nextVar === 'anukon'
                                    ? liveTodayAnukonInv.solarDateWat
                                    : liveTodaySchoolInv.solarDatePlace
                              }
                            : {})
                        }
                      }));
                    }}
                    style={inputStyle}
                  >
                    <option value="school">ទម្រង់លិខិតនិមន្ត និងអញ្ជើញ (សាលា — Logo សាលាក្រហម)</option>
                    <option value="anukon">ទម្រង់លិខិតនិមន្តព្រះអនុគណ (វត្តខេមវ័ន — Logo សាលាក្រហម)</option>
                  </MobileCustomSelect>
                </div>
                <div>
                  <label style={labelStyle}>មន្ទីរ / សាលាអនុគណ (បន្ទាត់ទី ១)</label>
                  <input type="text" value={editorDraft.form.ministryLine || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, ministryLine: e.target.value } }))} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>ឈ្មោះសាលា / វត្ត (បន្ទាត់ទី ២)</label>
                  <input type="text" value={editorDraft.form.schoolLine || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, schoolLine: e.target.value } }))} style={inputStyle} />
                </div>
                {editorDraft.form.variant !== 'anukon' && (
                  <div>
                    <label style={labelStyle}>ទីតាំង / ក្រុង (បន្ទាត់ទី ៣)</label>
                    <input type="text" placeholder="ឧ. ក្រុងកំពង់ចាម" value={editorDraft.form.schoolLine2 || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, schoolLine2: e.target.value } }))} style={inputStyle} />
                  </div>
                )}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div>
                    <label style={labelStyle}>លេខលិខិត</label>
                    <input type="text" placeholder="ឧ. ០២១/២៦ (ទុកទទេ = ចេញចំណុច....)" value={editorDraft.form.docNo || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, docNo: e.target.value } }))} style={inputStyle} />
                  </div>
                  <div>
                    <label style={labelStyle}>អក្សរកាត់ស្ថាប័ន</label>
                    <input type="text" value={editorDraft.form.docSuffix || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, docSuffix: e.target.value } }))} style={inputStyle} />
                  </div>
                </div>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={editorDraft.form.showLogo !== false}
                    onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, showLogo: e.target.checked } }))}
                  />
                  បង្ហាញ Logo សាលាក្រហម
                </label>
              </div>
            )}
            {editorDraft?.type === 'invitation' && activeEditSection === 'recipient' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div>
                  <label style={labelStyle}>ចំណងជើងលិខិត</label>
                  <input type="text" value={editorDraft.form.titleMain || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, titleMain: e.target.value } }))} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>អ្នកនិមន្ត / អញ្ជើញ</label>
                  <KhmerRichTextarea
                    rows={2}
                    value={editorDraft.form.inviterLine || ''}
                    onChange={(val) => setEditorDraft((p) => ({ ...p, form: { ...p.form, inviterLine: val } }))}
                  />
                </div>
                {editorDraft.form.variant === 'anukon' ? (
                  <div>
                    <label style={labelStyle}>ទីតាំងក្រោមអ្នកនិមន្ត (ឧ. សង្កាត់សំបួរមាស ក្រុងកំពង់ចាម)</label>
                    <input type="text" value={editorDraft.form.inviterSubLine || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, inviterSubLine: e.target.value } }))} style={inputStyle} />
                  </div>
                ) : (
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={Boolean(editorDraft.form.underlineInviter)}
                      onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, underlineInviter: e.target.checked } }))}
                    />
                    គូសបន្ទាត់ ២ ជាន់ក្រោមជួរអ្នកនិមន្ត (ដូចគំរូ ២០២៦.pdf)
                  </label>
                )}
                <div>
                  <label style={labelStyle}>{editorDraft.form.variant === 'anukon' ? 'ស្លាកជួរទី ១ (សូមនិមន្ត)' : 'ពាក្យគោរព (គូសបន្ទាត់ ២ ជាន់)'}</label>
                  <input type="text" value={editorDraft.form.salutation || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, salutation: e.target.value } }))} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>
                    {editorDraft.form.variant === 'anukon'
                      ? 'ព្រះនាម និងតួនាទីអ្នកទទួលនិមន្ត'
                      : 'បញ្ជីអ្នកទទួលនិមន្ត/អញ្ជើញ (១ បន្ទាត់ = ១ ជួរ)'}
                  </label>
                  {editorDraft.form.variant === 'anukon' ? (
                    <KhmerRichTextarea
                      rows={3}
                      value={editorDraft.form.recipientsText || ''}
                      onChange={(val) => setEditorDraft((p) => ({ ...p, form: { ...p.form, recipientsText: val } }))}
                    />
                  ) : (
                    <textarea
                      rows={4}
                      value={editorDraft.form.recipientsText || ''}
                      onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, recipientsText: e.target.value } }))}
                      style={textareaStyle}
                    />
                  )}
                </div>
              </div>
            )}
            {editorDraft?.type === 'invitation' && activeEditSection === 'content' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div>
                  <label style={labelStyle}>{editorDraft.form.variant === 'anukon' ? 'ដើម្បីចូលរួម ៖' : 'ដើម្បី ៖'}</label>
                  <KhmerRichTextarea
                    rows={4}
                    value={editorDraft.form.purpose || ''}
                    onChange={(val) => setEditorDraft((p) => ({ ...p, form: { ...p.form, purpose: val } }))}
                  />
                </div>
                {editorDraft.form.variant !== 'anukon' && (
                  <>
                    <div>
                      <label style={labelStyle}>កថាខណ្ឌបញ្ចប់</label>
                      <KhmerRichTextarea
                        rows={3}
                        value={editorDraft.form.closing || ''}
                        onChange={(val) => setEditorDraft((p) => ({ ...p, form: { ...p.form, closing: val } }))}
                      />
                    </div>
                    <div>
                      <label style={labelStyle}>កម្មវត្ថុ (ទុកទទេបើមិនប្រើ)</label>
                      <input type="text" value={editorDraft.form.subject || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, subject: e.target.value } }))} style={inputStyle} />
                    </div>
                  </>
                )}
              </div>
            )}
            {editorDraft?.type === 'invitation' && activeEditSection === 'schedule' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div>
                  <label style={labelStyle}>កាលបរិច្ឆេទ ៖</label>
                  <input type="text" value={editorDraft.form.dateLine || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, dateLine: e.target.value } }))} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>{editorDraft.form.variant === 'anukon' ? 'កាលបរិច្ឆេទសុរិយគតិ & វេលាម៉ោង (បន្ទាត់ទី ២)' : 'វេលាម៉ោង'}</label>
                  <input type="text" value={editorDraft.form.timeLine || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, timeLine: e.target.value } }))} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>{editorDraft.form.variant === 'anukon' ? 'ទីកន្លែង ៖' : 'ទីកន្លែងប្រជុំ ៖'}</label>
                  <KhmerRichTextarea
                    rows={2}
                    value={editorDraft.form.location || ''}
                    onChange={(val) => setEditorDraft((p) => ({ ...p, form: { ...p.form, location: val } }))}
                  />
                </div>
                {editorDraft.form.variant === 'anukon' && (
                  <div>
                    <label style={labelStyle}>អាសយដ្ឋាន ៖</label>
                    <KhmerRichTextarea
                      rows={2}
                      value={editorDraft.form.addressLine || ''}
                      onChange={(val) => setEditorDraft((p) => ({ ...p, form: { ...p.form, addressLine: val } }))}
                    />
                  </div>
                )}
              </div>
            )}
            {editorDraft?.type === 'invitation' && activeEditSection === 'signatures' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '6px 10px',
                    borderRadius: 8,
                    background: editorDraft.form.autoLiveDate === true ? '#ecfdf5' : '#fffbeb',
                    border: `1px solid ${editorDraft.form.autoLiveDate === true ? '#86efac' : '#fcd34d'}`,
                    fontSize: 12
                  }}
                >
                  <span style={{ color: editorDraft.form.autoLiveDate === true ? '#065f46' : '#92400e', fontWeight: 700 }}>
                    {editorDraft.form.autoLiveDate === true ? '✅ Auto តាមថ្ងៃនេះ (ចន្ទគតិ + សុរិយគតិ)' : '✏️ កាលបរិច្ឆេទកំណត់ដោយដៃ'}
                  </span>
                  {editorDraft.form.autoLiveDate !== true && (
                    <button
                      type="button"
                      onClick={() =>
                        setEditorDraft((p) => {
                          const isAnukonForm = p.form.variant === 'anukon';
                          const targetDates = isAnukonForm ? liveTodayAnukonInv : liveTodaySchoolInv;
                          return {
                            ...p,
                            form: {
                              ...p.form,
                              autoLiveDate: true,
                              lunarDate: targetDates.lunarDateText,
                              solarDate: isAnukonForm ? targetDates.solarDateWat : targetDates.solarDatePlace
                            }
                          };
                        })
                      }
                      style={{
                        border: '1px solid #059669',
                        background: '#ffffff',
                        color: '#047857',
                        borderRadius: 6,
                        padding: '3px 8px',
                        fontSize: 11.5,
                        fontWeight: 700,
                        cursor: 'pointer',
                        fontFamily: 'inherit',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      🔄 Auto ថ្ងៃនេះ
                    </button>
                  )}
                </div>
                <div>
                  <label style={labelStyle}>ថ្ងៃចន្ទគតិ (ចុះហត្ថលេខា)</label>
                  <input type="text" value={editorDraft.form.lunarDate || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, autoLiveDate: false, lunarDate: e.target.value } }))} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>ថ្ងៃសុរិយគតិ (ចុះហត្ថលេខា)</label>
                  <input type="text" value={editorDraft.form.solarDate || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, autoLiveDate: false, solarDate: e.target.value } }))} style={inputStyle} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div>
                    <label style={labelStyle}>តួនាទីហត្ថលេខា</label>
                    <input type="text" value={editorDraft.form.signerTitle || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, signerTitle: e.target.value } }))} style={inputStyle} />
                  </div>
                  <div>
                    <label style={labelStyle}>ព្រះនាម (ពណ៌ក្រហម)</label>
                    <input type="text" value={editorDraft.form.signerName || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, signerName: e.target.value } }))} style={inputStyle} />
                  </div>
                </div>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={Boolean(editorDraft.form.showStampAndSignature)}
                    onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, showStampAndSignature: e.target.checked } }))}
                  />
                  បង្ហាញត្រាប្រថាប់ក្រហម និងហត្ថលេខាផ្លូវការ
                </label>
              </div>
            )}
          </ReportSectionDrawer>
        </>
      )}

      {/* Mobile Bookmark Strip (Horizontal ribbon tabs above Cards / A4 Preview) */}
      {isMobile && subTab === 'notice' && (
        <RightPaperBookmarkRail
          isMobile
          items={notices}
          activeId={activeNotice?.id || ''}
          onSelect={(id) => {
            closeEditMode(true);
            setSelectedNoticeId(id);
          }}
          onAddNew={canEdit ? () => handleCreateNewSheetFromBookmark() : null}
          onDelete={canEdit ? handleDeleteArchiveItem : null}
          canEdit={canEdit}
          useKhmerNumerals={useKhmerNumerals}
          accent="violet"
          addLabel="+ ក្រដាសថ្មី"
          getLabel={(item) => getShortNoticeBookmarkLabel(item, 'notice')}
        />
      )}
      {isMobile && subTab === 'invitation' && (
        <div className="no-print" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <RightPaperBookmarkRail
            isMobile
            items={schoolInvitations}
            activeId={activeInv?.id || ''}
            onSelect={(id) => {
              closeEditMode(true);
              setSelectedInvId(id);
            }}
            onAddNew={canEdit ? () => handleCreateNewSheetFromBookmark('school') : null}
            onDelete={canEdit && invitations.length > 1 ? handleDeleteArchiveItem : null}
            allowDeleteSingle={invitations.length > 1}
            canEdit={canEdit}
            useKhmerNumerals={useKhmerNumerals}
            accent="sky"
            groupLabel="មន្ទីរ/សាលា"
            addLabel="+ ថ្មី"
            getLabel={(item) => getShortNoticeBookmarkLabel(item, 'invitation')}
          />
          <RightPaperBookmarkRail
            isMobile
            items={anukonInvitations}
            activeId={activeInv?.id || ''}
            onSelect={(id) => {
              closeEditMode(true);
              setSelectedInvId(id);
            }}
            onAddNew={canEdit ? () => handleCreateNewSheetFromBookmark('anukon') : null}
            onDelete={canEdit && invitations.length > 1 ? handleDeleteArchiveItem : null}
            allowDeleteSingle={invitations.length > 1}
            canEdit={canEdit}
            useKhmerNumerals={useKhmerNumerals}
            accent="violet"
            groupLabel="វត្ត/ព្រះអនុគណ"
            addLabel="+ ថ្មី"
            getLabel={(item) => getShortNoticeBookmarkLabel(item, 'invitation')}
          />
        </div>
      )}

      {/* Main Preview */}
      {showMobileCards ? (
        <>
          <div
            className="no-print"
            style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 14, padding: 14, display: 'flex', flexDirection: 'column', gap: 9, marginBottom: isMobile && isDrawerOpen ? '52vh' : 0 }}
          >
            {subTab === 'notice' ? (
              <>
                <ReportEditableZone editMode={canEdit && isEditing} canEdit={canEdit} sectionId="title" label="ចំណងជើង" activeSectionId={activeEditSection} onSelectSection={selectEditSection} isMobile>
                  <div style={{ fontFamily: MOUL_FONT, fontSize: 15, color: liveNotice.variant === 'constitution' ? '#0f172a' : '#0070C0', textAlign: 'center', textDecoration: liveNotice.variant === 'constitution' ? 'none' : 'underline' }}>
                    {liveNotice.titleMain}
                  </div>
                  <div style={{ fontSize: 13.5, fontWeight: 800, color: liveNotice.variant === 'constitution' ? '#0f172a' : '#0070C0', textAlign: 'center', marginTop: 2 }}>
                    {liveNotice.subject}
                  </div>
                </ReportEditableZone>
                {liveNotice.reference && (
                  <ReportEditableZone editMode={canEdit && isEditing} canEdit={canEdit} sectionId="reference" label="យោង" activeSectionId={activeEditSection} onSelectSection={selectEditSection} isMobile>
                    <div style={{ fontSize: 12.5, color: '#475569', background: '#f8fafc', padding: 9, borderRadius: 9 }}>
                      <strong>យោង៖</strong> <KhmerInlineFormatted text={liveNotice.reference} />
                    </div>
                  </ReportEditableZone>
                )}
                <ReportEditableZone editMode={canEdit && isEditing} canEdit={canEdit} sectionId="body" label="ខ្លឹមសារ" activeSectionId={activeEditSection} onSelectSection={selectEditSection} isMobile>
                  <div style={{ fontSize: 13.4, color: '#1e293b', lineHeight: 1.75 }}>
                    <KhmerInlineFormatted text={liveNotice.body} />
                  </div>
                  {Array.isArray(liveNotice.bulletLines) && liveNotice.bulletLines.length > 0 && (
                    <ul style={{ margin: '6px 0 0 18px', fontSize: 13, color: '#1e293b', lineHeight: 1.7 }}>
                      {liveNotice.bulletLines.filter(Boolean).map((b, i) => (
                        <li key={i}><KhmerInlineFormatted text={b} /></li>
                      ))}
                    </ul>
                  )}
                </ReportEditableZone>
                {liveNotice.noteLine && (
                  <ReportEditableZone editMode={canEdit && isEditing} canEdit={canEdit} sectionId="note_closing" label="បញ្ជាក់ & បញ្ចប់" activeSectionId={activeEditSection} onSelectSection={selectEditSection} isMobile>
                    <div style={{ fontSize: 12.8, color: '#0f172a', background: '#fffbeb', border: '1px solid #fde68a', padding: 9, borderRadius: 9 }}>
                      <strong>បញ្ជាក់ ៖</strong> <KhmerInlineFormatted text={liveNotice.noteLine} />
                    </div>
                  </ReportEditableZone>
                )}
                <ReportEditableZone editMode={canEdit && isEditing} canEdit={canEdit} sectionId="signatures" label="ហត្ថលេខា" activeSectionId={activeEditSection} onSelectSection={selectEditSection} isMobile>
                  <div style={{ fontSize: 12, color: '#64748b', textAlign: 'right' }}>
                    {liveNotice.lunarDate}<br />{liveNotice.solarDate} • <strong>{liveNotice.signerTitle}</strong>
                    {liveNotice.showStampAndSignature && (liveNotice.signerName || DEFAULT_SIGNER_NAME) && (
                      <div style={{ color: '#dc2626', fontWeight: 700, marginTop: 2 }}>
                        {liveNotice.signerName || DEFAULT_SIGNER_NAME}
                      </div>
                    )}
                  </div>
                </ReportEditableZone>
              </>
            ) : (
              <>
                <ReportEditableZone editMode={canEdit && isEditing} canEdit={canEdit} sectionId="recipient" label="ចំណងជើង & អ្នកទទួល" activeSectionId={activeEditSection} onSelectSection={selectEditSection} isMobile>
                  <div style={{ fontFamily: MOUL_FONT, fontSize: 15, color: '#0f172a', textAlign: 'center', textDecoration: liveInv.variant === 'anukon' ? 'none' : 'underline' }}>
                    {liveInv.titleMain}
                  </div>
                  {liveInv.inviterLine && (
                    <div
                      style={{
                        fontFamily: liveInv.variant === 'anukon' ? MOUL_FONT : 'inherit',
                        fontSize: 13,
                        color: '#0f172a',
                        textAlign: 'center',
                        marginTop: 3
                      }}
                    >
                      <KhmerInlineFormatted text={liveInv.inviterLine} moulFontFamily={MOUL_FONT} />
                    </div>
                  )}
                  {liveInv.variant === 'anukon' && liveInv.inviterSubLine && (
                    <div style={{ fontFamily: MOUL_FONT, fontSize: 12.5, color: '#334155', textAlign: 'center', marginTop: 2 }}>
                      {liveInv.inviterSubLine}
                    </div>
                  )}
                  {liveInv.variant !== 'anukon' && (
                    <div style={{ fontFamily: MOUL_FONT, fontSize: 13.5, color: '#0f172a', textAlign: 'center', marginTop: 5 }}>
                      {liveInv.salutation}
                    </div>
                  )}
                  <div style={{ fontSize: 13, color: '#0f172a', marginTop: 6, lineHeight: 1.75 }}>
                    {liveInv.variant === 'anukon' && <strong>{liveInv.salutation || 'សូមនិមន្ត'} ៖ </strong>}
                    <KhmerInlineFormatted text={liveInv.recipientsText} moulFontFamily={MOUL_FONT} />
                  </div>
                </ReportEditableZone>
                <ReportEditableZone editMode={canEdit && isEditing} canEdit={canEdit} sectionId="content" label="ដើម្បី & បញ្ចប់" activeSectionId={activeEditSection} onSelectSection={selectEditSection} isMobile>
                  <div style={{ fontSize: 13.2, color: '#0f172a', lineHeight: 1.8 }}>
                    {liveInv.subject && <div><strong>កម្មវត្ថុ៖</strong> <KhmerInlineFormatted text={liveInv.subject} moulFontFamily={MOUL_FONT} /></div>}
                    <div>
                      <strong>{liveInv.variant === 'anukon' ? 'ដើម្បីចូលរួម ៖' : 'ដើម្បី ៖'}</strong>{' '}
                      <KhmerInlineFormatted text={liveInv.purpose} moulFontFamily={MOUL_FONT} />
                    </div>
                  </div>
                </ReportEditableZone>
                <ReportEditableZone editMode={canEdit && isEditing} canEdit={canEdit} sectionId="schedule" label="កាលបរិច្ឆេទ & ទីកន្លែង" activeSectionId={activeEditSection} onSelectSection={selectEditSection} isMobile>
                  <div style={{ fontSize: 13.2, color: '#0f172a', lineHeight: 1.8 }}>
                    <div><strong>កាលបរិច្ឆេទ ៖</strong> {liveInv.dateLine} {liveInv.timeLine}</div>
                    <div>
                      <strong>{liveInv.variant === 'anukon' ? 'ទីកន្លែង ៖' : 'ទីកន្លែងប្រជុំ ៖'}</strong>{' '}
                      <KhmerInlineFormatted text={liveInv.location} moulFontFamily={MOUL_FONT} />
                    </div>
                    {liveInv.variant === 'anukon' && liveInv.addressLine && (
                      <div><strong>អាសយដ្ឋាន ៖</strong> <KhmerInlineFormatted text={liveInv.addressLine} moulFontFamily={MOUL_FONT} /></div>
                    )}
                    {liveInv.closing && <div style={{ marginTop: 4 }}><KhmerInlineFormatted text={liveInv.closing} moulFontFamily={MOUL_FONT} /></div>}
                  </div>
                </ReportEditableZone>
                <ReportEditableZone editMode={canEdit && isEditing} canEdit={canEdit} sectionId="signatures" label="ហត្ថលេខា & ត្រា" activeSectionId={activeEditSection} onSelectSection={selectEditSection} isMobile>
                  <div style={{ fontSize: 12, color: '#334155', textAlign: 'right' }}>
                    {liveInv.lunarDate}<br />{liveInv.solarDate} • <strong>{liveInv.signerTitle}</strong>
                    {liveInv.signerName && <div style={{ color: '#dc2626', fontWeight: 700 }}>{liveInv.signerName}</div>}
                  </div>
                </ReportEditableZone>
              </>
            )}
          </div>

          <div className="offscreen-print-container" aria-hidden="true">
            {subTab === 'notice' ? (
              <OfficialNoticeDocument id="offscreen-notice-document" notice={liveNotice} />
            ) : (
              <OfficialInvitationDocument id="offscreen-invitation-document" inv={liveInv} />
            )}
          </div>
        </>
      ) : (
        <div
          className="admin-report-paper-shift"
          style={{
            paddingBottom: isMobile && isDrawerOpen ? '52vh' : 0,
            ...(pcDockedLayout.isDocked ? pcDockedLayout.boxStyle : {})
          }}
        >
          <A4SheetScaler
            orientation="portrait"
            rightOverlay={
              !isMobile && !isExportingPdf ? (
                subTab === 'notice' ? (
                  <RightPaperBookmarkRail
                    items={notices}
                    activeId={activeNotice?.id || ''}
                    onSelect={(id) => {
                      closeEditMode(true);
                      setSelectedNoticeId(id);
                    }}
                    onAddNew={canEdit ? () => handleCreateNewSheetFromBookmark() : null}
                    onDelete={canEdit ? handleDeleteArchiveItem : null}
                    canEdit={canEdit}
                    isDrawerOpen={isDrawerOpen}
                    useKhmerNumerals={useKhmerNumerals}
                    accent="violet"
                    addLabel="+ ក្រដាសថ្មី"
                    getLabel={(item) => getShortNoticeBookmarkLabel(item, 'notice')}
                  />
                ) : (
                  !isDrawerOpen ? (
                    <div className="no-print right-paper-bookmark-stack" aria-label="បញ្ជីលិខិតនិមន្ត និងអញ្ជើញ">
                      {/* TOP Right Group (Ocean-Blue / Sky): មន្ទីរ / សាលា */}
                      <RightPaperBookmarkRail
                        side="right"
                        embedded
                        items={schoolInvitations}
                        activeId={activeInv?.id || ''}
                        onSelect={(id) => {
                          closeEditMode(true);
                          setSelectedInvId(id);
                        }}
                        onAddNew={canEdit ? () => handleCreateNewSheetFromBookmark('school') : null}
                        onDelete={canEdit && invitations.length > 1 ? handleDeleteArchiveItem : null}
                        allowDeleteSingle={invitations.length > 1}
                        canEdit={canEdit}
                        isDrawerOpen={isDrawerOpen}
                        useKhmerNumerals={useKhmerNumerals}
                        accent="sky"
                        groupLabel="មន្ទីរ / សាលា"
                        addLabel="+ ក្រដាសមន្ទីរ"
                        getLabel={(item) => getShortNoticeBookmarkLabel(item, 'invitation')}
                      />
                      <div className="right-paper-bookmark-stack-divider" aria-hidden="true" />
                      {/* BOTTOM Right Group (Violet): វត្ត / ព្រះអនុគណ */}
                      <RightPaperBookmarkRail
                        side="right"
                        embedded
                        items={anukonInvitations}
                        activeId={activeInv?.id || ''}
                        onSelect={(id) => {
                          closeEditMode(true);
                          setSelectedInvId(id);
                        }}
                        onAddNew={canEdit ? () => handleCreateNewSheetFromBookmark('anukon') : null}
                        onDelete={canEdit && invitations.length > 1 ? handleDeleteArchiveItem : null}
                        allowDeleteSingle={invitations.length > 1}
                        canEdit={canEdit}
                        isDrawerOpen={isDrawerOpen}
                        useKhmerNumerals={useKhmerNumerals}
                        accent="violet"
                        groupLabel="វត្ត / ព្រះអនុគណ"
                        addLabel="+ ក្រដាសវត្ត"
                        getLabel={(item) => getShortNoticeBookmarkLabel(item, 'invitation')}
                      />
                    </div>
                  ) : null
                )
              ) : null
            }
          >
            {subTab === 'notice' ? (
              <OfficialNoticeDocument
                id="printable-notice-document"
                notice={liveNotice}
                editMode={canEdit && isEditing && !isExportingPdf}
                canEdit={canEdit && !isExportingPdf}
                activeEditSection={activeEditSection}
                onSelectEditSection={selectEditSection}
                onChangeStampOffsets={canEdit && !isExportingPdf ? handleChangeStampOffsets : null}
                isMobile={isMobile}
              />
            ) : (
              <OfficialInvitationDocument
                id="printable-invitation-document"
                inv={liveInv}
                editMode={canEdit && isEditing && !isExportingPdf}
                canEdit={canEdit && !isExportingPdf}
                activeEditSection={activeEditSection}
                onSelectEditSection={selectEditSection}
                onChangeStampOffsets={canEdit && !isExportingPdf ? handleChangeStampOffsets : null}
                isMobile={isMobile}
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
