import { INITIAL_STUDENT_PROFILES_2026 } from './studentHistoryData';
import { normalizeStudentNameKey } from './studentMaster';
import { evaluateStudentEnrollChecklist, DEFAULT_ENROLL_FEE_KHR } from './studentOnlineEnroll';
import { isValidPhotoSrc } from './photoStorageService';
import { toArabicDigits } from './khmerNumerals';

export const STATS_GRADES = [
  { id: 'k', label: 'ថ្នាក់មត្តេយ្យ', short: 'មត្តេយ្យ', nextLabel: 'ឡើងថ្នាក់ទី១' },
  { id: 'g1', label: 'ថ្នាក់ទី១', short: 'ទី១', nextLabel: 'ឡើងថ្នាក់ទី២' },
  { id: 'g2', label: 'ថ្នាក់ទី២', short: 'ទី២', nextLabel: 'ឡើងថ្នាក់ទី៣' },
  { id: 'g3', label: 'ថ្នាក់ទី៣', short: 'ទី៣', nextLabel: 'បញ្ចប់បឋម' }
];

function getStorageKeyForYear(year) {
  const clean = String(year ?? '').replace(/[^0-9]/g, '') || '2026';
  return `student-history-profiles-${clean}`;
}

function getGradesBucketForYear(yearNum, adminReports) {
  const key = getStorageKeyForYear(yearNum);
  const raw = adminReports?.[key] || null;
  if (raw && (Array.isArray(raw.k) || Array.isArray(raw.g1) || Array.isArray(raw.g2) || Array.isArray(raw.g3))) {
    return {
      hasData: true,
      buckets: {
        k: Array.isArray(raw.k) ? raw.k : [],
        g1: Array.isArray(raw.g1) ? raw.g1 : [],
        g2: Array.isArray(raw.g2) ? raw.g2 : [],
        g3: Array.isArray(raw.g3) ? raw.g3 : []
      }
    };
  }
  if (Number(yearNum) === 2026) {
    return {
      hasData: true,
      buckets: {
        k: INITIAL_STUDENT_PROFILES_2026.k || [],
        g1: INITIAL_STUDENT_PROFILES_2026.g1 || [],
        g2: INITIAL_STUDENT_PROFILES_2026.g2 || [],
        g3: INITIAL_STUDENT_PROFILES_2026.g3 || []
      }
    };
  }
  return { hasData: false, buckets: { k: [], g1: [], g2: [], g3: [] } };
}

function buildMasterAliasLookup(studentMaster = []) {
  const activeAllNames = new Set();
  const baseline2026Names = new Set();
  const aliasGroupByKey = new Map();

  (studentMaster || []).forEach((s) => {
    if (!s?.name) return;
    const keys = [normalizeStudentNameKey(s.name)];
    if (Array.isArray(s.aliases)) {
      s.aliases.forEach((al) => {
        const ak = normalizeStudentNameKey(al);
        if (ak) keys.push(ak);
      });
    }
    const cleanKeys = Array.from(new Set(keys.filter(Boolean)));
    const canonical = cleanKeys[0] || '';
    const isFreshOnlinePending =
      String(s.id || '').startsWith('std-online-') || s.placementStatus === 'pending_test';

    cleanKeys.forEach((k) => {
      activeAllNames.add(k);
      if (!isFreshOnlinePending) baseline2026Names.add(k);
      if (canonical) aliasGroupByKey.set(k, canonical);
    });
  });

  return { activeAllNames, baseline2026Names, aliasGroupByKey };
}

function getCanonicalNameKey(name, aliasGroupByKey) {
  const rawKey = normalizeStudentNameKey(name);
  if (!rawKey) return '';
  return aliasGroupByKey.get(rawKey) || rawKey;
}

function flattenYearGrades(buckets = {}) {
  const out = [];
  STATS_GRADES.forEach((g) => {
    (buckets[g.id] || []).forEach((r) => {
      if (!r || !String(r.name || '').trim()) return;
      out.push({
        ...r,
        __gradeKey: g.id,
        __gradeLabel: g.label,
        __gradeShort: g.short,
        __nextGradeLabel: g.nextLabel
      });
    });
  });
  return out;
}

function classifyMonkRole(row) {
  const rank = String(row?.monkRank || '').trim();
  const gender = String(row?.gender || '').trim();
  if (rank === 'ភិក្ខុ') return 'ភិក្ខុ';
  if (rank === 'សាមណេរ') return 'សាមណេរ';
  if (gender === 'បព្វជិត' || gender === 'សមណសិស្ស') return 'សាមណេរ';
  if (gender === 'ស្រី') return 'គ្រហស្ថ (ស្រី)';
  return 'គ្រហស្ថ (ប្រុស)';
}

function parseNumericAge(row) {
  const raw = parseInt(toArabicDigits(String(row?.age || '')).replace(/[^0-9]/g, ''), 10);
  if (raw >= 5 && raw <= 60) return raw;
  const dobStr = toArabicDigits(String(row?.dob || ''));
  const m = dobStr.match(/(19\d{2}|20\d{2})/);
  if (m) {
    const yr = parseInt(m[1], 10);
    const est = new Date().getFullYear() - yr;
    if (est >= 5 && est <= 60) return est;
  }
  return null;
}

function countSortedTop(items, extractor, emptyLabel = 'មិនទាន់បញ្ជាក់', limit = 12) {
  const map = new Map();
  items.forEach((item) => {
    const raw = String(extractor(item) || '').trim();
    const label = raw || emptyLabel;
    map.set(label, (map.get(label) || 0) + 1);
  });
  return Array.from(map.entries())
    .map(([label, count]) => ({
      label,
      count,
      isEmpty: label === emptyLabel
    }))
    .sort((a, b) => {
      if (a.isEmpty !== b.isEmpty) return a.isEmpty ? 1 : -1;
      if (b.count !== a.count) return b.count - a.count;
      return a.label.localeCompare(b.label, 'km');
    })
    .slice(0, limit);
}

/**
 * Pure Cross-Year School Overall Analytics Engine (ស្ថិតិរួមសមណសិស្ស)
 * Compares `activeYear` against `prevYear` (`activeYear - 1`) + `studentMaster`.
 */
export function buildStudentOverallStats({
  activeYear,
  gradesData,
  adminReports = {},
  studentMaster = []
}) {
  const yNum = parseInt(String(activeYear || '2026'), 10) || 2026;
  const prevYear = yNum - 1;
  const { activeAllNames, baseline2026Names, aliasGroupByKey } = buildMasterAliasLookup(studentMaster);

  const currentFlatRaw = flattenYearGrades(gradesData);
  const prevSource = getGradesBucketForYear(prevYear, adminReports);
  const prevFlatRaw = prevSource.hasData ? flattenYearGrades(prevSource.buckets) : [];
  const hasPrevYearComparison = prevFlatRaw.length > 0;

  // Build quick lookup of Current Year students (by studentId and canonical normalized name)
  const currentById = new Map();
  const currentByName = new Map();
  const currentStudents = currentFlatRaw.map((r) => {
    const checklist = evaluateStudentEnrollChecklist(r);
    const sid = String(r.studentId || '').trim();
    const nameKey = getCanonicalNameKey(r.name, aliasGroupByKey);
    const isRemovedInCurrentYear = Boolean(
      r.removedFromActive ||
        (yNum === 2026 && activeAllNames.size > 0 && nameKey && !activeAllNames.has(normalizeStudentNameKey(r.name)))
    );
    const enriched = {
      ...r,
      __checklist: checklist,
      __sid: sid,
      __nameKey: nameKey,
      __monkRole: classifyMonkRole(r),
      __ageNum: parseNumericAge(r),
      __hasPhoto4x6: isValidPhotoSrc(r.photoUrl),
      __hasEnrollFormPhoto: isValidPhotoSrc(r.enrollFormPhotoUrl),
      __hasBirthCertPhoto: isValidPhotoSrc(r.birthCertPhotoUrl),
      __isRemovedCurrent: isRemovedInCurrentYear,
      __returnedAfterRemoval: false,
      __prevGradeShort: ''
    };
    if (sid) currentById.set(sid, enriched);
    if (nameKey) currentByName.set(nameKey, enriched);
    return enriched;
  });

  // Evaluate Previous Year students -> detect:
  // 1) Active previous year students who HAVE re-enrolled vs NOT YET re-enrolled (excluding Grade 3 graduates)
  // 2) Graduated Grade 3 students from previous year
  // 3) Previously removed/dropped students -> who RETURNED this year vs STILL DROPPED
  const notYetEnrolledList = [];
  const graduatedPrevList = [];
  const prevReEnrolledList = [];
  const prevRemovedReturnedList = [];
  const prevRemovedStillOutList = [];
  const prevActiveByGrade = { k: 0, g1: 0, g2: 0, g3: 0 };
  const prevTotalByGrade = { k: 0, g1: 0, g2: 0, g3: 0 };
  const prevRemovedByGrade = { k: 0, g1: 0, g2: 0, g3: 0 };
  const notYetByGrade = { k: 0, g1: 0, g2: 0, g3: 0 };

  if (hasPrevYearComparison) {
    prevFlatRaw.forEach((pr) => {
      const sid = String(pr.studentId || '').trim();
      const rawKey = normalizeStudentNameKey(pr.name);
      const nameKey = getCanonicalNameKey(pr.name, aliasGroupByKey);
      const gKey = pr.__gradeKey;
      prevTotalByGrade[gKey] = (prevTotalByGrade[gKey] || 0) + 1;

      const wasRemovedPrev = Boolean(
        pr.removedFromActive ||
          (prevYear === 2026 && baseline2026Names.size > 0 && rawKey && !baseline2026Names.has(rawKey))
      );

      const matchedCurrent = (sid && currentById.get(sid)) || (nameKey && currentByName.get(nameKey)) || null;

      if (wasRemovedPrev) {
        prevRemovedByGrade[gKey] = (prevRemovedByGrade[gKey] || 0) + 1;
        if (matchedCurrent) {
          matchedCurrent.__returnedAfterRemoval = true;
          matchedCurrent.__prevGradeShort = pr.__gradeShort;
          prevRemovedReturnedList.push({
            ...matchedCurrent,
            __prevGradeKey: gKey,
            __prevGradeLabel: pr.__gradeLabel,
            __prevGradeShort: pr.__gradeShort,
            __currentGradeLabel: matchedCurrent.__gradeLabel,
            __trackTag: 'ត្រឡប់មកចុះឈ្មោះវិញ'
          });
        } else {
          prevRemovedStillOutList.push({
            ...pr,
            __prevGradeKey: gKey,
            __prevGradeLabel: pr.__gradeLabel,
            __prevGradeShort: pr.__gradeShort,
            __trackTag: 'ធ្លាប់លុបឈ្មោះ (មិនទាន់ត្រឡប់)'
          });
        }
        return;
      }

      prevActiveByGrade[gKey] = (prevActiveByGrade[gKey] || 0) + 1;

      if (matchedCurrent) {
        matchedCurrent.__prevGradeShort = pr.__gradeShort;
        prevReEnrolledList.push({
          ...matchedCurrent,
          __prevGradeKey: gKey,
          __prevGradeLabel: pr.__gradeLabel,
          __prevGradeShort: pr.__gradeShort,
          __trackTag: 'បន្តការសិក្សា'
        });
      } else if (gKey === 'g3') {
        graduatedPrevList.push({
          ...pr,
          __prevGradeKey: gKey,
          __prevGradeLabel: pr.__gradeLabel,
          __prevGradeShort: pr.__gradeShort,
          __trackTag: 'បញ្ចប់ថ្នាក់ទី៣'
        });
      } else {
        notYetByGrade[gKey] = (notYetByGrade[gKey] || 0) + 1;
        notYetEnrolledList.push({
          ...pr,
          __prevGradeKey: gKey,
          __prevGradeLabel: pr.__gradeLabel,
          __prevGradeShort: pr.__gradeShort,
          __expectedNextGrade: pr.__nextGradeLabel,
          __trackTag: 'មិនទាន់មកចុះឈ្មោះ'
        });
      }
    });
  }

  // Current year categorized student buckets
  const activeCurrentList = currentStudents.filter((s) => !s.__isRemovedCurrent);
  const removedCurrentList = currentStudents.filter((s) => s.__isRemovedCurrent);
  const newStudentsList = currentStudents.filter((s) => s.status === 'ថ្មី');
  const oldStudentsList = currentStudents.filter((s) => s.status === 'ចាស់');
  const paidList = currentStudents.filter((s) => s.__checklist.paidDone);
  const unpaidList = currentStudents.filter((s) => !s.__checklist.paidDone);
  const completeAll3List = currentStudents.filter((s) => s.__checklist.allDone);
  const missingPersonalList = currentStudents.filter((s) => !s.__checklist.personalDone);
  const missingGuardianList = currentStudents.filter((s) => !s.__checklist.guardianDone);
  const missingPhoto4x6List = currentStudents.filter((s) => !s.__hasPhoto4x6);
  const missingEnrollFormList = currentStudents.filter((s) => !s.__hasEnrollFormPhoto);
  const missingBirthCertList = currentStudents.filter((s) => !s.__hasBirthCertPhoto);
  const pendingIdList = activeCurrentList.filter((s) => !s.__sid);
  const onlineEnrolledList = currentStudents.filter(
    (s) => s.submittedVia === 'online' || s.reEnrolledOnlineYear === String(yNum)
  );

  const totalCollectedKhr = paidList.reduce(
    (sum, s) => sum + (Number(s.enrollFeeAmount) > 0 ? Number(s.enrollFeeAmount) : DEFAULT_ENROLL_FEE_KHR),
    0
  );

  // Per-grade comparison table (មត្តេយ្យ, ទី១, ទី២, ទី៣)
  const gradeBreakdown = STATS_GRADES.map((g) => {
    const gStudents = currentStudents.filter((s) => s.__gradeKey === g.id);
    const gNew = gStudents.filter((s) => s.status === 'ថ្មី').length;
    const gOld = gStudents.filter((s) => s.status === 'ចាស់').length;
    const gRemovedCur = gStudents.filter((s) => s.__isRemovedCurrent).length;
    const gActiveCur = gStudents.length - gRemovedCur;
    const gPaid = gStudents.filter((s) => s.__checklist.paidDone).length;
    const gUnpaid = gStudents.length - gPaid;
    const gMissingDocs = gStudents.filter(
      (s) => !s.__checklist.guardianDone || !s.__hasPhoto4x6 || !s.__hasEnrollFormPhoto || !s.__hasBirthCertPhoto
    ).length;
    const gPendingId = gStudents.filter((s) => !s.__isRemovedCurrent && !s.__sid).length;
    const prevActive = prevActiveByGrade[g.id] || 0;
    const prevTotal = prevTotalByGrade[g.id] || 0;
    const diffVsPrevActive = hasPrevYearComparison ? gActiveCur - prevActive : null;
    return {
      gradeKey: g.id,
      label: g.label,
      short: g.short,
      prevTotal,
      prevActive,
      prevRemoved: prevRemovedByGrade[g.id] || 0,
      notYetFromPrev: notYetByGrade[g.id] || 0,
      currentTotal: gStudents.length,
      currentActive: gActiveCur,
      currentRemoved: gRemovedCur,
      newCount: gNew,
      oldCount: gOld,
      diffVsPrevActive,
      paidCount: gPaid,
      unpaidCount: gUnpaid,
      missingDocsCount: gMissingDocs,
      pendingIdCount: gPendingId
    };
  });

  const prevTotalAll = prevFlatRaw.length;
  const prevActiveAll = Object.values(prevActiveByGrade).reduce((a, b) => a + b, 0);
  const prevRemovedAll = Object.values(prevRemovedByGrade).reduce((a, b) => a + b, 0);
  const prevEligibleContinue = prevActiveAll - graduatedPrevList.length;

  // Demographics: Province, Temple, Monk Role, Age Brackets
  const byProvince = countSortedTop(currentStudents, (s) => s.province, 'មិនទាន់បញ្ជាក់ខេត្ត', 10);
  const byTemple = countSortedTop(currentStudents, (s) => s.templeName || s.studyPlace, 'មិនទាន់បញ្ជាក់វត្ត', 10);
  const byMonkRole = countSortedTop(currentStudents, (s) => s.__monkRole, 'ផ្សេងៗ', 6);

  const ageBucketsDef = [
    { id: 'under12', label: 'ក្រោម ១២ ឆ្នាំ', test: (a) => a < 12 },
    { id: '12_14', label: '១២ – ១៤ ឆ្នាំ', test: (a) => a >= 12 && a <= 14 },
    { id: '15_17', label: '១៥ – ១៧ ឆ្នាំ', test: (a) => a >= 15 && a <= 17 },
    { id: '18plus', label: '១៨ ឆ្នាំឡើង', test: (a) => a >= 18 }
  ];
  const byAge = ageBucketsDef.map((b) => ({
    ...b,
    count: currentStudents.filter((s) => s.__ageNum !== null && b.test(s.__ageNum)).length
  }));
  const unknownAgeCount = currentStudents.filter((s) => s.__ageNum === null).length;
  if (unknownAgeCount > 0) {
    byAge.push({ id: 'unknown', label: 'មិនទាន់មានអាយុ', count: unknownAgeCount });
  }

  return {
    year: yNum,
    prevYear,
    hasPrevYearComparison,
    totals: {
      currentTotal: currentStudents.length,
      currentActive: activeCurrentList.length,
      currentRemoved: removedCurrentList.length,
      newCount: newStudentsList.length,
      oldCount: oldStudentsList.length,
      paidCount: paidList.length,
      unpaidCount: unpaidList.length,
      totalCollectedKhr,
      completeAll3Count: completeAll3List.length,
      missingPersonalCount: missingPersonalList.length,
      missingGuardianCount: missingGuardianList.length,
      missingPhoto4x6Count: missingPhoto4x6List.length,
      missingEnrollFormCount: missingEnrollFormList.length,
      missingBirthCertCount: missingBirthCertList.length,
      pendingIdCount: pendingIdList.length,
      onlineEnrolledCount: onlineEnrolledList.length,
      prevTotalAll,
      prevActiveAll,
      prevRemovedAll,
      prevEligibleContinue,
      prevReEnrolledCount: prevReEnrolledList.length,
      notYetEnrolledCount: notYetEnrolledList.length,
      graduatedPrevCount: graduatedPrevList.length,
      prevRemovedReturnedCount: prevRemovedReturnedList.length,
      prevRemovedStillOutCount: prevRemovedStillOutList.length,
      diffVsPrevActive: hasPrevYearComparison ? activeCurrentList.length - prevActiveAll : null
    },
    lists: {
      all: currentStudents,
      newStudents: newStudentsList,
      oldStudents: oldStudentsList,
      notYetEnrolled: notYetEnrolledList,
      prevRemovedReturned: prevRemovedReturnedList,
      prevRemovedStillOut: prevRemovedStillOutList,
      removedCurrent: removedCurrentList,
      graduatedPrev: graduatedPrevList,
      unpaid: unpaidList,
      paid: paidList,
      pendingId: pendingIdList,
      missingGuardian: missingGuardianList,
      missingPhotos: currentStudents.filter((s) => !s.__hasPhoto4x6 || !s.__hasEnrollFormPhoto || !s.__hasBirthCertPhoto)
    },
    gradeBreakdown,
    demographics: {
      byProvince,
      byTemple,
      byMonkRole,
      byAge
    }
  };
}
