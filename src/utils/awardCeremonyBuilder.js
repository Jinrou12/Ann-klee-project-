// Single-Source Data Models & Auto-Calculators for:
// 1. Award Ceremony Distribution Report (របាយការណ៍ — តារាងបែងចែកទេយ្យទាន និងទេយ្យវត្ថុ)
// 2. Award Ceremony Finance Table (ចំណូលចំណាយចែកបណ្ណសរសើរ)
// Shared across Screen Preview (PC & Mobile), PDF, Print, Word (.docx), and Excel (.xlsx).

import {
  toKhmerDigits,
  toArabicDigits,
  formatGroupedNumber,
  formatMoney,
  normalizeCurrency,
  sumByCurrency,
  combineCurrencyTotals,
  formatCurrencyTotals,
  isFinanceDeficit,
  parseKhmerNumber,
  CURRENCY_KHR,
  CURRENCY_USD
} from './khmerNumerals.js';
import { getKhmerZodiac, getKhmerSak, getBuddhistEra } from './khmerCalendar.js';
import { formatOfficialDocNo, isBlankOrDotPlaceholder } from './fillableFieldHelpers.js';

function pickNonEmpty(val, fallback) {
  return val === undefined || val === null || String(val).trim() === '' ? fallback : val;
}

export const AWARD_REPORT_STORAGE_PREFIX = 'award-report-';
export const AWARD_FINANCE_STORAGE_PREFIX = 'award-finance-';

export const AWARD_REPORT_SECTION_LABELS = {
  report_header: 'ក្បាលលិខិត លេខលិខិត & ចំណងជើង',
  report_staff: 'តារាងគណៈគ្រប់គ្រង & គ្រូបង្រៀន',
  report_winners: 'តារាងសមណសិស្សជាប់ជ័យលាភី (លេខ១-៥)',
  report_non_winners: 'តារាងសមណសិស្សមិនជាប់ជ័យលាភី',
  report_signatures: 'កាលបរិច្ឆេទ & ហត្ថលេខា'
};

export const AWARD_FINANCE_SECTION_LABELS = {
  finance_header: 'ក្បាលលិខិត & ចំណងជើងតារាង',
  finance_income: 'បញ្ជីចំណូល (សប្បុរសជន & វត្តឧបត្ថម្ភ)',
  finance_expense: 'បញ្ជីចំណាយ (ទំនិញ & ឧបត្ថម្ភ)',
  finance_signatures: 'កាលបរិច្ឆេទ & ហត្ថលេខា'
};

// ============================================================================
// DEFAULT TEMPLATE DATA — TAB 2: [របាយការណ៍] (Cleaned Khmer Spelling, No Logo)
// ============================================================================
export const DEFAULT_AWARD_REPORT_HEADER = {
  ministry: 'មន្ទីរធម្មការ និងសាសនាខេត្តកំពង់ចាម',
  school: 'ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង',
  location: 'ក្រុងកំពង់ចាម',
  docNo: 'លេខ....................ព.ប.ហ.ណ',
  titleLine1: 'របាយការណ៍',
  titleLine2: 'ស្ដីពី',
  titleLine3:
    'តារាងបែងចែកទេយ្យទាន ទេយ្យវត្ថុសម្រាប់ប្រគេននិងជូន លោកគ្រូ អ្នកគ្រូ និងសមណសិស្សក្នុងកម្មវិធីបុណ្យរំលឹកគុណគ្រូ និងប្រគេនបណ្ណសរសើរដល់សមណៈសិស្សជាប់ជ័យលាភីក្នុងឆមាសទី១ ឆ្នាំសិក្សា២០២៦-២០២៧'
};

export const DEFAULT_AWARD_REPORT_STAFF_GROUPS = [
  {
    id: 'grp-mgmt',
    title: 'គណៈគ្រប់គ្រងសាលា ៣ អង្គ',
    rows: [
      {
        id: 'st-1',
        name: 'ព្រះបុណ្ណមេធា វ៉ាន់ សុក',
        role: 'នាយក',
        items: 'ចីវរ១លៀង',
        amount: 300000,
        currency: CURRENCY_KHR,
        note: ''
      },
      {
        id: 'st-2',
        name: 'ភិក្ខុ អ៊ាន់ ឃ្លី',
        role: 'នាយករង',
        items: 'ចីវរ១លៀង',
        amount: 300000,
        currency: CURRENCY_KHR,
        note: ''
      },
      {
        id: 'st-3',
        name: 'ព្រះគ្រូសង្ឃបាលោមុនី ម៉េង ហ៊ល',
        role: 'នាយករង',
        items: 'ចីវរ១លៀង',
        amount: 300000,
        currency: CURRENCY_KHR,
        note: ''
      }
    ]
  },
  {
    id: 'grp-framework',
    title: 'គ្រូក្របខណ្ឌ ២ នាក់',
    rows: [
      {
        id: 'st-4',
        name: 'ប៉ុន ចាន់អ៊ុន',
        role: 'គ្រូក្របខណ្ឌ',
        items: 'អង្ករ១បេ, មី១កេស',
        amount: 300000,
        currency: CURRENCY_KHR,
        note: ''
      },
      {
        id: 'st-5',
        name: 'ទិ សារិយវង្ស',
        role: 'គ្រូក្របខណ្ឌ',
        items: 'អង្ករ១បេ, មី១កេស',
        amount: 300000,
        currency: CURRENCY_KHR,
        note: ''
      }
    ]
  },
  {
    id: 'grp-contract',
    title: 'មន្ត្រីបណ្ណារក្ស ១ អង្គ និងគ្រូកិច្ចសន្យា ២ អង្គ',
    rows: [
      {
        id: 'st-6',
        name: 'ភិក្ខុ អ៊ីន សុខណូវ',
        role: 'មន្ត្រីបណ្ណារក្ស',
        items: 'ចីវរ១លៀង',
        amount: 300000,
        currency: CURRENCY_KHR,
        note: ''
      },
      {
        id: 'st-7',
        name: 'ភិក្ខុ យូ ផានិត',
        role: 'គ្រូកិច្ចសន្យា',
        items: 'ចីវរ១លៀង',
        amount: 300000,
        currency: CURRENCY_KHR,
        note: ''
      },
      {
        id: 'st-8',
        name: 'ភិក្ខុ មុយ ម៉ី',
        role: 'គ្រូកិច្ចសន្យា',
        items: 'ចីវរ១លៀង',
        amount: 300000,
        currency: CURRENCY_KHR,
        note: ''
      }
    ]
  },
  {
    id: 'grp-volunteer',
    title: 'គ្រូស្ម័គ្រចិត្ត ៦ អង្គ/នាក់',
    rows: [
      {
        id: 'st-9',
        name: 'ភិក្ខុ យាន ធាវី',
        role: 'គ្រូស្ម័គ្រចិត្ត',
        items: 'ចីវរ១លៀង',
        amount: 300000,
        currency: CURRENCY_KHR,
        note: ''
      },
      {
        id: 'st-10',
        name: 'ភិក្ខុ ស៊ីម រតនា',
        role: 'គ្រូស្ម័គ្រចិត្ត',
        items: 'ចីវរ១លៀង',
        amount: 300000,
        currency: CURRENCY_KHR,
        note: ''
      },
      {
        id: 'st-11',
        name: 'ភិក្ខុ វ៉ន់ វិច្ឆិកា',
        role: 'ជំនួយការ',
        items: 'ចីវរ១លៀង',
        amount: 300000,
        currency: CURRENCY_KHR,
        note: ''
      },
      {
        id: 'st-12',
        name: 'អ្នកគ្រូ នួន ស្រីម៉ី',
        role: 'គ្រូស្ម័គ្រចិត្ត',
        items: 'អង្ករ១បេ, មី១កេស',
        amount: 300000,
        currency: CURRENCY_KHR,
        note: ''
      },
      {
        id: 'st-13',
        name: 'អ្នកគ្រូ អេង ឈុនអ៊ាង',
        role: 'គ្រូស្ម័គ្រចិត្ត',
        items: 'អង្ករ១បេ, មី១កេស',
        amount: 300000,
        currency: CURRENCY_KHR,
        note: ''
      },
      {
        id: 'st-14',
        name: 'អ្នកគ្រូ ពេជ្រ ពង្សស្រីហ្គេក',
        role: 'គ្រូស្ម័គ្រចិត្ត',
        items: 'អង្ករ១បេ, មី១កេស',
        amount: 300000,
        currency: CURRENCY_KHR,
        note: ''
      }
    ]
  }
];

export const DEFAULT_AWARD_WINNER_ROWS = [
  {
    id: 'win-1',
    label: 'សិស្សជ័យលាភីលេខ១',
    count: 4,
    unit: 'អង្គ',
    items: 'បណ្ណសរសើរ១, មេដាយមាស១, ចីវរ១លៀង, សៀវភៅ១០ក្បាល, ប៊ិក៥ដើម',
    amountPerStudent: 50000,
    currency: CURRENCY_KHR,
    note: ''
  },
  {
    id: 'win-2',
    label: 'សិស្សជ័យលាភីលេខ២',
    count: 4,
    unit: 'អង្គ',
    items: 'បណ្ណសរសើរ១, មេដាយប្រាក់១, ចីវរ១លៀង, សៀវភៅ៥ក្បាល, ប៊ិក៥ដើម',
    amountPerStudent: 40000,
    currency: CURRENCY_KHR,
    note: ''
  },
  {
    id: 'win-3',
    label: 'សិស្សជ័យលាភីលេខ៣',
    count: 4,
    unit: 'អង្គ',
    items: 'បណ្ណសរសើរ១, មេដាយសំរិទ្ធ១, ចីវរ១លៀង, សៀវភៅ៥ក្បាល, ប៊ិក៥ដើម',
    amountPerStudent: 30000,
    currency: CURRENCY_KHR,
    note: ''
  },
  {
    id: 'win-4',
    label: 'សិស្សជ័យលាភីលេខ៤',
    count: 4,
    unit: 'អង្គ',
    items: 'បណ្ណសរសើរ១, ចីវរ១លៀង, សៀវភៅ៥ក្បាល, ប៊ិក៥ដើម',
    amountPerStudent: 25000,
    currency: CURRENCY_KHR,
    note: ''
  },
  {
    id: 'win-5',
    label: 'សិស្សជ័យលាភីលេខ៥',
    count: 4,
    unit: 'អង្គ',
    items: 'បណ្ណសរសើរ១, ចីវរ១លៀង, សៀវភៅ៥ក្បាល, ប៊ិក៥ដើម',
    amountPerStudent: 20000,
    currency: CURRENCY_KHR,
    note: ''
  }
];

export const DEFAULT_AWARD_NON_WINNERS = {
  sectionTitle: 'សមណសិស្សមិនជាប់ជ័យលាភីចំនួន ៦០ អង្គ',
  count: 60,
  unit: 'អង្គ',
  totalUnit: 'អង្គ/នាក់',
  rowLabel: 'សមណៈសិស្សមិនជាប់ជ័យលាភីក្នុង ១អង្គទទួលបាន',
  itemsPerStudent: 'សៀវភៅ២ក្បាល, ប៊ិក២ដើម',
  note: ''
};

export const DEFAULT_AWARD_REPORT_SIGNATURES = {
  reporterLunarDate: 'ថ្ងៃពុធ ៩កើត ខែកត្តិក ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០',
  reporterSolarDate: 'ក្រុងកំពង់ចាម ថ្ងៃទី១៨ ខែវិច្ឆិកា ២០២៦',
  reporterTitle: 'អ្នកធ្វើរបាយការណ៍',
  directorSeenLine: 'បានឃើញ និង……………….',
  directorLunarDate: 'ថ្ងៃ…………………ខែ…………ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០',
  directorSolarDate: 'ថ្ងៃទី………….ខែ…………….២០២៦',
  directorTitle: 'ព្រះនាយក'
};

// ============================================================================
// DEFAULT TEMPLATE DATA — TAB 3: [ចំណូលចំណាយចែកបណ្ណសរសើរ] (With Red Logo)
// ============================================================================
export const DEFAULT_AWARD_FINANCE_HEADER = {
  ministry: 'មន្ទីរធម្មការ និងសាសនាខេត្តកំពង់ចាម',
  school: 'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង',
  location: 'ក្រុងកំពង់ចាម',
  titleLine1: 'តារាង',
  titleLine2: 'ស្ដីពី',
  titleLine3: 'ចំណូល ចំណាយក្នុងកម្មវិធីចែកបណ្ណសរសើរសិស្ស ឆមាសទី១ ឆ្នាំសិក្សា២០២៦-២០២៧'
};

export const DEFAULT_AWARD_FINANCE_INCOME = [
  {
    id: 'af-inc-1',
    donor: 'បច្ច័យទទួលបានពីវត្តឧបត្ថម្ភ',
    amount: 4200000,
    currency: CURRENCY_KHR,
    inKindText: '',
    inKindSummaryLabel: '',
    note: '',
    includeInSchoolIncome: true
  },
  {
    id: 'af-inc-2',
    donor: 'វត្តឧបត្ថម្ភ ចីវរ',
    amount: 0,
    currency: CURRENCY_KHR,
    inKindText: '២០លៀង',
    inKindSummaryLabel: 'ចីវរ២០លៀង',
    note: '',
    includeInSchoolIncome: true
  },
  {
    id: 'af-inc-3',
    donor: 'វត្តឧបត្ថម្ភសិស្សជ័យលាភី ២០អង្គ (លេខ១ដល់លេខ៥)',
    amount: 660000,
    currency: CURRENCY_KHR,
    inKindText: '',
    inKindSummaryLabel: '',
    note: '',
    includeInSchoolIncome: true
  },
  {
    id: 'af-inc-4',
    donor: 'លោក Kauha Na',
    amount: 40000,
    currency: CURRENCY_KHR,
    inKindText: '',
    inKindSummaryLabel: '',
    note: 'តាមកុង',
    includeInSchoolIncome: true
  },
  {
    id: 'af-inc-5',
    donor: 'លោកស្រី Yean Yean ព្រមទាំងបុត្រ',
    amount: 40000,
    currency: CURRENCY_KHR,
    inKindText: '',
    inKindSummaryLabel: '',
    note: 'តាមកុង',
    includeInSchoolIncome: true
  },
  {
    id: 'af-inc-6',
    donor: 'ឧ.ស បុល សុគា និងភរិយាព្រមទាំងបុត្រ',
    amount: 100000,
    currency: CURRENCY_KHR,
    inKindText: '',
    inKindSummaryLabel: '',
    note: 'តាមកុង',
    includeInSchoolIncome: true
  },
  {
    id: 'af-inc-7',
    donor: 'ព្រះគ្រូចៅអធិការវត្តគីរីវង្សីរតនារាម(ភ្នំខ្សាច់)',
    amount: 20000,
    currency: CURRENCY_KHR,
    inKindText: '',
    inKindSummaryLabel: '',
    note: 'តាមកុង',
    includeInSchoolIncome: true
  }
];

export const DEFAULT_AWARD_FINANCE_EXPENSE = [
  {
    id: 'af-exp-1',
    desc: 'ឧបត្ថម្ភគណៈគ្រប់គ្រង គ្រូបង្រៀន',
    qty: '១៤អង្គ/នាក់',
    unitPrice: 300000,
    total: 4200000,
    currency: CURRENCY_KHR,
    inKindText: '',
    note: '',
    includeInSchoolExpense: false
  },
  {
    id: 'af-exp-2',
    desc: 'ប្រគេនសិស្សជ័យលាភី',
    qty: '២០អង្គ',
    unitPrice: 0,
    total: 660000,
    currency: CURRENCY_KHR,
    inKindText: '',
    note: '',
    includeInSchoolExpense: false
  },
  {
    id: 'af-exp-3',
    desc: 'ប្រអប់ថ្លាដាក់ចីវរ',
    qty: '២០ប្រអប់',
    unitPrice: 3000,
    total: 60000,
    currency: CURRENCY_KHR,
    inKindText: '',
    note: '',
    includeInSchoolExpense: false
  },
  {
    id: 'af-exp-4',
    desc: 'ស៊ុមដាក់បណ្ណសរសើរ',
    qty: '២០ស៊ុម',
    unitPrice: 6500,
    total: 130000,
    currency: CURRENCY_KHR,
    inKindText: '',
    note: '',
    includeInSchoolExpense: false
  },
  {
    id: 'af-exp-5',
    desc: 'ព្រីនបណ្ណសរសើរ',
    qty: '៤០ក្រដាស',
    unitPrice: 1000,
    total: 40000,
    currency: CURRENCY_KHR,
    inKindText: '',
    note: '',
    includeInSchoolExpense: false
  },
  {
    id: 'af-exp-6',
    desc: 'ក្រដាសស្ទិកគ័រ (Sticker)',
    qty: '១ដុំ',
    unitPrice: 12000,
    total: 12000,
    currency: CURRENCY_KHR,
    inKindText: '',
    note: '',
    includeInSchoolExpense: false
  },
  {
    id: 'af-exp-7',
    desc: 'មេដាយ (មាស.ប្រាក់.សំរឹទ្ធ)',
    qty: '២០',
    unitPrice: 14100,
    total: 282000,
    currency: CURRENCY_KHR,
    inKindText: '',
    note: '',
    includeInSchoolExpense: false
  },
  {
    id: 'af-exp-8',
    desc: 'ថ្លៃសេវាផ្ញើ (ទិញមេដាយ)',
    qty: '១',
    unitPrice: 14100,
    total: 14100,
    currency: CURRENCY_KHR,
    inKindText: '',
    note: '',
    includeInSchoolExpense: false
  },
  {
    id: 'af-exp-9',
    desc: 'ថង់ច្រកសៀវភៅ',
    qty: '០.៥kg',
    unitPrice: 16000,
    total: 8000,
    currency: CURRENCY_KHR,
    inKindText: '',
    note: '',
    includeInSchoolExpense: false
  },
  {
    id: 'af-exp-10',
    desc: 'ប៊ូផ្កា',
    qty: '៤ដុំ',
    unitPrice: 2500,
    total: 10000,
    currency: CURRENCY_KHR,
    inKindText: '',
    note: '',
    includeInSchoolExpense: false
  },
  {
    id: 'af-exp-11',
    desc: 'ម៉ូតូដុប',
    qty: '៣ដង',
    unitPrice: 5000,
    total: 15000,
    currency: CURRENCY_KHR,
    inKindText: '',
    note: '',
    includeInSchoolExpense: false
  },
  {
    id: 'af-exp-12',
    desc: 'ស្កុតមុខពីរតូច',
    qty: '២កង',
    unitPrice: 500,
    total: 1000,
    currency: CURRENCY_KHR,
    inKindText: '',
    note: '',
    includeInSchoolExpense: false
  },
  {
    id: 'af-exp-13',
    desc: 'ចីវរចែកសមណសិស្សជ័យលាភី',
    qty: '២០លៀង',
    unitPrice: 0,
    total: 0,
    currency: CURRENCY_KHR,
    inKindText: '២០លៀង',
    note: '',
    includeInSchoolExpense: false
  }
];

export const DEFAULT_AWARD_FINANCE_SIGNATURES = {
  reporterLunarDate: 'ថ្ងៃ………………. ខែ………. ឆ្នាំ……… អដ្ឋស័ក ព.ស.២៥៧០',
  reporterSolarDate: 'ក្រុងកំពង់ចាម ថ្ងៃទី…….. ខែ……….. ២០២៦',
  reporterTitle: 'អ្នកធ្វើរបាយការណ៍',
  directorSeenLine: 'បានឃើញ និង……………….',
  directorLunarDate: 'ថ្ងៃ…………………ខែ…………ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០',
  directorSolarDate: 'ថ្ងៃទី………….ខែ…………….២០២៦',
  directorTitle: 'ព្រះនាយក'
};

// ============================================================================
// KHMER ITEM PARSER & AUTO-AGGREGATOR (for Staff, Winners, Non-Winners Totals)
// ============================================================================

const KNOWN_ITEM_CANONICAL = [
  {
    key: 'បណ្ណសរសើរ',
    match: /បណ្ណសរសើរ/,
    label: 'បណ្ណសរសើរ',
    summaryUnit: 'ស៊ុម',
    order: 1
  },
  {
    key: 'មេដាយមាស',
    match: /មេដាយមាស/,
    label: 'មេដាយមាស',
    summaryUnit: 'ខ្សែ',
    order: 2
  },
  {
    key: 'មេដាយប្រាក់',
    match: /មេដាយប្រាក់/,
    label: 'មេដាយប្រាក់',
    summaryUnit: 'ខ្សែ',
    order: 3
  },
  {
    key: 'មេដាយសំរិទ្ធ',
    match: /មេដាយសំរិទ្ធ|មេដាយសំរឹទ្ធ/,
    label: 'មេដាយសំរិទ្ធ',
    summaryUnit: 'ខ្សែ',
    order: 4
  },
  {
    key: 'អង្ករ',
    match: /^អង្ករ/,
    label: 'អង្ករ',
    summaryUnit: 'បេ',
    kgPerBag: 25,
    order: 5
  },
  {
    key: 'មី',
    match: /^មី/,
    label: 'មីជាតិ',
    summaryUnit: 'កេស',
    order: 6
  },
  {
    key: 'សៀវភៅ',
    match: /សៀវភៅ/,
    label: 'សៀវភៅ',
    summaryUnit: 'ក្បាល',
    order: 7
  },
  {
    key: 'ប៊ិក',
    match: /ប៊ិក/,
    label: 'ប៊ិក',
    summaryUnit: 'ដើម',
    order: 8
  },
  {
    key: 'ចីវរ',
    match: /ចីវរ/,
    label: 'ចីវរ',
    summaryUnit: 'លៀង',
    order: 9
  }
];

/**
 * Parse a comma-separated Khmer item list like "អង្ករ១បេ, មី១កេស" or
 * "បណ្ណសរសើរ១, មេដាយមាស១, ចីវរ១លៀង, សៀវភៅ១០ក្បាល, ប៊ិក៥ដើម"
 * into structured [{ key, label, qty, unit, kgPerBag, order }].
 */
export function parseKhmerItemTokens(rawText = '') {
  const clean = String(rawText || '').replace(/\u200B/g, '').trim();
  if (!clean) return [];

  const tokens = clean
    .split(/[,،\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const parsed = [];
  tokens.forEach((tok) => {
    const arabic = toArabicDigits(tok);
    // Pattern: "<name> <qty> <optional unit>"
    const m = arabic.match(/^([^\d]+?)\s*(\d+(?:\.\d+)?)\s*(.*)$/);
    if (!m) return;
    const rawName = m[1].trim();
    const qty = parseFloat(m[2]);
    const rawUnit = m[3].trim();
    if (!rawName || !Number.isFinite(qty) || qty <= 0) return;

    const canon = KNOWN_ITEM_CANONICAL.find((c) => c.match.test(rawName));
    if (canon) {
      parsed.push({
        key: canon.key,
        label: canon.label,
        qty,
        unit: rawUnit || canon.summaryUnit,
        summaryUnit: canon.summaryUnit,
        kgPerBag: canon.kgPerBag || 0,
        order: canon.order
      });
    } else {
      parsed.push({
        key: `${rawName}__${rawUnit}`,
        label: rawName,
        qty,
        unit: rawUnit,
        summaryUnit: rawUnit,
        kgPerBag: 0,
        order: 99
      });
    }
  });
  return parsed;
}

/**
 * Aggregate item totals across weighted entries: [{ itemsText, multiplier }]
 */
export function aggregateKhmerItems(entries = [], { useKhmerNumerals = true, mode = 'staff' } = {}) {
  const map = new Map();

  (entries || []).forEach(({ itemsText = '', multiplier = 1 }) => {
    const mult = Number(multiplier) || 0;
    if (mult <= 0) return;
    const tokens = parseKhmerItemTokens(itemsText);
    tokens.forEach((t) => {
      const existing = map.get(t.key);
      if (existing) {
        existing.qty = Math.round((existing.qty + t.qty * mult) * 100) / 100;
      } else {
        map.set(t.key, {
          ...t,
          qty: Math.round(t.qty * mult * 100) / 100
        });
      }
    });
  });

  const ordered = Array.from(map.values()).sort((a, b) => a.order - b.order);

  const lines = ordered.map((item) => {
    const qtyStr = formatGroupedNumber(item.qty, useKhmerNumerals);
    if (item.key === 'អង្ករ' && item.kgPerBag && item.summaryUnit === 'បេ') {
      const kgStr = formatGroupedNumber(Math.round(item.qty * item.kgPerBag), useKhmerNumerals);
      return `${item.label} ${qtyStr}${item.summaryUnit} = ${kgStr} គីឡូ`;
    }
    if (mode === 'winner') {
      const spacedUnits = ['ស៊ុម', 'ខ្សែ'];
      const sep = spacedUnits.includes(item.summaryUnit) ? ' ' : '';
      return `${item.label} ${qtyStr}${sep}${item.summaryUnit}`;
    }
    return `${item.label} ${qtyStr}${item.summaryUnit}`;
  });

  return { ordered, lines };
}

/**
 * Split a monk's honorary prefix from personal name to match the original Report typography
 * (prefix regular, personal name bold; lay names fully bold).
 */
export function splitStaffDisplayName(fullName = '') {
  const clean = String(fullName || '').trim();
  const monkPrefixes = [
    'ព្រះគ្រូសង្ឃបាលោមុនី ',
    'ព្រះបុណ្ណមេធា ',
    'ព្រះធម្មសាលវង្ស ',
    'ព្រះសីលសំវរ ',
    'ព្រះគ្រូ ',
    'ភិក្ខុ ',
    'សាមណេរ '
  ];
  for (const prefix of monkPrefixes) {
    if (clean.startsWith(prefix)) {
      return {
        prefix: prefix.trim(),
        personal: clean.slice(prefix.length).trim()
      };
    }
  }
  return { prefix: '', personal: clean };
}

/**
 * Extract leading numeric quantity from a Khmer/Arabic qty string (e.g. "២០ប្រអប់" -> 20, "០.៥kg" -> 0.5)
 */
export function extractQtyNumeric(qtyStr = '') {
  const arabic = toArabicDigits(String(qtyStr || '').trim());
  const m = arabic.match(/^(\d+(?:\.\d+)?)/);
  return m ? parseFloat(m[1]) : 0;
}

// ============================================================================
// BUILDER 1: AWARD DISTRIBUTION REPORT MODEL (Tab 2: [របាយការណ៍])
// ============================================================================
export function buildAwardReportModel({
  year = '2026',
  adminReports = {},
  studentMaster = [],
  useKhmerNumerals = true
} = {}) {
  const fmt = (n) => (useKhmerNumerals !== false ? toKhmerDigits(n) : String(n));
  const activeYear = String(year || '2026');
  const activeYearNum = parseInt(activeYear, 10) || 2026;
  const yrKh = fmt(activeYearNum);
  const nextYrKh = fmt(activeYearNum + 1);
  const academicSpanKh = `${yrKh}-${nextYrKh}`;
  const isDefault2026 = activeYearNum === 2026;

  const storageKey = `${AWARD_REPORT_STORAGE_PREFIX}${activeYear}`;
  const rawSaved = (adminReports && adminReports[storageKey]) || {};
  const hasCustomOverride = Boolean(rawSaved && rawSaved.awardReportV1);
  const saved = hasCustomOverride ? rawSaved : {};

  const defaultTitle3 = isDefault2026
    ? DEFAULT_AWARD_REPORT_HEADER.titleLine3
    : DEFAULT_AWARD_REPORT_HEADER.titleLine3.replace(/២០២៦-២០២៧/g, academicSpanKh);

  const zodiac = getKhmerZodiac(activeYearNum);
  const sak = getKhmerSak(activeYearNum);
  const beYear = fmt(getBuddhistEra(activeYearNum));

  const defaultSigs = isDefault2026
    ? { ...DEFAULT_AWARD_REPORT_SIGNATURES }
    : {
        reporterLunarDate: `ថ្ងៃ...........ខែ........... ឆ្នាំ${zodiac} ${sak} ព.ស.${beYear}`,
        reporterSolarDate: `ក្រុងកំពង់ចាម ថ្ងៃទី....... ខែ............ ${yrKh}`,
        reporterTitle: 'អ្នកធ្វើរបាយការណ៍',
        directorSeenLine: 'បានឃើញ និង……………….',
        directorLunarDate: `ថ្ងៃ…………………ខែ…………ឆ្នាំ${zodiac} ${sak} ព.ស.${beYear}`,
        directorSolarDate: `ថ្ងៃទី………….ខែ…………….${yrKh}`,
        directorTitle: 'ព្រះនាយក'
      };

  const rawDocNo = saved.header?.docNo;
  const resolvedDocNo =
    rawDocNo === undefined || rawDocNo === null || isBlankOrDotPlaceholder(rawDocNo)
      ? DEFAULT_AWARD_REPORT_HEADER.docNo
      : formatOfficialDocNo(rawDocNo, {
          prefix: 'លេខ ',
          suffix: ' ព.ប.ហ.ណ',
          fallbackDots: '....................'
        });

  const rawSavedSchool = saved.header?.school;
  const hasExplicitLocation = saved.header?.location !== undefined;
  let resolvedSchool = rawSavedSchool ?? DEFAULT_AWARD_REPORT_HEADER.school;
  let resolvedLocation = hasExplicitLocation
    ? saved.header.location
    : DEFAULT_AWARD_REPORT_HEADER.location;
  if (!hasExplicitLocation && typeof rawSavedSchool === 'string') {
    const locMatch = rawSavedSchool.trim().match(/^(.*?)\s*(ក្រុងកំពង់ចាម)$/);
    if (locMatch && locMatch[1].trim()) {
      resolvedSchool = locMatch[1].trim();
      resolvedLocation = locMatch[2];
    } else if (rawSavedSchool.trim() !== DEFAULT_AWARD_REPORT_HEADER.school) {
      resolvedLocation = '';
    }
  }

  const header = {
    ministry: saved.header?.ministry ?? DEFAULT_AWARD_REPORT_HEADER.ministry,
    school: resolvedSchool,
    location: resolvedLocation,
    docNo: resolvedDocNo,
    titleLine1: saved.header?.titleLine1 ?? DEFAULT_AWARD_REPORT_HEADER.titleLine1,
    titleLine2: saved.header?.titleLine2 ?? DEFAULT_AWARD_REPORT_HEADER.titleLine2,
    titleLine3: saved.header?.titleLine3 ?? defaultTitle3
  };

  // Staff Groups
  const rawGroups =
    Array.isArray(saved.staffGroups) && saved.staffGroups.length > 0
      ? saved.staffGroups
      : DEFAULT_AWARD_REPORT_STAFF_GROUPS;

  const staffGroups = rawGroups.map((g, gi) => {
    const rows = (Array.isArray(g.rows) ? g.rows : []).map((r, ri) => {
      const amount = parseKhmerNumber(r.amount);
      const currency = normalizeCurrency(r.currency);
      return {
        id: r.id || `st-${gi}-${ri}`,
        index: ri + 1,
        noText: fmt(ri + 1),
        name: String(r.name || ''),
        role: String(r.role || ''),
        items: String(r.items || ''),
        amount,
        currency,
        amountText: amount > 0 ? formatMoney(amount, currency, useKhmerNumerals) : '',
        note: String(r.note || '')
      };
    });
    return {
      id: g.id || `grp-${gi}`,
      title: String(g.title || ''),
      rows
    };
  });

  const allStaffRows = staffGroups.flatMap((g) => g.rows);
  const totalStaffCount = allStaffRows.length;
  const staffMoneyTotals = sumByCurrency(
    allStaffRows.map((r) => ({ total: r.amount, currency: r.currency }))
  );
  const staffMoneyTotalText = formatCurrencyTotals(staffMoneyTotals, useKhmerNumerals);
  const staffItemsAgg = aggregateKhmerItems(
    allStaffRows.map((r) => ({ itemsText: r.items, multiplier: 1 })),
    { useKhmerNumerals, mode: 'staff' }
  );
  const staffSummaryLines =
    Array.isArray(saved.staffSummaryLinesOverride) && saved.staffSummaryLinesOverride.some((s) => String(s || '').trim())
      ? saved.staffSummaryLinesOverride.map((s) => String(s || '').trim()).filter(Boolean)
      : staffItemsAgg.lines.length > 0
        ? staffItemsAgg.lines
        : ['—'];
  const staffTotalLabel = `សរុប ${fmt(totalStaffCount)} អង្គ/នាក់`;

  // Winners (Ranks 1..5): preserve intentional empty array when user deleted all winners & saved
  const rawWinners = Array.isArray(saved.winnerRows)
    ? saved.winnerRows
    : DEFAULT_AWARD_WINNER_ROWS;

  const winnerRows = rawWinners.map((w, wi) => {
    const count = Math.max(0, Math.round(parseKhmerNumber(w.count)));
    const amountPerStudent = parseKhmerNumber(w.amountPerStudent);
    const currency = normalizeCurrency(w.currency);
    const unit = String(w.unit || 'អង្គ').trim() || 'អង្គ';
    const rowSubtotal = count * amountPerStudent;
    return {
      id: w.id || `win-${wi + 1}`,
      index: wi + 1,
      noText: fmt(wi + 1),
      label: String(w.label || ''),
      count,
      unit,
      countDisplay: `(${fmt(count)}${unit})`,
      items: String(w.items || ''),
      amountPerStudent,
      currency,
      amountPerStudentText: amountPerStudent > 0 ? formatMoney(amountPerStudent, currency, useKhmerNumerals) : '',
      rowSubtotal,
      note: String(w.note || '')
    };
  });

  const totalWinnersCount = winnerRows.reduce((s, r) => s + r.count, 0);
  const winnersMoneyTotals = sumByCurrency(
    winnerRows.map((r) => ({ total: r.rowSubtotal, currency: r.currency }))
  );
  const winnersMoneyTotalText = formatCurrencyTotals(winnersMoneyTotals, useKhmerNumerals);
  const winnersItemsAgg = aggregateKhmerItems(
    winnerRows.map((r) => ({ itemsText: r.items, multiplier: r.count })),
    { useKhmerNumerals, mode: 'winner' }
  );
  const winnerSummaryLines =
    Array.isArray(saved.winnerSummaryLinesOverride) && saved.winnerSummaryLinesOverride.some((s) => String(s || '').trim())
      ? saved.winnerSummaryLinesOverride.map((s) => String(s || '').trim()).filter(Boolean)
      : winnersItemsAgg.lines.length > 0
        ? winnersItemsAgg.lines
        : ['—'];
  const winnersSectionTitle =
    saved.winnersSectionTitle !== undefined && String(saved.winnersSectionTitle).trim() !== ''
      ? String(saved.winnersSectionTitle).trim()
      : `សមណៈសិស្សជាប់ជ័យលាភីពីលេខ១ដល់លេខ៥ មានចំនួន ${fmt(totalWinnersCount)} អង្គ`;
  const winnersTotalLabel = `សរុបសិស្សជ័យលាភី ${fmt(totalWinnersCount)} អង្គ`;

  // Extract winner robes count for smart cross-tab sync to Tab 3 Finance
  const winnerRobesEntry = winnersItemsAgg.ordered.find((it) => it.key === 'ចីវរ');
  const winnerRobesCount = winnerRobesEntry ? Math.round(winnerRobesEntry.qty) : 0;

  // Non-Winners (live-synced from studentMaster minus winners when not manually overridden)
  const nwRaw = saved.nonWinners || {};
  const activeMasterTotal = Array.isArray(studentMaster)
    ? studentMaster.filter((s) => s && s.status !== 'លាឈប់').length
    : 0;
  const defaultNwCount =
    activeMasterTotal > 0 ? Math.max(0, activeMasterTotal - totalWinnersCount) : DEFAULT_AWARD_NON_WINNERS.count;
  const nwCount = Math.max(
    0,
    Math.round(
      nwRaw.count !== undefined ? parseKhmerNumber(nwRaw.count) : defaultNwCount
    )
  );
  const nwUnit = String(nwRaw.unit || DEFAULT_AWARD_NON_WINNERS.unit).trim() || 'អង្គ';
  const nwTotalUnit = String(nwRaw.totalUnit || DEFAULT_AWARD_NON_WINNERS.totalUnit).trim() || 'អង្គ/នាក់';
  const nwItemsPerStudent =
    nwRaw.itemsPerStudent !== undefined ? String(nwRaw.itemsPerStudent) : DEFAULT_AWARD_NON_WINNERS.itemsPerStudent;
  const nwAgg = aggregateKhmerItems([{ itemsText: nwItemsPerStudent, multiplier: nwCount }], {
    useKhmerNumerals,
    mode: 'non_winner'
  });
  const nwSummaryItemsText =
    nwRaw.summaryOverride && String(nwRaw.summaryOverride).trim()
      ? String(nwRaw.summaryOverride).trim()
      : nwAgg.lines.join(', ');

  const nonWinners = {
    sectionTitle:
      nwRaw.sectionTitle !== undefined && String(nwRaw.sectionTitle).trim() !== ''
        ? String(nwRaw.sectionTitle).trim()
        : `សមណសិស្សមិនជាប់ជ័យលាភីចំនួន ${fmt(nwCount)} ${nwUnit}`,
    count: nwCount,
    unit: nwUnit,
    totalUnit: nwTotalUnit,
    rowLabel:
      nwRaw.rowLabel !== undefined && String(nwRaw.rowLabel).trim() !== ''
        ? String(nwRaw.rowLabel).trim()
        : DEFAULT_AWARD_NON_WINNERS.rowLabel,
    itemsPerStudent: nwItemsPerStudent,
    summaryLabel: `សមណៈសិស្សមិនជាប់ជ័យលាភីសរុប ${fmt(nwCount)} ${nwTotalUnit}`,
    summaryItemsText: nwSummaryItemsText,
    note: String(nwRaw.note || '')
  };

  const signatures = {
    reporterLunarDate: pickNonEmpty(saved.signatures?.reporterLunarDate, defaultSigs.reporterLunarDate),
    reporterSolarDate: pickNonEmpty(saved.signatures?.reporterSolarDate, defaultSigs.reporterSolarDate),
    reporterTitle: saved.signatures?.reporterTitle ?? defaultSigs.reporterTitle,
    directorSeenLine: saved.signatures?.directorSeenLine ?? defaultSigs.directorSeenLine,
    directorLunarDate: pickNonEmpty(saved.signatures?.directorLunarDate, defaultSigs.directorLunarDate),
    directorSolarDate: pickNonEmpty(saved.signatures?.directorSolarDate, defaultSigs.directorSolarDate),
    directorTitle: saved.signatures?.directorTitle ?? defaultSigs.directorTitle
  };

  return {
    storageKey,
    hasCustomOverride,
    rawSaved: saved,
    year: activeYear,
    yearKhmer: yrKh,
    useKhmerNumerals: useKhmerNumerals !== false,
    header,
    staffGroups,
    totalStaffCount,
    staffTotalLabel,
    staffMoneyTotals,
    staffMoneyTotalText,
    staffSummaryLines,
    staffUnitAmount:
      allStaffRows.length > 0 && allStaffRows.every((r) => r.amount === allStaffRows[0].amount)
        ? allStaffRows[0].amount
        : 0,
    winnersSectionTitle,
    winnerRows,
    totalWinnersCount,
    winnersTotalLabel,
    winnersMoneyTotals,
    winnersMoneyTotalText,
    winnerSummaryLines,
    winnerRobesCount,
    nonWinners,
    signatures,
    shortFileNameTag: `របាយការណ៍បែងចែកទេយ្យទាន_${yrKh}`
  };
}

// ============================================================================
// BUILDER 2: AWARD CEREMONY FINANCE MODEL (Tab 3: [ចំណូលចំណាយចែកបណ្ណសរសើរ])
// ============================================================================
export function buildAwardFinanceModel({
  year = '2026',
  adminReports = {},
  useKhmerNumerals = true
} = {}) {
  const fmt = (n) => (useKhmerNumerals !== false ? toKhmerDigits(n) : String(n));
  const activeYear = String(year || '2026');
  const activeYearNum = parseInt(activeYear, 10) || 2026;
  const yrKh = fmt(activeYearNum);
  const nextYrKh = fmt(activeYearNum + 1);
  const academicSpanKh = `${yrKh}-${nextYrKh}`;
  const isDefault2026 = activeYearNum === 2026;

  const storageKey = `${AWARD_FINANCE_STORAGE_PREFIX}${activeYear}`;
  const rawSaved = (adminReports && adminReports[storageKey]) || {};
  const hasCustomOverride = Boolean(rawSaved && rawSaved.awardFinanceV1);
  const saved = hasCustomOverride ? rawSaved : {};

  const defaultTitle3 = isDefault2026
    ? DEFAULT_AWARD_FINANCE_HEADER.titleLine3
    : DEFAULT_AWARD_FINANCE_HEADER.titleLine3.replace(/២០២៦-២០២៧/g, academicSpanKh);

  const zodiac = getKhmerZodiac(activeYearNum);
  const sak = getKhmerSak(activeYearNum);
  const beYear = fmt(getBuddhistEra(activeYearNum));

  const defaultSigs = isDefault2026
    ? { ...DEFAULT_AWARD_FINANCE_SIGNATURES }
    : {
        reporterLunarDate: `ថ្ងៃ………………. ខែ………. ឆ្នាំ……… ${sak} ព.ស.${beYear}`,
        reporterSolarDate: `ក្រុងកំពង់ចាម ថ្ងៃទី…….. ខែ……….. ${yrKh}`,
        reporterTitle: 'អ្នកធ្វើរបាយការណ៍',
        directorSeenLine: 'បានឃើញ និង……………….',
        directorLunarDate: `ថ្ងៃ…………………ខែ…………ឆ្នាំ${zodiac} ${sak} ព.ស.${beYear}`,
        directorSolarDate: `ថ្ងៃទី………….ខែ…………….${yrKh}`,
        directorTitle: 'ព្រះនាយក'
      };

  const header = {
    ministry: saved.header?.ministry ?? DEFAULT_AWARD_FINANCE_HEADER.ministry,
    school: saved.header?.school ?? DEFAULT_AWARD_FINANCE_HEADER.school,
    location: saved.header?.location ?? DEFAULT_AWARD_FINANCE_HEADER.location,
    titleLine1: saved.header?.titleLine1 ?? DEFAULT_AWARD_FINANCE_HEADER.titleLine1,
    titleLine2: saved.header?.titleLine2 ?? DEFAULT_AWARD_FINANCE_HEADER.titleLine2,
    titleLine3: saved.header?.titleLine3 ?? defaultTitle3
  };

  const linkedMonthKey =
    saved.linkedMonthKey && /^\d{4}-\d{2}$/.test(String(saved.linkedMonthKey))
      ? String(saved.linkedMonthKey)
      : `${activeYear}-12`;

  // Income Rows (4 visual columns aligned onto 6-col grid)
  const rawIncome = Array.isArray(saved.income) ? saved.income : DEFAULT_AWARD_FINANCE_INCOME;
  const incomeRows = rawIncome.map((item, idx) => {
    const amount = parseKhmerNumber(item.amount);
    const currency = normalizeCurrency(item.currency);
    const inKindText = String(item.inKindText || '').trim();
    const isInKind = Boolean(inKindText && amount === 0);
    const includeInSchoolIncome = item.includeInSchoolIncome !== false;
    const displayAmount = isInKind
      ? useKhmerNumerals !== false
        ? toKhmerDigits(inKindText)
        : toArabicDigits(inKindText)
      : formatMoney(amount, currency, useKhmerNumerals);

    let inKindSummaryLabel = String(item.inKindSummaryLabel || '').trim();
    if (isInKind && !inKindSummaryLabel) {
      if (/ចីវរ/.test(item.donor || '') && !/ចីវរ/.test(inKindText)) {
        inKindSummaryLabel = `ចីវរ${inKindText}`;
      } else {
        inKindSummaryLabel = inKindText;
      }
    }

    return {
      id: item.id || `af-inc-${idx + 1}`,
      index: idx + 1,
      noText: fmt(idx + 1),
      donor: String(item.donor || ''),
      amount,
      currency,
      inKindText,
      inKindSummaryLabel,
      isInKind,
      includeInSchoolIncome,
      displayAmount,
      note: String(item.note || '')
    };
  });

  const incomeTotals = sumByCurrency(
    incomeRows.filter((r) => !r.isInKind).map((r) => ({ total: r.amount, currency: r.currency }))
  );
  const incomeTotalText = formatCurrencyTotals(incomeTotals, useKhmerNumerals);
  const incomeInKindSummary = incomeRows
    .filter((r) => r.isInKind)
    .map((r) => (useKhmerNumerals !== false ? toKhmerDigits(r.inKindSummaryLabel) : toArabicDigits(r.inKindSummaryLabel)))
    .filter(Boolean)
    .join(', ');

  // Auto-synced School Monthly Income totals (default: all cash income rows included; user can optionally toggle any row off)
  const schoolIncomeRows = incomeRows.filter((r) => !r.isInKind && r.amount > 0 && r.includeInSchoolIncome);
  const schoolIncomeTotals = sumByCurrency(
    schoolIncomeRows.map((r) => ({ total: r.amount, currency: r.currency }))
  );
  const schoolIncomeTotalText = formatCurrencyTotals(schoolIncomeTotals, useKhmerNumerals);

  // Expense Rows (6 columns)
  const rawExpense = Array.isArray(saved.expense) ? saved.expense : DEFAULT_AWARD_FINANCE_EXPENSE;
  const expenseRows = rawExpense.map((item, idx) => {
    const unitPrice = parseKhmerNumber(item.unitPrice);
    const total = parseKhmerNumber(item.total);
    const currency = normalizeCurrency(item.currency);
    const inKindText = String(item.inKindText || '').trim();
    const isInKind = Boolean(inKindText && total === 0);
    const includeInSchoolExpense = Boolean(item.includeInSchoolExpense);
    const unitPriceText = unitPrice > 0 ? formatMoney(unitPrice, currency, useKhmerNumerals) : '';
    const displayTotal = isInKind
      ? useKhmerNumerals !== false
        ? toKhmerDigits(inKindText)
        : toArabicDigits(inKindText)
      : formatMoney(total, currency, useKhmerNumerals);

    return {
      id: item.id || `af-exp-${idx + 1}`,
      index: idx + 1,
      noText: fmt(idx + 1),
      desc: String(item.desc || ''),
      qty: String(item.qty || ''),
      unitPrice,
      unitPriceText,
      total,
      currency,
      inKindText,
      isInKind,
      includeInSchoolExpense,
      displayTotal,
      note: String(item.note || '')
    };
  });

  const expenseTotals = sumByCurrency(
    expenseRows.filter((r) => !r.isInKind).map((r) => ({ total: r.total, currency: r.currency }))
  );
  const expenseTotalText = formatCurrencyTotals(expenseTotals, useKhmerNumerals);
  const expenseInKindSummary = expenseRows
    .filter((r) => r.isInKind)
    .map((r) => (useKhmerNumerals !== false ? toKhmerDigits(r.inKindText) : toArabicDigits(r.inKindText)))
    .filter(Boolean)
    .join(', ');

  // Opt-in School Monthly Expenses (ONLY rows explicitly clicked by the user)
  const schoolExpenseRows = expenseRows.filter((r) => !r.isInKind && r.total > 0 && r.includeInSchoolExpense);
  const schoolExpenseTotals = sumByCurrency(
    schoolExpenseRows.map((r) => ({ total: r.total, currency: r.currency }))
  );
  const schoolExpenseTotalText = formatCurrencyTotals(schoolExpenseTotals, useKhmerNumerals);

  const balanceTotals = combineCurrencyTotals(incomeTotals, expenseTotals, -1);
  const balanceText = formatCurrencyTotals(balanceTotals, useKhmerNumerals);
  const isDeficit = isFinanceDeficit(balanceTotals);

  const signatures = {
    reporterLunarDate: pickNonEmpty(saved.signatures?.reporterLunarDate, defaultSigs.reporterLunarDate),
    reporterSolarDate: pickNonEmpty(saved.signatures?.reporterSolarDate, defaultSigs.reporterSolarDate),
    reporterTitle: saved.signatures?.reporterTitle ?? defaultSigs.reporterTitle,
    directorSeenLine: saved.signatures?.directorSeenLine ?? defaultSigs.directorSeenLine,
    directorLunarDate: pickNonEmpty(saved.signatures?.directorLunarDate, defaultSigs.directorLunarDate),
    directorSolarDate: pickNonEmpty(saved.signatures?.directorSolarDate, defaultSigs.directorSolarDate),
    directorTitle: saved.signatures?.directorTitle ?? defaultSigs.directorTitle
  };

  return {
    storageKey,
    hasCustomOverride,
    rawSaved: saved,
    year: activeYear,
    yearKhmer: yrKh,
    linkedMonthKey,
    useKhmerNumerals: useKhmerNumerals !== false,
    header,
    incomeRows,
    incomeTotals,
    incomeTotalText,
    incomeInKindSummary,
    schoolIncomeRows,
    schoolIncomeTotals,
    schoolIncomeTotalText,
    expenseRows,
    expenseTotals,
    expenseTotalText,
    expenseInKindSummary,
    schoolExpenseRows,
    schoolExpenseTotals,
    schoolExpenseTotalText,
    balanceTotals,
    balanceText,
    isDeficit,
    signatures,
    shortFileNameTag: `ចំណូលចំណាយចែកបណ្ណសរសើរ_${yrKh}`
  };
}

/**
 * Extract all monthly-finance linked Award Ceremony entries grouped by `linkedMonthKey`
 * for `recomputeLinkedFinance` in `storage.js`:
 * - Income: 1 auto-summed row per currency (KHR / USD) into `ចំណូលប្រចាំខែ`
 * - Expense: ONLY rows where the user clicked `[✓ ចូលសាលា]` (`includeInSchoolExpense === true`)
 */
export function extractAwardCeremonyMonthlyLinks(adminReports = {}) {
  const byMonth = {};
  const years = new Set(['2026']);

  Object.keys(adminReports || {}).forEach((key) => {
    if (key.startsWith(AWARD_FINANCE_STORAGE_PREFIX)) {
      const yr = key.slice(AWARD_FINANCE_STORAGE_PREFIX.length);
      if (/^\d{4}$/.test(yr)) years.add(yr);
    }
  });

  years.forEach((yr) => {
    const model = buildAwardFinanceModel({ year: yr, adminReports, useKhmerNumerals: true });
    const mKey = model.linkedMonthKey;
    if (!mKey || !/^\d{4}-\d{2}$/.test(mKey)) return;

    if (!byMonth[mKey]) {
      byMonth[mKey] = {
        incomeKhr: 0,
        incomeUsd: 0,
        expenses: []
      };
    }

    byMonth[mKey].incomeKhr += Number(model.schoolIncomeTotals?.KHR) || 0;
    byMonth[mKey].incomeUsd =
      Math.round(((byMonth[mKey].incomeUsd || 0) + (Number(model.schoolIncomeTotals?.USD) || 0)) * 100) / 100;

    (model.schoolExpenseRows || []).forEach((row) => {
      byMonth[mKey].expenses.push({
        awardYear: yr,
        sourceRowId: row.id,
        desc: row.desc,
        qty: row.qty,
        unitPrice: row.unitPrice,
        total: row.total,
        currency: row.currency,
        note: row.note || ''
      });
    });
  });

  return byMonth;
}

/**
 * Two-Way Sync Guard for Monthly Finance deletions:
 * When the user clicks Delete (🗑️) in Monthly Finance (PC or Mobile) on a synced
 * Award Ceremony row (`award_expense`, `award_income`, or `award_income_usd`),
 * automatically flip the corresponding `includeInSchoolExpense` / `includeInSchoolIncome`
 * flag to `false` inside `adminReports['award-finance-YYYY']` so `recomputeLinkedFinance`
 * cleanly removes the row instead of re-injecting it, while keeping the original
 * Award Ceremony sheet data 100% intact.
 */
export function unlinkDeletedAwardRowsFromAdminReports(
  prevAdminReports = {},
  monthKey = '',
  prevMonthFinance = {},
  nextMonthFinance = {}
) {
  const prevIncome = Array.isArray(prevMonthFinance?.income) ? prevMonthFinance.income : [];
  const nextIncome = Array.isArray(nextMonthFinance?.income) ? nextMonthFinance.income : [];
  const prevExpense = Array.isArray(prevMonthFinance?.expense) ? prevMonthFinance.expense : [];
  const nextExpense = Array.isArray(nextMonthFinance?.expense) ? nextMonthFinance.expense : [];

  const nextIncomeIds = new Set(nextIncome.map((r) => r && r.id).filter(Boolean));
  const nextExpenseIds = new Set(nextExpense.map((r) => r && r.id).filter(Boolean));

  const deletedAwardIncomes = prevIncome.filter(
    (r) =>
      r &&
      (r.autoChannel === 'award_income' || r.autoChannel === 'award_income_usd') &&
      !nextIncomeIds.has(r.id)
  );
  const deletedAwardExpenses = prevExpense.filter(
    (r) =>
      r &&
      (r.autoChannel === 'award_expense' ||
        Boolean(r.awardSourceRowId) ||
        /^exp-\d{4}-\d{2}-award-/.test(String(r.id || ''))) &&
      !nextExpenseIds.has(r.id)
  );

  if (deletedAwardIncomes.length === 0 && deletedAwardExpenses.length === 0) {
    return { changed: false, adminReports: prevAdminReports };
  }

  const deletedKhrIncome = deletedAwardIncomes.some((r) => r.autoChannel === 'award_income');
  const deletedUsdIncome = deletedAwardIncomes.some((r) => r.autoChannel === 'award_income_usd');
  const deletedExpTargets = deletedAwardExpenses.map((r) => ({
    awardYear: r.awardYear ? String(r.awardYear) : '',
    sourceRowId:
      r.awardSourceRowId || String(r.id || '').replace(/^exp-\d{4}-\d{2}-award-/, '')
  }));

  const candidateYears = new Set(['2026']);
  if (monthKey && /^\d{4}-\d{2}$/.test(monthKey)) {
    candidateYears.add(monthKey.split('-')[0]);
  }
  deletedExpTargets.forEach((t) => {
    if (t.awardYear && /^\d{4}$/.test(t.awardYear)) candidateYears.add(t.awardYear);
  });
  Object.keys(prevAdminReports || {}).forEach((key) => {
    if (key.startsWith(AWARD_FINANCE_STORAGE_PREFIX)) {
      const yr = key.slice(AWARD_FINANCE_STORAGE_PREFIX.length);
      if (/^\d{4}$/.test(yr)) candidateYears.add(yr);
    }
  });

  const nextReports = { ...(prevAdminReports || {}) };
  let anyChanged = false;

  candidateYears.forEach((yr) => {
    const model = buildAwardFinanceModel({ year: yr, adminReports: nextReports, useKhmerNumerals: true });
    const matchesMonth = model.linkedMonthKey === monthKey;
    const expRowIdsForYear = new Set(
      deletedExpTargets
        .filter((t) => (t.awardYear ? t.awardYear === yr : matchesMonth))
        .map((t) => t.sourceRowId)
        .filter(Boolean)
    );

    if (!matchesMonth && expRowIdsForYear.size === 0) return;

    let yearChanged = false;

    const nextIncomeRows = (model.incomeRows || []).map((r) => {
      let nextInclude = r.includeInSchoolIncome !== false;
      if (matchesMonth && !r.isInKind && r.amount > 0) {
        if (deletedKhrIncome && normalizeCurrency(r.currency) !== CURRENCY_USD && nextInclude) {
          nextInclude = false;
          yearChanged = true;
        }
        if (deletedUsdIncome && normalizeCurrency(r.currency) === CURRENCY_USD && nextInclude) {
          nextInclude = false;
          yearChanged = true;
        }
      }
      return {
        id: r.id,
        donor: r.donor,
        amount: r.amount,
        currency: r.currency,
        inKindText: r.inKindText || '',
        inKindSummaryLabel: r.inKindSummaryLabel || '',
        note: r.note || '',
        includeInSchoolIncome: nextInclude
      };
    });

    const nextExpenseRows = (model.expenseRows || []).map((r) => {
      let nextInclude = Boolean(r.includeInSchoolExpense);
      if (expRowIdsForYear.has(r.id) && nextInclude) {
        nextInclude = false;
        yearChanged = true;
      }
      return {
        id: r.id,
        desc: r.desc,
        qty: r.qty,
        unitPrice: r.unitPrice,
        total: r.total,
        currency: r.currency,
        inKindText: r.inKindText || '',
        note: r.note || '',
        includeInSchoolExpense: nextInclude
      };
    });

    if (yearChanged) {
      nextReports[model.storageKey] = {
        ...(model.rawSaved || {}),
        id: `admin-${model.storageKey}`,
        awardFinanceV1: true,
        linkedMonthKey: model.linkedMonthKey,
        header: { ...(model.header || {}) },
        income: nextIncomeRows,
        expense: nextExpenseRows,
        signatures: { ...(model.signatures || {}) }
      };
      anyChanged = true;
    }
  });

  return { changed: anyChanged, adminReports: anyChanged ? nextReports : prevAdminReports };
}
