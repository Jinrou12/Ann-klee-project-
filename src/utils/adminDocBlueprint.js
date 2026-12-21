/**
 * Single Document Blueprint Engine (ប្លង់កណ្ដាលតែ ១)
 *
 * ONE declarative blueprint feeds ALL 5 output surfaces automatically:
 *   1. PC Screen A4 Preview
 *   2. Mobile A4 Preview (via A4SheetScaler)
 *   3. Print (PC & Mobile AirPrint/Share)
 *   4. PDF Export (html2canvas -> jsPDF)
 *   5. Word (.docx) Export (OpenXML via exportAdminBlueprintToWord)
 *
 * Edit a field, header, photo box, bold/moul style, dotted placeholder, or signature
 * ONCE inside the blueprint builder and ALL 5 surfaces stay 100% 1:1 synchronized.
 */
import { DOC_TYPOGRAPHY } from './documentTypographyStandard';
import { toKhmerDigits } from './khmerNumerals';
import { getBuddhistEra, getKhmerZodiac, getKhmerSak } from './khmerCalendar';
import {
  cleanFillableInput,
  displayFillable,
  formatFillableInline,
  formatOfficialDocNo,
  isBlankOrDotPlaceholder
} from './fillableFieldHelpers';

export const DEFAULT_PROTECTED_KHMER_WORDS = ['ខ្ញុំបាទ/នាងខ្ញុំ', 'នាងខ្ញុំ', 'ខ្ញុំព្រះករុណា'];

export const TEACHER_ROLE_OPTIONS = [
  { id: 'civil_servant', shortLabel: 'ក្របខណ្ឌ', fullLabel: 'គ្រូបង្រៀនក្របខណ្ឌ' },
  { id: 'contract', shortLabel: 'កិច្ចសន្យា', fullLabel: 'គ្រូបង្រៀនកិច្ចសន្យា' },
  { id: 'volunteer', shortLabel: 'ស្ម័គ្រចិត្ត', fullLabel: 'គ្រូបង្រៀនស្ម័គ្រចិត្ត' },
  { id: 'librarian', shortLabel: 'បណ្ណារក្ស', fullLabel: 'បណ្ណារក្ស' },
  { id: 'assistant', shortLabel: 'ជំនួយការ', fullLabel: 'ជំនួយការ' }
];

export function getHrYearParts(activeYear = '2026', useKhmerNumerals = true) {
  const yNum = parseInt(String(activeYear || '2026').replace(/[^0-9]/g, ''), 10) || 2026;
  const fmt = (v) => (useKhmerNumerals ? toKhmerDigits(v) : String(v));
  const yKh = fmt(yNum);
  const beStr = fmt(getBuddhistEra(yNum));
  const zodiac = getKhmerZodiac(yNum);
  const sak = getKhmerSak(yNum);
  return {
    yNum,
    yKh,
    beStr,
    zodiac,
    sak,
    blankLunar: `ថ្ងៃ................ ខែ........... ឆ្នាំ${zodiac} ${sak} ព.ស.${beStr}`,
    blankSolarMake: `ធ្វើនៅថ្ងៃទី.......... ខែ.......... ឆ្នាំ${yKh}`,
    blankSolarPlace: `កំពង់ចាម ថ្ងៃទី.......... ខែ.......... ឆ្នាំ${yKh}`
  };
}

/**
 * Helper: build a typed run that automatically obeys Rule 22 (`dottedBlank` standard):
 * - When raw input is empty/dots -> renders in Khmer OS Siemreap Regular 400 (NEVER Bold/Muol!)
 * - When filled with real text -> applies `filledType` ('normal' | 'bold' | 'moul')
 */
export function makeFillableRun(rawValue, fallbackDots, filledType = 'normal') {
  const isBlank = isBlankOrDotPlaceholder(rawValue);
  if (isBlank) {
    return { text: fallbackDots, kind: 'dotted' };
  }
  return {
    text: displayFillable(rawValue, fallbackDots),
    kind: filledType
  };
}

/**
 * 1. ពាក្យសុំបម្រើការងារ (Application Request — Part 1)
 */
export function buildTeacherApplicationBlueprint(app, { activeYear = '2026', useKhmerNumerals = true } = {}) {
  if (!app) return null;
  const { yKh, blankLunar, blankSolarMake, blankSolarPlace } = getHrYearParts(activeYear, useKhmerNumerals);
  const rawRole = cleanFillableInput(app.roleType || app.position || '');
  const fRoleDotted = '....................................';
  const fRoleDisplay = rawRole || fRoleDotted;
  const fNameKhInline = formatFillableInline(app.nameKh, '........................................', '**');
  const fGender = displayFillable(app.gender, '............');
  const fNat = displayFillable(app.nationality, 'ខ្មែរ');
  const fDob = displayFillable(app.dob, '......... / ......... / .................');
  const fAddr = displayFillable(
    app.currentAddress,
    'ភូមិ.................. ឃុំ/សង្កាត់.................. ស្រុក/ក្រុង.................. ខេត្តកំពង់ចាម'
  );
  const fLunar = displayFillable(app.lunarDate, blankLunar);
  const fSolar = displayFillable(app.solarDate, blankSolarMake);
  const fDirLunar = displayFillable(app.directorLunarDate, blankLunar);
  const fDirSolar = displayFillable(app.directorSolarDate, blankSolarPlace);

  const subTitleLine = rawRole
    ? { text: `ជា${rawRole} ប្រចាំឆ្នាំ${yKh}`, role: 'titleSub' }
    : {
        role: 'titleSub',
        runs: [
          { text: 'ជា', kind: 'moul' },
          { text: fRoleDotted, kind: 'dotted' },
          { text: ` ប្រចាំឆ្នាំ${yKh}`, kind: 'moul' }
        ]
      };

  return {
    orientation: 'portrait',
    bodySizePt: DOC_TYPOGRAPHY.body.wordPt,
    lineHeight: DOC_TYPOGRAPHY.body.lineHeight,
    header: {
      layout: 'kingdom_center',
      kingdomPx: 18.7,
      mottoPx: 16,
      kingdomPt: 14,
      mottoPt: 12,
      dividerWidth: 132,
      marginBottom: 8
    },
    blocks: [
      {
        type: 'titleBlock',
        zone: { id: 'personal', label: 'ព័ត៌មានផ្ទាល់ខ្លួន' },
        marginBottom: 12,
        lines: [
          { text: 'ពាក្យសុំបម្រើការងារ', role: 'titleMain' },
          subTitleLine
        ]
      },
      {
        type: 'justified',
        zone: { id: 'personal', label: 'ព័ត៌មានផ្ទាល់ខ្លួន' },
        text: `ខ្ញុំបាទ/នាងខ្ញុំឈ្មោះ ${fNameKhInline} ភេទ ${fGender} សញ្ជាតិ${fNat} ថ្ងៃខែឆ្នាំកំណើត៖ ${fDob} បច្ចុប្បន្នស្នាក់នៅ ${fAddr}។`,
        firstLineIndent: DOC_TYPOGRAPHY.body.firstLineIndentPx,
        marginBottom: 10
      },
      {
        type: 'titleBlock',
        marginTop: 8,
        marginBottom: 10,
        lineHeight: 1.65,
        lines: [
          { text: 'សូមក្រាបថ្វាយបង្គំចូលមក', role: 'titleSub' },
          { text: 'ព្រះនាយកសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម', role: 'titleSchool' }
        ]
      },
      {
        type: 'justified',
        zone: { id: 'personal', label: 'ព័ត៌មានផ្ទាល់ខ្លួន' },
        text: `==កម្មវត្ថុ៖== សំណើសុំចូលបម្រើការងារជា${fRoleDisplay} ប្រចាំឆ្នាំ${yKh} នៅសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម។`,
        firstLineIndent: 0,
        marginBottom: 10
      },
      {
        type: 'bulletList',
        heading: 'សូមជូនភ្ជាប់មកជាមួយនូវ ៖',
        paddingLeft: 28,
        leftIndentTwips: 420,
        lineHeight: 1.76,
        marginTop: 8,
        marginBottom: 4,
        items: [
          { text: '- ប្រវត្តិរូបសង្ខេប ចំនួន ០២ ច្បាប់' },
          { text: '- កិច្ចសន្យា ចំនួន ០២ ច្បាប់' },
          { text: '- អត្តសញ្ញាណប័ណ្ណ (ថតចម្លង) ចំនួន ០២ ច្បាប់', isExternalPaper: true },
          { text: '- រូបថត (៤×៦) ចំនួន ០២ សន្លឹក', isExternalPaper: true },
          {
            isExternalPaper: true,
            runs: [
              { text: '- សញ្ញាបត្រពាក់ព័ន្ធ (បើមាន) ចំនួន ', kind: 'normal' },
              { text: '.......', kind: 'dotted' },
              { text: ' សន្លឹក', kind: 'normal' }
            ]
          },
          { text: '- រូបថត Digital (file JPG) ចំនួន ០១ file' }
        ]
      },
      {
        type: 'signatures',
        zone: { id: 'signatures', label: 'ហត្ថលេខា' },
        layout: 'dual',
        marginTop: 18,
        leftPadTop: 18,
        leftWidthPct: 49,
        rightWidthPct: 49,
        leftLines: [
          { text: 'លេខ........................', kind: 'dottedMeta' },
          { text: 'បានឃើញ និងឯកភាព', kind: 'mottoMoul' },
          { text: fDirLunar, kind: 'dateMeta' },
          { text: fDirSolar, kind: 'dateMeta' },
          { text: 'ព្រះនាយកសាលា', kind: 'sigTitle', marginTop: 4 }
        ],
        rightLines: [
          { text: fLunar, kind: 'dateMeta' },
          { text: fSolar, kind: 'dateMeta' },
          { text: 'ហត្ថលេខាសាមីខ្លួន', kind: 'sigTitle', marginTop: 4 }
        ]
      }
    ]
  };
}

/**
 * 2. ប្រវត្តិរូបសង្ខេប (CV — Part 2)
 * Includes the bordered 4x6 photo box on BOTH Screen/PDF AND Word (.docx)!
 */
export function buildTeacherCvBlueprint(app, { activeYear = '2026', useKhmerNumerals = true } = {}) {
  if (!app) return null;
  const { yKh, blankLunar, blankSolarMake } = getHrYearParts(activeYear, useKhmerNumerals);
  const fNameLatin = displayFillable(app.nameLatin, '........................................');
  const fGender = displayFillable(app.gender, '............');
  const fNat = displayFillable(app.nationality, 'ខ្មែរ');
  const fDob = displayFillable(app.dob, '......... / ......... / .................');
  const fBirthV = displayFillable(app.birthVillage, '..................');
  const fBirthC = displayFillable(app.birthCommune, '..................');
  const fBirthD = displayFillable(app.birthDistrict, '..................');
  const fBirthP = displayFillable(app.birthProvince, '..................');
  const fAddr = displayFillable(
    app.currentAddress,
    'ភូមិ.................. ឃុំ/សង្កាត់.................. ស្រុក/ក្រុង.................. ខេត្តកំពង់ចាម'
  );
  const fEdu = displayFillable(app.education, '........................................');
  const fIdCard = displayFillable(app.idCardNo, '........................................');
  const fPhone = displayFillable(app.phone, '........................................');
  const fEmail = displayFillable(app.email, '........................................');
  const fLunar = displayFillable(app.lunarDate, blankLunar);
  const fSolar = displayFillable(app.solarDate, blankSolarMake);
  const isLunarDotted = isBlankOrDotPlaceholder(app.lunarDate);
  const isSolarDotted = isBlankOrDotPlaceholder(app.solarDate);

  return {
    orientation: 'portrait',
    bodySizePt: DOC_TYPOGRAPHY.body.wordPt,
    lineHeight: 1.72,
    header: {
      layout: 'kingdom_center_org_left_photo',
      kingdomPx: 18.7,
      mottoPx: 16,
      kingdomPt: 14,
      mottoPt: 12,
      dividerWidth: 132,
      marginBottom: 6,
      leftAlign: 'center',
      leftPadTop: 14,
      leftLineHeight: 1.85,
      leftLines: [
        { text: 'មន្ទីរធម្មការ និងសាសនា ខេត្តកំពង់ចាម', isMain: true },
        { text: 'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង', isMain: false },
        { text: 'ក្រុងកំពង់ចាម', isMain: false }
      ],
      photoBox: { label: 'រូបថត ៤×៦', widthPx: 78, heightPx: 96, offsetRightPx: 78, photoDataUrl: app.photoDataUrl || '' }
    },
    blocks: [
      {
        type: 'titleBlock',
        marginBottom: 8,
        lines: [{ text: 'ប្រវត្តិរូបសង្ខេប', role: 'titleMain' }]
      },
      {
        type: 'sectionHeading',
        text: 'ក. ព័ត៌មានផ្ទាល់ខ្លួន',
        marginBottom: 3
      },
      {
        type: 'plainLines',
        zone: { id: 'personal', label: 'ព័ត៌មានផ្ទាល់ខ្លួន' },
        paddingLeft: 14,
        leftIndentTwips: 260,
        marginBottom: 0,
        lines: [
          {
            runs: [
              { text: '- គោត្តនាម និងនាម៖ ', kind: 'normal' },
              makeFillableRun(app.nameKh, '........................................', 'bold'),
              { text: ' \u00A0\u00A0 ភេទ៖ ', kind: 'normal' },
              { text: fGender, kind: isBlankOrDotPlaceholder(app.gender) ? 'dotted' : 'normal' },
              { text: ' \u00A0\u00A0 សញ្ជាតិ៖ ', kind: 'normal' },
              { text: fNat, kind: 'normal' }
            ]
          },
          { text: `- អក្សរពុម្ពឡាតាំង៖ ${fNameLatin}` },
          { text: `- ថ្ងៃខែឆ្នាំកំណើត៖ ${fDob}` }
        ]
      },
      {
        type: 'plainLines',
        zone: { id: 'birth_edu', label: 'កំណើត & វប្បធម៌' },
        paddingLeft: 14,
        leftIndentTwips: 260,
        marginBottom: 8,
        lines: [
          { text: `- ទីកន្លែងកំណើត៖ ភូមិ${fBirthV} ឃុំ/សង្កាត់${fBirthC} ស្រុក/ក្រុង${fBirthD} ខេត្ត${fBirthP}` },
          { text: `- កម្រិតវប្បធម៌៖ ${fEdu}` },
          { text: `- លេខអត្តសញ្ញាណប័ណ្ណសញ្ជាតិខ្មែរ ឬឆាយា៖ ${fIdCard}` },
          { text: `- អង្គភាពបំពេញការងារ៖ ${app.workUnit || ''}` },
          {
            runs: [
              { text: '- មុខតំណែងស្នើបម្រើការងារ៖ ', kind: 'normal' },
              makeFillableRun(app.roleType || app.position, '....................................', 'normal'),
              { text: ' \u00A0 ស្ថានភាព៖ ', kind: 'normal' },
              makeFillableRun(app.staffStatus, '............', 'normal'),
              { text: ` \u00A0 ឆ្នាំ ${yKh}`, kind: 'normal' }
            ]
          }
        ]
      },
      {
        type: 'sectionHeading',
        zone: { id: 'contact', label: 'ទំនាក់ទំនង' },
        text: 'ខ. ព័ត៌មានទំនាក់ទំនង',
        marginBottom: 3
      },
      {
        type: 'plainLines',
        zone: { id: 'contact', label: 'ទំនាក់ទំនង' },
        paddingLeft: 14,
        leftIndentTwips: 260,
        marginBottom: 10,
        lines: [
          { text: `- អាសយដ្ឋានបច្ចុប្បន្ន៖ ${fAddr}` },
          { text: `- លេខទូរស័ព្ទ៖ ${fPhone}` },
          { text: `- អ៊ីម៉ែល (ប្រសិនបើមាន)៖ ${fEmail}` }
        ]
      },
      {
        type: 'justified',
        text: 'ខ្ញុំបាទ/នាងខ្ញុំ/អាត្មាភាព សូមធានាអះអាងចំពោះព័ត៌មានខាងលើថា ពិតជាត្រឹមត្រូវប្រាកដមែន។',
        firstLineIndent: DOC_TYPOGRAPHY.body.firstLineIndentPx,
        lineHeight: 1.72,
        marginTop: 6,
        marginBottom: 12
      },
      {
        type: 'signatures',
        zone: { id: 'signatures', label: 'ហត្ថលេខា' },
        layout: 'right_only',
        marginTop: 4,
        rightWidthPct: 54,
        rightLines: [
          { text: fLunar, kind: isLunarDotted ? 'dateMeta' : 'dateFilled' },
          { text: fSolar, kind: isSolarDotted ? 'dateMeta' : 'dateFilled' },
          { text: 'ហត្ថលេខាសាមីខ្លួន', kind: 'sigTitle', marginTop: 4 }
        ]
      }
    ]
  };
}

/**
 * 3. កិច្ចសន្យាបម្រើការងារ (Employment Contract — Part 3)
 */
export function buildTeacherContractBlueprint(app, { activeYear = '2026', useKhmerNumerals = true } = {}) {
  if (!app) return null;
  const { yKh, blankLunar, blankSolarMake } = getHrYearParts(activeYear, useKhmerNumerals);
  const rawRole = cleanFillableInput(app.roleType || app.position || '');
  const fRoleDotted = '....................................';
  const fRoleDisplay = rawRole || fRoleDotted;
  const fNameKhInline = formatFillableInline(app.nameKh, '........................................', '**');
  const fGender = displayFillable(app.gender, '............');
  const fAge = displayFillable(app.age, '........');
  const fNat = displayFillable(app.nationality, 'ខ្មែរ');
  const fAddr = displayFillable(
    app.currentAddress,
    'ភូមិ.................. ឃុំ/សង្កាត់.................. ស្រុក/ក្រុង.................. ខេត្តកំពង់ចាម'
  );
  const fLunar = displayFillable(app.lunarDate, blankLunar);
  const fSolar = displayFillable(app.solarDate, blankSolarMake);
  const isLunarDotted = isBlankOrDotPlaceholder(app.lunarDate);
  const isSolarDotted = isBlankOrDotPlaceholder(app.solarDate);

  const contractSubTitleLine = rawRole
    ? { text: `ជា${rawRole} ប្រចាំឆ្នាំ${yKh}`, role: 'titleSub' }
    : {
        role: 'titleSub',
        runs: [
          { text: 'ជា', kind: 'moul' },
          { text: fRoleDotted, kind: 'dotted' },
          { text: ` ប្រចាំឆ្នាំ${yKh}`, kind: 'moul' }
        ]
      };

  return {
    orientation: 'portrait',
    bodySizePt: DOC_TYPOGRAPHY.body.wordPt,
    lineHeight: DOC_TYPOGRAPHY.body.lineHeight,
    header: {
      layout: 'kingdom_center',
      kingdomPx: 18.7,
      mottoPx: 16,
      kingdomPt: 14,
      mottoPt: 12,
      dividerWidth: 132,
      marginBottom: 8
    },
    blocks: [
      {
        type: 'titleBlock',
        zone: { id: 'personal', label: 'ព័ត៌មានផ្ទាល់ខ្លួន' },
        marginBottom: 12,
        lines: [
          { text: 'កិច្ចសន្យាបម្រើការងារ', role: 'titleMain' },
          contractSubTitleLine
        ]
      },
      {
        type: 'justified',
        text: 'ព្រះនាយកសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ត្រូវបានទទួលស្គាល់ថាជា **ភាគី «ក»** ។',
        firstLineIndent: DOC_TYPOGRAPHY.body.firstLineIndentPx,
        marginBottom: 8
      },
      {
        type: 'justified',
        zone: { id: 'personal', label: 'ព័ត៌មានផ្ទាល់ខ្លួន' },
        text: `ឈ្មោះ ${fNameKhInline} ភេទ ${fGender} អាយុ ${fAge} ឆ្នាំ សញ្ជាតិ${fNat} មានអាសយដ្ឋានបច្ចុប្បន្ននៅ ${fAddr} ត្រូវបានទទួលស្គាល់ថាជា **ភាគី «ខ»** ។`,
        firstLineIndent: DOC_TYPOGRAPHY.body.firstLineIndentPx,
        marginBottom: 10
      },
      {
        type: 'plainLines',
        bold: true,
        marginBottom: 8,
        lines: [{ text: 'ភាគីទាំងពីរបានព្រមព្រៀងគ្នាធ្វើកិច្ចសន្យា ដូចខាងក្រោម ៖' }]
      },
      {
        type: 'justified',
        text: `**ប្រការ ១៖** ភាគី «ក» បានយល់ព្រមឱ្យភាគី «ខ» ចូលបម្រើការងារជា${fRoleDisplay} សម្រាប់ឆ្នាំសិក្សា ${yKh} ។`,
        firstLineIndent: 30,
        marginBottom: 8
      },
      {
        type: 'justified',
        text: `**ប្រការ ២៖** ភាគី «ខ» ត្រូវអនុវត្តភារកិច្ចរបស់ខ្លួន ក្នុងមុខងារជា${fRoleDisplay} នៃសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ដោយគោរពតាមបទបញ្ជាផ្ទៃក្នុង វិន័យ និងកាលវិភាគការងាររបស់សាលាឱ្យបានខ្ជាប់ខ្ជួន។`,
        firstLineIndent: 30,
        marginBottom: 8
      },
      {
        type: 'justified',
        text: '**ប្រការ ៣៖** កិច្ចសន្យានេះធ្វើឡើងចំនួន ០២ ច្បាប់ដើម មានតម្លៃស្មើគ្នាចំពោះមុខច្បាប់ និងមានសុពលភាពចាប់ពីថ្ងៃចុះហត្ថលេខានេះតទៅ។',
        firstLineIndent: 30,
        marginBottom: 14
      },
      {
        type: 'signatures',
        zone: { id: 'signatures', label: 'ហត្ថលេខា' },
        layout: 'center_date_dual',
        marginTop: 4,
        leftPadTop: 0,
        leftWidthPct: 46,
        rightWidthPct: 46,
        centerDateLines: [
          { text: fLunar, kind: isLunarDotted ? 'dateMeta' : 'dateFilled' },
          { text: fSolar, kind: isSolarDotted ? 'dateMeta' : 'dateFilled' }
        ],
        leftLines: [
          { text: 'ភាគី «ក»', kind: 'sigTitle' },
          { text: 'ព្រះនាយកសាលា', kind: 'mottoMoul', marginTop: 4 }
        ],
        rightLines: [
          { text: 'ភាគី «ខ»', kind: 'sigTitle' },
          { text: 'សាមីខ្លួន', kind: 'mottoMoul', marginTop: 4 }
        ]
      }
    ]
  };
}

/**
 * 4. វិញ្ញាបនបត្ររដ្ឋបាល (Admin Certificate)
 * Aligned 2-col bold info grid + Muol Light filled name + 2-line work unit on BOTH Screen/PDF AND Word!
 */
export function buildTeacherCertificateBlueprint(cert, { activeYear = '2026', useKhmerNumerals = true } = {}) {
  if (!cert) return null;
  const { blankLunar, blankSolarPlace } = getHrYearParts(activeYear, useKhmerNumerals);
  const fCertDocNo = formatOfficialDocNo(cert.docNoLine, {
    prefix: 'លេខ៖ ',
    suffix: ' ព.ប.ហ.ណ',
    fallbackDots: '.....................'
  });
  const fCertDob = displayFillable(cert.dob, '.........-.........-.............');
  const fCertBirthPlace = displayFillable(cert.birthPlace, '............................................................');
  const fCertAddr = displayFillable(cert.currentAddress, '............................................................');
  const fCertPosition = displayFillable(cert.position, '........................................');
  const fCertConfirm = displayFillable(
    cert.confirmParagraph,
    '...............................................................................................................................។'
  );
  const fCertUsage = displayFillable(
    cert.usageParagraph,
    '...............................................................................................................................។'
  );
  const fCertLunar = displayFillable(cert.lunarDate, blankLunar);
  const fCertSolar = displayFillable(cert.solarDate, blankSolarPlace);
  const isCertLunarDotted = isBlankOrDotPlaceholder(cert.lunarDate);
  const isCertSolarDotted = isBlankOrDotPlaceholder(cert.solarDate);

  const confirmBlocks = [
    {
      type: 'justified',
      zone: { id: 'confirm', label: 'ឃ្លាបញ្ជាក់' },
      text: fCertConfirm,
      firstLineIndent: DOC_TYPOGRAPHY.body.firstLineIndentPx,
      marginTop: 10,
      marginBottom: 6
    },
    {
      type: 'justified',
      zone: { id: 'confirm', label: 'ឃ្លាបញ្ជាក់' },
      text: fCertUsage,
      firstLineIndent: DOC_TYPOGRAPHY.body.firstLineIndentPx,
      marginBottom: cert.validityParagraph ? 6 : 0
    }
  ];
  if (cert.validityParagraph) {
    confirmBlocks.push({
      type: 'justified',
      zone: { id: 'confirm', label: 'ឃ្លាបញ្ជាក់' },
      text: cert.validityParagraph,
      firstLineIndent: DOC_TYPOGRAPHY.body.firstLineIndentPx,
      marginBottom: 0
    });
  }

  return {
    orientation: 'portrait',
    bodySizePt: DOC_TYPOGRAPHY.body.wordPt,
    lineHeight: DOC_TYPOGRAPHY.body.lineHeight,
    header: {
      layout: 'kingdom_center_org_left',
      zone: { id: 'header', label: 'ក្បាល & លេខលិខិត' },
      kingdomPx: 18.7,
      mottoPx: 16,
      kingdomPt: 14,
      mottoPt: 12,
      dividerWidth: 132,
      marginBottom: 8,
      orgMarginTop: 4,
      leftLines: [
        { text: cert.ministryLine, isMain: true },
        { text: cert.schoolLine, isMain: false },
        { text: cert.districtLine, isMain: false }
      ],
      docNoLine: fCertDocNo
    },
    blocks: [
      {
        type: 'titleBlock',
        zone: { id: 'header', label: 'ក្បាល & លេខលិខិត' },
        marginBottom: 14,
        lines: [
          { text: 'វិញ្ញាបនបត្ររដ្ឋបាល', role: 'titleMain' },
          { text: cert.certifierLine, role: 'titleSchool', marginTop: 4 },
          { text: 'សូមបញ្ជាក់ថា៖', role: 'titleSub' }
        ]
      },
      {
        type: 'infoGrid',
        zone: { id: 'teacher', label: 'ព័ត៌មានគ្រូ' },
        labelWidthPx: 178,
        labelWidthTwips: 2650,
        boldLabels: true,
        paddingX: 6,
        marginBottom: 0,
        rows: [
          {
            label: 'នាមត្រកូលនិងនាមខ្លួន',
            valueRuns: [
              makeFillableRun(cert.nameKh, '..............................', 'moul'),
              { text: ' ជាអក្សរឡាតាំង ', kind: 'normal' },
              makeFillableRun(cert.nameLatin, '..............................', 'bold'),
              { text: ' ភេទ ', kind: 'normal' },
              makeFillableRun(cert.gender, '..........', 'bold')
            ]
          },
          { label: 'ថ្ងៃខែឆ្នាំកំណើត', valueText: fCertDob },
          { label: 'ទីកន្លែងកំណើត', valueText: fCertBirthPlace },
          { label: 'អាសយដ្ឋានបច្ចុប្បន្ន', valueText: fCertAddr }
        ]
      },
      {
        type: 'infoGrid',
        zone: { id: 'work', label: 'តំណែង & អង្គភាព' },
        labelWidthPx: 178,
        labelWidthTwips: 2650,
        boldLabels: true,
        paddingX: 6,
        marginBottom: 0,
        rows: [
          { label: 'មុខតំណែង', valueText: fCertPosition },
          {
            label: 'អង្គភាពបម្រើការងារ',
            valueText: cert.workUnitLine1 || '',
            subLines: cert.workUnitLine2 ? [cert.workUnitLine2] : []
          }
        ]
      },
      ...confirmBlocks,
      {
        type: 'signatures',
        zone: { id: 'signatures', label: 'ហត្ថលេខា' },
        layout: 'right_only',
        marginTop: 16,
        rightWidthPct: 54,
        rightLines: [
          { text: fCertLunar, kind: isCertLunarDotted ? 'dateMeta' : 'dateFilled' },
          { text: fCertSolar, kind: isCertSolarDotted ? 'dateMeta' : 'dateFilled' },
          { text: cert.signerTitle || 'នាយកសាលា', kind: 'sigTitle', marginTop: 5 }
        ]
      }
    ]
  };
}

/**
 * 5. ពាក្យសុំច្បាប់ឈប់សម្រាកគ្រូ (Teacher Leave Request)
 * Protects `ខ្ញុំបាទ/នាងខ្ញុំ` & `នាងខ្ញុំ` from mid-word splitting + aligns hanging `កម្មវត្ថុ` & `មូលហេតុ` 1:1!
 */
export function buildTeacherLeaveBlueprint(leave, { activeYear = '2026', useKhmerNumerals = true } = {}) {
  if (!leave) return null;
  const { blankLunar, blankSolarPlace } = getHrYearParts(activeYear, useKhmerNumerals);
  const ministryLine = leave.ministryLine || 'មន្ទីរធម្មការ និងសាសនាខេត្តកំពង់ចាម';
  const schoolLine = leave.schoolLine || 'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង';
  const districtLine = leave.districtLine || 'ក្រុងកំពង់ចាម';
  const fTeacherNameInline = formatFillableInline(leave.teacherName, '.....................', '**');
  const fGender = displayFillable(leave.gender, '...........');
  const fPosition = displayFillable(leave.position, '..................');
  const fSubject = displayFillable(leave.subjectOrClass, '...........................');
  const rawDaysStr = cleanFillableInput(leave.daysCount).replace(/\s+/g, ' ').trim();
  const rawDaysClean = useKhmerNumerals ? toKhmerDigits(rawDaysStr) : rawDaysStr;
  const isDaysBlank = !rawDaysClean;
  const hasDaysUnit = !isDaysBlank && /ថ្ងៃ/.test(rawDaysClean);
  const cleanDays = rawDaysClean || '..........................';
  const fFromDate = displayFillable(leave.fromDate, 'ថ្ងៃទី................. ខែ.............. ឆ្នាំ២០..........');
  const fToDate = displayFillable(leave.toDate, 'ថ្ងៃទី......... ខែ............. ឆ្នាំ២០..............');
  const fReason = displayFillable(
    leave.reason,
    '.....................................................................................................................។'
  );
  const rawApprovedClean = cleanFillableInput(leave.approvedDaysText).replace(/\s+/g, ' ').trim();
  const fApprovedDays = displayFillable(
    rawApprovedClean ? (useKhmerNumerals ? toKhmerDigits(rawApprovedClean) : rawApprovedClean) : '',
    '.........'
  );
  const approvedHasDayUnit = Boolean(rawApprovedClean) && /ថ្ងៃ/.test(fApprovedDays);
  const fLunar = displayFillable(leave.lunarDate, blankLunar);
  const fSolar = displayFillable(leave.solarDate, blankSolarPlace);
  const isLeaveLunarDotted = isBlankOrDotPlaceholder(leave.lunarDate);
  const isLeaveSolarDotted = isBlankOrDotPlaceholder(leave.solarDate);

  return {
    orientation: 'portrait',
    bodySizePt: DOC_TYPOGRAPHY.body.wordPt,
    lineHeight: DOC_TYPOGRAPHY.body.lineHeight,
    header: {
      layout: 'kingdom_center_org_left',
      kingdomPx: 18.7,
      mottoPx: 16,
      kingdomPt: 14,
      mottoPt: 12,
      dividerWidth: 132,
      marginBottom: 10,
      orgMarginTop: 4,
      leftLines: [
        { text: ministryLine, isMain: true },
        { text: schoolLine, isMain: false },
        { text: districtLine, isMain: false }
      ]
    },
    blocks: [
      {
        type: 'titleBlock',
        marginBottom: 14,
        lines: [{ text: 'ពាក្យសុំច្បាប់ឈប់សម្រាក', role: 'titleMain' }]
      },
      {
        type: 'justified',
        zone: { id: 'teacher', label: 'ព័ត៌មានគ្រូ' },
        text: `ខ្ញុំព្រះករុណា/ខ្ញុំបាទ/ឈ្មោះ ${fTeacherNameInline} ភេទ ${fGender} ជា ${fPosition} ពុទ្ធិកបឋមសិក្សាដែល ${fSubject} នៅសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម ខេត្តកំពង់ចាម។`,
        firstLineIndent: DOC_TYPOGRAPHY.body.firstLineIndentPx,
        marginBottom: 12
      },
      {
        type: 'titleBlock',
        marginTop: 10,
        marginBottom: 14,
        lineHeight: 1.65,
        lines: [
          { text: 'សូមក្រាបថ្វាយបង្គំ', role: 'titleSub' },
          { text: 'ព្រះនាយកសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង កំពង់ចាម', role: 'titleSchool' }
        ]
      },
      {
        type: 'hangingField',
        zone: { id: 'leave_detail', label: 'រយៈពេល & មូលហេតុ' },
        label: 'កម្មវត្ថុ',
        labelMoul: true,
        labelWidthPx: 88,
        labelWidthTwips: 1320,
        marginBottom: 10,
        valueRuns: [
          { text: 'សំណើសុំច្បាប់ឈប់សម្រាកពីការងារចំនួន ', kind: 'normal' },
          isDaysBlank
            ? { text: cleanDays, kind: 'dotted' }
            : { text: cleanDays, kind: 'bold' },
          { text: `${hasDaysUnit ? '' : ' ថ្ងៃ'} គិតចាប់ពី ${fFromDate} ដល់ ${fToDate} ។`, kind: 'normal' }
        ]
      },
      {
        type: 'hangingField',
        zone: { id: 'leave_detail', label: 'រយៈពេល & មូលហេតុ' },
        label: 'មូលហេតុ',
        labelMoul: true,
        labelWidthPx: 88,
        labelWidthTwips: 1320,
        marginBottom: 14,
        inlineFormattedText: fReason
      },
      {
        type: 'justified',
        text: 'អាស្រ័យហេតុដូចបានប្រគេនជូនតាមកម្មវត្ថុខាងលើ សូម **ព្រះនាយក** មេត្តាអនុញ្ញាតច្បាប់ឱ្យខ្ញុំព្រះករុណា ខ្ញុំបាទ/នាងខ្ញុំ ដោយក្ដីអនុគ្រោះ។',
        firstLineIndent: DOC_TYPOGRAPHY.body.firstLineIndentPx,
        marginBottom: 10,
        protectWords: DEFAULT_PROTECTED_KHMER_WORDS
      },
      {
        type: 'justified',
        text: 'សូមព្រះនាយក ព្រះមេត្តា ទទួលនូវការគោរពដ៏ខ្ពង់ខ្ពស់បំផុតអំពីខ្ញុំព្រះករុណា ខ្ញុំបាទ/នាងខ្ញុំ។',
        firstLineIndent: DOC_TYPOGRAPHY.body.firstLineIndentPx,
        marginBottom: 20,
        protectWords: DEFAULT_PROTECTED_KHMER_WORDS
      },
      {
        type: 'signatures',
        zone: { id: 'signatures', label: 'ហត្ថលេខា' },
        layout: 'dual',
        marginTop: 18,
        leftPadTop: 18,
        leftWidthPct: 46,
        rightWidthPct: 52,
        leftLines: [
          {
            kind: 'runs',
            runs: [
              { text: 'បានឃើញនិង', kind: 'mottoMoul' },
              { text: '................', kind: 'dottedMeta' }
            ]
          },
          { text: `អនុញ្ញាតច្បាប់ចំនួន${fApprovedDays}${approvedHasDayUnit ? '' : 'ថ្ងៃ'}`, kind: 'dottedMeta', marginTop: 2 },
          { text: 'នាយកសាលា', kind: 'sigTitle', marginTop: 6 }
        ],
        rightLines: [
          { text: fLunar, kind: isLeaveLunarDotted ? 'dateMeta' : 'dateFilled' },
          { text: fSolar, kind: isLeaveSolarDotted ? 'dateMeta' : 'dateFilled' },
          { text: 'ហត្ថលេខាសាមីខ្លួន', kind: 'sigTitle', marginTop: 6 }
        ]
      }
    ]
  };
}
