// Pure data & multi-period aggregation helpers for Hourly Teacher Report (ប្រចាំខែ / ឆមាសទី ១ / ឆមាសទី ២ / ១ ឆ្នាំពេញ)
import {
  toKhmerDigits,
  toArabicDigits,
  parseKhmerNumber,
  formatKhmerCurrency
} from './khmerNumerals';
import { KHMER_SOLAR_MONTHS, getMonthEndReportDates } from './khmerCalendar';
import {
  SEMESTER_1_MONTH_NUMS,
  SEMESTER_2_MONTH_NUMS,
  ACADEMIC_MONTH_NUMS
} from './summaryAnalytics';

export const DEFAULT_HOURLY_RATE_KHR = 4000;

export const INITIAL_HOURLY_TEACHERS_2026_06 = [
  { id: 'ht-1', name: 'យាន ធាវី', hours: 7, rate: 4000, note: '' },
  { id: 'ht-2', name: 'វ៉ន វិច្ចិកា', hours: 13, rate: 4000, note: '' },
  { id: 'ht-3', name: 'ស៊ីម រតនា', hours: 12, rate: 4000, note: '' },
  { id: 'ht-4', name: 'នួន ស្រីម៉ី', hours: 19, rate: 4000, note: '' },
  { id: 'ht-5', name: 'អេង ឈុនអ៊ាង', hours: 20, rate: 4000, note: '' },
  { id: 'ht-6', name: 'សេង សាវឿន', hours: 42, rate: 4000, note: '' }
];

// Authentic monthly records from the 4 source .docx files (July–October 2026) + June 2026
export const SEEDED_HOURLY_MONTHS_2026 = {
  '2026-06': {
    hours: [7, 13, 12, 19, 20, 42]
  },
  '2026-07': {
    hours: [12, 13, 9, 15, 16, 29],
    lunarDate: 'ថ្ងៃសុក្រ ២រោច ខែទុតិយាសាឍ ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០',
    solarDate: 'ត្រូវនឹងថ្ងៃទី ៣១ ខែកក្កដា ឆ្នាំ២០២៦'
  },
  '2026-08': {
    hours: [8, 13, 9, 16, 19, 39],
    lunarDate: 'ថ្ងៃសុក្រ ១៥កើត ខែស្រាពណ៍ ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០',
    solarDate: 'ត្រូវនឹងថ្ងៃទី ២៨ ខែសីហា ឆ្នាំ២០២៦'
  },
  '2026-09': {
    hours: [9, 13, 9, 12, 15, 38],
    lunarDate: 'ថ្ងៃពុធ ៤រោច ខែភទ្របទ ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០',
    solarDate: 'ត្រូវនឹងថ្ងៃទី ៣០ ខែកញ្ញា ឆ្នាំ២០២៦'
  },
  '2026-10': {
    hours: [9, 13, 4, 3, 4, 0],
    lunarDate: 'ថ្ងៃសុក្រ ៥រោច ខែអស្សុជ ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០',
    solarDate: 'ត្រូវនឹងថ្ងៃទី ៣០ ខែតុលា ឆ្នាំ២០២៦'
  }
};

export function getHourlyTeacherStorageKey(monthKey = '2026-06') {
  return `hourly-teacher-${monthKey || '2026-06'}`;
}

export function getHourlyPeriodStorageKey(year = 2026, periodMode = 'month', monthKey = '2026-06') {
  if (periodMode === 'semester1' || periodMode === 'semester2' || periodMode === 'year') {
    return `hourly-teacher-${year}-${periodMode}`;
  }
  return getHourlyTeacherStorageKey(monthKey);
}

export function getHourlyMonthMeta(monthKey = '2026-06') {
  const [yStr, mStr] = String(monthKey || '2026-06').split('-');
  const y = parseInt(yStr, 10) || 2026;
  const m = Math.max(1, Math.min(12, parseInt(mStr, 10) || 6));
  const monthName = KHMER_SOLAR_MONTHS[m - 1] || 'មិថុនា';
  const dates = getMonthEndReportDates(monthKey);
  return { y, m, monthName, dates };
}

function roundHours(val) {
  const n = Math.max(0, Number(val) || 0);
  return Math.round(n * 100) / 100;
}

function normalizeTeacherNameKey(name = '') {
  return String(name || '')
    .replace(/\u200B/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function getHourlyTeacherMonthHours(monthKey = '2026-06', adminReports = {}) {
  const storageKey = getHourlyTeacherStorageKey(monthKey);
  const rawSaved = adminReports?.[storageKey];
  if (rawSaved && Array.isArray(rawSaved.rows)) {
    const sum = rawSaved.rows.reduce((acc, r) => acc + Math.max(0, parseKhmerNumber(r?.hours)), 0);
    return roundHours(sum);
  }
  const seeded = SEEDED_HOURLY_MONTHS_2026[monthKey];
  if (seeded && Array.isArray(seeded.hours)) {
    const sum = seeded.hours.reduce((acc, h) => acc + (Number(h) || 0), 0);
    return roundHours(sum);
  }
  return 0;
}

const ACADEMIC_MONTH_ORDER_MAP = {
  '05': 0,
  '06': 1,
  '07': 2,
  '08': 3,
  '09': 4,
  '10': 5,
  '11': 6,
  '12': 7,
  '01': 8,
  '02': 9,
  '03': 10,
  '04': 11
};

export function toAcademicMonthOrder(monthKey = '2026-06') {
  const m = String(monthKey || '').match(/^(\d{4})-(\d{2})$/);
  if (!m) return 0;
  const y = parseInt(m[1], 10) || 2026;
  const rank = ACADEMIC_MONTH_ORDER_MAP[m[2]] ?? 0;
  return y * 12 + rank;
}

/**
 * Find the most recent preceding saved hourly teacher roster (in academic-year chronological order)
 * so renaming, adding, or deleting a teacher in Month N automatically carries forward to Month N+1, N+2...
 * without ever altering historical months before Month N.
 */
function findLatestPrecedingHourlyRoster(monthKey = '2026-06', adminReports = {}) {
  const targetOrder = toAcademicMonthOrder(monthKey);
  if (!adminReports || typeof adminReports !== 'object') return null;

  let bestOrder = -1;
  let bestRows = null;
  let bestRate = DEFAULT_HOURLY_RATE_KHR;

  Object.entries(adminReports).forEach(([key, saved]) => {
    const match = String(key || '').match(/^hourly-teacher-(\d{4}-\d{2})$/);
    if (!match || !saved || !Array.isArray(saved.rows) || saved.rows.length === 0) return;
    const candidateMonthKey = match[1];
    const order = toAcademicMonthOrder(candidateMonthKey);
    if (order >= targetOrder) return;
    // Skip zero-hour auto-cleanup stubs so we inherit from the real latest edited roster
    const sumHrs = saved.rows.reduce((acc, r) => acc + Math.max(0, parseKhmerNumber(r?.hours)), 0);
    if (saved.autoInheritRosterIfZero && sumHrs === 0) return;

    if (order > bestOrder) {
      bestOrder = order;
      bestRows = saved.rows;
      bestRate = Math.max(0, Math.round(parseKhmerNumber(saved.defaultRate))) || DEFAULT_HOURLY_RATE_KHR;
    }
  });

  if (!bestRows) return null;
  return { rows: bestRows, defaultRate: bestRate, sourceOrder: bestOrder };
}

export function buildDefaultHourlyTeacherState(monthKey = '2026-06', adminReports = {}) {
  const { y, m, monthName, dates } = getHourlyMonthMeta(monthKey);
  const seeded = SEEDED_HOURLY_MONTHS_2026[monthKey] || null;
  const mPad = String(m).padStart(2, '0');
  // From Nov 2026 onward (Sem 2 & 2027+), ពេជ្រ ពង្សស្រីហ្គេក replaced resigned teacher សេង សាវឿន
  const useReplacementTeacher =
    y > 2026 || (y === 2026 && (mPad === '11' || mPad === '12' || mPad === '01' || mPad === '02' || mPad === '03' || mPad === '04'));

  let rows = [];
  let inheritedRate = DEFAULT_HOURLY_RATE_KHR;

  if (seeded) {
    // Authentic seeded historical months (Jun–Oct 2026) keep their exact source records
    rows = INITIAL_HOURLY_TEACHERS_2026_06.map((t, idx) => ({
      ...t,
      id: `ht-${monthKey}-${idx + 1}`,
      hours: seeded.hours[idx] ?? 0
    }));
  } else {
    // Any new/unsaved month dynamically inherits teacher names & rates from the latest preceding saved month (with 0 hours)
    const inherited = findLatestPrecedingHourlyRoster(monthKey, adminReports);
    if (inherited && inherited.rows.length > 0) {
      const inheritedFromPreNov2026 = inherited.sourceOrder < toAcademicMonthOrder('2026-11');
      inheritedRate = inherited.defaultRate || DEFAULT_HOURLY_RATE_KHR;
      rows = inherited.rows
        .filter((r) => String(r?.name || '').trim())
        .map((t, idx) => {
          const cleanName = String(t.name || '').trim();
          const finalName =
            useReplacementTeacher && inheritedFromPreNov2026 && cleanName === 'សេង សាវឿន'
              ? 'ពេជ្រ ពង្សស្រីហ្គេក'
              : cleanName;
          return {
            id: `ht-${monthKey}-${idx + 1}`,
            name: finalName,
            hours: 0,
            rate: t.rate != null && String(t.rate).trim() !== '' ? t.rate : inheritedRate,
            note: ''
          };
        });
    } else {
      rows = INITIAL_HOURLY_TEACHERS_2026_06.map((t, idx) => ({
        ...t,
        id: `ht-${monthKey}-${idx + 1}`,
        name: useReplacementTeacher && t.name === 'សេង សាវឿន' ? 'ពេជ្រ ពង្សស្រីហ្គេក' : t.name,
        hours: 0
      }));
    }
  }

  const defaultLunar = seeded?.lunarDate || dates.lunarDateText || 'ថ្ងៃអង្គារ ១រោច ខែបឋមាសាឍ ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០';
  const defaultSolar = seeded?.solarDate || dates.solarDateTextLeave || `ត្រូវនឹងថ្ងៃទី៣០ ខែ${monthName} ឆ្នាំ${toKhmerDigits(y)}`;

  return {
    id: `admin-${getHourlyTeacherStorageKey(monthKey)}`,
    hourlyTeacherV1: true,
    monthKey,
    defaultRate: inheritedRate,
    header: {
      ministry: 'មន្ទីរធម្មការ និងសាសនា ខេត្តកំពង់ចាម',
      school: 'ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង',
      location: 'ក្រុងកំពង់ចាម',
      titleLine1: 'របាយការណ៍',
      titleLine2: 'ស្ដីពី',
      titleLine3: `ការចំណាយលើប្រាក់ម៉ោងប្រចាំ ខែ${monthName}`,
      introText: `សូមប្រគេនរបាយការណ៍ស្ដីពីការបង្រៀនប្រាក់ម៉ោង របស់គ្រូស្ម័គ្រចិត្ត ដែលបង្រៀនទាំងបួនថ្នាក់របស់សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្នុង**ខែ${monthName} ឆ្នាំ${toKhmerDigits(y)}** មានដូចខាងក្រោម ៖`
    },
    rows,
    signatures: {
      approverSeenLine: 'បានឃើញ និងឯកភាព',
      approverLunarDate: defaultLunar,
      approverSolarDate: defaultSolar,
      approverTitle: 'ព្រះនាយក',
      reporterLunarDate: defaultLunar,
      reporterSolarDate: defaultSolar,
      reporterTitle: 'អ្នកធ្វើរបាយការណ៍'
    }
  };
}

function resolveSchoolAndLocation(rawSavedHeader = {}, defaultHeader = {}) {
  const hasExplicitLoc = rawSavedHeader.location !== undefined;
  let resolvedSchool = rawSavedHeader.school ?? defaultHeader.school;
  let resolvedLocation = hasExplicitLoc ? rawSavedHeader.location : defaultHeader.location;
  if (!hasExplicitLoc && typeof rawSavedHeader.school === 'string') {
    const locMatch = rawSavedHeader.school.trim().match(/^(.*?)\s*(ក្រុងកំពង់ចាម)$/);
    if (locMatch && locMatch[1].trim()) {
      resolvedSchool = locMatch[1].trim();
      resolvedLocation = locMatch[2];
    } else if (rawSavedHeader.school.trim() !== defaultHeader.school) {
      resolvedLocation = '';
    }
  }
  return {
    ...defaultHeader,
    ...rawSavedHeader,
    school: resolvedSchool,
    location: resolvedLocation
  };
}

export function buildHourlyTeacherModel({ monthKey = '2026-06', adminReports = {}, useKhmerNumerals = true } = {}) {
  const storageKey = getHourlyTeacherStorageKey(monthKey);
  const defaults = buildDefaultHourlyTeacherState(monthKey, adminReports);
  const rawSaved = adminReports?.[storageKey] || null;
  const hasCustomOverride = Boolean(rawSaved && typeof rawSaved === 'object');
  const defaultRate =
    Math.max(0, Math.round(parseKhmerNumber(rawSaved?.defaultRate ?? defaults.defaultRate))) || DEFAULT_HOURLY_RATE_KHR;

  const fmtDigit = (v) => (useKhmerNumerals ? toKhmerDigits(v) : toArabicDigits(String(v ?? '')));
  const fmtMoney = (v) => formatKhmerCurrency(v, useKhmerNumerals);
  const fmtHours = (h) => {
    const n = roundHours(h);
    const padded = n < 10 && Number.isInteger(n) ? `0${n}` : String(n);
    return `${fmtDigit(padded)} ម៉ោង`;
  };

  const savedHoursSum = Array.isArray(rawSaved?.rows)
    ? rawSaved.rows.reduce((acc, r) => acc + Math.max(0, parseKhmerNumber(r?.hours)), 0)
    : 0;
  const shouldUseInheritedDefaults = Boolean(rawSaved?.autoInheritRosterIfZero && savedHoursSum === 0);
  const rawRows = Array.isArray(rawSaved?.rows) && !shouldUseInheritedDefaults ? rawSaved.rows : defaults.rows;
  let totalHours = 0;
  let totalAmount = 0;

  const rows = rawRows.map((r, idx) => {
    const hours = roundHours(parseKhmerNumber(r.hours));
    const hasExplicitRate = r.rate != null && String(r.rate).trim() !== '';
    const rate = hasExplicitRate ? Math.max(0, Math.round(parseKhmerNumber(r.rate))) : defaultRate;
    const amount = Math.round(hours * rate);
    totalHours = roundHours(totalHours + hours);
    totalAmount += amount;
    return {
      id: r.id || `ht-r-${idx + 1}`,
      noText: fmtDigit(idx + 1),
      name: String(r.name || '').trim(),
      hours,
      hoursText: fmtHours(hours),
      rate,
      rateText: fmtMoney(rate),
      amount,
      amountText: fmtMoney(amount),
      note: String(r.note || '').trim()
    };
  });

  const mergedHeader = resolveSchoolAndLocation(rawSaved?.header || {}, defaults.header);
  const mergedSig = { ...defaults.signatures, ...(rawSaved?.signatures || {}) };
  const meta = getHourlyMonthMeta(monthKey);

  return {
    periodMode: 'month',
    isAggregated: false,
    storageKey,
    monthKey,
    fileSuffix: monthKey,
    monthLabel: `ខែ${meta.monthName} ${fmtDigit(meta.y)}`,
    periodShortLabel: `ខែ${meta.monthName}`,
    totalMonthsCount: 1,
    activeMonthsCount: totalHours > 0 ? 1 : 0,
    defaultRate,
    defaultRateText: fmtMoney(defaultRate),
    hasCustomOverride,
    rawSaved,
    header: {
      ...mergedHeader,
      titleLine3: fmtDigit(mergedHeader.titleLine3),
      introText: fmtDigit(mergedHeader.introText)
    },
    rows,
    totalHours,
    totalHoursText: fmtHours(totalHours),
    totalAmount,
    totalAmountText: fmtMoney(totalAmount),
    signatures: {
      approverSeenLine: mergedSig.approverSeenLine,
      approverLunarDate: fmtDigit(mergedSig.approverLunarDate),
      approverSolarDate: fmtDigit(mergedSig.approverSolarDate),
      approverTitle: mergedSig.approverTitle,
      reporterLunarDate: fmtDigit(mergedSig.reporterLunarDate),
      reporterSolarDate: fmtDigit(mergedSig.reporterSolarDate),
      reporterTitle: mergedSig.reporterTitle
    }
  };
}

export function buildDefaultAggregatedHourlyMeta({ year = 2026, periodMode = 'semester1' } = {}) {
  const yNum = parseInt(year, 10) || 2026;
  const yKh = toKhmerDigits(yNum);
  const isSem1 = periodMode === 'semester1';
  const isSem2 = periodMode === 'semester2';

  const anchorMonthKey = isSem1 ? `${yNum}-10` : `${yNum}-02`;
  const anchorMeta = getHourlyMonthMeta(anchorMonthKey);
  const anchorSeeded = SEEDED_HOURLY_MONTHS_2026[anchorMonthKey] || null;
  const defaultLunar =
    anchorSeeded?.lunarDate ||
    anchorMeta.dates.lunarDateText ||
    'ថ្ងៃអង្គារ ១រោច ខែបឋមាសាឍ ឆ្នាំមមី អដ្ឋស័ក ព.ស.២៥៧០';
  const defaultSolar =
    anchorSeeded?.solarDate ||
    anchorMeta.dates.solarDateTextLeave ||
    `ត្រូវនឹងថ្ងៃទី៣០ ខែ${anchorMeta.monthName} ឆ្នាំ${yKh}`;

  const titleLine3 = isSem1
    ? 'ការចំណាយលើប្រាក់ម៉ោងប្រចាំ ឆមាសទី១'
    : isSem2
      ? 'ការចំណាយលើប្រាក់ម៉ោងប្រចាំ ឆមាសទី២'
      : `ការចំណាយលើប្រាក់ម៉ោងប្រចាំ ឆ្នាំសិក្សា${yKh}`;

  const introPeriodBold = isSem1
    ? `**ឆមាសទី១ (ខែឧសភា - ខែតុលា) ឆ្នាំ${yKh}**`
    : isSem2
      ? `**ឆមាសទី២ (ខែវិច្ឆិកា - ខែកុម្ភៈ) ឆ្នាំ${yKh}**`
      : `**ឆ្នាំសិក្សា${yKh} (១០ ខែសិក្សា)**`;

  return {
    id: `admin-${getHourlyPeriodStorageKey(yNum, periodMode)}`,
    hourlyTeacherAggV1: true,
    periodMode,
    year: String(yNum),
    defaultRate: DEFAULT_HOURLY_RATE_KHR,
    header: {
      ministry: 'មន្ទីរធម្មការ និងសាសនា ខេត្តកំពង់ចាម',
      school: 'ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង',
      location: 'ក្រុងកំពង់ចាម',
      titleLine1: 'របាយការណ៍',
      titleLine2: 'ស្ដីពី',
      titleLine3,
      introText: `សូមប្រគេនរបាយការណ៍ស្ដីពីការបង្រៀនប្រាក់ម៉ោង របស់គ្រូស្ម័គ្រចិត្ត ដែលបង្រៀនទាំងបួនថ្នាក់របស់សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ក្នុង${introPeriodBold} មានដូចខាងក្រោម ៖`
    },
    signatures: {
      approverSeenLine: 'បានឃើញ និងឯកភាព',
      approverLunarDate: defaultLunar,
      approverSolarDate: defaultSolar,
      approverTitle: 'ព្រះនាយក',
      reporterLunarDate: defaultLunar,
      reporterSolarDate: defaultSolar,
      reporterTitle: 'អ្នកធ្វើរបាយការណ៍'
    }
  };
}

export function buildHourlyTeacherPeriodModel({
  monthKey = '2026-06',
  periodMode = 'month',
  adminReports = {},
  useKhmerNumerals = true
} = {}) {
  if (periodMode !== 'semester1' && periodMode !== 'semester2' && periodMode !== 'year') {
    return buildHourlyTeacherModel({ monthKey, adminReports, useKhmerNumerals });
  }

  const { y } = getHourlyMonthMeta(monthKey);
  const targetMonthNums =
    periodMode === 'semester1'
      ? SEMESTER_1_MONTH_NUMS
      : periodMode === 'semester2'
        ? SEMESTER_2_MONTH_NUMS
        : ACADEMIC_MONTH_NUMS;
  const targetMonthKeys = targetMonthNums.map((mNum) => `${y}-${mNum}`);

  const fmtDigit = (v) => (useKhmerNumerals ? toKhmerDigits(v) : toArabicDigits(String(v ?? '')));
  const fmtMoney = (v) => formatKhmerCurrency(v, useKhmerNumerals);
  const fmtHours = (h) => {
    const n = roundHours(h);
    const padded = n < 10 && Number.isInteger(n) ? `0${n}` : String(n);
    return `${fmtDigit(padded)} ម៉ោង`;
  };

  const teacherMap = new Map();
  let activeMonthsCount = 0;
  let lastActiveDefaultRate = DEFAULT_HOURLY_RATE_KHR;

  targetMonthKeys.forEach((mKey) => {
    const mModel = buildHourlyTeacherModel({ monthKey: mKey, adminReports, useKhmerNumerals });
    const mMeta = getHourlyMonthMeta(mKey);
    if (mModel.totalHours > 0) {
      activeMonthsCount += 1;
      lastActiveDefaultRate = mModel.defaultRate || lastActiveDefaultRate;
    }

    mModel.rows.forEach((r) => {
      const normName = normalizeTeacherNameKey(r.name);
      if (!normName) return;
      if (!teacherMap.has(normName)) {
        teacherMap.set(normName, {
          name: normName,
          hours: 0,
          amount: 0,
          rate: r.rate || mModel.defaultRate || DEFAULT_HOURLY_RATE_KHR,
          notes: new Set(),
          monthBreakdown: []
        });
      }
      const entry = teacherMap.get(normName);
      entry.hours = roundHours(entry.hours + r.hours);
      entry.amount += r.amount;
      if (r.hours > 0) {
        entry.rate = r.rate || entry.rate;
        entry.monthBreakdown.push({
          monthKey: mKey,
          monthName: mMeta.monthName,
          hours: r.hours,
          hoursShortText: `${fmtDigit(r.hours)}ម៉`
        });
      }
      if (r.note) entry.notes.add(r.note);
    });
  });

  let totalHours = 0;
  let totalAmount = 0;
  const allEntries = Array.from(teacherMap.values());
  // When at least 1 month has real hours in this period, hide 0-hour ghost/resigned teachers from the period summary
  const visibleEntries =
    activeMonthsCount > 0 ? allEntries.filter((entry) => entry.hours > 0) : allEntries;
  const rows = visibleEntries.map((entry, idx) => {
    totalHours = roundHours(totalHours + entry.hours);
    totalAmount += entry.amount;
    const effectiveRate = entry.hours > 0 ? Math.round(entry.amount / entry.hours) : entry.rate;
    return {
      id: `ht-${y}-${periodMode}-${idx + 1}`,
      noText: fmtDigit(idx + 1),
      name: entry.name,
      hours: entry.hours,
      hoursText: fmtHours(entry.hours),
      rate: effectiveRate,
      rateText: fmtMoney(effectiveRate),
      amount: entry.amount,
      amountText: fmtMoney(entry.amount),
      note: Array.from(entry.notes).join(', '),
      monthBreakdown: entry.monthBreakdown
    };
  });

  const storageKey = getHourlyPeriodStorageKey(y, periodMode, monthKey);
  const defaults = buildDefaultAggregatedHourlyMeta({ year: y, periodMode });
  const rawSaved = adminReports?.[storageKey] || null;
  const mergedHeader = resolveSchoolAndLocation(rawSaved?.header || {}, defaults.header);
  const mergedSig = { ...defaults.signatures, ...(rawSaved?.signatures || {}) };

  const periodLabel =
    periodMode === 'semester1'
      ? `ឆមាសទី ${fmtDigit(1)} ឆ្នាំ${fmtDigit(y)}`
      : periodMode === 'semester2'
        ? `ឆមាសទី ${fmtDigit(2)} ឆ្នាំ${fmtDigit(y)}`
        : `ឆ្នាំសិក្សា ${fmtDigit(y)} (ពេញ ១ ឆ្នាំ)`;

  const periodShortLabel =
    periodMode === 'semester1'
      ? `ឆមាសទី ${fmtDigit(1)}`
      : periodMode === 'semester2'
        ? `ឆមាសទី ${fmtDigit(2)}`
        : `ពេញ ១ ឆ្នាំ`;

  const fileSuffix =
    periodMode === 'semester1'
      ? `${y}_ឆមាសទី១`
      : periodMode === 'semester2'
        ? `${y}_ឆមាសទី២`
        : `${y}_ពេញមួយឆ្នាំ`;

  return {
    periodMode,
    isAggregated: true,
    storageKey,
    monthKey,
    year: String(y),
    targetMonthKeys,
    fileSuffix,
    monthLabel: periodLabel,
    periodShortLabel,
    totalMonthsCount: targetMonthKeys.length,
    activeMonthsCount,
    defaultRate: lastActiveDefaultRate,
    defaultRateText: fmtMoney(lastActiveDefaultRate),
    hasCustomOverride: Boolean(rawSaved && typeof rawSaved === 'object'),
    rawSaved,
    header: {
      ...mergedHeader,
      titleLine3: fmtDigit(mergedHeader.titleLine3),
      introText: fmtDigit(mergedHeader.introText)
    },
    rows,
    totalHours,
    totalHoursText: fmtHours(totalHours),
    totalAmount,
    totalAmountText: fmtMoney(totalAmount),
    signatures: {
      approverSeenLine: mergedSig.approverSeenLine,
      approverLunarDate: fmtDigit(mergedSig.approverLunarDate),
      approverSolarDate: fmtDigit(mergedSig.approverSolarDate),
      approverTitle: mergedSig.approverTitle,
      reporterLunarDate: fmtDigit(mergedSig.reporterLunarDate),
      reporterSolarDate: fmtDigit(mergedSig.reporterSolarDate),
      reporterTitle: mergedSig.reporterTitle
    }
  };
}
