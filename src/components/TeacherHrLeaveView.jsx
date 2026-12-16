import React, { useState, useMemo, useCallback, useRef } from 'react';
import {
  Briefcase,
  Award,
  CalendarOff,
  Edit3,
  ArrowLeft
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
import {
  DOC_FONTS,
  DOC_TYPOGRAPHY,
  getSingleLineAutoFitStyle
} from '../utils/documentTypographyStandard';
import { computePcDockedLayout } from '../utils/pcDockedLayout';
import { useDockedEditViewport } from '../utils/useDockedEditViewport';
import { toKhmerDigits } from '../utils/khmerNumerals';
import { getLiveTodayKhmerDates } from '../utils/khmerCalendar';
import { useLiveTodayKey } from '../utils/useLiveTodayKey';
import {
  cleanFillableInput,
  cleanDocNoInput,
  displayFillable,
  formatOfficialDocNo,
  getBookmarkItemLabel
} from '../utils/fillableFieldHelpers';
import { exportGenericAdminDocToWord } from '../utils/wordExporter';
import { exportElementToPdf } from '../utils/pdfExporter';
import { buildSharedTeacherRoster } from '../utils/crossModuleSync';

const SIEMREAP_FONT = DOC_FONTS.SIEMREAP;
const MOUL_FONT = DOC_FONTS.MOUL;

const APP_EDIT_SECTIONS = [
  { id: 'personal', shortLabel: 'ព័ត៌មានផ្ទាល់ខ្លួន', label: 'ព័ត៌មានផ្ទាល់ខ្លួនគ្រូ (ឈ្មោះ ភេទ ថ្ងៃកំណើត)' },
  { id: 'birth_edu', shortLabel: 'កំណើត & វប្បធម៌', label: 'ទីកន្លែងកំណើត កម្រិតវប្បធម៌ និងអង្គភាព' },
  { id: 'contact', shortLabel: 'ទំនាក់ទំនង', label: 'អាសយដ្ឋានបច្ចុប្បន្ន និងព័ត៌មានទំនាក់ទំនង' },
  { id: 'signatures', shortLabel: 'ហត្ថលេខា', label: 'កាលបរិច្ឆេទ និងហត្ថលេខា' }
];

const CERT_EDIT_SECTIONS = [
  { id: 'header', shortLabel: 'ក្បាល & លេខលិខិត', label: 'ក្បាលឯកសារ លេខលិខិត និងអ្នកបញ្ជាក់' },
  { id: 'teacher', shortLabel: 'ព័ត៌មានគ្រូ', label: 'ព័ត៌មានផ្ទាល់ខ្លួនគ្រូ' },
  { id: 'work', shortLabel: 'តំណែង & អង្គភាព', label: 'មុខតំណែង និងអង្គភាពបម្រើការងារ' },
  { id: 'confirm', shortLabel: 'ឃ្លាបញ្ជាក់', label: 'ឃ្លាបញ្ជាក់ និងសុពលភាពលិខិត' },
  { id: 'signatures', shortLabel: 'ហត្ថលេខា', label: 'កាលបរិច្ឆេទ និងហត្ថលេខា' }
];

const LEAVE_EDIT_SECTIONS = [
  { id: 'teacher', shortLabel: 'ព័ត៌មានគ្រូ', label: 'ព័ត៌មានគ្រូសុំច្បាប់' },
  { id: 'leave_detail', shortLabel: 'រយៈពេល & មូលហេតុ', label: 'រយៈពេលឈប់សម្រាក និងមូលហេតុ' },
  { id: 'signatures', shortLabel: 'ហត្ថលេខា', label: 'កាលបរិច្ឆេទ និងហត្ថលេខា' }
];

function getTeacherHrStorageKey(year = '2026') {
  const y = String(year || '2026').replace(/[^0-9]/g, '') || '2026';
  return `teacher-hr-leave-${y}`;
}

function sanitizeTeacherRecordForEdit(type, rec) {
  if (!rec || typeof rec !== 'object') return rec;
  if (type === 'application') {
    return {
      ...rec,
      nameKh: cleanFillableInput(rec.nameKh),
      nameLatin: cleanFillableInput(rec.nameLatin),
      gender: cleanFillableInput(rec.gender),
      age: cleanFillableInput(rec.age),
      dob: cleanFillableInput(rec.dob),
      birthVillage: cleanFillableInput(rec.birthVillage),
      birthCommune: cleanFillableInput(rec.birthCommune),
      birthDistrict: cleanFillableInput(rec.birthDistrict),
      birthProvince: cleanFillableInput(rec.birthProvince),
      currentAddress: cleanFillableInput(rec.currentAddress),
      education: cleanFillableInput(rec.education),
      idCardNo: cleanFillableInput(rec.idCardNo),
      phone: cleanFillableInput(rec.phone),
      email: cleanFillableInput(rec.email),
      lunarDate: cleanFillableInput(rec.lunarDate),
      solarDate: cleanFillableInput(rec.solarDate),
      directorLunarDate: cleanFillableInput(rec.directorLunarDate),
      directorSolarDate: cleanFillableInput(rec.directorSolarDate)
    };
  }
  if (type === 'certificate') {
    return {
      ...rec,
      docNoLine: cleanDocNoInput(rec.docNoLine),
      nameKh: cleanFillableInput(rec.nameKh),
      nameLatin: cleanFillableInput(rec.nameLatin),
      gender: cleanFillableInput(rec.gender),
      dob: cleanFillableInput(rec.dob),
      birthPlace: cleanFillableInput(rec.birthPlace),
      currentAddress: cleanFillableInput(rec.currentAddress),
      position: cleanFillableInput(rec.position),
      confirmParagraph: cleanFillableInput(rec.confirmParagraph),
      usageParagraph: cleanFillableInput(rec.usageParagraph),
      lunarDate: cleanFillableInput(rec.lunarDate),
      solarDate: cleanFillableInput(rec.solarDate)
    };
  }
  return {
    ...rec,
    teacherName: cleanFillableInput(rec.teacherName),
    gender: cleanFillableInput(rec.gender),
    position: cleanFillableInput(rec.position),
    subjectOrClass: cleanFillableInput(rec.subjectOrClass),
    phone: cleanFillableInput(rec.phone),
    daysCount: cleanFillableInput(rec.daysCount),
    fromDate: cleanFillableInput(rec.fromDate),
    toDate: cleanFillableInput(rec.toDate),
    reason: cleanFillableInput(rec.reason),
    approvedDaysText: cleanFillableInput(rec.approvedDaysText),
    lunarDate: cleanFillableInput(rec.lunarDate),
    solarDate: cleanFillableInput(rec.solarDate)
  };
}

function buildDefaultTeacherHrState(year = '2026') {
  const yKh = toKhmerDigits(year || '2026');
  return {
    id: `admin-${getTeacherHrStorageKey(year)}`,
    teacherHrV1: true,
    year: String(year || '2026'),
    applications: [
      {
        id: 'app-1',
        yearText: yKh,
        nameKh: '',
        nameLatin: '',
        gender: '',
        age: '',
        nationality: 'ខ្មែរ',
        dob: '',
        birthVillage: '',
        birthCommune: '',
        birthDistrict: '',
        birthProvince: '',
        currentAddress: '',
        education: '',
        idCardNo: '',
        phone: '',
        email: '',
        staffStatus: 'ថ្មី',
        workUnit: 'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង នៃមន្ទីរធម្មការនិងសាសនា ខេត្តកំពង់ចាម',
        lunarDate: '',
        solarDate: '',
        directorLunarDate: '',
        directorSolarDate: ''
      }
    ],
    certificates: [
      {
        id: 'cert-1',
        ministryLine: 'មន្ទីរធម្មការនិងសាសនាខេត្តកំពង់ចាម',
        schoolLine: 'ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង',
        districtLine: 'ក្រុងកំពង់ចាម',
        docNoLine: '',
        certifierLine: 'នាយកសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម',
        nameKh: 'យូ ផានិត',
        nameLatin: 'YOU PHANIT',
        gender: 'ប្រុស',
        dob: '០១-កុម្ភៈ-២០០០',
        birthPlace: 'ភូមិសង្គមមានជ័យ ឃុំមេមត់ ស្រុកមេមត់ ខេត្តកំពង់ចាម',
        currentAddress: 'ភូមិបឹងបាសាក់ សង្កាត់សំបួរមាស ក្រុងកំពង់ចាម ខេត្តកំពង់ចាម',
        position: 'គ្រូជាប់កិច្ចសន្យា',
        workUnitLine1: 'នៅសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម',
        workUnitLine2: 'នៃមន្ទីរធម្មការនិងសាសនា ខេត្តកំពង់ចាម',
        confirmParagraph: 'ពិតជាគ្រូជាប់កិច្ចសន្យារបស់មន្ទីរធម្មការនិងសាសនា ខេត្តកំពង់ចាម ពិតប្រាកដមែន។',
        usageParagraph: 'វិញ្ញាបនបត្ររដ្ឋបាលនេះត្រូវបានចេញជូនសាមីខ្លួនដើម្បីយកទៅប្រើប្រាស់ជាផ្លូវការតាមដែលអាចប្រើបាន។',
        validityParagraph: 'លិខិតបញ្ជាក់នេះមានសុពលភាពរយៈពេល ៣ខែ គិតចាប់ពីថ្ងៃចុះហត្ថលេខានេះតទៅ៕',
        lunarDate: 'ថ្ងៃពុធ ៩កើត ខែកត្តិក ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០',
        solarDate: 'កំពង់ចាម ថ្ងៃទី១៨ ខែវិច្ឆិកា ឆ្នាំ២០២៦',
        signerTitle: 'នាយកសាលា'
      }
    ],
    teacherLeaves: [
      {
        id: 'tleave-1',
        ministryLine: 'មន្ទីរធម្មការ និងសាសនាខេត្តកំពង់ចាម',
        schoolLine: 'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង',
        districtLine: 'ក្រុងកំពង់ចាម',
        teacherName: '',
        gender: '',
        position: '',
        subjectOrClass: '',
        phone: '',
        daysCount: '',
        fromDate: '',
        toDate: '',
        reason: '',
        approvedDaysText: '',
        lunarDate: '',
        solarDate: ''
      }
    ]
  };
}

function OfficialTeacherAppDoc({
  id,
  app,
  formPart = 'request',
  editMode = false,
  canEdit = false,
  activeEditSection = null,
  onSelectEditSection = null,
  isMobile = false
}) {
  if (!app) return null;
  const yKh = app.yearText || '២០២៦';
  const fNameKh = displayFillable(app.nameKh, '........................................');
  const fNameLatin = displayFillable(app.nameLatin, '........................................');
  const fGender = displayFillable(app.gender, '............');
  const fAge = displayFillable(app.age, '........');
  const fNat = displayFillable(app.nationality, 'ខ្មែរ');
  const fDob = displayFillable(app.dob, '......... / ......... / .................');
  const fBirthV = displayFillable(app.birthVillage, '..................');
  const fBirthC = displayFillable(app.birthCommune, '..................');
  const fBirthD = displayFillable(app.birthDistrict, '..................');
  const fBirthP = displayFillable(app.birthProvince, '..................');
  const fAddr = displayFillable(app.currentAddress, 'ភូមិ.................. ឃុំ/សង្កាត់.................. ស្រុក/ក្រុង.................. ខេត្តកំពង់ចាម');
  const fEdu = displayFillable(app.education, '........................................');
  const fIdCard = displayFillable(app.idCardNo, '........................................');
  const fPhone = displayFillable(app.phone, '........................................');
  const fEmail = displayFillable(app.email, '........................................');
  const fLunar = displayFillable(app.lunarDate, 'ថ្ងៃ..................... ខែ............. ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០');
  const fSolar = displayFillable(app.solarDate, `ធ្វើនៅថ្ងៃទី.......... ខែ......... ឆ្នាំ${yKh}`);
  const fDirLunar = displayFillable(app.directorLunarDate, 'ថ្ងៃ.................... ខែ........... ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០');
  const fDirSolar = displayFillable(app.directorSolarDate, `កំពង់ចាម ថ្ងៃទី.......... ខែ............ ឆ្នាំ${yKh}`);

  const zoneProps = {
    editMode,
    canEdit,
    activeSectionId: activeEditSection,
    onSelectSection: onSelectEditSection,
    isMobile
  };

  const T = DOC_TYPOGRAPHY;
  const dualLunarFit = (txt) => getSingleLineAutoFitStyle(txt, { baseFontSize: 13.8, maxChars: 42, minFontSize: 11.8 });
  const singleLunarFit = (txt) => getSingleLineAutoFitStyle(txt, { baseFontSize: T.signatureDate.screenPx, maxChars: 48, minFontSize: 12.2 });

  return (
    <div
      id={id}
      className="printable-document"
      data-orientation="portrait"
      data-print-unwrap-zones="true"
      style={{ background: '#ffffff', color: '#000000', fontFamily: SIEMREAP_FONT, fontSize: T.body.screenPx, lineHeight: T.body.lineHeight }}
    >
        {/* Kingdom & Motto Center Header (App Standard Rule 22) */}
        <div style={{ textAlign: 'center', lineHeight: T.kingdom.lineHeight, marginBottom: 8 }}>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: T.kingdom.screenPx, whiteSpace: 'nowrap' }}>
            ព្រះរាជាណាចក្រកម្ពុជា
          </div>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: T.motto.screenPx, whiteSpace: 'nowrap' }}>
            ជាតិ{'\u00A0\u00A0\u00A0'}សាសនា{'\u00A0\u00A0\u00A0'}ព្រះមហាក្សត្រ
          </div>
          <div style={{ marginTop: 2 }}>
            <KhmerRoyalDivider width={116} height={8} color="#000000" />
          </div>
        </div>

        {/* PART 1: ពាក្យសុំបម្រើការងារ */}
        {formPart === 'request' && (
          <div data-print-unwrap="true" style={{ fontFamily: SIEMREAP_FONT, fontSize: T.body.screenPx, lineHeight: T.body.lineHeight }}>
            <ReportEditableZone {...zoneProps} sectionId="personal" label="ព័ត៌មានផ្ទាល់ខ្លួន">
              <div style={{ textAlign: 'center', marginBottom: 12, lineHeight: T.titleMain.lineHeight }}>
                <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: T.titleMain.screenPx }}>ពាក្យសុំបម្រើការងារ</div>
                <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: T.titleSub.screenPx }}>
                  ជាគ្រូបង្រៀនស្ម័គ្រចិត្ត ប្រចាំឆ្នាំ{yKh}
                </div>
              </div>

              <div style={{ marginBottom: 10 }}>
                <KhmerJustifiedText
                  text={`ខ្ញុំបាទ/នាងខ្ញុំឈ្មោះ **${fNameKh}** ភេទ ${fGender} សញ្ជាតិ${fNat} ថ្ងៃខែឆ្នាំកំណើត៖ ${fDob} បច្ចុប្បន្នស្នាក់នៅ ${fAddr}។`}
                  maxWidthPx={703}
                  firstLineIndent={T.body.firstLineIndentPx}
                  fontSize={T.body.screenPx}
                  lineHeight={T.body.lineHeight}
                />
              </div>
            </ReportEditableZone>

            <div style={{ textAlign: 'center', margin: '8px 0 10px', lineHeight: 1.65 }}>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: T.titleSub.screenPx }}>សូមក្រាបថ្វាយបង្គំចូលមក</div>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: T.titleSchool.screenPx }}>
                ព្រះនាយកសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម
              </div>
            </div>

            <div style={{ marginBottom: 10 }}>
              <KhmerJustifiedText
                text={`==កម្មវត្ថុ៖== សំណើសុំចូលបម្រើការងារជាគ្រូបង្រៀនស្ម័គ្រចិត្តប្រចាំឆ្នាំ${yKh} ក្នុងក្រុមគ្រូបង្រៀននៃសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម។`}
                maxWidthPx={703}
                firstLineIndent={0}
                fontSize={T.body.screenPx}
                lineHeight={T.body.lineHeight}
              />
            </div>

            <div style={{ margin: '8px 0 4px', fontWeight: 700, fontSize: T.body.screenPx }}>សូមជូនភ្ជាប់មកជាមួយនូវ ៖</div>
            <div style={{ paddingLeft: 28, lineHeight: 1.76, fontSize: T.body.screenPx }}>
              <div>- ប្រវត្តិរូបសង្ខេប ចំនួន ០២ ច្បាប់</div>
              <div>- កិច្ចសន្យា ចំនួន ០២ ច្បាប់</div>
              <div>- អត្តសញ្ញាណប័ណ្ណ (ថតចម្លង) ចំនួន ០២ ច្បាប់</div>
              <div>- រូបថត (៤×៦) ចំនួន ០២ សន្លឹក</div>
              <div>- សញ្ញាបត្រពាក់ព័ន្ធ (បើមាន) ចំនួន ..... សន្លឹក</div>
              <div>- រូបថត Digital (file JPG) ចំនួន ០១ file</div>
            </div>

            <ReportEditableZone {...zoneProps} sectionId="signatures" label="ហត្ថលេខា">
              <div className="signature-block avoid-break" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginTop: 18, lineHeight: T.signatureDate.lineHeight }}>
                <div style={{ width: '49%', textAlign: 'center', paddingTop: 18 }}>
                  <div style={{ fontSize: 14 }}>លេខ............................</div>
                  <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: T.motto.screenPx, whiteSpace: 'nowrap' }}>បានឃើញ និងឯកភាព</div>
                  <div style={{ ...dualLunarFit(fDirLunar) }}>{fDirLunar}</div>
                  <div style={{ ...dualLunarFit(fDirSolar) }}>{fDirSolar}</div>
                  <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: T.signatureTitle.screenPx, marginTop: 4, whiteSpace: 'nowrap' }}>ព្រះនាយកសាលា</div>
                </div>
                <div style={{ width: '49%', textAlign: 'center' }}>
                  <div style={{ ...dualLunarFit(fLunar) }}>{fLunar}</div>
                  <div style={{ ...dualLunarFit(fSolar) }}>{fSolar}</div>
                  <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: T.signatureTitle.screenPx, marginTop: 4, whiteSpace: 'nowrap' }}>ហត្ថលេខាសាមីខ្លួន</div>
                </div>
              </div>
            </ReportEditableZone>
          </div>
        )}

        {/* PART 2: ប្រវត្តិរូបសង្ខេប (CV) */}
        {formPart === 'cv' && (
          <div data-print-unwrap="true" style={{ fontFamily: SIEMREAP_FONT, fontSize: T.body.screenPx, lineHeight: 1.72 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6 }}>
              <div style={{ lineHeight: T.orgLeft.lineHeight }}>
                <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, ...getSingleLineAutoFitStyle('មន្ទីរធម្មការនិងសាសនាខេត្តកំពង់ចាម', { baseFontSize: T.orgLeft.screenPx, maxChars: 36, minFontSize: 12.5 }) }}>
                  មន្ទីរធម្មការនិងសាសនាខេត្តកំពង់ចាម
                </div>
                <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, ...getSingleLineAutoFitStyle('សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង', { baseFontSize: T.orgLeft.subLinePx, maxChars: 38, minFontSize: 12.2 }) }}>
                  សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង
                </div>
              </div>
              <div
                style={{
                  width: 78,
                  height: 96,
                  border: '1px solid #475569',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 12,
                  color: '#64748b',
                  flexShrink: 0
                }}
              >
                រូបថត ៤×៦
              </div>
            </div>

            <div style={{ textAlign: 'center', fontFamily: MOUL_FONT, fontWeight: 400, fontSize: T.titleMain.screenPx, marginBottom: 8 }}>
              ប្រវត្តិរូបសង្ខេប
            </div>

            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: T.sectionHeading.screenPx, marginBottom: 3 }}>ក. ព័ត៌មានផ្ទាល់ខ្លួន</div>
            <div style={{ paddingLeft: 14, marginBottom: 8 }}>
              <ReportEditableZone {...zoneProps} sectionId="personal" label="ព័ត៌មានផ្ទាល់ខ្លួន">
                <div>- គោត្តនាម និងនាម៖ <strong>{fNameKh}</strong> {'\u00A0\u00A0'} ភេទ៖ {fGender} {'\u00A0\u00A0'} សញ្ជាតិ៖ {fNat}</div>
                <div>- អក្សរពុម្ពឡាតាំង៖ {fNameLatin}</div>
                <div>- ថ្ងៃខែឆ្នាំកំណើត៖ {fDob}</div>
              </ReportEditableZone>
              <ReportEditableZone {...zoneProps} sectionId="birth_edu" label="កំណើត & វប្បធម៌">
                <div>- ទីកន្លែងកំណើត៖ ភូមិ{fBirthV} ឃុំ/សង្កាត់{fBirthC} ស្រុក/ក្រុង{fBirthD} ខេត្ត{fBirthP}</div>
                <div>- កម្រិតវប្បធម៌៖ {fEdu}</div>
                <div>- លេខអត្តសញ្ញាណប័ណ្ណសញ្ជាតិខ្មែរ ឬលិខិតឆ្លងដែន/ឆាយា៖ {fIdCard}</div>
                <div>- អង្គភាពបំពេញការងារ៖ {app.workUnit}</div>
                <div>- ស្ថានភាពគ្រូស្ម័គ្រចិត្ត៖ {app.staffStatus} {'\u00A0\u00A0'} ឆ្នាំ {yKh}</div>
              </ReportEditableZone>
            </div>

            <ReportEditableZone {...zoneProps} sectionId="contact" label="ទំនាក់ទំនង">
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: T.sectionHeading.screenPx, marginBottom: 3 }}>ខ. ព័ត៌មានទំនាក់ទំនង</div>
              <div style={{ paddingLeft: 14, marginBottom: 10 }}>
                <div>- អាសយដ្ឋានបច្ចុប្បន្ន៖ {fAddr}</div>
                <div>- លេខទូរស័ព្ទ៖ {fPhone}</div>
                <div>- អ៊ីម៉ែល (ប្រសិនបើមាន)៖ {fEmail}</div>
              </div>
            </ReportEditableZone>

            <div style={{ margin: '6px 0 12px' }}>
              <KhmerJustifiedText
                text="ខ្ញុំបាទ/នាងខ្ញុំ/អាត្មាភាព សូមធានាអះអាងចំពោះព័ត៌មានខាងលើថា ពិតជាត្រឹមត្រូវប្រាកដមែន។"
                maxWidthPx={703}
                firstLineIndent={T.body.firstLineIndentPx}
                fontSize={T.body.screenPx}
                lineHeight={1.72}
              />
            </div>

            <ReportEditableZone {...zoneProps} sectionId="signatures" label="ហត្ថលេខា">
              <div className="signature-block avoid-break" style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <div style={{ width: '54%', textAlign: 'center', lineHeight: T.signatureDate.lineHeight }}>
                  <div style={{ ...singleLunarFit(fLunar) }}>{fLunar}</div>
                  <div style={{ ...singleLunarFit(fSolar) }}>{fSolar}</div>
                  <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: T.signatureTitle.screenPx, marginTop: 4, whiteSpace: 'nowrap' }}>
                    ហត្ថលេខាសាមីខ្លួន
                  </div>
                </div>
              </div>
            </ReportEditableZone>
          </div>
        )}

        {/* PART 3: កិច្ចសន្យាបម្រើការងារ */}
        {formPart === 'contract' && (
          <div data-print-unwrap="true" style={{ fontFamily: SIEMREAP_FONT, fontSize: T.body.screenPx, lineHeight: T.body.lineHeight }}>
            <div style={{ textAlign: 'center', marginBottom: 12, lineHeight: T.titleMain.lineHeight }}>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: T.titleMain.screenPx }}>កិច្ចសន្យាបម្រើការងារ</div>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: T.titleSub.screenPx }}>
                ជាគ្រូបង្រៀនស្ម័គ្រចិត្ត ប្រចាំឆ្នាំ{yKh}
              </div>
            </div>

            <div style={{ marginBottom: 8 }}>
              <KhmerJustifiedText
                text="ព្រះនាយកសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ត្រូវបានទទួលស្គាល់ថាជា **ភាគី «ក»** ។"
                maxWidthPx={703}
                firstLineIndent={T.body.firstLineIndentPx}
                fontSize={T.body.screenPx}
                lineHeight={T.body.lineHeight}
              />
            </div>
            <ReportEditableZone {...zoneProps} sectionId="personal" label="ព័ត៌មានផ្ទាល់ខ្លួន">
              <div style={{ marginBottom: 10 }}>
                <KhmerJustifiedText
                  text={`ឈ្មោះ **${fNameKh}** ភេទ ${fGender} អាយុ ${fAge} ឆ្នាំ សញ្ជាតិ${fNat} មានអាសយដ្ឋានបច្ចុប្បន្ននៅ ${fAddr} ត្រូវបានទទួលស្គាល់ថាជា **ភាគី «ខ»** ។`}
                  maxWidthPx={703}
                  firstLineIndent={T.body.firstLineIndentPx}
                  fontSize={T.body.screenPx}
                  lineHeight={T.body.lineHeight}
                />
              </div>
            </ReportEditableZone>
            <div style={{ fontWeight: 700, marginBottom: 8, fontSize: T.body.screenPx }}>ភាគីទាំងពីរបានព្រមព្រៀងគ្នាធ្វើកិច្ចសន្យា ដូចខាងក្រោម ៖</div>

            <div style={{ marginBottom: 8 }}>
              <KhmerJustifiedText
                text={`**ប្រការ ១៖** ភាគី «ក» បានយល់ព្រមឱ្យភាគី «ខ» ចូលបម្រើការងារជាគ្រូបង្រៀនស្ម័គ្រចិត្ត សម្រាប់ឆ្នាំសិក្សា ${yKh} ។`}
                maxWidthPx={703}
                firstLineIndent={30}
                fontSize={T.body.screenPx}
                lineHeight={T.body.lineHeight}
              />
            </div>
            <div style={{ marginBottom: 8 }}>
              <KhmerJustifiedText
                text="**ប្រការ ២៖** ភាគី «ខ» ត្រូវអនុវត្តភារកិច្ចរបស់ខ្លួន ក្នុងមុខងារជាគ្រូបង្រៀននៃសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ដោយគោរពតាមបទបញ្ជាផ្ទៃក្នុង វិន័យ និងកាលវិភាគបង្រៀនរបស់សាលាឱ្យបានខ្ជាប់ខ្ជួន។"
                maxWidthPx={703}
                firstLineIndent={30}
                fontSize={T.body.screenPx}
                lineHeight={T.body.lineHeight}
              />
            </div>
            <div style={{ marginBottom: 14 }}>
              <KhmerJustifiedText
                text="**ប្រការ ៣៖** កិច្ចសន្យានេះធ្វើឡើងចំនួន ០២ ច្បាប់ដើម មានតម្លៃស្មើគ្នាចំពោះមុខច្បាប់ និងមានសុពលភាពចាប់ពីថ្ងៃចុះហត្ថលេខានេះតទៅ។"
                maxWidthPx={703}
                firstLineIndent={30}
                fontSize={T.body.screenPx}
                lineHeight={T.body.lineHeight}
              />
            </div>

            <ReportEditableZone {...zoneProps} sectionId="signatures" label="ហត្ថលេខា">
              <div className="signature-block avoid-break">
                <div style={{ textAlign: 'center', lineHeight: T.signatureDate.lineHeight, marginBottom: 12 }}>
                  <div style={{ ...singleLunarFit(fLunar) }}>{fLunar}</div>
                  <div style={{ ...singleLunarFit(fSolar) }}>{fSolar}</div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', textAlign: 'center', marginTop: 8 }}>
                  <div style={{ width: '46%' }}>
                    <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: T.signatureTitle.screenPx }}>ភាគី «ក»</div>
                    <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: T.motto.screenPx, marginTop: 4 }}>ព្រះនាយកសាលា</div>
                  </div>
                  <div style={{ width: '46%' }}>
                    <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: T.signatureTitle.screenPx }}>ភាគី «ខ»</div>
                    <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: T.motto.screenPx, marginTop: 4 }}>សាមីខ្លួន</div>
                  </div>
                </div>
              </div>
            </ReportEditableZone>
          </div>
        )}
    </div>
  );
}

function OfficialAdminCertificateDoc({
  id,
  cert,
  editMode = false,
  canEdit = false,
  activeEditSection = null,
  onSelectEditSection = null,
  isMobile = false
}) {
  if (!cert) return null;
  const fCertDocNo = formatOfficialDocNo(cert.docNoLine, { prefix: 'លេខ៖ ', suffix: ' ព.ប.ហ.ណ', fallbackDots: '.....................' });
  const fCertNameKh = displayFillable(cert.nameKh, '..............................');
  const fCertNameLatin = displayFillable(cert.nameLatin, '..............................');
  const fCertGender = displayFillable(cert.gender, '..........');
  const fCertDob = displayFillable(cert.dob, '.........-.........-.............');
  const fCertBirthPlace = displayFillable(cert.birthPlace, '............................................................');
  const fCertAddr = displayFillable(cert.currentAddress, '............................................................');
  const fCertPosition = displayFillable(cert.position, '........................................');
  const fCertConfirm = displayFillable(cert.confirmParagraph, '...............................................................................................................................។');
  const fCertUsage = displayFillable(cert.usageParagraph, '...............................................................................................................................។');
  const fCertLunar = displayFillable(cert.lunarDate, 'ថ្ងៃ..................... ខែ............. ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០');
  const fCertSolar = displayFillable(cert.solarDate, 'កំពង់ចាម ថ្ងៃទី.......... ខែ.......... ឆ្នាំ២០២៦');
  const T = DOC_TYPOGRAPHY;
  const rowStyle = { display: 'flex', gap: 8, fontFamily: SIEMREAP_FONT, fontSize: T.body.screenPx, lineHeight: 1.78, marginBottom: 4 };
  const lblStyle = { width: 178, flexShrink: 0, fontWeight: 700 };
  const zoneProps = {
    editMode,
    canEdit,
    activeSectionId: activeEditSection,
    onSelectSection: onSelectEditSection,
    isMobile
  };

  return (
    <div id={id} className="printable-document" data-orientation="portrait" data-print-unwrap-zones="true" style={{ background: '#ffffff', color: '#000000', fontFamily: SIEMREAP_FONT, fontSize: T.body.screenPx }}>
        <ReportEditableZone {...zoneProps} sectionId="header" label="ក្បាល & លេខលិខិត">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
            <div style={{ width: '54%', textAlign: 'center', paddingTop: 18, lineHeight: T.orgLeft.lineHeight }}>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, ...getSingleLineAutoFitStyle(cert.ministryLine, { baseFontSize: T.orgLeft.screenPx, maxChars: 34, minFontSize: 12.2 }) }}>
                {cert.ministryLine}
              </div>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, ...getSingleLineAutoFitStyle(cert.schoolLine, { baseFontSize: T.orgLeft.subLinePx, maxChars: 36, minFontSize: 12 }) }}>
                {cert.schoolLine}
              </div>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, ...getSingleLineAutoFitStyle(cert.districtLine, { baseFontSize: T.orgLeft.subLinePx, maxChars: 36, minFontSize: 12 }) }}>
                {cert.districtLine}
              </div>
              <div style={{ fontFamily: SIEMREAP_FONT, fontSize: 13.8, marginTop: 2 }}>{fCertDocNo}</div>
            </div>
            <div style={{ width: '44%', textAlign: 'center', lineHeight: T.kingdom.lineHeight }}>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: T.kingdom.screenPx, whiteSpace: 'nowrap' }}>ព្រះរាជាណាចក្រកម្ពុជា</div>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: T.motto.screenPx, whiteSpace: 'nowrap' }}>ជាតិ{'\u00A0\u00A0'}សាសនា{'\u00A0\u00A0'}ព្រះមហាក្សត្រ</div>
              <div style={{ marginTop: 2 }}><KhmerRoyalDivider width={114} height={8} color="#000000" /></div>
            </div>
          </div>

          <div style={{ textAlign: 'center', marginBottom: 14, lineHeight: T.titleMain.lineHeight }}>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: T.titleMain.screenPx }}>វិញ្ញាបនបត្ររដ្ឋបាល</div>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: T.titleSchool.screenPx, marginTop: 4 }}>{cert.certifierLine}</div>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: T.titleSub.screenPx }}>សូមបញ្ជាក់ថា៖</div>
          </div>
        </ReportEditableZone>

        <div style={{ padding: '0 6px' }}>
          <ReportEditableZone {...zoneProps} sectionId="teacher" label="ព័ត៌មានគ្រូ">
            <div style={rowStyle}>
              <span style={lblStyle}>នាមត្រកូលនិងនាមខ្លួន</span>
              <span>៖ <strong style={{ fontFamily: MOUL_FONT, fontWeight: 400 }}>{fCertNameKh}</strong> ជាអក្សរឡាតាំង <strong>{fCertNameLatin}</strong> ភេទ <strong>{fCertGender}</strong></span>
            </div>
            <div style={rowStyle}>
              <span style={lblStyle}>ថ្ងៃខែឆ្នាំកំណើត</span>
              <span>៖ {fCertDob}</span>
            </div>
            <div style={rowStyle}>
              <span style={lblStyle}>ទីកន្លែងកំណើត</span>
              <span>៖ {fCertBirthPlace}</span>
            </div>
            <div style={rowStyle}>
              <span style={lblStyle}>អាសយដ្ឋានបច្ចុប្បន្ន</span>
              <span>៖ {fCertAddr}</span>
            </div>
          </ReportEditableZone>
          <ReportEditableZone {...zoneProps} sectionId="work" label="តំណែង & អង្គភាព">
            <div style={rowStyle}>
              <span style={lblStyle}>មុខតំណែង</span>
              <span>៖ {fCertPosition}</span>
            </div>
            <div style={rowStyle}>
              <span style={lblStyle}>អង្គភាពបម្រើការងារ</span>
              <div>
                <div>៖ {cert.workUnitLine1}</div>
                {cert.workUnitLine2 && <div style={{ paddingLeft: 14 }}>{cert.workUnitLine2}</div>}
              </div>
            </div>
          </ReportEditableZone>
        </div>

        <ReportEditableZone {...zoneProps} sectionId="confirm" label="ឃ្លាបញ្ជាក់">
          <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <KhmerJustifiedText text={fCertConfirm} maxWidthPx={703} firstLineIndent={T.body.firstLineIndentPx} fontSize={T.body.screenPx} lineHeight={T.body.lineHeight} />
            <KhmerJustifiedText text={fCertUsage} maxWidthPx={703} firstLineIndent={T.body.firstLineIndentPx} fontSize={T.body.screenPx} lineHeight={T.body.lineHeight} />
            {cert.validityParagraph ? (
              <KhmerJustifiedText text={cert.validityParagraph} maxWidthPx={703} firstLineIndent={T.body.firstLineIndentPx} fontSize={T.body.screenPx} lineHeight={T.body.lineHeight} />
            ) : null}
          </div>
        </ReportEditableZone>

        <ReportEditableZone {...zoneProps} sectionId="signatures" label="ហត្ថលេខា">
          <div className="signature-block avoid-break" style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
            <div style={{ width: '54%', textAlign: 'center', lineHeight: T.signatureDate.lineHeight }}>
              <div style={{ fontFamily: SIEMREAP_FONT, ...getSingleLineAutoFitStyle(fCertLunar, { baseFontSize: T.signatureDate.screenPx, maxChars: 48, minFontSize: 12.2 }) }}>{fCertLunar}</div>
              <div style={{ fontFamily: SIEMREAP_FONT, ...getSingleLineAutoFitStyle(fCertSolar, { baseFontSize: T.signatureDate.screenPx, maxChars: 46, minFontSize: 12.2 }) }}>{fCertSolar}</div>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: T.signatureTitle.screenPx, marginTop: 5, whiteSpace: 'nowrap' }}>{cert.signerTitle}</div>
            </div>
          </div>
        </ReportEditableZone>
    </div>
  );
}

function OfficialTeacherLeaveDoc({
  id,
  leave,
  editMode = false,
  canEdit = false,
  activeEditSection = null,
  onSelectEditSection = null,
  isMobile = false
}) {
  if (!leave) return null;
  const zoneProps = {
    editMode,
    canEdit,
    activeSectionId: activeEditSection,
    onSelectSection: onSelectEditSection,
    isMobile
  };

  const ministryLine = leave.ministryLine || 'មន្ទីរធម្មការ និងសាសនាខេត្តកំពង់ចាម';
  const schoolLine = leave.schoolLine || 'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង';
  const districtLine = leave.districtLine || 'ក្រុងកំពង់ចាម';
  const fTeacherName = displayFillable(leave.teacherName, '.....................');
  const fGender = displayFillable(leave.gender, '...........');
  const fPosition = displayFillable(leave.position, '..................');
  const fSubject = displayFillable(leave.subjectOrClass, '...........................');
  const rawDaysClean = cleanFillableInput(leave.daysCount).replace(/\s*ថ្ងៃ\s*$/, '').trim();
  const cleanDays = rawDaysClean || '..........................';
  const fFromDate = displayFillable(leave.fromDate, 'ថ្ងៃទី................. ខែ.............. ឆ្នាំ២០..........');
  const fToDate = displayFillable(leave.toDate, 'ថ្ងៃទី......... ខែ............. ឆ្នាំ២០..............');
  const fReason = displayFillable(leave.reason, '.....................................................................................................................។');
  const fApprovedDays = displayFillable(leave.approvedDaysText, '.........');
  const fLunar = displayFillable(leave.lunarDate, 'ថ្ងៃ.......................... ខែ............... ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០');
  const fSolar = displayFillable(leave.solarDate, 'កំពង់ចាម ថ្ងៃទី.......... ខែ.......... ឆ្នាំ២០២៦');

  const T = DOC_TYPOGRAPHY;
  const leaveLunarFit = getSingleLineAutoFitStyle(fLunar, { baseFontSize: T.signatureDate.screenPx, maxChars: 48, minFontSize: 12.2 });
  const leaveSolarFit = getSingleLineAutoFitStyle(fSolar, { baseFontSize: T.signatureDate.screenPx, maxChars: 44, minFontSize: 12.2 });

  return (
    <div id={id} className="printable-document" data-orientation="portrait" data-print-unwrap-zones="true" style={{ background: '#ffffff', color: '#000000', fontFamily: SIEMREAP_FONT, fontSize: T.body.screenPx }}>
        {/* Authentic 2-Column Letterhead unified to App Standard Rule 22 */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 }}>
          <div style={{ width: '54%', textAlign: 'center', paddingTop: 18, lineHeight: T.orgLeft.lineHeight }}>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, ...getSingleLineAutoFitStyle(ministryLine, { baseFontSize: T.orgLeft.screenPx, maxChars: 34, minFontSize: 12.2 }) }}>
              {ministryLine}
            </div>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, ...getSingleLineAutoFitStyle(schoolLine, { baseFontSize: T.orgLeft.subLinePx, maxChars: 36, minFontSize: 12 }) }}>
              {schoolLine}
            </div>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, ...getSingleLineAutoFitStyle(districtLine, { baseFontSize: T.orgLeft.subLinePx, maxChars: 36, minFontSize: 12 }) }}>
              {districtLine}
            </div>
          </div>
          <div style={{ width: '44%', textAlign: 'center', lineHeight: T.kingdom.lineHeight }}>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: T.kingdom.screenPx, whiteSpace: 'nowrap' }}>ព្រះរាជាណាចក្រកម្ពុជា</div>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: T.motto.screenPx, whiteSpace: 'nowrap' }}>ជាតិ{'\u00A0\u00A0'}សាសនា{'\u00A0\u00A0'}ព្រះមហាក្សត្រ</div>
            <div style={{ marginTop: 2 }}><KhmerRoyalDivider width={114} height={8} color="#000000" /></div>
          </div>
        </div>

        <div style={{ textAlign: 'center', fontFamily: MOUL_FONT, fontWeight: 400, fontSize: T.titleMain.screenPx, marginBottom: 14 }}>
          ពាក្យសុំច្បាប់ឈប់សម្រាក
        </div>

        <div style={{ fontFamily: SIEMREAP_FONT, fontSize: T.body.screenPx, lineHeight: T.body.lineHeight }}>
          <ReportEditableZone {...zoneProps} sectionId="teacher" label="ព័ត៌មានគ្រូ">
            <div style={{ marginBottom: 12 }}>
              <KhmerJustifiedText
                text={`ខ្ញុំព្រះករុណា/ខ្ញុំបាទ/ឈ្មោះ **${fTeacherName}** ភេទ ${fGender} ជា ${fPosition} ពុទ្ធិកបឋមសិក្សាដែល ${fSubject} នៅសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម ខេត្តកំពង់ចាម។`}
                maxWidthPx={703}
                firstLineIndent={T.body.firstLineIndentPx}
                fontSize={T.body.screenPx}
                lineHeight={T.body.lineHeight}
              />
            </div>
          </ReportEditableZone>

          <div style={{ textAlign: 'center', fontFamily: MOUL_FONT, fontWeight: 400, fontSize: T.titleSub.screenPx, lineHeight: 1.65, margin: '10px 0 14px' }}>
            <div>សូមក្រាបថ្វាយបង្គំ</div>
            <div style={{ fontSize: T.titleSchool.screenPx }}>ព្រះនាយកសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង កំពង់ចាម</div>
          </div>

          <ReportEditableZone {...zoneProps} sectionId="leave_detail" label="រយៈពេល & មូលហេតុ">
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, marginBottom: 10 }}>
              <span style={{ fontFamily: MOUL_FONT, fontWeight: 400, width: 88, flexShrink: 0, fontSize: T.sectionHeading.screenPx }}>កម្មវត្ថុ</span>
              <span style={{ flex: 1 }}>
                ៖ សំណើសុំច្បាប់ឈប់សម្រាកពីការងារចំនួន <strong>{cleanDays}</strong> ថ្ងៃ គិតចាប់ពី {fFromDate} ដល់ {fToDate} ។
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, marginBottom: 14 }}>
              <span style={{ fontFamily: MOUL_FONT, fontWeight: 400, width: 88, flexShrink: 0, fontSize: T.sectionHeading.screenPx }}>មូលហេតុ</span>
              <span style={{ flex: 1 }}>
                ៖ <KhmerInlineFormatted text={fReason} />
              </span>
            </div>
          </ReportEditableZone>

          <div style={{ marginBottom: 10 }}>
            <KhmerJustifiedText
              text="អាស្រ័យហេតុដូចបានប្រគេនជូនតាមកម្មវត្ថុខាងលើ សូម **ព្រះនាយក** មេត្តាអនុញ្ញាតច្បាប់ឱ្យខ្ញុំព្រះករុណា ខ្ញុំបាទ/នាងខ្ញុំ ដោយក្ដីអនុគ្រោះ។"
              maxWidthPx={703}
              firstLineIndent={T.body.firstLineIndentPx}
              fontSize={T.body.screenPx}
              lineHeight={T.body.lineHeight}
            />
          </div>
          <div style={{ marginBottom: 20 }}>
            <KhmerJustifiedText
              text="សូមព្រះនាយក ព្រះមេត្តា ទទួលនូវការគោរពដ៏ខ្ពង់ខ្ពស់បំផុតអំពីខ្ញុំព្រះករុណា ខ្ញុំបាទ/នាងខ្ញុំ។"
              maxWidthPx={703}
              firstLineIndent={T.body.firstLineIndentPx}
              fontSize={T.body.screenPx}
              lineHeight={T.body.lineHeight}
            />
          </div>
        </div>

        <ReportEditableZone {...zoneProps} sectionId="signatures" label="ហត្ថលេខា">
          <div className="signature-block avoid-break" style={{ display: 'flex', justifyContent: 'space-between', marginTop: 18, lineHeight: T.signatureDate.lineHeight }}>
            <div style={{ width: '46%', textAlign: 'center', paddingTop: 18 }}>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: T.motto.screenPx, whiteSpace: 'nowrap' }}>បានឃើញនិង................</div>
              <div style={{ fontFamily: SIEMREAP_FONT, fontSize: T.signatureDate.screenPx, marginTop: 2, whiteSpace: 'nowrap' }}>
                អនុញ្ញាតច្បាប់ចំនួន{fApprovedDays}ថ្ងៃ
              </div>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: T.signatureTitle.screenPx, marginTop: 6, whiteSpace: 'nowrap' }}>នាយកសាលា</div>
            </div>
            <div style={{ width: '52%', textAlign: 'center' }}>
              <div style={{ fontFamily: SIEMREAP_FONT, ...leaveLunarFit }}>{fLunar}</div>
              <div style={{ fontFamily: SIEMREAP_FONT, ...leaveSolarFit }}>{fSolar}</div>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: T.signatureTitle.screenPx, marginTop: 6, whiteSpace: 'nowrap' }}>ហត្ថលេខាសាមីខ្លួន</div>
            </div>
          </div>
        </ReportEditableZone>
    </div>
  );
}

const inputStyle = { width: '100%', height: 36, padding: '0 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13, fontFamily: 'inherit', boxSizing: 'border-box', background: '#ffffff', color: '#0f172a' };
const labelStyle = { display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 4 };

export default function TeacherHrLeaveView({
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
  const [subTab, setSubTab] = useState('application'); // 'application' | 'certificate' | 'leave'
  const [appPart, setAppPart] = useState('request'); // 'request' | 'cv' | 'contract'
  const [selectedIds, setSelectedIds] = useState({ application: 'app-1', certificate: 'cert-1', leave: 'tleave-1' });
  const [isEditing, setIsEditing] = useState(false);
  const [activeEditSection, setActiveEditSection] = useState(null);
  const [editor, setEditor] = useState(null);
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

  const storageKey = getTeacherHrStorageKey(activeYear);
  const sharedTeacherRoster = useMemo(
    () => buildSharedTeacherRoster({ year: activeYear, adminReports }),
    [activeYear, adminReports]
  );
  const liveTodayKey = useLiveTodayKey();
  const liveToday = useMemo(() => {
    const [ty, tm, td] = liveTodayKey.split('-').map(Number);
    return getLiveTodayKhmerDates(new Date(ty, tm - 1, td), { useKhmerNumerals });
  }, [liveTodayKey, useKhmerNumerals]);
  const defaults = useMemo(() => buildDefaultTeacherHrState(activeYear), [activeYear]);
  const rawSaved = adminReports?.[storageKey] || null;

  const state = useMemo(
    () => ({
      ...defaults,
      ...(rawSaved || {}),
      applications: Array.isArray(rawSaved?.applications) && rawSaved.applications.length > 0 ? rawSaved.applications : defaults.applications,
      certificates: Array.isArray(rawSaved?.certificates) && rawSaved.certificates.length > 0 ? rawSaved.certificates : defaults.certificates,
      teacherLeaves: Array.isArray(rawSaved?.teacherLeaves) && rawSaved.teacherLeaves.length > 0 ? rawSaved.teacherLeaves : defaults.teacherLeaves
    }),
    [defaults, rawSaved]
  );

  const resolveAppDates = useCallback(
    (rec) => {
      if (!rec) return rec;
      const isAuto = rec.autoLiveDate !== false;
      if (!isAuto) return rec;
      return {
        ...rec,
        autoLiveDate: true,
        lunarDate: liveToday.lunarDateText,
        solarDate: liveToday.solarDateMake,
        directorLunarDate: liveToday.lunarDateText,
        directorSolarDate: liveToday.solarDatePlace
      };
    },
    [liveToday]
  );
  const resolveCertDates = useCallback(
    (rec) => {
      if (!rec) return rec;
      const isAuto = rec.autoLiveDate !== false;
      if (!isAuto) return rec;
      return {
        ...rec,
        autoLiveDate: true,
        lunarDate: liveToday.lunarDateText,
        solarDate: liveToday.solarDatePlace
      };
    },
    [liveToday]
  );
  const resolveLeaveDates = useCallback(
    (rec) => {
      if (!rec) return rec;
      const isAuto = rec.autoLiveDate !== false;
      if (!isAuto) return rec;
      return {
        ...rec,
        autoLiveDate: true,
        lunarDate: liveToday.lunarDateText,
        solarDate: liveToday.solarDatePlace
      };
    },
    [liveToday]
  );

  const activeApp = useMemo(
    () => resolveAppDates(state.applications.find((x) => x.id === selectedIds.application) || state.applications[0]),
    [state.applications, selectedIds.application, resolveAppDates]
  );
  const activeCert = useMemo(
    () => resolveCertDates(state.certificates.find((x) => x.id === selectedIds.certificate) || state.certificates[0]),
    [state.certificates, selectedIds.certificate, resolveCertDates]
  );
  const activeLeave = useMemo(
    () => resolveLeaveDates(state.teacherLeaves.find((x) => x.id === selectedIds.leave) || state.teacherLeaves[0]),
    [state.teacherLeaves, selectedIds.leave, resolveLeaveDates]
  );

  const commit = useCallback(
    (nextState, msg) => {
      if (typeof onUpdateAdminReport !== 'function') return;
      onUpdateAdminReport(storageKey, nextState);
      if (msg) showToast(msg);
    },
    [onUpdateAdminReport, storageKey, showToast]
  );

  const activeSections =
    subTab === 'application' ? APP_EDIT_SECTIONS : subTab === 'certificate' ? CERT_EDIT_SECTIONS : LEAVE_EDIT_SECTIONS;

  const liveApp = isEditing && editor?.type === 'application' ? editor.form : activeApp;
  const liveCert = isEditing && editor?.type === 'certificate' ? editor.form : activeCert;
  const liveLeave = isEditing && editor?.type === 'leave' ? editor.form : activeLeave;

  const hasUnsaved = useMemo(() => {
    if (!isEditing || !editor || !draftBaselineJson) return false;
    return JSON.stringify(editor.form) !== draftBaselineJson;
  }, [isEditing, editor, draftBaselineJson]);

  const openEditor = useCallback(
    (isNew = false, initialSection = null) => {
      if (subTab === 'application') {
        const base = isNew
          ? { ...defaults.applications[0], id: `app-${Date.now()}` }
          : sanitizeTeacherRecordForEdit('application', activeApp);
        setEditor({ type: 'application', isNew, form: base });
        setDraftBaselineJson(isNew ? '' : JSON.stringify(base));
        setIsEditing(true);
        setActiveEditSection(initialSection || (isNew ? 'personal' : null));
      } else if (subTab === 'certificate') {
        const base = isNew
          ? {
              ...defaults.certificates[0],
              id: `cert-${Date.now()}`,
              docNoLine: '',
              nameKh: '',
              nameLatin: '',
              gender: '',
              dob: '',
              birthPlace: '',
              currentAddress: '',
              position: '',
              confirmParagraph: '',
              usageParagraph: '',
              lunarDate: '',
              solarDate: ''
            }
          : sanitizeTeacherRecordForEdit('certificate', activeCert);
        setEditor({ type: 'certificate', isNew, form: base });
        setDraftBaselineJson(isNew ? '' : JSON.stringify(base));
        setIsEditing(true);
        setActiveEditSection(initialSection || (isNew ? 'teacher' : null));
      } else {
        const base = isNew
          ? { ...defaults.teacherLeaves[0], id: `tleave-${Date.now()}` }
          : sanitizeTeacherRecordForEdit('leave', activeLeave);
        setEditor({ type: 'leave', isNew, form: base });
        setDraftBaselineJson(isNew ? '' : JSON.stringify(base));
        setIsEditing(true);
        setActiveEditSection(initialSection || (isNew ? 'teacher' : null));
      }
    },
    [subTab, defaults, activeApp, activeCert, activeLeave]
  );

  const handleCreateNewSheetFromBookmark = useCallback(() => {
    if (subTab === 'application') {
      const fresh = { ...defaults.applications[0], id: `app-${Date.now()}` };
      const nextList = [fresh, ...state.applications];
      commit({ ...state, applications: nextList }, 'បានបង្កើតក្រដាសពាក្យសុំបម្រើការងារថ្មី');
      setSelectedIds((p) => ({ ...p, application: fresh.id }));
      setEditor({ type: 'application', isNew: false, form: fresh });
      setDraftBaselineJson(JSON.stringify(fresh));
      setIsEditing(true);
      setActiveEditSection(null);
    } else if (subTab === 'certificate') {
      const fresh = {
        ...defaults.certificates[0],
        id: `cert-${Date.now()}`,
        docNoLine: '',
        nameKh: '',
        nameLatin: '',
        gender: '',
        dob: '',
        birthPlace: '',
        currentAddress: '',
        position: '',
        confirmParagraph: '',
        usageParagraph: '',
        lunarDate: '',
        solarDate: ''
      };
      const nextList = [fresh, ...state.certificates];
      commit({ ...state, certificates: nextList }, 'បានបង្កើតក្រដាសលិខិតបញ្ជាក់ថ្មី');
      setSelectedIds((p) => ({ ...p, certificate: fresh.id }));
      setEditor({ type: 'certificate', isNew: false, form: fresh });
      setDraftBaselineJson(JSON.stringify(fresh));
      setIsEditing(true);
      setActiveEditSection(null);
    } else {
      const fresh = { ...defaults.teacherLeaves[0], id: `tleave-${Date.now()}` };
      const nextList = [fresh, ...state.teacherLeaves];
      commit({ ...state, teacherLeaves: nextList }, 'បានបង្កើតក្រដាសពាក្យសុំច្បាប់ថ្មី');
      setSelectedIds((p) => ({ ...p, leave: fresh.id }));
      setEditor({ type: 'leave', isNew: false, form: fresh });
      setDraftBaselineJson(JSON.stringify(fresh));
      setIsEditing(true);
      setActiveEditSection(null);
    }
  }, [subTab, defaults, state, commit]);

  const selectEditSection = useCallback(
    (sectionId) => {
      if (!editor || editor.type !== subTab) {
        openEditor(false, sectionId);
        return;
      }
      setIsEditing(true);
      setActiveEditSection(sectionId);
    },
    [editor, subTab, openEditor]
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
      setEditor(null);
      setDraftBaselineJson('');
    },
    [hasUnsaved]
  );

  const handleSaveEditor = () => {
    if (!editor) return;
    if (editor.type === 'application') {
      const next = editor.isNew
        ? [editor.form, ...state.applications]
        : state.applications.map((x) => (x.id === editor.form.id ? editor.form : x));
      commit({ ...state, applications: next }, 'បានរក្សាទុកសំណុំឯកសារសុំបម្រើការងារ');
      setSelectedIds((p) => ({ ...p, application: editor.form.id }));
    } else if (editor.type === 'certificate') {
      const next = editor.isNew
        ? [editor.form, ...state.certificates]
        : state.certificates.map((x) => (x.id === editor.form.id ? editor.form : x));
      commit({ ...state, certificates: next }, 'បានរក្សាទុកវិញ្ញាបនបត្ររដ្ឋបាល');
      setSelectedIds((p) => ({ ...p, certificate: editor.form.id }));
    } else {
      const next = editor.isNew
        ? [editor.form, ...state.teacherLeaves]
        : state.teacherLeaves.map((x) => (x.id === editor.form.id ? editor.form : x));
      commit({ ...state, teacherLeaves: next }, 'បានរក្សាទុកពាក្យសុំច្បាប់គ្រូ');
      setSelectedIds((p) => ({ ...p, leave: editor.form.id }));
    }
    setEditor((prev) => (prev ? { ...prev, isNew: false } : null));
    setDraftBaselineJson(JSON.stringify(editor.form));
    setActiveEditSection(null);
  };

  const isDrawerOpen = Boolean(canEdit && isEditing && activeEditSection && editor && !isExportingPdf);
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
    const mapKey = subTab === 'application' ? 'applications' : subTab === 'certificate' ? 'certificates' : 'teacherLeaves';
    const curItem = targetItem || (subTab === 'application' ? activeApp : subTab === 'certificate' ? activeCert : activeLeave);
    if (state[mapKey].length <= 1) {
      alert('ត្រូវរក្សាទុកយ៉ាងហោចណាស់ ១ ឯកសារ!');
      return;
    }
    if (!window.confirm('តើបងពិតជាចង់លុបឯកសារនេះមែនទេ?')) return;
    const nextList = state[mapKey].filter((x) => x.id !== curItem.id);
    commit({ ...state, [mapKey]: nextList }, 'បានលុបឯកសាររួចរាល់');
    if (selectedIds[subTab] === curItem.id || !nextList.some((x) => x.id === selectedIds[subTab])) {
      setSelectedIds((p) => ({ ...p, [subTab]: nextList[0].id }));
    }
    if (editor?.form?.id === curItem.id) {
      closeEditMode(true);
    }
  };

  const docId = `printable-teacher-hr-${subTab}`;
  const offId = `offscreen-teacher-hr-${subTab}`;
  const fileBase =
    subTab === 'application'
      ? `ពាក្យសុំបម្រើការងារ_${appPart}_${activeYear}`
      : subTab === 'certificate'
        ? `វិញ្ញាបនបត្ររដ្ឋបាល_${activeCert.nameKh || activeYear}`
        : `ពាក្យសុំច្បាប់គ្រូ_${activeYear}`;

  const handleDownloadPdf = async () => {
    const el = document.getElementById(docId) || document.getElementById(offId);
    if (!el) return;
    setIsExportingPdf(true);
    try {
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      await exportElementToPdf(el, `${fileBase}.pdf`, { isMobile });
    } catch (err) {
      alert(err?.message || 'មិនអាចបង្កើតឯកសារ PDF បានទេ!');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownloadWord = async () => {
    if (subTab === 'certificate') {
      const fDocNo = formatOfficialDocNo(liveCert.docNoLine, { prefix: 'លេខ៖ ', suffix: ' ព.ប.ហ.ណ', fallbackDots: '.....................' });
      await exportGenericAdminDocToWord({
        fileName: `${fileBase}.docx`,
        orientation: 'portrait',
        bodySizePt: 11.5,
        mobileWysiwyg: isMobile,
        leftHeaderLines: [liveCert.ministryLine, liveCert.schoolLine, liveCert.districtLine, fDocNo],
        titleLines: ['វិញ្ញាបនបត្ររដ្ឋបាល', liveCert.certifierLine, 'សូមបញ្ជាក់ថា៖'],
        richParagraphs: [
          {
            text: `នាមត្រកូលនិងនាមខ្លួន ៖ **${displayFillable(liveCert.nameKh, '..............................')}** ជាអក្សរឡាតាំង ${displayFillable(liveCert.nameLatin, '..............................')} ភេទ ${displayFillable(liveCert.gender, '..........')}`,
            align: 'left',
            leftIndentTwips: 240
          },
          { text: `ថ្ងៃខែឆ្នាំកំណើត ៖ ${displayFillable(liveCert.dob, '.........-.........-.............')}`, align: 'left', leftIndentTwips: 240 },
          { text: `ទីកន្លែងកំណើត ៖ ${displayFillable(liveCert.birthPlace, '............................................................')}`, align: 'left', leftIndentTwips: 240 },
          { text: `អាសយដ្ឋានបច្ចុប្បន្ន ៖ ${displayFillable(liveCert.currentAddress, '............................................................')}`, align: 'left', leftIndentTwips: 240 },
          { text: `មុខតំណែង ៖ ${displayFillable(liveCert.position, '........................................')}`, align: 'left', leftIndentTwips: 240 },
          { text: `អង្គភាពបម្រើការងារ ៖ ${liveCert.workUnitLine1} ${liveCert.workUnitLine2}`, align: 'left', leftIndentTwips: 240 },
          { text: displayFillable(liveCert.confirmParagraph, '...............................................................................................................................។'), indent: true, align: 'both', spaceBefore: 80 },
          { text: displayFillable(liveCert.usageParagraph, '...............................................................................................................................។'), indent: true, align: 'both' },
          { text: liveCert.validityParagraph || '', indent: true, align: 'both' }
        ].filter((p) => String(p.text || '').trim()),
        signatures: {
          leftLines: [],
          rightLines: [
            { text: displayFillable(liveCert.lunarDate, 'ថ្ងៃ..................... ខែ............. ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០') },
            { text: displayFillable(liveCert.solarDate, `កំពង់ចាម ថ្ងៃទី.......... ខែ.......... ឆ្នាំ${toKhmerDigits(activeYear || '2026')}`) },
            { text: liveCert.signerTitle, moul: true, spaceBefore: 60 }
          ]
        }
      });
    } else if (subTab === 'application') {
      const yKh = liveApp.yearText || toKhmerDigits(activeYear || '2026');
      const fNameKh = displayFillable(liveApp.nameKh, '........................................');
      const fNameLatin = displayFillable(liveApp.nameLatin, '........................................');
      const fGender = displayFillable(liveApp.gender, '............');
      const fAge = displayFillable(liveApp.age, '........');
      const fNat = displayFillable(liveApp.nationality, 'ខ្មែរ');
      const fDob = displayFillable(liveApp.dob, '......... / ......... / .................');
      const fAddr = displayFillable(liveApp.currentAddress, 'ភូមិ.................. ឃុំ/សង្កាត់.................. ស្រុក/ក្រុង.................. ខេត្តកំពង់ចាម');
      const fLunar = displayFillable(liveApp.lunarDate, 'ថ្ងៃ..................... ខែ............. ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០');
      const fSolar = displayFillable(liveApp.solarDate, `ធ្វើនៅថ្ងៃទី.......... ខែ......... ឆ្នាំ${yKh}`);
      const fDirLunar = displayFillable(liveApp.directorLunarDate, 'ថ្ងៃ..................... ខែ............. ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០');
      const fDirSolar = displayFillable(liveApp.directorSolarDate, `ធ្វើនៅថ្ងៃទី.......... ខែ......... ឆ្នាំ${yKh}`);

      if (appPart === 'request') {
        await exportGenericAdminDocToWord({
          fileName: `${fileBase}.docx`,
          orientation: 'portrait',
          centeredKingdomHeader: true,
          bodySizePt: 11.5,
          mobileWysiwyg: isMobile,
          titleLines: ['ពាក្យសុំបម្រើការងារ', `ជាគ្រូបង្រៀនស្ម័គ្រចិត្ត ប្រចាំឆ្នាំ${yKh}`],
          richParagraphs: [
            {
              text: `ខ្ញុំបាទ/នាងខ្ញុំឈ្មោះ **${fNameKh}** ភេទ ${fGender} សញ្ជាតិ${fNat} ថ្ងៃខែឆ្នាំកំណើត៖ ${fDob} បច្ចុប្បន្នស្នាក់នៅ ${fAddr}។`,
              indent: true,
              align: 'both'
            },
            { text: 'សូមក្រាបថ្វាយបង្គំចូលមក', moul: true, align: 'center', spaceBefore: 60, spaceAfter: 20 },
            { text: 'ព្រះនាយកសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម', moul: true, align: 'center', spaceAfter: 80 },
            {
              labelMoul: 'កម្មវត្ថុ៖ ',
              text: `សំណើសុំចូលបម្រើការងារជាគ្រូបង្រៀនស្ម័គ្រចិត្តប្រចាំឆ្នាំ${yKh} ក្នុងក្រុមគ្រូបង្រៀននៃសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម។`,
              align: 'both'
            },
            { text: 'សូមជូនភ្ជាប់មកជាមួយនូវ ៖', bold: true, align: 'left', spaceBefore: 60, spaceAfter: 20 },
            { text: '- ប្រវត្តិរូបសង្ខេប ចំនួន ០២ ច្បាប់', align: 'left', leftIndentTwips: 420, spaceAfter: 20 },
            { text: '- កិច្ចសន្យា ចំនួន ០២ ច្បាប់', align: 'left', leftIndentTwips: 420, spaceAfter: 20 },
            { text: '- អត្តសញ្ញាណប័ណ្ណ (ថតចម្លង) ចំនួន ០២ ច្បាប់', align: 'left', leftIndentTwips: 420, spaceAfter: 20 },
            { text: '- រូបថត (៤×៦) ចំនួន ០២ សន្លឹក', align: 'left', leftIndentTwips: 420, spaceAfter: 20 },
            { text: '- សញ្ញាបត្រពាក់ព័ន្ធ (បើមាន) ចំនួន ..... សន្លឹក', align: 'left', leftIndentTwips: 420, spaceAfter: 20 },
            { text: '- រូបថត Digital (file JPG) ចំនួន ០១ file', align: 'left', leftIndentTwips: 420, spaceAfter: 40 }
          ],
          signatures: {
            leftLines: [
              { text: 'លេខ............................', sizePt: 10.5 },
              { text: 'បានឃើញ និងឯកភាព', moul: true, sizePt: 10.5 },
              { text: fDirLunar, sizePt: 10 },
              { text: fDirSolar, sizePt: 10 },
              { text: 'ព្រះនាយកសាលា', moul: true, sizePt: 11, spaceBefore: 50 }
            ],
            rightLines: [
              { text: fLunar, sizePt: 10 },
              { text: fSolar, sizePt: 10 },
              { text: 'ហត្ថលេខាសាមីខ្លួន', moul: true, sizePt: 11, spaceBefore: 50 }
            ]
          }
        });
      } else if (appPart === 'cv') {
        await exportGenericAdminDocToWord({
          fileName: `${fileBase}.docx`,
          orientation: 'portrait',
          headerLayout: 'kingdom_center_org_left',
          bodySizePt: 11.5,
          mobileWysiwyg: isMobile,
          leftHeaderLines: ['មន្ទីរធម្មការនិងសាសនាខេត្តកំពង់ចាម', 'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង'],
          titleLines: ['ប្រវត្តិរូបសង្ខេប'],
          richParagraphs: [
            { text: 'ក. ព័ត៌មានផ្ទាល់ខ្លួន', moul: true, align: 'left', spaceBefore: 60, spaceAfter: 30 },
            { text: `- គោត្តនាម និងនាម៖ **${fNameKh}**    ភេទ៖ ${fGender}    សញ្ជាតិ៖ ${fNat}`, align: 'left', leftIndentTwips: 260, spaceAfter: 30 },
            { text: `- អក្សរពុម្ពឡាតាំង៖ ${fNameLatin}`, align: 'left', leftIndentTwips: 260, spaceAfter: 30 },
            { text: `- ថ្ងៃខែឆ្នាំកំណើត៖ ${fDob}`, align: 'left', leftIndentTwips: 260, spaceAfter: 30 },
            {
              text: `- ទីកន្លែងកំណើត៖ ភូមិ${displayFillable(liveApp.birthVillage, '..................')} ឃុំ/សង្កាត់${displayFillable(liveApp.birthCommune, '..................')} ស្រុក/ក្រុង${displayFillable(liveApp.birthDistrict, '..................')} ខេត្ត${displayFillable(liveApp.birthProvince, '..................')}`,
              align: 'left',
              leftIndentTwips: 260,
              spaceAfter: 30
            },
            { text: `- កម្រិតវប្បធម៌៖ ${displayFillable(liveApp.education, '........................................')}`, align: 'left', leftIndentTwips: 260, spaceAfter: 30 },
            { text: `- លេខអត្តសញ្ញាណប័ណ្ណសញ្ជាតិខ្មែរ ឬលិខិតឆ្លងដែន/ឆាយា៖ ${displayFillable(liveApp.idCardNo, '........................................')}`, align: 'left', leftIndentTwips: 260, spaceAfter: 30 },
            { text: `- អង្គភាពបំពេញការងារ៖ ${liveApp.workUnit || ''}`, align: 'left', leftIndentTwips: 260, spaceAfter: 30 },
            { text: `- ស្ថានភាពគ្រូស្ម័គ្រចិត្ត៖ ${liveApp.staffStatus || ''}    ឆ្នាំ ${yKh}`, align: 'left', leftIndentTwips: 260, spaceAfter: 60 },
            { text: 'ខ. ព័ត៌មានទំនាក់ទំនង', moul: true, align: 'left', spaceBefore: 40, spaceAfter: 30 },
            { text: `- អាសយដ្ឋានបច្ចុប្បន្ន៖ ${fAddr}`, align: 'left', leftIndentTwips: 260, spaceAfter: 30 },
            { text: `- លេខទូរស័ព្ទ៖ ${displayFillable(liveApp.phone, '........................................')}`, align: 'left', leftIndentTwips: 260, spaceAfter: 30 },
            { text: `- អ៊ីម៉ែល (ប្រសិនបើមាន)៖ ${displayFillable(liveApp.email, '........................................')}`, align: 'left', leftIndentTwips: 260, spaceAfter: 80 },
            {
              text: 'ខ្ញុំបាទ/នាងខ្ញុំ/អាត្មាភាព សូមធានាអះអាងចំពោះព័ត៌មានខាងលើថា ពិតជាត្រឹមត្រូវប្រាកដមែន។',
              indent: true,
              align: 'both'
            }
          ],
          signatures: {
            leftLines: [],
            rightLines: [
              { text: fLunar, sizePt: 10.5 },
              { text: fSolar, sizePt: 10.5 },
              { text: 'ហត្ថលេខាសាមីខ្លួន', moul: true, sizePt: 11, spaceBefore: 50 }
            ]
          }
        });
      } else {
        await exportGenericAdminDocToWord({
          fileName: `${fileBase}.docx`,
          orientation: 'portrait',
          centeredKingdomHeader: true,
          bodySizePt: 11.5,
          mobileWysiwyg: isMobile,
          titleLines: ['កិច្ចសន្យាបម្រើការងារ', `ជាគ្រូបង្រៀនស្ម័គ្រចិត្ត ប្រចាំឆ្នាំ${yKh}`],
          richParagraphs: [
            {
              text: 'ព្រះនាយកសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ត្រូវបានទទួលស្គាល់ថាជា **ភាគី «ក»** ។',
              indent: true,
              align: 'both'
            },
            {
              text: `ឈ្មោះ **${fNameKh}** ភេទ ${fGender} អាយុ ${fAge} ឆ្នាំ សញ្ជាតិ${fNat} មានអាសយដ្ឋានបច្ចុប្បន្ននៅ ${fAddr} ត្រូវបានទទួលស្គាល់ថាជា **ភាគី «ខ»** ។`,
              indent: true,
              align: 'both'
            },
            { text: 'ភាគីទាំងពីរបានព្រមព្រៀងគ្នាធ្វើកិច្ចសន្យា ដូចខាងក្រោម ៖', bold: true, align: 'left', spaceBefore: 40, spaceAfter: 40 },
            {
              text: `**ប្រការ ១៖** ភាគី «ក» បានយល់ព្រមឱ្យភាគី «ខ» ចូលបម្រើការងារជាគ្រូបង្រៀនស្ម័គ្រចិត្ត សម្រាប់ឆ្នាំសិក្សា ${yKh} ។`,
              indent: true,
              align: 'both'
            },
            {
              text: '**ប្រការ ២៖** ភាគី «ខ» ត្រូវអនុវត្តភារកិច្ចរបស់ខ្លួន ក្នុងមុខងារជាគ្រូបង្រៀននៃសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ដោយគោរពតាមបទបញ្ជាផ្ទៃក្នុង វិន័យ និងកាលវិភាគបង្រៀនរបស់សាលាឱ្យបានខ្ជាប់ខ្ជួន។',
              indent: true,
              align: 'both'
            },
            {
              text: '**ប្រការ ៣៖** កិច្ចសន្យានេះធ្វើឡើងចំនួន ០២ ច្បាប់ដើម មានតម្លៃស្មើគ្នាចំពោះមុខច្បាប់ និងមានសុពលភាពចាប់ពីថ្ងៃចុះហត្ថលេខានេះតទៅ។',
              indent: true,
              align: 'both'
            }
          ],
          signatures: {
            centerDateLines: [
              { text: fLunar, sizePt: 10.5 },
              { text: fSolar, sizePt: 10.5 }
            ],
            noLeftPadTop: true,
            leftLines: [
              { text: 'ភាគី «ក»', moul: true, sizePt: 11 },
              { text: 'ព្រះនាយកសាលា', moul: true, sizePt: 10.8, spaceBefore: 40 }
            ],
            rightLines: [
              { text: 'ភាគី «ខ»', moul: true, sizePt: 11 },
              { text: 'សាមីខ្លួន', moul: true, sizePt: 10.8, spaceBefore: 40 }
            ]
          }
        });
      }
    } else {
      const cleanDays = cleanFillableInput(liveLeave.daysCount).replace(/\s*ថ្ងៃ\s*$/, '').trim() || '..........................';
      const fTeacher = displayFillable(liveLeave.teacherName, '.....................');
      const fGender = displayFillable(liveLeave.gender, '...........');
      const fPos = displayFillable(liveLeave.position, '..................');
      const fSubj = displayFillable(liveLeave.subjectOrClass, '...........................');
      const fFrom = displayFillable(liveLeave.fromDate, 'ថ្ងៃទី................. ខែ.............. ឆ្នាំ២០..........');
      const fTo = displayFillable(liveLeave.toDate, 'ថ្ងៃទី......... ខែ............. ឆ្នាំ២០..............');
      const fReason = displayFillable(liveLeave.reason, '.....................................................................................................................។');
      const fApprDays = displayFillable(liveLeave.approvedDaysText, '.........');
      const fLunar = displayFillable(liveLeave.lunarDate, 'ថ្ងៃ.......................... ខែ............... ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០');
      const fSolar = displayFillable(liveLeave.solarDate, `កំពង់ចាម ថ្ងៃទី.......... ខែ.......... ឆ្នាំ${toKhmerDigits(activeYear || '2026')}`);
      await exportGenericAdminDocToWord({
        fileName: `${fileBase}.docx`,
        orientation: 'portrait',
        centeredKingdomHeader: false,
        kingdomSizePt: DOC_TYPOGRAPHY.kingdom.wordPt,
        mottoSizePt: DOC_TYPOGRAPHY.motto.wordPt,
        leftHeaderSizePt: DOC_TYPOGRAPHY.orgLeft.wordPt,
        bodySizePt: DOC_TYPOGRAPHY.body.wordPt,
        mobileWysiwyg: isMobile,
        leftHeaderLines: [
          liveLeave.ministryLine || 'មន្ទីរធម្មការ និងសាសនាខេត្តកំពង់ចាម',
          liveLeave.schoolLine || 'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង',
          liveLeave.districtLine || 'ក្រុងកំពង់ចាម'
        ],
        titleLines: ['ពាក្យសុំច្បាប់ឈប់សម្រាក'],
        richParagraphs: [
          {
            text: `ខ្ញុំព្រះករុណា/ខ្ញុំបាទ/ឈ្មោះ **${fTeacher}** ភេទ ${fGender} ជា ${fPos} ពុទ្ធិកបឋមសិក្សាដែល ${fSubj} នៅសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម ខេត្តកំពង់ចាម។`,
            indent: true
          },
          { text: 'សូមក្រាបថ្វាយបង្គំ', moul: true, align: 'center', indent: false },
          { text: 'ព្រះនាយកសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង កំពង់ចាម', moul: true, align: 'center', indent: false },
          {
            labelMoul: 'កម្មវត្ថុ ៖ ',
            text: `សំណើសុំច្បាប់ឈប់សម្រាកពីការងារចំនួន ${cleanDays} ថ្ងៃ គិតចាប់ពី ${fFrom} ដល់ ${fTo} ។`,
            indent: false
          },
          { labelMoul: 'មូលហេតុ ៖ ', text: fReason, indent: false },
          {
            text: 'អាស្រ័យហេតុដូចបានប្រគេនជូនតាមកម្មវត្ថុខាងលើ សូម **ព្រះនាយក** មេត្តាអនុញ្ញាតច្បាប់ឱ្យខ្ញុំព្រះករុណា ខ្ញុំបាទ/នាងខ្ញុំ ដោយក្ដីអនុគ្រោះ។',
            indent: true
          },
          {
            text: 'សូមព្រះនាយក ព្រះមេត្តា ទទួលនូវការគោរពដ៏ខ្ពង់ខ្ពស់បំផុតអំពីខ្ញុំព្រះករុណា ខ្ញុំបាទ/នាងខ្ញុំ។',
            indent: true
          }
        ],
        signatures: {
          leftLines: [
            { text: 'បានឃើញនិង................', moul: true, sizePt: DOC_TYPOGRAPHY.motto.wordPt },
            { text: `អនុញ្ញាតច្បាប់ចំនួន${fApprDays}ថ្ងៃ`, sizePt: DOC_TYPOGRAPHY.signatureDate.wordPt },
            { text: 'នាយកសាលា', moul: true, sizePt: DOC_TYPOGRAPHY.signatureTitle.wordPt, spaceBefore: 60 }
          ],
          rightLines: [
            { text: fLunar, sizePt: DOC_TYPOGRAPHY.signatureDate.wordPt },
            { text: fSolar, sizePt: DOC_TYPOGRAPHY.signatureDate.wordPt },
            { text: 'ហត្ថលេខាសាមីខ្លួន', moul: true, sizePt: DOC_TYPOGRAPHY.signatureTitle.wordPt, spaceBefore: 60 }
          ]
        }
      });
    }
  };

  const showMobileCards = isMobile && !mobilePreviewA4;
  const fmtNum = (n) => (useKhmerNumerals ? toKhmerDigits(n) : String(n));
  const currentArchiveList =
    subTab === 'application' ? state.applications : subTab === 'certificate' ? state.certificates : state.teacherLeaves;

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
              <div style={{ width: 38, height: 38, borderRadius: 11, background: 'linear-gradient(135deg, #e11d48 0%, #be123c 100%)', color: '#ffffff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Briefcase size={19} />
              </div>
              <div style={{ minWidth: 0 }}>
                <h2 style={{ margin: 0, fontSize: 15.5, fontWeight: 800, color: '#0f172a', lineHeight: 1.3 }}>
                  សុំបម្រើការងារ/ច្បាប់គ្រូ
                </h2>
                <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 2 }}>
                  បម្រើការ ({fmtNum(state.applications.length)}) • បញ្ជាក់ ({fmtNum(state.certificates.length)}) • ច្បាប់ ({fmtNum(state.teacherLeaves.length)})
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              {onBackToMain && (
                <button type="button" onClick={onBackToMain} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, height: 32, padding: '0 12px', borderRadius: 999, border: '1px solid #cbd5e1', background: '#f8fafc', color: '#334155', fontSize: 12.2, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}>
                  <ArrowLeft size={14} /> <span>ត្រឡប់</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Row 1: 3 Full-Width Segmented Mode Tabs */}
        <div
          role="tablist"
          aria-label="ផ្នែកឯកសារគ្រូ"
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr 1fr',
            gap: isMobile ? 6 : 10,
            paddingBottom: 12,
            borderBottom: '1px solid #e2e8f0'
          }}
        >
          {[
            { id: 'application', label: isMobile ? 'សុំបម្រើការងារ' : 'ពាក្យសុំបម្រើការងារ (៣ ទម្រង់)', icon: Briefcase },
            { id: 'certificate', label: isMobile ? 'លិខិតបញ្ជាក់គ្រូ' : 'លិខិតបញ្ជាក់រដ្ឋបាលគ្រូ', icon: Award },
            { id: 'leave', label: isMobile ? 'សុំច្បាប់គ្រូ' : 'ពាក្យសុំច្បាប់គ្រូ', icon: CalendarOff }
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
                  gap: isMobile ? 4 : 7,
                  height: isMobile ? 36 : 40,
                  padding: isMobile ? '0 5px' : '0 14px',
                  borderRadius: 11,
                  border: `1.5px solid ${active ? '#be123c' : '#cbd5e1'}`,
                  background: active ? 'linear-gradient(135deg, #e11d48 0%, #be123c 100%)' : '#f8fafc',
                  color: active ? '#ffffff' : '#1e293b',
                  fontSize: isMobile ? 11.4 : 13.5,
                  fontWeight: 800,
                  fontFamily: 'inherit',
                  whiteSpace: 'nowrap',
                  cursor: 'pointer',
                  boxShadow: active ? '0 3px 9px rgba(225, 29, 72, 0.25)' : 'none'
                }}
              >
                <Icon size={isMobile ? 13.5 : 15} style={{ flexShrink: 0 }} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Row 2 (Centered): Clean Actions + Joined Export Pill Strip (Archive list moved to Right Bookmark Ribbon) */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: isMobile ? 8 : 12, marginTop: 11 }}>
          {canEdit && (
            <button
              type="button"
              onClick={() => (isEditing ? closeEditMode(false) : openEditor(false))}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: isEditing ? '#0f172a' : '#e11d48', border: 'none', color: '#ffffff', padding: isMobile ? '7px 12px' : '8px 14px', borderRadius: 8, fontSize: 12.5, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}
            >
              <Edit3 size={14} /> {isEditing ? 'បិទ Edit Mode' : 'បំពេញ/កែព័ត៌មាន'}
            </button>
          )}

          <JoinedExportBar
            isMobile={isMobile}
            canExportOffice={canExportOffice}
            canDownloadPdf={canDownloadPdf}
            onDownloadWord={handleDownloadWord}
            onDownloadPdf={handleDownloadPdf}
            onPrint={onPrint}
            isExportingPdf={isExportingPdf}
            reportTitle={fileBase}
          />
        </div>

        {/* Row 3 (Centered): Sub-Form Pills for the 3 forms inside Application */}
        {subTab === 'application' && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7, flexWrap: 'wrap', marginTop: 11, paddingTop: 11, borderTop: '1px dashed #e2e8f0' }}>
            {[
              { id: 'request', label: '១. ពាក្យសុំបម្រើការងារ' },
              { id: 'cv', label: '២. ប្រវត្តិរូបសង្ខេប (CV)' },
              { id: 'contract', label: '៣. កិច្ចសន្យាបម្រើការងារ' }
            ].map((p) => {
              const active = appPart === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setAppPart(p.id)}
                  style={{
                    padding: isMobile ? '6px 10px' : '7px 14px',
                    borderRadius: 10,
                    border: `1.5px solid ${active ? '#be123c' : '#cbd5e1'}`,
                    background: active ? 'linear-gradient(135deg, #e11d48 0%, #be123c 100%)' : '#f8fafc',
                    color: active ? '#ffffff' : '#1e293b',
                    fontSize: 12.4,
                    fontWeight: 700,
                    fontFamily: 'inherit',
                    cursor: 'pointer'
                  }}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Image-2 Gold-Standard Edit Mode Bar + Docked Section Drawer */}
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
              if (editor?.isNew) {
                closeEditMode(true);
              } else {
                const base =
                  subTab === 'application' ? { ...activeApp } : subTab === 'certificate' ? { ...activeCert } : { ...activeLeave };
                setEditor({ type: subTab, isNew: false, form: base });
                setDraftBaselineJson(JSON.stringify(base));
                setActiveEditSection(null);
              }
            }}
            theme="amber"
            headerHeight={headerHeight}
            drawerWidthPx={pcDockedLayout.isDocked ? pcDockedLayout.drawerWidth : null}
            hasUnsavedChanges={hasUnsaved}
          >
            {/* Application (3-in-1) Sections */}
            {editor?.type === 'application' && activeEditSection === 'personal' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {sharedTeacherRoster.length > 0 && (
                  <div>
                    <label style={labelStyle}>ជ្រើសឈ្មោះគ្រូពីបញ្ជីរួម (Auto-Sync)</label>
                    <select
                      value=""
                      onChange={(e) => {
                        const picked = sharedTeacherRoster.find((t) => t.name === e.target.value);
                        if (!picked) return;
                        setEditor((p) => ({
                          ...p,
                          form: {
                            ...p.form,
                            nameKh: picked.name,
                            gender: picked.gender || p.form.gender || '',
                            phone: picked.phone || p.form.phone || ''
                          }
                        }));
                      }}
                      style={{ ...inputStyle, background: '#fffbeb', borderColor: '#fde68a' }}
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
                <div><label style={labelStyle}>ឆ្នាំសិក្សា</label><input type="text" placeholder="ឧ. ២០២៦" value={editor.form.yearText || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, yearText: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>គោត្តនាម-នាម (ខ្មែរ)</label><input type="text" placeholder="វាយឈ្មោះគ្រូ (ទុកទទេ = ចេញចំណុច....)" value={editor.form.nameKh || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, nameKh: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>អក្សរពុម្ពឡាតាំង</label><input type="text" placeholder="ឧ. SOK DARA" value={editor.form.nameLatin || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, nameLatin: e.target.value } }))} style={inputStyle} /></div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                  <div><label style={labelStyle}>ភេទ</label><input type="text" placeholder="បព្វជិត / ប្រុស / ស្រី" value={editor.form.gender || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, gender: e.target.value } }))} style={inputStyle} /></div>
                  <div><label style={labelStyle}>អាយុ</label><input type="text" placeholder="ឧ. ២៥" value={editor.form.age || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, age: e.target.value } }))} style={inputStyle} /></div>
                  <div><label style={labelStyle}>សញ្ជាតិ</label><input type="text" placeholder="ខ្មែរ" value={editor.form.nationality || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, nationality: e.target.value } }))} style={inputStyle} /></div>
                </div>
                <div><label style={labelStyle}>ថ្ងៃខែឆ្នាំកំណើត</label><input type="text" placeholder="ឧ. ០១ / កុម្ភៈ / ២០០០" value={editor.form.dob || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, dob: e.target.value } }))} style={inputStyle} /></div>
              </div>
            )}
            {editor?.type === 'application' && activeEditSection === 'birth_edu' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div><label style={labelStyle}>ភូមិកំណើត</label><input type="text" placeholder="ឈ្មោះភូមិ" value={editor.form.birthVillage || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, birthVillage: e.target.value } }))} style={inputStyle} /></div>
                  <div><label style={labelStyle}>ឃុំ/សង្កាត់កំណើត</label><input type="text" placeholder="ឈ្មោះឃុំ/សង្កាត់" value={editor.form.birthCommune || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, birthCommune: e.target.value } }))} style={inputStyle} /></div>
                  <div><label style={labelStyle}>ស្រុក/ក្រុងកំណើត</label><input type="text" placeholder="ឈ្មោះស្រុក/ក្រុង" value={editor.form.birthDistrict || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, birthDistrict: e.target.value } }))} style={inputStyle} /></div>
                  <div><label style={labelStyle}>ខេត្តកំណើត</label><input type="text" placeholder="ឧ. កំពង់ចាម" value={editor.form.birthProvince || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, birthProvince: e.target.value } }))} style={inputStyle} /></div>
                </div>
                <div><label style={labelStyle}>កម្រិតវប្បធម៌</label><input type="text" placeholder="ឧ. បរិញ្ញាបត្រ / ពុទ្ធិកមធ្យមសិក្សា" value={editor.form.education || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, education: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>លេខអត្តសញ្ញាណប័ណ្ណ/ឆាយា</label><input type="text" placeholder="វាយលេខអត្តសញ្ញាណប័ណ្ណ ឬឆាយា" value={editor.form.idCardNo || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, idCardNo: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>ស្ថានភាពគ្រូ</label><input type="text" placeholder="ថ្មី / ចាស់" value={editor.form.staffStatus || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, staffStatus: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>អង្គភាពបំពេញការងារ</label><input type="text" placeholder="អង្គភាពបំពេញការងារ" value={editor.form.workUnit || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, workUnit: e.target.value } }))} style={inputStyle} /></div>
              </div>
            )}
            {editor?.type === 'application' && activeEditSection === 'contact' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div><label style={labelStyle}>អាសយដ្ឋានបច្ចុប្បន្ន</label><input type="text" placeholder="ឧ. ភូមិបឹងបាសាក់ សង្កាត់សំបួរមាស ក្រុងកំពង់ចាម ខេត្តកំពង់ចាម" value={editor.form.currentAddress || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, currentAddress: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>លេខទូរស័ព្ទ</label><input type="text" placeholder="ឧ. 012 345 678" value={editor.form.phone || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, phone: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>អ៊ីម៉ែល</label><input type="text" placeholder="ឧ. teacher@gmail.com" value={editor.form.email || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, email: e.target.value } }))} style={inputStyle} /></div>
              </div>
            )}
            {editor?.type === 'application' && activeEditSection === 'signatures' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '6px 10px', borderRadius: 8, background: editor.form.autoLiveDate !== false ? '#ecfdf5' : '#fffbeb', border: `1px solid ${editor.form.autoLiveDate !== false ? '#86efac' : '#fcd34d'}`, fontSize: 12 }}>
                  <span style={{ color: editor.form.autoLiveDate !== false ? '#065f46' : '#92400e', fontWeight: 700 }}>
                    {editor.form.autoLiveDate !== false ? '✅ Auto តាមថ្ងៃនេះ (ចន្ទគតិ + សុរិយគតិ)' : '✏️ កាលបរិច្ឆេទកំណត់ដោយដៃ'}
                  </span>
                  {editor.form.autoLiveDate === false && (
                    <button type="button" onClick={() => setEditor((p) => ({ ...p, form: resolveAppDates({ ...p.form, autoLiveDate: true }) }))} style={{ border: '1px solid #059669', background: '#ffffff', color: '#047857', borderRadius: 6, padding: '3px 8px', fontSize: 11.5, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>🔄 Auto ថ្ងៃនេះ</button>
                  )}
                </div>
                <div><label style={labelStyle}>ថ្ងៃចន្ទគតិ (សាមីខ្លួន)</label><input type="text" placeholder="ទុកទទេ = ចេញបន្ទាត់ចំណុចស្វ័យប្រវត្តិ" value={editor.form.lunarDate || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, autoLiveDate: false, lunarDate: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>ថ្ងៃសុរិយគតិ (សាមីខ្លួន)</label><input type="text" placeholder="ឧ. ធ្វើនៅថ្ងៃទី១៥ ខែមេសា ឆ្នាំ២០២៦" value={editor.form.solarDate || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, autoLiveDate: false, solarDate: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>ថ្ងៃចន្ទគតិ (នាយកសាលា)</label><input type="text" placeholder="ទុកទទេ = ចេញបន្ទាត់ចំណុចស្វ័យប្រវត្តិ" value={editor.form.directorLunarDate || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, autoLiveDate: false, directorLunarDate: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>ថ្ងៃសុរិយគតិ (នាយកសាលា)</label><input type="text" placeholder="ឧ. កំពង់ចាម ថ្ងៃទី១៦ ខែមេសា ឆ្នាំ២០២៦" value={editor.form.directorSolarDate || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, autoLiveDate: false, directorSolarDate: e.target.value } }))} style={inputStyle} /></div>
              </div>
            )}

            {/* Certificate Sections */}
            {editor?.type === 'certificate' && activeEditSection === 'header' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div><label style={labelStyle}>មន្ទីរ / ស្ថាប័ន</label><input type="text" value={editor.form.ministryLine || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, ministryLine: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>ឈ្មោះសាលា</label><input type="text" value={editor.form.schoolLine || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, schoolLine: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>ក្រុង / ខេត្ត</label><input type="text" value={editor.form.districtLine || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, districtLine: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>លេខលិខិត (វាយតែលេខ ឧ. ០១២/២៦)</label><input type="text" placeholder="ទុកទទេ = លេខ៖ .....................ព.ប.ហ.ណ" value={editor.form.docNoLine || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, docNoLine: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>អ្នកបញ្ជាក់ (ខាងក្រោមចំណងជើង)</label><input type="text" value={editor.form.certifierLine || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, certifierLine: e.target.value } }))} style={inputStyle} /></div>
              </div>
            )}
            {editor?.type === 'certificate' && activeEditSection === 'teacher' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {sharedTeacherRoster.length > 0 && (
                  <div>
                    <label style={labelStyle}>ជ្រើសឈ្មោះគ្រូពីបញ្ជីរួម (Auto-Sync)</label>
                    <select
                      value=""
                      onChange={(e) => {
                        const picked = sharedTeacherRoster.find((t) => t.name === e.target.value);
                        if (!picked) return;
                        setEditor((p) => ({
                          ...p,
                          form: {
                            ...p.form,
                            nameKh: picked.name,
                            gender: picked.gender || p.form.gender || '',
                            position: picked.role || p.form.position || ''
                          }
                        }));
                      }}
                      style={{ ...inputStyle, background: '#fffbeb', borderColor: '#fde68a' }}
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
                <div><label style={labelStyle}>គោត្តនាម-នាម (ខ្មែរ)</label><input type="text" placeholder="វាយឈ្មោះគ្រូ" value={editor.form.nameKh || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, nameKh: e.target.value } }))} style={inputStyle} /></div>
                <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 0.8fr', gap: 8 }}>
                  <div><label style={labelStyle}>អក្សរឡាតាំង</label><input type="text" placeholder="ឧ. YOU PHANIT" value={editor.form.nameLatin || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, nameLatin: e.target.value } }))} style={inputStyle} /></div>
                  <div><label style={labelStyle}>ភេទ</label><input type="text" placeholder="ប្រុស / ស្រី / បព្វជិត" value={editor.form.gender || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, gender: e.target.value } }))} style={inputStyle} /></div>
                </div>
                <div><label style={labelStyle}>ថ្ងៃខែឆ្នាំកំណើត</label><input type="text" placeholder="ឧ. ០១-កុម្ភៈ-២០០០" value={editor.form.dob || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, dob: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>ទីកន្លែងកំណើត</label><input type="text" placeholder="ភូមិ ឃុំ ស្រុក ខេត្ត" value={editor.form.birthPlace || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, birthPlace: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>អាសយដ្ឋានបច្ចុប្បន្ន</label><input type="text" placeholder="ភូមិ ឃុំ/សង្កាត់ ក្រុង ខេត្ត" value={editor.form.currentAddress || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, currentAddress: e.target.value } }))} style={inputStyle} /></div>
              </div>
            )}
            {editor?.type === 'certificate' && activeEditSection === 'work' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div><label style={labelStyle}>មុខតំណែង</label><input type="text" placeholder="ឧ. គ្រូជាប់កិច្ចសន្យា (ទុកទទេ = ចេញចំណុច....)" value={editor.form.position || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, position: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>អង្គភាព (បន្ទាត់ទី ១)</label><input type="text" value={editor.form.workUnitLine1 || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, workUnitLine1: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>អង្គភាព (បន្ទាត់ទី ២)</label><input type="text" value={editor.form.workUnitLine2 || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, workUnitLine2: e.target.value } }))} style={inputStyle} /></div>
              </div>
            )}
            {editor?.type === 'certificate' && activeEditSection === 'confirm' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div>
                  <label style={labelStyle}>ឃ្លាបញ្ជាក់</label>
                  <KhmerRichTextarea rows={3} placeholder="ឧ. ពិតជាគ្រូជាប់កិច្ចសន្យារបស់មន្ទីរធម្មការ... (ទុកទទេ = ចេញចំណុច....)" value={editor.form.confirmParagraph || ''} onChange={(val) => setEditor((p) => ({ ...p, form: { ...p.form, confirmParagraph: val } }))} />
                </div>
                <div>
                  <label style={labelStyle}>គោលបំណងប្រើប្រាស់</label>
                  <KhmerRichTextarea rows={3} placeholder="ឧ. វិញ្ញាបនបត្ររដ្ឋបាលនេះត្រូវបានចេញជូនសាមីខ្លួន... (ទុកទទេ = ចេញចំណុច....)" value={editor.form.usageParagraph || ''} onChange={(val) => setEditor((p) => ({ ...p, form: { ...p.form, usageParagraph: val } }))} />
                </div>
                <div>
                  <label style={labelStyle}>សុពលភាពលិខិត</label>
                  <KhmerRichTextarea rows={2} value={editor.form.validityParagraph || ''} onChange={(val) => setEditor((p) => ({ ...p, form: { ...p.form, validityParagraph: val } }))} />
                </div>
              </div>
            )}
            {editor?.type === 'certificate' && activeEditSection === 'signatures' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '6px 10px', borderRadius: 8, background: editor.form.autoLiveDate !== false ? '#ecfdf5' : '#fffbeb', border: `1px solid ${editor.form.autoLiveDate !== false ? '#86efac' : '#fcd34d'}`, fontSize: 12 }}>
                  <span style={{ color: editor.form.autoLiveDate !== false ? '#065f46' : '#92400e', fontWeight: 700 }}>
                    {editor.form.autoLiveDate !== false ? '✅ Auto តាមថ្ងៃនេះ (ចន្ទគតិ + សុរិយគតិ)' : '✏️ កាលបរិច្ឆេទកំណត់ដោយដៃ'}
                  </span>
                  {editor.form.autoLiveDate === false && (
                    <button type="button" onClick={() => setEditor((p) => ({ ...p, form: resolveCertDates({ ...p.form, autoLiveDate: true }) }))} style={{ border: '1px solid #059669', background: '#ffffff', color: '#047857', borderRadius: 6, padding: '3px 8px', fontSize: 11.5, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>🔄 Auto ថ្ងៃនេះ</button>
                  )}
                </div>
                <div><label style={labelStyle}>ថ្ងៃចន្ទគតិ</label><input type="text" placeholder="ឧ. ថ្ងៃពុធ ៧កើត ខែមិគសិរ..." value={editor.form.lunarDate || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, autoLiveDate: false, lunarDate: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>ថ្ងៃសុរិយគតិ</label><input type="text" placeholder="ឧ. កំពង់ចាម ថ្ងៃទី១៦ ខែធ្នូ ឆ្នាំ២០២៦" value={editor.form.solarDate || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, autoLiveDate: false, solarDate: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>តួនាទីអ្នកចុះហត្ថលេខា</label><input type="text" value={editor.form.signerTitle || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, signerTitle: e.target.value } }))} style={inputStyle} /></div>
              </div>
            )}

            {/* Leave Sections */}
            {editor?.type === 'leave' && activeEditSection === 'teacher' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {sharedTeacherRoster.length > 0 && (
                  <div>
                    <label style={labelStyle}>ជ្រើសឈ្មោះគ្រូពីបញ្ជីរួម (Auto-Sync)</label>
                    <select
                      value=""
                      onChange={(e) => {
                        const picked = sharedTeacherRoster.find((t) => t.name === e.target.value);
                        if (!picked) return;
                        setEditor((p) => ({
                          ...p,
                          form: {
                            ...p.form,
                            teacherName: picked.name,
                            gender: picked.gender || p.form.gender || '',
                            position: picked.role || p.form.position || '',
                            phone: picked.phone || p.form.phone || ''
                          }
                        }));
                      }}
                      style={{ ...inputStyle, background: '#fffbeb', borderColor: '#fde68a' }}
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
                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 8 }}>
                  <div><label style={labelStyle}>ឈ្មោះគ្រូសុំច្បាប់</label><input type="text" placeholder="វាយឈ្មោះគ្រូ" value={editor.form.teacherName || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, teacherName: e.target.value } }))} style={inputStyle} /></div>
                  <div><label style={labelStyle}>ភេទ</label><input type="text" placeholder="បព្វជិត / ប្រុស / ស្រី" value={editor.form.gender || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, gender: e.target.value } }))} style={inputStyle} /></div>
                </div>
                <div><label style={labelStyle}>មុខតំណែង</label><input type="text" placeholder="ឧ. គ្រូបង្រៀន" value={editor.form.position || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, position: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>មុខវិជ្ជា / ថ្នាក់បង្រៀន</label><input type="text" placeholder="ឧ. បង្រៀនថ្នាក់ទី១" value={editor.form.subjectOrClass || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, subjectOrClass: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>លេខទូរស័ព្ទ</label><input type="text" placeholder="ឧ. 012 345 678" value={editor.form.phone || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, phone: e.target.value } }))} style={inputStyle} /></div>
              </div>
            )}
            {editor?.type === 'leave' && activeEditSection === 'leave_detail' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div><label style={labelStyle}>ចំនួនថ្ងៃ</label><input type="text" placeholder="ឧ. ២" value={editor.form.daysCount || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, daysCount: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>ចាប់ពីថ្ងៃ</label><input type="text" placeholder="ឧ. ថ្ងៃទី១៥ ខែសីហា ឆ្នាំ២០២៦" value={editor.form.fromDate || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, fromDate: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>ដល់ថ្ងៃ</label><input type="text" placeholder="ឧ. ថ្ងៃទី១៦ ខែសីហា ឆ្នាំ២០២៦" value={editor.form.toDate || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, toDate: e.target.value } }))} style={inputStyle} /></div>
                <div>
                  <label style={labelStyle}>មូលហេតុសុំច្បាប់</label>
                  <KhmerRichTextarea rows={4} placeholder="វាយមូលហេតុសុំច្បាប់ (ទុកទទេ = ចេញបន្ទាត់ចំណុច....)" value={editor.form.reason || ''} onChange={(val) => setEditor((p) => ({ ...p, form: { ...p.form, reason: val } }))} />
                </div>
              </div>
            )}
            {editor?.type === 'leave' && activeEditSection === 'signatures' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '6px 10px', borderRadius: 8, background: editor.form.autoLiveDate !== false ? '#ecfdf5' : '#fffbeb', border: `1px solid ${editor.form.autoLiveDate !== false ? '#86efac' : '#fcd34d'}`, fontSize: 12 }}>
                  <span style={{ color: editor.form.autoLiveDate !== false ? '#065f46' : '#92400e', fontWeight: 700 }}>
                    {editor.form.autoLiveDate !== false ? '✅ Auto តាមថ្ងៃនេះ (ចន្ទគតិ + សុរិយគតិ)' : '✏️ កាលបរិច្ឆេទកំណត់ដោយដៃ'}
                  </span>
                  {editor.form.autoLiveDate === false && (
                    <button type="button" onClick={() => setEditor((p) => ({ ...p, form: resolveLeaveDates({ ...p.form, autoLiveDate: true }) }))} style={{ border: '1px solid #059669', background: '#ffffff', color: '#047857', borderRadius: 6, padding: '3px 8px', fontSize: 11.5, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>🔄 Auto ថ្ងៃនេះ</button>
                  )}
                </div>
                <div><label style={labelStyle}>ថ្ងៃចន្ទគតិ</label><input type="text" placeholder="ទុកទទេ = ចេញបន្ទាត់ចំណុចស្វ័យប្រវត្តិ" value={editor.form.lunarDate || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, autoLiveDate: false, lunarDate: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>ថ្ងៃសុរិយគតិ</label><input type="text" placeholder="ឧ. កំពង់ចាម ថ្ងៃទី១៦ ខែធ្នូ ឆ្នាំ២០២៦" value={editor.form.solarDate || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, autoLiveDate: false, solarDate: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>អនុញ្ញាតច្បាប់ចំនួន (...ថ្ងៃ)</label><input type="text" placeholder="ឧ. ២ (ទុកទទេ = .........)" value={editor.form.approvedDaysText || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, approvedDaysText: e.target.value } }))} style={inputStyle} /></div>
              </div>
            )}
          </ReportSectionDrawer>
        </>
      )}

      {/* Mobile Bookmark Strip (Horizontal ribbon tabs above Cards / A4 Preview) */}
      {isMobile && (
        <RightPaperBookmarkRail
          isMobile
          items={currentArchiveList}
          activeId={(subTab === 'application' ? activeApp : subTab === 'certificate' ? activeCert : activeLeave)?.id || ''}
          onSelect={(id) => {
            closeEditMode(true);
            setSelectedIds((p) => ({ ...p, [subTab]: id }));
          }}
          onAddNew={canEdit ? handleCreateNewSheetFromBookmark : null}
          onDelete={canEdit ? handleDeleteArchiveItem : null}
          canEdit={canEdit}
          useKhmerNumerals={useKhmerNumerals}
          accent="rose"
          addLabel="+ ក្រដាសថ្មី"
          getLabel={(item) => getBookmarkItemLabel([item.nameKh, item.teacherName], 'ក្រដាសទទេ')}
        />
      )}

      {/* Main Content */}
      {showMobileCards ? (
        <>
          <div className="no-print" style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 14, padding: 14, display: 'flex', flexDirection: 'column', gap: 8, marginBottom: isMobile && isDrawerOpen ? '52vh' : 0 }}>
            {subTab === 'application' && (
              <>
                <div style={{ fontFamily: MOUL_FONT, fontSize: 14, color: '#be123c', textAlign: 'center' }}>
                  {appPart === 'request' ? 'ពាក្យសុំបម្រើការងារគ្រូស្ម័គ្រចិត្ត' : appPart === 'cv' ? 'ប្រវត្តិរូបសង្ខេប (CV)' : 'កិច្ចសន្យាបម្រើការងារ'}
                </div>
                <ReportEditableZone editMode={canEdit && isEditing} canEdit={canEdit} sectionId="personal" label="ព័ត៌មានផ្ទាល់ខ្លួន" activeSectionId={activeEditSection} onSelectSection={selectEditSection} isMobile>
                  <div style={{ fontSize: 13, color: '#1e293b', lineHeight: 1.75 }}>
                    <div><strong>ឈ្មោះ៖</strong> {displayFillable(liveApp.nameKh, '— មិនទាន់បំពេញ —')} {liveApp.nameLatin ? `(${liveApp.nameLatin})` : ''}</div>
                    <div><strong>ភេទ៖</strong> {displayFillable(liveApp.gender, '—')} • <strong>ថ្ងៃកំណើត៖</strong> {displayFillable(liveApp.dob, '—')}</div>
                  </div>
                </ReportEditableZone>
                <ReportEditableZone editMode={canEdit && isEditing} canEdit={canEdit} sectionId="birth_edu" label="កំណើត & វប្បធម៌" activeSectionId={activeEditSection} onSelectSection={selectEditSection} isMobile>
                  <div style={{ fontSize: 13, color: '#1e293b', lineHeight: 1.75 }}>
                    <div><strong>កម្រិតវប្បធម៌៖</strong> {displayFillable(liveApp.education, '—')}</div>
                  </div>
                </ReportEditableZone>
                <ReportEditableZone editMode={canEdit && isEditing} canEdit={canEdit} sectionId="contact" label="ទំនាក់ទំនង" activeSectionId={activeEditSection} onSelectSection={selectEditSection} isMobile>
                  <div style={{ fontSize: 13, color: '#1e293b', lineHeight: 1.75 }}>
                    <div><strong>អាសយដ្ឋាន៖</strong> {displayFillable(liveApp.currentAddress, '—')}</div>
                    <div><strong>ទូរស័ព្ទ៖</strong> {displayFillable(liveApp.phone, '—')}</div>
                  </div>
                </ReportEditableZone>
              </>
            )}
            {subTab === 'certificate' && (
              <>
                <div style={{ fontFamily: MOUL_FONT, fontSize: 14.5, color: '#be123c', textAlign: 'center' }}>វិញ្ញាបនបត្ររដ្ឋបាល</div>
                <ReportEditableZone editMode={canEdit && isEditing} canEdit={canEdit} sectionId="teacher" label="ព័ត៌មានគ្រូ" activeSectionId={activeEditSection} onSelectSection={selectEditSection} isMobile>
                  <div style={{ fontSize: 13, color: '#1e293b', lineHeight: 1.75 }}>
                    <div><strong>ឈ្មោះ៖</strong> {displayFillable(liveCert.nameKh, '— មិនទាន់បំពេញ —')} {liveCert.nameLatin ? `(${liveCert.nameLatin})` : ''} • {displayFillable(liveCert.gender, '—')}</div>
                    <div><strong>ថ្ងៃកំណើត៖</strong> {displayFillable(liveCert.dob, '—')}</div>
                    <div><strong>ទីកន្លែងកំណើត៖</strong> {displayFillable(liveCert.birthPlace, '—')}</div>
                    <div><strong>អាសយដ្ឋាន៖</strong> {displayFillable(liveCert.currentAddress, '—')}</div>
                  </div>
                </ReportEditableZone>
                <ReportEditableZone editMode={canEdit && isEditing} canEdit={canEdit} sectionId="work" label="តំណែង & អង្គភាព" activeSectionId={activeEditSection} onSelectSection={selectEditSection} isMobile>
                  <div style={{ fontSize: 13, color: '#1e293b', lineHeight: 1.75 }}>
                    <div><strong>មុខតំណែង៖</strong> {displayFillable(liveCert.position, '—')}</div>
                  </div>
                </ReportEditableZone>
              </>
            )}
            {subTab === 'leave' && (
              <>
                <div style={{ fontFamily: MOUL_FONT, fontSize: 14.5, color: '#be123c', textAlign: 'center' }}>ពាក្យសុំច្បាប់ឈប់សម្រាក</div>
                <ReportEditableZone editMode={canEdit && isEditing} canEdit={canEdit} sectionId="teacher" label="ព័ត៌មានគ្រូ" activeSectionId={activeEditSection} onSelectSection={selectEditSection} isMobile>
                  <div style={{ fontSize: 13, color: '#1e293b', lineHeight: 1.75 }}>
                    <div><strong>គ្រូ៖</strong> {displayFillable(liveLeave.teacherName, '— មិនទាន់បំពេញ —')} ({displayFillable(liveLeave.position, '—')})</div>
                  </div>
                </ReportEditableZone>
                <ReportEditableZone editMode={canEdit && isEditing} canEdit={canEdit} sectionId="leave_detail" label="រយៈពេល & មូលហេតុ" activeSectionId={activeEditSection} onSelectSection={selectEditSection} isMobile>
                  <div style={{ fontSize: 13, color: '#1e293b', lineHeight: 1.75 }}>
                    <div><strong>រយៈពេល៖</strong> {displayFillable(liveLeave.daysCount, '—')} ({displayFillable(liveLeave.fromDate, '—')} → {displayFillable(liveLeave.toDate, '—')})</div>
                    <div><strong>មូលហេតុ៖</strong> <KhmerInlineFormatted text={displayFillable(liveLeave.reason, '—')} /></div>
                  </div>
                </ReportEditableZone>
              </>
            )}
          </div>
          <div className="offscreen-print-container" aria-hidden="true">
            {subTab === 'application' ? (
              <OfficialTeacherAppDoc id={offId} app={liveApp} formPart={appPart} />
            ) : subTab === 'certificate' ? (
              <OfficialAdminCertificateDoc id={offId} cert={liveCert} />
            ) : (
              <OfficialTeacherLeaveDoc id={offId} leave={liveLeave} />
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
                  items={currentArchiveList}
                  activeId={(subTab === 'application' ? activeApp : subTab === 'certificate' ? activeCert : activeLeave)?.id || ''}
                  onSelect={(id) => {
                    closeEditMode(true);
                    setSelectedIds((p) => ({ ...p, [subTab]: id }));
                  }}
                  onAddNew={canEdit ? handleCreateNewSheetFromBookmark : null}
                  onDelete={canEdit ? handleDeleteArchiveItem : null}
                  canEdit={canEdit}
                  isDrawerOpen={isDrawerOpen}
                  useKhmerNumerals={useKhmerNumerals}
                  accent="rose"
                  addLabel="+ ក្រដាសថ្មី"
                  getLabel={(item) => getBookmarkItemLabel([item.nameKh, item.teacherName], 'ក្រដាសទទេ')}
                />
              ) : null
            }
          >
            {subTab === 'application' ? (
              <OfficialTeacherAppDoc
                id={docId}
                app={liveApp}
                formPart={appPart}
                editMode={canEdit && isEditing && !isExportingPdf}
                canEdit={canEdit && !isExportingPdf}
                activeEditSection={activeEditSection}
                onSelectEditSection={selectEditSection}
                isMobile={isMobile}
              />
            ) : subTab === 'certificate' ? (
              <OfficialAdminCertificateDoc
                id={docId}
                cert={liveCert}
                editMode={canEdit && isEditing && !isExportingPdf}
                canEdit={canEdit && !isExportingPdf}
                activeEditSection={activeEditSection}
                onSelectEditSection={selectEditSection}
                isMobile={isMobile}
              />
            ) : (
              <OfficialTeacherLeaveDoc
                id={docId}
                leave={liveLeave}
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
