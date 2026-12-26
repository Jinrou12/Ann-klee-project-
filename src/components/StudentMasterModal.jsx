import React, { useState, useMemo, useEffect } from 'react';
import {
  X,
  Upload,
  Download,
  Search,
  UserPlus,
  Trash2,
  Edit3,
  Check,
  CheckCircle2,
  AlertCircle,
  FileSpreadsheet,
  GraduationCap,
  ArrowUpCircle,
  RotateCcw,
  Camera,
  Phone,
  Users,
  Image as ImageIcon,
  User,
  LayoutGrid,
  ExternalLink,
  Smartphone,
  Monitor
} from 'lucide-react';
import { buildPublicSeatingUrl, publishSeatingStudentRoster } from '../utils/classroomSeating';
import {
  parseStudentFile,
  normalizeStudentGrade,
  normalizeStudentNameKey,
  normalizeKhmerHandwritingSkeleton,
  computeKhmerNameSimilarity,
  masterGradeToProfileKey,
  DEFAULT_STUDENT_MASTER,
  STUDENT_GRADE_ORDER
} from '../utils/studentMaster';
import { INITIAL_PRIMARY_STATS_2026 } from '../utils/schoolAdminData';
import { INITIAL_STUDENT_PROFILES_2026, computeNextAvailableStudentId } from '../utils/studentHistoryData';
import { isValidPhotoSrc } from '../utils/photoStorageService';
import { filterAndRankKhmerSearch } from '../utils/khmerPhoneticSearch';
import PhotoStorageAlertBanner from './PhotoStorageAlertBanner';
import StudentPhotoGalleryModal from './StudentPhotoGalleryModal';
import { exportMultiSheetAdminExcel } from '../utils/excelExporter';
import { exportGenericAdminDocToWord } from '../utils/wordExporter';
import { exportElementToPdf } from '../utils/pdfExporter';
import { getBuddhistEra, getKhmerZodiac, getKhmerSak } from '../utils/khmerCalendar';
import { toKhmerDigits, toArabicDigits } from '../utils/khmerNumerals';
import { triggerBlobDownload } from '../utils/openXmlZip';
import { DOC_FONTS, DOC_TYPOGRAPHY, getSingleLineAutoFitStyle, getDottedBlankStyle } from '../utils/documentTypographyStandard';
import KhmerRoyalDivider from './KhmerRoyalDivider';
import A4SheetScaler from './A4SheetScaler';
import JoinedExportBar from './JoinedExportBar';
import {
  InlineActionCol,
  InlineActionTh,
  InlineActionTd,
  InlineCellInput,
  InlineCellSelect
} from './InlineTableEditKit';
import MobileCustomSelect from './mobile/MobileCustomSelect';

const SIEMREAP_FONT = DOC_FONTS.SIEMREAP;
const MOUL_FONT = DOC_FONTS.MOUL;
const OFFICIAL_TH_STYLE = {
  fontFamily: MOUL_FONT,
  fontWeight: 400,
  fontSize: 12.2,
  lineHeight: 1.48,
  textAlign: 'center',
  verticalAlign: 'middle',
  padding: '4.5px 2px',
  height: DOC_TYPOGRAPHY.tableCompact.minRowHeightPx,
  color: '#000000',
  background: 'transparent'
};
const OFFICIAL_TH_SUB_STYLE = {
  ...OFFICIAL_TH_STYLE,
  fontFamily: MOUL_FONT,
  fontWeight: 400,
  fontSize: 11.4,
  lineHeight: 1.44,
  padding: '4px 1.5px',
  whiteSpace: 'nowrap'
};
const OFFICIAL_TD_STYLE = {
  fontFamily: SIEMREAP_FONT,
  fontWeight: 400,
  fontSize: 13.0,
  lineHeight: 1.48,
  verticalAlign: 'middle',
  padding: '4px 3px',
  height: DOC_TYPOGRAPHY.tableCompact.minRowHeightPx,
  color: '#000000',
  background: 'transparent'
};
const OFFICIAL_CLASS_SHEETS = [
  { grade: 'មត្តេយ្យ', key: 'k', tabLabel: 'សមណសិស្ស មត្តេយ្យ', classLabel: 'ថ្នាក់មត្តេយ្យ', sheetShort: 'មត្តេយ្យ' },
  { grade: '១', key: 'g1', tabLabel: 'សមណសិស្ស ទី១', classLabel: 'ថ្នាក់ទី១', sheetShort: 'ទី១' },
  { grade: '២', key: 'g2', tabLabel: 'សមណសិស្ស ទី២', classLabel: 'ថ្នាក់ទី២', sheetShort: 'ទី២' },
  { grade: '៣', key: 'g3', tabLabel: 'សមណសិស្ស ទី៣', classLabel: 'ថ្នាក់ទី៣', sheetShort: 'ទី៣' }
];

function normalizeOfficialGender(raw) {
  const s = String(raw || '').trim();
  if (!s || s === 'សមណសិស្ស' || s === 'សាមណេរ' || s === 'ភិក្ខុ') return 'បព្វជិត';
  return s;
}

function getGradeRank(grade) {
  const norm = normalizeStudentGrade(grade);
  const idx = STUDENT_GRADE_ORDER.indexOf(norm);
  return idx >= 0 ? idx : 99;
}

function sortStudentMasterList(list = []) {
  return [...list].sort((a, b) => {
    const rankDiff = getGradeRank(a?.grade) - getGradeRank(b?.grade);
    if (rankDiff !== 0) return rankDiff;
    return String(a?.name || '').localeCompare(String(b?.name || ''), 'km');
  });
}

function getGradeBadgeStyle(grade) {
  const norm = normalizeStudentGrade(grade);
  if (norm === 'មត្តេយ្យ') {
    return { bg: '#fce7f3', text: '#9d174d', border: '#fbcfe8', label: 'ថ្នាក់មត្តេយ្យ', short: 'ម' };
  }
  if (norm === '១') {
    return { bg: '#fef3c7', text: '#92400e', border: '#fcd34d', label: `ថ្នាក់ទី ${toKhmerDigits('1')}`, short: toKhmerDigits('1') };
  }
  if (norm === '២') {
    return { bg: '#e0e7ff', text: '#3730a3', border: '#c7d2fe', label: `ថ្នាក់ទី ${toKhmerDigits('2')}`, short: toKhmerDigits('2') };
  }
  if (norm === '៣') {
    return { bg: '#dcfce7', text: '#166534', border: '#86efac', label: `ថ្នាក់ទី ${toKhmerDigits('3')}`, short: toKhmerDigits('3') };
  }
  return {
    bg: '#f1f5f9',
    text: '#475569',
    border: '#cbd5e1',
    label: `ថ្នាក់ទី ${toKhmerDigits(grade || '?')}`,
    short: '?'
  };
}

function getTestDraftOutcome(appliedGrade, targetGrade) {
  const currNorm = normalizeStudentGrade(appliedGrade);
  if (!targetGrade || targetGrade === currNorm) {
    return {
      kind: 'same',
      label: '✓ ត្រូវ',
      bg: '#ecfdf5',
      text: '#15803d',
      border: '#bbf7d0',
      rowBg: '#ffffff'
    };
  }
  if (targetGrade === 'graduated') {
    return {
      kind: 'graduated',
      label: '🎓 ចប់ការសិក្សា',
      shortLabel: '🎓 ចប់',
      bg: '#eef2ff',
      text: '#4338ca',
      border: '#c7d2fe',
      rowBg: '#f5f3ff'
    };
  }
  const targetInfo = getGradeBadgeStyle(targetGrade);
  const targetShortName = targetGrade === 'មត្តេយ្យ' ? 'មត្តេយ្យ' : `ទី${toKhmerDigits(targetGrade)}`;
  const diff = getGradeRank(targetGrade) - getGradeRank(currNorm);
  if (diff > 0) {
    return {
      kind: 'up',
      label: `⬆️ ឡើង→${targetShortName}`,
      shortLabel: `⬆️ ${targetInfo.short}`,
      bg: '#dbeafe',
      text: '#1d4ed8',
      border: '#93c5fd',
      rowBg: '#eff6ff'
    };
  }
  return {
    kind: 'down',
    label: `⬇️ ចុះ→${targetShortName}`,
    shortLabel: `⬇️ ${targetInfo.short}`,
    bg: '#ffedd5',
    text: '#c2410c',
    border: '#fdba74',
    rowBg: '#fff7ed'
  };
}

export default function StudentMasterModal({
  isOpen,
  onClose,
  students = [],
  graduatedStudents = [],
  adminReports = {},
  activeYear = '2026',
  isMobile = false,
  onUpdateStudents,
  onOpenBirthCertScan = null,
  canEdit = true,
  canUploadExcel = true,
  canReset = false
}) {
  const [modeTab, setModeTab] = useState('active'); // 'active' | 'placement' | 'graduated'
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedGradeFilter, setSelectedGradeFilter] = useState('មត្តេយ្យ');
  const [mobileCardMode, setMobileCardMode] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [editFocusField, setEditFocusField] = useState('name');
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  // Draft Test Result picks: { [studentId]: 'មត្តេយ្យ' | '១' | '២' | '៣' | 'graduated' }
  // Rows stay in place while grading until user confirms «សម្រេចលទ្ធផល Test»
  const [draftGrades, setDraftGrades] = useState({});

  // Add student state
  const [newName, setNewName] = useState('');
  const [newGrade, setNewGrade] = useState('មត្តេយ្យ');
  const [newOfficialGender, setNewOfficialGender] = useState('បព្វជិត');
  const [newDob, setNewDob] = useState('');
  const [newAge, setNewAge] = useState('');
  const [newCommune, setNewCommune] = useState('');
  const [newDistrict, setNewDistrict] = useState('');
  const [newProvince, setNewProvince] = useState('');
  const [newNote, setNewNote] = useState('');
  const [newFatherName, setNewFatherName] = useState('');
  const [newMotherName, setNewMotherName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [showAddDetails, setShowAddDetails] = useState(false);

  // Inline edit state (active list — all 9 official columns + parent/phone)
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');
  const [editGrade, setEditGrade] = useState('៣');
  const [editOfficialGender, setEditOfficialGender] = useState('បព្វជិត');
  const [editDob, setEditDob] = useState('');
  const [editAge, setEditAge] = useState('');
  const [editCommune, setEditCommune] = useState('');
  const [editDistrict, setEditDistrict] = useState('');
  const [editProvince, setEditProvince] = useState('');
  const [editNote, setEditNote] = useState('');
  const [editFatherName, setEditFatherName] = useState('');
  const [editMotherName, setEditMotherName] = useState('');
  const [editPhone, setEditPhone] = useState('');

  const [uploadStatus, setUploadStatus] = useState(null);
  const [photoGalleryOpen, setPhotoGalleryOpen] = useState(false);
  const [singlePhotoStudent, setSinglePhotoStudent] = useState(null);

  // Pause background rail animations & prevent background scroll chaining while modal is open (smooth 60fps PC + Mobile scroll)
  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return undefined;
    document.body.classList.add('student-master-modal-open');
    return () => {
      document.body.classList.remove('student-master-modal-open');
    };
  }, [isOpen]);

  // Build resilient enrichment lookup: baseline datasets first, overlaid with saved year records,
  // plus Khmer skeleton & high-precision fuzzy fallback so minor spelling differences never leave columns blank.
  const studentDetailLookup = useMemo(() => {
    const exactMap = new Map();
    const skelMap = new Map();
    const entries = [];
    if (!isOpen) return { exactMap, skelMap, entries };

    const yearDigits = String(activeYear || '2026').replace(/[^0-9]/g, '') || '2026';
    const profileRec = adminReports?.[`student-history-profiles-${yearDigits}`];
    const savedProfileBuckets = profileRec && profileRec.studentProfilesV1 ? profileRec : null;
    const schoolRec = adminReports?.[`school-classroom-admin-${yearDigits}`];
    const savedSchoolStudents = schoolRec?.stats?.students || schoolRec?.primaryStats?.students || null;

    const pickStr = (primary, fallback) => {
      const p = String(primary || '').trim();
      if (p) return p;
      return String(fallback || '').trim();
    };

    const ingest = (buckets, overrideExisting = false) => {
      if (!buckets) return;
      ['k', 'g1', 'g2', 'g3'].forEach((bKey) => {
        (buckets?.[bKey] || []).forEach((row) => {
          const key = normalizeStudentNameKey(row?.name);
          if (!key) return;
          const prev = exactMap.get(key) || {};
          exactMap.set(key, {
            name: pickStr(overrideExisting ? row.name : prev.name, overrideExisting ? prev.name : row.name),
            gradeKey: overrideExisting ? bKey : (prev.gradeKey || bKey),
            officialGender: pickStr(overrideExisting ? row.gender : prev.officialGender, overrideExisting ? prev.officialGender : row.gender) || 'បព្វជិត',
            dob: pickStr(overrideExisting ? row.dob : prev.dob, overrideExisting ? prev.dob : row.dob),
            age: pickStr(overrideExisting ? row.age : prev.age, overrideExisting ? prev.age : row.age),
            village: pickStr(overrideExisting ? row.village : prev.village, overrideExisting ? prev.village : row.village),
            commune: pickStr(overrideExisting ? row.commune : prev.commune, overrideExisting ? prev.commune : row.commune),
            district: pickStr(overrideExisting ? row.district : prev.district, overrideExisting ? prev.district : row.district),
            province: pickStr(overrideExisting ? row.province : prev.province, overrideExisting ? prev.province : row.province),
            note: pickStr(overrideExisting ? row.note : prev.note, overrideExisting ? prev.note : row.note),
            fatherName: pickStr(overrideExisting ? row.fatherName : prev.fatherName, overrideExisting ? prev.fatherName : row.fatherName),
            motherName: pickStr(overrideExisting ? row.motherName : prev.motherName, overrideExisting ? prev.motherName : row.motherName),
            fatherVillage: pickStr(overrideExisting ? row.fatherVillage : prev.fatherVillage, overrideExisting ? prev.fatherVillage : row.fatherVillage),
            fatherCommune: pickStr(overrideExisting ? row.fatherCommune : prev.fatherCommune, overrideExisting ? prev.fatherCommune : row.fatherCommune),
            fatherDistrict: pickStr(overrideExisting ? row.fatherDistrict : prev.fatherDistrict, overrideExisting ? prev.fatherDistrict : row.fatherDistrict),
            fatherProvince: pickStr(overrideExisting ? row.fatherProvince : prev.fatherProvince, overrideExisting ? prev.fatherProvince : row.fatherProvince),
            motherVillage: pickStr(overrideExisting ? row.motherVillage : prev.motherVillage, overrideExisting ? prev.motherVillage : row.motherVillage),
            motherCommune: pickStr(overrideExisting ? row.motherCommune : prev.motherCommune, overrideExisting ? prev.motherCommune : row.motherCommune),
            motherDistrict: pickStr(overrideExisting ? row.motherDistrict : prev.motherDistrict, overrideExisting ? prev.motherDistrict : row.motherDistrict),
            motherProvince: pickStr(overrideExisting ? row.motherProvince : prev.motherProvince, overrideExisting ? prev.motherProvince : row.motherProvince),
            guardianVillage: pickStr(overrideExisting ? row.guardianVillage : prev.guardianVillage, overrideExisting ? prev.guardianVillage : row.guardianVillage),
            guardianCommune: pickStr(overrideExisting ? row.guardianCommune : prev.guardianCommune, overrideExisting ? prev.guardianCommune : row.guardianCommune),
            guardianDistrict: pickStr(overrideExisting ? row.guardianDistrict : prev.guardianDistrict, overrideExisting ? prev.guardianDistrict : row.guardianDistrict),
            guardianProvince: pickStr(overrideExisting ? row.guardianProvince : prev.guardianProvince, overrideExisting ? prev.guardianProvince : row.guardianProvince),
            studentId: pickStr(overrideExisting ? row.studentId : prev.studentId, overrideExisting ? prev.studentId : row.studentId),
            guardianPhone: pickStr(overrideExisting ? row.guardianPhone : prev.guardianPhone, overrideExisting ? prev.guardianPhone : row.guardianPhone),
            secondaryPhone: pickStr(overrideExisting ? row.secondaryPhone : prev.secondaryPhone, overrideExisting ? prev.secondaryPhone : row.secondaryPhone),
            thirdPhone: pickStr(overrideExisting ? row.thirdPhone : prev.thirdPhone, overrideExisting ? prev.thirdPhone : row.thirdPhone),
            monkRank: pickStr(overrideExisting ? row.monkRank : prev.monkRank, overrideExisting ? prev.monkRank : row.monkRank),
            templeName: pickStr(overrideExisting ? row.templeName : prev.templeName, overrideExisting ? prev.templeName : row.templeName),
            studyPlace: pickStr(overrideExisting ? row.studyPlace : prev.studyPlace, overrideExisting ? prev.studyPlace : row.studyPlace),
            studentRole: pickStr(overrideExisting ? row.studentRole : prev.studentRole, overrideExisting ? prev.studentRole : row.studentRole),
            photoUrl: pickStr(overrideExisting ? row.photoUrl : prev.photoUrl, overrideExisting ? prev.photoUrl : row.photoUrl),
            enrollFormPhotoUrl: pickStr(overrideExisting ? row.enrollFormPhotoUrl : prev.enrollFormPhotoUrl, overrideExisting ? prev.enrollFormPhotoUrl : row.enrollFormPhotoUrl),
            birthCertPhotoUrl: pickStr(overrideExisting ? row.birthCertPhotoUrl : prev.birthCertPhotoUrl, overrideExisting ? prev.birthCertPhotoUrl : row.birthCertPhotoUrl)
          });
        });
      });
    };

    // Baseline datasets first so no student ever loses DOB/birthplace when saved records are partial
    ingest(INITIAL_STUDENT_PROFILES_2026, false);
    ingest(INITIAL_PRIMARY_STATS_2026.students, true);
    // Overlay saved user records (non-empty fields override baseline; empty fields never erase baseline)
    if (savedProfileBuckets) ingest(savedProfileBuckets, true);
    if (savedSchoolStudents) ingest(savedSchoolStudents, true);

    exactMap.forEach((val) => {
      entries.push(val);
      const sk = normalizeKhmerHandwritingSkeleton(val.name);
      if (sk) {
        if (!skelMap.has(sk)) skelMap.set(sk, []);
        skelMap.get(sk).push(val);
      }
    });

    return { exactMap, skelMap, entries };
  }, [isOpen, adminReports, activeYear]);

  // Always sort active students cleanly by Grade (មត្តេយ្យ -> ១ -> ២ -> ៣) then Khmer alphabetical, enriched with 9 official columns
  const sortedStudents = useMemo(() => {
    if (!isOpen) return [];
    const { exactMap, skelMap, entries } = studentDetailLookup;

    const findBestDetail = (s) => {
      const rawCandidates = [s.name, ...(Array.isArray(s.aliases) ? s.aliases : [])].filter(Boolean);
      // 1. Exact stripped-space match
      for (const raw of rawCandidates) {
        const k = normalizeStudentNameKey(raw);
        if (k && exactMap.has(k)) return exactMap.get(k);
      }
      // 2. Khmer handwriting skeleton match (diacritic/vowel tolerance)
      const gKey = masterGradeToProfileKey(s.grade);
      for (const raw of rawCandidates) {
        const sk = normalizeKhmerHandwritingSkeleton(raw);
        const hits = sk ? skelMap.get(sk) : null;
        if (hits && hits.length > 0) {
          const sameGrade = hits.find((h) => h.gradeKey === gKey);
          if (sameGrade) return sameGrade;
          if (hits.length === 1) return hits[0];
        }
      }
      // 3. High-precision fuzzy fallback (e.g. ឆេងអាន ឈាងហេង <-> ឆេងអាន ឈងហេង, ថេង សុខលីន <-> ផេង សុខលីន)
      let best = null;
      let bestScore = 0;
      for (const entry of entries) {
        let maxSim = 0;
        for (const raw of rawCandidates) {
          const sim = computeKhmerNameSimilarity(raw, entry.name);
          if (sim > maxSim) maxSim = sim;
        }
        if (maxSim >= 0.84) {
          const rankScore = maxSim + (entry.gradeKey === gKey ? 0.04 : 0);
          if (rankScore > bestScore) {
            bestScore = rankScore;
            best = entry;
          }
        }
      }
      return best;
    };

    const nonEmpty = (val, fallback = '') => {
      const t = String(val ?? '').trim();
      return t ? t : String(fallback ?? '').trim();
    };

    return sortStudentMasterList(students).map((s) => {
      const ref = findBestDetail(s);
      return {
        ...s,
        officialGender: nonEmpty(s.officialGender, normalizeOfficialGender(ref?.officialGender || s.gender)),
        dob: nonEmpty(s.dob, ref?.dob),
        age: nonEmpty(s.age, ref?.age),
        village: nonEmpty(s.village, ref?.village),
        commune: nonEmpty(s.commune, ref?.commune),
        district: nonEmpty(s.district, ref?.district),
        province: nonEmpty(s.province, ref?.province),
        note: s.note !== undefined ? s.note : (ref?.note || ''),
        fatherName: nonEmpty(s.fatherName, ref?.fatherName),
        motherName: nonEmpty(s.motherName, ref?.motherName),
        fatherVillage: nonEmpty(s.fatherVillage, ref?.fatherVillage),
        fatherCommune: nonEmpty(s.fatherCommune, ref?.fatherCommune),
        fatherDistrict: nonEmpty(s.fatherDistrict, ref?.fatherDistrict),
        fatherProvince: nonEmpty(s.fatherProvince, ref?.fatherProvince),
        motherVillage: nonEmpty(s.motherVillage, ref?.motherVillage),
        motherCommune: nonEmpty(s.motherCommune, ref?.motherCommune),
        motherDistrict: nonEmpty(s.motherDistrict, ref?.motherDistrict),
        motherProvince: nonEmpty(s.motherProvince, ref?.motherProvince),
        guardianVillage: nonEmpty(s.guardianVillage, ref?.guardianVillage),
        guardianCommune: nonEmpty(s.guardianCommune, ref?.guardianCommune),
        guardianDistrict: nonEmpty(s.guardianDistrict, ref?.guardianDistrict),
        guardianProvince: nonEmpty(s.guardianProvince, ref?.guardianProvince),
        studentId: nonEmpty(s.studentId, ref?.studentId),
        guardianPhone: nonEmpty(s.guardianPhone, ref?.guardianPhone),
        secondaryPhone: nonEmpty(s.secondaryPhone, ref?.secondaryPhone),
        thirdPhone: nonEmpty(s.thirdPhone, ref?.thirdPhone),
        monkRank: nonEmpty(s.monkRank, ref?.monkRank),
        templeName: nonEmpty(s.templeName, ref?.templeName),
        studyPlace: nonEmpty(s.studyPlace, ref?.studyPlace),
        studentRole: nonEmpty(s.studentRole, ref?.studentRole),
        photoUrl: nonEmpty(s.photoUrl, ref?.photoUrl),
        enrollFormPhotoUrl: nonEmpty(s.enrollFormPhotoUrl, ref?.enrollFormPhotoUrl),
        birthCertPhotoUrl: nonEmpty(s.birthCertPhotoUrl, ref?.birthCertPhotoUrl)
      };
    });
  }, [isOpen, students, studentDetailLookup]);

  const sortedGraduated = useMemo(() => {
    return [...(graduatedStudents || [])].sort((a, b) => {
      const yDiff = Number(b?.graduatedYear || 0) - Number(a?.graduatedYear || 0);
      if (yDiff !== 0) return yDiff;
      return String(a?.name || '').localeCompare(String(b?.name || ''), 'km');
    });
  }, [graduatedStudents]);

  // Count students per grade
  const gradeCounts = useMemo(() => {
    const counts = { all: sortedStudents.length, 'មត្តេយ្យ': 0, '១': 0, '២': 0, '៣': 0 };
    sortedStudents.forEach((s) => {
      const norm = normalizeStudentGrade(s.grade);
      if (counts[norm] !== undefined) counts[norm] += 1;
    });
    return counts;
  }, [sortedStudents]);

  // Summarize pending Test Result draft changes across all 4 applied grades
  const draftSummary = useMemo(() => {
    let total = 0;
    let up = 0;
    let down = 0;
    let graduated = 0;
    const byAppliedGrade = { 'មត្តេយ្យ': 0, '១': 0, '២': 0, '៣': 0 };
    const byId = new Map(sortedStudents.map((s) => [s.id, s]));
    Object.entries(draftGrades).forEach(([id, target]) => {
      const stu = byId.get(id);
      if (!stu) return;
      const currNorm = normalizeStudentGrade(stu.grade);
      if (!target || target === currNorm) return;
      total += 1;
      if (byAppliedGrade[currNorm] !== undefined) byAppliedGrade[currNorm] += 1;
      if (target === 'graduated') {
        graduated += 1;
      } else {
        const diff = getGradeRank(target) - getGradeRank(currNorm);
        if (diff > 0) up += 1;
        else if (diff < 0) down += 1;
      }
    });
    return { total, up, down, graduated, byAppliedGrade };
  }, [draftGrades, sortedStudents]);

  const filteredStudents = useMemo(() => {
    const byGrade = sortedStudents.filter((s) => {
      const normGrade = normalizeStudentGrade(s.grade);
      return selectedGradeFilter === 'all' || normGrade === selectedGradeFilter;
    });
    return filterAndRankKhmerSearch(byGrade, searchTerm, (s) => [
      s.name,
      s.studentId,
      s.grade,
      normalizeStudentGrade(s.grade),
      s.dob,
      s.commune,
      s.district,
      s.province,
      s.note,
      s.fatherName,
      s.motherName,
      s.guardianPhone
    ]);
  }, [sortedStudents, selectedGradeFilter, searchTerm]);

  const filteredGraduated = useMemo(() => {
    return filterAndRankKhmerSearch(sortedGraduated, searchTerm, (s) => [
      s.name,
      s.studentId || s.archivedProfile?.studentId,
      s.fatherName,
      s.motherName,
      s.guardianPhone,
      s.graduatedYear,
      s.graduationReason
    ]);
  }, [sortedGraduated, searchTerm]);

  const photoGalleryClassTabs = useMemo(() => {
    const knownGrades = new Set(OFFICIAL_CLASS_SHEETS.map((c) => c.grade));
    const tabs = OFFICIAL_CLASS_SHEETS.map((cls) => ({
      id: cls.key,
      label: cls.classLabel,
      short: cls.sheetShort,
      students: sortedStudents.filter((s) => normalizeStudentGrade(s.grade) === cls.grade)
    }));
    const otherStudents = sortedStudents.filter((s) => !knownGrades.has(normalizeStudentGrade(s.grade)));
    if (otherStudents.length > 0) {
      tabs.push({
        id: 'other',
        label: 'ថ្នាក់ផ្សេងៗ',
        short: 'ផ្សេងៗ',
        students: otherStudents
      });
    }
    return tabs;
  }, [sortedStudents]);

  const handleUpdateMasterStudentPhoto = (student, nextPhotoUrl) => {
    if (!student) return;
    const baseStudent = students.find((s) => s.id === student.id) || student;
    const updatedList = students.map((s) =>
      s.id === student.id ? { ...s, photoUrl: nextPhotoUrl || '' } : s
    );
    const updatedStudent = { ...baseStudent, photoUrl: nextPhotoUrl || '' };
    onUpdateStudents(updatedList, {
      syncChanges: [
        {
          type: 'update',
          previousName: baseStudent.name,
          student: updatedStudent
        }
      ]
    });
    if (singlePhotoStudent && singlePhotoStudent.id === student.id) {
      setSinglePhotoStudent(updatedStudent);
    }
    setUploadStatus({
      type: 'success',
      msg: nextPhotoUrl
        ? `បានរក្សាទុករូបថត ៤×៦ របស់ «${baseStudent.name}» រួចរាល់!`
        : `បានលុបរូបថតរបស់ «${baseStudent.name}» រួចរាល់!`
    });
  };

  const handleUpdateMasterStudentDocPhoto = (student, docField, nextPhotoUrl) => {
    if (!student || (docField !== 'birthCertPhotoUrl' && docField !== 'enrollFormPhotoUrl')) return;
    const baseStudent = students.find((s) => s.id === student.id) || student;
    const updatedList = students.map((s) =>
      s.id === student.id ? { ...s, [docField]: nextPhotoUrl || '' } : s
    );
    const updatedStudent = { ...baseStudent, [docField]: nextPhotoUrl || '' };
    onUpdateStudents(updatedList, {
      syncChanges: [
        {
          type: 'update',
          previousName: baseStudent.name,
          student: updatedStudent
        }
      ]
    });
    const label = docField === 'enrollFormPhotoUrl' ? 'ពាក្យសុំចុះឈ្មោះ' : 'សំបុត្រកំណើត';
    setUploadStatus({
      type: 'success',
      msg: nextPhotoUrl
        ? `បានរក្សាទុករូប${label} របស់ «${baseStudent.name}» រួចរាល់!`
        : `បានលុបរូប${label} របស់ «${baseStudent.name}» រួចរាល់!`
    });
  };

  if (!isOpen) return null;

  const handleRequestClose = () => {
    if (draftSummary.total > 0) {
      if (
        !window.confirm(
          `បងមានលទ្ធផល Test ចំនួន ${toKhmerDigits(draftSummary.total)} អង្គ មិនទាន់ចុច «សម្រេចលទ្ធផល Test» ទេ។\nចង់បិទដោយមិនរក្សាទុកមែនទេ?`
        )
      ) {
        return;
      }
      setDraftGrades({});
    }
    onClose();
  };

  const handlePickDraftGrade = (student, targetGrade) => {
    const currNorm = normalizeStudentGrade(student.grade);
    setDraftGrades((prev) => {
      const next = { ...prev };
      if (!targetGrade || targetGrade === currNorm) {
        delete next[student.id];
      } else if (prev[student.id] === targetGrade && targetGrade === 'graduated') {
        delete next[student.id];
      } else {
        next[student.id] = targetGrade;
      }
      return next;
    });
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setUploadStatus({ type: 'loading', msg: 'កំពុងអានឯកសារ Excel/CSV...' });
      const parsed = await parseStudentFile(file);
      if (parsed.length === 0) {
        setUploadStatus({ type: 'error', msg: 'មិនឃើញទិន្នន័យឈ្មោះសិស្សក្នុងឯកសារនេះទេ សូមពិនិត្យមើល Header ឡើងវិញ។' });
      } else {
        const combined = [...sortedStudents];
        const syncChanges = [];
        let addedCount = 0;
        let updatedParents = 0;
        parsed.forEach((p) => {
          const compactNew = normalizeStudentNameKey(p.name);
          if (!compactNew) return;
          const existingIdx = combined.findIndex((existing) => normalizeStudentNameKey(existing.name) === compactNew);
          if (existingIdx < 0) {
            const addedStudent = {
              ...p,
              grade: normalizeStudentGrade(p.grade) || '៣'
            };
            combined.push(addedStudent);
            syncChanges.push({ type: 'upsert', student: addedStudent });
            addedCount++;
          } else if (p.fatherName || p.motherName || p.guardianPhone) {
            const mergedStudent = {
              ...combined[existingIdx],
              ...(p.fatherName ? { fatherName: p.fatherName } : {}),
              ...(p.motherName ? { motherName: p.motherName } : {}),
              ...(p.guardianPhone ? { guardianPhone: toArabicDigits(p.guardianPhone).trim() } : {})
            };
            combined[existingIdx] = mergedStudent;
            syncChanges.push({ type: 'update', previousName: combined[existingIdx].name, student: mergedStudent });
            updatedParents++;
          }
        });
        const finalSorted = sortStudentMasterList(combined);
        onUpdateStudents(finalSorted, syncChanges.length > 0 ? { syncChanges } : null);
        setUploadStatus({
          type: 'success',
          msg: `បានបញ្ចូលថ្មី ${toKhmerDigits(addedCount)} អង្គ${updatedParents > 0 ? ` និងបន្ថែមព័ត៌មានឪពុកម្ដាយ ${toKhmerDigits(updatedParents)} អង្គ` : ''} (សរុប ${toKhmerDigits(finalSorted.length)} អង្គ)!`
        });
      }
    } catch (err) {
      console.error(err);
      setUploadStatus({ type: 'error', msg: 'មានបញ្ហាក្នុងការអាន File: ' + err.message });
    } finally {
      e.target.value = '';
    }
  };

  const handleExportExcel = async () => {
    try {
      const yNum = parseInt(String(activeYear || '2026').replace(/[^0-9]/g, ''), 10) || 2026;
      const beStr = toKhmerDigits(getBuddhistEra(yNum));
      const zodiac = getKhmerZodiac(yNum);
      const sak = getKhmerSak(yNum);
      const academicYearRange = `${toKhmerDigits(yNum)}-${toKhmerDigits(yNum + 1)}`;
      const excelSignatures = {
        leftSeen: 'បានឃើញ និងឯកភាព',
        leftLunar: `ថ្ងៃ............... ខែ............. ឆ្នាំ${zodiac} ${sak} ព.ស.${beStr}`,
        leftSolar: `ត្រូវនឹងថ្ងៃទី......... ខែ......... ឆ្នាំ${toKhmerDigits(yNum)}`,
        leftTitle: 'នាយកសាលា',
        rightLunar: `ថ្ងៃ............... ខែ............. ឆ្នាំ${zodiac} ${sak} ព.ស.${beStr}`,
        rightSolar: `ត្រូវនឹងថ្ងៃទី......... ខែ......... ឆ្នាំ${toKhmerDigits(yNum)}`,
        rightTitle: 'អ្នកធ្វើតារាង'
      };
      const sheets = OFFICIAL_CLASS_SHEETS.map((cls) => {
        const classRows = sortedStudents.filter((s) => normalizeStudentGrade(s.grade) === cls.grade);
        return {
          sheetName: `សមណសិស្ស_${cls.sheetShort}`,
          orientation: 'portrait',
          leftHeaderLines: ['ក្រសួងធម្មការនិងសាសនា', 'មន្ទីរធម្មការនិងសាសនាខេត្តកំពង់ចាម'],
          titleLines: [
            `បញ្ជីរាយព្រះនាម-នាមសមណសិស្ស/សិស្ស ${cls.classLabel}`,
            `សម្រាប់ឆ្នាំសិក្សា ព.ស.${beStr} គ.ស.${academicYearRange}`
          ],
          colWidths: [6, 22, 10, 13, 7, 15, 15, 15, 13],
          headerRows: [
            [
              { text: 'ល.រ', rowSpan: 2 },
              { text: 'គោត្តនាម-នាម', rowSpan: 2 },
              { text: 'ភេទ', rowSpan: 2 },
              { text: 'ថ្ងៃខែឆ្នាំកំណើត', rowSpan: 2 },
              { text: 'អាយុ', rowSpan: 2 },
              { text: 'ទីកន្លែងកំណើត', colSpan: 3 },
              { text: 'ផ្សេងៗ', rowSpan: 2 }
            ],
            [
              { text: 'ឃុំ/សង្កាត់', sub: true },
              { text: 'ក្រុង/ស្រុក', sub: true },
              { text: 'រាជធានី/ខេត្ត', sub: true }
            ]
          ],
          colAligns: ['center', 'left', 'center', 'center', 'center', 'center', 'center', 'center', 'center'],
          rows: classRows.map((r, i) => [
            toKhmerDigits(i + 1),
            r.name || '',
            r.officialGender || 'បព្វជិត',
            toKhmerDigits(r.dob || ''),
            toKhmerDigits(r.age || ''),
            r.commune || '',
            r.district || '',
            r.province || '',
            r.note || ''
          ]),
          signatures: excelSignatures
        };
      });
      await exportMultiSheetAdminExcel(
        sheets,
        `បញ្ជីសមណសិស្ស_៤ថ្នាក់_${activeYear}.xlsx`
      );
    } catch (err) {
      console.error('Export student master error:', err);
      setUploadStatus({ type: 'error', msg: 'មិនអាចទាញយកឯកសារ Excel បានទេ៖ ' + err.message });
    }
  };

  const handleDownloadWord = async () => {
    try {
      const yNum = parseInt(String(activeYear || '2026').replace(/[^0-9]/g, ''), 10) || 2026;
      const beStr = toKhmerDigits(getBuddhistEra(yNum));
      const zodiac = getKhmerZodiac(yNum);
      const sak = getKhmerSak(yNum);
      const academicYearRange = `${toKhmerDigits(yNum)}-${toKhmerDigits(yNum + 1)}`;
      const activeSheetMeta = OFFICIAL_CLASS_SHEETS.find((c) => c.grade === selectedGradeFilter);
      const classHeading = activeSheetMeta ? activeSheetMeta.classLabel : 'ទាំង ៤ ថ្នាក់';
      await exportGenericAdminDocToWord({
        fileName: `បញ្ជីសមណសិស្ស_${activeSheetMeta ? activeSheetMeta.sheetShort : '៤ថ្នាក់'}_${activeYear}.docx`,
        orientation: 'portrait',
        mobileWysiwyg: isMobile,
        leftHeaderLines: ['ក្រសួងធម្មការនិងសាសនា', 'មន្ទីរធម្មការនិងសាសនាខេត្តកំពង់ចាម'],
        titleLines: [
          `បញ្ជីរាយព្រះនាម-នាមសមណសិស្ស/សិស្ស នៅសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង (${classHeading})`,
          `សម្រាប់ឆ្នាំសិក្សា ព.ស.${beStr} គ.ស.${academicYearRange}`
        ],
        table: {
          fontSizePt: 8.6,
          headerFontSizePt: 8.2,
          colPercents: [4.5, 20, 8, 12, 5.5, 13.5, 13.5, 13.5, 9.5],
          headerRows: [
            [
              { text: 'ល.រ', rowSpan: 2 },
              { text: 'គោត្តនាម-នាម', rowSpan: 2 },
              { text: 'ភេទ', rowSpan: 2 },
              { text: 'ថ្ងៃខែឆ្នាំកំណើត', rowSpan: 2 },
              { text: 'អាយុ', rowSpan: 2 },
              { text: 'ទីកន្លែងកំណើត', colSpan: 3 },
              { text: 'ផ្សេងៗ', rowSpan: 2 }
            ],
            [
              { text: 'ឃុំ/សង្កាត់', sub: true },
              { text: 'ក្រុង/ស្រុក', sub: true },
              { text: 'រាជធានី/ខេត្ត', sub: true }
            ]
          ],
          rows: filteredStudents.map((r, i) => [
            { text: toKhmerDigits(i + 1), align: 'center' },
            { text: r.name || '', align: 'left' },
            { text: r.officialGender || 'បព្វជិត', align: 'center' },
            { text: toKhmerDigits(r.dob || ''), align: 'center' },
            { text: toKhmerDigits(r.age || ''), align: 'center' },
            { text: r.commune || '', align: 'center' },
            { text: r.district || '', align: 'center' },
            { text: r.province || '', align: 'center' },
            { text: r.note || '', align: 'center' }
          ])
        },
        signatures: {
          leftLines: [
            { text: 'បានឃើញ និងឯកភាព', moul: true },
            { text: `ថ្ងៃ............... ខែ............. ឆ្នាំ${zodiac} ${sak} ព.ស.${beStr}` },
            { text: `ត្រូវនឹងថ្ងៃទី......... ខែ......... ឆ្នាំ${toKhmerDigits(yNum)}` },
            { text: 'នាយកសាលា', moul: true, spaceBefore: 40 }
          ],
          rightLines: [
            { text: `ថ្ងៃ............... ខែ............. ឆ្នាំ${zodiac} ${sak} ព.ស.${beStr}` },
            { text: `ត្រូវនឹងថ្ងៃទី......... ខែ......... ឆ្នាំ${toKhmerDigits(yNum)}` },
            { text: 'អ្នកធ្វើតារាង', moul: true, spaceBefore: 40 }
          ]
        }
      });
    } catch (err) {
      console.error('Export student master Word error:', err);
      setUploadStatus({ type: 'error', msg: 'មិនអាចទាញយកឯកសារ Word បានទេ៖ ' + err.message });
    }
  };

  const handleDownloadPdf = async () => {
    const el = document.getElementById('printable-student-master-document');
    if (!el) return;
    setIsExportingPdf(true);
    try {
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const activeSheetMeta = OFFICIAL_CLASS_SHEETS.find((c) => c.grade === selectedGradeFilter);
      const fileName = `បញ្ជីសមណសិស្ស_${activeSheetMeta ? activeSheetMeta.sheetShort : '៤ថ្នាក់'}_${activeYear}.pdf`;
      await exportElementToPdf(el, fileName, { isMobile });
    } catch (err) {
      alert(err?.message || 'មិនអាចបង្កើតឯកសារ PDF បានទេ!');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handlePrintSheet = async () => {
    const el = document.getElementById('printable-student-master-document');
    if (!el) return;
    if (isMobile) {
      await handleDownloadPdf();
      return;
    }
    // Isolated PC Print Portal so ONLY the active modal A4 document prints (Rule 11 & Rule 24 anti-clash guard)
    const oldPortal = document.getElementById('student-master-print-portal');
    const oldStyle = document.getElementById('student-master-print-style');
    if (oldPortal) oldPortal.remove();
    if (oldStyle) oldStyle.remove();

    const hideBrowserMarginBoxes =
      '@top-left { content: ""; } @top-center { content: ""; } @top-right { content: ""; } ' +
      '@bottom-left { content: ""; } @bottom-center { content: ""; } @bottom-right { content: ""; }';

    const styleEl = document.createElement('style');
    styleEl.id = 'student-master-print-style';
    styleEl.textContent = `
      @page { size: A4 portrait; margin: 12mm; ${hideBrowserMarginBoxes} }
      @page student-master-a4 { size: A4 portrait; margin: 12mm; ${hideBrowserMarginBoxes} }
      @media screen { #student-master-print-portal { display: none !important; } }
      @media print {
        html, body {
          margin: 0 !important;
          padding: 0 !important;
          background: #ffffff !important;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        html body > *:not(#student-master-print-portal),
        html body.has-unified-print-stage > *:not(#student-master-print-portal),
        html body.has-unified-print-stage > #agy-unified-print-stage {
          display: none !important;
        }
        html body > #student-master-print-portal#student-master-print-portal,
        html body.has-unified-print-stage > #student-master-print-portal#student-master-print-portal {
          page: student-master-a4;
          display: block !important;
          visibility: visible !important;
          position: static !important;
          width: 100% !important;
          margin: 0 !important;
          padding: 0 !important;
          background: #ffffff !important;
        }
        #student-master-print-portal .printable-document {
          box-shadow: none !important;
          margin: 0 !important;
          padding: 0 !important;
          width: 100% !important;
          min-height: auto !important;
          background: #ffffff !important;
          color: #000000 !important;
        }
        #student-master-print-portal table,
        #student-master-print-portal thead,
        #student-master-print-portal tbody,
        #student-master-print-portal tr,
        #student-master-print-portal th,
        #student-master-print-portal td {
          background: transparent !important;
          background-color: transparent !important;
        }
        #student-master-print-portal table.official-grid {
          width: 100% !important;
        }
        #student-master-print-portal .no-print { display: none !important; }
      }
    `;
    const portal = document.createElement('div');
    portal.id = 'student-master-print-portal';
    const clone = el.cloneNode(true);
    clone.removeAttribute('id');
    clone.querySelectorAll('.no-print').forEach((n) => n.remove());
    portal.appendChild(clone);

    const clearGlobalUnifiedStage = () => {
      document.body.classList.remove('has-unified-print-stage');
      const unified = document.getElementById('agy-unified-print-stage');
      if (unified) unified.remove();
      if (styleEl.parentNode) document.head.appendChild(styleEl);
    };

    document.head.appendChild(styleEl);
    document.body.appendChild(portal);
    clearGlobalUnifiedStage();

    const cleanup = () => {
      portal.remove();
      styleEl.remove();
      window.removeEventListener('beforeprint', clearGlobalUnifiedStage);
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('beforeprint', clearGlobalUnifiedStage);
    window.addEventListener('afterprint', cleanup);
    void document.documentElement.offsetHeight;
    requestAnimationFrame(() => requestAnimationFrame(() => window.print()));
  };

  const handleExportGraduatedExcel = async () => {
    try {
      const XLSX = await import('xlsx');
      const rows = sortedGraduated.map((s, idx) => ({
        'ល.រ': idx + 1,
        'គោត្តនាម-និងនាម': s.name || '',
        'ពីថ្នាក់': getGradeBadgeStyle(s.graduatedFromGrade || s.grade).label,
        'ឆ្នាំបញ្ចប់': s.graduatedYear || '',
        'មូលហេតុ': s.graduationReason || 'បញ្ចប់ថ្នាក់ទី ៣',
        'ឈ្មោះឪពុក': s.fatherName || '',
        'ឈ្មោះម្ដាយ': s.motherName || '',
        'លេខទូរសព្ទ': s.guardianPhone || ''
      }));
      const ws = XLSX.utils.json_to_sheet(rows);
      ws['!cols'] = [{ wch: 7 }, { wch: 24 }, { wch: 14 }, { wch: 12 }, { wch: 18 }, { wch: 20 }, { wch: 20 }, { wch: 15 }];
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'បញ្ចប់ការសិក្សា');
      const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
      triggerBlobDownload(
        new Uint8Array(wbout),
        `បញ្ជីសមណសិស្សបញ្ចប់ការសិក្សា_${sortedGraduated.length}_អង្គ.xlsx`,
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
    } catch (err) {
      console.error('Export graduated error:', err);
      setUploadStatus({ type: 'error', msg: 'មិនអាចទាញយកឯកសារ Excel បានទេ៖ ' + err.message });
    }
  };

  const handleAddStudent = (e) => {
    e.preventDefault();
    const cleanName = newName.trim().replace(/\s+/g, ' ');
    if (!cleanName) return;

    const compactTarget = normalizeStudentNameKey(cleanName);
    const duplicate = sortedStudents.find((s) => normalizeStudentNameKey(s.name) === compactTarget);
    if (duplicate) {
      const dupGradeLabel = getGradeBadgeStyle(duplicate.grade).label;
      setUploadStatus({
        type: 'error',
        msg: `ឈ្មោះ «${duplicate.name}» មានក្នុងបញ្ជីរួចហើយ (${dupGradeLabel})!`
      });
      return;
    }

    const normGrade = normalizeStudentGrade(newGrade) || 'មត្តេយ្យ';
    const newStudent = {
      id: `std-${Date.now()}`,
      name: cleanName,
      grade: normGrade,
      gender: 'សមណសិស្ស',
      officialGender: newOfficialGender || 'បព្វជិត',
      monkStatus: newOfficialGender === 'បព្វជិត' ? 'សាមណេរ' : newOfficialGender,
      ...(newDob.trim() ? { dob: newDob.trim() } : {}),
      ...(newAge.trim() ? { age: toArabicDigits(newAge).trim() } : {}),
      ...(newCommune.trim() ? { commune: newCommune.trim() } : {}),
      ...(newDistrict.trim() ? { district: newDistrict.trim() } : {}),
      ...(newProvince.trim() ? { province: newProvince.trim() } : {}),
      ...(newNote.trim() ? { note: newNote.trim() } : {}),
      ...(newFatherName.trim() ? { fatherName: newFatherName.trim() } : {}),
      ...(newMotherName.trim() ? { motherName: newMotherName.trim() } : {}),
      ...(newPhone.trim() ? { guardianPhone: toArabicDigits(newPhone).trim() } : {})
    };

    const nextSorted = sortStudentMasterList([...students, newStudent]);
    onUpdateStudents(nextSorted, {
      syncChanges: [{ type: 'upsert', student: newStudent }]
    });
    setNewName('');
    setNewDob('');
    setNewAge('');
    setNewCommune('');
    setNewDistrict('');
    setNewProvince('');
    setNewNote('');
    setNewFatherName('');
    setNewMotherName('');
    setNewPhone('');
    setUploadStatus({
      type: 'success',
      msg: `បានបញ្ចូល «${newStudent.name}» (${getGradeBadgeStyle(normGrade).label}) រួចរាល់!`
    });
  };

  const handleStartEdit = (student, focusField = 'name') => {
    setEditingId(student.id);
    setEditFocusField(focusField || 'name');
    setEditName(student.name || '');
    setEditGrade(normalizeStudentGrade(student.grade) || '៣');
    setEditOfficialGender(student.officialGender || 'បព្វជិត');
    setEditDob(student.dob || '');
    setEditAge(student.age || '');
    setEditCommune(student.commune || '');
    setEditDistrict(student.district || '');
    setEditProvince(student.province || '');
    setEditNote(student.note || '');
    setEditFatherName(student.fatherName || '');
    setEditMotherName(student.motherName || '');
    setEditPhone(student.guardianPhone || '');
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditName('');
    setEditDob('');
    setEditAge('');
    setEditCommune('');
    setEditDistrict('');
    setEditProvince('');
    setEditNote('');
    setEditFatherName('');
    setEditMotherName('');
    setEditPhone('');
  };

  const handleSaveEdit = (id) => {
    const cleanName = editName.trim().replace(/\s+/g, ' ');
    if (!cleanName) {
      setUploadStatus({ type: 'error', msg: 'សូមបញ្ចូលឈ្មោះសមណសិស្សឱ្យបានត្រឹមត្រូវ។' });
      return;
    }
    const compactTarget = normalizeStudentNameKey(cleanName);
    const duplicate = sortedStudents.find((s) => s.id !== id && normalizeStudentNameKey(s.name) === compactTarget);
    if (duplicate) {
      setUploadStatus({
        type: 'error',
        msg: `ឈ្មោះ «${duplicate.name}» ជាន់គ្នាជាមួយសិស្សដែលមានស្រាប់ក្នុងបញ្ជី!`
      });
      return;
    }

    const oldStudent = sortedStudents.find((s) => s.id === id);
    const normGrade = normalizeStudentGrade(editGrade) || '៣';
    const updatedStudent = {
      ...oldStudent,
      name: cleanName,
      grade: normGrade,
      officialGender: editOfficialGender || 'បព្វជិត',
      dob: editDob.trim(),
      age: toArabicDigits(editAge).trim(),
      commune: editCommune.trim(),
      district: editDistrict.trim(),
      province: editProvince.trim(),
      note: editNote.trim(),
      fatherName: editFatherName.trim(),
      motherName: editMotherName.trim(),
      guardianPhone: toArabicDigits(editPhone).trim()
    };
    const updatedList = sortStudentMasterList(
      students.map((s) => (s.id === id ? updatedStudent : s))
    );
    onUpdateStudents(updatedList, {
      syncChanges: [
        {
          type: 'update',
          previousName: oldStudent?.name || cleanName,
          previousGrade: normalizeStudentGrade(oldStudent?.grade || normGrade),
          student: updatedStudent
        }
      ]
    });
    handleCancelEdit();
    setUploadStatus({
      type: 'success',
      msg: `បានកែសម្រួល «${cleanName}» (${getGradeBadgeStyle(normGrade).label}) រួចរាល់!`
    });
  };

  const handleDeleteStudent = (student) => {
    const gradeLabel = getGradeBadgeStyle(student.grade).label;
    if (
      window.confirm(
        `តើបងពិតជាចង់លុបឈ្មោះសមណសិស្ស «${student.name}» (${gradeLabel}) ចេញពីបញ្ជីសកម្មមែនទេ?\n• នឹងបាត់ចេញពីបញ្ជីសិស្សសកម្ម និងបញ្ជីប្រឡងសាលាបាលីរងស្វ័យប្រវត្តិ\n• ប្រវត្តិរូបសមណសិស្ស និង រដ្ឋបាលសាលា (សមណសិស្ស ៤ ថ្នាក់) នៅរក្សាទុកជាឯកសារដដែល (ចេញពណ៌សម្គាល់លើអេក្រង់)`
      )
    ) {
      const remaining = sortStudentMasterList(sortedStudents.filter((s) => s.id !== student.id));
      onUpdateStudents(remaining, {
        syncChanges: [{ type: 'remove', previousName: student.name, student }]
      });
      setDraftGrades((prev) => {
        if (!prev[student.id]) return prev;
        const next = { ...prev };
        delete next[student.id];
        return next;
      });
      setUploadStatus({
        type: 'success',
        msg: `បានលុប «${student.name}» ពីបញ្ជីសកម្ម & បាលីរង (រក្សាទុកក្នុងប្រវត្តិរូប & រដ្ឋបាលសាលា ជាពណ៌សម្គាល់)!`
      });
    }
  };

  // =========================================================================
  // STAGE 2: SIMPLE DRAFT-THEN-CONFIRM PLACEMENT TEST RESULTS
  // =========================================================================

  const handleCommitDraftGrades = () => {
    if (draftSummary.total === 0) return;

    if (
      draftSummary.graduated > 0 &&
      !window.confirm(
        `បញ្ជាក់សម្រេចលទ្ធផល Test៖\n• 🎓 បញ្ចប់ការសិក្សា៖ ${toKhmerDigits(draftSummary.graduated)} អង្គ (ផ្ទេរទៅផ្ទាំង «បញ្ចប់ការសិក្សា»)\n${
          draftSummary.up > 0 ? `• ⬆️ ឡើងថ្នាក់៖ ${toKhmerDigits(draftSummary.up)} អង្គ\n` : ''
        }${draftSummary.down > 0 ? `• ⬇️ ចុះថ្នាក់៖ ${toKhmerDigits(draftSummary.down)} អង្គ\n` : ''}\nបន្តរក្សាទុកមែនទេ?`
      )
    ) {
      return;
    }

    const nowIso = new Date().toISOString();
    const gradYear = String(activeYear || new Date().getFullYear()).replace(/[^0-9]/g, '') || '2026';
    const profileRecForIds = adminReports?.[`student-history-profiles-${gradYear}`] || INITIAL_STUDENT_PROFILES_2026;
    let nextAutoIdNum =
      parseInt(computeNextAvailableStudentId(profileRecForIds, [...sortedStudents, ...sortedGraduated]), 10) || 1332;
    let autoAssignedIdsCount = 0;
    const nextActive = [];
    const newlyGraduated = [];
    const syncChanges = [];

    sortedStudents.forEach((s) => {
      const target = draftGrades[s.id];
      const currNorm = normalizeStudentGrade(s.grade);
      if (!target || target === currNorm) {
        nextActive.push(s);
        return;
      }

      if (target === 'graduated') {
        const gradEntry = {
          ...s,
          studentId: s.studentId || '',
          graduatedFromGrade: currNorm || '៣',
          graduatedYear: gradYear,
          graduatedAt: nowIso,
          graduationReason: currNorm === '៣' ? 'បញ្ចប់ថ្នាក់ទី ៣' : 'លាឈប់ / ផ្ទេរសាលា',
          placementDecision: 'graduated'
        };
        delete gradEntry.placementStatus;
        newlyGraduated.push(gradEntry);
        syncChanges.push({
          type: 'graduate',
          previousName: s.name,
          previousGrade: currNorm,
          student: gradEntry
        });
        return;
      }

      const diff = getGradeRank(target) - getGradeRank(currNorm);
      let resolvedStudentId = String(s.studentId || '').trim();
      // Auto-assign next sequential ID ONLY to newly enrolled pending_test students once confirmed!
      if (!resolvedStudentId && s.placementStatus === 'pending_test') {
        resolvedStudentId = String(nextAutoIdNum);
        nextAutoIdNum += 1;
        autoAssignedIdsCount += 1;
      }
      const moved = {
        ...s,
        studentId: resolvedStudentId,
        previousGrade: currNorm,
        grade: target,
        placementDecision: diff > 0 ? 'promoted' : 'demoted'
      };
      delete moved.placementStatus;
      nextActive.push(moved);
      syncChanges.push({
        type: 'move',
        previousName: s.name,
        previousGrade: currNorm,
        newGrade: target,
        markAsOld: diff > 0,
        student: moved
      });
    });

    const updateOptions = { syncChanges };
    if (newlyGraduated.length > 0) {
      updateOptions.graduatedStudents = [...newlyGraduated, ...sortedGraduated];
    }

    onUpdateStudents(sortStudentMasterList(nextActive), updateOptions);
    setDraftGrades({});

    const summaryParts = [];
    if (draftSummary.up > 0) summaryParts.push(`⬆️ ឡើង ${toKhmerDigits(draftSummary.up)} អង្គ`);
    if (draftSummary.down > 0) summaryParts.push(`⬇️ ចុះ ${toKhmerDigits(draftSummary.down)} អង្គ`);
    if (draftSummary.graduated > 0) summaryParts.push(`🎓 ចប់ ${toKhmerDigits(draftSummary.graduated)} អង្គ`);
    if (autoAssignedIdsCount > 0) summaryParts.push(`🏷️ ចេញ ID ថ្មី ${toKhmerDigits(autoAssignedIdsCount)} អង្គ`);
    setUploadStatus({
      type: 'success',
      msg: `បានសម្រេចលទ្ធផល Test រួចរាល់ (${summaryParts.join(' • ')}) — Sync បញ្ជីមេ, ប្រវត្តិរូប (រក្សា ID ដើម) & រដ្ឋបាលសាលា រួចរាល់ (Ctrl+Z ត្រឡប់ក្រោយបាន)!`
    });
  };

  const handleRestoreGraduated = (gradStudent) => {
    const targetGrade = normalizeStudentGrade(gradStudent.graduatedFromGrade || gradStudent.grade) || '៣';
    const compactTarget = normalizeStudentNameKey(gradStudent.name);
    if (sortedStudents.some((s) => normalizeStudentNameKey(s.name) === compactTarget)) {
      setUploadStatus({
        type: 'error',
        msg: `ឈ្មោះ «${gradStudent.name}» មាននៅក្នុងបញ្ជីសកម្មរួចហើយ!`
      });
      return;
    }
    const restored = {
      ...gradStudent,
      grade: targetGrade
    };
    delete restored.placementStatus;
    delete restored.placementDecision;
    delete restored.graduatedAt;
    delete restored.graduatedYear;
    delete restored.graduatedFromGrade;
    delete restored.graduationReason;
    delete restored.archivedProfile;

    const nextActive = sortStudentMasterList([...students, restored]);
    const nextGraduated = sortedGraduated.filter((g) => g.id !== gradStudent.id);
    onUpdateStudents(nextActive, {
      graduatedStudents: nextGraduated,
      syncChanges: [
        {
          type: 'restore',
          student: restored,
          archivedProfile: gradStudent.archivedProfile || null
        }
      ]
    });
    setUploadStatus({
      type: 'success',
      msg: `បានស្ដារ «${gradStudent.name}» ចូល ${getGradeBadgeStyle(targetGrade).label} វិញរួចរាល់!`
    });
  };

  const handleDeleteGraduated = (gradStudent) => {
    if (!window.confirm(`លុបឈ្មោះ «${gradStudent.name}» ចេញពីបញ្ជីបញ្ចប់ការសិក្សាជាអចិន្ត្រៃយ៍មែនទេ?`)) return;
    const nextGraduated = sortedGraduated.filter((g) => g.id !== gradStudent.id);
    onUpdateStudents(sortedStudents, { graduatedStudents: nextGraduated });
    setUploadStatus({ type: 'success', msg: `បានលុប «${gradStudent.name}» ចេញពីបញ្ជីបញ្ចប់ការសិក្សា។` });
  };

  const handleResetDefault = () => {
    if (window.confirm('តើបងពិតជាចង់កំណត់បញ្ជីសិស្សទៅគំរូដើមរបស់សាលាវិញមែនទេ?')) {
      onUpdateStudents(sortStudentMasterList(DEFAULT_STUDENT_MASTER));
      setDraftGrades({});
      setUploadStatus({ type: 'success', msg: 'បានកំណត់ទៅបញ្ជីដើមវិញរួចរាល់!' });
    }
  };

  const filterButtons = [
    { key: 'មត្តេយ្យ', label: isMobile ? 'មត្តេយ្យ' : 'សមណសិស្ស មត្តេយ្យ', count: gradeCounts['មត្តេយ្យ'] },
    { key: '១', label: isMobile ? `ថ្នាក់ទី${toKhmerDigits('1')}` : `សមណសិស្ស ទី${toKhmerDigits('1')}`, count: gradeCounts['១'] },
    { key: '២', label: isMobile ? `ថ្នាក់ទី${toKhmerDigits('2')}` : `សមណសិស្ស ទី${toKhmerDigits('2')}`, count: gradeCounts['២'] },
    { key: '៣', label: isMobile ? `ថ្នាក់ទី${toKhmerDigits('3')}` : `សមណសិស្ស ទី${toKhmerDigits('3')}`, count: gradeCounts['៣'] },
    { key: 'all', label: 'ទាំងអស់', count: gradeCounts.all }
  ];

  const renderParentPhoneMeta = (s) => {
    const parts = [];
    if (s.fatherName) parts.push(`ឪ៖ ${s.fatherName}`);
    if (s.motherName) parts.push(`ម៖ ${s.motherName}`);
    if (s.guardianPhone) parts.push(`📞 ${toKhmerDigits(s.guardianPhone)}`);
    if (parts.length === 0) return null;
    return (
      <div style={{ fontSize: 11.2, color: '#64748b', marginTop: 2, fontWeight: 500, lineHeight: 1.4 }}>
        {parts.join(' • ')}
      </div>
    );
  };

  const yNum = parseInt(String(activeYear || '2026').replace(/[^0-9]/g, ''), 10) || 2026;
  const beStr = toKhmerDigits(getBuddhistEra(yNum));
  const zodiac = getKhmerZodiac(yNum);
  const sak = getKhmerSak(yNum);
  const academicYearRange = `${toKhmerDigits(yNum)}-${toKhmerDigits(yNum + 1)}`;
  const activeSheetMeta = OFFICIAL_CLASS_SHEETS.find((c) => c.grade === selectedGradeFilter);
  const activeClassRightLabel = activeSheetMeta ? activeSheetMeta.classLabel : 'ទាំង ៤ ថ្នាក់';

  const handleOpenSeatingPlanPage = () => {
    // Sync latest enriched students (names + 4x6 photos) to localStorage immediately & Cloud asynchronously
    publishSeatingStudentRoster(activeYear, sortedStudents).catch(() => {});
    const gradeKey =
      selectedGradeFilter && selectedGradeFilter !== 'all'
        ? masterGradeToProfileKey(selectedGradeFilter)
        : '';
    const targetUrl = buildPublicSeatingUrl(activeYear, { gradeKey });
    if (isMobile) {
      window.location.assign(targetUrl);
      return;
    }
    const win = window.open(targetUrl, '_blank');
    if (!win) {
      window.location.assign(targetUrl);
    }
  };

  return (
    <div className="modal-overlay student-master-modal-overlay" onClick={handleRequestClose}>
      <div
        className="modal-content student-master-modal-content"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: isMobile ? '98vw' : 'min(96vw, 1240px)',
          width: '100%'
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: isMobile ? '12px 14px' : '14px 18px',
            borderBottom: '1px solid #e2e8f0',
            background: '#f8fafc',
            gap: 8,
            flexShrink: 0
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: isMobile ? 8 : 10, minWidth: 0, flexWrap: 'wrap', flex: '1 1 auto' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
              <div style={{ background: '#fef3c7', color: '#b45309', padding: isMobile ? 6 : 8, borderRadius: 8, flexShrink: 0 }}>
                <FileSpreadsheet size={isMobile ? 18 : 20} />
              </div>
              <div style={{ minWidth: 0 }}>
                <h2 style={{ fontSize: isMobile ? 13.8 : 16, fontWeight: 700, margin: 0, lineHeight: 1.3 }}>
                  បញ្ជីឈ្មោះសមណសិស្សបច្ចុប្បន្ន
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={handleOpenSeatingPlanPage}
              title="បើកទំព័រប្លង់អង្គុយសមណសិស្សពេញអេក្រង់ (/seating)"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: isMobile ? 4 : 6,
                padding: isMobile ? '6px 10px' : '7px 13px',
                borderRadius: 9,
                border: '1.5px solid #0284c7',
                background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                color: '#ffffff',
                fontSize: isMobile ? 11.8 : 12.8,
                fontWeight: 800,
                fontFamily: 'inherit',
                cursor: 'pointer',
                boxShadow: '0 2px 8px rgba(2, 132, 199, 0.24)',
                whiteSpace: 'nowrap',
                flexShrink: 0
              }}
            >
              <LayoutGrid size={isMobile ? 14 : 15} />
              <span>ប្លង់អង្គុយ</span>
              {!isMobile && <ExternalLink size={12.5} style={{ opacity: 0.9 }} />}
            </button>
          </div>
          <button
            type="button"
            onClick={handleRequestClose}
            style={{ background: 'transparent', padding: 6, borderRadius: 6, color: '#64748b', flexShrink: 0 }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Top 3 Segmented Mode Tabs: បញ្ជីសកម្ម | លទ្ធផល Test សម្រេចថ្នាក់ | បញ្ចប់ការសិក្សា */}
        <div
          role="tablist"
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr 1fr',
            gap: isMobile ? 5 : 8,
            padding: isMobile ? '10px 12px 0' : '12px 18px 0',
            background: '#ffffff',
            flexShrink: 0
          }}
        >
          {[
            {
              id: 'active',
              label: isMobile ? 'សកម្ម' : 'បញ្ជីសមណសិស្សសកម្ម',
              count: sortedStudents.length,
              icon: Users,
              activeBg: '#b45309'
            },
            {
              id: 'placement',
              label: isMobile ? 'លទ្ធផល Test' : 'លទ្ធផល Test សម្រេចថ្នាក់',
              count: draftSummary.total > 0 ? draftSummary.total : null,
              badgeTitle: 'ចំនួនសិស្សដែលបានជ្រើសផ្លាស់ប្ដូរ (មិនទាន់សម្រេច)',
              icon: ArrowUpCircle,
              activeBg: '#0f766e'
            },
            {
              id: 'graduated',
              label: isMobile ? 'សិស្សចប់' : 'បញ្ចប់ការសិក្សា (សិស្សចប់)',
              count: sortedGraduated.length,
              icon: GraduationCap,
              activeBg: '#4f46e5'
            }
          ].map((tab) => {
            const Icon = tab.icon;
            const active = modeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setModeTab(tab.id);
                  setEditingId(null);
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  minWidth: 0,
                  gap: isMobile ? 3 : 6,
                  padding: isMobile ? '7px 4px' : '9px 10px',
                  borderRadius: 9,
                  border: `1.5px solid ${active ? tab.activeBg : '#cbd5e1'}`,
                  background: active ? tab.activeBg : '#f8fafc',
                  color: active ? '#ffffff' : '#334155',
                  fontSize: isMobile ? 11 : 12.8,
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap'
                }}
              >
                <Icon size={isMobile ? 13.5 : 15} style={{ flexShrink: 0 }} />
                <span>{tab.label}</span>
                {tab.count !== null && (
                  <span
                    title={tab.badgeTitle || ''}
                    style={{
                      background: active ? 'rgba(255,255,255,0.24)' : tab.id === 'placement' ? '#fef3c7' : '#e2e8f0',
                      color: active ? '#ffffff' : tab.id === 'placement' ? '#b45309' : '#334155',
                      padding: '0 6px',
                      borderRadius: 999,
                      fontSize: 10.8,
                      fontWeight: 800
                    }}
                  >
                    {toKhmerDigits(tab.count)}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Body (Single GPU-composited opaque scroller for silky smooth PC & Mobile scrolling) */}
        <div
          className="student-master-modal-body"
          style={{
            padding: isMobile ? '12px' : '14px 18px',
            overflowY: 'auto',
            flex: '1 1 auto',
            minHeight: 0,
            background: '#ffffff'
          }}
        >
          <PhotoStorageAlertBanner canEdit={canEdit} isMobile={isMobile} style={{ marginBottom: 8 }} />
          {/* Alert Status */}
          {uploadStatus && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                padding: '8px 12px',
                borderRadius: 8,
                marginBottom: 11,
                fontSize: 12,
                fontWeight: 600,
                background: uploadStatus.type === 'error' ? '#fee2e2' : '#dcfce7',
                color: uploadStatus.type === 'error' ? '#b91c1c' : '#15803d',
                border: `1px solid ${uploadStatus.type === 'error' ? '#fecaca' : '#bbf7d0'}`
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                {uploadStatus.type === 'error' ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
                <span>{uploadStatus.msg}</span>
              </div>
              <button
                type="button"
                onClick={() => setUploadStatus(null)}
                style={{ background: 'transparent', color: 'inherit', padding: 2 }}
              >
                <X size={14} />
              </button>
            </div>
          )}

          {/* ================================================================= */}
          {/* TAB 1: ACTIVE MASTER LIST (Official A4 Table like រដ្ឋបាលសាលា)     */}
          {/* ================================================================= */}
          {modeTab === 'active' && (
            <>
              {/* Unified Action Bar matching រដ្ឋបាលសាលា Screenshot 1 */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexWrap: 'wrap',
                  gap: isMobile ? 6 : 8,
                  marginBottom: 10
                }}
              >
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => setShowAddForm((v) => !v)}
                    style={{
                      background: showAddForm ? '#0f172a' : '#16a34a',
                      color: '#ffffff',
                      border: 'none',
                      padding: isMobile ? '7px 10px' : '8px 13px',
                      borderRadius: 9,
                      fontSize: 12.4,
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5
                    }}
                  >
                    <UserPlus size={14} />
                    <span>{showAddForm ? 'បិទប្រអប់បន្ថែម' : '+ បន្ថែមសិស្ស'}</span>
                  </button>
                )}

                {canEdit && !isMobile && onOpenBirthCertScan && (
                  <button
                    type="button"
                    onClick={onOpenBirthCertScan}
                    style={{
                      background: '#0f766e',
                      color: '#ffffff',
                      border: 'none',
                      padding: isMobile ? '7px 10px' : '8px 12px',
                      borderRadius: 9,
                      fontSize: 12.2,
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5
                    }}
                  >
                    <Camera size={14} />
                    <span>ស្កេនសំបុត្រកំណើត</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setPhotoGalleryOpen(true)}
                  style={{
                    background: '#f5f3ff',
                    color: '#6d28d9',
                    border: '1px solid #c4b5fd',
                    padding: isMobile ? '7px 10px' : '8px 12px',
                    borderRadius: 9,
                    fontSize: 12.2,
                    fontWeight: 800,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5
                  }}
                >
                  <ImageIcon size={14} />
                  <span>{isMobile ? 'រូបសិស្ស' : `រូបសិស្ស (${toKhmerDigits(filteredStudents.filter((x) => isValidPhotoSrc(x.photoUrl)).length)}/${toKhmerDigits(filteredStudents.length)})`}</span>
                </button>

                {canEdit && canUploadExcel && (
                  <label
                    style={{
                      background: '#b45309',
                      color: '#ffffff',
                      padding: isMobile ? '7px 10px' : '8px 12px',
                      borderRadius: 9,
                      fontSize: 12.2,
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5
                    }}
                  >
                    <Upload size={14} />
                    <span>Import Excel</span>
                    <input
                      type="file"
                      accept=".xlsx, .xls, .csv"
                      onChange={handleFileUpload}
                      style={{ display: 'none' }}
                    />
                  </label>
                )}

                <JoinedExportBar
                  isMobile={isMobile}
                  canExportOffice={canUploadExcel}
                  canDownloadPdf={canUploadExcel}
                  onDownloadExcel={handleExportExcel}
                  onDownloadWord={handleDownloadWord}
                  onDownloadPdf={handleDownloadPdf}
                  onPrint={handlePrintSheet}
                  isExportingPdf={isExportingPdf}
                  excelLabel="Excel (៤ ថ្នាក់)"
                  reportTitle={`បញ្ជីសមណសិស្ស ${activeClassRightLabel} (${toKhmerDigits(filteredStudents.length)} អង្គ)`}
                />
              </div>

              {/* Collapsible Add Student Quick Form (with full 9-col fields + Father/Mother/Phone option) */}
              {canEdit && showAddForm && (
                <form
                  onSubmit={handleAddStudent}
                  style={{
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    borderRadius: 10,
                    padding: '10px',
                    marginBottom: 12,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8
                  }}
                >
                  <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', alignItems: 'center' }}>
                    <input
                      type="text"
                      placeholder="គោត្តនាម-នាម សមណសិស្សថ្មី..."
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      style={{ flex: '1 1 170px', fontSize: 13 }}
                    />
                    <MobileCustomSelect
                      value={newGrade}
                      onChange={(e) => setNewGrade(e.target.value)}
                      style={{ width: 124, fontSize: 12.8 }}
                    >
                      <option value="មត្តេយ្យ">ថ្នាក់មត្តេយ្យ</option>
                      <option value="១">ថ្នាក់ទី ១</option>
                      <option value="២">ថ្នាក់ទី ២</option>
                      <option value="៣">ថ្នាក់ទី ៣</option>
                    </MobileCustomSelect>
                    <button
                      type="button"
                      onClick={() => setShowAddDetails((v) => !v)}
                      style={{
                        background: showAddDetails ? '#e0f2fe' : '#ffffff',
                        border: '1px solid #cbd5e1',
                        color: showAddDetails ? '#0369a1' : '#475569',
                        padding: '7px 10px',
                        borderRadius: 6,
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      {showAddDetails ? 'លាក់ព័ត៌មានលម្អិត' : '+ ថ្ងៃកំណើត/ស្រុក-ខេត្ត/ឪពុកម្ដាយ'}
                    </button>
                    <button
                      type="submit"
                      style={{
                        background: '#0f766e',
                        color: '#ffffff',
                        padding: '7px 14px',
                        borderRadius: 6,
                        fontSize: 13,
                        fontWeight: 600,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5
                      }}
                    >
                      <UserPlus size={15} />
                      <span>បន្ថែម</span>
                    </button>
                  </div>

                  {showAddDetails && (
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 7,
                        paddingTop: 6,
                        borderTop: '1px dashed #cbd5e1'
                      }}
                    >
                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: isMobile ? '1fr 1fr' : '110px 135px 76px 1fr 1fr 1fr 1fr',
                          gap: 6,
                          alignItems: 'center'
                        }}
                      >
                        <MobileCustomSelect
                          value={newOfficialGender}
                          onChange={(e) => setNewOfficialGender(e.target.value)}
                          style={{ fontSize: 12.2, height: 34, borderRadius: 6, border: '1px solid #cbd5e1', padding: '0 6px' }}
                        >
                          <option value="បព្វជិត">បព្វជិត</option>
                          <option value="ប្រុស">ប្រុស</option>
                          <option value="ស្រី">ស្រី</option>
                        </MobileCustomSelect>
                        <input
                          type="text"
                          placeholder="ថ្ងៃខែឆ្នាំកំណើត (08/09/2014)"
                          value={newDob}
                          onChange={(e) => setNewDob(e.target.value)}
                          style={{ fontSize: 12.2 }}
                        />
                        <input
                          type="text"
                          placeholder="អាយុ"
                          value={newAge}
                          onChange={(e) => setNewAge(e.target.value)}
                          style={{ fontSize: 12.2 }}
                        />
                        <input
                          type="text"
                          placeholder="ឃុំ/សង្កាត់"
                          value={newCommune}
                          onChange={(e) => setNewCommune(e.target.value)}
                          style={{ fontSize: 12.2 }}
                        />
                        <input
                          type="text"
                          placeholder="ក្រុង/ស្រុក"
                          value={newDistrict}
                          onChange={(e) => setNewDistrict(e.target.value)}
                          style={{ fontSize: 12.2 }}
                        />
                        <input
                          type="text"
                          placeholder="រាជធានី/ខេត្ត"
                          value={newProvince}
                          onChange={(e) => setNewProvince(e.target.value)}
                          style={{ fontSize: 12.2 }}
                        />
                        <input
                          type="text"
                          placeholder="ផ្សេងៗ"
                          value={newNote}
                          onChange={(e) => setNewNote(e.target.value)}
                          style={{ fontSize: 12.2 }}
                        />
                      </div>
                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr 1fr',
                          gap: 7,
                          alignItems: 'center'
                        }}
                      >
                        <input
                          type="text"
                          placeholder="ឈ្មោះឪពុក..."
                          value={newFatherName}
                          onChange={(e) => setNewFatherName(e.target.value)}
                          style={{ fontSize: 12.2 }}
                        />
                        <input
                          type="text"
                          placeholder="ឈ្មោះម្ដាយ..."
                          value={newMotherName}
                          onChange={(e) => setNewMotherName(e.target.value)}
                          style={{ fontSize: 12.2 }}
                        />
                        <input
                          type="tel"
                          placeholder="លេខទូរសព្ទ (097...)"
                          value={newPhone}
                          onChange={(e) => setNewPhone(e.target.value)}
                          style={{ fontSize: 12.2 }}
                        />
                      </div>
                    </div>
                  )}
                </form>
              )}
            </>
          )}

          {/* ================================================================= */}
          {/* TAB 2: SIMPLE TEST RESULT PLACEMENT STRIP                         */}
          {/* ================================================================= */}
          {modeTab === 'placement' && (
            <div
              className="student-master-test-guide"
              style={{
                background: '#f0fdfa',
                border: '1px solid #99f6e4',
                borderRadius: 10,
                padding: isMobile ? '8px 10px' : '9px 13px',
                marginBottom: 10,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 6
              }}
            >
              <div style={{ fontSize: isMobile ? 11.6 : 12.4, color: '#0f766e', fontWeight: 600, lineHeight: 1.5 }}>
                📝 ជ្រើសថ្នាក់ពិតក្រោយ Test (<strong>ម / ១ / ២ / ៣</strong>) — ឈ្មោះនៅនឹងមុខមិនបាត់ភ្លាមៗទេ រួចចុច{' '}
                <strong>«✅ សម្រេចលទ្ធផល Test»</strong> ខាងក្រោម
              </div>
              {draftSummary.total > 0 && (
                <span
                  style={{
                    background: '#0f766e',
                    color: '#ffffff',
                    padding: '2px 9px',
                    borderRadius: 999,
                    fontSize: 11.4,
                    fontWeight: 800,
                    whiteSpace: 'nowrap'
                  }}
                >
                  បានកែ {toKhmerDigits(draftSummary.total)} អង្គ (មិនទាន់សម្រេច)
                </span>
              )}
            </div>
          )}

          {/* ================================================================= */}
          {/* SHARED GRADE FILTER & SEARCH (Active + Placement Tabs)            */}
          {/* ================================================================= */}
          {(modeTab === 'active' || modeTab === 'placement') && (
            <>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: isMobile ? 'nowrap' : 'wrap', marginBottom: 10 }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: isMobile ? 4 : 6,
                    flexWrap: isMobile ? 'nowrap' : 'wrap',
                    overflowX: isMobile ? 'auto' : 'visible',
                    WebkitOverflowScrolling: isMobile ? 'touch' : undefined,
                    scrollbarWidth: isMobile ? 'none' : undefined,
                    width: isMobile ? '100%' : 'auto',
                    paddingBottom: isMobile ? 2 : 0
                  }}
                >
                  {filterButtons.map((btn) => {
                    const isActive = selectedGradeFilter === btn.key;
                    const isClassPill = btn.key !== 'all';
                    const draftInGrade = modeTab === 'placement' && isClassPill ? (draftSummary.byAppliedGrade[btn.key] || 0) : 0;
                    return (
                      <button
                        key={btn.key}
                        type="button"
                        onClick={() => {
                          setSelectedGradeFilter(btn.key);
                          if (btn.key !== 'all') setNewGrade(btn.key);
                        }}
                        style={{
                          padding: isMobile ? '4.5px 6px' : '5px 11px',
                          borderRadius: 999,
                          fontSize: isMobile ? 10.6 : 12.2,
                          fontWeight: isActive ? 700 : 600,
                          background: isActive ? (isClassPill ? '#15803d' : '#b45309') : '#f1f5f9',
                          color: isActive ? '#ffffff' : '#334155',
                          border: isActive ? `1px solid ${isClassPill ? '#15803d' : '#b45309'}` : '1px solid #cbd5e1',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: isMobile ? 3 : 5,
                          whiteSpace: 'nowrap',
                          flexShrink: 0,
                          cursor: 'pointer'
                        }}
                      >
                        <span>{btn.label}</span>
                        <span
                          style={{
                            background: isActive ? 'rgba(255,255,255,0.22)' : '#e2e8f0',
                            color: isActive ? '#ffffff' : '#475569',
                            padding: isMobile ? '0 4.5px' : '0 6px',
                            borderRadius: 999,
                            fontSize: isMobile ? 10 : 11,
                            fontWeight: 700
                          }}
                        >
                          {toKhmerDigits(btn.count)}
                        </span>
                        {draftInGrade > 0 && (
                          <span
                            title={`មានការកែ ${toKhmerDigits(draftInGrade)} អង្គ មិនទាន់សម្រេច`}
                            style={{
                              background: '#f59e0b',
                              color: '#ffffff',
                              padding: '0 5px',
                              borderRadius: 999,
                              fontSize: 10.2,
                              fontWeight: 800
                            }}
                          >
                            *{toKhmerDigits(draftInGrade)}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: isMobile ? 8 : 10 }}>
                <div style={{ position: 'relative', flex: 1, minWidth: 0 }}>
                  <Search size={16} color="#94a3b8" style={{ position: 'absolute', left: 10, top: 10 }} />
                  <input
                    type="text"
                    placeholder="ស្វែងរកតាមឈ្មោះ ឪពុក-ម្ដាយ លេខទូរសព្ទ ឬថ្នាក់..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    style={{ width: '100%', paddingLeft: 34, paddingRight: searchTerm ? 28 : 12, fontSize: 13 }}
                  />
                  {searchTerm && (
                    <button
                      type="button"
                      onClick={() => setSearchTerm('')}
                      style={{
                        position: 'absolute',
                        right: 8,
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: '#e2e8f0',
                        color: '#475569',
                        width: 18,
                        height: 18,
                        borderRadius: '50%',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: 0
                      }}
                      title="សម្អាតការស្វែងរក"
                    >
                      <X size={11} />
                    </button>
                  )}
                </div>
                {isMobile ? (
                  modeTab === 'active' && (
                    <div
                      role="group"
                      aria-label="ប្ដូរទម្រង់មើល Mobile ឬ PC"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        padding: 2,
                        borderRadius: 9,
                        border: '1px solid #cbd5e1',
                        background: '#f1f5f9',
                        gap: 2,
                        flexShrink: 0
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => setMobileCardMode(true)}
                        title="មើលជាកាត (Mobile)"
                        aria-label="មើលជាកាត (Mobile)"
                        aria-pressed={mobileCardMode}
                        style={{
                          width: 32,
                          height: 30,
                          borderRadius: 7,
                          border: 'none',
                          background: mobileCardMode ? '#15803d' : 'transparent',
                          color: mobileCardMode ? '#ffffff' : '#64748b',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                          padding: 0
                        }}
                      >
                        <Smartphone size={16} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setMobileCardMode(false)}
                        title="មើលក្រដាស A4 (PC)"
                        aria-label="មើលក្រដាស A4 (PC)"
                        aria-pressed={!mobileCardMode}
                        style={{
                          width: 32,
                          height: 30,
                          borderRadius: 7,
                          border: 'none',
                          background: !mobileCardMode ? '#15803d' : 'transparent',
                          color: !mobileCardMode ? '#ffffff' : '#64748b',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                          padding: 0
                        }}
                      >
                        <Monitor size={16} />
                      </button>
                    </div>
                  )
                ) : (
                  <span style={{ fontSize: 12, color: '#64748b', whiteSpace: 'nowrap' }}>
                    {filteredStudents.length !== sortedStudents.length ? (
                      <>
                        បង្ហាញ៖ <strong style={{ color: '#b45309' }}>{toKhmerDigits(filteredStudents.length)}</strong> /{' '}
                        {toKhmerDigits(sortedStudents.length)} អង្គ
                      </>
                    ) : (
                      <>
                        សរុប៖ <strong style={{ color: '#0f172a' }}>{toKhmerDigits(sortedStudents.length)}</strong> អង្គ
                      </>
                    )}
                  </span>
                )}
              </div>
            </>
          )}

          {/* ================================================================= */}
          {/* LIST CONTENT FOR ACTIVE TAB (Official A4 Document like រដ្ឋបាលសាលា) */}
          {/* ================================================================= */}
          {modeTab === 'active' && (
            isMobile && mobileCardMode ? (
              <>
              {/* Mobile Touch-Friendly Cards showing all 9 official fields (single outer scroll — no nested scroll trap) */}
              <div style={{ border: '1px solid #e2e8f0', borderRadius: 10, overflow: 'hidden', background: '#ffffff' }}>
                {filteredStudents.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: 24, color: '#94a3b8', fontSize: 13 }}>
                    មិនមានទិន្នន័យសមណសិស្សត្រូវនឹងការស្វែងរកឡើយ
                  </div>
                ) : (
                  filteredStudents.map((s, index) => {
                    const isEditing = editingId === s.id;
                    const badge = getGradeBadgeStyle(s.grade);
                    const birthplaceParts = [s.commune, s.district, s.province].filter(Boolean);
                    return (
                      <div
                        key={s.id}
                        style={{
                          padding: '10px 11px',
                          borderBottom: '1px solid #f1f5f9',
                          background: isEditing ? '#fffbeb' : '#ffffff',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 6
                        }}
                      >
                        {isEditing ? (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 110px', gap: 6 }}>
                              <input type="text" value={editName} onChange={(e) => setEditName(e.target.value)} placeholder="គោត្តនាម-នាម" style={{ padding: '5px 8px', fontSize: 13, fontWeight: 600, border: '1.5px solid #15803d', borderRadius: 6 }} autoFocus />
                              <MobileCustomSelect value={editGrade} onChange={(e) => setEditGrade(e.target.value)} style={{ padding: '5px 6px', fontSize: 12, fontWeight: 700, border: '1.5px solid #15803d', borderRadius: 6 }}>
                                <option value="មត្តេយ្យ">ថ្នាក់មត្តេយ្យ</option>
                                <option value="១">ថ្នាក់ទី ១</option>
                                <option value="២">ថ្នាក់ទី ២</option>
                                <option value="៣">ថ្នាក់ទី ៣</option>
                              </MobileCustomSelect>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '90px 1fr 68px', gap: 5 }}>
                              <MobileCustomSelect value={editOfficialGender} onChange={(e) => setEditOfficialGender(e.target.value)} style={{ fontSize: 12, borderRadius: 5, border: '1px solid #cbd5e1', padding: '4px 6px' }}>
                                <option value="បព្វជិត">បព្វជិត</option>
                                <option value="ប្រុស">ប្រុស</option>
                                <option value="ស្រី">ស្រី</option>
                              </MobileCustomSelect>
                              <input type="text" value={editDob} onChange={(e) => setEditDob(e.target.value)} placeholder="ថ្ងៃខែឆ្នាំកំណើត" style={{ padding: '4px 6px', fontSize: 12, borderRadius: 5 }} />
                              <input type="text" value={editAge} onChange={(e) => setEditAge(e.target.value)} placeholder="អាយុ" style={{ padding: '4px 6px', fontSize: 12, borderRadius: 5 }} />
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 5 }}>
                              <input type="text" value={editCommune} onChange={(e) => setEditCommune(e.target.value)} placeholder="ឃុំ/សង្កាត់" style={{ padding: '4px 6px', fontSize: 12, borderRadius: 5 }} />
                              <input type="text" value={editDistrict} onChange={(e) => setEditDistrict(e.target.value)} placeholder="ក្រុង/ស្រុក" style={{ padding: '4px 6px', fontSize: 12, borderRadius: 5 }} />
                              <input type="text" value={editProvince} onChange={(e) => setEditProvince(e.target.value)} placeholder="រាជធានី/ខេត្ត" style={{ padding: '4px 6px', fontSize: 12, borderRadius: 5 }} />
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5 }}>
                              <input type="text" value={editNote} onChange={(e) => setEditNote(e.target.value)} placeholder="ផ្សេងៗ" style={{ padding: '4px 6px', fontSize: 12, borderRadius: 5 }} />
                              <input type="tel" value={editPhone} onChange={(e) => setEditPhone(e.target.value)} placeholder="លេខទូរសព្ទ" style={{ padding: '4px 6px', fontSize: 12, borderRadius: 5 }} />
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5 }}>
                              <input type="text" value={editFatherName} onChange={(e) => setEditFatherName(e.target.value)} placeholder="ឈ្មោះឪពុក" style={{ padding: '4px 6px', fontSize: 12, borderRadius: 5 }} />
                              <input type="text" value={editMotherName} onChange={(e) => setEditMotherName(e.target.value)} placeholder="ឈ្មោះម្ដាយ" style={{ padding: '4px 6px', fontSize: 12, borderRadius: 5 }} />
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                              <button type="button" onClick={handleCancelEdit} style={{ background: '#e2e8f0', color: '#475569', padding: '5px 10px', borderRadius: 6, fontSize: 12, fontWeight: 700 }}>បោះបង់</button>
                              <button type="button" onClick={() => handleSaveEdit(s.id)} style={{ background: '#15803d', color: '#ffffff', padding: '5px 12px', borderRadius: 6, fontSize: 12, fontWeight: 700 }}>រក្សាទុក</button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
                              <button
                                type="button"
                                onClick={() => setSinglePhotoStudent(s)}
                                title="ចុចមើល ឬដាក់រូបថត ៤×៦"
                                style={{
                                  width: 44,
                                  height: 54,
                                  borderRadius: 7,
                                  border: isValidPhotoSrc(s.photoUrl) ? '1.5px solid #0f766e' : '1.5px dashed #cbd5e1',
                                  background: '#f8fafc',
                                  padding: 0,
                                  overflow: 'hidden',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  color: '#94a3b8',
                                  flexShrink: 0,
                                  cursor: 'pointer'
                                }}
                              >
                                {isValidPhotoSrc(s.photoUrl) ? (
                                  <img src={s.photoUrl} alt={s.name} crossOrigin="anonymous" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                                ) : (
                                  <User size={16} />
                                )}
                              </button>
                              <div style={{ minWidth: 0, flex: 1 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                  <span style={{ fontSize: 11.8, color: '#64748b', fontWeight: 700 }}>{toKhmerDigits(index + 1)}.</span>
                                  <span style={{ fontSize: 13.5, fontWeight: 700, color: '#0f172a' }}>{s.name}</span>
                                  <span style={{ background: badge.bg, color: badge.text, border: `1px solid ${badge.border}`, padding: '1px 7px', borderRadius: 999, fontSize: 10.5, fontWeight: 700 }}>
                                    {badge.label}
                                  </span>
                                </div>
                                <div style={{ fontSize: 11.8, color: '#334155', marginTop: 4, display: 'flex', flexWrap: 'wrap', gap: '3px 10px' }}>
                                  <span><strong>ភេទ៖</strong> {s.officialGender || 'បព្វជិត'}</span>
                                  {s.dob && <span><strong>កំណើត៖</strong> {toKhmerDigits(s.dob)}</span>}
                                  {s.age && <span><strong>អាយុ៖</strong> {toKhmerDigits(s.age)}</span>}
                                </div>
                                {birthplaceParts.length > 0 && (
                                  <div style={{ fontSize: 11.5, color: '#475569', marginTop: 2 }}>
                                    <strong>ទីកន្លែងកំណើត៖</strong> {birthplaceParts.join(' • ')}
                                  </div>
                                )}
                                {s.note && (
                                  <div style={{ fontSize: 11.4, color: '#64748b', marginTop: 2 }}>
                                    <strong>ផ្សេងៗ៖</strong> {s.note}
                                  </div>
                                )}
                                {renderParentPhoneMeta(s)}
                              </div>
                              {canEdit && (
                                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                                  <button type="button" onClick={() => handleStartEdit(s)} style={{ background: '#f8fafc', border: '1px solid #e2e8f0', color: '#b45309', padding: '5px 7px', borderRadius: 6 }} title="កែសម្រួល">
                                    <Edit3 size={13} />
                                  </button>
                                  <button type="button" onClick={() => handleDeleteStudent(s)} style={{ background: '#fef2f2', border: '1px solid #fee2e2', color: '#dc2626', padding: '5px 7px', borderRadius: 6 }} title="លុប">
                                    <Trash2 size={13} />
                                  </button>
                                </div>
                              )}
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
              {/* Hidden offscreen A4 document so PDF/Print still works in Mobile Card Mode */}
              <div className="offscreen-print-container" aria-hidden="true">
                <div
                  id="printable-student-master-document"
                  className="printable-document"
                  data-orientation="portrait"
                  data-pdf-preserve-layout="true"
                  style={{ background: '#ffffff', color: '#000000' }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                    <div style={{ width: '50%', textAlign: 'center', paddingTop: 14, lineHeight: DOC_TYPOGRAPHY.orgLeft.lineHeight }}>
                      <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, ...getSingleLineAutoFitStyle('ក្រសួងធម្មការនិងសាសនា', { baseFontSize: DOC_TYPOGRAPHY.orgLeft.screenPx, maxChars: 34, minFontSize: 12.2 }) }}>ក្រសួងធម្មការនិងសាសនា</div>
                      <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, ...getSingleLineAutoFitStyle('មន្ទីរធម្មការនិងសាសនាខេត្តកំពង់ចាម', { baseFontSize: DOC_TYPOGRAPHY.orgLeft.subLinePx, maxChars: 36, minFontSize: 12 }) }}>មន្ទីរធម្មការនិងសាសនាខេត្តកំពង់ចាម</div>
                    </div>
                    <div style={{ width: '46%', textAlign: 'center', lineHeight: DOC_TYPOGRAPHY.kingdom.lineHeight }}>
                      <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: DOC_TYPOGRAPHY.kingdom.screenPx, whiteSpace: 'nowrap' }}>ព្រះរាជាណាចក្រកម្ពុជា</div>
                      <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: DOC_TYPOGRAPHY.motto.screenPx, whiteSpace: 'nowrap' }}>ជាតិ{'\u00A0\u00A0'}សាសនា{'\u00A0\u00A0'}ព្រះមហាក្សត្រ</div>
                      <div style={{ marginTop: 2 }}><KhmerRoyalDivider width={116} height={9} color="#000000" /></div>
                    </div>
                  </div>
                  <div style={{ textAlign: 'center', marginBottom: 8, lineHeight: DOC_TYPOGRAPHY.titleMain.lineHeight }}>
                    <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, ...getSingleLineAutoFitStyle('បញ្ជីរាយព្រះនាម-នាមសមណសិស្ស/សិស្ស នៅសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង', { baseFontSize: DOC_TYPOGRAPHY.titleMain.screenPx, maxChars: 54, minFontSize: 13.4 }) }}>
                      បញ្ជីរាយព្រះនាម-នាមសមណសិស្ស/សិស្ស នៅសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង
                    </div>
                    <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: DOC_TYPOGRAPHY.titleSub.screenPx }}>
                      សម្រាប់ឆ្នាំសិក្សា ព.ស.{beStr} គ.ស.{academicYearRange}
                    </div>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: MOUL_FONT, fontWeight: 400, fontSize: DOC_TYPOGRAPHY.titleSchool.screenPx, marginBottom: 5 }}>
                    <span>ក្រុងកំពង់ចាម វត្តខេមវ័ន(បឹងស្នាយ)</span>
                    <span>{activeClassRightLabel}</span>
                  </div>
                  <table className="official-grid official-grid-compact" style={{ width: '100%', tableLayout: 'fixed' }}>
                    <colgroup>
                      <col style={{ width: '4.5%' }} />
                      <col style={{ width: '18.5%' }} />
                      <col style={{ width: '8%' }} />
                      <col style={{ width: '14.5%' }} />
                      <col style={{ width: '5.5%' }} />
                      <col style={{ width: '13.5%' }} />
                      <col style={{ width: '13.5%' }} />
                      <col style={{ width: '13.5%' }} />
                      <col style={{ width: '8.5%' }} />
                    </colgroup>
                    <thead>
                      <tr>
                        <th rowSpan={2} style={OFFICIAL_TH_STYLE}>ល.រ</th>
                        <th rowSpan={2} style={OFFICIAL_TH_STYLE}>គោត្តនាម-នាម</th>
                        <th rowSpan={2} style={OFFICIAL_TH_STYLE}>ភេទ</th>
                        <th rowSpan={2} style={OFFICIAL_TH_STYLE}>ថ្ងៃខែឆ្នាំកំណើត</th>
                        <th rowSpan={2} style={OFFICIAL_TH_STYLE}>អាយុ</th>
                        <th colSpan={3} style={OFFICIAL_TH_STYLE}>ទីកន្លែងកំណើត</th>
                        <th rowSpan={2} style={OFFICIAL_TH_STYLE}>ផ្សេងៗ</th>
                      </tr>
                      <tr>
                        <th className="official-subth" style={OFFICIAL_TH_SUB_STYLE}>ឃុំ/សង្កាត់</th>
                        <th className="official-subth" style={OFFICIAL_TH_SUB_STYLE}>ក្រុង/ស្រុក</th>
                        <th className="official-subth" style={OFFICIAL_TH_SUB_STYLE}>រាជធានី/ខេត្ត</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredStudents.map((s, i) => (
                        <tr key={s.id}>
                          <td style={{ ...OFFICIAL_TD_STYLE, textAlign: 'center' }}>{toKhmerDigits(i + 1)}</td>
                          <td style={{ ...OFFICIAL_TD_STYLE, textAlign: 'left' }}>{s.name}</td>
                          <td style={{ ...OFFICIAL_TD_STYLE, textAlign: 'center' }}>{s.officialGender || 'បព្វជិត'}</td>
                          <td style={{ ...OFFICIAL_TD_STYLE, textAlign: 'center', whiteSpace: 'nowrap' }}>{toKhmerDigits(s.dob || '')}</td>
                          <td style={{ ...OFFICIAL_TD_STYLE, textAlign: 'center' }}>{toKhmerDigits(s.age || '')}</td>
                          <td style={{ ...OFFICIAL_TD_STYLE, textAlign: 'center' }}>{s.commune || ''}</td>
                          <td style={{ ...OFFICIAL_TD_STYLE, textAlign: 'center' }}>{s.district || ''}</td>
                          <td style={{ ...OFFICIAL_TD_STYLE, textAlign: 'center' }}>{s.province || ''}</td>
                          <td style={{ ...OFFICIAL_TD_STYLE, textAlign: 'center' }}>{s.note || ''}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div
                    className="signature-block avoid-break"
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      marginTop: 18,
                      lineHeight: DOC_TYPOGRAPHY.signatureDate.lineHeight
                    }}
                  >
                    <div style={{ width: '48%', textAlign: 'center', paddingTop: 12 }}>
                      <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: DOC_TYPOGRAPHY.motto.screenPx, whiteSpace: 'nowrap' }}>
                        បានឃើញ និងឯកភាព
                      </div>
                      <div style={{ ...getDottedBlankStyle('meta'), whiteSpace: 'nowrap' }}>
                        ថ្ងៃ................ ខែ........... ឆ្នាំ{zodiac} {sak} ព.ស.{beStr}
                      </div>
                      <div style={{ ...getDottedBlankStyle('meta'), whiteSpace: 'nowrap' }}>
                        ត្រូវនឹងថ្ងៃទី.......... ខែ.......... ឆ្នាំ{toKhmerDigits(yNum)}
                      </div>
                      <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: DOC_TYPOGRAPHY.signatureTitle.screenPx, marginTop: 4, whiteSpace: 'nowrap' }}>
                        នាយកសាលា
                      </div>
                    </div>
                    <div style={{ width: '48%', textAlign: 'center' }}>
                      <div style={{ ...getDottedBlankStyle('meta'), whiteSpace: 'nowrap' }}>
                        ថ្ងៃ................ ខែ........... ឆ្នាំ{zodiac} {sak} ព.ស.{beStr}
                      </div>
                      <div style={{ ...getDottedBlankStyle('meta'), whiteSpace: 'nowrap' }}>
                        ត្រូវនឹងថ្ងៃទី.......... ខែ.......... ឆ្នាំ{toKhmerDigits(yNum)}
                      </div>
                      <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: DOC_TYPOGRAPHY.signatureTitle.screenPx, marginTop: 4, whiteSpace: 'nowrap' }}>
                        អ្នកធ្វើតារាង
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              </>
            ) : (
              /* Official A4 Portrait Document Sheet (1:1 identical to រដ្ឋបាលសាលា!) */
              <A4SheetScaler orientation="portrait">
                <div
                  id="printable-student-master-document"
                  className="printable-document"
                  data-orientation="portrait"
                  data-pdf-preserve-layout="true"
                  style={{ background: '#ffffff', color: '#000000' }}
                >
                  {/* Official Ministry + Royal Letterhead */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                    <div style={{ width: '50%', textAlign: 'center', paddingTop: 14, lineHeight: DOC_TYPOGRAPHY.orgLeft.lineHeight }}>
                      <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, ...getSingleLineAutoFitStyle('ក្រសួងធម្មការនិងសាសនា', { baseFontSize: DOC_TYPOGRAPHY.orgLeft.screenPx, maxChars: 34, minFontSize: 12.2 }) }}>
                        ក្រសួងធម្មការនិងសាសនា
                      </div>
                      <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, ...getSingleLineAutoFitStyle('មន្ទីរធម្មការនិងសាសនាខេត្តកំពង់ចាម', { baseFontSize: DOC_TYPOGRAPHY.orgLeft.subLinePx, maxChars: 36, minFontSize: 12 }) }}>
                        មន្ទីរធម្មការនិងសាសនាខេត្តកំពង់ចាម
                      </div>
                    </div>
                    <div style={{ width: '46%', textAlign: 'center', lineHeight: DOC_TYPOGRAPHY.kingdom.lineHeight }}>
                      <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: DOC_TYPOGRAPHY.kingdom.screenPx, whiteSpace: 'nowrap' }}>
                        ព្រះរាជាណាចក្រកម្ពុជា
                      </div>
                      <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: DOC_TYPOGRAPHY.motto.screenPx, whiteSpace: 'nowrap' }}>
                        ជាតិ{'\u00A0\u00A0'}សាសនា{'\u00A0\u00A0'}ព្រះមហាក្សត្រ
                      </div>
                      <div style={{ marginTop: 2 }}>
                        <KhmerRoyalDivider width={116} height={9} color="#000000" />
                      </div>
                    </div>
                  </div>

                  {/* Centered Official Document Title */}
                  <div style={{ textAlign: 'center', marginBottom: 8, lineHeight: DOC_TYPOGRAPHY.titleMain.lineHeight }}>
                    <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, ...getSingleLineAutoFitStyle('បញ្ជីរាយព្រះនាម-នាមសមណសិស្ស/សិស្ស នៅសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង', { baseFontSize: DOC_TYPOGRAPHY.titleMain.screenPx, maxChars: 54, minFontSize: 13.4 }) }}>
                      បញ្ជីរាយព្រះនាម-នាមសមណសិស្ស/សិស្ស នៅសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង
                    </div>
                    <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: DOC_TYPOGRAPHY.titleSub.screenPx }}>
                      សម្រាប់ឆ្នាំសិក្សា ព.ស.{beStr} គ.ស.{academicYearRange}
                    </div>
                  </div>

                  {/* Pagoda Location & Class Sub-header */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: MOUL_FONT, fontWeight: 400, fontSize: DOC_TYPOGRAPHY.titleSchool.screenPx, marginBottom: 5 }}>
                    <span>ក្រុងកំពង់ចាម វត្តខេមវ័ន(បឹងស្នាយ)</span>
                    <span>{activeClassRightLabel}</span>
                  </div>

                  {/* Authentic Single-Edge Hairline Official Grid Table */}
                  <table
                    className={`official-grid official-grid-compact${canEdit && !isExportingPdf ? ' has-inline-action-col' : ''}`}
                    style={{ width: '100%', tableLayout: 'fixed' }}
                  >
                    <colgroup>
                      <col style={{ width: '4.5%' }} />
                      <col style={{ width: '18.5%' }} />
                      <col style={{ width: '8%' }} />
                      <col style={{ width: '14.5%' }} />
                      <col style={{ width: '5.5%' }} />
                      <col style={{ width: '13.5%' }} />
                      <col style={{ width: '13.5%' }} />
                      <col style={{ width: '13.5%' }} />
                      <col style={{ width: '8.5%' }} />
                      <InlineActionCol show={canEdit && !isExportingPdf} width={28} />
                    </colgroup>
                    <thead>
                      <tr>
                        <th rowSpan={2} style={OFFICIAL_TH_STYLE}>ល.រ</th>
                        <th rowSpan={2} style={OFFICIAL_TH_STYLE}>គោត្តនាម-នាម</th>
                        <th rowSpan={2} style={OFFICIAL_TH_STYLE}>ភេទ</th>
                        <th rowSpan={2} style={OFFICIAL_TH_STYLE}>ថ្ងៃខែឆ្នាំកំណើត</th>
                        <th rowSpan={2} style={OFFICIAL_TH_STYLE}>អាយុ</th>
                        <th colSpan={3} style={OFFICIAL_TH_STYLE}>ទីកន្លែងកំណើត</th>
                        <th rowSpan={2} style={OFFICIAL_TH_STYLE}>ផ្សេងៗ</th>
                        <InlineActionTh show={canEdit && !isExportingPdf} rowSpan={2} width={28} />
                      </tr>
                      <tr>
                        <th className="official-subth" style={OFFICIAL_TH_SUB_STYLE}>ឃុំ/សង្កាត់</th>
                        <th className="official-subth" style={OFFICIAL_TH_SUB_STYLE}>ក្រុង/ស្រុក</th>
                        <th className="official-subth" style={OFFICIAL_TH_SUB_STYLE}>រាជធានី/ខេត្ត</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredStudents.length === 0 ? (
                        <tr>
                          <td colSpan={canEdit && !isExportingPdf ? 10 : 9} style={{ ...OFFICIAL_TD_STYLE, textAlign: 'center', padding: 20, color: '#64748b' }}>
                            មិនមានទិន្នន័យសមណសិស្សត្រូវនឹងការស្វែងរកឡើយ
                          </td>
                        </tr>
                      ) : (
                        filteredStudents.map((s, index) => {
                          const canInline = Boolean(canEdit && !isExportingPdf);
                          const isEditing = canInline && editingId === s.id;
                          const badge = getGradeBadgeStyle(s.grade);
                          const commitEdit = () => handleSaveEdit(s.id);
                          return (
                            <tr
                              key={s.id}
                              onDoubleClick={
                                canInline && !isEditing
                                  ? (e) => {
                                      const td = e.target.closest ? e.target.closest('td') : null;
                                      const colIdx = td ? Array.prototype.indexOf.call(td.parentNode.children, td) : 1;
                                      const fields = ['no', 'name', 'gender', 'dob', 'age', 'commune', 'district', 'province', 'note'];
                                      const focus = fields[colIdx] && fields[colIdx] !== 'no' ? fields[colIdx] : 'name';
                                      handleStartEdit(s, focus);
                                    }
                                  : undefined
                              }
                              title={canInline && !isEditing ? 'ចុចពីរដងដើម្បីកែជួរនេះ' : undefined}
                              style={canInline && !isEditing ? { cursor: 'pointer' } : undefined}
                            >
                              <td style={{ ...OFFICIAL_TD_STYLE, textAlign: 'center' }}>
                                {toKhmerDigits(index + 1)}
                              </td>
                              <td style={{ ...OFFICIAL_TD_STYLE, textAlign: 'left', padding: isEditing ? '2px 2px' : OFFICIAL_TD_STYLE.padding }}>
                                {isEditing ? (
                                  <InlineCellInput
                                    compact
                                    align="left"
                                    value={editName}
                                    onChange={setEditName}
                                    onEnter={commitEdit}
                                    onEscape={handleCancelEdit}
                                    autoFocus={editFocusField === 'name'}
                                  />
                                ) : (
                                  <span>
                                    {s.name}
                                    {selectedGradeFilter === 'all' && (
                                      <span
                                        className="no-print"
                                        style={{
                                          marginLeft: 5,
                                          background: badge.bg,
                                          color: badge.text,
                                          border: `1px solid ${badge.border}`,
                                          padding: '0 5px',
                                          borderRadius: 999,
                                          fontSize: 9.5,
                                          fontWeight: 700
                                        }}
                                      >
                                        {badge.label}
                                      </span>
                                    )}
                                  </span>
                                )}
                              </td>
                              <td style={{ ...OFFICIAL_TD_STYLE, textAlign: 'center', padding: isEditing ? '2px 2px' : OFFICIAL_TD_STYLE.padding }}>
                                {isEditing ? (
                                  <InlineCellSelect
                                    compact
                                    align="center"
                                    value={editOfficialGender}
                                    options={['បព្វជិត', 'ប្រុស', 'ស្រី']}
                                    onChange={setEditOfficialGender}
                                    onEnter={commitEdit}
                                    onEscape={handleCancelEdit}
                                    autoFocus={editFocusField === 'gender'}
                                  />
                                ) : (
                                  s.officialGender || 'បព្វជិត'
                                )}
                              </td>
                              <td style={{ ...OFFICIAL_TD_STYLE, textAlign: 'center', whiteSpace: isEditing ? undefined : 'nowrap', padding: isEditing ? '2px 2px' : OFFICIAL_TD_STYLE.padding }}>
                                {isEditing ? (
                                  <InlineCellInput
                                    compact
                                    align="center"
                                    value={editDob}
                                    onChange={setEditDob}
                                    onEnter={commitEdit}
                                    onEscape={handleCancelEdit}
                                    autoFocus={editFocusField === 'dob'}
                                  />
                                ) : (
                                  toKhmerDigits(s.dob || '')
                                )}
                              </td>
                              <td style={{ ...OFFICIAL_TD_STYLE, textAlign: 'center', padding: isEditing ? '2px 2px' : OFFICIAL_TD_STYLE.padding }}>
                                {isEditing ? (
                                  <InlineCellInput
                                    compact
                                    align="center"
                                    value={editAge}
                                    onChange={setEditAge}
                                    onEnter={commitEdit}
                                    onEscape={handleCancelEdit}
                                    autoFocus={editFocusField === 'age'}
                                  />
                                ) : (
                                  toKhmerDigits(s.age || '')
                                )}
                              </td>
                              <td style={{ ...OFFICIAL_TD_STYLE, textAlign: 'center', padding: isEditing ? '2px 2px' : OFFICIAL_TD_STYLE.padding }}>
                                {isEditing ? (
                                  <InlineCellInput
                                    compact
                                    align="center"
                                    value={editCommune}
                                    onChange={setEditCommune}
                                    onEnter={commitEdit}
                                    onEscape={handleCancelEdit}
                                    autoFocus={editFocusField === 'commune'}
                                  />
                                ) : (
                                  s.commune || ''
                                )}
                              </td>
                              <td style={{ ...OFFICIAL_TD_STYLE, textAlign: 'center', padding: isEditing ? '2px 2px' : OFFICIAL_TD_STYLE.padding }}>
                                {isEditing ? (
                                  <InlineCellInput
                                    compact
                                    align="center"
                                    value={editDistrict}
                                    onChange={setEditDistrict}
                                    onEnter={commitEdit}
                                    onEscape={handleCancelEdit}
                                    autoFocus={editFocusField === 'district'}
                                  />
                                ) : (
                                  s.district || ''
                                )}
                              </td>
                              <td style={{ ...OFFICIAL_TD_STYLE, textAlign: 'center', padding: isEditing ? '2px 2px' : OFFICIAL_TD_STYLE.padding }}>
                                {isEditing ? (
                                  <InlineCellInput
                                    compact
                                    align="center"
                                    value={editProvince}
                                    onChange={setEditProvince}
                                    onEnter={commitEdit}
                                    onEscape={handleCancelEdit}
                                    autoFocus={editFocusField === 'province'}
                                  />
                                ) : (
                                  s.province || ''
                                )}
                              </td>
                              <td style={{ ...OFFICIAL_TD_STYLE, textAlign: 'center', padding: isEditing ? '2px 2px' : OFFICIAL_TD_STYLE.padding }}>
                                {isEditing ? (
                                  <InlineCellInput
                                    compact
                                    align="center"
                                    value={editNote}
                                    onChange={setEditNote}
                                    onEnter={commitEdit}
                                    onEscape={handleCancelEdit}
                                    autoFocus={editFocusField === 'note'}
                                  />
                                ) : (
                                  s.note || ''
                                )}
                              </td>
                              <InlineActionTd
                                show={canInline}
                                isEditing={isEditing}
                                onDone={commitEdit}
                                onDelete={() => handleDeleteStudent(s)}
                              />
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                  <div
                    className="signature-block avoid-break"
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      marginTop: 18,
                      lineHeight: DOC_TYPOGRAPHY.signatureDate.lineHeight
                    }}
                  >
                    <div style={{ width: '48%', textAlign: 'center', paddingTop: 12 }}>
                      <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: DOC_TYPOGRAPHY.motto.screenPx, whiteSpace: 'nowrap' }}>
                        បានឃើញ និងឯកភាព
                      </div>
                      <div style={{ ...getDottedBlankStyle('meta'), whiteSpace: 'nowrap' }}>
                        ថ្ងៃ................ ខែ........... ឆ្នាំ{zodiac} {sak} ព.ស.{beStr}
                      </div>
                      <div style={{ ...getDottedBlankStyle('meta'), whiteSpace: 'nowrap' }}>
                        ត្រូវនឹងថ្ងៃទី.......... ខែ.......... ឆ្នាំ{toKhmerDigits(yNum)}
                      </div>
                      <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: DOC_TYPOGRAPHY.signatureTitle.screenPx, marginTop: 4, whiteSpace: 'nowrap' }}>
                        នាយកសាលា
                      </div>
                    </div>
                    <div style={{ width: '48%', textAlign: 'center' }}>
                      <div style={{ ...getDottedBlankStyle('meta'), whiteSpace: 'nowrap' }}>
                        ថ្ងៃ................ ខែ........... ឆ្នាំ{zodiac} {sak} ព.ស.{beStr}
                      </div>
                      <div style={{ ...getDottedBlankStyle('meta'), whiteSpace: 'nowrap' }}>
                        ត្រូវនឹងថ្ងៃទី.......... ខែ.......... ឆ្នាំ{toKhmerDigits(yNum)}
                      </div>
                      <div style={{ fontFamily: MOUL_FONT, fontWeight: 400, fontSize: DOC_TYPOGRAPHY.signatureTitle.screenPx, marginTop: 4, whiteSpace: 'nowrap' }}>
                        អ្នកធ្វើតារាង
                      </div>
                    </div>
                  </div>
                </div>
              </A4SheetScaler>
            )
          )}

          {/* ================================================================= */}
          {/* LIST CONTENT FOR SIMPLE TEST RESULT TAB (PC + MOBILE /mp)         */}
          {/* ================================================================= */}
          {modeTab === 'placement' && (
            <div
              className="student-master-test-list"
              style={{
                border: '1px solid #e2e8f0',
                borderRadius: 10,
                overflow: 'clip',
                background: '#ffffff'
              }}
            >
              {filteredStudents.length === 0 ? (
                <div style={{ textAlign: 'center', padding: 28, color: '#94a3b8', fontSize: 13 }}>
                  មិនមានទិន្នន័យសមណសិស្សត្រូវនឹងការស្វែងរកឡើយ
                </div>
              ) : isMobile ? (
                /* Mobile Touch-Friendly Test Result Cards */
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  {filteredStudents.map((s, idx) => {
                    const currNorm = normalizeStudentGrade(s.grade);
                    const pickedGrade = draftGrades[s.id] || currNorm;
                    const appliedBadge = getGradeBadgeStyle(currNorm);
                    const outcome = getTestDraftOutcome(currNorm, draftGrades[s.id]);
                    const isChanged = outcome.kind !== 'same';
                    return (
                      <div
                        key={s.id}
                        style={{
                          padding: '10px 11px',
                          borderBottom: '1px solid #f1f5f9',
                          background: outcome.rowBg,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 8
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                              <span style={{ fontSize: 11.8, color: '#64748b', fontWeight: 700 }}>{toKhmerDigits(idx + 1)}.</span>
                              <span style={{ fontSize: 13.8, fontWeight: 700, color: '#0f172a' }}>{s.name}</span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginTop: 3 }}>
                              <span style={{ fontSize: 11.2, color: '#64748b' }}>ដាក់ពាក្យ៖</span>
                              <span
                                style={{
                                  background: appliedBadge.bg,
                                  color: appliedBadge.text,
                                  border: `1px solid ${appliedBadge.border}`,
                                  padding: '0 7px',
                                  borderRadius: 999,
                                  fontSize: 10.6,
                                  fontWeight: 700
                                }}
                              >
                                {appliedBadge.label}
                              </span>
                            </div>
                            {renderParentPhoneMeta(s)}
                          </div>
                          <span
                            style={{
                              background: outcome.bg,
                              color: outcome.text,
                              border: `1px solid ${outcome.border}`,
                              padding: '3px 9px',
                              borderRadius: 999,
                              fontSize: 11,
                              fontWeight: 800,
                              whiteSpace: 'nowrap',
                              flexShrink: 0
                            }}
                          >
                            {isChanged ? outcome.label : '✓ ត្រូវ'}
                          </span>
                        </div>

                        {canEdit && (
                          <div
                            style={{
                              display: 'grid',
                              gridTemplateColumns: 'repeat(4, 1fr) auto',
                              gap: 5,
                              alignItems: 'center'
                            }}
                          >
                            {STUDENT_GRADE_ORDER.map((g) => {
                              const isSelected = pickedGrade === g;
                              const isApplied = g === currNorm;
                              const gInfo = getGradeBadgeStyle(g);
                              const btnLabel = g === 'មត្តេយ្យ' ? 'មត្តេយ្យ' : `ទី${toKhmerDigits(g)}`;
                              return (
                                <button
                                  key={g}
                                  type="button"
                                  onClick={() => handlePickDraftGrade(s, g)}
                                  style={{
                                    height: 34,
                                    padding: '0 4px',
                                    borderRadius: 8,
                                    border: isSelected
                                      ? `1.5px solid ${isApplied ? '#15803d' : outcome.text}`
                                      : '1px solid #cbd5e1',
                                    background: isSelected
                                      ? (isApplied ? '#15803d' : outcome.text)
                                      : '#f8fafc',
                                    color: isSelected ? '#ffffff' : '#334155',
                                    fontSize: 11.8,
                                    fontWeight: isSelected ? 800 : 700,
                                    cursor: 'pointer',
                                    whiteSpace: 'nowrap'
                                  }}
                                  title={`ជ្រើស ${gInfo.label}`}
                                >
                                  {btnLabel}
                                </button>
                              );
                            })}
                            <button
                              type="button"
                              onClick={() => handlePickDraftGrade(s, 'graduated')}
                              title="បញ្ចប់ការសិក្សា / លាឈប់ (ផ្ទេរទៅផ្ទាំងសិស្សចប់)"
                              style={{
                                height: 34,
                                padding: '0 9px',
                                borderRadius: 8,
                                border: pickedGrade === 'graduated' ? '1.5px solid #4338ca' : '1px solid #c7d2fe',
                                background: pickedGrade === 'graduated' ? '#4f46e5' : '#eef2ff',
                                color: pickedGrade === 'graduated' ? '#ffffff' : '#4338ca',
                                fontSize: 11.2,
                                fontWeight: 800,
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 3,
                                whiteSpace: 'nowrap'
                              }}
                            >
                              <GraduationCap size={13} /> ចប់
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                /* PC Ultra-Clear 5-Column Test Result Table */
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                  <thead>
                    <tr
                      style={{
                        background: '#f8fafc',
                        borderBottom: '1px solid #e2e8f0',
                        textAlign: 'left',
                        position: 'sticky',
                        top: 0,
                        zIndex: 2
                      }}
                    >
                      <th style={{ padding: '10px 8px', width: 44, textAlign: 'center', background: '#f8fafc' }}>ល.រ</th>
                      <th style={{ padding: '10px 12px', background: '#f8fafc' }}>គោត្តនាម-នាម</th>
                      <th style={{ padding: '10px 8px', width: 120, textAlign: 'center', background: '#f8fafc' }}>ថ្នាក់ដាក់ពាក្យ</th>
                      {canEdit && (
                        <th style={{ padding: '10px 10px', width: 295, textAlign: 'center', background: '#f8fafc' }}>
                          ថ្នាក់ក្រោយ Test (ចុចជ្រើស)
                        </th>
                      )}
                      <th style={{ padding: '10px 10px', width: 150, textAlign: 'center', background: '#f8fafc' }}>លទ្ធផល</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredStudents.map((s, idx) => {
                      const currNorm = normalizeStudentGrade(s.grade);
                      const pickedGrade = draftGrades[s.id] || currNorm;
                      const appliedBadge = getGradeBadgeStyle(currNorm);
                      const outcome = getTestDraftOutcome(currNorm, draftGrades[s.id]);
                      return (
                        <tr
                          key={s.id}
                          style={{
                            borderBottom: '1px solid #f1f5f9',
                            background: outcome.rowBg
                          }}
                        >
                          <td style={{ padding: '8px', textAlign: 'center', color: '#64748b', fontWeight: 600 }}>
                            {toKhmerDigits(idx + 1)}
                          </td>
                          <td style={{ padding: '8px 12px', fontWeight: 600, color: '#0f172a' }}>
                            <div>{s.name}</div>
                            {renderParentPhoneMeta(s)}
                          </td>
                          <td style={{ padding: '8px', textAlign: 'center' }}>
                            <span
                              style={{
                                background: appliedBadge.bg,
                                color: appliedBadge.text,
                                border: `1px solid ${appliedBadge.border}`,
                                padding: '3px 10px',
                                borderRadius: 999,
                                fontSize: 11.4,
                                fontWeight: 700,
                                whiteSpace: 'nowrap',
                                display: 'inline-block'
                              }}
                            >
                              {appliedBadge.label}
                            </span>
                          </td>
                          {canEdit && (
                            <td style={{ padding: '8px 10px', textAlign: 'center' }}>
                              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                                {STUDENT_GRADE_ORDER.map((g) => {
                                  const isSelected = pickedGrade === g;
                                  const isApplied = g === currNorm;
                                  const gInfo = getGradeBadgeStyle(g);
                                  const btnLabel = g === 'មត្តេយ្យ' ? 'មត្តេយ្យ' : `ទី${toKhmerDigits(g)}`;
                                  return (
                                    <button
                                      key={g}
                                      type="button"
                                      onClick={() => handlePickDraftGrade(s, g)}
                                      title={isApplied ? `ត្រូវតាមថ្នាក់ដាក់ពាក្យ (${gInfo.label})` : `ប្ដូរទៅ ${gInfo.label}`}
                                      style={{
                                        minWidth: g === 'មត្តេយ្យ' ? 62 : 42,
                                        height: 30,
                                        padding: '0 8px',
                                        borderRadius: 7,
                                        border: isSelected
                                          ? `1.5px solid ${isApplied ? '#15803d' : outcome.text}`
                                          : '1px solid #cbd5e1',
                                        background: isSelected
                                          ? (isApplied ? '#15803d' : outcome.text)
                                          : '#f8fafc',
                                        color: isSelected ? '#ffffff' : '#334155',
                                        fontSize: 11.8,
                                        fontWeight: isSelected ? 800 : 700,
                                        cursor: 'pointer',
                                        whiteSpace: 'nowrap'
                                      }}
                                    >
                                      {btnLabel}
                                    </button>
                                  );
                                })}
                                <button
                                  type="button"
                                  onClick={() => handlePickDraftGrade(s, 'graduated')}
                                  title="បញ្ចប់ការសិក្សា / លាឈប់ (ផ្ទេរទៅផ្ទាំងសិស្សចប់)"
                                  style={{
                                    height: 30,
                                    padding: '0 9px',
                                    borderRadius: 7,
                                    border: pickedGrade === 'graduated' ? '1.5px solid #4338ca' : '1px solid #c7d2fe',
                                    background: pickedGrade === 'graduated' ? '#4f46e5' : '#eef2ff',
                                    color: pickedGrade === 'graduated' ? '#ffffff' : '#4338ca',
                                    fontSize: 11.4,
                                    fontWeight: 800,
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 3,
                                    whiteSpace: 'nowrap'
                                  }}
                                >
                                  <GraduationCap size={13} /> ចប់
                                </button>
                              </div>
                            </td>
                          )}
                          <td style={{ padding: '8px 10px', textAlign: 'center' }}>
                            <span
                              style={{
                                background: outcome.bg,
                                color: outcome.text,
                                border: `1px solid ${outcome.border}`,
                                padding: '3px 10px',
                                borderRadius: 999,
                                fontSize: 11.4,
                                fontWeight: 800,
                                whiteSpace: 'nowrap',
                                display: 'inline-block'
                              }}
                            >
                              {outcome.label}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {/* ================================================================= */}
          {/* TAB 3: GRADUATED / ARCHIVED STUDENTS TAB                          */}
          {/* ================================================================= */}
          {modeTab === 'graduated' && (
            <>
              <div
                style={{
                  background: '#eef2ff',
                  border: '1px solid #c7d2fe',
                  borderRadius: 10,
                  padding: '10px 12px',
                  marginBottom: 10,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 8
                }}
              >
                <div>
                  <div style={{ fontSize: 12.8, fontWeight: 800, color: '#3730a3' }}>
                    🎓 បញ្ជីសមណសិស្សបញ្ចប់ការសិក្សា / លាឈប់ ({toKhmerDigits(sortedGraduated.length)} អង្គ)
                  </div>
                  <div style={{ fontSize: 11.4, color: '#4338ca', marginTop: 2 }}>
                    រក្សាទុកដោយឡែកមិនលាយជាមួយបញ្ជីសកម្មឡើយ • អាចស្ដារចូលបញ្ជីសកម្មវិញបានគ្រប់ពេល
                  </div>
                </div>
                {sortedGraduated.length > 0 && canUploadExcel && (
                  <button
                    type="button"
                    onClick={handleExportGraduatedExcel}
                    style={{
                      background: '#4f46e5',
                      color: '#ffffff',
                      padding: '6px 11px',
                      borderRadius: 7,
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5
                    }}
                  >
                    <Download size={14} /> Export Excel
                  </button>
                )}
              </div>

              <div style={{ position: 'relative', marginBottom: 10 }}>
                <Search size={16} color="#94a3b8" style={{ position: 'absolute', left: 10, top: 10 }} />
                <input
                  type="text"
                  placeholder="ស្វែងរកសិស្សបញ្ចប់ការសិក្សា តាមឈ្មោះ ឪពុក-ម្ដាយ ឬឆ្នាំ..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  style={{ width: '100%', paddingLeft: 34, fontSize: 13 }}
                />
              </div>

              <div style={{ border: '1px solid #e2e8f0', borderRadius: 8, overflow: 'clip', background: '#ffffff' }}>
                {filteredGraduated.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: 30, color: '#94a3b8', fontSize: 13 }}>
                    មិនទាន់មានសមណសិស្សនៅក្នុងផ្ទាំង «បញ្ចប់ការសិក្សា» នៅឡើយទេ
                  </div>
                ) : (
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                    <thead>
                      <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', position: 'sticky', top: 0, zIndex: 2 }}>
                        <th style={{ padding: '9px 8px', width: 40, textAlign: 'center' }}>ល.រ</th>
                        <th style={{ padding: '9px 10px', textAlign: 'left' }}>គោត្តនាម-នាម</th>
                        <th style={{ padding: '9px 8px', width: 140, textAlign: 'center' }}>ឆ្នាំ & ស្ថានភាព</th>
                        {canEdit && <th style={{ padding: '9px 8px', width: 112, textAlign: 'center' }}>សកម្មភាព</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {filteredGraduated.map((g, idx) => (
                        <tr key={g.id} style={{ borderBottom: '1px solid #f1f5f9', background: '#ffffff' }}>
                          <td style={{ padding: '8px', textAlign: 'center', color: '#64748b', fontWeight: 600 }}>
                            {toKhmerDigits(idx + 1)}
                          </td>
                          <td style={{ padding: '8px 10px', fontWeight: 600, color: '#0f172a' }}>
                            <div>{g.name}</div>
                            {renderParentPhoneMeta(g)}
                            {g.guardianPhone && isMobile && (
                              <a
                                href={`tel:${toArabicDigits(g.guardianPhone).replace(/[^0-9+]/g, '')}`}
                                style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 11, color: '#047857', marginTop: 2 }}
                              >
                                <Phone size={11} /> ហៅទូរសព្ទ
                              </a>
                            )}
                          </td>
                          <td style={{ padding: '8px', textAlign: 'center' }}>
                            <div style={{ fontSize: 11.5, fontWeight: 700, color: '#3730a3' }}>
                              {g.graduationReason || 'បញ្ចប់ថ្នាក់ទី ៣'}
                            </div>
                            <div style={{ fontSize: 11, color: '#64748b' }}>
                              {getGradeBadgeStyle(g.graduatedFromGrade || g.grade).label} • ឆ្នាំ {toKhmerDigits(g.graduatedYear || activeYear)}
                            </div>
                          </td>
                          {canEdit && (
                            <td style={{ padding: '8px', textAlign: 'center' }}>
                              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                <button
                                  type="button"
                                  onClick={() => handleRestoreGraduated(g)}
                                  style={{
                                    background: '#ecfdf5',
                                    border: '1px solid #a7f3d0',
                                    color: '#047857',
                                    padding: '4px 8px',
                                    borderRadius: 6,
                                    fontSize: 11.5,
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 3
                                  }}
                                  title="ស្ដារចូលបញ្ជីសកម្មវិញ"
                                >
                                  <RotateCcw size={12} /> ស្ដារ
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteGraduated(g)}
                                  style={{
                                    background: '#fef2f2',
                                    border: '1px solid #fee2e2',
                                    color: '#dc2626',
                                    padding: '4px 6px',
                                    borderRadius: 6,
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    cursor: 'pointer'
                                  }}
                                  title="លុបជាអចិន្ត្រៃយ៍"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer (Sticky Test Result Confirm Bar when editing Test Results) */}
        <div
          className="student-master-modal-footer"
          style={{
            display: 'flex',
            justifyContent:
              modeTab === 'placement' || canReset ? 'space-between' : 'flex-end',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 8,
            padding: isMobile ? '10px 12px' : '12px 18px',
            borderTop: '1px solid #e2e8f0',
            background: modeTab === 'placement' && draftSummary.total > 0 ? '#f0fdf4' : '#f8fafc',
            flexShrink: 0
          }}
        >
          {modeTab === 'placement' ? (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', fontSize: isMobile ? 11.6 : 12.6, fontWeight: 700 }}>
                {draftSummary.total > 0 ? (
                  <>
                    <span style={{ color: '#0f172a' }}>
                      បានកែ {toKhmerDigits(draftSummary.total)} អង្គ៖
                    </span>
                    {draftSummary.up > 0 && (
                      <span style={{ background: '#dbeafe', color: '#1d4ed8', padding: '2px 8px', borderRadius: 999, fontSize: 11.4 }}>
                        ⬆️ ឡើង {toKhmerDigits(draftSummary.up)}
                      </span>
                    )}
                    {draftSummary.down > 0 && (
                      <span style={{ background: '#ffedd5', color: '#c2410c', padding: '2px 8px', borderRadius: 999, fontSize: 11.4 }}>
                        ⬇️ ចុះ {toKhmerDigits(draftSummary.down)}
                      </span>
                    )}
                    {draftSummary.graduated > 0 && (
                      <span style={{ background: '#eef2ff', color: '#4338ca', padding: '2px 8px', borderRadius: 999, fontSize: 11.4 }}>
                        🎓 ចប់ {toKhmerDigits(draftSummary.graduated)}
                      </span>
                    )}
                  </>
                ) : (
                  <span style={{ color: '#64748b', fontWeight: 500 }}>
                    {isMobile ? 'ចុចជ្រើសថ្នាក់ថ្មី រួចចុចសម្រេច' : 'ចុចជ្រើសថ្នាក់ថ្មីឱ្យសិស្សដែលត្រូវ ឡើង ឬ ចុះថ្នាក់ រួចចុចសម្រេច'}
                  </span>
                )}
              </div>

              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7, marginLeft: 'auto' }}>
                {draftSummary.total > 0 ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setDraftGrades({})}
                      style={{
                        background: '#ffffff',
                        border: '1px solid #cbd5e1',
                        color: '#475569',
                        padding: isMobile ? '7px 11px' : '7px 14px',
                        borderRadius: 8,
                        fontSize: 12.6,
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      បោះបង់
                    </button>
                    <button
                      type="button"
                      onClick={handleCommitDraftGrades}
                      style={{
                        background: '#15803d',
                        color: '#ffffff',
                        border: 'none',
                        padding: isMobile ? '7px 13px' : '8px 18px',
                        borderRadius: 8,
                        fontSize: 13,
                        fontWeight: 800,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5
                      }}
                    >
                      <Check size={15} />
                      <span>សម្រេចលទ្ធផល Test ({toKhmerDigits(draftSummary.total)})</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={handleRequestClose}
                    style={{
                      background: '#b45309',
                      color: '#ffffff',
                      padding: '6px 18px',
                      borderRadius: 6,
                      fontSize: 13,
                      fontWeight: 600
                    }}
                  >
                    រួចរាល់
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              {canReset && (
                <button
                  type="button"
                  onClick={handleResetDefault}
                  style={{
                    background: 'transparent',
                    color: '#64748b',
                    fontSize: 12,
                    textDecoration: 'underline'
                  }}
                >
                  កំណត់ទៅបញ្ជីដើមវិញ
                </button>
              )}
              <button
                type="button"
                onClick={handleRequestClose}
                style={{
                  background: '#b45309',
                  color: '#ffffff',
                  padding: '6px 18px',
                  borderRadius: 6,
                  fontSize: 13,
                  fontWeight: 600
                }}
              >
                រួចរាល់
              </button>
            </>
          )}
        </div>
      </div>

      {/* 4x6 Student Photo Gallery & Single Lightbox Modal inside បញ្ជីសិស្ស */}
      <StudentPhotoGalleryModal
        isOpen={photoGalleryOpen || Boolean(singlePhotoStudent)}
        onClose={() => {
          setPhotoGalleryOpen(false);
          setSinglePhotoStudent(null);
        }}
        baseTitle="រូបសិស្សបច្ចុប្បន្ន"
        title="រូបសិស្សបច្ចុប្បន្ន"
        singleStudent={singlePhotoStudent}
        students={filteredStudents}
        classTabs={photoGalleryClassTabs}
        initialClassId={selectedGradeFilter === 'all' ? 'all' : (activeSheetMeta?.key || 'all')}
        canEdit={canEdit}
        isMobile={isMobile}
        useKhmerNumerals
        onUpdatePhoto={handleUpdateMasterStudentPhoto}
        onUpdateDocPhoto={handleUpdateMasterStudentDocPhoto}
      />
    </div>
  );
}
