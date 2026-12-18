// Online Student Enrollment Engine (Both សិស្សថ្មី & សិស្សចាស់ — `/enroll/2026` -> `/enroll/2027`)
// Strictly isolated rows in `app_state` (`student_enroll_config_*`, `student_enroll_directory_*`, `student_enroll_sub_*`)
// NEVER queries or writes `id='current'` directly from the public link!
import { supabase } from './supabaseClient';
import { toKhmerDigits, toArabicDigits } from './khmerNumerals';
import { getLiveTodayKhmerDates } from './khmerCalendar';
import { DEFAULT_TELEGRAM_CONFIG, DEFAULT_SUBSCRIBERS, cleanBotToken } from './telegramService';
import { isValidPhotoSrc } from './photoStorageService';

export const DEFAULT_ENROLL_FEE_KHR = 40000;

/**
 * Single Source of Truth 3-Checkbox Evaluator for every Student Enrollment Record:
 *   Box 1 (`personalDone`):  ប្រវត្តិរូបផ្ទាល់ខ្លួន (name + 4x6 profile photo + dob + birthplace)
 *   Box 2 (`guardianDone`):  ព័ត៌មានអាណាព្យាបាល
 *                            - If guardian is ចៅអធិការ: only requires abbot name + abbot phone!
 *                            - Otherwise: requires parent name + parent phone (+ abbot phone for monk students)
 *   Box 3 (`paidDone`):      បង់លុយ (ticked by school Admin -> synced live to Cloud & `/enroll` link)
 */
export function evaluateStudentEnrollChecklist(row = {}) {
  const hasName = Boolean(String(row?.name || '').trim());
  const hasDob = Boolean(String(row?.dob || '').trim());
  const hasBirthplace = Boolean(
    String(row?.village || '').trim() ||
      String(row?.commune || '').trim() ||
      String(row?.district || '').trim() ||
      String(row?.province || '').trim()
  );
  const hasProfilePhoto = isValidPhotoSrc(row?.photoUrl);

  const personalMissingItems = [];
  if (!hasName) personalMissingItems.push({ key: 'name', label: 'ឈ្មោះ', shortLabel: 'ឈ្មោះ' });
  if (!hasProfilePhoto) personalMissingItems.push({ key: 'photo', label: 'រូប ៤×៦', shortLabel: 'រូប' });
  if (!hasDob) personalMissingItems.push({ key: 'dob', label: 'ថ្ងៃខែឆ្នាំកំណើត', shortLabel: 'ថ្ងៃកើត' });
  if (!hasBirthplace) personalMissingItems.push({ key: 'birthplace', label: 'ទីកន្លែងកំណើត', shortLabel: 'ទីកើត' });

  const personalMissing = personalMissingItems.map((it) => it.label);
  const personalMissingKeys = personalMissingItems.map((it) => it.key);
  const personalDone = personalMissingItems.length === 0;

  const hasParentsName = Boolean(
    String(row?.fatherName || '').trim() || String(row?.motherName || '').trim()
  );
  const hasAbbotName = Boolean(String(row?.abbotName || '').trim());
  const isAbbotGuardian = row?.guardianType === 'abbot' || (hasAbbotName && !hasParentsName);
  const isLayStudent =
    row?.gender === 'ប្រុស' ||
    row?.gender === 'ស្រី' ||
    row?.gender === 'គ្រហស្ថ' ||
    row?.studentRole === 'សិស្ស';

  const p1 = String(row?.guardianPhone || '').trim();
  const o1 =
    row?.guardianPhoneOwner === 'abbot'
      ? 'abbot'
      : row?.guardianPhoneOwner === 'parents'
        ? 'parents'
        : isAbbotGuardian
          ? 'abbot'
          : 'parents';
  const p2 = String(row?.secondaryPhone || '').trim();
  const o2 =
    row?.secondaryPhoneOwner === 'abbot'
      ? 'abbot'
      : row?.secondaryPhoneOwner === 'parents'
        ? 'parents'
        : o1 === 'abbot'
          ? 'parents'
          : 'abbot';
  const p3 = String(row?.thirdPhone || '').trim();
  const o3 = row?.thirdPhoneOwner === 'parents' ? 'parents' : 'abbot';

  const hasParentPhone = Boolean((p1 && o1 === 'parents') || (p2 && o2 === 'parents') || (p3 && o3 === 'parents'));
  const hasAbbotPhone = Boolean((p1 && o1 === 'abbot') || (p2 && o2 === 'abbot') || (p3 && o3 === 'abbot'));

  const guardianMissingItems = [];
  if (isAbbotGuardian) {
    // Abbot-only guardian: only require abbot name + abbot phone (never demand parents)
    if (!hasAbbotName) {
      guardianMissingItems.push({ key: 'guardian_name', label: 'ឈ្មោះចៅអធិការ', shortLabel: 'ឈ្មោះចៅអធិការ' });
    }
    if (!hasAbbotPhone) {
      guardianMissingItems.push({ key: 'abbot_phone', label: 'លេខចៅអធិការ', shortLabel: 'លេខចៅអធិការ' });
    }
  } else {
    if (!hasParentsName) {
      guardianMissingItems.push({
        key: 'guardian_name',
        label: isLayStudent ? 'ឈ្មោះម៉ែឪ' : 'ឈ្មោះម៉ែឪ/ចៅអធិការ',
        shortLabel: 'ឈ្មោះ'
      });
    }
    if (!hasParentPhone) {
      guardianMissingItems.push({ key: 'parent_phone', label: 'លេខទូរស័ព្ទម៉ែឪ', shortLabel: 'លេខម៉ែឪ' });
    }
    if (!isLayStudent && !hasAbbotPhone) {
      guardianMissingItems.push({ key: 'abbot_phone', label: 'លេខចៅអធិការ', shortLabel: 'លេខចៅអធិការ' });
    }
  }

  const guardianMissing = guardianMissingItems.map((it) => it.label);
  const guardianMissingKeys = guardianMissingItems.map((it) => it.key);
  const guardianDone = guardianMissingItems.length === 0;

  const paidDone = Boolean(row?.enrollFeePaid);
  const allDone = personalDone && guardianDone && paidDone;

  return {
    personalDone,
    guardianDone,
    paidDone,
    allDone,
    hasProfilePhoto,
    isAbbotGuardian,
    personalMissing,
    personalMissingKeys,
    personalMissingItems,
    guardianMissing,
    guardianMissingKeys,
    guardianMissingItems
  };
}

export const STUDENT_ENROLL_CONFIG_PREFIX = 'student_enroll_config_';
export const STUDENT_ENROLL_DIRECTORY_PREFIX = 'student_enroll_directory_';
export const STUDENT_ENROLL_SUB_PREFIX = 'student_enroll_sub_';

const LOCAL_ENROLL_CFG_PREFIX = 'ann_klee_student_enroll_cfg_v1_';
const LOCAL_ENROLL_DIR_PREFIX = 'ann_klee_student_enroll_dir_v1_';
const LOCAL_ENROLL_SUBS_KEY = 'ann_klee_student_enroll_subs_v1';
const LOCAL_ENROLL_DEVICE_ID_KEY = 'ann_klee_enroll_device_id_v1';
const LOCAL_ENROLL_OWNED_PREFIX = 'ann_klee_my_enrolled_students_v1_';
const ENROLL_BROADCAST_CHANNEL = 'ann_klee_student_enroll_v1';

/**
 * Persistent anonymous device ID so one device can enroll multiple students (e.g., abbot/parent)
 * and edit ONLY the students registered from THIS device — never other devices' records!
 */
export function getOrCreateEnrollDeviceId() {
  if (typeof window === 'undefined') return 'server';
  try {
    let id = String(localStorage.getItem(LOCAL_ENROLL_DEVICE_ID_KEY) || '').trim();
    if (!id) {
      const rand = `${Math.random().toString(36).slice(2, 10)}${Math.random().toString(36).slice(2, 6)}`;
      id = `dev_${Date.now().toString(36)}_${rand}`;
      localStorage.setItem(LOCAL_ENROLL_DEVICE_ID_KEY, id);
    }
    return id;
  } catch {
    return 'dev_ephemeral';
  }
}

function normalizeOwnerNameKey(name) {
  return String(name || '')
    .trim()
    .replace(/\s+/g, '')
    .toLowerCase();
}

export function getDeviceOwnedEnrollments(year) {
  const y = normalizeEnrollYear(year);
  const empty = { submissionIds: [], profileIds: [], studentIds: [], nameKeys: [] };
  if (typeof window === 'undefined') return empty;
  try {
    const raw = localStorage.getItem(`${LOCAL_ENROLL_OWNED_PREFIX}${y}`);
    if (!raw) return empty;
    const parsed = JSON.parse(raw);
    return {
      submissionIds: Array.isArray(parsed?.submissionIds) ? parsed.submissionIds : [],
      profileIds: Array.isArray(parsed?.profileIds) ? parsed.profileIds : [],
      studentIds: Array.isArray(parsed?.studentIds) ? parsed.studentIds : [],
      nameKeys: Array.isArray(parsed?.nameKeys) ? parsed.nameKeys : []
    };
  } catch {
    return empty;
  }
}

export function recordDeviceOwnedEnrollment(year, { submissionId = '', profileId = '', studentId = '', name = '' } = {}) {
  const y = normalizeEnrollYear(year);
  if (typeof window === 'undefined') return getDeviceOwnedEnrollments(y);
  const cur = getDeviceOwnedEnrollments(y);
  const addUnique = (arr, val) => {
    const v = String(val || '').trim();
    if (!v || arr.includes(v)) return arr;
    return [v, ...arr].slice(0, 200);
  };
  const next = {
    submissionIds: addUnique(cur.submissionIds, submissionId),
    profileIds: addUnique(cur.profileIds, profileId),
    studentIds: addUnique(cur.studentIds, studentId),
    nameKeys: addUnique(cur.nameKeys, normalizeOwnerNameKey(name))
  };
  try {
    localStorage.setItem(`${LOCAL_ENROLL_OWNED_PREFIX}${y}`, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export function isStudentOwnedByDevice(student, myDeviceId, ownedRegistry) {
  if (!student) return false;
  const devId = String(myDeviceId || '').trim();
  const stuDev = String(student.submittedByDeviceId || '').trim();
  if (stuDev) {
    return Boolean(devId && stuDev === devId);
  }
  if (!ownedRegistry) return false;
  const subId = String(student.onlineSubmissionId || '').trim();
  if (subId && ownedRegistry.submissionIds.includes(subId)) return true;
  const profId = String(student.profileId || student.id || '').trim();
  if (profId && ownedRegistry.profileIds.includes(profId)) return true;
  const sid = String(student.studentId || '').trim();
  if (sid && ownedRegistry.studentIds.includes(sid)) return true;
  const nk = normalizeOwnerNameKey(student.name);
  if (nk && ownedRegistry.nameKeys.includes(nk)) return true;
  return false;
}

export function isStudentClaimedByOtherDevice(student, myDeviceId) {
  if (!student) return false;
  const devId = String(myDeviceId || '').trim();
  const stuDev = String(student.submittedByDeviceId || '').trim();
  return Boolean(stuDev && devId && stuDev !== devId);
}

export const ENROLL_GRADE_OPTIONS = [
  { id: 'k', label: 'ថ្នាក់មត្តេយ្យ', masterGrade: 'មត្តេយ្យ' },
  { id: 'g1', label: 'ថ្នាក់ទី១', masterGrade: '១' },
  { id: 'g2', label: 'ថ្នាក់ទី២', masterGrade: '២' },
  { id: 'g3', label: 'ថ្នាក់ទី៣', masterGrade: '៣' }
];

export function normalizeEnrollYear(year) {
  const fallback = String(new Date().getFullYear() || 2026);
  const clean = String(year ?? '').replace(/[^0-9]/g, '');
  return clean.length === 4 ? clean : fallback;
}

export function getStudentEnrollConfigRowId(year) {
  return `${STUDENT_ENROLL_CONFIG_PREFIX}${normalizeEnrollYear(year)}`;
}

export function getStudentEnrollDirectoryRowId(year) {
  return `${STUDENT_ENROLL_DIRECTORY_PREFIX}${normalizeEnrollYear(year)}`;
}

export function getStudentProfilesReportKeyForYear(year) {
  return `student-history-profiles-${normalizeEnrollYear(year)}`;
}

/**
 * Detect whether current browser URL is the standalone public student enrollment link:
 * - Clean official path: `/enroll/2026`, `/enroll/2027`, or `/enroll` (auto current year)
 */
export function parsePublicStudentEnrollRoute() {
  if (typeof window === 'undefined') return null;
  try {
    const pathname = String(window.location.pathname || '').trim();
    const params = new URLSearchParams(window.location.search || '');
    const prefillCode = String(params.get('code') || '').trim();
    const pathMatch = pathname.match(/^\/enroll(?:\/(\d{4}))?\/?$/i);
    if (pathMatch) {
      return {
        formType: 'student_enroll',
        year: normalizeEnrollYear(pathMatch[1] || params.get('year')),
        prefillCode
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function buildPublicStudentEnrollUrl(year, { originOverride = '' } = {}) {
  const y = normalizeEnrollYear(year);
  const baseOrigin =
    originOverride ||
    (typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '');
  const cleanBase = String(baseOrigin || '').replace(/\/+$/, '');
  return `${cleanBase}/enroll/${encodeURIComponent(y)}`;
}

/**
 * Format DOB as `dd/mm/yyyy` and calculate age in ASCII digits (matching StudentHistoryView data format).
 */
export function formatStudentDobAndAge(day, monthIdx1Based, yearNum) {
  const d = parseInt(String(day || ''), 10);
  const m = parseInt(String(monthIdx1Based || ''), 10);
  const y = parseInt(String(yearNum || ''), 10);
  if (!d || !m || !y || m < 1 || m > 12 || d < 1 || d > 31 || y < 1990 || y > 2026) {
    return { dob: '', age: '' };
  }
  const dob = `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
  const now = new Date();
  let ageNum = now.getFullYear() - y;
  const nowM = now.getMonth() + 1;
  if (nowM < m || (nowM === m && now.getDate() < d)) {
    ageNum -= 1;
  }
  const age = ageNum > 0 && ageNum < 60 ? String(ageNum) : '';
  return { dob, age };
}

function getDefaultEnrollConfig(year) {
  return {
    year: normalizeEnrollYear(year),
    isOpen: true,
    pinCode: '',
    enrollFormTemplate: null,
    updatedAt: null
  };
}

export async function fetchStudentEnrollConfig(year) {
  const y = normalizeEnrollYear(year);
  let localFallback = getDefaultEnrollConfig(y);
  try {
    const raw = localStorage.getItem(`${LOCAL_ENROLL_CFG_PREFIX}${y}`);
    if (raw) localFallback = { ...localFallback, ...JSON.parse(raw) };
  } catch {
    // ignore
  }
  if (!supabase) return localFallback;
  try {
    const { data, error } = await supabase
      .from('app_state')
      .select('data, updated_at')
      .eq('id', getStudentEnrollConfigRowId(y))
      .maybeSingle();
    if (error || !data?.data) return localFallback;
    const merged = {
      ...getDefaultEnrollConfig(y),
      ...data.data,
      year: y,
      isOpen: data.data.isOpen !== false,
      pinCode: String(data.data.pinCode || '').trim(),
      enrollFormTemplate:
        data.data.enrollFormTemplate && typeof data.data.enrollFormTemplate === 'object'
          ? data.data.enrollFormTemplate
          : null,
      updatedAt: data.data.updatedAt || data.updated_at || null
    };
    try {
      localStorage.setItem(`${LOCAL_ENROLL_CFG_PREFIX}${y}`, JSON.stringify(merged));
    } catch {
      // ignore
    }
    return merged;
  } catch {
    return localFallback;
  }
}

export async function saveStudentEnrollConfig(year, patch = {}) {
  const y = normalizeEnrollYear(year);
  const current = await fetchStudentEnrollConfig(y);
  const nextCfg = {
    ...current,
    ...patch,
    year: y,
    isOpen: patch.isOpen !== undefined ? Boolean(patch.isOpen) : current.isOpen !== false,
    pinCode: patch.pinCode !== undefined ? String(patch.pinCode || '').trim() : String(current.pinCode || '').trim(),
    enrollFormTemplate:
      patch.enrollFormTemplate !== undefined
        ? patch.enrollFormTemplate
        : current.enrollFormTemplate || null,
    updatedAt: new Date().toISOString()
  };
  try {
    localStorage.setItem(`${LOCAL_ENROLL_CFG_PREFIX}${y}`, JSON.stringify(nextCfg));
  } catch {
    // ignore
  }
  if (supabase) {
    const { error } = await supabase.from('app_state').upsert(
      {
        id: getStudentEnrollConfigRowId(y),
        data: nextCfg,
        updated_at: nextCfg.updatedAt
      },
      { onConflict: 'id' }
    );
    if (error) {
      throw new Error(error.message || 'មិនអាចរក្សាទុកការកំណត់ Link សិស្សទៅ Cloud បានទេ');
    }
  }
  return nextCfg;
}

/**
 * Publish a minimal, non-sensitive returning-student directory (ID, Name, Grade, DOB, Province)
 * so returning students on `/enroll/YYYY` can look themselves up by ID or Name without ever accessing school admin data!
 */
export async function publishReturningStudentDirectory(year, gradesData = {}) {
  const y = normalizeEnrollYear(year);
  const entries = [];
  const gradeLabelMap = { k: 'ថ្នាក់មត្តេយ្យ', g1: 'ថ្នាក់ទី១', g2: 'ថ្នាក់ទី២', g3: 'ថ្នាក់ទី៣' };
  const nextGradeMap = { k: 'g1', g1: 'g2', g2: 'g3', g3: 'g3' };

  ['k', 'g1', 'g2', 'g3'].forEach((gKey) => {
    (gradesData?.[gKey] || []).forEach((r) => {
      if (!r || !r.name) return;
      entries.push({
        profileId: r.id || '',
        onlineSubmissionId: r.onlineSubmissionId || '',
        submittedVia: r.submittedVia || '',
        submittedByDeviceId: r.submittedByDeviceId || '',
        reEnrolledOnlineYear: r.reEnrolledOnlineYear || '',
        status: r.status || 'ចាស់',
        studentId: String(r.studentId || '').trim(),
        name: String(r.name || '').trim(),
        nameLatin: String(r.nameLatin || '').trim(),
        gender: r.gender || 'បព្វជិត',
        monkRank: r.monkRank || '',
        vassa: r.vassa || '',
        templeName: r.templeName || '',
        templeVillage: r.templeVillage || '',
        templeCommune: r.templeCommune || '',
        templeDistrict: r.templeDistrict || '',
        templeProvince: r.templeProvince || '',
        monkDocType: r.monkDocType || '',
        monkDocNo: r.monkDocNo || '',
        studentRole: r.studentRole || '',
        studyPlace: r.studyPlace || '',
        studyYear: r.studyYear || '',
        enrollLunarDate: r.enrollLunarDate || '',
        enrollSolarDate: r.enrollSolarDate || '',
        enrollPlace: r.enrollPlace || '',
        enrollFeePaid: Boolean(r.enrollFeePaid),
        enrollFeeAmount: Number(r.enrollFeeAmount) || 0,
        enrollFeePaidAt: r.enrollFeePaidAt || '',
        currentGradeKey: gKey,
        currentGradeLabel: gradeLabelMap[gKey] || '',
        suggestedNextGradeKey: nextGradeMap[gKey] || gKey,
        dob: r.dob || '',
        age: r.age || '',
        village: r.village || '',
        commune: r.commune || '',
        district: r.district || '',
        province: r.province || '',
        guardianType: r.guardianType === 'abbot' ? 'abbot' : 'parents',
        fatherName: r.fatherName || '',
        motherName: r.motherName || '',
        abbotName: r.abbotName || '',
        guardianVillage: r.guardianVillage || '',
        guardianCommune: r.guardianCommune || '',
        guardianDistrict: r.guardianDistrict || '',
        guardianProvince: r.guardianProvince || '',
        guardianPhone: r.guardianPhone || '',
        guardianPhoneOwner:
          r.guardianPhoneOwner === 'abbot' || r.guardianPhoneOwner === 'parents'
            ? r.guardianPhoneOwner
            : r.guardianType === 'abbot'
              ? 'abbot'
              : 'parents',
        secondaryPhone: r.secondaryPhone || '',
        secondaryPhoneOwner:
          r.secondaryPhoneOwner === 'abbot' || r.secondaryPhoneOwner === 'parents'
            ? r.secondaryPhoneOwner
            : r.guardianPhoneOwner === 'abbot' || (!r.guardianPhoneOwner && r.guardianType === 'abbot')
              ? 'parents'
              : 'abbot',
        thirdPhone: r.thirdPhone || '',
        thirdPhoneOwner:
          r.thirdPhoneOwner === 'abbot' || r.thirdPhoneOwner === 'parents' ? r.thirdPhoneOwner : 'abbot',
        photoUrl: r.photoUrl || '',
        enrollFormPhotoUrl: r.enrollFormPhotoUrl || '',
        birthCertPhotoUrl: r.birthCertPhotoUrl || ''
      });
    });
  });

  const payload = { year: y, updatedAt: new Date().toISOString(), students: entries };
  try {
    localStorage.setItem(`${LOCAL_ENROLL_DIR_PREFIX}${y}`, JSON.stringify(payload));
  } catch {
    // ignore
  }
  if (supabase && entries.length > 0) {
    try {
      await supabase.from('app_state').upsert(
        {
          id: getStudentEnrollDirectoryRowId(y),
          data: payload,
          updated_at: payload.updatedAt
        },
        { onConflict: 'id' }
      );
    } catch {
      // non-blocking
    }
  }
  return payload;
}

export async function fetchReturningStudentDirectory(year) {
  const y = normalizeEnrollYear(year);
  const prevY = String((parseInt(y, 10) || 2026) - 1);
  let localStudents = [];
  try {
    const raw =
      localStorage.getItem(`${LOCAL_ENROLL_DIR_PREFIX}${y}`) ||
      localStorage.getItem(`${LOCAL_ENROLL_DIR_PREFIX}${prevY}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed?.students)) localStudents = parsed.students;
    }
  } catch {
    // ignore
  }

  if (!supabase) return localStudents;
  try {
    const idsToCheck = [getStudentEnrollDirectoryRowId(y), getStudentEnrollDirectoryRowId(prevY)];
    const { data, error } = await supabase
      .from('app_state')
      .select('id, data')
      .in('id', idsToCheck);
    if (!error && Array.isArray(data) && data.length > 0) {
      const currentRow = data.find((d) => d.id === idsToCheck[0]) || data[0];
      const list = Array.isArray(currentRow?.data?.students) ? currentRow.data.students : [];
      if (list.length > 0) return list;
    }
  } catch {
    // fallback
  }
  return localStudents;
}

function readLocalEnrollSubs() {
  try {
    const raw = localStorage.getItem(LOCAL_ENROLL_SUBS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalEnrollSub(entry) {
  try {
    const list = readLocalEnrollSubs().filter((x) => x && x.submissionId !== entry.submissionId);
    localStorage.setItem(LOCAL_ENROLL_SUBS_KEY, JSON.stringify([entry, ...list].slice(0, 80)));
  } catch {
    // ignore
  }
}

function removeLocalEnrollSub(submissionId) {
  try {
    const list = readLocalEnrollSubs().filter((x) => x && x.submissionId !== submissionId);
    localStorage.setItem(LOCAL_ENROLL_SUBS_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

function broadcastStudentEnroll(payload) {
  if (typeof BroadcastChannel === 'undefined') return;
  try {
    const ch = new BroadcastChannel(ENROLL_BROADCAST_CHANNEL);
    ch.postMessage(payload);
    ch.close();
  } catch {
    // ignore
  }
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

async function notifyAdminsStudentEnrollTelegram(payload) {
  try {
    const token = cleanBotToken(DEFAULT_TELEGRAM_CONFIG.botToken);
    if (!token) return;
    const recipients = DEFAULT_SUBSCRIBERS.slice(0, 3);
    const gradeLabel = ENROLL_GRADE_OPTIONS.find((g) => g.id === payload.targetGradeKey)?.label || 'ថ្នាក់មត្តេយ្យ';
    const isReturning = payload.enrollmentType === 'returning';
    const rec = payload.record || {};
    const nowTime = new Date().toLocaleString('km-KH', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
    const text = [
      isReturning
        ? '🔄 <b>សិស្សចាស់បញ្ជាក់បន្តការសិក្សា (Online)</b>'
        : '🎓 <b>មានសិស្សថ្មីដាក់ពាក្យចូលរៀន (Online)</b>',
      '🏫 <b>ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង</b>',
      `👤 ឈ្មោះ៖ <b>${escapeHtml(rec.name || '—')}</b> (${escapeHtml(rec.gender || 'បព្វជិត')})`,
      ...(rec.studentId ? [`🏷️ ID សម្គាល់ដើម៖ <code>${escapeHtml(rec.studentId)}</code>`] : ['🏷️ ID សម្គាល់៖ <i>រង់ចាំចេញក្រោយជាប់ Test</i>']),
      `📚 ថ្នាក់ស្នើរៀន៖ <b>${escapeHtml(gradeLabel)}</b> (ឆ្នាំ ${escapeHtml(toKhmerDigits(payload.year))})`,
      ...(rec.dob ? [`🎂 ថ្ងៃកំណើត៖ ${escapeHtml(rec.dob)}`] : []),
      ...(rec.fatherName || rec.motherName
        ? [`👨‍👩‍👦 ឪពុកម្ដាយ៖ ${escapeHtml([rec.fatherName && `ឪពុក ${rec.fatherName}`, rec.motherName && `ម្ដាយ ${rec.motherName}`].filter(Boolean).join(' • '))}`]
        : []),
      ...(rec.abbotName ? [`🙏 ព្រះគ្រូចៅអធិការ៖ ${escapeHtml(rec.abbotName)}`] : []),
      ...(rec.guardianPhone
        ? [`📞 ទូរស័ព្ទ៖ <code>${escapeHtml(`${rec.guardianPhoneOwner === 'abbot' ? '(វត្ត) ' : '(ឪ/ម) '}${rec.guardianPhone}`)}</code>`]
        : []),
      ...(rec.secondaryPhone
        ? [`📞 ទូរស័ព្ទទី ២៖ <code>${escapeHtml(`${rec.secondaryPhoneOwner === 'abbot' ? '(វត្ត) ' : '(ឪ/ម) '}${rec.secondaryPhone}`)}</code>`]
        : []),
      ...(rec.thirdPhone
        ? [`📞 ទូរស័ព្ទទី ៣៖ <code>${escapeHtml(`${rec.thirdPhoneOwner === 'abbot' ? '(វត្ត) ' : '(ឪ/ម) '}${rec.thirdPhone}`)}</code>`]
        : []),
      `🖼 រូបថត ៤×៦៖ ${rec.photoUrl ? '✅ បានភ្ជាប់រួច' : '— មិនបានភ្ជាប់'}`,
      `📋 រូបពាក្យចុះឈ្មោះ៖ ${rec.enrollFormPhotoUrl ? '✅ បានថតភ្ជាប់រួច' : '— មិនបានថត'}`,
      `🪪 រូបសំបុត្រកំណើត៖ ${rec.birthCertPhotoUrl ? '✅ បានថតភ្ជាប់រួច' : '— មិនបានថត'}`,
      `📄 ស្ថានភាព៖ <b>${isReturning ? 'រក្សា ID ដើម • គ្មានស្ទួន' : 'រត់ចូលប្រវត្តិរូបសិស្សថ្មី + រងចាំ Test ស្វ័យប្រវត្តិ'}</b>`,
      `🕒 ម៉ោងដាក់ពាក្យ៖ ${escapeHtml(nowTime)}`
    ].join('\n');

    await Promise.allSettled(
      recipients.map((r) =>
        fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: r.chatId,
            text,
            parse_mode: 'HTML'
          })
        })
      )
    );
  } catch {
    // non-blocking
  }
}

/**
 * Submit an Online Student Enrollment (either `enrollmentType: 'new'` or `'returning'`).
 */
export async function submitOnlineStudentEnrollment(
  input,
  { year, existingSubmissionId = '', existingRecordId = '', deviceId = '' } = {}
) {
  const y = normalizeEnrollYear(year);
  const now = new Date();
  const nowIso = now.toISOString();
  const liveDates = getLiveTodayKhmerDates(now, { useKhmerNumerals: true });
  const rand = Math.random().toString(36).slice(2, 7);
  const enrollmentType = input.enrollmentType === 'returning' ? 'returning' : 'new';
  const targetGradeKey = ['k', 'g1', 'g2', 'g3'].includes(input.targetGradeKey) ? input.targetGradeKey : 'k';
  const isUpdate = Boolean(existingSubmissionId);
  const submissionId = existingSubmissionId || `${STUDENT_ENROLL_SUB_PREFIX}${y}_${enrollmentType}_${now.getTime()}_${rand}`;
  const resolvedDeviceId = String(deviceId || input.submittedByDeviceId || getOrCreateEnrollDeviceId()).trim();

  const cleanStr = (v) => String(v ?? '').trim();
  const cleanPhone = toArabicDigits(cleanStr(input.guardianPhone)).replace(/[^0-9+]/g, '');
  const cleanSecondaryPhone = toArabicDigits(cleanStr(input.secondaryPhone)).replace(/[^0-9+]/g, '');
  const cleanThirdPhone = toArabicDigits(cleanStr(input.thirdPhone)).replace(/[^0-9+]/g, '');
  const resolvedGuardianType = input.guardianType === 'abbot' ? 'abbot' : 'parents';
  const resolvedPhoneOwner =
    input.guardianPhoneOwner === 'abbot' || input.guardianPhoneOwner === 'parents'
      ? input.guardianPhoneOwner
      : resolvedGuardianType === 'abbot'
        ? 'abbot'
        : 'parents';
  const resolvedSecondaryOwner =
    input.secondaryPhoneOwner === 'abbot' || input.secondaryPhoneOwner === 'parents'
      ? input.secondaryPhoneOwner
      : resolvedPhoneOwner === 'abbot'
        ? 'parents'
        : 'abbot';
  const resolvedThirdOwner =
    input.thirdPhoneOwner === 'abbot' || input.thirdPhoneOwner === 'parents' ? input.thirdPhoneOwner : 'abbot';

  const placeName = cleanStr(input.enrollPlace) || 'ខេមវ័ន';
  const defaultSolar = liveDates.solarDatePlace.replace(/^កំពង់ចាម\s*/, `${placeName}, `);

  const record = {
    id:
      existingRecordId ||
      (enrollmentType === 'returning' && input.existingProfileId
        ? input.existingProfileId
        : `prof-${targetGradeKey}-online-${now.getTime()}-${rand}`),
    onlineSubmissionId: submissionId,
    submittedVia: 'online',
    submittedByDeviceId: resolvedDeviceId,
    submittedAt: input.submittedAt || nowIso,
    updatedAt: nowIso,
    enrollmentType,
    name: cleanStr(input.name),
    nameLatin: cleanStr(input.nameLatin).toUpperCase(),
    gender: cleanStr(input.gender) || 'បព្វជិត',
    monkRank: cleanStr(input.monkRank),
    vassa: cleanStr(input.vassa),
    templeName: cleanStr(input.templeName),
    templeVillage: cleanStr(input.templeVillage),
    templeCommune: cleanStr(input.templeCommune),
    templeDistrict: cleanStr(input.templeDistrict),
    templeProvince: cleanStr(input.templeProvince),
    monkDocType: cleanStr(input.monkDocType),
    monkDocNo: cleanStr(input.monkDocNo),
    studentRole: cleanStr(input.studentRole) || 'សមណៈសិស្ស',
    studyPlace: cleanStr(input.studyPlace) || 'វត្តខេមវ័ន (បឹងស្នាយ)',
    studyYear: cleanStr(input.studyYear),
    enrollPlace: placeName,
    enrollLunarDate: cleanStr(input.enrollLunarDate) || liveDates.lunarDateText,
    enrollSolarDate: cleanStr(input.enrollSolarDate) || defaultSolar,
    status: enrollmentType === 'returning' ? 'ចាស់' : 'ថ្មី',
    dob: toArabicDigits(cleanStr(input.dob)),
    age: toArabicDigits(cleanStr(input.age)),
    village: cleanStr(input.village),
    commune: cleanStr(input.commune),
    district: cleanStr(input.district),
    province: cleanStr(input.province),
    // Returning students keep their exact original ID; new students get blank ID until passing Test!
    studentId: enrollmentType === 'returning' ? cleanStr(input.studentId) : '',
    guardianType: resolvedGuardianType,
    fatherName: cleanStr(input.fatherName),
    motherName: cleanStr(input.motherName),
    abbotName: cleanStr(input.abbotName),
    guardianVillage: cleanStr(input.guardianVillage),
    guardianCommune: cleanStr(input.guardianCommune),
    guardianDistrict: cleanStr(input.guardianDistrict),
    guardianProvince: cleanStr(input.guardianProvince),
    guardianPhone: cleanPhone,
    guardianPhoneOwner: resolvedPhoneOwner,
    secondaryPhone: cleanSecondaryPhone,
    secondaryPhoneOwner: resolvedSecondaryOwner,
    thirdPhone: cleanThirdPhone,
    thirdPhoneOwner: resolvedThirdOwner,
    photoUrl:
      typeof input.photoUrl === 'string' &&
      (input.photoUrl.startsWith('https://') ||
        input.photoUrl.startsWith('http://') ||
        input.photoUrl.startsWith('data:image/'))
        ? input.photoUrl
        : '',
    enrollFormPhotoUrl:
      typeof input.enrollFormPhotoUrl === 'string' &&
      (input.enrollFormPhotoUrl.startsWith('https://') ||
        input.enrollFormPhotoUrl.startsWith('http://') ||
        input.enrollFormPhotoUrl.startsWith('data:image/'))
        ? input.enrollFormPhotoUrl
        : '',
    birthCertPhotoUrl:
      typeof input.birthCertPhotoUrl === 'string' &&
      (input.birthCertPhotoUrl.startsWith('https://') ||
        input.birthCertPhotoUrl.startsWith('http://') ||
        input.birthCertPhotoUrl.startsWith('data:image/'))
        ? input.birthCertPhotoUrl
        : '',
    reEnrolledOnlineYear: enrollmentType === 'returning' ? y : ''
  };

  const payload = {
    submissionId,
    year: y,
    enrollmentType,
    targetGradeKey,
    submittedByDeviceId: resolvedDeviceId,
    submittedAt: record.submittedAt,
    updatedAt: record.updatedAt,
    isUpdate,
    deleted: false,
    record
  };

  let savedToCloud = false;
  if (supabase) {
    const { error } = await supabase.from('app_state').upsert(
      {
        id: submissionId,
        data: payload,
        updated_at: record.updatedAt
      },
      { onConflict: 'id' }
    );
    if (error) {
      throw new Error(`មិនអាចបញ្ជូនពាក្យសុំចូលរៀនទៅ Cloud បានទេ (${error.message})`);
    }
    savedToCloud = true;
  }

  saveLocalEnrollSub(payload);
  recordDeviceOwnedEnrollment(y, {
    submissionId,
    profileId: record.id,
    studentId: record.studentId,
    name: record.name
  });
  broadcastStudentEnroll({ type: 'new_student_enroll', payload });
  notifyAdminsStudentEnrollTelegram(payload).catch(() => {});

  return { submissionId, enrollmentType, targetGradeKey, record, savedToCloud, isUpdate };
}

export async function fetchOnlineStudentEnrollments(year = null) {
  const localItems = readLocalEnrollSubs().filter((it) => {
    if (!it || it.deleted || !it.record) return false;
    if (year && normalizeEnrollYear(it.year) !== normalizeEnrollYear(year)) return false;
    return true;
  });

  if (!supabase) {
    return localItems.sort((a, b) => new Date(b.submittedAt || 0) - new Date(a.submittedAt || 0));
  }

  try {
    const pattern = year
      ? `${STUDENT_ENROLL_SUB_PREFIX}${normalizeEnrollYear(year)}_%`
      : `${STUDENT_ENROLL_SUB_PREFIX}%`;
    const { data, error } = await supabase
      .from('app_state')
      .select('id, data, updated_at')
      .like('id', pattern)
      .order('updated_at', { ascending: false })
      .limit(120);

    if (error || !Array.isArray(data)) return localItems;

    const byId = new Map();
    data.forEach((row) => {
      const p = row?.data;
      if (!p || p.deleted || !p.record) return;
      const subId = p.submissionId || row.id;
      byId.set(subId, {
        ...p,
        submissionId: subId,
        year: normalizeEnrollYear(p.year || subId.slice(STUDENT_ENROLL_SUB_PREFIX.length, STUDENT_ENROLL_SUB_PREFIX.length + 4)),
        submittedAt: p.submittedAt || row.updated_at || null,
        updatedAt: p.updatedAt || row.updated_at || p.submittedAt || null
      });
    });

    const deletedCloudIds = new Set(
      data.filter((row) => row?.data?.deleted).map((row) => row.data?.submissionId || row.id)
    );
    localItems.forEach((item) => {
      if (!byId.has(item.submissionId) && !deletedCloudIds.has(item.submissionId)) {
        byId.set(item.submissionId, item);
      }
    });

    return Array.from(byId.values()).sort(
      (a, b) => new Date(b.submittedAt || 0) - new Date(a.submittedAt || 0)
    );
  } catch {
    return localItems;
  }
}

export async function deleteOnlineStudentEnrollment(submissionId) {
  if (!submissionId) return;
  removeLocalEnrollSub(submissionId);
  if (!supabase) return;
  try {
    const { error: delErr } = await supabase.from('app_state').delete().eq('id', submissionId);
    if (delErr) {
      await supabase.from('app_state').upsert(
        {
          id: submissionId,
          data: { submissionId, deleted: true, deletedAt: new Date().toISOString() },
          updated_at: new Date().toISOString()
        },
        { onConflict: 'id' }
      );
    }
  } catch {
    // dismissedEnrollIds still prevents re-import
  }
}

export function subscribeToOnlineStudentEnrollments(onEnroll) {
  if (typeof onEnroll !== 'function') return () => {};
  const cleanups = [];

  if (supabase) {
    try {
      const channel = supabase
        .channel(`public:student_enroll_${Math.random().toString(36).slice(2, 7)}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'app_state' },
          (change) => {
            const row = change?.new;
            if (!row || typeof row.id !== 'string' || !row.id.startsWith(STUDENT_ENROLL_SUB_PREFIX)) return;
            const p = row.data;
            if (!p || p.deleted || !p.record) return;
            const subId = p.submissionId || row.id;
            onEnroll({
              ...p,
              submissionId: subId,
              year: normalizeEnrollYear(
                p.year || subId.slice(STUDENT_ENROLL_SUB_PREFIX.length, STUDENT_ENROLL_SUB_PREFIX.length + 4)
              ),
              submittedAt: p.submittedAt || row.updated_at || new Date().toISOString(),
              updatedAt: p.updatedAt || row.updated_at || p.submittedAt || new Date().toISOString()
            });
          }
        )
        .subscribe();
      cleanups.push(() => {
        try {
          supabase.removeChannel(channel);
        } catch {
          // ignore
        }
      });
    } catch {
      // ignore
    }
  }

  if (typeof BroadcastChannel !== 'undefined') {
    try {
      const bc = new BroadcastChannel(ENROLL_BROADCAST_CHANNEL);
      bc.onmessage = (ev) => {
        if (ev?.data?.type === 'new_student_enroll' && ev.data.payload?.record) {
          onEnroll(ev.data.payload);
        }
      };
      cleanups.push(() => {
        try {
          bc.close();
        } catch {
          // ignore
        }
      });
    } catch {
      // ignore
    }
  }

  return () => {
    cleanups.forEach((fn) => fn());
  };
}
