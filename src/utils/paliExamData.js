// Source: បញ្ជីឈ្មោះបាលីរង_ក្រុងកំពង់ចាម_ឆ្នាំ២០២៦_២០២៧_.xlsx
import { toKhmerDigits, toArabicDigits } from './khmerNumerals';
import { getBuddhistEra, getKhmerZodiac, getKhmerSak, KHMER_SOLAR_MONTHS, getLiveTodayKhmerDates } from './khmerCalendar';
import { INITIAL_STUDENT_PROFILES_2026 } from './studentHistoryData';
import { normalizeStudentGrade, normalizeStudentNameKey } from './studentMaster';

function parseProfileDobParts(dobStr = '') {
  const s = toArabicDigits(String(dobStr || '')).trim();
  if (!s) return { day: '', month: '', year: '' };
  const dmy = s.match(/(\d{1,2})\s*[/\-.]\s*(\d{1,2})\s*[/\-.]\s*(\d{4})/);
  if (dmy) {
    const day = String(parseInt(dmy[1], 10));
    const mIdx = parseInt(dmy[2], 10) - 1;
    const month = mIdx >= 0 && mIdx < KHMER_SOLAR_MONTHS.length ? KHMER_SOLAR_MONTHS[mIdx] : '';
    return { day, month, year: dmy[3] };
  }
  const yMatch = s.match(/\b(19\d{2}|20\d{2})\b/);
  return { day: '', month: '', year: yMatch ? yMatch[1] : '' };
}

export const PALI_EXAM_LIST = [
  {
    "no": 1,
    "name": "ខុម បូរី",
    "gender": "បព្វជិត",
    "day": "28",
    "month": "សីហា",
    "year": "2011",
    "commune": "ទន្លេបិទ",
    "district": "ត្បូងឃ្មុំ",
    "province": "កំពង់ចាម",
    "school": "ព.ប.ក ហ៊ុន ណេង"
  },
  {
    "no": 2,
    "name": "ខុម ភក្ដី",
    "gender": "បព្វជិត",
    "day": "16",
    "month": "មិថុនា",
    "year": "2013",
    "commune": "ទន្លេបិទ",
    "district": "ត្បូងឃ្មុំ",
    "province": "កំពង់ចាម",
    "school": "ព.ប.ក ហ៊ុន ណេង"
  },
  {
    "no": 3,
    "name": "ឃុន លាងហៃ",
    "gender": "បព្វជិត",
    "day": "17",
    "month": "មីនា",
    "year": "2012",
    "commune": "បុសខ្នុរ",
    "district": "ចំការលើ",
    "province": "កំពង់ចាម",
    "school": "ព.ប.ក ហ៊ុន ណេង"
  },
  {
    "no": 4,
    "name": "ចិន្តា តុលា",
    "gender": "បព្វជិត",
    "day": "24",
    "month": "តុលា",
    "year": "2012",
    "commune": "ជាំតាម៉ៅ",
    "district": "មេមត់",
    "province": "កំពង់ចាម",
    "school": "ព.ប.ក ហ៊ុន ណេង"
  },
  {
    "no": 5,
    "name": "ជឿន សូវីត",
    "gender": "បព្វជិត",
    "day": "8",
    "month": "សីហា",
    "year": "2012",
    "commune": "កំពាន់",
    "district": "មេមត់",
    "province": "កំពង់ចាម",
    "school": "ព.ប.ក ហ៊ុន ណេង"
  },
  {
    "no": 6,
    "name": "ណា តិចគាង",
    "gender": "បព្វជិត",
    "day": "24",
    "month": "សីហា",
    "year": "2012",
    "commune": "ជីរោទ៍ទី១",
    "district": "ត្បូងឃ្មុំ",
    "province": "កំពង់ចាម",
    "school": "ព.ប.ក ហ៊ុន ណេង"
  },
  {
    "no": 7,
    "name": "ណាក់ វ៉ាន់នី",
    "gender": "បព្វជិត",
    "day": "21",
    "month": "វិច្ឆិកា",
    "year": "2008",
    "commune": "សំបួរមាស",
    "district": "កំពង់ចាម",
    "province": "កំពង់ចាម",
    "school": "ព.ប.ក ហ៊ុន ណេង"
  },
  {
    "no": 8,
    "name": "ទី ស៊ុយទ្រី",
    "gender": "បព្វជិត",
    "day": "22",
    "month": "ធ្នូ",
    "year": "2012",
    "commune": "កំពាន់",
    "district": "មេមត់",
    "province": "កំពង់ចាម",
    "school": "ព.ប.ក ហ៊ុន ណេង"
  },
  {
    "no": 9,
    "name": "ធន ដាវីត",
    "gender": "បព្វជិត",
    "day": "3",
    "month": "មីនា",
    "year": "2009",
    "commune": "ទំនប់",
    "district": "បាធាយ",
    "province": "កំពង់ចាម",
    "school": "ព.ប.ក ហ៊ុន ណេង"
  },
  {
    "no": 10,
    "name": "ប៊ុន បេត",
    "gender": "បព្វជិត",
    "day": "7",
    "month": "កក្កដា",
    "year": "2009",
    "commune": "រំចេក",
    "district": "មេមត់",
    "province": "កំពង់ចាម",
    "school": "ព.ប.ក ហ៊ុន ណេង"
  },
  {
    "no": 11,
    "name": "បាន សម្បត្តិ",
    "gender": "បព្វជិត",
    "day": "18",
    "month": "ឧសភា",
    "year": "2011",
    "commune": "ចំបក់",
    "district": "ព្រែកប្រសព្វ",
    "province": "ក្រចេះ",
    "school": "ព.ប.ក ហ៊ុន ណេង"
  },
  {
    "no": 12,
    "name": "រស់ ណារ៉ាន់",
    "gender": "បព្វជិត",
    "day": "2",
    "month": "មេសា",
    "year": "2011",
    "commune": "ជីរោទ៍ទី១",
    "district": "ត្បូងឃ្មុំ",
    "province": "កំពង់ចាម",
    "school": "ព.ប.ក ហ៊ុន ណេង"
  },
  {
    "no": 13,
    "name": "វី សេងហ៊ី",
    "gender": "បព្វជិត",
    "day": "16",
    "month": "កុម្ភៈ",
    "year": "2014",
    "commune": "ស្វាយជ្រះ",
    "district": "ស្នួល",
    "province": "ក្រចេះ",
    "school": "ព.ប.ក ហ៊ុន ណេង"
  },
  {
    "no": 14,
    "name": "វេង សុវណ្ណ",
    "gender": "បព្វជិត",
    "day": "21",
    "month": "មករា",
    "year": "2013",
    "commune": "ល្វេ",
    "district": "កោះសូទិន",
    "province": "កំពង់ចាម",
    "school": "ព.ប.ក ហ៊ុន ណេង"
  },
  {
    "no": 15,
    "name": "ស៊ឹង វ៉ាន់ណេត",
    "gender": "បព្វជិត",
    "day": "10",
    "month": "ឧសភា",
    "year": "2008",
    "commune": "ក្លែង",
    "district": "សណ្ដាន់",
    "province": "កំពង់ធំ",
    "school": "ព.ប.ក ហ៊ុន ណេង"
  },
  {
    "no": 16,
    "name": "សីហា ជីវ៉ា",
    "gender": "បព្វជិត",
    "day": "23",
    "month": "វិច្ឆិកា",
    "year": "2010",
    "commune": "ត្រពាំងព្រីង",
    "district": "តំបែរ",
    "province": "កំពង់ចាម",
    "school": "ព.ប.ក ហ៊ុន ណេង"
  },
  {
    "no": 17,
    "name": "ហ៊ត់ ម៉េងហួង",
    "gender": "បព្វជិត",
    "day": "19",
    "month": "មិថុនា",
    "year": "2012",
    "commune": "កោះមិត្ត",
    "district": "កំពង់សៀម",
    "province": "កំពង់ចាម",
    "school": "ព.ប.ក ហ៊ុន ណេង"
  },
  {
    "no": 18,
    "name": "ហ៊ី រ៉ាឌី",
    "gender": "បព្វជិត",
    "day": "18",
    "month": "កុម្ភៈ",
    "year": "2009",
    "commune": "ល្វា",
    "district": "ព្រៃឈរ",
    "province": "កំពង់ចាម",
    "school": "ព.ប.ក ហ៊ុន ណេង"
  },
  {
    "no": 19,
    "name": "អ៊ល សំណាង",
    "gender": "បព្វជិត",
    "day": "31",
    "month": "មករា",
    "year": "2013",
    "commune": "ត្រពាំងព្រីង",
    "district": "តំបែរ",
    "province": "កំពង់ចាម",
    "school": "ព.ប.ក ហ៊ុន ណេង"
  },
  {
    "no": 20,
    "name": "អេន ដាវីន",
    "gender": "បព្វជិត",
    "day": "30",
    "month": "ឧសភា",
    "year": "2010",
    "commune": "ឈូក",
    "district": "ក្រូចឆ្មារ",
    "province": "កំពង់ចាម",
    "school": "ព.ប.ក ហ៊ុន ណេង"
  },
  {
    "no": 21,
    "name": "ចាន់ ឆៃអ៊ង",
    "gender": "បព្វជិត",
    "day": "2",
    "month": "កុម្ភៈ",
    "year": "2011",
    "commune": "ជីរោទ៍ទី១",
    "district": "ត្បូងឃ្មុំ",
    "province": "កំពង់ចាម",
    "school": "ព.ប.ក ហ៊ុន ណេង"
  },
  {
    "no": 22,
    "name": "យ៉េន ចាន់រ៉ា",
    "gender": "បព្វជិត",
    "day": "11",
    "month": "មករា",
    "year": "2010",
    "commune": "កោះមិត្ត",
    "district": "កំពង់សៀម",
    "province": "កំពង់ចាម",
    "school": "ព.ប.ក ហ៊ុន ណេង"
  },
  {
    "no": 23,
    "name": "ឡាយ ប៊ុនយ៉ុង",
    "gender": "បព្វជិត",
    "day": "1",
    "month": "ឧសភា",
    "year": "2011",
    "commune": "កោះរកា",
    "district": "កំពង់សៀម",
    "province": "កំពង់ចាម",
    "school": "ព.ប.ក ហ៊ុន ណេង"
  },
  {
    "no": 24,
    "name": "សេង ដាវិត",
    "gender": "បព្វជិត",
    "day": "19",
    "month": "មីនា",
    "year": "2008",
    "commune": "មហាខ្ញូង",
    "district": "កោះសូទិន",
    "province": "កំពង់ចាម",
    "school": "ព.ប.ក ហ៊ុន ណេង"
  }
];

export function getPaliExamStorageKey(year = '2026') {
  const y = String(year || '2026').replace(/[^0-9]/g, '') || '2026';
  return `pali-exam-${y}`;
}

export function buildDefaultPaliExamState(year = '2026') {
  const numYear = parseInt(String(year || '2026').replace(/[^0-9]/g, ''), 10) || 2026;
  const nextYear = numYear + 1;
  const beYear = getBuddhistEra(numYear);
  const zodiac = getKhmerZodiac(numYear);
  const sak = getKhmerSak(numYear);
  return {
    id: `admin-${getPaliExamStorageKey(numYear)}`,
    paliExamV1: true,
    year: String(numYear),
    header: {
      ministry: 'ក្រសួងធម្មការនិងសាសនា',
      department: 'មន្ទីរធម្មការនិងសាសនា',
      provinceLine: 'ខេត្តកំពង់ចាម',
      docTitle: 'បញ្ជីឈ្មោះបេក្ខសមណៈ-បេក្ខជនប្រឡងវិញ្ញាបនបត្រពុទ្ធិកបឋមសិក្សា (បាលីរង)',
      academicYearLine: `សម្រាប់ឆ្នាំសិក្សា ${toKhmerDigits(numYear)} - ${toKhmerDigits(nextYear)}`,
      districtLabel: 'ក្រុងកំពង់ចាម'
    },
    signatures: {
      approverSeenLine: 'បានឃើញ និងឯកភាព',
      approverLunarDate: `ថ្ងៃចន្ទ ៩រោច ខែភទ្របទ ឆ្នាំ${zodiac} ${sak} ព.ស.${toKhmerDigits(beYear)}`,
      approverSolarDate: `ធ្វើនៅថ្ងៃទី៥ ខែតុលា ឆ្នាំ${toKhmerDigits(numYear)}`,
      approverTitle: 'ព្រះគ្រូអនុគណក្រុងកំពង់ចាម',
      preparerLunarDate: `ថ្ងៃចន្ទ ៩រោច ខែភទ្របទ ឆ្នាំ${zodiac} ${sak} ព.ស.${toKhmerDigits(beYear)}`,
      preparerSolarDate: `ធ្វើនៅថ្ងៃទី៥ ខែតុលា ឆ្នាំ${toKhmerDigits(numYear)}`,
      preparerTitle: 'អ្នកធ្វើតារាង'
    },
    rows:
      numYear === 2026
        ? PALI_EXAM_LIST.map((r, idx) => ({
            id: `pali-${idx + 1}`,
            name: r.name,
            gender: r.gender,
            day: String(r.day || ''),
            month: r.month || '',
            year: String(r.year || ''),
            commune: r.commune || '',
            district: r.district || '',
            province: r.province || '',
            school: r.school || 'ព.ប.ក ហ៊ុន ណេង'
          }))
        : []
  };
}

export function buildPaliExamModel({
  year = '2026',
  adminReports = {},
  studentMaster = [],
  useKhmerNumerals = true,
  liveDate = null
} = {}) {
  const storageKey = getPaliExamStorageKey(year);
  const base = buildDefaultPaliExamState(year);
  const saved = adminReports && adminReports[storageKey] ? adminReports[storageKey] : null;
  const hasCustomOverride = Boolean(saved && saved.paliExamV1);

  const fmt = (val) => {
    const s = String(val ?? '').trim();
    if (!s) return '';
    const ar = toArabicDigits(s);
    return useKhmerNumerals ? toKhmerDigits(ar) : ar;
  };

  const header = { ...base.header, ...(saved?.header || {}) };
  const mergedSig = { ...base.signatures, ...(saved?.signatures || {}) };
  const isAutoLiveDate = mergedSig.autoLiveDate !== false;
  const liveToday = isAutoLiveDate
    ? getLiveTodayKhmerDates(liveDate || new Date(), { useKhmerNumerals })
    : null;
  const signatures = isAutoLiveDate
    ? {
        ...mergedSig,
        autoLiveDate: true,
        approverLunarDate: liveToday.lunarDateText,
        approverSolarDate: liveToday.solarDateMake,
        preparerLunarDate: liveToday.lunarDateText,
        preparerSolarDate: liveToday.solarDateMake
      }
    : { ...mergedSig, autoLiveDate: false };

  let rawRows = [];
  const hasLiveMaster = Array.isArray(studentMaster) && studentMaster.length > 0;

  if (hasLiveMaster) {
    // 1. Build live lookup maps from active Student Master, Year Student Profiles, Pali 2026 seed, & saved inline edits
    const activeNameToStudent = new Map();
    const activeGrade3Students = [];
    studentMaster.forEach((stu) => {
      const normGrade = normalizeStudentGrade(stu?.grade);
      const primaryKey = normalizeStudentNameKey(stu?.name);
      if (primaryKey) activeNameToStudent.set(primaryKey, { stu, normGrade });
      if (Array.isArray(stu?.aliases)) {
        stu.aliases.forEach((al) => {
          const alKey = normalizeStudentNameKey(al);
          if (alKey && !activeNameToStudent.has(alKey)) {
            activeNameToStudent.set(alKey, { stu, normGrade });
          }
        });
      }
      if (normGrade === '៣' && primaryKey) {
        activeGrade3Students.push(stu);
      }
    });

    const yearDigits = String(year || '2026').replace(/[^0-9]/g, '') || '2026';
    const profileRec = adminReports?.[`student-history-profiles-${yearDigits}`];
    const profileBuckets =
      profileRec && profileRec.studentProfilesV1
        ? [profileRec.g3 || [], profileRec.g2 || [], profileRec.g1 || [], profileRec.k || []]
        : yearDigits === '2026'
          ? [
              INITIAL_STUDENT_PROFILES_2026.g3 || [],
              INITIAL_STUDENT_PROFILES_2026.g2 || [],
              INITIAL_STUDENT_PROFILES_2026.g1 || [],
              INITIAL_STUDENT_PROFILES_2026.k || []
            ]
          : [];

    const profileByKey = new Map();
    profileBuckets.forEach((bucket) => {
      bucket.forEach((p) => {
        const k = normalizeStudentNameKey(p?.name);
        if (k && !profileByKey.has(k)) profileByKey.set(k, p);
      });
    });

    const seedByKey = new Map();
    PALI_EXAM_LIST.forEach((r) => {
      const k = normalizeStudentNameKey(r?.name);
      if (k && !seedByKey.has(k)) seedByKey.set(k, r);
    });

    const savedByKey = new Map();
    if (Array.isArray(saved?.rows)) {
      saved.rows.forEach((r) => {
        const k = normalizeStudentNameKey(r?.name);
        if (k && !savedByKey.has(k)) savedByKey.set(k, r);
      });
    }

    const excludedSet = new Set(
      (Array.isArray(saved?.excludedNameKeys) ? saved.excludedNameKeys : []).map((k) =>
        normalizeStudentNameKey(k)
      )
    );

    const resolveMetaForName = (name, aliases = [], fallbackRow = null) => {
      const keys = [normalizeStudentNameKey(name), ...aliases.map(normalizeStudentNameKey)].filter(Boolean);
      const findIn = (map) => {
        for (const k of keys) {
          if (map.has(k)) return map.get(k);
        }
        return null;
      };
      const savedHit = fallbackRow || findIn(savedByKey);
      const profileHit = findIn(profileByKey);
      const seedHit = findIn(seedByKey);
      const dobParts = profileHit ? parseProfileDobParts(profileHit.dob) : { day: '', month: '', year: '' };
      return {
        id: savedHit?.id || `pali-live-${keys[0] || Date.now()}`,
        name: savedHit?.name || name,
        gender: savedHit?.gender || profileHit?.gender || seedHit?.gender || 'បព្វជិត',
        day: String(savedHit?.day || dobParts.day || seedHit?.day || ''),
        month: savedHit?.month || dobParts.month || seedHit?.month || '',
        year: String(savedHit?.year || dobParts.year || seedHit?.year || ''),
        commune: savedHit?.commune || profileHit?.commune || seedHit?.commune || '',
        district: savedHit?.district || profileHit?.district || seedHit?.district || '',
        province: savedHit?.province || profileHit?.province || seedHit?.province || 'កំពង់ចាម',
        school: savedHit?.school || seedHit?.school || 'ព.ប.ក ហ៊ុន ណេង',
        note: savedHit?.note || seedHit?.note || '',
        ...(savedHit?.manualExtra ? { manualExtra: true } : {})
      };
    };

    const includedKeys = new Set();
    const collected = [];

    // A) All currently active Grade 3 students from Student Master (automatically added/removed in real time!)
    activeGrade3Students.forEach((stu) => {
      const k = normalizeStudentNameKey(stu.name);
      if (!k || excludedSet.has(k) || includedKeys.has(k)) return;
      includedKeys.add(k);
      collected.push(resolveMetaForName(stu.name, stu.aliases || []));
    });

    // B) Additional active students who sit Pali exam (e.g., Grade 2 monks in saved/2026 list) + explicit manualExtra
    //    Any school student deleted from Student Master is AUTOMATICALLY dropped!
    const extraCandidates = Array.isArray(saved?.rows) ? saved.rows : base.rows;
    extraCandidates.forEach((r) => {
      const k = normalizeStudentNameKey(r?.name);
      if (!k || excludedSet.has(k) || includedKeys.has(k)) return;
      const masterHit = activeNameToStudent.get(k);
      if (masterHit) {
        const canonicalKey = normalizeStudentNameKey(masterHit.stu.name);
        if (includedKeys.has(canonicalKey) || excludedSet.has(canonicalKey)) return;
        includedKeys.add(canonicalKey);
        includedKeys.add(k);
        collected.push(resolveMetaForName(masterHit.stu.name, masterHit.stu.aliases || [], r));
      } else if (r.manualExtra) {
        includedKeys.add(k);
        collected.push({ ...r });
      }
    });

    rawRows = collected.sort((a, b) => String(a?.name || '').localeCompare(String(b?.name || ''), 'km'));
  } else {
    rawRows = Array.isArray(saved?.rows) ? saved.rows : base.rows;
  }

  const rows = rawRows.map((r, idx) => ({
    ...r,
    id: r.id || `pali-${idx + 1}`,
    no: idx + 1,
    noText: fmt(idx + 1),
    dayText: fmt(r.day),
    yearText: fmt(r.year),
    note: String(r.note || '')
  }));

  const monkCount = rows.filter((r) => String(r.gender || '').includes('បព្វ')).length;
  const femaleCount = rows.filter((r) => String(r.gender || '').includes('ស្រី')).length;
  const maleCount = Math.max(0, rows.length - monkCount - femaleCount);

  return {
    storageKey,
    year: base.year,
    hasCustomOverride,
    rawSaved: saved,
    header,
    signatures,
    rows,
    counts: {
      total: rows.length,
      monk: monkCount,
      male: maleCount,
      female: femaleCount,
      totalText: fmt(rows.length),
      monkText: fmt(monkCount),
      maleText: fmt(maleCount),
      femaleText: fmt(femaleCount)
    }
  };
}
