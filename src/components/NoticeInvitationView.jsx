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
import JoinedExportBar from './JoinedExportBar';
import RightPaperBookmarkRail from './RightPaperBookmarkRail';
import ReportSectionDrawer, { ReportEditModeBar } from './ReportSectionDrawer';
import ReportEditableZone from './ReportEditableZone';
import KhmerRichTextarea from './KhmerRichTextarea';
import KhmerInlineFormatted from './KhmerInlineFormatted';
import KhmerJustifiedText from './KhmerJustifiedText';
import { computePcDockedLayout } from '../utils/pcDockedLayout';
import { useDockedEditViewport } from '../utils/useDockedEditViewport';
import { toKhmerDigits } from '../utils/khmerNumerals';
import {
  cleanFillableInput,
  cleanDocNoInput,
  displayFillable,
  getBookmarkItemLabel
} from '../utils/fillableFieldHelpers';
import { exportGenericAdminDocToWord } from '../utils/wordExporter';
import { exportElementToPdf } from '../utils/pdfExporter';

const SIEMREAP_FONT = "'Khmer OS Siemreap', 'Siemreap', 'Battambang', sans-serif";
const BATTAMBANG_FONT = "'Khmer OS Battambang', 'Khmer OS Siemreap', 'Battambang', sans-serif";
const MOUL_FONT = "'Khmer OS Muol Light', 'Khmer OS Moul Light', 'Khmer OS Muol', 'Moul', serif";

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

function getNoticeInvitationStorageKey(year = '2026') {
  const y = String(year || '2026').replace(/[^0-9]/g, '') || '2026';
  return `notice-invitation-${y}`;
}

function buildDefaultNoticeInvitationState(year = '2026') {
  return {
    id: `admin-${getNoticeInvitationStorageKey(year)}`,
    noticeInvitationV1: true,
    noticeInvitationV2: true,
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
        subjectSizePt: 15.5,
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
        showStampAndSignature: false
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
        subjectSizePt: 14,
        reference: '-',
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
        showStampAndSignature: false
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
        subjectSizePt: 14,
        reference: '-',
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
        showStampAndSignature: false
      },
      {
        id: 'notice-4',
        variant: 'standard',
        ministryLine: '',
        schoolLine1: 'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង',
        schoolLine2: 'ក្រុងកំពង់ចាម',
        docNo: '..../២៦',
        docSuffix: 'ព.ប.ហ.ណ',
        titleMain: 'សេចក្ដីប្រគេន-ជូនដំណឹង',
        titleSub: 'ស្ដីពីៈ',
        subject: 'ការឈប់សម្រាកពិធីបុណ្យឯករាជ្យជាតិ ខួបលើកទី៧៣',
        subjectSizePt: 13.5,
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
        showStampAndSignature: false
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
        showStampAndSignature: false
      }
    ],
    invitations: [
      {
        id: 'inv-1',
        ministryLine: 'មន្ទីរធម្មការ និងសាសនា ខេត្តកំពង់ចាម',
        schoolLine: 'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង',
        docNo: '០២១/២៦',
        docSuffix: 'ព.ប.ហ.ណ',
        docNoLine: 'លេខ ០២១/២៦ ព.ប.ហ.ណ',
        titleMain: 'លិខិតនិមន្ត និងអញ្ជើញ',
        inviterLine: 'ព្រះនាយក ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង',
        salutation: 'សូមគោរពនិមន្ត និងអញ្ជើញ',
        recipientsText:
          '- ព្រះមេកុដិ ឬតំណាងមេកុដិគ្រប់កុដិ (អាណាព្យាបាលសមណសិស្ស)\n- លោកគ្រូទទួលបន្ទុកទាំង៤ថ្នាក់',
        subject: '',
        purpose: 'និមន្តនិងអញ្ជើញចូលរួមប្រជុំជាមួយគណៈគ្រប់គ្រងសាលា ស្ដីពីការសិក្សារបស់សមណសិស្ស។',
        dateLine: 'ថ្ងៃព្រហស្បតិ៍ ៦កើត ខែភទ្របទ ឆ្នាំមមី អដ្ឋស័ក ពុទ្ធសករាជ ២៥៧០ ត្រូវនឹងថ្ងៃទី១៧ ខែកញ្ញា ឆ្នាំ២០២៦',
        timeLine: 'វេលាម៉ោង ៤:០០ នាទីល្ងាច។',
        location: 'ទីចាត់ការសាលាពុទ្ធិកបឋមសិក្សាកម្រង ==ហ៊ុន ណេង== ។',
        closing:
          'សូមព្រះមេកុដិ (ដែលជាអាណាព្យាបាលសមណសិស្ស) និងលោកគ្រូបន្ទុកថ្នាក់ និមន្តនិងអញ្ជើញចូលរួមប្រជុំកុំបីអាក់ខាន។',
        lunarDate: 'ថ្ងៃពុធ ៥កើត ខែភទ្របទ ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០',
        solarDate: 'កំពង់ចាម ថ្ងៃទី១៦ ខែកញ្ញា ឆ្នាំ២០២៦',
        signerTitle: 'ព្រះនាយក',
        signerName: DEFAULT_SIGNER_NAME,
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
  if (rawSaved.noticeInvitationV2) {
    return rawSaved.notices;
  }
  const upgraded = rawSaved.notices.map((item) => {
    if (item.id === 'notice-1' && String(item.body || '').includes('១៤-១៦កើត')) {
      return { ...defaults.notices[0], showStampAndSignature: Boolean(item.showStampAndSignature) };
    }
    return {
      variant: 'standard',
      showLogo: true,
      signerName: DEFAULT_SIGNER_NAME,
      bulletLines: [],
      ...item
    };
  });
  const existingIds = new Set(upgraded.map((n) => n.id));
  for (const tpl of defaults.notices) {
    if (!existingIds.has(tpl.id)) {
      upgraded.push(tpl);
    }
  }
  return upgraded;
}

function hydrateInvitationsList(rawSaved, defaults) {
  if (!Array.isArray(rawSaved?.invitations) || rawSaved.invitations.length === 0) {
    return defaults.invitations;
  }
  if (rawSaved.noticeInvitationV2) {
    return rawSaved.invitations;
  }
  return rawSaved.invitations.map((item) => {
    if (
      item.id === 'inv-1' &&
      (String(item.recipient || '').includes('.........') || String(item.salutation || '') === 'សូមថ្វាយបង្គំ')
    ) {
      return { ...defaults.invitations[0] };
    }
    return {
      ...defaults.invitations[0],
      ...item,
      recipientsText: item.recipientsText || (item.recipient ? `- ${item.recipient}` : defaults.invitations[0].recipientsText)
    };
  });
}

function OfficialStampAndSignatureBlock({
  signerTitle,
  signerName = DEFAULT_SIGNER_NAME,
  signerNameColor = '#FF0000',
  titleFontSize = 16,
  showStampAndSignature = false,
  titleColor = '#000000'
}) {
  return (
    <div style={{ position: 'relative', marginTop: 6, minHeight: 108 }}>
      <div
        style={{
          fontFamily: MOUL_FONT,
          fontWeight: 400,
          fontSize: titleFontSize,
          color: titleColor,
          lineHeight: 1.55,
          position: 'relative',
          zIndex: 2
        }}
      >
        {signerTitle}
      </div>

      {showStampAndSignature ? (
        <div
          style={{
            position: 'relative',
            height: 76,
            marginTop: -6,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          <img
            src="/official-stamp.png"
            alt="ត្រាផ្លូវការ"
            style={{
              position: 'absolute',
              left: '20%',
              top: -8,
              width: 112,
              height: 112,
              objectFit: 'contain',
              pointerEvents: 'none',
              zIndex: 1
            }}
          />
          <img
            src="/official-signature.png"
            alt="ហត្ថលេខា"
            style={{
              position: 'relative',
              marginLeft: 26,
              marginTop: 6,
              width: 146,
              height: 68,
              objectFit: 'contain',
              pointerEvents: 'none',
              zIndex: 2
            }}
          />
        </div>
      ) : (
        <div style={{ height: 68 }} />
      )}

      {signerName && (
        <div
          style={{
            fontFamily: MOUL_FONT,
            fontWeight: 400,
            fontSize: 16,
            color: signerNameColor,
            lineHeight: 1.45,
            position: 'relative',
            zIndex: 3
          }}
        >
          {signerName}
        </div>
      )}
    </div>
  );
}

function OfficialNoticeDocument({
  id = 'printable-notice-document',
  notice,
  editMode = false,
  canEdit = false,
  activeEditSection = null,
  onSelectEditSection = null,
  isMobile = false
}) {
  if (!notice) return null;
  const isConstitution = notice.variant === 'constitution';
  const showWatermark = !isConstitution && notice.showWatermark !== false;
  const showLogo = !isConstitution && notice.showLogo !== false;
  const watermarkRows = Array.from({ length: 44 });
  const zoneProps = {
    editMode,
    canEdit,
    activeSectionId: activeEditSection,
    onSelectSection: onSelectEditSection,
    isMobile
  };

  // Exact margins from source .docx (22.86mm top/left, 18mm right, 16mm bottom -> 86px / 68px -> 640px inner width)
  const padTop = isConstitution ? 68 : 56;
  const padLeft = 82;
  const padRight = 68;
  const padBottom = 46;
  const contentWidthPx = 794 - padLeft - padRight; // 644px

  const rawAddress = String(notice.footerAddress || '').replace(/^អាសយដ្ឋាន[៖ៈ]?\s*/, '').trim();
  const hasFooter = Boolean(rawAddress || notice.footerSocial);
  const bullets = Array.isArray(notice.bulletLines) ? notice.bulletLines.filter(Boolean) : [];
  const docNoDisplay = String(notice.docNo || '').trim();
  const titleColor = isConstitution ? '#000000' : '#0070C0';
  const subjectSizePx = Math.round(((Number(notice.subjectSizePt) || (isConstitution ? 13 : 14.5)) * 4) / 3 * 10) / 10;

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
        {/* 2-Layer Official School Watermark matching source .docx 1:1 (visible on Screen, Print & PDF!) */}
        {showWatermark && (
          <>
            {/* Layer 1: Pale-blue #DAEEF3 Muol repeated school name grid across the full page */}
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: '14px 10px',
                overflow: 'hidden',
                pointerEvents: 'none',
                fontFamily: MOUL_FONT,
                fontWeight: 400,
                fontSize: 9.3,
                lineHeight: 2.35,
                color: '#DAEEF3',
                userSelect: 'none',
                zIndex: 0
              }}
            >
              {watermarkRows.map((_, i) => (
                <div key={i} style={{ whiteSpace: 'nowrap' }}>
                  សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង{'\u00A0\u00A0\u00A0'}សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង{'\u00A0\u00A0\u00A0'}សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង{'\u00A0\u00A0\u00A0'}សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង
                </div>
              ))}
            </div>

            {/* Layer 2: Centered large washed-out red emblem (464.6pt ≈ 619×619px in source Word header) */}
            <img
              src="/logo-red-watermark.png"
              alt=""
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: '50%',
                top: '51%',
                transform: 'translate(-50%, -50%)',
                width: 618,
                height: 618,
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
          {/* Authentic Top-Centered Kingdom + Left-Below Red Logo & School Header */}
          <ReportEditableZone {...zoneProps} sectionId="header" label="ក្បាល & លេខលិខិត">
            <div style={{ textAlign: 'center', lineHeight: 1.5, marginBottom: isConstitution ? 8 : 2 }}>
              <div
                style={{
                  fontFamily: MOUL_FONT,
                  fontWeight: 400,
                  fontSize: isConstitution ? 16 : 21.3,
                  color: '#000000'
                }}
              >
                ព្រះរាជាណាចក្រកម្ពុជា
              </div>
              <div
                style={{
                  fontFamily: MOUL_FONT,
                  fontWeight: 400,
                  fontSize: isConstitution ? 16 : 18.7,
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
                marginTop: isConstitution ? -4 : -18,
                marginBottom: isConstitution ? 14 : 10
              }}
            >
              <div style={{ width: isConstitution ? 336 : 330, textAlign: 'center', lineHeight: 1.48 }}>
                {showLogo && (
                  <img
                    src="/logo-red.png"
                    alt="Logo សាលា"
                    style={{
                      width: 96,
                      height: 87,
                      objectFit: 'contain',
                      display: 'block',
                      margin: '0 auto 4px'
                    }}
                  />
                )}
                {notice.ministryLine && (
                  <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14.7, color: '#000000' }}>
                    {notice.ministryLine}
                  </div>
                )}
                <div
                  style={{
                    fontFamily: MOUL_FONT,
                    fontWeight: 400,
                    fontSize: isConstitution ? 14.7 : 16,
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
                      fontSize: isConstitution ? 14.7 : 16,
                      color: '#000000'
                    }}
                  >
                    {notice.schoolLine2}
                  </div>
                )}
                <div
                  style={{
                    fontFamily: BATTAMBANG_FONT,
                    fontSize: isConstitution ? 13.3 : 16,
                    marginTop: 2,
                    color: '#000000',
                    position: 'relative',
                    display: 'inline-block'
                  }}
                >
                  <span>{isConstitution ? 'លេខ៖ ' : 'លេខ : '}</span>
                  <span style={{ position: 'relative', display: 'inline-block', minWidth: 112, textAlign: 'center' }}>
                    <span style={{ letterSpacing: '0.5px', color: '#000000' }}>.....................</span>
                    {docNoDisplay && (
                      <span
                        style={{
                          position: 'absolute',
                          left: 0,
                          right: 0,
                          top: isConstitution ? -2 : -3,
                          fontFamily: isConstitution ? BATTAMBANG_FONT : MOUL_FONT,
                          fontWeight: 400,
                          fontSize: isConstitution ? 15 : 15.2,
                          color: isConstitution ? '#1F497D' : '#0070C0',
                          textAlign: 'center'
                        }}
                      >
                        {docNoDisplay}
                      </span>
                    )}
                  </span>
                  <span>{notice.docSuffix || 'ព.ប.ហ.ណ'}</span>
                </div>
              </div>
            </div>
          </ReportEditableZone>

          {/* Centered Title Block (Blue #0070C0 + Single Underline for Standard; Black for Constitution) */}
          <ReportEditableZone {...zoneProps} sectionId="title" label="ចំណងជើង">
            <div style={{ textAlign: 'center', marginBottom: 14, lineHeight: 1.62 }}>
              <div
                style={{
                  fontFamily: MOUL_FONT,
                  fontWeight: 400,
                  fontSize: isConstitution ? 18.7 : 21.3,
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
                    fontSize: isConstitution ? 16 : 21.3,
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
                  fontFamily: MOUL_FONT,
                  fontWeight: 400,
                  fontSize: subjectSizePx,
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
                  gap: 10,
                  marginBottom: 10,
                  fontFamily: BATTAMBANG_FONT,
                  fontSize: 16,
                  lineHeight: 1.78,
                  color: '#000000',
                  minHeight: editMode ? 26 : undefined
                }}
              >
                <span style={{ fontFamily: MOUL_FONT, fontWeight: 400, whiteSpace: 'nowrap' }}>យោង៖</span>
                <div style={{ flex: 1 }}>
                  <KhmerInlineFormatted text={notice.reference || ''} />
                </div>
              </div>
            </ReportEditableZone>
          )}

          {/* Main Body (True Khmer Word-Level Justified 12pt=16px Battambang with inline Bold & Moul) */}
          <ReportEditableZone {...zoneProps} sectionId="body" label="ខ្លឹមសារ">
            <div style={{ marginBottom: bullets.length > 0 ? 10 : 12 }}>
              <KhmerJustifiedText
                text={notice.body || ''}
                maxWidthPx={contentWidthPx}
                firstLineIndent={48}
                fontSize={16}
                lineHeight={1.82}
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
                      fontSize: 16,
                      lineHeight: 1.78,
                      color: '#000000'
                    }}
                  >
                    <span style={{ flexShrink: 0, fontWeight: 700 }}>•</span>
                    <div style={{ flex: 1 }}>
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
                    fontSize: 16,
                    lineHeight: 1.82,
                    color: '#000000',
                    marginBottom: 12,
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
                <div style={{ marginBottom: 14 }}>
                  <KhmerJustifiedText
                    text={notice.closing}
                    maxWidthPx={contentWidthPx}
                    firstLineIndent={48}
                    fontSize={16}
                    lineHeight={1.82}
                    fontFamily={BATTAMBANG_FONT}
                    moulFontFamily={MOUL_FONT}
                    style={{ color: '#000000' }}
                  />
                </div>
              )}
            </ReportEditableZone>
          )}

          {/* Right Signature Block + Optional Official Stamp & Signature */}
          <ReportEditableZone {...zoneProps} sectionId="signatures" label="ហត្ថលេខា & ជើងទំព័រ">
            <div
              className="signature-block avoid-break"
              style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}
            >
              <div style={{ width: '58%', textAlign: 'center', lineHeight: 1.65 }}>
                <div style={{ fontFamily: BATTAMBANG_FONT, fontSize: 15.5, color: '#000000' }}>
                  {notice.lunarDate}
                </div>
                <div style={{ fontFamily: BATTAMBANG_FONT, fontSize: 15.5, color: '#000000' }}>
                  {notice.solarDate}
                </div>
                <OfficialStampAndSignatureBlock
                  signerTitle={notice.signerTitle}
                  signerName={notice.showStampAndSignature ? (notice.signerName || DEFAULT_SIGNER_NAME) : ''}
                  signerNameColor="#000000"
                  titleFontSize={16}
                  showStampAndSignature={Boolean(notice.showStampAndSignature)}
                />
              </div>
            </div>
          </ReportEditableZone>

          {/* Bottom-Pinned Official School Footer (Matches source Text Box 6 + Straight Connector 7) */}
          {hasFooter && (
            <div
              style={{
                marginTop: 'auto',
                paddingTop: 8,
                marginLeft: -padLeft + 18,
                marginRight: -padRight + 18,
                borderTop: '1px solid #1e293b',
                textAlign: 'center',
                lineHeight: 1.55,
                color: '#000000'
              }}
            >
              {rawAddress && (
                <div style={{ fontFamily: BATTAMBANG_FONT, fontSize: 13.3 }}>
                  <span style={{ fontStyle: 'italic', textDecoration: 'underline', textUnderlineOffset: '2px' }}>
                    អាសយដ្ឋានៈ
                  </span>
                  {'  '}
                  {rawAddress}
                </div>
              )}
              {notice.footerSocial && (
                <div style={{ fontFamily: "'Times New Roman', Times, serif", fontSize: 13.3 }}>
                  {notice.footerSocial}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function OfficialInvitationDocument({
  id = 'printable-invitation-document',
  inv,
  editMode = false,
  canEdit = false,
  activeEditSection = null,
  onSelectEditSection = null,
  isMobile = false
}) {
  if (!inv) return null;
  const NAVY = '#002060';
  const zoneProps = {
    editMode,
    canEdit,
    activeSectionId: activeEditSection,
    onSelectSection: onSelectEditSection,
    isMobile
  };

  const recipientLines = String(inv.recipientsText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const rowStyle = {
    display: 'flex',
    alignItems: 'baseline',
    gap: 12,
    fontFamily: SIEMREAP_FONT,
    fontWeight: 700,
    fontSize: 18.5,
    lineHeight: 1.72,
    color: NAVY,
    marginBottom: 8,
    fontSynthesis: 'weight'
  };
  const labelColStyle = {
    fontFamily: MOUL_FONT,
    fontWeight: 400,
    fontSize: 15.5,
    color: NAVY,
    width: 118,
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
          color: NAVY,
          position: 'relative',
          overflow: 'hidden',
          boxSizing: 'border-box',
          padding: '48px 46px 46px 56px',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 14px 38px rgba(15, 23, 42, 0.18), 0 0 0 1px rgba(0, 0, 0, 0.05)',
          borderRadius: 2
        }}
      >
        {/* Top-Centered Kingdom + Left-Below Red Logo & School Header (100% Navy #002060) */}
        <ReportEditableZone {...zoneProps} sectionId="header" label="ក្បាល & លេខលិខិត">
          <div style={{ textAlign: 'center', lineHeight: 1.5, color: NAVY }}>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 17, color: NAVY }}>
              ព្រះរាជាណាចក្រកម្ពុជា
            </div>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 15, color: NAVY }}>
              ជាតិ{'\u00A0\u00A0'}សាសនា{'\u00A0\u00A0'}ព្រះមហាក្សត្រ
            </div>
            <div style={{ marginTop: 2 }}>
              <KhmerRoyalDivider width={126} height={11} color={NAVY} />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-start', marginTop: -8, marginBottom: 14 }}>
            <div style={{ width: 320, textAlign: 'center', lineHeight: 1.48, color: NAVY }}>
              {inv.showLogo !== false && (
                <img
                  src="/logo-red.png"
                  alt="Logo សាលា"
                  style={{
                    width: 73,
                    height: 66,
                    objectFit: 'contain',
                    display: 'block',
                    margin: '0 auto 4px'
                  }}
                />
              )}
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14.7, color: NAVY }}>
                {inv.ministryLine}
              </div>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14.7, color: NAVY }}>
                {inv.schoolLine}
              </div>
              <div
                style={{
                  fontFamily: SIEMREAP_FONT,
                  fontWeight: 700,
                  fontSize: 14.7,
                  color: NAVY,
                  marginTop: 2,
                  fontSynthesis: 'weight'
                }}
              >
                {inv.docNo ? (
                  <>
                    លេខ <span style={{ fontSize: 18 }}>{inv.docNo}</span> {inv.docSuffix || 'ព.ប.ហ.ណ'}
                  </>
                ) : (
                  inv.docNoLine
                )}
              </div>
            </div>
          </div>
        </ReportEditableZone>

        {/* Double-Underlined Title, Inviter, Double-Underlined Salutation & Recipient List */}
        <ReportEditableZone {...zoneProps} sectionId="recipient" label="ចំណងជើង & អ្នកទទួល">
          <div style={{ textAlign: 'center', marginBottom: 16, lineHeight: 1.62, color: NAVY }}>
            <div>
              <span
                style={{
                  fontFamily: MOUL_FONT,
                  fontWeight: 400,
                  fontSize: 25.5,
                  color: NAVY,
                  borderBottom: `3px double ${NAVY}`,
                  display: 'inline-block',
                  paddingBottom: 2
                }}
              >
                {inv.titleMain || 'លិខិតនិមន្ត និងអញ្ជើញ'}
              </span>
            </div>
            {inv.inviterLine && (
              <div
                style={{
                  fontFamily: MOUL_FONT,
                  fontWeight: 400,
                  fontSize: 22.5,
                  color: NAVY,
                  marginTop: 8
                }}
              >
                {inv.inviterLine}
              </div>
            )}
            <div style={{ marginTop: 8 }}>
              <span
                style={{
                  fontFamily: MOUL_FONT,
                  fontWeight: 400,
                  fontSize: 25,
                  color: NAVY,
                  borderBottom: `3px double ${NAVY}`,
                  display: 'inline-block',
                  paddingBottom: 2
                }}
              >
                {inv.salutation}
              </span>
            </div>
          </div>

          <div
            style={{
              paddingLeft: 32,
              marginBottom: 16,
              display: 'flex',
              flexDirection: 'column',
              gap: 6
            }}
          >
            {recipientLines.map((line, i) => (
              <div
                key={i}
                style={{
                  fontFamily: MOUL_FONT,
                  fontWeight: 400,
                  fontSize: 20.5,
                  lineHeight: 1.62,
                  color: NAVY
                }}
              >
                {line}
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
                <span style={{ flex: 1 }}>
                  <span style={{ fontFamily: MOUL_FONT, fontWeight: 400 }}>៖</span>{' '}
                  <KhmerInlineFormatted text={inv.subject} />
                </span>
              </div>
            )}
            <div style={rowStyle}>
              <span style={labelColStyle}>ដើម្បី</span>
              <span style={{ flex: 1 }}>
                <span style={{ fontFamily: MOUL_FONT, fontWeight: 400 }}>៖</span>{' '}
                <KhmerInlineFormatted text={inv.purpose || ''} />
              </span>
            </div>
          </ReportEditableZone>

          <ReportEditableZone {...zoneProps} sectionId="schedule" label="កាលបរិច្ឆេទ & ទីកន្លែង">
            <div style={rowStyle}>
              <span style={labelColStyle}>កាលបរិច្ឆេទ</span>
              <div style={{ flex: 1 }}>
                <span style={{ fontFamily: MOUL_FONT, fontWeight: 400 }}>៖</span>{' '}
                <span>{inv.dateLine}</span>
                {inv.timeLine && <span> {inv.timeLine}</span>}
              </div>
            </div>
            <div style={rowStyle}>
              <span style={labelColStyle}>ទីកន្លែងប្រជុំ</span>
              <span style={{ flex: 1 }}>
                <span style={{ fontFamily: MOUL_FONT, fontWeight: 400 }}>៖</span>{' '}
                <KhmerInlineFormatted text={inv.location || ''} />
              </span>
            </div>
          </ReportEditableZone>

          {inv.closing && (
            <ReportEditableZone {...zoneProps} sectionId="content" label="ដើម្បី & បញ្ចប់">
              <div
                style={{
                  fontFamily: SIEMREAP_FONT,
                  fontWeight: 700,
                  fontSize: 18.5,
                  lineHeight: 1.72,
                  color: NAVY,
                  marginTop: 8,
                  fontSynthesis: 'weight'
                }}
              >
                <KhmerInlineFormatted text={inv.closing} />
              </div>
            </ReportEditableZone>
          )}
        </div>

        {/* Right Signature Block + Red Signer Name (#FF0000) + Optional Stamp/Signature */}
        <ReportEditableZone {...zoneProps} sectionId="signatures" label="ហត្ថលេខា & ត្រា">
          <div
            className="signature-block avoid-break"
            style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 24 }}
          >
            <div style={{ width: '62%', textAlign: 'center', lineHeight: 1.62, color: NAVY }}>
              <div
                style={{
                  fontFamily: SIEMREAP_FONT,
                  fontWeight: 700,
                  fontSize: 16.5,
                  color: NAVY,
                  fontSynthesis: 'weight'
                }}
              >
                {inv.lunarDate}
              </div>
              <div
                style={{
                  fontFamily: SIEMREAP_FONT,
                  fontWeight: 700,
                  fontSize: 16.5,
                  color: NAVY,
                  fontSynthesis: 'weight'
                }}
              >
                {inv.solarDate}
              </div>
              <OfficialStampAndSignatureBlock
                signerTitle={inv.signerTitle}
                signerName={inv.signerName || DEFAULT_SIGNER_NAME}
                signerNameColor="#FF0000"
                titleFontSize={20}
                titleColor={NAVY}
                showStampAndSignature={Boolean(inv.showStampAndSignature)}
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

  const notices = useMemo(() => hydrateNoticesList(rawSaved, defaults), [rawSaved, defaults]);
  const invitations = useMemo(() => hydrateInvitationsList(rawSaved, defaults), [rawSaved, defaults]);

  const activeNotice = notices.find((n) => n.id === selectedNoticeId) || notices[0];
  const activeInv = invitations.find((i) => i.id === selectedInvId) || invitations[0];

  const commitState = useCallback(
    (nextNotices, nextInvs, msg) => {
      if (typeof onUpdateAdminReport !== 'function') return;
      onUpdateAdminReport(storageKey, {
        ...defaults,
        ...(rawSaved || {}),
        noticeInvitationV2: true,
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
              subject: ''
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
          ? { ...defaults.invitations[0], id: `inv-${Date.now()}`, docNo: '', docNoLine: '' }
          : {
              ...activeInv,
              docNo: cleanDocNoInput(activeInv.docNo),
              docNoLine: cleanDocNoInput(activeInv.docNoLine)
            };
        setEditorDraft({ type: 'invitation', isNew, form: base });
        setDraftBaselineJson(isNew ? '' : JSON.stringify(base));
        setIsEditing(true);
        setActiveEditSection(initialSection || (isNew ? 'recipient' : null));
      }
    },
    [subTab, defaults, activeNotice, activeInv]
  );

  const handleCreateNewSheetFromBookmark = useCallback(() => {
    if (subTab === 'notice') {
      const fresh = {
        ...defaults.notices[0],
        id: `notice-${Date.now()}`,
        docNo: '',
        subject: ''
      };
      const next = [fresh, ...notices];
      commitState(next, invitations, 'បានបង្កើតក្រដាសសេចក្ដីជូនដំណឹងថ្មី');
      setSelectedNoticeId(fresh.id);
      setEditorDraft({ type: 'notice', isNew: false, form: fresh });
      setDraftBaselineJson(JSON.stringify(fresh));
      setIsEditing(true);
      setActiveEditSection(null);
    } else {
      const fresh = {
        ...defaults.invitations[0],
        id: `inv-${Date.now()}`,
        docNo: '',
        docNoLine: ''
      };
      const next = [fresh, ...invitations];
      commitState(notices, next, 'បានបង្កើតក្រដាសលិខិតនិមន្ត/អញ្ជើញថ្មី');
      setSelectedInvId(fresh.id);
      setEditorDraft({ type: 'invitation', isNew: false, form: fresh });
      setDraftBaselineJson(JSON.stringify(fresh));
      setIsEditing(true);
      setActiveEditSection(null);
    }
  }, [subTab, defaults, notices, invitations, commitState]);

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
      await exportElementToPdf(el, `${activeFileBase}.pdf`, { isMobile });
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
        logoWidthPx: 96,
        logoHeightPx: 87,
        watermarkLogoPath: !isConstitution && liveNotice.showWatermark !== false ? '/logo-red-watermark.png' : '',
        bodyFont: 'Khmer OS Battambang',
        bodySizePt: 12,
        mobileWysiwyg: isMobile,
        leftHeaderLines: [
          liveNotice.ministryLine,
          liveNotice.schoolLine1,
          liveNotice.schoolLine2,
          `លេខ៖ ${liveNotice.docNo || '..............'} ${liveNotice.docSuffix || 'ព.ប.ហ.ណ'}`
        ].filter(Boolean),
        titleBlocks: [
          {
            text: liveNotice.titleMain,
            sizePt: isConstitution ? 14 : 16,
            color: isConstitution ? '000000' : '0070C0',
            underline: isConstitution ? '' : 'single',
            moul: true
          },
          liveNotice.titleSub
            ? {
                text: liveNotice.titleSub,
                sizePt: isConstitution ? 12 : 16,
                color: isConstitution ? '000000' : '0070C0',
                underline: isConstitution ? '' : 'single',
                moul: true
              }
            : null,
          {
            text: liveNotice.subject,
            sizePt: Number(liveNotice.subjectSizePt) || (isConstitution ? 13 : 14.5),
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
              ? { text: liveNotice.signerName || DEFAULT_SIGNER_NAME, moul: true, sizePt: 12, spaceBefore: 720 }
              : null
          ].filter(Boolean)
        },
        footerLines: [
          rawAddress ? `អាសយដ្ឋានៈ  ${rawAddress}` : '',
          liveNotice.footerSocial || ''
        ].filter(Boolean)
      });
    } else {
      const NAVY = '002060';
      const recipientLines = String(liveInv.recipientsText || '')
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      await exportGenericAdminDocToWord({
        fileName: `${activeFileBase}.docx`,
        orientation: 'portrait',
        headerLayout: 'kingdom_center_org_left',
        defaultColor: NAVY,
        kingdomSizePt: 13,
        mottoSizePt: 11.5,
        showLogo: liveInv.showLogo !== false,
        logoPath: '/logo-red.png',
        logoWidthPx: 73,
        logoHeightPx: 66,
        bodyFont: 'Khmer OS Siemreap',
        bodySizePt: 14,
        mobileWysiwyg: isMobile,
        leftHeaderLines: [
          liveInv.ministryLine,
          liveInv.schoolLine,
          liveInv.docNo ? `លេខ ${liveInv.docNo} ${liveInv.docSuffix || 'ព.ប.ហ.ណ'}` : liveInv.docNoLine
        ].filter(Boolean),
        titleBlocks: [
          {
            text: liveInv.titleMain || 'លិខិតនិមន្ត និងអញ្ជើញ',
            sizePt: 20,
            color: NAVY,
            underline: 'double',
            moul: true
          },
          liveInv.inviterLine
            ? { text: liveInv.inviterLine, sizePt: 18, color: NAVY, moul: true }
            : null,
          {
            text: liveInv.salutation,
            sizePt: 20,
            color: NAVY,
            underline: 'double',
            moul: true
          }
        ].filter(Boolean),
        richParagraphs: [
          ...recipientLines.map((line) => ({
            text: line,
            moul: true,
            sizePt: 16,
            color: NAVY,
            indent: false,
            leftIndentTwips: 420,
            align: 'left'
          })),
          liveInv.subject
            ? { labelMoul: 'កម្មវត្ថុ ៖ ', text: liveInv.subject, bold: true, sizePt: 14, color: NAVY, align: 'both' }
            : null,
          { labelMoul: 'ដើម្បី ៖ ', text: liveInv.purpose || '', bold: true, sizePt: 14, color: NAVY, align: 'both' },
          {
            labelMoul: 'កាលបរិច្ឆេទ ៖ ',
            text: `${liveInv.dateLine || ''} ${liveInv.timeLine || ''}`.trim(),
            bold: true,
            sizePt: 14,
            color: NAVY,
            align: 'both'
          },
          { labelMoul: 'ទីកន្លែងប្រជុំ ៖ ', text: liveInv.location || '', bold: true, sizePt: 14, color: NAVY, align: 'both' },
          liveInv.closing
            ? { text: liveInv.closing, bold: true, sizePt: 14, color: NAVY, indent: false, align: 'both' }
            : null
        ].filter(Boolean),
        signatures: {
          leftLines: [],
          rightLines: [
            { text: liveInv.lunarDate, bold: true, sizePt: 12.5, color: NAVY },
            { text: liveInv.solarDate, bold: true, sizePt: 12.5, color: NAVY },
            { text: liveInv.signerTitle, moul: true, sizePt: 16, color: NAVY, spaceBefore: 80 },
            {
              text: liveInv.signerName || DEFAULT_SIGNER_NAME,
              moul: true,
              sizePt: 12,
              color: 'FF0000',
              spaceBefore: 720
            }
          ]
        }
      });
    }
  };

  const showMobileCards = isMobile && !mobilePreviewA4;
  const fmtNum = (n) => (useKhmerNumerals ? toKhmerDigits(n) : String(n));
  const currentShowStamp = subTab === 'notice' ? Boolean(liveNotice?.showStampAndSignature) : Boolean(liveInv?.showStampAndSignature);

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

            <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
              {onBackToMain && (
                <button
                  type="button"
                  onClick={onBackToMain}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 5, height: 32, padding: '0 12px', borderRadius: 999, border: '1px solid #cbd5e1', background: '#f8fafc', color: '#334155', fontSize: 12.2, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}
                >
                  <ArrowLeft size={14} /> <span>ត្រឡប់</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Row 1: 2 Full-Width Segmented Mode Tabs */}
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

        {/* Row 2 (Centered): Clean Stamp Toggle + Actions + Joined Export Pill Strip (Archive list moved to Right Bookmark Ribbon) */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexWrap: 'wrap',
            gap: isMobile ? 8 : 12,
            marginTop: 11
          }}
        >
          {canEdit && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
              <button
                type="button"
                onClick={handleQuickToggleStamp}
                title="បង្ហាញ ឬលាក់ត្រាក្រហម និងហត្ថលេខាផ្លូវការ"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  background: currentShowStamp ? '#dc2626' : '#fef2f2',
                  border: `1px solid ${currentShowStamp ? '#b91c1c' : '#fecaca'}`,
                  color: currentShowStamp ? '#ffffff' : '#b91c1c',
                  padding: isMobile ? '7px 10px' : '7px 11px',
                  borderRadius: 8,
                  fontSize: 12.2,
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  cursor: 'pointer'
                }}
              >
                <Stamp size={14} /> {currentShowStamp ? 'ត្រា៖ បើក' : 'ត្រា៖ បិទ'}
              </button>
              {isMobile && (
                <button
                  type="button"
                  onClick={() => (isEditing ? closeEditMode(false) : openEditor(false))}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: isEditing ? '#0f172a' : '#7c3aed', border: 'none', color: '#ffffff', padding: '7px 11px', borderRadius: 8, fontSize: 12.5, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}
                >
                  <Edit3 size={14} /> {isEditing ? 'បិទ Edit Mode' : 'កែខ្លឹមសារ'}
                </button>
              )}
            </div>
          )}

          <JoinedExportBar
            isMobile={isMobile}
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
                  <select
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
                  </select>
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
                <div>
                  <label style={labelStyle}>ថ្ងៃចន្ទគតិ</label>
                  <input type="text" value={editorDraft.form.lunarDate || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, lunarDate: e.target.value } }))} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>ថ្ងៃសុរិយគតិ</label>
                  <input type="text" value={editorDraft.form.solarDate || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, solarDate: e.target.value } }))} style={inputStyle} />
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
                  <label style={labelStyle}>មន្ទីរ / ស្ថាប័ន (បន្ទាត់ទី ១)</label>
                  <input type="text" value={editorDraft.form.ministryLine || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, ministryLine: e.target.value } }))} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>ឈ្មោះសាលា (បន្ទាត់ទី ២)</label>
                  <input type="text" value={editorDraft.form.schoolLine || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, schoolLine: e.target.value } }))} style={inputStyle} />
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
                  <input type="text" value={editorDraft.form.inviterLine || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, inviterLine: e.target.value } }))} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>ពាក្យគោរព (គូសបន្ទាត់ ២ ជាន់)</label>
                  <input type="text" value={editorDraft.form.salutation || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, salutation: e.target.value } }))} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>បញ្ជីអ្នកទទួលនិមន្ត/អញ្ជើញ (១ បន្ទាត់ = ១ ជួរ)</label>
                  <textarea
                    rows={4}
                    value={editorDraft.form.recipientsText || ''}
                    onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, recipientsText: e.target.value } }))}
                    style={textareaStyle}
                  />
                </div>
              </div>
            )}
            {editorDraft?.type === 'invitation' && activeEditSection === 'content' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div>
                  <label style={labelStyle}>ដើម្បី ៖</label>
                  <KhmerRichTextarea
                    rows={4}
                    value={editorDraft.form.purpose || ''}
                    onChange={(val) => setEditorDraft((p) => ({ ...p, form: { ...p.form, purpose: val } }))}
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
                <div>
                  <label style={labelStyle}>កម្មវត្ថុ (ទុកទទេបើមិនប្រើ)</label>
                  <input type="text" value={editorDraft.form.subject || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, subject: e.target.value } }))} style={inputStyle} />
                </div>
              </div>
            )}
            {editorDraft?.type === 'invitation' && activeEditSection === 'schedule' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div>
                  <label style={labelStyle}>កាលបរិច្ឆេទ ៖</label>
                  <input type="text" value={editorDraft.form.dateLine || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, dateLine: e.target.value } }))} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>វេលាម៉ោង</label>
                  <input type="text" value={editorDraft.form.timeLine || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, timeLine: e.target.value } }))} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>ទីកន្លែងប្រជុំ ៖</label>
                  <KhmerRichTextarea
                    rows={2}
                    value={editorDraft.form.location || ''}
                    onChange={(val) => setEditorDraft((p) => ({ ...p, form: { ...p.form, location: val } }))}
                  />
                </div>
              </div>
            )}
            {editorDraft?.type === 'invitation' && activeEditSection === 'signatures' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div>
                  <label style={labelStyle}>ថ្ងៃចន្ទគតិ (ចុះហត្ថលេខា)</label>
                  <input type="text" value={editorDraft.form.lunarDate || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, lunarDate: e.target.value } }))} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>ថ្ងៃសុរិយគតិ (ចុះហត្ថលេខា)</label>
                  <input type="text" value={editorDraft.form.solarDate || ''} onChange={(e) => setEditorDraft((p) => ({ ...p, form: { ...p.form, solarDate: e.target.value } }))} style={inputStyle} />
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
      {isMobile && (
        <RightPaperBookmarkRail
          isMobile
          items={subTab === 'notice' ? notices : invitations}
          activeId={(subTab === 'notice' ? activeNotice : activeInv)?.id || ''}
          onSelect={(id) => {
            closeEditMode(true);
            if (subTab === 'notice') setSelectedNoticeId(id);
            else setSelectedInvId(id);
          }}
          onAddNew={canEdit ? handleCreateNewSheetFromBookmark : null}
          onDelete={canEdit ? handleDeleteArchiveItem : null}
          canEdit={canEdit}
          useKhmerNumerals={useKhmerNumerals}
          accent="violet"
          addLabel="+ ក្រដាសថ្មី"
          getLabel={(item) => getBookmarkItemLabel([item.subject, item.titleMain, item.inviterLine], 'លិខិតទទេ')}
        />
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
                  </div>
                </ReportEditableZone>
              </>
            ) : (
              <>
                <ReportEditableZone editMode={canEdit && isEditing} canEdit={canEdit} sectionId="recipient" label="ចំណងជើង & អ្នកទទួល" activeSectionId={activeEditSection} onSelectSection={selectEditSection} isMobile>
                  <div style={{ fontFamily: MOUL_FONT, fontSize: 15.5, color: '#002060', textAlign: 'center', textDecoration: 'underline' }}>
                    {liveInv.titleMain}
                  </div>
                  <div style={{ fontFamily: MOUL_FONT, fontSize: 13.5, color: '#002060', textAlign: 'center', marginTop: 4 }}>
                    {liveInv.salutation}
                  </div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: '#002060', marginTop: 6, whiteSpace: 'pre-line' }}>
                    {liveInv.recipientsText}
                  </div>
                </ReportEditableZone>
                <ReportEditableZone editMode={canEdit && isEditing} canEdit={canEdit} sectionId="content" label="ដើម្បី & បញ្ចប់" activeSectionId={activeEditSection} onSelectSection={selectEditSection} isMobile>
                  <div style={{ fontSize: 13.2, color: '#002060', lineHeight: 1.8 }}>
                    {liveInv.subject && <div><strong>កម្មវត្ថុ៖</strong> <KhmerInlineFormatted text={liveInv.subject} /></div>}
                    <div><strong>ដើម្បី ៖</strong> <KhmerInlineFormatted text={liveInv.purpose} /></div>
                  </div>
                </ReportEditableZone>
                <ReportEditableZone editMode={canEdit && isEditing} canEdit={canEdit} sectionId="schedule" label="កាលបរិច្ឆេទ & ទីកន្លែង" activeSectionId={activeEditSection} onSelectSection={selectEditSection} isMobile>
                  <div style={{ fontSize: 13.2, color: '#002060', lineHeight: 1.8 }}>
                    <div><strong>កាលបរិច្ឆេទ ៖</strong> {liveInv.dateLine} {liveInv.timeLine}</div>
                    <div><strong>ទីកន្លែងប្រជុំ ៖</strong> <KhmerInlineFormatted text={liveInv.location} /></div>
                    {liveInv.closing && <div style={{ marginTop: 4 }}><KhmerInlineFormatted text={liveInv.closing} /></div>}
                  </div>
                </ReportEditableZone>
                <ReportEditableZone editMode={canEdit && isEditing} canEdit={canEdit} sectionId="signatures" label="ហត្ថលេខា & ត្រា" activeSectionId={activeEditSection} onSelectSection={selectEditSection} isMobile>
                  <div style={{ fontSize: 12, color: '#002060', textAlign: 'right' }}>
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
                <RightPaperBookmarkRail
                  items={subTab === 'notice' ? notices : invitations}
                  activeId={(subTab === 'notice' ? activeNotice : activeInv)?.id || ''}
                  onSelect={(id) => {
                    closeEditMode(true);
                    if (subTab === 'notice') setSelectedNoticeId(id);
                    else setSelectedInvId(id);
                  }}
                  onAddNew={canEdit ? handleCreateNewSheetFromBookmark : null}
                  onDelete={canEdit ? handleDeleteArchiveItem : null}
                  canEdit={canEdit}
                  isDrawerOpen={isDrawerOpen}
                  useKhmerNumerals={useKhmerNumerals}
                  accent="violet"
                  addLabel="+ ក្រដាសថ្មី"
                  getLabel={(item) => getBookmarkItemLabel([item.subject, item.titleMain, item.inviterLine], 'លិខិតទទេ')}
                />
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
