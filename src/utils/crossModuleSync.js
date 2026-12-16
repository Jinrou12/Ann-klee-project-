// Central Cross-Module Live Data Sync Helpers (Shared across PC & Mobile /pm)
// Pure, read-only extractors & safe Finance link builders that never overwrite locked historical months
// or user manual overrides.
import { toKhmerDigits, toArabicDigits, parseKhmerNumber } from './khmerNumerals.js';
import { isBlankOrDotPlaceholder } from './fillableFieldHelpers.js';
import { KHMER_SOLAR_MONTHS } from './khmerCalendar.js';
import { buildAwardFinanceModel } from './awardCeremonyBuilder.js';
import { buildExamApplicationModel, getExamApplicationStorageKey } from './examApplicationBuilder.js';
import { buildPaliExamModel, getPaliExamStorageKey } from './paliExamData.js';
import {
  buildHourlyTeacherModel,
  getHourlyTeacherStorageKey,
  INITIAL_HOURLY_TEACHERS_2026_06
} from './hourlyTeacherAnalytics.js';
import {
  INITIAL_SCHOOL_INVENTORY_2026,
  INITIAL_PRIMARY_STATS_2026
} from './schoolAdminData.js';

function cleanYear(year = '2026') {
  return String(year || '2026').replace(/[^0-9]/g, '') || '2026';
}

function normalizeNameKey(name = '') {
  return String(name || '')
    .replace(/[\u200B\u00A0]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * 1. Extract live Hourly Teacher monthly expense & hours from `hourly-teacher-YYYY-MM`
 *    (used as fallback by Ministry Report when Finance has no hourly row for that month,
 *     and by `recomputeLinkedFinance` ONLY when explicitly marked `syncedToFinance: true`).
 */
export function extractHourlyTeacherMonthSync(monthKey = '2026-06', adminReports = {}) {
  const storageKey = getHourlyTeacherStorageKey(monthKey);
  const rawSaved = adminReports?.[storageKey] || null;
  const model = buildHourlyTeacherModel({ monthKey, adminReports, useKhmerNumerals: true });
  const activeTeacherCount = (model.rows || []).filter((r) => (Number(r.hours) || 0) > 0).length;
  return {
    monthKey,
    storageKey,
    hasSavedRecord: Boolean(rawSaved && typeof rawSaved === 'object'),
    syncedToFinance: Boolean(rawSaved?.syncedToFinance),
    totalHours: model.totalHours || 0,
    totalAmount: model.totalAmount || 0,
    defaultRate: model.defaultRate || 4000,
    activeTeacherCount: activeTeacherCount || (model.rows || []).length || 6
  };
}

/**
 * 2. Extract live Exam Application candidate counts (បាលីរង + ធម្មវិន័យ ត្រី-ទោ-ឯក)
 *    & optional school-linked exam fee totals for a given academic year.
 */
export function extractExamSyncForYear({ year = '2026', adminReports = {}, studentMaster = [] } = {}) {
  const y = cleanYear(year);
  const examKey = getExamApplicationStorageKey(y);
  const paliKey = getPaliExamStorageKey(y);
  const rawExam = adminReports?.[examKey] || null;
  const rawPali = adminReports?.[paliKey] || null;

  const paliModel = buildPaliExamModel({ year: y, adminReports, studentMaster, useKhmerNumerals: true });
  const paliTotal = paliModel?.counts?.total ?? paliModel?.rows?.length ?? 0;
  const examModel = buildExamApplicationModel({
    year: y,
    adminReports,
    useKhmerNumerals: true,
    livePaliCount: paliTotal
  });

  const triCount = examModel?.classes?.tri?.counts?.total ?? examModel?.classes?.tri?.rows?.length ?? 0;
  const thoCount = examModel?.classes?.tho?.counts?.total ?? examModel?.classes?.tho?.rows?.length ?? 0;
  const ekCount = examModel?.classes?.ek?.counts?.total ?? examModel?.classes?.ek?.rows?.length ?? 0;
  const dhammaTotal = triCount + thoCount + ekCount;

  const feeGrandTotal = Number(examModel?.feeIncome?.grandTotal?.totalAmount) || 0;
  const feeSyncedToSchool = Boolean(rawExam?.syncFeeToSchoolFinance);
  const feeTargetMonthKey =
    typeof rawExam?.syncFeeMonthKey === 'string' && /^\d{4}-\d{2}$/.test(rawExam.syncFeeMonthKey)
      ? rawExam.syncFeeMonthKey
      : `${y}-10`;

  return {
    year: y,
    hasSavedExam: Boolean(rawExam),
    hasSavedPali: Boolean(rawPali),
    paliTotal,
    triCount,
    thoCount,
    ekCount,
    dhammaTotal,
    feeGrandTotal,
    feeSyncedToSchool,
    feeTargetMonthKey
  };
}

/**
 * 3. Extract live Award Ceremony Finance totals (`award-finance-YYYY`) for the Ministry Annual Report.
 *    (Zero double-counting: `ministryReportBuilder.js` already excludes `award_income` / `award_expense`
 *     auto-channel rows from office supplies tables.)
 */
export function extractAwardCeremonySyncForYear({ year = '2026', adminReports = {} } = {}) {
  const y = cleanYear(year);
  const awardModel = buildAwardFinanceModel({ year: y, adminReports, useKhmerNumerals: true });
  const cashIncomeRows = (awardModel.incomeRows || []).filter((r) => !r.isInKind && (Number(r.amount) || 0) > 0);

  let income1Khr = 0; // ចំណូលពីការចែកបណ្ណសរសើរ (សប្បុរសជនចូលរួមក្នុងកម្មវិធី)
  let income2Khr = 0; // ចំណូលពីវត្ត (វត្តឧបត្ថម្ភ / ព្រះគ្រូចៅអធិការវត្ត)
  cashIncomeRows.forEach((row) => {
    if (String(row.currency || 'KHR').toUpperCase() === 'USD') return;
    const amt = Number(row.amount) || 0;
    const donor = String(row.donor || '');
    const isWatSupport = row.includeInSchoolIncome === false || /វត្តឧបត្ថម្ភ|ពីវត្ត/.test(donor);
    if (isWatSupport) {
      income2Khr += amt;
    } else {
      income1Khr += amt;
    }
  });

  const totalExpenseKhr = Number(awardModel?.expenseTotals?.KHR) || 0;

  return {
    year: y,
    income1Khr,
    income2Khr,
    totalIncomeKhr: income1Khr + income2Khr,
    totalExpenseKhr
  };
}

/**
 * 4. Extract live Computer inventory counts (total, working, broken) from
 *    `school-classroom-admin-YYYY` (`schoolInventory` + `classInventories`).
 */
export function extractComputerStatsFromInventory({ year = '2026', adminReports = {}, useKhmerNumerals = true } = {}) {
  const y = cleanYear(year);
  const storageKey = `school-classroom-admin-${y}`;
  const rawSaved = adminReports?.[storageKey] || null;
  const schoolItems = Array.isArray(rawSaved?.schoolInventory)
    ? rawSaved.schoolInventory
    : y === '2026'
      ? INITIAL_SCHOOL_INVENTORY_2026
      : [];

  const COMPUTER_RE = /កុំព្យ[ូួ]ទ័រ|computer|laptop|desktop|pc\b/i;
  const BROKEN_RE = /ខូច|ប្រើមិនបាន|មិនអាចប្រើ|ឈប់ប្រើ|broken/i;

  let total = 0;
  let working = 0;
  let broken = 0;

  schoolItems.forEach((item) => {
    if (!item || typeof item !== 'object') return;
    const desc = String(item.description || '');
    const assetCode = String(item.assetCode || '');
    if (!COMPUTER_RE.test(desc) && !COMPUTER_RE.test(assetCode)) return;
    // Exclude non-computer accessories located in the computer room (desks, chairs, printers, fans)
    if (/តុ|កៅអី|ព្រីន|អំពូល|កង្ហារ|ទូ/.test(desc) && !/កុំព្យ[ូួ]ទ័រលើកតុ|កុំព្យ[ូួ]ទ័រ/.test(desc)) return;

    const qtyNum = Math.max(1, Math.round(parseKhmerNumber(item.quantity) || 1));
    const cond = String(item.condition || '');
    total += qtyNum;
    if (BROKEN_RE.test(cond)) {
      broken += qtyNum;
    } else {
      working += qtyNum;
    }
  });

  const fmt = (n) => (useKhmerNumerals !== false ? toKhmerDigits(n) : String(n));
  const countText = total > 0 ? `${fmt(total)}គ្រឿង` : '';
  const noteText =
    total <= 0
      ? ''
      : broken > 0
        ? `ប្រើប្រាស់បាន${fmt(working)}គ្រឿង ខូច${fmt(broken)}គ្រឿង`
        : `ប្រើប្រាស់បានទាំង${fmt(working)}គ្រឿង`;

  return {
    total,
    working,
    broken,
    countText,
    noteText
  };
}

/**
 * Helper: detect if a Khmer solar/lunar date string belongs to a given `monthKey` (`YYYY-MM`).
 */
function doesDateTextMatchMonth(dateText = '', monthKey = '2026-07') {
  const [yStr, mStr] = String(monthKey || '').split('-');
  const mIdx = parseInt(mStr, 10) - 1;
  if (!yStr || mIdx < 0 || mIdx > 11) return false;
  const raw = String(dateText || '');
  if (!raw.trim()) return false;
  const arabic = toArabicDigits(raw);

  // Match explicit dd/mm/yyyy or dd-mm-yyyy or yyyy-mm
  const dmy = arabic.match(/(\d{1,2})\s*[/\-.]\s*(\d{1,2})\s*[/\-.]\s*(\d{4})/);
  if (dmy) {
    return dmy[3] === yStr && String(parseInt(dmy[2], 10)).padStart(2, '0') === mStr;
  }

  // Match Khmer solar month name + year (e.g. "ខែវិច្ឆិកា ឆ្នាំ២០២៦")
  const monthKh = KHMER_SOLAR_MONTHS[mIdx];
  if (monthKh && raw.includes(monthKh)) {
    const hasAnyYear = /\b20\d{2}\b/.test(arabic);
    if (!hasAnyYear || arabic.includes(yStr)) return true;
  }
  return false;
}

/**
 * 6, 7, 8. Extract monthly administrative activity counts from:
 *   - Meeting Minutes (`meeting-minutes-YYYY-MM`) -> `schoolMinutes`
 *   - Notice / Invitation (`notice-invitation-YYYY`) -> `outgoingLetters`
 *   - Teacher HR Leaves (`teacher-hr-leave-YYYY`) -> `teacherLeaveCount`
 */
export function extractMonthlyAdminDocSyncCounts(monthKey = '2026-07', adminReports = {}) {
  const [yStr] = String(monthKey || '2026-07').split('-');
  const y = cleanYear(yStr);

  // 6. Meeting Minutes saved for this month
  const meetingKey = `meeting-minutes-${monthKey}`;
  const rawMeeting = adminReports?.[meetingKey];
  const hasSavedMeeting = Boolean(
    rawMeeting && typeof rawMeeting === 'object' && (rawMeeting.meetingMinutesV1 || rawMeeting.minutes || Array.isArray(rawMeeting.attendees))
  );
  const meetingMinutesCount = hasSavedMeeting ? 1 : 0;

  // 8. Notice & Invitation items issued in this month (only from user-saved annual collection)
  const noticeKey = `notice-invitation-${y}`;
  const rawNoticeState = adminReports?.[noticeKey];
  let noticesInvitationsCount = 0;
  if (rawNoticeState && typeof rawNoticeState === 'object') {
    const allDocs = [
      ...(Array.isArray(rawNoticeState.notices) ? rawNoticeState.notices : []),
      ...(Array.isArray(rawNoticeState.invitations) ? rawNoticeState.invitations : [])
    ];
    allDocs.forEach((doc) => {
      if (!doc) return;
      if (doesDateTextMatchMonth(doc.solarDate || doc.date || doc.body || '', monthKey)) {
        noticesInvitationsCount += 1;
      }
    });
  }

  // 7. Teacher HR Leaves saved for this month (only non-empty teacher leaves)
  const hrKey = `teacher-hr-leave-${y}`;
  const rawHrState = adminReports?.[hrKey];
  let teacherLeaveCount = 0;
  if (rawHrState && Array.isArray(rawHrState.teacherLeaves)) {
    rawHrState.teacherLeaves.forEach((lv) => {
      if (!lv || !String(lv.teacherName || '').trim()) return;
      if (
        doesDateTextMatchMonth(lv.fromDate || '', monthKey) ||
        doesDateTextMatchMonth(lv.solarDate || '', monthKey)
      ) {
        teacherLeaveCount += 1;
      }
    });
  }

  return {
    monthKey,
    meetingMinutesCount,
    noticesInvitationsCount,
    teacherLeaveCount
  };
}

/**
 * Shared Teacher & Staff Roster across the entire school
 * Merges: Primary Stats managementStaff + Hourly Teachers + Teacher HR records
 * Used as 1-click quick-pick in Meeting Minutes & Teacher HR/Leave views.
 */
export function buildSharedTeacherRoster({ year = '2026', monthKey = '', adminReports = {} } = {}) {
  const y = cleanYear(year || String(monthKey || '2026').split('-')[0]);
  const byName = new Map();

  const upsert = (entry) => {
    const name = normalizeNameKey(entry?.name);
    if (!name || isBlankOrDotPlaceholder(name)) return;
    if (!byName.has(name)) {
      byName.set(name, {
        name,
        gender: String(entry?.gender || '').trim(),
        role: String(entry?.role || 'គ្រូបង្រៀន').trim(),
        phone: String(entry?.phone || '').trim(),
        source: entry?.source || 'staff'
      });
    } else {
      const cur = byName.get(name);
      if (!cur.gender && entry?.gender) cur.gender = String(entry.gender).trim();
      if ((!cur.role || cur.role === 'គ្រូបង្រៀន') && entry?.role) cur.role = String(entry.role).trim();
      if (!cur.phone && entry?.phone) cur.phone = String(entry.phone).trim();
    }
  };

  // 1. School Admin management & teaching staff (saved or 2026 default)
  const schoolAdminState = adminReports?.[`school-classroom-admin-${y}`];
  const staffList = Array.isArray(schoolAdminState?.stats?.managementStaff)
    ? schoolAdminState.stats.managementStaff
    : INITIAL_PRIMARY_STATS_2026.managementStaff || [];
  staffList.forEach((st) =>
    upsert({ name: st.name, gender: st.gender, role: st.role || 'គ្រូបង្រៀន', phone: st.phone || '', source: 'staff' })
  );

  // 2. Hourly teachers (current month + all saved hourly months for this year + 2026 defaults)
  INITIAL_HOURLY_TEACHERS_2026_06.forEach((t) =>
    upsert({ name: t.name, role: 'គ្រូស្ម័គ្រចិត្ត (ប្រាក់ម៉ោង)', source: 'hourly' })
  );
  Object.keys(adminReports || {}).forEach((k) => {
    if (!k.startsWith(`hourly-teacher-${y}-`)) return;
    const saved = adminReports[k];
    if (saved && Array.isArray(saved.rows)) {
      saved.rows.forEach((r) =>
        upsert({ name: r.name, role: 'គ្រូស្ម័គ្រចិត្ត (ប្រាក់ម៉ោង)', source: 'hourly' })
      );
    }
  });

  // 3. Teacher HR applications, certificates & leave records
  const hrState = adminReports?.[`teacher-hr-leave-${y}`];
  if (hrState && typeof hrState === 'object') {
    (hrState.certificates || []).forEach((c) =>
      upsert({ name: c.nameKh, gender: c.gender, role: c.position || 'គ្រូបង្រៀន', source: 'hr' })
    );
    (hrState.applications || []).forEach((a) =>
      upsert({ name: a.nameKh, gender: a.gender, role: 'បេក្ខជនគ្រូបង្រៀន', phone: a.phone, source: 'hr' })
    );
    (hrState.teacherLeaves || []).forEach((lv) =>
      upsert({ name: lv.teacherName, gender: lv.gender, role: lv.position || 'គ្រូបង្រៀន', phone: lv.phone, source: 'hr' })
    );
  }

  return Array.from(byName.values());
}
