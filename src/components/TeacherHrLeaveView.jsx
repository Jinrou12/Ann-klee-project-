import React, { useState, useMemo, useCallback, useRef } from 'react';
import {
  Briefcase,
  Award,
  CalendarOff,
  Plus,
  Edit3,
  Trash2,
  ArrowLeft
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
import { toKhmerDigits } from '../utils/khmerNumerals';
import { exportGenericAdminDocToWord } from '../utils/wordExporter';
import { exportElementToPdf } from '../utils/pdfExporter';

const SIEMREAP_FONT = "'Khmer OS Siemreap', 'Siemreap', 'Battambang', sans-serif";
const MOUL_FONT = "'Khmer OS Muol Light', 'Khmer OS Moul Light', 'Khmer OS Muol', 'Moul', serif";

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
        nameKh: '........................................',
        nameLatin: '........................................',
        gender: '............',
        age: '........',
        nationality: 'ខ្មែរ',
        dob: '......... / ......... / .................',
        birthVillage: '..................',
        birthCommune: '..................',
        birthDistrict: '..................',
        birthProvince: '..................',
        currentAddress: 'ភូមិ.................. ឃុំ/សង្កាត់.................. ស្រុក/ក្រុង.................. ខេត្តកំពង់ចាម',
        education: '........................................',
        idCardNo: '........................................',
        phone: '........................................',
        email: '........................................',
        staffStatus: 'ថ្មី',
        workUnit: 'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង នៃមន្ទីរធម្មការនិងសាសនា ខេត្តកំពង់ចាម',
        lunarDate: 'ថ្ងៃ..................... ខែ............. ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០',
        solarDate: `ធ្វើនៅថ្ងៃទី.......... ខែ......... ឆ្នាំ${yKh}`,
        directorLunarDate: 'ថ្ងៃ.................... ខែ........... ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០',
        directorSolarDate: `កំពង់ចាម ថ្ងៃទី.......... ខែ............ ឆ្នាំ${yKh}`
      }
    ],
    certificates: [
      {
        id: 'cert-1',
        ministryLine: 'មន្ទីរធម្មការនិងសាសនាខេត្តកំពង់ចាម',
        schoolLine: 'ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង',
        districtLine: 'ក្រុងកំពង់ចាម',
        docNoLine: 'លេខ៖ .....................ព.ប.ហ.ណ',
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
        teacherName: '........................................',
        gender: 'ប្រុស',
        position: 'គ្រូបង្រៀន',
        subjectOrClass: '........................................',
        daysCount: '០១ ថ្ងៃ',
        fromDate: 'ថ្ងៃទី......... ខែ......... ឆ្នាំ២០២៦',
        toDate: 'ថ្ងៃទី......... ខែ......... ឆ្នាំ២០២៦',
        reason: 'មានធុរៈផ្ទាល់ខ្លួន / មិនស្រួលខ្លួន',
        phone: '........................................',
        lunarDate: 'ថ្ងៃ..................... ខែ............. ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០',
        solarDate: `កំពង់ចាម ថ្ងៃទី.......... ខែ......... ឆ្នាំ${yKh}`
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
  const zoneProps = {
    editMode,
    canEdit,
    activeSectionId: activeEditSection,
    onSelectSection: onSelectEditSection,
    isMobile
  };

  return (
    <div id={id} className="printable-document" data-orientation="portrait" style={{ background: '#ffffff', color: '#000000' }}>
        {/* Kingdom & Motto Center Header (Matches original .doc) */}
        <div style={{ textAlign: 'center', lineHeight: 1.5, marginBottom: 10 }}>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14.5 }}>ព្រះរាជាណាចក្រកម្ពុជា</div>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 13.5 }}>
            ជាតិ{'\u00A0\u00A0\u00A0'}សាសនា{'\u00A0\u00A0\u00A0'}ព្រះមហាក្សត្រ
          </div>
          <div style={{ marginTop: 2 }}>
            <KhmerRoyalDivider width={116} height={8} color="#000000" />
          </div>
        </div>

        {/* PART 1: ពាក្យសុំបម្រើការងារ */}
        {formPart === 'request' && (
          <div style={{ fontFamily: SIEMREAP_FONT, fontSize: 13, lineHeight: 1.85 }}>
            <ReportEditableZone {...zoneProps} sectionId="personal" label="ព័ត៌មានផ្ទាល់ខ្លួន">
              <div style={{ textAlign: 'center', marginBottom: 14, lineHeight: 1.65 }}>
                <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14.2 }}>ពាក្យសុំបម្រើការងារ</div>
                <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 13 }}>
                  ជាគ្រូបង្រៀនស្ម័គ្រចិត្ត ប្រចាំឆ្នាំ{app.yearText}
                </div>
              </div>

              <p style={{ textIndent: '36px', margin: '0 0 12px' }}>
                ខ្ញុំបាទ/នាងខ្ញុំឈ្មោះ <strong>{app.nameKh}</strong> ភេទ {app.gender} សញ្ជាតិ{app.nationality} ថ្ងៃខែឆ្នាំកំណើត៖ {app.dob} បច្ចុប្បន្នស្នាក់នៅ {app.currentAddress}។
              </p>
            </ReportEditableZone>

            <div style={{ textAlign: 'center', margin: '10px 0 12px', lineHeight: 1.7 }}>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 13.2 }}>សូមក្រាបថ្វាយបង្គំចូលមក</div>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 13 }}>
                ព្រះនាយកសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម
              </div>
            </div>

            <p style={{ margin: '0 0 10px' }}>
              <strong style={{ fontFamily: MOUL_FONT, fontWeight: 400 }}>កម្មវត្ថុ៖ </strong>
              សំណើសុំចូលបម្រើការងារជាគ្រូបង្រៀនស្ម័គ្រចិត្តប្រចាំឆ្នាំ{app.yearText} ក្នុងក្រុមគ្រូបង្រៀននៃសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម។
            </p>

            <div style={{ margin: '10px 0 6px', fontWeight: 700 }}>សូមជូនភ្ជាប់មកជាមួយនូវ ៖</div>
            <div style={{ paddingLeft: 28, lineHeight: 1.85 }}>
              <div>- ប្រវត្តិរូបសង្ខេប ចំនួន ០២ ច្បាប់</div>
              <div>- កិច្ចសន្យា ចំនួន ០២ ច្បាប់</div>
              <div>- អត្តសញ្ញាណប័ណ្ណ (ថតចម្លង) ចំនួន ០២ ច្បាប់</div>
              <div>- រូបថត (៤×៦) ចំនួន ០២ សន្លឹក</div>
              <div>- សញ្ញាបត្រពាក់ព័ន្ធ (បើមាន) ចំនួន ..... សន្លឹក</div>
              <div>- រូបថត Digital (file JPG) ចំនួន ០១ file</div>
            </div>

            <ReportEditableZone {...zoneProps} sectionId="signatures" label="ហត្ថលេខា">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginTop: 24, lineHeight: 1.65 }}>
                <div style={{ width: '48%', textAlign: 'center', paddingTop: 24 }}>
                  <div style={{ fontSize: 12 }}>លេខ............................</div>
                  <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.2 }}>បានឃើញ និងឯកភាព</div>
                  <div style={{ fontSize: 11.8 }}>{app.directorLunarDate}</div>
                  <div style={{ fontSize: 11.8 }}>{app.directorSolarDate}</div>
                  <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.6, marginTop: 4 }}>ព្រះនាយកសាលា</div>
                </div>
                <div style={{ width: '48%', textAlign: 'center' }}>
                  <div style={{ fontSize: 11.8 }}>{app.lunarDate}</div>
                  <div style={{ fontSize: 11.8 }}>{app.solarDate}</div>
                  <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.6, marginTop: 4 }}>ហត្ថលេខាសាមីខ្លួន</div>
                </div>
              </div>
            </ReportEditableZone>
          </div>
        )}

        {/* PART 2: ប្រវត្តិរូបសង្ខេប (CV) */}
        {formPart === 'cv' && (
          <div style={{ fontFamily: SIEMREAP_FONT, fontSize: 13, lineHeight: 1.88 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
              <div style={{ lineHeight: 1.55 }}>
                <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12 }}>មន្ទីរធម្មការនិងសាសនាខេត្តកំពង់ចាម</div>
                <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12 }}>សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង</div>
              </div>
              <div
                style={{
                  width: 82,
                  height: 102,
                  border: '1px solid #475569',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 11,
                  color: '#64748b'
                }}
              >
                រូបថត ៤×៦
              </div>
            </div>

            <div style={{ textAlign: 'center', fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14.5, marginBottom: 12 }}>
              ប្រវត្តិរូបសង្ខេប
            </div>

            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 13, marginBottom: 4 }}>ក. ព័ត៌មានផ្ទាល់ខ្លួន</div>
            <div style={{ paddingLeft: 14, marginBottom: 12 }}>
              <ReportEditableZone {...zoneProps} sectionId="personal" label="ព័ត៌មានផ្ទាល់ខ្លួន">
                <div>- គោត្តនាម និងនាម៖ <strong>{app.nameKh}</strong> {'\u00A0\u00A0'} ភេទ៖ {app.gender} {'\u00A0\u00A0'} សញ្ជាតិ៖ {app.nationality}</div>
                <div>- អក្សរពុម្ពឡាតាំង៖ {app.nameLatin}</div>
                <div>- ថ្ងៃខែឆ្នាំកំណើត៖ {app.dob}</div>
              </ReportEditableZone>
              <ReportEditableZone {...zoneProps} sectionId="birth_edu" label="កំណើត & វប្បធម៌">
                <div>- ទីកន្លែងកំណើត៖ ភូមិ{app.birthVillage} ឃុំ/សង្កាត់{app.birthCommune} ស្រុក/ក្រុង{app.birthDistrict} ខេត្ត{app.birthProvince}</div>
                <div>- កម្រិតវប្បធម៌៖ {app.education}</div>
                <div>- លេខអត្តសញ្ញាណប័ណ្ណសញ្ជាតិខ្មែរ ឬលិខិតឆ្លងដែន/ឆាយា៖ {app.idCardNo}</div>
                <div>- អង្គភាពបំពេញការងារ៖ {app.workUnit}</div>
                <div>- ស្ថានភាពគ្រូស្ម័គ្រចិត្ត៖ {app.staffStatus} {'\u00A0\u00A0'} ឆ្នាំ {app.yearText}</div>
              </ReportEditableZone>
            </div>

            <ReportEditableZone {...zoneProps} sectionId="contact" label="ទំនាក់ទំនង">
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 13, marginBottom: 4 }}>ខ. ព័ត៌មានទំនាក់ទំនង</div>
              <div style={{ paddingLeft: 14, marginBottom: 16 }}>
                <div>- អាសយដ្ឋានបច្ចុប្បន្ន៖ {app.currentAddress}</div>
                <div>- លេខទូរស័ព្ទ៖ {app.phone}</div>
                <div>- អ៊ីម៉ែល (ប្រសិនបើមាន)៖ {app.email}</div>
              </div>
            </ReportEditableZone>

            <p style={{ textIndent: '36px', margin: '8px 0 18px' }}>
              ខ្ញុំបាទ/នាងខ្ញុំ/អាត្មាភាព សូមធានាអះអាងចំពោះព័ត៌មានខាងលើថា ពិតជាត្រឹមត្រូវប្រាកដមែន។
            </p>

            <ReportEditableZone {...zoneProps} sectionId="signatures" label="ហត្ថលេខា">
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <div style={{ width: '50%', textAlign: 'center', lineHeight: 1.65 }}>
                  <div style={{ fontSize: 12 }}>{app.lunarDate}</div>
                  <div style={{ fontSize: 12 }}>{app.solarDate}</div>
                  <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.8, marginTop: 4 }}>ហត្ថលេខាសាមីខ្លួន</div>
                </div>
              </div>
            </ReportEditableZone>
          </div>
        )}

        {/* PART 3: កិច្ចសន្យាបម្រើការងារ */}
        {formPart === 'contract' && (
          <div style={{ fontFamily: SIEMREAP_FONT, fontSize: 13, lineHeight: 1.9 }}>
            <div style={{ textAlign: 'center', marginBottom: 14, lineHeight: 1.65 }}>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14.5 }}>កិច្ចសន្យាបម្រើការងារ</div>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 13 }}>
                ជាគ្រូបង្រៀនស្ម័គ្រចិត្ត ប្រចាំឆ្នាំ{app.yearText}
              </div>
            </div>

            <p style={{ textIndent: '36px', margin: '0 0 10px' }}>
              ព្រះនាយកសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ត្រូវបានទទួលស្គាល់ថាជា <strong>ភាគី «ក»</strong> ។
            </p>
            <ReportEditableZone {...zoneProps} sectionId="personal" label="ព័ត៌មានផ្ទាល់ខ្លួន">
              <p style={{ textIndent: '36px', margin: '0 0 12px' }}>
                ឈ្មោះ <strong>{app.nameKh}</strong> ភេទ {app.gender} អាយុ {app.age} ឆ្នាំ សញ្ជាតិ{app.nationality} មានអាសយដ្ឋានបច្ចុប្បន្ននៅ {app.currentAddress} ត្រូវបានទទួលស្គាល់ថាជា <strong>ភាគី «ខ»</strong> ។
              </p>
            </ReportEditableZone>
            <div style={{ fontWeight: 700, marginBottom: 8 }}>ភាគីទាំងពីរបានព្រមព្រៀងគ្នាធ្វើកិច្ចសន្យា ដូចខាងក្រោម ៖</div>

            <p style={{ textIndent: '30px', margin: '0 0 8px' }}>
              <strong>ប្រការ ១៖ </strong>ភាគី «ក» បានយល់ព្រមឱ្យភាគី «ខ» ចូលបម្រើការងារជាគ្រូបង្រៀនស្ម័គ្រចិត្ត សម្រាប់ឆ្នាំសិក្សា {app.yearText} ។
            </p>
            <p style={{ textIndent: '30px', margin: '0 0 8px' }}>
              <strong>ប្រការ ២៖ </strong>ភាគី «ខ» ត្រូវអនុវត្តភារកិច្ចរបស់ខ្លួន ក្នុងមុខងារជាគ្រូបង្រៀននៃសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ដោយគោរពតាមបទបញ្ជាផ្ទៃក្នុង វិន័យ និងកាលវិភាគបង្រៀនរបស់សាលាឱ្យបានខ្ជាប់ខ្ជួន។
            </p>
            <p style={{ textIndent: '30px', margin: '0 0 16px' }}>
              <strong>ប្រការ ៣៖ </strong>កិច្ចសន្យានេះធ្វើឡើងចំនួន ០២ ច្បាប់ដើម មានតម្លៃស្មើគ្នាចំពោះមុខច្បាប់ និងមានសុពលភាពចាប់ពីថ្ងៃចុះហត្ថលេខានេះតទៅ។
            </p>

            <ReportEditableZone {...zoneProps} sectionId="signatures" label="ហត្ថលេខា">
              <div style={{ textAlign: 'center', fontSize: 12.2, lineHeight: 1.65, marginBottom: 14 }}>
                <div>{app.lunarDate}</div>
                <div>{app.solarDate}</div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', textAlign: 'center', marginTop: 10 }}>
                <div style={{ width: '46%' }}>
                  <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 13 }}>ភាគី «ក»</div>
                  <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.5, marginTop: 4 }}>ព្រះនាយកសាលា</div>
                </div>
                <div style={{ width: '46%' }}>
                  <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 13 }}>ភាគី «ខ»</div>
                  <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.5, marginTop: 4 }}>សាមីខ្លួន</div>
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
  const rowStyle = { display: 'flex', gap: 8, fontFamily: SIEMREAP_FONT, fontSize: 13.2, lineHeight: 1.9, marginBottom: 4 };
  const lblStyle = { width: 162, flexShrink: 0, fontWeight: 700 };
  const zoneProps = {
    editMode,
    canEdit,
    activeSectionId: activeEditSection,
    onSelectSection: onSelectEditSection,
    isMobile
  };

  return (
    <div id={id} className="printable-document" data-orientation="portrait" style={{ background: '#ffffff', color: '#000000' }}>
        <ReportEditableZone {...zoneProps} sectionId="header" label="ក្បាល & លេខលិខិត">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 }}>
            <div style={{ width: '50%', textAlign: 'center', paddingTop: 22, lineHeight: 1.55 }}>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12 }}>{cert.ministryLine}</div>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12 }}>{cert.schoolLine}</div>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 11.8 }}>{cert.districtLine}</div>
              <div style={{ fontFamily: SIEMREAP_FONT, fontSize: 12, marginTop: 2 }}>{cert.docNoLine}</div>
            </div>
            <div style={{ width: '46%', textAlign: 'center', lineHeight: 1.5 }}>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14.5 }}>ព្រះរាជាណាចក្រកម្ពុជា</div>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 13.5 }}>ជាតិ{'\u00A0\u00A0'}សាសនា{'\u00A0\u00A0'}ព្រះមហាក្សត្រ</div>
              <div style={{ marginTop: 2 }}><KhmerRoyalDivider width={110} height={8} color="#000000" /></div>
            </div>
          </div>

          <div style={{ textAlign: 'center', marginBottom: 16, lineHeight: 1.7 }}>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 16 }}>វិញ្ញាបនបត្ររដ្ឋបាល</div>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 13.2, marginTop: 4 }}>{cert.certifierLine}</div>
            <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 13.2 }}>សូមបញ្ជាក់ថា៖</div>
          </div>
        </ReportEditableZone>

        <div style={{ padding: '0 8px' }}>
          <ReportEditableZone {...zoneProps} sectionId="teacher" label="ព័ត៌មានគ្រូ">
            <div style={rowStyle}>
              <span style={lblStyle}>នាមត្រកូលនិងនាមខ្លួន</span>
              <span>៖ <strong style={{ fontFamily: MOUL_FONT, fontWeight: 400 }}>{cert.nameKh}</strong> ជាអក្សរឡាតាំង <strong>{cert.nameLatin}</strong> ភេទ <strong>{cert.gender}</strong></span>
            </div>
            <div style={rowStyle}>
              <span style={lblStyle}>ថ្ងៃខែឆ្នាំកំណើត</span>
              <span>៖ {cert.dob}</span>
            </div>
            <div style={rowStyle}>
              <span style={lblStyle}>ទីកន្លែងកំណើត</span>
              <span>៖ {cert.birthPlace}</span>
            </div>
            <div style={rowStyle}>
              <span style={lblStyle}>អាសយដ្ឋានបច្ចុប្បន្ន</span>
              <span>៖ {cert.currentAddress}</span>
            </div>
          </ReportEditableZone>
          <ReportEditableZone {...zoneProps} sectionId="work" label="តំណែង & អង្គភាព">
            <div style={rowStyle}>
              <span style={lblStyle}>មុខតំណែង</span>
              <span>៖ {cert.position}</span>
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
          <div style={{ fontFamily: SIEMREAP_FONT, fontSize: 13.2, lineHeight: 1.9, marginTop: 12 }}>
            <p style={{ textIndent: '38px', margin: '0 0 8px' }}><KhmerInlineFormatted text={cert.confirmParagraph || ''} /></p>
            <p style={{ textIndent: '38px', margin: '0 0 8px' }}><KhmerInlineFormatted text={cert.usageParagraph || ''} /></p>
            <p style={{ textIndent: '38px', margin: '0 0 18px' }}><KhmerInlineFormatted text={cert.validityParagraph || ''} /></p>
          </div>
        </ReportEditableZone>

        <ReportEditableZone {...zoneProps} sectionId="signatures" label="ហត្ថលេខា">
          <div className="signature-block avoid-break" style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 18 }}>
            <div style={{ width: '54%', textAlign: 'center', lineHeight: 1.7 }}>
              <div style={{ fontFamily: SIEMREAP_FONT, fontSize: 12.5 }}>{cert.lunarDate}</div>
              <div style={{ fontFamily: SIEMREAP_FONT, fontSize: 12.5 }}>{cert.solarDate}</div>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 13.5, marginTop: 6 }}>{cert.signerTitle}</div>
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

  return (
    <div id={id} className="printable-document" data-orientation="portrait" style={{ background: '#ffffff', color: '#000000' }}>
        <div style={{ textAlign: 'center', lineHeight: 1.5, marginBottom: 14 }}>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 14.5 }}>ព្រះរាជាណាចក្រកម្ពុជា</div>
          <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 13.5 }}>ជាតិ{'\u00A0\u00A0\u00A0'}សាសនា{'\u00A0\u00A0\u00A0'}ព្រះមហាក្សត្រ</div>
          <div style={{ marginTop: 2 }}><KhmerRoyalDivider width={114} height={8} color="#000000" /></div>
        </div>

        <div style={{ textAlign: 'center', fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 15.5, marginBottom: 16 }}>
          ពាក្យសុំច្បាប់ឈប់សម្រាក
        </div>

        <div style={{ fontFamily: SIEMREAP_FONT, fontSize: 13.2, lineHeight: 1.95 }}>
          <ReportEditableZone {...zoneProps} sectionId="teacher" label="ព័ត៌មានគ្រូ">
            <p style={{ textIndent: '36px', margin: '0 0 10px' }}>
              ខ្ញុំបាទ/នាងខ្ញុំ/អាត្មាភាពឈ្មោះ <strong>{leave.teacherName}</strong> ភេទ {leave.gender} មុខតំណែង {leave.position} បង្រៀនមុខវិជ្ជា/ថ្នាក់ {leave.subjectOrClass} លេខទូរស័ព្ទ {leave.phone} ។
            </p>
          </ReportEditableZone>
          <div style={{ textAlign: 'center', fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 13.2, margin: '10px 0 12px' }}>
            សូមក្រាបថ្វាយបង្គំទូលថ្វាយ ព្រះនាយកសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង
          </div>
          <ReportEditableZone {...zoneProps} sectionId="leave_detail" label="រយៈពេល & មូលហេតុ">
            <p style={{ margin: '0 0 8px' }}>
              <strong style={{ fontFamily: MOUL_FONT, fontWeight: 400 }}>កម្មវត្ថុ៖ </strong>
              ស្នើសុំច្បាប់ឈប់សម្រាកចំនួន <strong>{leave.daysCount}</strong> ចាប់ពី {leave.fromDate} ដល់ {leave.toDate} ។
            </p>
            <p style={{ margin: '0 0 12px' }}>
              <strong style={{ fontFamily: MOUL_FONT, fontWeight: 400 }}>មូលហេតុ៖ </strong>
              <KhmerInlineFormatted text={leave.reason || ''} />
            </p>
          </ReportEditableZone>
          <p style={{ textIndent: '36px', margin: '0 0 22px' }}>
            អាស្រ័យហេតុនេះ សូមព្រះនាយកសាលា មេត្តាអនុញ្ញាតច្បាប់ដោយក្ដីអនុគ្រោះ។
          </p>
        </div>

        <ReportEditableZone {...zoneProps} sectionId="signatures" label="ហត្ថលេខា">
          <div className="signature-block avoid-break" style={{ display: 'flex', justifyContent: 'space-between', marginTop: 22, lineHeight: 1.7 }}>
            <div style={{ width: '48%', textAlign: 'center', paddingTop: 22 }}>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 12.5 }}>បានឃើញ និងអនុញ្ញាត</div>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 13, marginTop: 8 }}>ព្រះនាយកសាលា</div>
            </div>
            <div style={{ width: '48%', textAlign: 'center' }}>
              <div style={{ fontFamily: SIEMREAP_FONT, fontSize: 12.2 }}>{leave.lunarDate}</div>
              <div style={{ fontFamily: SIEMREAP_FONT, fontSize: 12.2 }}>{leave.solarDate}</div>
              <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: 13, marginTop: 6 }}>ហត្ថលេខាសាមីខ្លួន</div>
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

  const activeApp = state.applications.find((x) => x.id === selectedIds.application) || state.applications[0];
  const activeCert = state.certificates.find((x) => x.id === selectedIds.certificate) || state.certificates[0];
  const activeLeave = state.teacherLeaves.find((x) => x.id === selectedIds.leave) || state.teacherLeaves[0];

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
        const base = isNew ? { ...defaults.applications[0], id: `app-${Date.now()}`, nameKh: '' } : { ...activeApp };
        setEditor({ type: 'application', isNew, form: base });
        setDraftBaselineJson(isNew ? '' : JSON.stringify(base));
        setIsEditing(true);
        setActiveEditSection(initialSection || (isNew ? 'personal' : null));
      } else if (subTab === 'certificate') {
        const base = isNew ? { ...defaults.certificates[0], id: `cert-${Date.now()}`, nameKh: '', nameLatin: '' } : { ...activeCert };
        setEditor({ type: 'certificate', isNew, form: base });
        setDraftBaselineJson(isNew ? '' : JSON.stringify(base));
        setIsEditing(true);
        setActiveEditSection(initialSection || (isNew ? 'teacher' : null));
      } else {
        const base = isNew ? { ...defaults.teacherLeaves[0], id: `tleave-${Date.now()}`, teacherName: '' } : { ...activeLeave };
        setEditor({ type: 'leave', isNew, form: base });
        setDraftBaselineJson(isNew ? '' : JSON.stringify(base));
        setIsEditing(true);
        setActiveEditSection(initialSection || (isNew ? 'teacher' : null));
      }
    },
    [subTab, defaults, activeApp, activeCert, activeLeave]
  );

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
        ? [...state.applications, editor.form]
        : state.applications.map((x) => (x.id === editor.form.id ? editor.form : x));
      commit({ ...state, applications: next }, 'បានរក្សាទុកសំណុំឯកសារសុំបម្រើការងារ');
      setSelectedIds((p) => ({ ...p, application: editor.form.id }));
    } else if (editor.type === 'certificate') {
      const next = editor.isNew
        ? [...state.certificates, editor.form]
        : state.certificates.map((x) => (x.id === editor.form.id ? editor.form : x));
      commit({ ...state, certificates: next }, 'បានរក្សាទុកវិញ្ញាបនបត្ររដ្ឋបាល');
      setSelectedIds((p) => ({ ...p, certificate: editor.form.id }));
    } else {
      const next = editor.isNew
        ? [...state.teacherLeaves, editor.form]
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

  const handleDeleteCurrent = () => {
    const mapKey = subTab === 'application' ? 'applications' : subTab === 'certificate' ? 'certificates' : 'teacherLeaves';
    const curItem = subTab === 'application' ? activeApp : subTab === 'certificate' ? activeCert : activeLeave;
    if (state[mapKey].length <= 1) {
      alert('ត្រូវរក្សាទុកយ៉ាងហោចណាស់ ១ ឯកសារ!');
      return;
    }
    if (!window.confirm('តើបងពិតជាចង់លុបឯកសារនេះមែនទេ?')) return;
    const nextList = state[mapKey].filter((x) => x.id !== curItem.id);
    commit({ ...state, [mapKey]: nextList }, 'បានលុបឯកសាររួចរាល់');
    setSelectedIds((p) => ({ ...p, [subTab]: nextList[0].id }));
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
      await exportElementToPdf(el, `${fileBase}.pdf`, { isMobile });
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownloadWord = async () => {
    if (subTab === 'certificate') {
      await exportGenericAdminDocToWord({
        fileName: `${fileBase}.docx`,
        orientation: 'portrait',
        mobileWysiwyg: isMobile,
        leftHeaderLines: [activeCert.ministryLine, activeCert.schoolLine, activeCert.districtLine, activeCert.docNoLine],
        titleLines: ['វិញ្ញាបនបត្ររដ្ឋបាល', activeCert.certifierLine, 'សូមបញ្ជាក់ថា៖'],
        paragraphs: [
          `នាមត្រកូលនិងនាមខ្លួន ៖ ${activeCert.nameKh} ជាអក្សរឡាតាំង ${activeCert.nameLatin} ភេទ ${activeCert.gender}`,
          `ថ្ងៃខែឆ្នាំកំណើត ៖ ${activeCert.dob}`,
          `ទីកន្លែងកំណើត ៖ ${activeCert.birthPlace}`,
          `អាសយដ្ឋានបច្ចុប្បន្ន ៖ ${activeCert.currentAddress}`,
          `មុខតំណែង ៖ ${activeCert.position}`,
          `អង្គភាពបម្រើការងារ ៖ ${activeCert.workUnitLine1} ${activeCert.workUnitLine2}`,
          activeCert.confirmParagraph,
          activeCert.usageParagraph,
          activeCert.validityParagraph
        ],
        signatures: {
          leftLines: [],
          rightLines: [
            { text: activeCert.lunarDate },
            { text: activeCert.solarDate },
            { text: activeCert.signerTitle, moul: true, spaceBefore: 60 }
          ]
        }
      });
    } else if (subTab === 'application') {
      const titleMap = {
        request: ['ពាក្យសុំបម្រើការងារ', `ជាគ្រូបង្រៀនស្ម័គ្រចិត្ត ប្រចាំឆ្នាំ${activeApp.yearText}`],
        cv: ['ប្រវត្តិរូបសង្ខេប'],
        contract: ['កិច្ចសន្យាបម្រើការងារ', `ជាគ្រូបង្រៀនស្ម័គ្រចិត្ត ប្រចាំឆ្នាំ${activeApp.yearText}`]
      };
      const paraMap = {
        request: [
          `ខ្ញុំបាទ/នាងខ្ញុំឈ្មោះ ${activeApp.nameKh} ភេទ ${activeApp.gender} សញ្ជាតិ${activeApp.nationality} ថ្ងៃខែឆ្នាំកំណើត៖ ${activeApp.dob} បច្ចុប្បន្នស្នាក់នៅ ${activeApp.currentAddress}។`,
          'សូមក្រាបថ្វាយបង្គំចូលមក ព្រះនាយកសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម',
          `កម្មវត្ថុ៖ សំណើសុំចូលបម្រើការងារជាគ្រូបង្រៀនស្ម័គ្រចិត្តប្រចាំឆ្នាំ${activeApp.yearText} ក្នុងក្រុមគ្រូបង្រៀននៃសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម។`,
          'សូមជូនភ្ជាប់មកជាមួយនូវ៖ ប្រវត្តិរូបសង្ខេប ០២ ច្បាប់, កិច្ចសន្យា ០២ ច្បាប់, អត្តសញ្ញាណប័ណ្ណ ០២ ច្បាប់, រូបថត ៤×៦ ០២ សន្លឹក, រូបថត Digital ០១ file។'
        ],
        cv: [
          'ក. ព័ត៌មានផ្ទាល់ខ្លួន',
          `- គោត្តនាម និងនាម៖ ${activeApp.nameKh} ភេទ៖ ${activeApp.gender} សញ្ជាតិ៖ ${activeApp.nationality}`,
          `- អក្សរពុម្ពឡាតាំង៖ ${activeApp.nameLatin}`,
          `- ថ្ងៃខែឆ្នាំកំណើត៖ ${activeApp.dob}`,
          `- ទីកន្លែងកំណើត៖ ភូមិ${activeApp.birthVillage} ឃុំ/សង្កាត់${activeApp.birthCommune} ស្រុក/ក្រុង${activeApp.birthDistrict} ខេត្ត${activeApp.birthProvince}`,
          `- កម្រិតវប្បធម៌៖ ${activeApp.education}`,
          `- លេខអត្តសញ្ញាណប័ណ្ណ/ឆាយា៖ ${activeApp.idCardNo}`,
          `- អង្គភាពបំពេញការងារ៖ ${activeApp.workUnit}`,
          'ខ. ព័ត៌មានទំនាក់ទំនង',
          `- អាសយដ្ឋានបច្ចុប្បន្ន៖ ${activeApp.currentAddress}`,
          `- លេខទូរស័ព្ទ៖ ${activeApp.phone} | អ៊ីម៉ែល៖ ${activeApp.email}`,
          'ខ្ញុំបាទ/នាងខ្ញុំសូមអះអាងថា ព័ត៌មានខាងលើនេះពិតជាត្រឹមត្រូវប្រាកដមែន បើខុសការពិតខ្ញុំបាទ/នាងខ្ញុំសូមទទួលខុសត្រូវចំពោះមុខច្បាប់។'
        ],
        contract: [
          'ព្រះនាយកសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ត្រូវបានទទួលស្គាល់ថាជា ភាគី «ក» ។',
          `ឈ្មោះ ${activeApp.nameKh} ភេទ ${activeApp.gender} អាយុ ${activeApp.age} ឆ្នាំ សញ្ជាតិ${activeApp.nationality} មានអាសយដ្ឋានបច្ចុប្បន្ននៅ ${activeApp.currentAddress} ត្រូវបានទទួលស្គាល់ថាជា ភាគី «ខ» ។`,
          `ប្រការ ១៖ ភាគី «ក» បានយល់ព្រមឱ្យភាគី «ខ» ចូលបម្រើការងារជាគ្រូបង្រៀនស្ម័គ្រចិត្ត សម្រាប់ឆ្នាំសិក្សា ${activeApp.yearText} ។`,
          'ប្រការ ២៖ ភាគី «ខ» ត្រូវអនុវត្តភារកិច្ចរបស់ខ្លួន ក្នុងមុខងារជាគ្រូបង្រៀននៃសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ដោយគោរពវិន័យ បទបញ្ជាផ្ទៃក្នុង និងកម្មវិធីសិក្សារបស់សាលាឱ្យបានខ្ជាប់ខ្ជួន។',
          'ប្រការ ៣៖ កិច្ចសន្យានេះធ្វើឡើងជា ០២ ច្បាប់មានតម្លៃស្មើគ្នា ដោយភាគី «ក» រក្សាទុក ០១ ច្បាប់ និងភាគី «ខ» រក្សាទុក ០១ ច្បាប់ ហើយមានប្រសិទ្ធភាពចាប់ពីថ្ងៃចុះហត្ថលេខានេះតទៅ។'
        ]
      };
      await exportGenericAdminDocToWord({
        fileName: `${fileBase}.docx`,
        orientation: 'portrait',
        centeredKingdomHeader: true,
        mobileWysiwyg: isMobile,
        titleLines: titleMap[appPart],
        paragraphs: paraMap[appPart],
        signatures: {
          leftLines: appPart === 'cv' ? [] : [{ text: appPart === 'contract' ? 'ភាគី «ក»' : 'បានឃើញ និងឯកភាព', moul: true }, { text: 'ព្រះនាយកសាលា', moul: true, spaceBefore: 50 }],
          rightLines: [{ text: activeApp.lunarDate }, { text: activeApp.solarDate }, { text: appPart === 'contract' ? 'ភាគី «ខ» សាមីខ្លួន' : 'ហត្ថលេខាសាមីខ្លួន', moul: true, spaceBefore: 50 }]
        }
      });
    } else {
      await exportGenericAdminDocToWord({
        fileName: `${fileBase}.docx`,
        orientation: 'portrait',
        centeredKingdomHeader: true,
        mobileWysiwyg: isMobile,
        titleLines: ['ពាក្យសុំច្បាប់ឈប់សម្រាក'],
        paragraphs: [
          `ខ្ញុំបាទ/នាងខ្ញុំ/អាត្មាភាពឈ្មោះ ${activeLeave.teacherName} ភេទ ${activeLeave.gender} មុខតំណែង ${activeLeave.position} បង្រៀន ${activeLeave.subjectOrClass} ទូរស័ព្ទ ${activeLeave.phone}។`,
          `កម្មវត្ថុ៖ ស្នើសុំច្បាប់ឈប់សម្រាកចំនួន ${activeLeave.daysCount} ចាប់ពី ${activeLeave.fromDate} ដល់ ${activeLeave.toDate}។`,
          `មូលហេតុ៖ ${activeLeave.reason}`,
          'អាស្រ័យហេតុនេះ សូមព្រះនាយកសាលា មេត្តាអនុញ្ញាតច្បាប់ដោយក្ដីអនុគ្រោះ។'
        ],
        signatures: {
          leftLines: [{ text: 'បានឃើញ និងអនុញ្ញាត', moul: true }, { text: 'ព្រះនាយកសាលា', moul: true, spaceBefore: 50 }],
          rightLines: [{ text: activeLeave.lunarDate }, { text: activeLeave.solarDate }, { text: 'ហត្ថលេខាសាមីខ្លួន', moul: true, spaceBefore: 50 }]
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

        {/* Row 2 (Centered): Archive Picker + Actions + Joined Export Pill Strip */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: isMobile ? 8 : 12, marginTop: 11 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <select
              value={(subTab === 'application' ? activeApp : subTab === 'certificate' ? activeCert : activeLeave)?.id || ''}
              onChange={(e) => {
                closeEditMode(true);
                setSelectedIds((p) => ({ ...p, [subTab]: e.target.value }));
              }}
              style={{ ...inputStyle, width: 'auto', minWidth: isMobile ? 150 : 185, height: 34 }}
            >
              {currentArchiveList.map((item, idx) => (
                <option key={item.id} value={item.id}>
                  {fmtNum(idx + 1)}. {(item.nameKh || item.teacherName || 'គំរូទទេ').slice(0, 32)}
                </option>
              ))}
            </select>

            {canEdit && (
              <>
                {isMobile && (
                  <button
                    type="button"
                    onClick={() => (isEditing ? closeEditMode(false) : openEditor(false))}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: isEditing ? '#0f172a' : '#e11d48', border: 'none', color: '#ffffff', padding: '7px 10px', borderRadius: 8, fontSize: 12.5, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}
                  >
                    <Edit3 size={14} /> {isEditing ? 'បិទ Edit Mode' : 'បំពេញ/កែព័ត៌មាន'}
                  </button>
                )}
                <button type="button" onClick={() => openEditor(true)} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: '#fff1f2', border: '1px solid #fecdd3', color: '#be123c', padding: isMobile ? '7px 10px' : '8px 11px', borderRadius: 8, fontSize: 12.5, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}>
                  <Plus size={14} /> បង្កើតថ្មី
                </button>
                <button type="button" onClick={handleDeleteCurrent} style={{ display: 'inline-flex', alignItems: 'center', padding: '8px 10px', borderRadius: 8, background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', cursor: 'pointer' }}>
                  <Trash2 size={14} />
                </button>
              </>
            )}
          </div>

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
            onCloseEditMode={() => closeEditMode(false)}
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
                <div><label style={labelStyle}>ឆ្នាំសិក្សា</label><input type="text" value={editor.form.yearText || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, yearText: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>គោត្តនាម-នាម (ខ្មែរ)</label><input type="text" value={editor.form.nameKh || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, nameKh: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>អក្សរពុម្ពឡាតាំង</label><input type="text" value={editor.form.nameLatin || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, nameLatin: e.target.value } }))} style={inputStyle} /></div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                  <div><label style={labelStyle}>ភេទ</label><input type="text" value={editor.form.gender || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, gender: e.target.value } }))} style={inputStyle} /></div>
                  <div><label style={labelStyle}>អាយុ</label><input type="text" value={editor.form.age || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, age: e.target.value } }))} style={inputStyle} /></div>
                  <div><label style={labelStyle}>សញ្ជាតិ</label><input type="text" value={editor.form.nationality || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, nationality: e.target.value } }))} style={inputStyle} /></div>
                </div>
                <div><label style={labelStyle}>ថ្ងៃខែឆ្នាំកំណើត</label><input type="text" value={editor.form.dob || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, dob: e.target.value } }))} style={inputStyle} /></div>
              </div>
            )}
            {editor?.type === 'application' && activeEditSection === 'birth_edu' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div><label style={labelStyle}>ភូមិកំណើត</label><input type="text" value={editor.form.birthVillage || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, birthVillage: e.target.value } }))} style={inputStyle} /></div>
                  <div><label style={labelStyle}>ឃុំ/សង្កាត់កំណើត</label><input type="text" value={editor.form.birthCommune || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, birthCommune: e.target.value } }))} style={inputStyle} /></div>
                  <div><label style={labelStyle}>ស្រុក/ក្រុងកំណើត</label><input type="text" value={editor.form.birthDistrict || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, birthDistrict: e.target.value } }))} style={inputStyle} /></div>
                  <div><label style={labelStyle}>ខេត្តកំណើត</label><input type="text" value={editor.form.birthProvince || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, birthProvince: e.target.value } }))} style={inputStyle} /></div>
                </div>
                <div><label style={labelStyle}>កម្រិតវប្បធម៌</label><input type="text" value={editor.form.education || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, education: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>លេខអត្តសញ្ញាណប័ណ្ណ/ឆាយា</label><input type="text" value={editor.form.idCardNo || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, idCardNo: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>ស្ថានភាពគ្រូ</label><input type="text" value={editor.form.staffStatus || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, staffStatus: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>អង្គភាពបំពេញការងារ</label><input type="text" value={editor.form.workUnit || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, workUnit: e.target.value } }))} style={inputStyle} /></div>
              </div>
            )}
            {editor?.type === 'application' && activeEditSection === 'contact' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div><label style={labelStyle}>អាសយដ្ឋានបច្ចុប្បន្ន</label><input type="text" value={editor.form.currentAddress || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, currentAddress: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>លេខទូរស័ព្ទ</label><input type="text" value={editor.form.phone || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, phone: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>អ៊ីម៉ែល</label><input type="text" value={editor.form.email || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, email: e.target.value } }))} style={inputStyle} /></div>
              </div>
            )}
            {editor?.type === 'application' && activeEditSection === 'signatures' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div><label style={labelStyle}>ថ្ងៃចន្ទគតិ (សាមីខ្លួន)</label><input type="text" value={editor.form.lunarDate || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, lunarDate: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>ថ្ងៃសុរិយគតិ (សាមីខ្លួន)</label><input type="text" value={editor.form.solarDate || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, solarDate: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>ថ្ងៃចន្ទគតិ (នាយកសាលា)</label><input type="text" value={editor.form.directorLunarDate || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, directorLunarDate: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>ថ្ងៃសុរិយគតិ (នាយកសាលា)</label><input type="text" value={editor.form.directorSolarDate || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, directorSolarDate: e.target.value } }))} style={inputStyle} /></div>
              </div>
            )}

            {/* Certificate Sections */}
            {editor?.type === 'certificate' && activeEditSection === 'header' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div><label style={labelStyle}>មន្ទីរ / ស្ថាប័ន</label><input type="text" value={editor.form.ministryLine || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, ministryLine: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>ឈ្មោះសាលា</label><input type="text" value={editor.form.schoolLine || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, schoolLine: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>ក្រុង / ខេត្ត</label><input type="text" value={editor.form.districtLine || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, districtLine: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>លេខលិខិត</label><input type="text" value={editor.form.docNoLine || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, docNoLine: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>អ្នកបញ្ជាក់ (ខាងក្រោមចំណងជើង)</label><input type="text" value={editor.form.certifierLine || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, certifierLine: e.target.value } }))} style={inputStyle} /></div>
              </div>
            )}
            {editor?.type === 'certificate' && activeEditSection === 'teacher' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div><label style={labelStyle}>គោត្តនាម-នាម (ខ្មែរ)</label><input type="text" value={editor.form.nameKh || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, nameKh: e.target.value } }))} style={inputStyle} /></div>
                <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 0.8fr', gap: 8 }}>
                  <div><label style={labelStyle}>អក្សរឡាតាំង</label><input type="text" value={editor.form.nameLatin || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, nameLatin: e.target.value } }))} style={inputStyle} /></div>
                  <div><label style={labelStyle}>ភេទ</label><input type="text" value={editor.form.gender || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, gender: e.target.value } }))} style={inputStyle} /></div>
                </div>
                <div><label style={labelStyle}>ថ្ងៃខែឆ្នាំកំណើត</label><input type="text" value={editor.form.dob || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, dob: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>ទីកន្លែងកំណើត</label><input type="text" value={editor.form.birthPlace || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, birthPlace: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>អាសយដ្ឋានបច្ចុប្បន្ន</label><input type="text" value={editor.form.currentAddress || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, currentAddress: e.target.value } }))} style={inputStyle} /></div>
              </div>
            )}
            {editor?.type === 'certificate' && activeEditSection === 'work' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div><label style={labelStyle}>មុខតំណែង</label><input type="text" value={editor.form.position || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, position: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>អង្គភាព (បន្ទាត់ទី ១)</label><input type="text" value={editor.form.workUnitLine1 || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, workUnitLine1: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>អង្គភាព (បន្ទាត់ទី ២)</label><input type="text" value={editor.form.workUnitLine2 || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, workUnitLine2: e.target.value } }))} style={inputStyle} /></div>
              </div>
            )}
            {editor?.type === 'certificate' && activeEditSection === 'confirm' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div>
                  <label style={labelStyle}>ឃ្លាបញ្ជាក់</label>
                  <KhmerRichTextarea rows={3} value={editor.form.confirmParagraph || ''} onChange={(val) => setEditor((p) => ({ ...p, form: { ...p.form, confirmParagraph: val } }))} />
                </div>
                <div>
                  <label style={labelStyle}>គោលបំណងប្រើប្រាស់</label>
                  <KhmerRichTextarea rows={3} value={editor.form.usageParagraph || ''} onChange={(val) => setEditor((p) => ({ ...p, form: { ...p.form, usageParagraph: val } }))} />
                </div>
                <div>
                  <label style={labelStyle}>សុពលភាពលិខិត</label>
                  <KhmerRichTextarea rows={2} value={editor.form.validityParagraph || ''} onChange={(val) => setEditor((p) => ({ ...p, form: { ...p.form, validityParagraph: val } }))} />
                </div>
              </div>
            )}
            {editor?.type === 'certificate' && activeEditSection === 'signatures' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div><label style={labelStyle}>ថ្ងៃចន្ទគតិ</label><input type="text" value={editor.form.lunarDate || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, lunarDate: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>ថ្ងៃសុរិយគតិ</label><input type="text" value={editor.form.solarDate || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, solarDate: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>តួនាទីអ្នកចុះហត្ថលេខា</label><input type="text" value={editor.form.signerTitle || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, signerTitle: e.target.value } }))} style={inputStyle} /></div>
              </div>
            )}

            {/* Leave Sections */}
            {editor?.type === 'leave' && activeEditSection === 'teacher' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 8 }}>
                  <div><label style={labelStyle}>ឈ្មោះគ្រូសុំច្បាប់</label><input type="text" value={editor.form.teacherName || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, teacherName: e.target.value } }))} style={inputStyle} /></div>
                  <div><label style={labelStyle}>ភេទ</label><input type="text" value={editor.form.gender || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, gender: e.target.value } }))} style={inputStyle} /></div>
                </div>
                <div><label style={labelStyle}>មុខតំណែង</label><input type="text" value={editor.form.position || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, position: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>មុខវិជ្ជា / ថ្នាក់បង្រៀន</label><input type="text" value={editor.form.subjectOrClass || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, subjectOrClass: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>លេខទូរស័ព្ទ</label><input type="text" value={editor.form.phone || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, phone: e.target.value } }))} style={inputStyle} /></div>
              </div>
            )}
            {editor?.type === 'leave' && activeEditSection === 'leave_detail' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div><label style={labelStyle}>ចំនួនថ្ងៃ</label><input type="text" value={editor.form.daysCount || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, daysCount: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>ចាប់ពីថ្ងៃ</label><input type="text" value={editor.form.fromDate || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, fromDate: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>ដល់ថ្ងៃ</label><input type="text" value={editor.form.toDate || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, toDate: e.target.value } }))} style={inputStyle} /></div>
                <div>
                  <label style={labelStyle}>មូលហេតុសុំច្បាប់</label>
                  <KhmerRichTextarea rows={4} value={editor.form.reason || ''} onChange={(val) => setEditor((p) => ({ ...p, form: { ...p.form, reason: val } }))} />
                </div>
              </div>
            )}
            {editor?.type === 'leave' && activeEditSection === 'signatures' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div><label style={labelStyle}>ថ្ងៃចន្ទគតិ</label><input type="text" value={editor.form.lunarDate || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, lunarDate: e.target.value } }))} style={inputStyle} /></div>
                <div><label style={labelStyle}>ថ្ងៃសុរិយគតិ</label><input type="text" value={editor.form.solarDate || ''} onChange={(e) => setEditor((p) => ({ ...p, form: { ...p.form, solarDate: e.target.value } }))} style={inputStyle} /></div>
              </div>
            )}
          </ReportSectionDrawer>
        </>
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
                    <div><strong>ឈ្មោះ៖</strong> {liveApp.nameKh} ({liveApp.nameLatin})</div>
                    <div><strong>ភេទ៖</strong> {liveApp.gender} • <strong>ថ្ងៃកំណើត៖</strong> {liveApp.dob}</div>
                  </div>
                </ReportEditableZone>
                <ReportEditableZone editMode={canEdit && isEditing} canEdit={canEdit} sectionId="birth_edu" label="កំណើត & វប្បធម៌" activeSectionId={activeEditSection} onSelectSection={selectEditSection} isMobile>
                  <div style={{ fontSize: 13, color: '#1e293b', lineHeight: 1.75 }}>
                    <div><strong>កម្រិតវប្បធម៌៖</strong> {liveApp.education}</div>
                  </div>
                </ReportEditableZone>
                <ReportEditableZone editMode={canEdit && isEditing} canEdit={canEdit} sectionId="contact" label="ទំនាក់ទំនង" activeSectionId={activeEditSection} onSelectSection={selectEditSection} isMobile>
                  <div style={{ fontSize: 13, color: '#1e293b', lineHeight: 1.75 }}>
                    <div><strong>អាសយដ្ឋាន៖</strong> {liveApp.currentAddress}</div>
                    <div><strong>ទូរស័ព្ទ៖</strong> {liveApp.phone}</div>
                  </div>
                </ReportEditableZone>
              </>
            )}
            {subTab === 'certificate' && (
              <>
                <div style={{ fontFamily: MOUL_FONT, fontSize: 14.5, color: '#be123c', textAlign: 'center' }}>វិញ្ញាបនបត្ររដ្ឋបាល</div>
                <ReportEditableZone editMode={canEdit && isEditing} canEdit={canEdit} sectionId="teacher" label="ព័ត៌មានគ្រូ" activeSectionId={activeEditSection} onSelectSection={selectEditSection} isMobile>
                  <div style={{ fontSize: 13, color: '#1e293b', lineHeight: 1.75 }}>
                    <div><strong>ឈ្មោះ៖</strong> {liveCert.nameKh} ({liveCert.nameLatin}) • {liveCert.gender}</div>
                    <div><strong>ថ្ងៃកំណើត៖</strong> {liveCert.dob}</div>
                    <div><strong>ទីកន្លែងកំណើត៖</strong> {liveCert.birthPlace}</div>
                    <div><strong>អាសយដ្ឋាន៖</strong> {liveCert.currentAddress}</div>
                  </div>
                </ReportEditableZone>
                <ReportEditableZone editMode={canEdit && isEditing} canEdit={canEdit} sectionId="work" label="តំណែង & អង្គភាព" activeSectionId={activeEditSection} onSelectSection={selectEditSection} isMobile>
                  <div style={{ fontSize: 13, color: '#1e293b', lineHeight: 1.75 }}>
                    <div><strong>មុខតំណែង៖</strong> {liveCert.position}</div>
                  </div>
                </ReportEditableZone>
              </>
            )}
            {subTab === 'leave' && (
              <>
                <div style={{ fontFamily: MOUL_FONT, fontSize: 14.5, color: '#be123c', textAlign: 'center' }}>ពាក្យសុំច្បាប់ឈប់សម្រាក</div>
                <ReportEditableZone editMode={canEdit && isEditing} canEdit={canEdit} sectionId="teacher" label="ព័ត៌មានគ្រូ" activeSectionId={activeEditSection} onSelectSection={selectEditSection} isMobile>
                  <div style={{ fontSize: 13, color: '#1e293b', lineHeight: 1.75 }}>
                    <div><strong>គ្រូ៖</strong> {liveLeave.teacherName} ({liveLeave.position})</div>
                  </div>
                </ReportEditableZone>
                <ReportEditableZone editMode={canEdit && isEditing} canEdit={canEdit} sectionId="leave_detail" label="រយៈពេល & មូលហេតុ" activeSectionId={activeEditSection} onSelectSection={selectEditSection} isMobile>
                  <div style={{ fontSize: 13, color: '#1e293b', lineHeight: 1.75 }}>
                    <div><strong>រយៈពេល៖</strong> {liveLeave.daysCount} ({liveLeave.fromDate} → {liveLeave.toDate})</div>
                    <div><strong>មូលហេតុ៖</strong> <KhmerInlineFormatted text={liveLeave.reason || ''} /></div>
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
          <A4SheetScaler orientation="portrait">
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
