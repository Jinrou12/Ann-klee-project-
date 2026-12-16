// Welcome Speech (របាយការណ៍ស្វាគមន៍ — ពិធីចែកបណ្ណសរសើរ) 100% Authentic Zin 4-Page Replica Model Builder
import { toKhmerDigits, toEnglishDigits } from './khmerNumerals.js';
import { getKhmerZodiac, getKhmerSak, getBuddhistEra } from './khmerCalendar.js';
import {
  DEFAULT_STAFF_STATS,
  buildAdminReportDisplayModel
} from './adminReportBuilder.js';
import { buildSchoolHistoryModel } from './schoolHistoryBuilder.js';
import { buildMinistryReportModel } from './ministryReportBuilder.js';

export const WELCOME_SPEECH_STORAGE_PREFIX = 'award-welcome-';
const CONCLUSION_INDENT_SPACES = '        '; // 8 spaces ≈ classic ~38px indent

export const WELCOME_SPEECH_SECTION_LABELS = {
  welcome_header: 'ក្បាលលិខិត & ចំណងជើងពិធី',
  welcome_salutations: 'គារវកិច្ចស្វាគមន៍ (➢) & កថាខណ្ឌស្វាគមន៍',
  welcome_background: 'សាវតារសាលា & សរុប ១៦ ឆ្នាំ',
  welcome_stats_staff: '១. ស្ថានភាពបុគ្គលិក (គណៈគ្រប់គ្រង & គ្រូ)',
  welcome_stats_students: '១. ស្ថានភាពសមណៈសិស្ស/សិស្ស (តាមថ្នាក់)',
  welcome_achievements: '២. លទ្ធផលសិក្សា & ៣. គោលបំណងកម្មវិធី',
  welcome_conclusion: 'សេចក្ដីថ្លែងអំណរគុណ & ជូនពរបញ្ចប់'
};

export const DEFAULT_WELCOME_EVENT_SUBTITLE_LINES = [
  'ស្ដីពី',
  'ប្រារព្ធកម្មពិធីបុណ្យរំលឹកគុណគ្រូ ចែកបណ្ណសរសើរ បំពាក់មេដាយ ដល់សមណៈសិស្ស/',
  'សិស្សដែលជាប់ជ័យលាភី សម្រាប់ឆមាសទី១ ឆ្នាំសិក្សា២០២៦-២០២៧',
  'ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង វត្តខេមវ័នបឹងស្នាយ ក្រុងកំពង់ចាម'
];

export const DEFAULT_WELCOME_EVENT_DATE_LINE =
  'ប្រព្រឹត្តទៅនៅថ្ងៃពុធ៨រោច ខែកត្តិក ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០ ត្រូវនិងថ្ងៃទី២ ខែធ្នូ ឆ្នាំ២០២៦';

export const DEFAULT_WELCOME_SALUTATION_LINES = [
  'សូមក្រាបថ្វាយបង្គំ ព្រះសីលសំវរ ==បិត តាំងឆេង== ព្រះនាគមុនីព្រះមេគណខេត្តកំពង់ចាម ជាទីគោរពសក្ការៈ!!',
  'សូមក្រាបថ្វាយបង្គំ ព្រះធម្មសាលវង្ស ==សា វីរៈ== ព្រះវិន័យធរគណខេត្តកំពង់ចាម ព្រះបដិបត្តិវង្សាចារ្យអនុគណក្រុង ព្រះនាយកវិទ្យាល័យសម្តេច ជួន ណាត ជាទីគោរពសក្ការៈ!!',
  'សូមក្រាបថ្វាយបង្គំ ព្រះមន្ត្រីសង្ឃ ក្រុង ស្រុក ខេត្ត ជាទីគោរពសក្ការៈ',
  'សូមចម្រើនពរ លោក ==រ៉េត សារ៉ាត់== ប្រធានមន្ទីរធម្មការនិងសាសនា ខេត្តកំពង់ចាម ជាទីគោរពស្រឡាញ់រាប់អាន',
  'សូមថ្វាយបង្គំ ចម្រើនពរ ព្រះថេរានុថេរៈ លោក លោកស្រី បេក្ខសមណ និងអង្គពិធីទាំងមូល ជាទីគោរពរាប់អាន និងជាទីមេត្រី',
  'ថ្ងៃនេះ ជាថ្ងៃដ៏វិសេសវិសាល ពុទ្ធិកបឋមសិក្សាហ៊ុន ណេង ពុទ្ធិកវិទ្យាល័យសម្តេច ជួន ណាត',
  'បានរៀបពិធីបុណ្យរំលឹកគុណគ្រូ ចែកបណ្ណសរសើរ បំពាក់មេដាយ សមណសិស្សជាប់ជ័យលាភីឆមាសទី១សម្រាប់ឆ្នាំសិក្សាឆ្នាំ២០២៦-២០២៧ នេះឡើង បានប្រព្រឹត្តទៅយ៉ាងល្អប្រសើរ និងប្រកបដោយមោទនភាពយ៉ាងក្រៃលែងបំផុត។'
];

export const DEFAULT_WELCOME_OPENING_PARAGRAPH =
  'ថ្ងៃនេះ ក្នុងនាមគណៈគ្រប់គ្រងសាលាពុទ្ធិកសិក្សា លោកគ្រូ អ្នកគ្រូ ព្រះអង្គគ្រូ បុគ្គលិកសិក្សា និងសមណៈសិស្ស/សិស្សទាំងអស់នៃសាលាពុទ្ធិកបឋមសិក្សាកម្រងហ៊ុន ណេង វត្តខេមវ័នបឹងស្នាយ ក្រុងកំពង់ចាម ខេត្តកំពង់ចាម ខ្ញុំព្រះករុណា អាត្មាភាព មានសេចក្តីសោមនស្សរីករាយ និងមានកិត្តិយសយ៉ាងក្រៃលែង ដែលបានទទួលស្វាគមន៍យ៉ាងកក់ក្តៅបំផុតចំពោះវត្តមានដ៏ឧត្តុងឧត្តមរបស់គណៈអធិបតី ភ្ញៀវកិត្តិយ ព្រះគ្រូ ព្រះរាជាគណៈ ព្រះមន្ត្រីសង្ឃក្រុង ស្រុក ខេត្ត និងព្រះថេរានុថេរៈគ្រប់ព្រះអង្គ ដែលបានឆ្លៀតពេលវេលាដ៏មានតម្លៃ បាននិមន្ត និងអញ្ជើញចូលរួមជាគណៈអធិបតី និងជាសិក្ខីភាពក្នុងកម្មវិធីនាពេលនេះ។';

export const DEFAULT_WELCOME_BACKGROUND_HEADING =
  'មុននិងចូលដល់ស្ថានភាពទូទៅ ខ្ញុំព្រះករុណា អាត្មាភាព និងរំលឹកពីសាវតាររបស់\nពុទ្ធិកបឋមសិក្សាហ៊ុន ណេង វត្តខេមវ័នបឹងស្នាយនេះបន្តិច';

export const DEFAULT_WELCOME_BACKGROUND_PARAGRAPHS = [
  'សាលានេះត្រូវបានបង្កើតឡើងក្រោមគំនិតផ្តួចផ្តើមរបស់ព្រះនាគមុន្នី អន ធានអាន ព្រះមេគណខេត្តកំពង់ចាម និងលោក ស្រី សុភ័ក្រ ប្រធានមន្ទីរធម្មការនិងសាសនាខេត្តកំពង់ចាម ព្រះគ្រូចៅអធិការ គណៈកម្មការទាំងពីរវត្តបានស្នើសុំនាមឈ្មោះឯកឧត្តមហ៊ុន ណេង ដាក់ឈ្មោះថា”សាលាពុទ្ធិកបឋមសិក្សាកម្រងហ៊ុន ណេង “។ ក្រោមការចូលរួមឧបត្ថមពីសំណាក់ឯកឧត្តម ហ៊ុន ណេង និងលោកជំទាវ ព្រមទាំងក្រុមគ្រួសារ។',
  `${CONCLUSION_INDENT_SPACES}ត្រូវបានអនុញ្ញាតឱ្យបើកពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្រុងកំពង់ចាម (ព.ប.ហ.ណ) ទីតាំងដំបូងឡើយគឺស្ថិតនៅសង្កាត់វាលវង់ ក្រុងកំពង់ចាម ខេត្តកំពង់ចាម សម្រាប់ឆ្នាំសិក្សា២០១២-២០១៣ដែលបានបង្កើតឡើងដោយប្រកាសលេខ ២៦៨/១២ របស់ក្រសួងធម្មការនិងសាសនា ចុះថ្ងៃទី ២២ ខែ សីហា ឆ្នាំ២០១២។ ដែលមានវត្តចំនួនពីរ វត្តបទុមរតនៈ( ដីដុះ)បើកចំនួនពីរថ្នាក់ទី២,៣ ចំណែកវត្តខេមវ័ន (បឹងស្នាយ)បើកមួយថ្នាក់ទី១។ កាលនោះដឹកនាំដោយព្រះគ្រូមាស ភន ជានាយក ព្រះគ្រូម៉ៅ ម៉ន ជានាយករងបច្ចេកទេស ភិក្ខុសីលសំវរោ សេខ ឧត្តមបញ្ញា ជានាយករងរដ្ឋបាល ។ ក្រោយមកក្នុងអំឡុងឆ្នាំ២០១៤-២០១៥ ក៏មានការផ្លាស់ប្តូរគណៈគ្រប់គ្រងជាថ្មីដែលមានសមាសភាពភិក្ខុគង់ វណ្ណា ជានាយក ភិក្ខុវ៉ាន់ សុក ជានាយករងទទួលបន្ទុករដ្ឋបាល ភិក្ខុហូ លាងគ្រី ជានាយករងទទួលបន្ទុកបច្ចេកទេស ដោយមានប្រកាសលេខ១៣២/២០១៨ របស់ក្រសួងធម្មការនិងសាសនា។បន្តបន្ទាប់មកទៀតក្នុងអំឡុងឆ្នាំ២០២១កមានការផ្លាស់ប្តូរក្រោយពីភិក្ខុហូ លាងគ្រី លាឈប់ពីការងារក៏មានការផ្លាស់ប្តូរនាយករងបច្ចេកទេស ជំនួសដោយភិក្ខុ ម៉េង ហ៊ល ។ នៅចុងឆ្នាំ២០២៥មានការផ្លាស់ប្តូរម្តងទៀតក្រោយពីព្រះរតនៈសីលវ័ន្តគង់ វណ្ណា លាចាកសិក្ខាបទ បានលាឈប់ពីការងារ ទើបជ្រើសរើសបេក្ខភាពភិក្ខុវ៉ាន់ សុក នាយក ភិក្ខុអ៊ាន់ ឃ្លី ជានាយករងទទួលបន្ទុកផ្នែករដ្ឋបាល ដោយប្រកាសលេខ០៧/២៦ក.ធ.ស.ប្រកចុះថ្ងៃទី៦ខែមករាឆ្នាំ២០២៦។ ក្រោមការជ្រោមជ្រែងរបស់ព្រះធម្មសាលវង្ស សា វីរៈ ព្រះគ្រូចៅអធិការ ជាប្រធានក្រុមប្រឹក្សាសាលា និងសាលាអនុគណក្រុង ឧបត្ថម្ភទាំងពីរយ៉ាងស្មារតី ថវិកា រហូតមក។`,
  `${CONCLUSION_INDENT_SPACES}សាលាពុទ្ធិកបឋមសិក្សាផ្នែកពុទ្ធចក្រ សម្រាប់ព្រះសង្ឃ ដែលបួសក្នុងព្រះពុទ្ធសាសនា បានសិក្សារៀនសូត្រ។`,
  'សាលាបានបណ្តុះបណ្តាលធនធានមនុស្សក្នុងរយៈពេល១៦ឆ្នាំសម្រេចបានដូចខាងក្រោម៖'
];

export const DEFAULT_WELCOME_TRAINED_SUMMARY_LINE =
  'បណ្តុះបណ្តាលសមណៈសិស្សរយៈពេល១៦ឆ្នាំនេះ សរុបរួមមានចំនួន ១,៣៣០ អង្គ/នាក់។';

export const DEFAULT_WELCOME_TRANSITION_SALUTATION =
  'គណៈអធិបតី ភ្ញៀវកិត្តិយស និងអង្គពិធីទាំងមូល ជាទីគោរព និងមេត្រី!';

export const DEFAULT_WELCOME_TRANSITION_INTRO =
  `${CONCLUSION_INDENT_SPACES}ជាកិច្ចចាប់ផ្តើម ខ្ញុំព្រះករុណា អាត្មាភាព សូមការអនុញ្ញាតប្រគេន និងជម្រាបជូនអង្គពិធីទាំងមូល\nដោយសង្ខេបអំពីស្ថានភាពទូទៅ និងសមិទ្ធផលការងារអប់រំរបស់សាលាពុទ្ធិកសិក្សាយើងខ្ញុំក្នុងឆ្នាំសិក្សាកន្លងមក ដូចខាងក្រោម៖`;

export const DEFAULT_WELCOME_SECTION1_HEADING =
  '១.ស្ថានភាពបុគ្គលិក និងសមណៈសិស្ស/សិស្ស';

export const DEFAULT_WELCOME_STAFF_LINES = [
  'សាលាពុទ្ធិកសិក្សា មានគណៈគ្រប់គ្រង ៣ អង្គ',
  'បុគ្គលិកក្របខ័ណ្ឌ | ២ រូប',
  'បុគ្គលិកជាប់កិច្ចសន្យា | ៣ អង្គ',
  'បុគ្គលិកស្ម័គ្រចិត្ត ប្រាក់ម៉ោង | ៦ អង្គ/នាក់ ស្រីចំនួន៣នាក់'
];

export const DEFAULT_WELCOME_STUDENT_LINES = [
  '❖ អំពីសមណៈសិស្ស/សិស្ស សរុបចំនួន | ៨១ អង្គ/នាក់',
  'ថ្នាក់ទីមត្តេយ្យ | ១៥ អង្គ/នាក់',
  'ថ្នាក់ទី១ | ១៥ អង្គ/នាក់',
  'ថ្នាក់ទី២ | ៣០ អង្គ/នាក់',
  'ថ្នាក់ទី៣ | ២១ អង្គ/នាក់'
];

export const DEFAULT_WELCOME_SECTION2_HEADING =
  '២.លទ្ធផលសិក្សា និងស្នាដៃលេចធ្លោ';

export const DEFAULT_WELCOME_ACHIEVEMENT_LINES = [
  'ដោយមានការយកចិត្តទុកដាក់បង្ហាត់បង្រៀនពីសំណាក់លោកគ្រូ អ្នកគ្រូ ព្រះអង្គគ្រូ និងការខិតខំប្រឹងប្រែងរបស់សមណៈសិស្ស/សិស្ស គួបផ្សំនឹងការជំរុញលើកទឹកចិត្តពីព្រះគ្រូចៅអធិការវត្ត និងគណៈគ្រប់គ្រងវត្ត និងភាគីពាក់ព័ន្ធនានា ក្នុងឆ្នាំសិក្សានេះសាលាពុទ្ធិកយើងខ្ញុំទទួលបានជ័យលាភីសមណៈសិស្សពូកែភាសាបាលីទូទាំងខេត្តកំពង់ចាមចំណាត់ថ្នាក់លេខ២ ទូទាំងខេត្ត។ ពិសេសសមណៈសិស្សដែលទទួលជ័យលាភីប្រចាំឆមាសទី១នេះ សរុបចំនួន ២០ អង្គនាក់ ដែលនឹងត្រូវទទួលបានបណ្ណសរសើរ និងមេដាយលើកទឹកចិត្តនាថ្ងៃនេះ។',
  'ក្រៅពីការសិក្សាចំណេះដឹងទូទៅ សាលាកបានបណ្តុះបណ្តាលបន្ថែមលើផ្នែកសីលធម៌ វិន័យ បំណិនជីវិត និងការងារសង្គមផងដែរ។'
];

export const DEFAULT_WELCOME_SECTION3_HEADING =
  '៣.គោលបំណងនៃកម្មវិធីនាថ្ងៃនេះ';

export const DEFAULT_WELCOME_SECTION3_INTRO =
  'ការរៀបចំកម្មវិធីនាឱកាសនេះឡើង មានគោលបំណងសំខាន់ៗចំនួន៣ គឺ៖';

export const DEFAULT_WELCOME_PURPOSE_LINES = [
  'ការលើកទឹកចិត្ត និងផ្តល់កិត្តិយសដល់សមណៈសិស្ស/សិស្សជ័យលាភី ដែលបានខិតខំប្រឹងប្រែងសិក្សារៀនសូត្ររហូតទទួលបានលទ្ធផលល្អប្រសើរ។',
  'សម្តែងនូកតញ្ញូតាធម៌ ដឹងគុណ និងលើកកម្ពស់តម្លៃរបស់លោកគ្រូ អ្នកគ្រូ ព្រះអង្គគ្រូ ដែលបានលះបង់កម្លាំងកាយចិត្ត ប្រាជ្ញា ស្មារតី ក្នុងការអប់រំបណ្តុះបណ្តាលធនធានមនុស្ស។',
  'ពង្រឹងចំណងសាមគ្គីភាព និងកិច្ចសហការរវាងសាលាពុទ្ធិកសិក្សា និងអ្នកពាក់ព័ន្ធ ឱ្យកាន់តែរឹងមាំថែមទៀត។'
];

export const DEFAULT_WELCOME_CONCLUSION_PARAGRAPHS = [
  `${CONCLUSION_INDENT_SPACES}ជាថ្មីម្តងទៀត តាងនាមគណៈគ្រប់គ្រងសាលាពុទ្ធិកសិក្សា លោកគ្រូ អ្នកគ្រូ ព្រះអង្គគ្រូ និងសម`,
  'ណៈសិស្ស/សិស្សទាំងអស់ ខ្ញុំព្រះករុណា អាត្មាភាព សូមថ្លែងព្រះអំណរគុណ អរគុណយ៉ាងជ្រាលជ្រៅចំពោះគណៈអធិបតី ភ្ញៀវកិត្តិយស ព្រះរាជាគណៈ ព្រះអង្គគ្រូ ព្រះមន្ត្រីសង្ឃក្រុង ស្រុក ខេត្ត ព្រះថេរានុថេរៈគ្រប់ព្រះអង្គទាំងអស់ ដែលតែងតែជួយឧបត្ថម្ភគាំទ្រទាំងស្មារតី និងសម្ភារៈ ដល់សាលាពុទ្ធិកសិក្សារហូតមក។',
  'ជាទីបញ្ចប់ ខ្ញុំព្រះករុណា អាត្មាភាព សូមប្រគេនពរ និងគោរពជូនពរ ព្រះរាជាគណៈ ព្រះអង្គគ្រូ ព្រះថេរានុត្ថេរៈ គណៈអធិបតី ភ្ញៀវកិត្តិយស លោកគ្រូ អ្នកគ្រូ ព្រះអង្គគ្រូ លោក លោកស្រី សមណៈសិស្ស/សិស្សទាំងអស់ សូមប្រកបដោយពុទ្ធពរទាំងបួនប្រការ គឺ អាយុ វណ្ណៈ សុខៈ ពលៈ កុំបីឃ្លៀងឃ្លាតឡើយ។'
];

export const DEFAULT_WELCOME_FINAL_THANKS_LINE =
  'សូមអរព្រះគុណ និងសូមអរគុណ!';

function formatSpaceThousands(val) {
  const n = Math.max(0, Math.round(Number(val) || 0));
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function preserveLineSpaces(str = '') {
  return String(str ?? '')
    .replace(/\u200B/g, '')
    .replace(/\t/g, '    ')
    .replace(/ +$/, '');
}

function cleanBulletPrefix(str = '') {
  return preserveLineSpaces(str).replace(/^[>➢•▪◦✓✔-]+ ?/, '');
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
 * Build automatic current staff/teacher lines matching Page 3 of the Zin PDF:
 * ✓ សាលាពុទ្ធិកសិក្សា មានគណៈគ្រប់គ្រង ៣ អង្គ
 * ✓ បុគ្គលិកក្របខ័ណ្ឌ | ២ រូប
 * ✓ បុគ្គលិកជាប់កិច្ចសន្យា | ៣ អង្គ
 * ✓ បុគ្គលិកស្ម័គ្រចិត្ត ប្រាក់ម៉ោង | ៦ អង្គ/នាក់ ស្រីចំនួន៣នាក់
 */
export function buildAutoWelcomeStaffLines({
  baseStaffStats = DEFAULT_STAFF_STATS,
  teacherStats = null,
  useKhmerNumerals = true
} = {}) {
  const fmt = (n) => (useKhmerNumerals !== false ? toKhmerDigits(n) : String(n));
  const rawLines = Array.isArray(baseStaffStats) && baseStaffStats.length > 0
    ? baseStaffStats.map(cleanBulletPrefix).filter((s) => s.trim())
    : DEFAULT_STAFF_STATS.map(cleanBulletPrefix);

  const mgmtCount = parseStaffCountFromLines(rawLines, /គណៈគ្រប់គ្រង[^\d]*(\d+)/, 3);
  const fw = teacherStats && Number(teacherStats.teacherTotal) > 0
    ? (Number(teacherStats.teacherFramework) || 2)
    : parseStaffCountFromLines(rawLines, /ក្របខណ្ឌ[^\d]*(\d+)/, 2);
  const ct = parseStaffCountFromLines(rawLines, /កិច្ចសន្យា[^\d]*(\d+)/, 3);
  const hr = teacherStats && Number(teacherStats.teacherTotal) > 0
    ? (Number(teacherStats.teacherHourly) || 6)
    : parseStaffCountFromLines(rawLines, /ស្ម័គ្រចិត្ត[^\d]*(\d+)/, 6);

  return [
    `សាលាពុទ្ធិកសិក្សា មានគណៈគ្រប់គ្រង ${fmt(mgmtCount)} អង្គ`,
    `បុគ្គលិកក្របខ័ណ្ឌ | ${fmt(fw)} រូប`,
    `បុគ្គលិកជាប់កិច្ចសន្យា | ${fmt(ct)} អង្គ`,
    `បុគ្គលិកស្ម័គ្រចិត្ត ប្រាក់ម៉ោង | ${fmt(hr)} អង្គ/នាក់ ស្រីចំនួន${fmt(3)}នាក់`
  ];
}

/**
 * Build automatic student lines matching Page 3 of the Zin PDF:
 * ❖ អំពីសមណៈសិស្ស/សិស្ស សរុបចំនួន | ៨១ អង្គ/នាក់
 * ✓ ថ្នាក់ទីមត្តេយ្យ | ១៥ អង្គ/នាក់
 * ✓ ថ្នាក់ទី១ | ១៥ អង្គ/នាក់
 * ✓ ថ្នាក់ទី២ | ៣០ អង្គ/នាក់
 * ✓ ថ្នាក់ទី៣ | ២១ អង្គ/នាក់
 */
export function buildAutoWelcomeStudentLines({
  schoolHistoryModel,
  ministryModel,
  adminDisplayModel,
  mode = 'zin_grades', // 'zin_grades' (Page 3 format) | 'yearly_detail' (16-year list)
  useKhmerNumerals = true
} = {}) {
  const fmt = (n) => (useKhmerNumerals !== false ? toKhmerDigits(n) : String(n));
  const fmtGrouped = (n) => fmt(formatSpaceThousands(n));

  const histRows = schoolHistoryModel?.rows || [];
  const aStats = adminDisplayModel?.studentStats || {};
  const mStats = ministryModel?.stats || {};

  const curKg = Number(aStats.gradeKindergarten ?? 15);
  const curG1 = Number(aStats.grade1 ?? 15);
  const curG2 = Number(aStats.grade2 ?? 30);
  const curG3 = Number(aStats.grade3 ?? 21);
  const currentRemaining =
    Number(aStats.totalStudents) ||
    Number(mStats.remainingStudents) ||
    (curKg + curG1 + curG2 + curG3) ||
    81;

  if (mode === 'yearly_detail') {
    const allYearsCount = histRows.length || 16;
    const allYearsGrandTotal = Number(schoolHistoryModel?.totals?.grandTotal) || 1330;
    return [
      `❖ អំពីសមណៈសិស្ស/សិស្ស សរុបចំនួន | ${fmt(currentRemaining)} អង្គ/នាក់`,
      `ថ្នាក់ទីមត្តេយ្យ | ${fmt(curKg)} អង្គ/នាក់`,
      `ថ្នាក់ទី១ | ${fmt(curG1)} អង្គ/នាក់`,
      `ថ្នាក់ទី២ | ${fmt(curG2)} អង្គ/នាក់`,
      `ថ្នាក់ទី៣ | ${fmt(curG3)} អង្គ/នាក់`,
      `សរុបសមណៈសិស្សទាំង ${fmt(allYearsCount)} ឆ្នាំ | ${fmtGrouped(allYearsGrandTotal)} អង្គ/នាក់`
    ];
  }

  return [
    `❖ អំពីសមណៈសិស្ស/សិស្ស សរុបចំនួន | ${fmt(currentRemaining)} អង្គ/នាក់`,
    `ថ្នាក់ទីមត្តេយ្យ | ${fmt(curKg)} អង្គ/នាក់`,
    `ថ្នាក់ទី១ | ${fmt(curG1)} អង្គ/នាក់`,
    `ថ្នាក់ទី២ | ${fmt(curG2)} អង្គ/នាក់`,
    `ថ្នាក់ទី៣ | ${fmt(curG3)} អង្គ/នាក់`
  ];
}

/**
 * Split a staff/student stat line into { isDiamond, leftText, rightText }
 * for authentic two-column tab-stop alignment on Page 3.
 */
export function parseStatRowColumns(rawLine = '') {
  const trimmed = String(rawLine || '').trim();
  const isDiamond = /^❖/.test(trimmed);
  const body = trimmed.replace(/^[❖✓✔•▪◦>-]+\s*/, '').trim();

  if (body.includes('|')) {
    const [leftPart, ...rest] = body.split('|');
    return {
      isDiamond,
      leftText: leftPart.trim(),
      rightText: rest.join('|').trim()
    };
  }
  if (body.includes('\t')) {
    const [leftPart, ...rest] = body.split('\t');
    return {
      isDiamond,
      leftText: leftPart.trim(),
      rightText: rest.join(' ').trim()
    };
  }

  // Automatic fallback detection for lines like "ថ្នាក់ទី១   ១៥ អង្គ/នាក់"
  const m = body.match(/^(បុគ្គលិកក្របខ័ណ្ឌ|បុគ្គលិកជាប់កិច្ចសន្យា|បុគ្គលិកស្ម័គ្រចិត្ត\s*ប្រាក់ម៉ោង|អំពីសមណៈសិស្ស\/សិស្ស\s*សរុបចំនួន|ថ្នាក់ទីមត្តេយ្យ|ថ្នាក់ទី[១២៣123])\s+(.+)$/);
  if (m) {
    return {
      isDiamond,
      leftText: m[1].trim(),
      rightText: m[2].trim()
    };
  }

  return {
    isDiamond,
    leftText: body,
    rightText: ''
  };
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
  const activeYearNum = parseInt(activeYear, 10) || 2026;
  const yrKh = fmt(activeYearNum);
  const nextYrKh = fmt(activeYearNum + 1);
  const academicSpanKh = `${yrKh}-${nextYrKh}`;
  const isDefault2026Year = activeYearNum === 2026;
  const dynamicEventSubtitleLines = isDefault2026Year
    ? [...DEFAULT_WELCOME_EVENT_SUBTITLE_LINES]
    : DEFAULT_WELCOME_EVENT_SUBTITLE_LINES.map(line =>
        line.replace(/២០២៦-២០២៧/g, academicSpanKh)
      );
  const dynamicEventDateLine = isDefault2026Year
    ? DEFAULT_WELCOME_EVENT_DATE_LINE
    : `ប្រព្រឹត្តទៅនៅថ្ងៃ...........ខែ........... ឆ្នាំ${getKhmerZodiac(activeYearNum)} ${getKhmerSak(activeYearNum)} ព.ស.${fmt(getBuddhistEra(activeYearNum))} ត្រូវនឹងថ្ងៃទី....... ខែ............ ឆ្នាំ${yrKh}`;
  const dynamicSalutationLines = isDefault2026Year
    ? [...DEFAULT_WELCOME_SALUTATION_LINES]
    : DEFAULT_WELCOME_SALUTATION_LINES.map(line =>
        line.replace(/២០២៦-២០២៧/g, academicSpanKh)
      );
  const storageKey = `${WELCOME_SPEECH_STORAGE_PREFIX}${activeYear}`;
  const rawSaved = (adminReports && adminReports[storageKey]) || {};
  // Only honor saved overrides that were saved under the new 4-page Zin format (zinTemplateV1)
  const saved = rawSaved.zinTemplateV1 ? rawSaved : {};

  const schoolHistoryModel = buildSchoolHistoryModel({
    adminReports,
    studentMaster,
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

  const welcomeTitle =
    saved.welcomeTitle !== undefined && String(saved.welcomeTitle).trim() !== ''
      ? String(saved.welcomeTitle).trim()
      : 'របាយការណ៍ស្វាគមន៍';

  const eventSubtitleLines =
    Array.isArray(saved.eventSubtitleLines) && saved.eventSubtitleLines.some((s) => String(s || '').trim())
      ? saved.eventSubtitleLines.map((s) => String(s || '').trim()).filter(Boolean)
      : dynamicEventSubtitleLines;

  const eventDateLine =
    saved.eventDateLine !== undefined && String(saved.eventDateLine).trim() !== ''
      ? String(saved.eventDateLine).trim()
      : dynamicEventDateLine;

  const salutationLines =
    Array.isArray(saved.salutationLines) && saved.salutationLines.some((s) => cleanBulletPrefix(s).trim())
      ? saved.salutationLines.map(cleanBulletPrefix).filter((s) => s.trim())
      : dynamicSalutationLines;

  const openingWelcomeParagraph =
    saved.openingWelcomeParagraph !== undefined && String(saved.openingWelcomeParagraph).trim() !== ''
      ? preserveLineSpaces(saved.openingWelcomeParagraph)
      : DEFAULT_WELCOME_OPENING_PARAGRAPH;

  const backgroundHeading =
    saved.backgroundHeading !== undefined && String(saved.backgroundHeading).trim() !== ''
      ? String(saved.backgroundHeading).trim()
      : DEFAULT_WELCOME_BACKGROUND_HEADING;

  const savedBgRaw = Array.isArray(saved.backgroundParagraphs)
    ? saved.backgroundParagraphs.map(preserveLineSpaces)
    : [];
  while (savedBgRaw.length > 0 && !savedBgRaw[0].trim()) savedBgRaw.shift();
  while (savedBgRaw.length > 0 && !savedBgRaw[savedBgRaw.length - 1].trim()) savedBgRaw.pop();

  const backgroundParagraphs =
    savedBgRaw.some((p) => p.trim())
      ? savedBgRaw
      : [...DEFAULT_WELCOME_BACKGROUND_PARAGRAPHS];

  const liveTrainedLine = `បណ្តុះបណ្តាលសមណៈសិស្សរយៈពេល${fmt(schoolHistoryModel.rows?.length || 16)}ឆ្នាំនេះ សរុបរួមមានចំនួន ${fmt(formatSpaceThousands(schoolHistoryModel.totals?.grandTotal || 1330))} អង្គ/នាក់។`;
  const rawSavedTrained =
    saved.trainedStudentsSummaryLine !== undefined && String(saved.trainedStudentsSummaryLine).trim() !== ''
      ? cleanBulletPrefix(saved.trainedStudentsSummaryLine).replace(/([០-៩0-9])\s+([០-៩0-9]{3})(?![០-៩0-9])/g, '$1,$2')
      : '';
  const isStaleDefaultTrained =
    !rawSavedTrained ||
    rawSavedTrained === DEFAULT_WELCOME_TRAINED_SUMMARY_LINE ||
    /១,៣៣០|1,330/.test(rawSavedTrained);
  const trainedStudentsSummaryLine = isStaleDefaultTrained ? liveTrainedLine : rawSavedTrained;

  const reportTransitionSalutation =
    saved.reportTransitionSalutation !== undefined && String(saved.reportTransitionSalutation).trim() !== ''
      ? String(saved.reportTransitionSalutation).trim()
      : DEFAULT_WELCOME_TRANSITION_SALUTATION;

  const reportTransitionIntro =
    saved.reportTransitionIntro !== undefined && String(saved.reportTransitionIntro).trim() !== ''
      ? preserveLineSpaces(saved.reportTransitionIntro)
      : DEFAULT_WELCOME_TRANSITION_INTRO;

  const section1Heading =
    saved.section1Heading !== undefined && String(saved.section1Heading).trim() !== ''
      ? String(saved.section1Heading).trim()
      : DEFAULT_WELCOME_SECTION1_HEADING;

  const autoStaffLines = buildAutoWelcomeStaffLines({
    baseStaffStats: adminDisplayModel.staffStats,
    teacherStats: ministryModel.stats,
    useKhmerNumerals
  });

  const savedStaffClean = Array.isArray(saved.staffStatLines)
    ? saved.staffStatLines.map(cleanBulletPrefix).filter((s) => s.trim())
    : [];

  const staffStatLines =
    savedStaffClean.length > 0
      ? savedStaffClean
      : [...DEFAULT_WELCOME_STAFF_LINES];

  const autoStudentSummaryLines = buildAutoWelcomeStudentLines({
    schoolHistoryModel,
    ministryModel,
    adminDisplayModel,
    mode: 'zin_grades',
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
    ? saved.studentStatLines.map(cleanBulletPrefix).filter((s) => s.trim())
    : [];

  const isStaleDefaultStudentLines =
    savedStudentClean.length === 0 ||
    (savedStudentClean.length === DEFAULT_WELCOME_STUDENT_LINES.length &&
      savedStudentClean.every((line, idx) => line === DEFAULT_WELCOME_STUDENT_LINES[idx]));

  const studentStatLines = isStaleDefaultStudentLines
    ? autoStudentSummaryLines
    : savedStudentClean;

  const section2Heading =
    saved.section2Heading !== undefined && String(saved.section2Heading).trim() !== ''
      ? String(saved.section2Heading).trim()
      : DEFAULT_WELCOME_SECTION2_HEADING;

  const savedAchClean = Array.isArray(saved.achievementLines)
    ? saved.achievementLines.map(cleanBulletPrefix).filter((s) => s.trim())
    : [];

  const achievementLines =
    savedAchClean.length > 0
      ? savedAchClean
      : [...DEFAULT_WELCOME_ACHIEVEMENT_LINES];

  const section3Heading =
    saved.section3Heading !== undefined && String(saved.section3Heading).trim() !== ''
      ? String(saved.section3Heading).trim()
      : DEFAULT_WELCOME_SECTION3_HEADING;

  const section3Intro =
    saved.section3Intro !== undefined && String(saved.section3Intro).trim() !== ''
      ? preserveLineSpaces(saved.section3Intro)
      : DEFAULT_WELCOME_SECTION3_INTRO;

  const savedPurposeClean = Array.isArray(saved.purposeLines)
    ? saved.purposeLines.map(cleanBulletPrefix).filter((s) => s.trim())
    : [];

  const purposeLines =
    savedPurposeClean.length > 0
      ? savedPurposeClean
      : [...DEFAULT_WELCOME_PURPOSE_LINES];

  const savedConclusionRaw = Array.isArray(saved.conclusionParagraphs)
    ? saved.conclusionParagraphs.map(preserveLineSpaces)
    : [];
  while (savedConclusionRaw.length > 0 && !savedConclusionRaw[0].trim()) savedConclusionRaw.shift();
  while (savedConclusionRaw.length > 0 && !savedConclusionRaw[savedConclusionRaw.length - 1].trim()) savedConclusionRaw.pop();

  const conclusionParagraphs =
    savedConclusionRaw.some((p) => p.trim())
      ? savedConclusionRaw
      : [...DEFAULT_WELCOME_CONCLUSION_PARAGRAPHS];

  const finalThanksLine =
    saved.finalThanksLine !== undefined && String(saved.finalThanksLine).trim() !== ''
      ? String(saved.finalThanksLine).trim()
      : DEFAULT_WELCOME_FINAL_THANKS_LINE;

  return {
    storageKey,
    hasCustomOverride: Boolean(rawSaved && rawSaved.zinTemplateV1),
    rawSaved: saved,
    year: activeYear,
    yearKhmer: yrKh,
    welcomeTitle,
    eventSubtitleLines,
    eventDateLine,
    salutationLines,
    openingWelcomeParagraph,
    backgroundHeading,
    backgroundParagraphs,
    trainedStudentsSummaryLine,
    reportTransitionSalutation,
    reportTransitionIntro,
    section1Heading,
    staffStatLines,
    autoStaffLines,
    studentStatLines,
    autoStudentSummaryLines,
    autoStudentYearlyLines,
    section2Heading,
    achievementLines,
    section3Heading,
    section3Intro,
    purposeLines,
    conclusionParagraphs,
    finalThanksLine,
    shortFileNameTag: `របាយការណ៍ស្វាគមន៍_${yrKh}`
  };
}
