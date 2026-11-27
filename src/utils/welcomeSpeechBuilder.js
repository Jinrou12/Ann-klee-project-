// Welcome Speech (កិច្ចស្វាគមន៍ — ពិធីចែកបណ្ណសរសើរ) Model Builder
// Dynamically pulls School History Background (I. សាវតារ), Current Teacher/Staff Counts (II. ក. គណៈគ្រូ),
// and Both Old & New Academic Year Student Counts (II. ខ. សមណសិស្ស) as bullet points.
import { toKhmerDigits, toEnglishDigits } from './khmerNumerals.js';
import {
  DEFAULT_STAFF_STATS,
  buildAdminReportDisplayModel
} from './adminReportBuilder.js';
import { buildSchoolHistoryModel, PARAGRAPH_INDENT_SPACES } from './schoolHistoryBuilder.js';
import { buildMinistryReportModel } from './ministryReportBuilder.js';

export const WELCOME_SPEECH_STORAGE_PREFIX = 'award-welcome-';
const CONCLUSION_INDENT_SPACES = '        '; // 8 spaces ≈ classic ~42px indent (WYSIWYG Edit === A4)

export const WELCOME_SPEECH_SECTION_LABELS = {
  welcome_header: 'លេខលិខិត & ចំណងជើង',
  welcome_salutations: 'គារវកិច្ចស្វាគមន៍ (ចំណុច ➢)',
  welcome_background: 'I. សាវតារ',
  welcome_stats_staff: 'II. ក. គណៈគ្រូ (បច្ចុប្បន្ន)',
  welcome_stats_students: 'II. ខ. សមណសិស្ស (ឆ្នាំចាស់ និងថ្មី)',
  welcome_conclusion: 'III. សេចក្ដីបញ្ចប់',
  welcome_signature: 'កាលបរិច្ឆេទ & ហត្ថលេខា'
};

export const DEFAULT_WELCOME_SALUTATION_LINES = [
  'ជាបឋមខ្ញុំព្រះករុណា សូមក្រាបថ្វាយបង្គំ សីលសំវរ បិត តាំងឆេង ព្រះនាគមុនី ព្រះមេគណខេត្តកំពង់ចាម ជាទីគោរពសក្ការៈ!!',
  'សូមក្រាបថ្វាយបង្គំ ព្រះធម្មសាលវង្ស សា វីរៈ ព្រះវិន័យធរគណខេត្តកំពង់ចាម ព្រះអនុគណក្រុង ព្រះនាយកវិទ្យាល័យសម្តេច ជួន ណាត ជាទីគោរពសក្ការៈ!!',
  'សូមក្រាបថ្វាយបង្គំ ព្រះមន្ត្រីសង្ឃ ក្រុង ស្រុក ខេត្ត ជាទីគោរពសក្ការៈ',
  'សូមក្រាបថ្វាយបង្គំ ព្រះបុណ្ណមេធា វ៉ាន់ សុក ព្រះនាយក ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង',
  'សូមចម្រើនពរ លោក រ៉េត សារ៉ាត់ ប្រធានមន្ទីរធម្មការនិងសាសនា ខេត្តកំពង់ចាម ជាទីគោរពរាប់អាន',
  'សូមថ្វាយបង្គំ ចម្រើនពរ ព្រះថេរានុថេរៈ លោក លោកស្រី បេក្ខសមណ និងអស់លោកអ្នក ជាទីគោរពរាប់អាន និងជាទីមេត្រី'
];

export const DEFAULT_WELCOME_CONCLUSION_PARAGRAPHS = [
  `${CONCLUSION_INDENT_SPACES}ជាទីបញ្ចប់ ខ្ញុំព្រះករុណា ខ្ញុំបាទ ក្នុងនាមគណៈគ្រប់គ្រងសាលា លោកគ្រូ អ្នកគ្រូ និងសមណសិស្សទាំងអស់ សូមថ្លែងអំណរព្រះគុណ និងអរគុណយ៉ាងជ្រាលជ្រៅបំផុត ចំពោះព្រះវត្តមាន និងវត្តមានដ៏ឧត្តុង្គឧត្តមរបស់គណៈអធិបតី ព្រះមន្ត្រីសង្ឃ លោក លោកស្រី និងសប្បុរសជនទាំងអស់ ដែលជានិច្ចកាលតែងតែជួយឧបត្ថម្ភគាំទ្រដល់ដំណើរការសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម។`,
  `${CONCLUSION_INDENT_SPACES}សូមបួងសួងដល់គុណបុណ្យព្រះរតនត្រ័យ កែវទាំងបី និងវត្ថុស័ក្តិសិទ្ធិក្នុងលោក សូមតាមជួយបីបាច់ថែរក្សា ប្រោះព្រំព្រះពរជ័យ សិរីមង្គល វិបុលសុខ មហាប្រសើរ ប្រគេន និងជូនចំពោះគណៈអធិបតី ព្រះថេរានុត្ថេរៈ លោក លោកស្រី អ្នកនាងកញ្ញា និងសមណសិស្សទាំងអស់ សូមបានប្រកបដោយពុទ្ធពរទាំងឡាយបួនប្រការគឺ អាយុ វណ្ណៈ សុខៈ ពលៈ កុំបីឃ្លៀងឃ្លាតឡើយ។`
];

function formatSpaceThousands(val) {
  const n = Math.max(0, Math.round(Number(val) || 0));
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

function preserveLineSpaces(str = '') {
  return String(str ?? '')
    .replace(/\u200B/g, '')
    .replace(/\t/g, '    ')
    .replace(/ +$/, '');
}

function cleanBulletPrefix(str = '') {
  return preserveLineSpaces(str).replace(/^[>➢❖•▪◦-]+ ?/, '');
}

function parseStaffCountFromLines(lines = [], pattern, fallback) {
  const joined = toEnglishDigits((Array.isArray(lines) ? lines : []).join(' '));
  const m = joined.match(pattern);
  if (m && m[1]) {
    const n = parseInt(m[1], 10);
    if (Number.isFinite(n) && n >= 0) return n;
  }
  return fallback;
}

/**
 * Build automatic current staff/teacher summary (ក. គណៈគ្រូ — សង្ខេប ១–២ បន្ទាត់ គិតតែចំនួនឆ្នាំថ្មី/បច្ចុប្បន្ន)
 */
export function buildAutoWelcomeStaffLines({
  baseStaffStats = DEFAULT_STAFF_STATS,
  teacherStats = null,
  schoolHistoryModel = null,
  useKhmerNumerals = true
} = {}) {
  const fmt = (n) => (useKhmerNumerals !== false ? toKhmerDigits(n) : String(n));
  const rawLines = Array.isArray(baseStaffStats) && baseStaffStats.length > 0
    ? baseStaffStats.map(cleanBulletPrefix).filter(s => s.trim())
    : DEFAULT_STAFF_STATS.map(cleanBulletPrefix);

  const histRows = schoolHistoryModel?.rows || [];
  const latestHistRow = histRows.length > 0 ? histRows[histRows.length - 1] : null;
  const currentAcademicYear = latestHistRow?.academicYearDisplay || fmt('2026-2027');

  const mgmtCount = parseStaffCountFromLines(rawLines, /គណៈគ្រប់គ្រង[^\d]*(\d+)/, 3);
  const libCount = parseStaffCountFromLines(rawLines, /បណ្ណារក្ស[^\d]*(\d+)/, 1);
  const fw = teacherStats && Number(teacherStats.teacherTotal) > 0
    ? (Number(teacherStats.teacherFramework) || 2)
    : parseStaffCountFromLines(rawLines, /ក្របខណ្ឌ[^\d]*(\d+)/, 2);
  const ct = teacherStats && Number(teacherStats.teacherTotal) > 0
    ? (Number(teacherStats.teacherContract) || 2)
    : parseStaffCountFromLines(rawLines, /គ្រូជាប់កិច្ចសន្យា[^\d]*(\d+)/, 2);
  const hr = teacherStats && Number(teacherStats.teacherTotal) > 0
    ? (Number(teacherStats.teacherHourly) || 6)
    : parseStaffCountFromLines(rawLines, /ស្ម័គ្រចិត្ត[^\d]*(\d+)/, 6);
  const tTotal = teacherStats && Number(teacherStats.teacherTotal) > 0
    ? Number(teacherStats.teacherTotal)
    : (fw + ct + hr);
  const allStaffTotal = mgmtCount + libCount + tTotal;

  return [
    `គណៈគ្រប់គ្រង មន្ត្រី និងគណៈគ្រូ (ឆ្នាំសិក្សា ${currentAcademicYear}) មានចំនួនសរុប ${fmt(allStaffTotal)}អង្គ/នាក់ (ក្នុងនោះគណៈគ្រប់គ្រង ${fmt(mgmtCount)}អង្គ, មន្ត្រីបណ្ណារក្ស ${fmt(libCount)}អង្គ និងគ្រូបង្រៀន ${fmt(tTotal)}អង្គ/នាក់)។`
  ];
}

/**
 * Build automatic student summary covering BOTH old years and new/current year
 * (ខ. សមណសិស្សសរុបទាំងអស់ — សង្ខេប ១–២ បន្ទាត់ ឬលម្អិត ១៦ ឆ្នាំតាមជម្រើស)
 */
export function buildAutoWelcomeStudentLines({
  schoolHistoryModel,
  ministryModel,
  adminDisplayModel,
  mode = 'summary', // 'summary' (concise 1-2 lines) | 'yearly_detail' (16-year list)
  useKhmerNumerals = true
} = {}) {
  const fmt = (n) => (useKhmerNumerals !== false ? toKhmerDigits(n) : String(n));
  const fmtGrouped = (n) => fmt(formatSpaceThousands(n));

  const histRows = schoolHistoryModel?.rows || [];
  const oldRows = histRows.length > 1 ? histRows.slice(0, histRows.length - 1) : histRows;
  const latestHistRow = histRows.length > 0 ? histRows[histRows.length - 1] : null;

  const firstOldYear = oldRows[0]?.academicYearDisplay || fmt('2011-2012');
  const currentAcademicYear = latestHistRow?.academicYearDisplay || fmt('2026-2027');

  const oldGrandTotal = oldRows.reduce((s, r) => s + (Number(r.total) || 0), 0);

  const mStats = ministryModel?.stats || {};
  const aStats = adminDisplayModel?.studentStats || {};

  const classCount = Number(aStats.classCount) || 4;
  const classCountStr = fmt(String(classCount).padStart(2, '0'));
  const appliedStudents = Number(mStats.appliedStudents) || Number(aStats.startTotalStudents) || 101;
  const oldStudentsInNewYear = Number(mStats.oldStudents) || 66;
  const newStudentsInNewYear = Number(mStats.newStudents) || Math.max(0, appliedStudents - oldStudentsInNewYear);
  const currentRemaining = Number(aStats.totalStudents) || Number(mStats.remainingStudents) || 81;

  const curKg = Number(aStats.gradeKindergarten ?? 15);
  const curG1 = Number(aStats.grade1 ?? 15);
  const curG2 = Number(aStats.grade2 ?? 30);
  const curG3 = Number(aStats.grade3 ?? 21);

  const newYearTotal = Number(latestHistRow?.total) || appliedStudents || 102;
  const allYearsCount = histRows.length || 16;
  const allYearsGrandTotal = Number(schoolHistoryModel?.totals?.grandTotal) || (oldGrandTotal + newYearTotal);

  if (mode === 'yearly_detail') {
    const yearLines = histRows.map((r) => {
      const parts = [];
      if (r.gradeKindergarten > 0) parts.push(`មត្តេយ្យ ${fmt(r.gradeKindergarten)}អង្គ`);
      if (r.grade1 > 0) parts.push(`ទី១ ${fmt(r.grade1)}អង្គ`);
      if (r.grade2 > 0) parts.push(`ទី២ ${fmt(r.grade2)}អង្គ`);
      if (r.grade3 > 0) parts.push(`ទី៣ ${fmt(r.grade3)}អង្គ`);
      const detailStr = parts.length > 0 ? ` (${parts.join(', ')})` : '';
      return `ឆ្នាំសិក្សា ${r.academicYearDisplay}៖ សមណសិស្សសរុបចំនួន ${fmt(r.total)}អង្គ/នាក់${detailStr}`;
    });
    return [
      ...yearLines,
      `ឆ្នាំសិក្សាបច្ចុប្បន្ន (${currentAcademicYear})៖ សមណសិស្សដាក់ពាក្យចូលរៀនដើមឆ្នាំចំនួន ${fmt(appliedStudents)}អង្គ/នាក់ (សមណសិស្សចាស់ ${fmt(oldStudentsInNewYear)}អង្គ, សមណសិស្សថ្មី ${fmt(newStudentsInNewYear)}អង្គ) និងកំពុងសិក្សាបច្ចុប្បន្នមាន ${classCountStr}ថ្នាក់ សរុបចំនួន ${fmt(currentRemaining)}អង្គ/នាក់ (ថ្នាក់មត្តេយ្យ ${fmt(curKg)}អង្គ/នាក់, ថ្នាក់ទី១ ${fmt(curG1)}អង្គ, ថ្នាក់ទី២ ${fmt(curG2)}អង្គ/នាក់, ថ្នាក់ទី៣ ${fmt(curG3)}អង្គ)`,
      `សរុបសមណសិស្សទាំងឆ្នាំចាស់ និងឆ្នាំថ្មី (ទាំង ${fmt(allYearsCount)}ឆ្នាំ) មានចំនួនសរុប ${fmtGrouped(allYearsGrandTotal)}អង្គ/នាក់`
    ];
  }

  return [
    `សមណសិស្សសរុបទាំងអស់ (ទាំងឆ្នាំចាស់ និងឆ្នាំថ្មី ពីឆ្នាំសិក្សា ${firstOldYear} ដល់ ${currentAcademicYear} សរុប ${fmt(allYearsCount)}ឆ្នាំ) មានចំនួនសរុប ${fmtGrouped(allYearsGrandTotal)}អង្គ/នាក់ (ឆ្នាំចាស់ ${fmtGrouped(oldGrandTotal)}អង្គ/នាក់ និងឆ្នាំថ្មី ${fmtGrouped(newYearTotal)}អង្គ/នាក់ — បច្ចុប្បន្នកំពុងសិក្សា ${fmt(currentRemaining)}អង្គ/នាក់)។`
  ];
}

/**
 * Build the complete formatted Welcome Speech model for UI, PDF, Word, and Excel
 */
export function buildWelcomeSpeechModel({
  year = '2026',
  monthKey = '2026-07',
  adminReports = {},
  studentMaster = [],
  allFinance = {},
  useKhmerNumerals = true
} = {}) {
  const fmt = (n) => (useKhmerNumerals !== false ? toKhmerDigits(n) : String(n));
  const activeYear = String(year || (monthKey || '2026-07').split('-')[0] || '2026');
  const yrKh = fmt(activeYear);
  const storageKey = `${WELCOME_SPEECH_STORAGE_PREFIX}${activeYear}`;
  const saved = (adminReports && adminReports[storageKey]) || {};

  const schoolHistoryModel = buildSchoolHistoryModel({
    adminReports,
    year: activeYear,
    useKhmerNumerals
  });

  const adminDisplayModel = buildAdminReportDisplayModel({
    periodType: 'year',
    monthKey,
    year: activeYear,
    adminReports,
    studentMaster,
    useKhmerNumerals
  });

  const ministryModel = buildMinistryReportModel({
    year: activeYear,
    adminReports,
    studentMaster,
    allFinance,
    useKhmerNumerals
  });

  const docNumber =
    saved.docNumber !== undefined && String(saved.docNumber).trim() !== ''
      ? String(saved.docNumber).trim()
      : (adminDisplayModel.docNumber || '......................');

  const rawSavedTitle = saved.welcomeTitle !== undefined ? String(saved.welcomeTitle).trim() : '';
  const welcomeTitle =
    rawSavedTitle && rawSavedTitle !== 'កិច្ចស្វាគមន៍'
      ? rawSavedTitle
      : 'របាយការណ៍ស្វាគមន៍';

  const salutationLines =
    Array.isArray(saved.salutationLines) && saved.salutationLines.some(s => cleanBulletPrefix(s).trim())
      ? saved.salutationLines.map(cleanBulletPrefix).filter(s => s.trim())
      : [...DEFAULT_WELCOME_SALUTATION_LINES];

  const savedBgRaw = Array.isArray(saved.backgroundParagraphs)
    ? saved.backgroundParagraphs.map(preserveLineSpaces)
    : [];
  while (savedBgRaw.length > 0 && !savedBgRaw[0].trim()) savedBgRaw.shift();
  while (savedBgRaw.length > 0 && !savedBgRaw[savedBgRaw.length - 1].trim()) savedBgRaw.pop();

  const normalizedSavedBg = savedBgRaw.some(p => p.trim())
    ? (!saved.explicitIndentMode && !savedBgRaw.some(p => /^ +/.test(p))
        ? savedBgRaw.map(p => (p.trim() ? `${PARAGRAPH_INDENT_SPACES}${p}` : p))
        : savedBgRaw)
    : [];

  const backgroundParagraphs =
    normalizedSavedBg.length > 0
      ? normalizedSavedBg
      : (schoolHistoryModel.backgroundParagraphs || []);

  const autoStaffLines = buildAutoWelcomeStaffLines({
    baseStaffStats: adminDisplayModel.staffStats,
    teacherStats: ministryModel.stats,
    schoolHistoryModel,
    useKhmerNumerals
  });

  const savedStaffClean = Array.isArray(saved.staffStatLines)
    ? saved.staffStatLines.map(cleanBulletPrefix).filter(s => s.trim())
    : [];
  const isLegacyAutoStaff =
    !saved.compactStatsV2 &&
    savedStaffClean.length === 4 &&
    savedStaffClean[0].startsWith('គណៈគ្រប់គ្រងសាលាបច្ចុប្បន្ន') &&
    savedStaffClean[3].startsWith('សរុបគណៈគ្រប់គ្រង មន្ត្រី');

  const staffStatLines =
    savedStaffClean.length > 0 && !isLegacyAutoStaff
      ? savedStaffClean
      : autoStaffLines;

  const autoStudentSummaryLines = buildAutoWelcomeStudentLines({
    schoolHistoryModel,
    ministryModel,
    adminDisplayModel,
    mode: 'summary',
    useKhmerNumerals
  });

  const autoStudentYearlyLines = buildAutoWelcomeStudentLines({
    schoolHistoryModel,
    ministryModel,
    adminDisplayModel,
    mode: 'yearly_detail',
    useKhmerNumerals
  });

  const savedStudentClean = Array.isArray(saved.studentStatLines)
    ? saved.studentStatLines.map(cleanBulletPrefix).filter(s => s.trim())
    : [];
  const isLegacyAutoStudents =
    !saved.compactStatsV2 &&
    savedStudentClean.length === 8 &&
    savedStudentClean[0].startsWith('សមណសិស្សឆ្នាំចាស់ (') &&
    savedStudentClean[7].startsWith('សរុបសមណសិស្សទាំងឆ្នាំចាស់');

  const studentStatLines =
    savedStudentClean.length > 0 && !isLegacyAutoStudents
      ? savedStudentClean
      : autoStudentSummaryLines;

  const savedConclusionRaw = Array.isArray(saved.conclusionParagraphs)
    ? saved.conclusionParagraphs.map(preserveLineSpaces)
    : [];
  while (savedConclusionRaw.length > 0 && !savedConclusionRaw[0].trim()) savedConclusionRaw.shift();
  while (savedConclusionRaw.length > 0 && !savedConclusionRaw[savedConclusionRaw.length - 1].trim()) savedConclusionRaw.pop();

  const normalizedSavedConclusion = savedConclusionRaw.some(p => p.trim())
    ? (!saved.explicitIndentMode && !savedConclusionRaw.some(p => /^ +/.test(p))
        ? savedConclusionRaw.map(p => (p.trim() ? `${CONCLUSION_INDENT_SPACES}${p}` : p))
        : savedConclusionRaw)
    : [];

  const conclusionParagraphs =
    normalizedSavedConclusion.length > 0
      ? normalizedSavedConclusion
      : [...DEFAULT_WELCOME_CONCLUSION_PARAGRAPHS];

  const resolveClosingLine = (rawVal, fallbackBody) => {
    if (rawVal === undefined || !String(rawVal).trim()) {
      return `${CONCLUSION_INDENT_SPACES}${fallbackBody}`;
    }
    const lines = String(rawVal).replace(/\u200B/g, '').split(/\r?\n/).map(preserveLineSpaces);
    while (lines.length > 0 && !lines[0].trim()) lines.shift();
    while (lines.length > 0 && !lines[lines.length - 1].trim()) lines.pop();
    if (!saved.explicitIndentMode && !lines.some(l => /^ +/.test(l))) {
      return lines.map(l => (l.trim() ? `${CONCLUSION_INDENT_SPACES}${l}` : l)).join('\n');
    }
    return lines.join('\n');
  };

  const closingLine1 = resolveClosingLine(
    saved.closingLine1,
    'សេចក្ដីដូចបានទូលប្រគេន និងជម្រាបជូនខាងលើ សូម ព្រះអនុគណ និងគណៈអធិបតី ព្រះមេត្តា និងមេត្តាជ្រាបដ៏ខ្ពង់ខ្ពស់។'
  );

  const closingLine2 = resolveClosingLine(
    saved.closingLine2,
    'សូម ព្រះធម្មសាលវង្ស ព្រះអនុគណ និងគណៈអធិបតី ព្រះមេត្តា និងមេត្តាទទួលនូវគារវកិច្ចដ៏ខ្ពង់ខ្ពស់ពីខ្ញុំព្រះករុណា ខ្ញុំបាទ។'
  );

  const lunarDateLine =
    saved.lunarDateLine !== undefined && String(saved.lunarDateLine).trim() !== ''
      ? String(saved.lunarDateLine).trim()
      : (adminDisplayModel.lunarDateLine || 'ថ្ងៃ…………………..ខែ………………… ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០');

  const solarDateLine =
    saved.solarDateLine !== undefined && String(saved.solarDateLine).trim() !== ''
      ? String(saved.solarDateLine).trim()
      : (adminDisplayModel.solarDateLine || `ក្រុងកំពង់ចាម ថ្ងៃទី…………. ខែ……………ឆ្នាំ${yrKh}`);

  const signerTitle =
    saved.signerTitle !== undefined && String(saved.signerTitle).trim() !== ''
      ? String(saved.signerTitle).trim()
      : (adminDisplayModel.signerTitle || 'ព្រះនាយក');

  return {
    storageKey,
    hasCustomOverride: Boolean(adminReports && adminReports[storageKey]),
    rawSaved: saved,
    year: activeYear,
    yearKhmer: yrKh,
    docNumber,
    welcomeTitle,
    salutationLines,
    backgroundParagraphs,
    staffStatLines,
    autoStaffLines,
    studentStatLines,
    autoStudentSummaryLines,
    autoStudentYearlyLines,
    conclusionParagraphs,
    closingLine1,
    closingLine2,
    lunarDateLine,
    solarDateLine,
    signerTitle,
    shortFileNameTag: `កិច្ចស្វាគមន៍_ចែកបណ្ណសរសើរ_${yrKh}`
  };
}

