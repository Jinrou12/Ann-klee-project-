import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  GraduationCap,
  RefreshCw,
  CheckCircle2,
  Lock,
  AlertCircle,
  User,
  Users,
  MapPin,
  Phone,
  Search,
  Send,
  BadgeCheck,
  Camera,
  Upload,
  Trash2,
  ArrowRight,
  ArrowLeft,
  Plus,
  X,
  Edit3,
  ClipboardList,
  CheckSquare,
  Square,
  BookOpen,
  FileText,
  ZoomIn
} from 'lucide-react';
import A4SheetScaler from './A4SheetScaler';
import OfficialStudentEnrollFormDocument from './OfficialStudentEnrollFormDocument';
import PublicFormValidationPopup, { scrollAndFocusPublicField } from './PublicFormValidationPopup';
import {
  fetchStudentEnrollConfig,
  fetchReturningStudentDirectory,
  fetchOnlineStudentEnrollments,
  submitOnlineStudentEnrollment,
  formatStudentDobAndAge,
  evaluateStudentEnrollChecklist,
  getOrCreateEnrollDeviceId,
  getDeviceOwnedEnrollments,
  recordDeviceOwnedEnrollment,
  isStudentOwnedByDevice,
  isStudentClaimedByOtherDevice,
  ENROLL_GRADE_OPTIONS
} from '../utils/studentOnlineEnroll';
import { normalizeStudentNameKey } from '../utils/studentMaster';
import {
  uploadPortrait4x6ToStorage,
  captureAndUploadPortrait4x6,
  uploadDocumentPhotoToStorage,
  captureAndUploadDocumentPhoto,
  deletePhotoFromStorageByUrl
} from '../utils/photoStorageService';
import { INITIAL_STUDENT_PROFILES_2026 } from '../utils/studentHistoryData';
import { KHMER_SOLAR_MONTHS } from '../utils/khmerCalendar';
import { toKhmerDigits, toArabicDigits } from '../utils/khmerNumerals';
import MobileCustomSelect from './mobile/MobileCustomSelect';

const LAY_GENDER_OPTIONS = ['ប្រុស', 'ស្រី'];
const MONK_RANK_OPTIONS = ['សាមណេរ', 'ភិក្ខុ'];
const MONK_DOC_TYPE_OPTIONS = ['សង្ឃដីកា', 'ឆាយា'];
const STUDENT_ROLE_OPTIONS = ['សមណៈសិស្ស'];
const DAYS_LIST = Array.from({ length: 31 }, (_, i) => i + 1);
const CURRENT_YEAR = new Date().getFullYear();
const STUDENT_BIRTH_YEARS = Array.from({ length: 35 }, (_, i) => CURRENT_YEAR - 4 - i);

function parseDobToParts(rawDob) {
  const clean = toArabicDigits(String(rawDob || '')).trim();
  if (!clean) return { day: '', month: '', year: '' };
  const dmy = clean.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (dmy) {
    return {
      day: String(parseInt(dmy[1], 10) || ''),
      month: String(parseInt(dmy[2], 10) || ''),
      year: dmy[3]
    };
  }
  const ymd = clean.match(/^(\d{4})[/.-](\d{1,2})[/.-](\d{1,2})$/);
  if (ymd) {
    return {
      day: String(parseInt(ymd[3], 10) || ''),
      month: String(parseInt(ymd[2], 10) || ''),
      year: ymd[1]
    };
  }
  return { day: '', month: '', year: '' };
}

const fieldLabelStyle = {
  display: 'block',
  fontSize: 13.5,
  fontWeight: 700,
  color: '#1e293b',
  marginBottom: 6
};

const fieldInputStyle = (hasError = false) => ({
  width: '100%',
  minHeight: 44,
  padding: '10px 13px',
  borderRadius: 11,
  border: `1.5px solid ${hasError ? '#dc2626' : '#cbd5e1'}`,
  background: '#ffffff',
  color: '#0f172a',
  fontSize: 15,
  fontFamily: 'inherit',
  boxSizing: 'border-box',
  outline: 'none',
  WebkitAppearance: 'none'
});

const sectionCardStyle = {
  background: '#ffffff',
  borderRadius: 16,
  border: '1px solid #e2e8f0',
  padding: '18px 16px',
  boxShadow: '0 2px 10px rgba(15, 23, 42, 0.04)',
  display: 'flex',
  flexDirection: 'column',
  gap: 14
};

function buildFallbackDirectoryFromSeed() {
  const gradeLabelMap = { k: 'ថ្នាក់មត្តេយ្យ', g1: 'ថ្នាក់ទី១', g2: 'ថ្នាក់ទី២', g3: 'ថ្នាក់ទី៣' };
  const nextGradeMap = { k: 'g1', g1: 'g2', g2: 'g3', g3: 'g3' };
  const out = [];
  ['k', 'g1', 'g2', 'g3'].forEach((gKey) => {
    (INITIAL_STUDENT_PROFILES_2026[gKey] || []).forEach((r) => {
      out.push({
        profileId: r.id || '',
        studentId: String(r.studentId || '').trim(),
        name: String(r.name || '').trim(),
        gender: r.gender || 'បព្វជិត',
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
        photoUrl: r.photoUrl || ''
      });
    });
  });
  return out;
}

function SectionTitle({ icon: Icon, number, title }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 9, paddingBottom: 10, borderBottom: '1px dashed #e2e8f0' }}>
      <div
        style={{
          width: 30,
          height: 30,
          borderRadius: 9,
          background: 'linear-gradient(135deg, #0f766e 0%, #0d9488 100%)',
          color: '#ffffff',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0
        }}
      >
        <Icon size={16} />
      </div>
      <div style={{ fontSize: 15, fontWeight: 800, color: '#0f172a' }}>
        {number}. {title}
      </div>
    </div>
  );
}

function CompactCheckBadge({ checked, label, titleText = '', accent = 'teal', compact = false }) {
  const palette = checked
    ? { bg: '#ecfdf5', border: '#6ee7b7', text: '#047857', icon: '#059669' }
    : accent === 'payment'
      ? { bg: '#fffbeb', border: '#fcd34d', text: '#b45309', icon: '#d97706' }
      : { bg: '#fef2f2', border: '#fecaca', text: '#b91c1c', icon: '#dc2626' };
  return (
    <span
      title={titleText}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: compact ? 2.5 : 4,
        padding: compact ? '3px 5px' : '4px 8px',
        borderRadius: 7,
        border: `1.3px solid ${palette.border}`,
        background: palette.bg,
        color: palette.text,
        fontSize: compact ? 10 : 11.4,
        fontWeight: 800,
        lineHeight: 1.2,
        whiteSpace: 'nowrap',
        flexShrink: 0
      }}
    >
      {checked ? (
        <CheckSquare size={compact ? 11.5 : 13} color={palette.icon} style={{ flexShrink: 0 }} />
      ) : (
        <Square size={compact ? 11.5 : 13} color={palette.icon} style={{ flexShrink: 0 }} />
      )}
      <span>{label}</span>
    </span>
  );
}

function StatusCheckPill({ checked, label, missingText = 'មិនទាន់បំពេញ', accent = 'teal' }) {
  const palette = checked
    ? { bg: '#ecfdf5', border: '#6ee7b7', text: '#047857', icon: '#059669' }
    : accent === 'payment'
      ? { bg: '#fffbeb', border: '#fcd34d', text: '#b45309', icon: '#d97706' }
      : { bg: '#fef2f2', border: '#fecaca', text: '#b91c1c', icon: '#dc2626' };
  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 5,
        padding: '5px 9px',
        borderRadius: 9,
        border: `1.5px solid ${palette.border}`,
        background: palette.bg,
        color: palette.text,
        fontSize: 11.8,
        fontWeight: 800,
        lineHeight: 1.3
      }}
    >
      {checked ? (
        <CheckSquare size={14} color={palette.icon} style={{ flexShrink: 0 }} />
      ) : (
        <Square size={14} color={palette.icon} style={{ flexShrink: 0 }} />
      )}
      <span>{checked ? label : `${label} (${missingText})`}</span>
    </div>
  );
}

export default function PublicStudentEnrollPage({ year = '2026', prefillCode = '' }) {
  const yNum = parseInt(String(year || '2026'), 10) || 2026;
  const academicYearKh = `${toKhmerDigits(yNum)}-${toKhmerDigits(yNum + 1)}`;

  const [config, setConfig] = useState(null);
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [pinInput, setPinInput] = useState(prefillCode || '');
  const [pinUnlocked, setPinUnlocked] = useState(false);
  const [pinError, setPinError] = useState('');

  // Top-level Page Mode: 'form' (បំពេញពាក្យ) | 'roster' (មើលឈ្មោះ & ប្រអប់ធីក ៣)
  const [pageMode, setPageMode] = useState('form');
  const [rosterSearch, setRosterSearch] = useState('');
  const [rosterGradeFilter, setRosterGradeFilter] = useState('all'); // 'all' | 'k' | 'g1' | 'g2' | 'g3'
  const [rosterStatusFilter, setRosterStatusFilter] = useState('all'); // 'all' | 'mine' | 'missing_personal' | 'missing_guardian' | 'unpaid' | 'paid' | 'complete'
  const [onlineSubs, setOnlineSubs] = useState([]);
  const [refreshingRoster, setRefreshingRoster] = useState(false);

  // Per-Device Ownership Registry (one device can register multiple students & edit ONLY its own students!)
  const [myDeviceId] = useState(() => getOrCreateEnrollDeviceId());
  const [ownedRegistry, setOwnedRegistry] = useState(() => getDeviceOwnedEnrollments(year));
  const [isCompactScreen, setIsCompactScreen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 720 : false
  );

  useEffect(() => {
    setOwnedRegistry(getDeviceOwnedEnrollments(year));
  }, [year]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onResize = () => setIsCompactScreen(window.innerWidth <= 720);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // 2-Step Unified Form Tab: 'personal' (១. ប្រវត្តិរូបផ្ទាល់ខ្លួន) | 'guardian' (២. ព័ត៌មានអាណាព្យាបាល)
  const [activeStep, setActiveStep] = useState('personal');

  // Directory for Smart Auto-Fill when typing an existing student's Name or ID
  const [directory, setDirectory] = useState(() => buildFallbackDirectoryFromSeed());
  const [matchedReturning, setMatchedReturning] = useState(null);
  const [dismissedAutoMatch, setDismissedAutoMatch] = useState(false);

  // Unified Student + Monastic (Image 3) + Guardian Form State
  const [targetGrade, setTargetGrade] = useState('k');
  const [name, setName] = useState('');
  const [nameLatin, setNameLatin] = useState('');
  const [gender, setGender] = useState('បព្វជិត');
  const [monkRank, setMonkRank] = useState('សាមណេរ');
  const [vassa, setVassa] = useState('');
  const [templeName, setTempleName] = useState('');
  const [templeVillage, setTempleVillage] = useState('');
  const [templeCommune, setTempleCommune] = useState('');
  const [templeDistrict, setTempleDistrict] = useState('');
  const [templeProvince, setTempleProvince] = useState('កំពង់ចាម');
  const [monkDocType, setMonkDocType] = useState('សង្ឃដីកា');
  const [monkDocNo, setMonkDocNo] = useState('');
  const [studentRole, setStudentRole] = useState('សមណៈសិស្ស');
  const [studyPlace, setStudyPlace] = useState('វត្តខេមវ័ន (បឹងស្នាយ)');
  const [dobDay, setDobDay] = useState('');
  const [dobMonth, setDobMonth] = useState('');
  const [dobYear, setDobYear] = useState('');
  const [village, setVillage] = useState('');
  const [commune, setCommune] = useState('');
  const [district, setDistrict] = useState('');
  const [province, setProvince] = useState('កំពង់ចាម');
  const [fatherName, setFatherName] = useState('');
  const [motherName, setMotherName] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [showParentPhone2, setShowParentPhone2] = useState(false);
  const [parentPhone2, setParentPhone2] = useState('');
  const [abbotName, setAbbotName] = useState('');
  const [abbotPhone, setAbbotPhone] = useState('');
  const [guardianVillage, setGuardianVillage] = useState('');
  const [guardianCommune, setGuardianCommune] = useState('');
  const [guardianDistrict, setGuardianDistrict] = useState('');
  const [guardianProvince, setGuardianProvince] = useState('កំពង់ចាម');

  // 3-Way Monastic Sync: ភេទ (បព្វជិត ឬ គ្រហស្ថ -> ប្រុស/ស្រី) <-> បួសជា (សាមណេរ/ភិក្ខុ) <-> កាន់លេខឯកសារ (សង្ឃដីកា/ឆាយា)
  const isMonk = gender === 'បព្វជិត';

  const handleGenderCategoryChange = (category) => {
    if (category === 'បព្វជិត') {
      setGender('បព្វជិត');
      if (monkRank === 'ភិក្ខុ') {
        setMonkDocType('ឆាយា');
      } else {
        setMonkRank('សាមណេរ');
        setMonkDocType('សង្ឃដីកា');
      }
      setStudentRole('សមណៈសិស្ស');
    } else {
      setGender((prev) => (prev === 'ស្រី' ? 'ស្រី' : 'ប្រុស'));
      setMonkRank('');
      setVassa('');
      setMonkDocType('');
      setMonkDocNo('');
    }
  };

  const handleMonkRankSync = (nextRank) => {
    setMonkRank(nextRank);
    if (nextRank === 'សាមណេរ') {
      setGender('បព្វជិត');
      setMonkDocType('សង្ឃដីកា');
    } else if (nextRank === 'ភិក្ខុ') {
      setGender('បព្វជិត');
      setMonkDocType('ឆាយា');
    }
  };

  const handleMonkDocTypeSync = (nextDocType) => {
    setMonkDocType(nextDocType);
    if (nextDocType === 'សង្ឃដីកា') {
      setGender('បព្វជិត');
      setMonkRank('សាមណេរ');
    } else if (nextDocType === 'ឆាយា') {
      setGender('បព្វជិត');
      setMonkRank('ភិក្ខុ');
    }
  };

  // 3 Photo Slots: (1) 4x6 Profile (Camera + Upload), (2) Enrollment Form (Camera-only), (3) Birth Certificate (Camera-only)
  const [photoUrl, setPhotoUrl] = useState('');
  const [enrollFormPhotoUrl, setEnrollFormPhotoUrl] = useState('');
  const [birthCertPhotoUrl, setBirthCertPhotoUrl] = useState('');
  const [photoBusySlot, setPhotoBusySlot] = useState(null); // null | 'profile' | 'enrollForm' | 'birthCert'
  const [photoError, setPhotoError] = useState('');
  const [webcamOpen, setWebcamOpen] = useState(false);
  const [webcamTarget, setWebcamTarget] = useState('profile'); // 'profile' | 'enrollForm' | 'birthCert'
  const [webcamError, setWebcamError] = useState('');
  const [previewPhotoModal, setPreviewPhotoModal] = useState(null); // { url, title } | null
  const [activePhotoBox, setActivePhotoBox] = useState(null); // null | 'profile' | 'enrollForm' | 'birthCert'
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const uploadInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const enrollFormCameraInputRef = useRef(null);
  const birthCertCameraInputRef = useRef(null);
  const photoBusy = Boolean(photoBusySlot);

  const stopWebcam = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {
          // ignore
        }
      });
      streamRef.current = null;
    }
    setWebcamOpen(false);
    setWebcamError('');
  };

  useEffect(() => () => stopWebcam(), []);

  const handlePhotoFileSelected = async (file) => {
    if (!file) return;
    setPhotoBusySlot('profile');
    setPhotoError('');
    try {
      const oldUrl = photoUrl;
      const hint = matchedReturning?.studentId || matchedReturning?.profileId || 'student';
      const { publicUrl } = await uploadPortrait4x6ToStorage(file, {
        category: 'students',
        entityHint: hint
      });
      setPhotoUrl(publicUrl);
      setActivePhotoBox(null);
      if (oldUrl && oldUrl !== publicUrl && oldUrl !== matchedReturning?.photoUrl) {
        deletePhotoFromStorageByUrl(oldUrl).catch(() => {});
      }
    } catch (err) {
      setPhotoError(err?.message || '⚠️ មិនអាចផ្ទុករូបថតទៅ Cloud បានទេ សូមសាកម្ដងទៀត!');
    } finally {
      setPhotoBusySlot(null);
    }
  };

  const handleDocumentPhotoFileSelected = async (file, slot) => {
    if (!file) return;
    const isEnrollDoc = slot === 'enrollForm';
    setPhotoBusySlot(slot);
    setPhotoError('');
    try {
      const oldUrl = isEnrollDoc ? enrollFormPhotoUrl : birthCertPhotoUrl;
      const savedReturningUrl = isEnrollDoc
        ? matchedReturning?.enrollFormPhotoUrl
        : matchedReturning?.birthCertPhotoUrl;
      const baseHint = matchedReturning?.studentId || matchedReturning?.profileId || 'student';
      const hint = `${baseHint}_${isEnrollDoc ? 'enroll' : 'birthcert'}`;
      const { publicUrl } = await uploadDocumentPhotoToStorage(file, {
        category: 'students',
        entityHint: hint
      });
      if (isEnrollDoc) setEnrollFormPhotoUrl(publicUrl);
      else setBirthCertPhotoUrl(publicUrl);
      setActivePhotoBox(null);
      if (oldUrl && oldUrl !== publicUrl && oldUrl !== savedReturningUrl) {
        deletePhotoFromStorageByUrl(oldUrl).catch(() => {});
      }
    } catch (err) {
      setPhotoError(err?.message || '⚠️ មិនអាចផ្ទុករូបឯកសារទៅ Cloud បានទេ សូមសាកម្ដងទៀត!');
    } finally {
      setPhotoBusySlot(null);
    }
  };

  const handleOpenCamera = async (target = 'profile') => {
    setPhotoError('');
    const isTouch = typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
    if (isTouch) {
      if (target === 'enrollForm') enrollFormCameraInputRef.current?.click();
      else if (target === 'birthCert') birthCertCameraInputRef.current?.click();
      else cameraInputRef.current?.click();
      return;
    }
    if (navigator?.mediaDevices?.getUserMedia) {
      setWebcamTarget(target);
      setWebcamError('');
      setWebcamOpen(true);
      try {
        const videoConstraints =
          target === 'profile'
            ? { facingMode: 'user', width: { ideal: 720 }, height: { ideal: 960 } }
            : { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 960 } };
        const stream = await navigator.mediaDevices.getUserMedia({
          video: videoConstraints,
          audio: false
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
      } catch {
        stopWebcam();
        if (target === 'profile') {
          setPhotoError('មិនអាចបើកកាមេរ៉ាបានទេ សូមជ្រើសរូបពីឯកសារ (Upload) ជំនួសវិញ');
          uploadInputRef.current?.click();
        } else {
          setPhotoError('មិនអាចបើកកាមេរ៉ាបានទេ — ប្រអប់នេះសម្រាប់ថតភ្លាមផ្ទាល់ សូមអនុញ្ញាតកាមេរ៉ា ឬបើក Link លើទូរស័ព្ទ!');
        }
      }
    } else if (target === 'profile') {
      cameraInputRef.current?.click();
    } else {
      setPhotoError('ឧបករណ៍នេះមិនមានកាមេរ៉ាសម្រាប់ថតផ្ទាល់ទេ សូមបើក Link នេះលើទូរស័ព្ទដើម្បីថតភ្លាម!');
    }
  };

  const handleSnapWebcam = async () => {
    const target = webcamTarget || 'profile';
    setPhotoBusySlot(target);
    setWebcamError('');
    try {
      const baseHint = matchedReturning?.studentId || matchedReturning?.profileId || 'student';
      if (target === 'profile') {
        const oldUrl = photoUrl;
        const { publicUrl } = await captureAndUploadPortrait4x6(videoRef.current, {
          category: 'students',
          entityHint: baseHint
        });
        setPhotoUrl(publicUrl);
        setActivePhotoBox(null);
        if (oldUrl && oldUrl !== publicUrl && oldUrl !== matchedReturning?.photoUrl) {
          deletePhotoFromStorageByUrl(oldUrl).catch(() => {});
        }
      } else {
        const isEnrollDoc = target === 'enrollForm';
        const oldUrl = isEnrollDoc ? enrollFormPhotoUrl : birthCertPhotoUrl;
        const savedReturningUrl = isEnrollDoc
          ? matchedReturning?.enrollFormPhotoUrl
          : matchedReturning?.birthCertPhotoUrl;
        const { publicUrl } = await captureAndUploadDocumentPhoto(videoRef.current, {
          category: 'students',
          entityHint: `${baseHint}_${isEnrollDoc ? 'enroll' : 'birthcert'}`
        });
        if (isEnrollDoc) setEnrollFormPhotoUrl(publicUrl);
        else setBirthCertPhotoUrl(publicUrl);
        setActivePhotoBox(null);
        if (oldUrl && oldUrl !== publicUrl && oldUrl !== savedReturningUrl) {
          deletePhotoFromStorageByUrl(oldUrl).catch(() => {});
        }
      }
      stopWebcam();
    } catch (err) {
      const msg = err?.message || '⚠️ មិនអាចថត និងផ្ទុករូបភាពបានទេ!';
      setWebcamError(msg);
      setPhotoError(msg);
    } finally {
      setPhotoBusySlot(null);
    }
  };

  // Submission & Edit-Again State
  const [errors, setErrors] = useState({});
  const [validationPopupItems, setValidationPopupItems] = useState([]);
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedResult, setSubmittedResult] = useState(null);
  const [editingMeta, setEditingMeta] = useState(null); // { submissionId, recordId, submittedAt }

  useEffect(() => {
    document.title = `ចុះឈ្មោះចូលរៀនសមណ-សិស្ស ${academicYearKh} — ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង`;
  }, [academicYearKh]);

  const loadDirectoryAndSubs = async () => {
    const [dirList, subsList] = await Promise.all([
      fetchReturningStudentDirectory(year),
      fetchOnlineStudentEnrollments(year)
    ]);
    if (Array.isArray(dirList) && dirList.length > 0) {
      setDirectory(dirList);
    }
    if (Array.isArray(subsList)) {
      setOnlineSubs(subsList);
    }
  };

  useEffect(() => {
    let alive = true;
    Promise.all([
      fetchStudentEnrollConfig(year),
      fetchReturningStudentDirectory(year),
      fetchOnlineStudentEnrollments(year)
    ])
      .then(([cfg, dirList, subsList]) => {
        if (!alive) return;
        setConfig(cfg);
        if (!cfg.pinCode || (prefillCode && prefillCode === cfg.pinCode)) {
          setPinUnlocked(true);
        }
        if (Array.isArray(dirList) && dirList.length > 0) {
          setDirectory(dirList);
        }
        if (Array.isArray(subsList)) {
          setOnlineSubs(subsList);
        }
      })
      .finally(() => {
        if (alive) setLoadingConfig(false);
      });
    return () => {
      alive = false;
    };
  }, [year, prefillCode]);

  const handleRefreshRoster = async () => {
    setRefreshingRoster(true);
    try {
      await loadDirectoryAndSubs();
    } finally {
      setRefreshingRoster(false);
    }
  };

  // Unified Live Enrollment Roster (Directory + Live Online Submissions -> 1 row per student, preserving admin payment flag!)
  const unifiedRoster = useMemo(() => {
    const gradeLabelMap = { k: 'ថ្នាក់មត្តេយ្យ', g1: 'ថ្នាក់ទី១', g2: 'ថ្នាក់ទី២', g3: 'ថ្នាក់ទី៣' };
    const byKey = new Map();

    const makeKey = (stu) => {
      const sid = String(stu?.studentId || '').trim();
      const nk = normalizeStudentNameKey(stu?.name);
      return sid ? `id:${sid}` : nk ? `name:${nk}` : `raw:${stu?.profileId || stu?.id || Math.random()}`;
    };

    (directory || []).forEach((s) => {
      if (!s || !s.name) return;
      const gKey = ['k', 'g1', 'g2', 'g3'].includes(s.currentGradeKey) ? s.currentGradeKey : 'k';
      const entry = {
        ...s,
        gradeKey: gKey,
        gradeLabel: s.currentGradeLabel || gradeLabelMap[gKey] || 'ថ្នាក់មត្តេយ្យ',
        enrollFeePaid: Boolean(s.enrollFeePaid)
      };
      byKey.set(makeKey(entry), entry);
    });

    // Overlay live online submissions (so brand-new submissions & edits appear immediately before admin refreshes!)
    (onlineSubs || []).forEach((sub) => {
      const rec = sub?.record;
      if (!rec || !rec.name) return;
      const gKey = ['k', 'g1', 'g2', 'g3'].includes(sub.targetGradeKey) ? sub.targetGradeKey : 'k';
      const nk = normalizeStudentNameKey(rec.name);
      const sid = String(rec.studentId || '').trim();
      let matchKey = null;
      for (const [k, v] of byKey.entries()) {
        if (
          (sub.submissionId && v.onlineSubmissionId === sub.submissionId) ||
          (sid && v.studentId === sid) ||
          (nk && normalizeStudentNameKey(v.name) === nk)
        ) {
          matchKey = k;
          break;
        }
      }
      if (matchKey) {
        const prev = byKey.get(matchKey);
        byKey.set(matchKey, {
          ...prev,
          ...rec,
          profileId: prev.profileId || rec.id || '',
          onlineSubmissionId: sub.submissionId || prev.onlineSubmissionId || '',
          submittedByDeviceId: rec.submittedByDeviceId || sub.submittedByDeviceId || prev.submittedByDeviceId || '',
          gradeKey: gKey,
          currentGradeKey: gKey,
          gradeLabel: gradeLabelMap[gKey] || prev.gradeLabel,
          currentGradeLabel: gradeLabelMap[gKey] || prev.currentGradeLabel,
          studentId: prev.studentId || sid,
          enrollFeePaid: Boolean(prev.enrollFeePaid),
          enrollFeeAmount: prev.enrollFeeAmount || 0,
          enrollFeePaidAt: prev.enrollFeePaidAt || ''
        });
      } else {
        const fresh = {
          ...rec,
          profileId: rec.id || '',
          onlineSubmissionId: sub.submissionId || '',
          submittedByDeviceId: rec.submittedByDeviceId || sub.submittedByDeviceId || '',
          gradeKey: gKey,
          currentGradeKey: gKey,
          gradeLabel: gradeLabelMap[gKey] || 'ថ្នាក់មត្តេយ្យ',
          currentGradeLabel: gradeLabelMap[gKey] || 'ថ្នាក់មត្តេយ្យ',
          suggestedNextGradeKey: gKey,
          enrollFeePaid: false
        };
        byKey.set(makeKey(fresh), fresh);
      }
    });

    const gradeRank = { k: 0, g1: 1, g2: 2, g3: 3 };
    return Array.from(byKey.values())
      .map((s) => ({
        ...s,
        checklist: evaluateStudentEnrollChecklist(s),
        isOwnedByMe: isStudentOwnedByDevice(s, myDeviceId, ownedRegistry),
        claimedByOther: isStudentClaimedByOtherDevice(s, myDeviceId)
      }))
      .sort((a, b) => {
        const gDiff = (gradeRank[a.gradeKey] ?? 9) - (gradeRank[b.gradeKey] ?? 9);
        if (gDiff !== 0) return gDiff;
        return String(a.name || '').localeCompare(String(b.name || ''), 'km');
      });
  }, [directory, onlineSubs, myDeviceId, ownedRegistry]);

  const rosterStats = useMemo(() => {
    let paid = 0;
    let unpaid = 0;
    let missingPersonal = 0;
    let missingGuardian = 0;
    let complete = 0;
    let ownedByMe = 0;
    unifiedRoster.forEach((s) => {
      if (s.checklist.paidDone) paid += 1;
      else unpaid += 1;
      if (!s.checklist.personalDone) missingPersonal += 1;
      if (!s.checklist.guardianDone) missingGuardian += 1;
      if (s.checklist.allDone) complete += 1;
      if (s.isOwnedByMe) ownedByMe += 1;
    });
    return {
      total: unifiedRoster.length,
      paid,
      unpaid,
      missingPersonal,
      missingGuardian,
      complete,
      ownedByMe
    };
  }, [unifiedRoster]);

  const filteredRoster = useMemo(() => {
    const qRaw = String(rosterSearch || '').trim();
    const qAscii = toArabicDigits(qRaw).toLowerCase();
    const qCompact = qAscii.replace(/\s+/g, '');
    return unifiedRoster.filter((s) => {
      if (rosterGradeFilter !== 'all' && s.gradeKey !== rosterGradeFilter) return false;
      if (rosterStatusFilter === 'mine' && !s.isOwnedByMe) return false;
      if (rosterStatusFilter === 'missing_personal' && s.checklist.personalDone) return false;
      if (rosterStatusFilter === 'missing_guardian' && s.checklist.guardianDone) return false;
      if (rosterStatusFilter === 'unpaid' && s.checklist.paidDone) return false;
      if (rosterStatusFilter === 'paid' && !s.checklist.paidDone) return false;
      if (rosterStatusFilter === 'complete' && !s.checklist.allDone) return false;
      if (!qAscii) return true;
      const nm = String(s.name || '').toLowerCase();
      const nmCompact = nm.replace(/\s+/g, '');
      const sid = toArabicDigits(String(s.studentId || '')).toLowerCase();
      const gl = String(s.gradeLabel || '').toLowerCase();
      return nm.includes(qAscii) || nmCompact.includes(qCompact) || (sid && sid.includes(qCompact)) || gl.includes(qAscii);
    });
  }, [unifiedRoster, rosterSearch, rosterGradeFilter, rosterStatusFilter]);

  const computedDobAge = useMemo(
    () => formatStudentDobAndAge(dobDay, dobMonth, dobYear),
    [dobDay, dobMonth, dobYear]
  );

  const nameMatches = useMemo(() => {
    if (matchedReturning || dismissedAutoMatch) return [];
    const qRaw = String(name || '').trim();
    if (qRaw.length < 2) return [];
    const qAscii = toArabicDigits(qRaw).toLowerCase();
    const qCompact = qAscii.replace(/\s+/g, '');
    return unifiedRoster
      .filter((s) => {
        const sid = toArabicDigits(String(s.studentId || '')).toLowerCase();
        const sName = String(s.name || '').toLowerCase();
        const sCompact = sName.replace(/\s+/g, '');
        return (
          (sid && sid.includes(qCompact)) ||
          sName.includes(qAscii) ||
          sCompact.includes(qCompact)
        );
      })
      .slice(0, 6);
  }, [name, unifiedRoster, matchedReturning, dismissedAutoMatch]);

  const applyReturningStudentAutoFill = (stu, { preserveDraft = false } = {}) => {
    const dobParts = parseDobToParts(stu.dob);
    const gType = stu.guardianType === 'abbot' ? 'abbot' : 'parents';
    const pOwner =
      stu.guardianPhoneOwner === 'abbot' || stu.guardianPhoneOwner === 'parents'
        ? stu.guardianPhoneOwner
        : gType === 'abbot'
          ? 'abbot'
          : 'parents';
    const secOwner =
      stu.secondaryPhoneOwner === 'abbot' || stu.secondaryPhoneOwner === 'parents'
        ? stu.secondaryPhoneOwner
        : pOwner === 'abbot'
          ? 'parents'
          : 'abbot';
    const thirdOwner =
      stu.thirdPhoneOwner === 'abbot' || stu.thirdPhoneOwner === 'parents'
        ? stu.thirdPhoneOwner
        : 'abbot';

    const parentPhones = [];
    let nextAbbotPhone = '';
    const collectPhone = (num, owner) => {
      const clean = String(num || '').trim();
      if (!clean) return;
      if (owner === 'abbot' && !nextAbbotPhone) nextAbbotPhone = clean;
      else if (owner === 'parents') parentPhones.push(clean);
      else if (!nextAbbotPhone) nextAbbotPhone = clean;
      else parentPhones.push(clean);
    };
    collectPhone(stu.guardianPhone, pOwner);
    collectPhone(stu.secondaryPhone, secOwner);
    collectPhone(stu.thirdPhone, thirdOwner);

    // When clicking Auto-Fill inside the form (`preserveDraft: true`):
    // - NEVER wipe newly uploaded/captured photos (user's fresh photo always takes priority!)
    // - NEVER overwrite already-typed fields with empty strings from an incomplete old student record!
    const fillText = (incoming, fallback = '') => (prev) => {
      const inc = String(incoming || '').trim();
      if (!preserveDraft) return inc || fallback;
      if (inc) return inc;
      return String(prev || '').trim() ? prev : fallback;
    };
    const fillPhoto = (incoming) => (prev) => {
      const inc = String(incoming || '').trim();
      if (!preserveDraft) return inc;
      return String(prev || '').trim() ? prev : inc;
    };

    const resolvedGender = String(stu.gender || '').trim() || 'បព្វជិត';
    const resolvedRank =
      String(stu.monkRank || '').trim() ||
      (resolvedGender === 'បព្វជិត' ? 'សាមណេរ' : 'គ្រហស្ថ');
    const resolvedDocType =
      resolvedRank === 'គ្រហស្ថ'
        ? ''
        : String(stu.monkDocType || '').trim() ||
          (resolvedRank === 'ភិក្ខុ' ? 'ឆាយា' : 'សង្ឃដីកា');

    setMatchedReturning(stu);
    setDismissedAutoMatch(false);
    setName(stu.name || '');
    setNameLatin(fillText(stu.nameLatin));
    setGender(fillText(resolvedGender, 'បព្វជិត'));
    setMonkRank(fillText(resolvedRank, 'សាមណេរ'));
    setVassa(fillText(stu.vassa));
    setTempleName(fillText(stu.templeName));
    setTempleVillage(fillText(stu.templeVillage));
    setTempleCommune(fillText(stu.templeCommune));
    setTempleDistrict(fillText(stu.templeDistrict));
    setTempleProvince(fillText(stu.templeProvince, 'កំពង់ចាម'));
    setMonkDocType(resolvedRank === 'គ្រហស្ថ' ? '' : fillText(resolvedDocType, 'សង្ឃដីកា'));
    setMonkDocNo(fillText(stu.monkDocNo));
    setStudentRole('សមណៈសិស្ស');
    setStudyPlace(fillText(stu.studyPlace, 'វត្តខេមវ័ន (បឹងស្នាយ)'));
    setTargetGrade(stu.currentGradeKey || stu.suggestedNextGradeKey || 'k');
    setDobDay(fillText(dobParts.day));
    setDobMonth(fillText(dobParts.month));
    setDobYear(fillText(dobParts.year));
    setVillage(fillText(stu.village));
    setCommune(fillText(stu.commune));
    setDistrict(fillText(stu.district));
    setProvince(fillText(stu.province, 'កំពង់ចាម'));
    setPhotoUrl(fillPhoto(stu.photoUrl));
    setEnrollFormPhotoUrl(fillPhoto(stu.enrollFormPhotoUrl));
    setBirthCertPhotoUrl(fillPhoto(stu.birthCertPhotoUrl));
    if (stu.onlineSubmissionId) {
      setEditingMeta({
        submissionId: stu.onlineSubmissionId,
        recordId: stu.profileId || stu.id || '',
        submittedAt: stu.submittedAt || ''
      });
    } else {
      setEditingMeta(null);
    }

    setFatherName(fillText(stu.fatherName));
    setMotherName(fillText(stu.motherName));
    setParentPhone(fillText(parentPhones[0]));
    setParentPhone2(fillText(parentPhones[1]));
    setShowParentPhone2((prev) => Boolean(parentPhones[1]) || (preserveDraft && prev));
    setAbbotName(fillText(stu.abbotName));
    setAbbotPhone(fillText(nextAbbotPhone));
    setGuardianVillage(fillText(stu.guardianVillage));
    setGuardianCommune(fillText(stu.guardianCommune));
    setGuardianDistrict(fillText(stu.guardianDistrict));
    setGuardianProvince(fillText(stu.guardianProvince || stu.province, 'កំពង់ចាម'));
    setPhotoError('');
    setErrors({});
    setSubmitError('');
  };

  const handleClearReturningMatch = () => {
    setMatchedReturning(null);
    setEditingMeta(null);
    setDismissedAutoMatch(true);
    setTargetGrade('k');
    setNameLatin('');
    setGender('បព្វជិត');
    setMonkRank('សាមណេរ');
    setVassa('');
    setTempleName('');
    setTempleVillage('');
    setTempleCommune('');
    setTempleDistrict('');
    setTempleProvince('កំពង់ចាម');
    setMonkDocType('សង្ឃដីកា');
    setMonkDocNo('');
    setStudentRole('សមណៈសិស្ស');
    setStudyPlace('វត្តខេមវ័ន (បឹងស្នាយ)');
    setDobDay('');
    setDobMonth('');
    setDobYear('');
    setVillage('');
    setCommune('');
    setDistrict('');
    setProvince('កំពង់ចាម');
    setFatherName('');
    setMotherName('');
    setParentPhone('');
    setParentPhone2('');
    setShowParentPhone2(false);
    setAbbotName('');
    setAbbotPhone('');
    setGuardianVillage('');
    setGuardianCommune('');
    setGuardianDistrict('');
    setGuardianProvince('កំពង់ចាម');
    setPhotoUrl('');
    setEnrollFormPhotoUrl('');
    setBirthCertPhotoUrl('');
    setErrors({});
    setSubmitError('');
  };

  const handleOpenStudentFromRoster = (stu) => {
    // Hard guard: only students registered on THIS device can be edited from this device!
    if (!stu?.isOwnedByMe) return;
    applyReturningStudentAutoFill(stu, { preserveDraft: false });
    setSubmittedResult(null);
    setPageMode('form');
    const chk = stu.checklist || evaluateStudentEnrollChecklist(stu);
    setActiveStep(!chk.personalDone ? 'personal' : !chk.guardianDone ? 'guardian' : 'personal');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleUnlockPin = (e) => {
    e.preventDefault();
    if (!config?.pinCode || pinInput.trim() === config.pinCode) {
      setPinUnlocked(true);
      setPinError('');
    } else {
      setPinError('លេខកូដសម្ងាត់មិនត្រឹមត្រូវទេ សូមពិនិត្យម្ដងទៀត!');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');

    const isReturning = Boolean(matchedReturning);
    const resolvedDob = computedDobAge.dob || (isReturning ? matchedReturning.dob || '' : '');
    const resolvedAge = computedDobAge.age || (isReturning ? matchedReturning.age || '' : '');
    const cleanParentPhone = parentPhone.trim();
    const cleanParentPhone2 = showParentPhone2 ? parentPhone2.trim() : '';
    const cleanAbbotPhone = abbotPhone.trim();

    const phonesList = [];
    if (cleanParentPhone) phonesList.push({ phone: cleanParentPhone, owner: 'parents' });
    if (cleanParentPhone2) phonesList.push({ phone: cleanParentPhone2, owner: 'parents' });
    if (cleanAbbotPhone) phonesList.push({ phone: cleanAbbotPhone, owner: 'abbot' });

    const nextErr = {};
    const missingItems = [];
    if (!name.trim()) {
      nextErr.name = 'សូមបញ្ចូលគោត្តនាម-នាមសមណសិស្ស';
      missingItems.push({
        key: 'name',
        label: 'គោត្តនាម និងនាម (ខ្មែរ)',
        message: nextErr.name,
        step: 'personal',
        tabLabel: 'ប្រវត្តិរូបផ្ទាល់ខ្លួន'
      });
    }
    if (!isReturning && !resolvedDob) {
      nextErr.dob = 'សូមជ្រើសរើសថ្ងៃ ខែ ឆ្នាំកំណើតឱ្យគ្រប់';
      missingItems.push({
        key: 'dob',
        label: 'ថ្ងៃ ខែ ឆ្នាំកំណើត',
        message: nextErr.dob,
        step: 'personal',
        tabLabel: 'ប្រវត្តិរូបផ្ទាល់ខ្លួន'
      });
    }
    if (phonesList.length === 0) {
      nextErr.phone = 'សូមបញ្ចូលលេខទូរស័ព្ទយ៉ាងតិច ១ លេខ (លេខឪពុកម្ដាយ ឬលេខព្រះគ្រូចៅអធិការ)';
      missingItems.push({
        key: 'phone',
        label: 'លេខទូរស័ព្ទទំនាក់ទំនង',
        message: nextErr.phone,
        step: 'guardian',
        tabLabel: 'ព័ត៌មានអាណាព្យាបាល'
      });
    }
    setErrors(nextErr);
    if (missingItems.length > 0) {
      setSubmitError(nextErr.phone || 'សូមបំពេញប្រឡោះដែលមានសញ្ញា * ឱ្យគ្រប់ជាមុនសិន!');
      setValidationPopupItems(missingItems);
      return;
    }

    // Hard Device Ownership Guard: prevent overwriting a student already registered online by a DIFFERENT device!
    const enteredNameKey = normalizeStudentNameKey(name);
    const enteredStudentId = String(matchedReturning?.studentId || '').trim();
    const otherDeviceConflict = unifiedRoster.find(
      (stu) =>
        stu.claimedByOther &&
        ((enteredStudentId && String(stu.studentId || '').trim() === enteredStudentId) ||
          (enteredNameKey && normalizeStudentNameKey(stu.name) === enteredNameKey))
    );
    if (otherDeviceConflict) {
      setSubmitError(
        `🔒 ឈ្មោះ «${otherDeviceConflict.name}» ត្រូវបានចុះឈ្មោះរួចហើយលើឧបករណ៍ផ្សេង — មិនអាចកែជំនួសបានទេ! សូមប្រើឧបករណ៍ដែលបានចុះឈ្មោះដើម ឬទំនាក់ទំនងរដ្ឋបាលសាលា។`
      );
      window.scrollTo({ top: 120, behavior: 'smooth' });
      return;
    }

    const isEditingExisting = Boolean(editingMeta?.submissionId);
    const sigKey = isReturning
      ? `ret|${matchedReturning.studentId || name.trim()}|${year}`
      : `new|${name.trim()}|${resolvedDob}|${year}`;
    if (!isEditingExisting) {
      try {
        const lastRaw = sessionStorage.getItem('ann_klee_last_student_enroll');
        if (lastRaw) {
          const last = JSON.parse(lastRaw);
          if (last.sig === sigKey && Date.now() - last.at < 30000) {
            setSubmitError('ព័ត៌មាននេះទើបតែបានបញ្ជូនរួចហើយ! សូមរង់ចាំបន្តិចបើចង់ផ្ញើម្ដងទៀត។');
            return;
          }
        }
      } catch {
        // ignore
      }
    }

    setSubmitting(true);
    try {
      const latestCfg = await fetchStudentEnrollConfig(year);
      if (latestCfg && latestCfg.isOpen === false) {
        setConfig(latestCfg);
        setSubmitError('សុំទោស! ប្រព័ន្ធទទួលពាក្យសិស្សត្រូវបានបិទបណ្ដោះអាសន្នហើយ។');
        setSubmitting(false);
        return;
      }

      const hasParentsName = Boolean(fatherName.trim() || motherName.trim());
      const resolvedGuardianType = hasParentsName
        ? 'parents'
        : abbotName.trim()
          ? 'abbot'
          : isReturning && matchedReturning.guardianType === 'abbot'
            ? 'abbot'
            : 'parents';

      const slot0 = phonesList[0] || { phone: '', owner: 'parents' };
      const slot1 = phonesList[1] || { phone: '', owner: slot0.owner === 'abbot' ? 'parents' : 'abbot' };
      const slot2 = phonesList[2] || { phone: '', owner: 'abbot' };

      const payload = {
        enrollmentType: isReturning ? 'returning' : 'new',
        ...(isReturning
          ? {
              existingProfileId: matchedReturning.profileId,
              studentId: matchedReturning.studentId
            }
          : {}),
        name: name.trim(),
        nameLatin: nameLatin.trim().toUpperCase(),
        gender,
        monkRank: isMonk ? (monkRank === 'ភិក្ខុ' ? 'ភិក្ខុ' : 'សាមណេរ') : '',
        vassa: isMonk ? vassa.trim() : '',
        templeName: isMonk ? templeName.trim() : '',
        templeVillage: isMonk ? templeVillage.trim() : '',
        templeCommune: isMonk ? templeCommune.trim() : '',
        templeDistrict: isMonk ? templeDistrict.trim() : '',
        templeProvince: isMonk ? templeProvince.trim() : '',
        monkDocType: isMonk ? monkDocType : '',
        monkDocNo: isMonk ? monkDocNo.trim() : '',
        studentRole: isMonk ? studentRole || 'សមណៈសិស្ស' : 'សិស្ស',
        studyPlace: isMonk ? studyPlace.trim() : '',
        targetGradeKey: targetGrade,
        dob: resolvedDob,
        age: resolvedAge,
        village: village.trim(),
        commune: commune.trim(),
        district: district.trim(),
        province: province.trim(),
        guardianType: resolvedGuardianType,
        fatherName: fatherName.trim(),
        motherName: motherName.trim(),
        abbotName: abbotName.trim(),
        guardianVillage: guardianVillage.trim(),
        guardianCommune: guardianCommune.trim(),
        guardianDistrict: guardianDistrict.trim(),
        guardianProvince: guardianProvince.trim(),
        guardianPhone: slot0.phone,
        guardianPhoneOwner: slot0.owner,
        secondaryPhone: slot1.phone,
        secondaryPhoneOwner: slot1.owner,
        thirdPhone: slot2.phone,
        thirdPhoneOwner: slot2.owner,
        photoUrl: photoUrl || (isReturning ? matchedReturning.photoUrl || '' : ''),
        enrollFormPhotoUrl: enrollFormPhotoUrl || '',
        birthCertPhotoUrl: birthCertPhotoUrl || '',
        ...(editingMeta?.submittedAt ? { submittedAt: editingMeta.submittedAt } : {})
      };

      const res = await submitOnlineStudentEnrollment(payload, {
        year,
        existingSubmissionId: editingMeta?.submissionId || '',
        existingRecordId: editingMeta?.recordId || '',
        deviceId: myDeviceId
      });
      setOwnedRegistry(
        recordDeviceOwnedEnrollment(year, {
          submissionId: res.submissionId,
          profileId: res.record?.id || '',
          studentId: res.record?.studentId || '',
          name: res.record?.name || ''
        })
      );
      try {
        sessionStorage.setItem('ann_klee_last_student_enroll', JSON.stringify({ sig: sigKey, at: Date.now() }));
      } catch {
        // ignore
      }
      setEditingMeta({
        submissionId: res.submissionId,
        recordId: res.record?.id || '',
        submittedAt: res.record?.submittedAt || ''
      });
      setSubmittedResult({
        ...res,
        enrollFeePaid: Boolean(matchedReturning?.enrollFeePaid)
      });
      loadDirectoryAndSubs().catch(() => {});
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setSubmitError(err?.message || 'មិនអាចបញ្ជូនពាក្យបានទេ សូមពិនិត្យអ៊ីនធឺណិត រួចសាកម្ដងទៀត!');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditSubmittedAgain = () => {
    if (!submittedResult) return;
    setEditingMeta({
      submissionId: submittedResult.submissionId,
      recordId: submittedResult.record?.id || '',
      submittedAt: submittedResult.record?.submittedAt || ''
    });
    setSubmittedResult(null);
    setPageMode('form');
    setSubmitError('');
    setErrors({});
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleReset = () => {
    setSubmittedResult(null);
    setEditingMeta(null);
    setPageMode('form');
    setActiveStep('personal');
    setMatchedReturning(null);
    setDismissedAutoMatch(false);
    setTargetGrade('k');
    setName('');
    setNameLatin('');
    setGender('បព្វជិត');
    setMonkRank('សាមណេរ');
    setVassa('');
    setTempleName('');
    setTempleVillage('');
    setTempleCommune('');
    setTempleDistrict('');
    setTempleProvince('កំពង់ចាម');
    setMonkDocType('សង្ឃដីកា');
    setMonkDocNo('');
    setStudentRole('សមណៈសិស្ស');
    setStudyPlace('វត្តខេមវ័ន (បឹងស្នាយ)');
    setDobDay('');
    setDobMonth('');
    setDobYear('');
    setVillage('');
    setCommune('');
    setDistrict('');
    setProvince('កំពង់ចាម');
    setFatherName('');
    setMotherName('');
    setParentPhone('');
    setParentPhone2('');
    setShowParentPhone2(false);
    setAbbotName('');
    setAbbotPhone('');
    setGuardianVillage('');
    setGuardianCommune('');
    setGuardianDistrict('');
    setGuardianProvince('កំពង់ចាម');
    setPhotoUrl('');
    setEnrollFormPhotoUrl('');
    setBirthCertPhotoUrl('');
    setPhotoError('');
    setErrors({});
    setSubmitError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div
      className="teacher-public-apply-root"
      style={{
        minHeight: '100dvh',
        background: 'linear-gradient(180deg, #f0fdfa 0%, #f8fafc 32%, #f1f5f9 100%)',
        fontFamily: "'Kantumruy Pro', 'Khmer OS Siemreap', sans-serif",
        color: '#0f172a',
        paddingBottom: 42
      }}
    >
      <style>{`@keyframes agyPublicSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>

      {/* Top School Banner */}
      <header
        style={{
          background: 'linear-gradient(135deg, #115e59 0%, #0f766e 55%, #0369a1 100%)',
          color: '#ffffff',
          padding: '22px 16px 26px',
          textAlign: 'center',
          boxShadow: '0 6px 20px rgba(15, 118, 110, 0.24)'
        }}
      >
        <div style={{ maxWidth: 620, margin: '0 auto', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <img
            src="/logo.png"
            alt="សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង"
            style={{
              width: 62,
              height: 62,
              borderRadius: '50%',
              background: '#ffffff',
              padding: 3,
              objectFit: 'contain',
              boxShadow: '0 4px 12px rgba(0,0,0,0.22)'
            }}
          />
          <div style={{ fontSize: 13, fontWeight: 700, opacity: 0.92 }}>
            មន្ទីរធម្មការនិងសាសនា ខេត្តកំពង់ចាម • ក្រុងកំពង់ចាម
          </div>
          <h1
            style={{
              margin: 0,
              fontSize: 18.5,
              fontWeight: 800,
              lineHeight: 1.45,
              fontFamily: "'Khmer OS Muol Light', 'Moul', serif"
            }}
          >
            ចុះឈ្មោះចូលរៀនសមណ-សិស្ស ឆ្នាំសិក្សា {academicYearKh}
          </h1>
          <div style={{ fontSize: 13.5, fontWeight: 600, opacity: 0.95 }}>
            សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង
          </div>
          <div
            style={{
              marginTop: 4,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              background: 'rgba(255,255,255,0.16)',
              border: '1px solid rgba(255,255,255,0.28)',
              padding: '5px 12px',
              borderRadius: 999,
              fontSize: 12,
              fontWeight: 600
            }}
          >
            <GraduationCap size={14} />
            <span>ទទួលទាំងសិស្សថ្មី និងសិស្សចាស់បន្តការសិក្សា</span>
          </div>
        </div>
      </header>

      <main style={{ maxWidth: submittedResult || pageMode === 'roster' ? 860 : 620, margin: '-14px auto 0', padding: '0 14px' }}>
        {loadingConfig ? (
          <div style={{ ...sectionCardStyle, alignItems: 'center', padding: '42px 20px', textAlign: 'center' }}>
            <RefreshCw size={28} color="#0f766e" style={{ animation: 'agyPublicSpin 1s linear infinite' }} />
            <div style={{ fontSize: 14.5, fontWeight: 700, color: '#475569' }}>កំពុងបើកទម្រង់ចុះឈ្មោះសមណសិស្ស...</div>
          </div>
        ) : config && config.isOpen === false ? (
          <div style={{ ...sectionCardStyle, alignItems: 'center', padding: '38px 20px', textAlign: 'center' }}>
            <div style={{ width: 58, height: 58, borderRadius: '50%', background: '#fee2e2', color: '#dc2626', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Lock size={28} />
            </div>
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#0f172a' }}>
              ប្រព័ន្ធចុះឈ្មោះសិស្សត្រូវបានបិទបណ្ដោះអាសន្ន
            </h2>
            <p style={{ margin: 0, fontSize: 14, color: '#475569', lineHeight: 1.7 }}>
              សូមអភ័យទោស! តំណភ្ជាប់ចុះឈ្មោះសមណសិស្សសម្រាប់ឆ្នាំសិក្សា {academicYearKh} ត្រូវបានបិទបណ្ដោះអាសន្ន។ សូមទំនាក់ទំនងការិយាល័យសាលា។
            </p>
          </div>
        ) : !pinUnlocked && config?.pinCode ? (
          <form onSubmit={handleUnlockPin} style={{ ...sectionCardStyle, padding: '26px 20px', textAlign: 'center' }}>
            <div style={{ width: 52, height: 52, borderRadius: '50%', background: '#fef3c7', color: '#b45309', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto' }}>
              <Lock size={24} />
            </div>
            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: '#0f172a' }}>សូមបញ្ចូលកូដសម្ងាត់ពីសាលា</h2>
            <input
              type="text"
              inputMode="numeric"
              placeholder="វាយកូដសម្ងាត់..."
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value);
                setPinError('');
              }}
              style={{ ...fieldInputStyle(Boolean(pinError)), textAlign: 'center', fontSize: 18, fontWeight: 700, letterSpacing: 4 }}
            />
            {pinError && <div style={{ fontSize: 13, color: '#dc2626', fontWeight: 700 }}>{pinError}</div>}
            <button
              type="submit"
              style={{ height: 46, borderRadius: 12, border: 'none', background: 'linear-gradient(135deg, #0f766e 0%, #0d9488 100%)', color: '#ffffff', fontSize: 15, fontWeight: 800, fontFamily: 'inherit', cursor: 'pointer' }}
            >
              បើកទម្រង់ចុះឈ្មោះ
            </button>
          </form>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {/* Compact Top Mode Switcher: Main `បំពេញពាក្យចុះឈ្មោះ` + Small `មើលឈ្មោះ` button */}
            <div style={{ ...sectionCardStyle, padding: '8px 10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <button
                  type="button"
                  onClick={() => setPageMode('form')}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    height: 42,
                    padding: '0 12px',
                    borderRadius: 11,
                    border: `1.5px solid ${pageMode === 'form' ? '#0f766e' : '#cbd5e1'}`,
                    background: pageMode === 'form' ? 'linear-gradient(135deg, #0f766e 0%, #0d9488 100%)' : '#f8fafc',
                    color: pageMode === 'form' ? '#ffffff' : '#1e293b',
                    fontSize: 13.5,
                    fontWeight: 800,
                    fontFamily: 'inherit',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap'
                  }}
                >
                  <GraduationCap size={16} style={{ flexShrink: 0 }} />
                  <span>បំពេញពាក្យចុះឈ្មោះ</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPageMode('roster');
                    handleRefreshRoster();
                  }}
                  style={{
                    flexShrink: 0,
                    height: 42,
                    padding: '0 13px',
                    borderRadius: 11,
                    border: `1.5px solid ${pageMode === 'roster' ? '#0369a1' : '#cbd5e1'}`,
                    background: pageMode === 'roster' ? 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)' : '#f8fafc',
                    color: pageMode === 'roster' ? '#ffffff' : '#0369a1',
                    fontSize: 12.6,
                    fontWeight: 800,
                    fontFamily: 'inherit',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 5,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap'
                  }}
                >
                  <ClipboardList size={14.5} style={{ flexShrink: 0 }} />
                  <span>មើលឈ្មោះ</span>
                </button>
              </div>
            </div>

            {pageMode === 'roster' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
                {/* Summary Counters */}
                <div style={{ ...sectionCardStyle, padding: isCompactScreen ? 12 : 14, gap: 10 }}>
                  <div style={{ display: 'grid', gridTemplateColumns: isCompactScreen ? '1fr 1fr' : 'repeat(4, 1fr)', gap: 8 }}>
                    <div style={{ padding: '8px 11px', borderRadius: 11, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                      <div style={{ fontSize: 11.2, fontWeight: 700, color: '#64748b' }}>សរុបអ្នកចុះឈ្មោះ</div>
                      <div style={{ fontSize: 18, fontWeight: 900, color: '#0f172a' }}>{toKhmerDigits(rosterStats.total)} អង្គ</div>
                    </div>
                    <div style={{ padding: '8px 11px', borderRadius: 11, background: '#ecfdf5', border: '1px solid #6ee7b7' }}>
                      <div style={{ fontSize: 11.2, fontWeight: 700, color: '#047857' }}>☑ បានបង់លុយ</div>
                      <div style={{ fontSize: 18, fontWeight: 900, color: '#047857' }}>{toKhmerDigits(rosterStats.paid)} អង្គ</div>
                    </div>
                    <div style={{ padding: '8px 11px', borderRadius: 11, background: '#fffbeb', border: '1px solid #fcd34d' }}>
                      <div style={{ fontSize: 11.2, fontWeight: 700, color: '#b45309' }}>☐ មិនទាន់បង់លុយ</div>
                      <div style={{ fontSize: 18, fontWeight: 900, color: '#b45309' }}>{toKhmerDigits(rosterStats.unpaid)} អង្គ</div>
                    </div>
                    <div style={{ padding: '8px 11px', borderRadius: 11, background: '#fef2f2', border: '1px solid #fecaca' }}>
                      <div style={{ fontSize: 11.2, fontWeight: 700, color: '#b91c1c' }}>☐ ខ្វះអាណាព្យាបាល</div>
                      <div style={{ fontSize: 18, fontWeight: 900, color: '#b91c1c' }}>{toKhmerDigits(rosterStats.missingGuardian)} អង្គ</div>
                    </div>
                  </div>

                  {/* Search + Refresh */}
                  <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
                    <div style={{ position: 'relative', flex: '1 1 200px' }}>
                      <Search size={15} color="#64748b" style={{ position: 'absolute', left: 11, top: 13, pointerEvents: 'none' }} />
                      <input
                        type="text"
                        placeholder="ស្វែងរកតាមឈ្មោះ ឬ ID សមណសិស្ស..."
                        value={rosterSearch}
                        onChange={(e) => setRosterSearch(e.target.value)}
                        style={{ ...fieldInputStyle(false), minHeight: 40, padding: '8px 12px 8px 34px', fontSize: 14 }}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleRefreshRoster}
                      disabled={refreshingRoster}
                      style={{
                        height: 40,
                        padding: '0 12px',
                        borderRadius: 10,
                        border: '1.5px solid #cbd5e1',
                        background: '#ffffff',
                        color: '#0f172a',
                        fontSize: 12.6,
                        fontWeight: 700,
                        fontFamily: 'inherit',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                        cursor: 'pointer'
                      }}
                    >
                      <RefreshCw size={14} style={refreshingRoster ? { animation: 'agyPublicSpin 1s linear infinite' } : undefined} />
                      <span>ធ្វើបច្ចុប្បន្នភាព</span>
                    </button>
                  </div>

                  {/* Grade Filter Pills */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                    {[
                      { id: 'all', label: 'គ្រប់ថ្នាក់' },
                      ...ENROLL_GRADE_OPTIONS.map((g) => ({ id: g.id, label: g.label }))
                    ].map((g) => {
                      const active = rosterGradeFilter === g.id;
                      return (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => setRosterGradeFilter(g.id)}
                          style={{
                            padding: '5px 10px',
                            borderRadius: 999,
                            border: `1.5px solid ${active ? '#0369a1' : '#cbd5e1'}`,
                            background: active ? '#e0f2fe' : '#f8fafc',
                            color: active ? '#0369a1' : '#334155',
                            fontSize: 11.8,
                            fontWeight: 800,
                            fontFamily: 'inherit',
                            cursor: 'pointer'
                          }}
                        >
                          {g.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* 3-Checkbox Status Filter Pills */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                    {[
                      { id: 'all', label: `ទាំងអស់ (${toKhmerDigits(rosterStats.total)})` },
                      ...(rosterStats.ownedByMe > 0
                        ? [{ id: 'mine', label: `✏️ ឈ្មោះឧបករណ៍នេះ (${toKhmerDigits(rosterStats.ownedByMe)})` }]
                        : []),
                      { id: 'missing_personal', label: `☐ ខ្វះប្រវត្តិរូប (${toKhmerDigits(rosterStats.missingPersonal)})` },
                      { id: 'missing_guardian', label: `☐ ខ្វះអាណាព្យាបាល (${toKhmerDigits(rosterStats.missingGuardian)})` },
                      { id: 'unpaid', label: `☐ មិនទាន់បង់លុយ (${toKhmerDigits(rosterStats.unpaid)})` },
                      { id: 'paid', label: `☑ បានបង់លុយ (${toKhmerDigits(rosterStats.paid)})` },
                      { id: 'complete', label: `🌟 គ្រប់ទាំង ៣ (${toKhmerDigits(rosterStats.complete)})` }
                    ].map((f) => {
                      const active = rosterStatusFilter === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setRosterStatusFilter(f.id)}
                          style={{
                            padding: '5px 10px',
                            borderRadius: 999,
                            border: `1.5px solid ${active ? '#0f766e' : '#cbd5e1'}`,
                            background: active ? '#0f766e' : '#ffffff',
                            color: active ? '#ffffff' : '#334155',
                            fontSize: 11.6,
                            fontWeight: 700,
                            fontFamily: 'inherit',
                            cursor: 'pointer'
                          }}
                        >
                          {f.label}
                        </button>
                      );
                    })}
                  </div>

                  <div style={{ fontSize: 11.4, color: '#64748b', lineHeight: 1.45, paddingTop: 4, borderTop: '1px dashed #e2e8f0' }}>
                    🔒 មើលបានគ្រប់អង្គ • ប៊ូតុង <strong>«កែ»</strong> បង្ហាញតែលើឈ្មោះដែលបានចុះចេញពីឧបករណ៍នេះប៉ុណ្ណោះ *(☑ = រួច • ☐ = មិនទាន់បំពេញ/មិនទាន់បង់)*
                  </div>
                </div>

                {/* Single-Row Roster Table/List (PC & Mobile: Strictly 1 Compact Row per Student!) */}
                <div
                  style={{
                    background: '#ffffff',
                    borderRadius: 14,
                    border: '1px solid #e2e8f0',
                    boxShadow: '0 2px 10px rgba(15, 23, 42, 0.04)',
                    overflow: 'hidden'
                  }}
                >
                  {filteredRoster.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '32px 16px', color: '#64748b', fontSize: 14, fontWeight: 700 }}>
                      មិនមានឈ្មោះសមណសិស្សដែលត្រូវនឹងការស្វែងរកទេ
                    </div>
                  ) : (
                    filteredRoster.map((stu, idx) => {
                      const chk = stu.checklist;
                      const shortGrade =
                        stu.gradeKey === 'k'
                          ? 'មត្តេយ្យ'
                          : stu.gradeKey === 'g1'
                            ? 'ទី១'
                            : stu.gradeKey === 'g2'
                              ? 'ទី២'
                              : stu.gradeKey === 'g3'
                                ? 'ទី៣'
                                : '';
                      return (
                        <div
                          key={`${stu.profileId || stu.onlineSubmissionId || stu.name}-${idx}`}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            flexWrap: 'nowrap',
                            gap: isCompactScreen ? 5 : 10,
                            padding: isCompactScreen ? '8px 8px' : '8px 13px',
                            borderBottom: idx === filteredRoster.length - 1 ? 'none' : '1px solid #f1f5f9',
                            background: stu.isOwnedByMe
                              ? '#f0fdfa'
                              : chk.allDone
                                ? '#f7fee7'
                                : idx % 2 === 1
                                  ? '#fafcff'
                                  : '#ffffff'
                          }}
                        >
                          {/* Left: Number + Name + Short Grade + ID (all 1 line, clean ellipsis) */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: isCompactScreen ? 5 : 8, minWidth: 0, flex: '1 1 auto' }}>
                            <span
                              style={{
                                minWidth: isCompactScreen ? 21 : 25,
                                height: isCompactScreen ? 21 : 24,
                                borderRadius: 6,
                                background: stu.isOwnedByMe ? '#0f766e' : chk.allDone ? '#dcfce7' : '#f1f5f9',
                                color: stu.isOwnedByMe ? '#ffffff' : chk.allDone ? '#15803d' : '#475569',
                                fontSize: isCompactScreen ? 10.5 : 11.5,
                                fontWeight: 800,
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                padding: '0 4px',
                                flexShrink: 0
                              }}
                            >
                              {toKhmerDigits(idx + 1)}
                            </span>
                            <span
                              style={{
                                fontSize: isCompactScreen ? 12.4 : 13.8,
                                fontWeight: 800,
                                color: '#0f172a',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                minWidth: 0
                              }}
                              title={`${stu.name} (${stu.gradeLabel}${stu.studentId ? ` • ID: ${stu.studentId}` : ''})`}
                            >
                              {stu.name}
                            </span>
                            <span
                              style={{
                                fontSize: isCompactScreen ? 9.6 : 10.8,
                                fontWeight: 800,
                                padding: isCompactScreen ? '1px 5px' : '1.5px 7px',
                                borderRadius: 999,
                                background: '#e0f2fe',
                                color: '#0369a1',
                                whiteSpace: 'nowrap',
                                flexShrink: 0
                              }}
                            >
                              {isCompactScreen ? shortGrade : stu.gradeLabel}
                            </span>
                            {!isCompactScreen && stu.studentId && (
                              <span
                                style={{
                                  fontSize: 10.6,
                                  fontWeight: 700,
                                  padding: '1.5px 6px',
                                  borderRadius: 999,
                                  background: '#f1f5f9',
                                  color: '#475569',
                                  fontFamily: 'monospace',
                                  whiteSpace: 'nowrap',
                                  flexShrink: 0
                                }}
                              >
                                {stu.studentId}
                              </span>
                            )}
                          </div>

                          {/* Right: 3 Checkboxes + Device-Owned Edit Button ONLY (1 single row!) */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: isCompactScreen ? 3.5 : 6, flexShrink: 0, flexWrap: 'nowrap' }}>
                            <CompactCheckBadge
                              checked={chk.personalDone}
                              label={isCompactScreen ? 'ប្រវត្តិ' : 'ប្រវត្តិរូប'}
                              titleText={chk.personalDone ? '១. ប្រវត្តិរូបផ្ទាល់ខ្លួន៖ បានបំពេញរួច' : '១. ប្រវត្តិរូបផ្ទាល់ខ្លួន៖ មិនទាន់បំពេញ'}
                              compact={isCompactScreen}
                            />
                            <CompactCheckBadge
                              checked={chk.guardianDone}
                              label={isCompactScreen ? 'អាណា' : 'អាណាព្យាបាល'}
                              titleText={chk.guardianDone ? '២. ព័ត៌មានអាណាព្យាបាល៖ បានបំពេញរួច' : '២. ព័ត៌មានអាណាព្យាបាល៖ មិនទាន់បំពេញ'}
                              compact={isCompactScreen}
                            />
                            <CompactCheckBadge
                              checked={chk.paidDone}
                              label={isCompactScreen ? 'លុយ' : 'បង់លុយ'}
                              titleText={chk.paidDone ? '៣. បង់លុយ៖ បានបង់លុយរួច' : '៣. បង់លុយ៖ មិនទាន់បង់លុយ'}
                              accent="payment"
                              compact={isCompactScreen}
                            />

                            {stu.isOwnedByMe && (
                              <button
                                type="button"
                                onClick={() => handleOpenStudentFromRoster(stu)}
                                title="កែព័ត៌មានសមណសិស្សដែលបានចុះឈ្មោះពីឧបករណ៍នេះ"
                                style={{
                                  height: isCompactScreen ? 24 : 28,
                                  padding: isCompactScreen ? '0 6px' : '0 9px',
                                  borderRadius: 7,
                                  border: '1.5px solid #0f766e',
                                  background: '#0f766e',
                                  color: '#ffffff',
                                  fontSize: isCompactScreen ? 10.5 : 11.5,
                                  fontWeight: 800,
                                  fontFamily: 'inherit',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  gap: 3,
                                  cursor: 'pointer',
                                  whiteSpace: 'nowrap',
                                  flexShrink: 0
                                }}
                              >
                                <Edit3 size={isCompactScreen ? 11 : 12} />
                                {!isCompactScreen && <span>កែ</span>}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            ) : submittedResult ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ ...sectionCardStyle, padding: '16px 16px', gap: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                      <div style={{ width: 42, height: 42, borderRadius: '50%', background: '#dcfce7', color: '#15803d', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        <CheckCircle2 size={24} />
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <h2 style={{ margin: 0, fontSize: 16.5, fontWeight: 800, color: '#15803d' }}>
                          {submittedResult.isUpdate
                            ? 'បានកែសម្រួលពាក្យសុំចូលរៀនរួចរាល់!'
                            : submittedResult.enrollmentType === 'returning'
                              ? 'បានបញ្ជាក់បន្តការសិក្សាដោយជោគជ័យ!'
                              : 'បានចុះឈ្មោះសិស្សថ្មីដោយជោគជ័យ!'}
                        </h2>
                        <div style={{ fontSize: 12.6, color: '#475569', marginTop: 2 }}>
                          សូមពិនិត្យក្រដាសពាក្យសុំចុះឈ្មោះខាងក្រោម — បើឃើញខុស អាចចុច «កែព័ត៌មានម្ដងទៀត» បានភ្លាម។
                        </div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        onClick={handleEditSubmittedAgain}
                        style={{
                          height: 40,
                          padding: '0 15px',
                          borderRadius: 11,
                          border: 'none',
                          background: 'linear-gradient(135deg, #d97706 0%, #b45309 100%)',
                          color: '#ffffff',
                          fontSize: 13.5,
                          fontWeight: 800,
                          fontFamily: 'inherit',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          cursor: 'pointer',
                          boxShadow: '0 4px 12px rgba(180, 83, 9, 0.25)'
                        }}
                      >
                        <Edit3 size={15} />
                        <span>កែព័ត៌មានម្ដងទៀត</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPageMode('roster');
                          handleRefreshRoster();
                        }}
                        style={{
                          height: 40,
                          padding: '0 14px',
                          borderRadius: 11,
                          border: '1.5px solid #0284c7',
                          background: '#f0f9ff',
                          color: '#0369a1',
                          fontSize: 13,
                          fontWeight: 800,
                          fontFamily: 'inherit',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                          cursor: 'pointer'
                        }}
                      >
                        <ClipboardList size={15} />
                        <span>មើលបញ្ជី & បង់លុយ</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleReset}
                        style={{ height: 40, padding: '0 14px', borderRadius: 11, border: '1.5px solid #cbd5e1', background: '#ffffff', color: '#1e293b', fontSize: 13, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}
                      >
                        + ចុះឈ្មោះអង្គថ្មី
                      </button>
                    </div>
                  </div>

                  {/* Applicant's own 3-Checkbox Status Bar */}
                  {(() => {
                    const chk = evaluateStudentEnrollChecklist({
                      ...submittedResult.record,
                      enrollFeePaid: Boolean(submittedResult.enrollFeePaid)
                    });
                    return (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, paddingTop: 10, borderTop: '1px dashed #e2e8f0' }}>
                        <StatusCheckPill checked={chk.personalDone} label="១. ប្រវត្តិរូបផ្ទាល់ខ្លួន" missingText="មិនទាន់បំពេញ" />
                        <StatusCheckPill checked={chk.guardianDone} label="២. ព័ត៌មានអាណាព្យាបាល" missingText="មិនទាន់បំពេញ" />
                        <StatusCheckPill checked={chk.paidDone} label="៣. បង់លុយ" missingText="មិនទាន់បង់" accent="payment" />
                        {submittedResult.record?.enrollFormPhotoUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewPhotoModal({
                                url: submittedResult.record.enrollFormPhotoUrl,
                                title: 'រូបថតពាក្យសុំចុះឈ្មោះ'
                              })
                            }
                            style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '4px 9px', borderRadius: 9, border: '1px solid #99f6e4', background: '#f0fdfa', color: '#0f766e', fontSize: 11.6, fontWeight: 800, fontFamily: 'inherit', cursor: 'pointer' }}
                          >
                            <Camera size={12.5} /> មើលរូបពាក្យចុះឈ្មោះ
                          </button>
                        )}
                        {submittedResult.record?.birthCertPhotoUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewPhotoModal({
                                url: submittedResult.record.birthCertPhotoUrl,
                                title: 'រូបថតសំបុត្រកំណើត'
                              })
                            }
                            style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '4px 9px', borderRadius: 9, border: '1px solid #bae6fd', background: '#f0f9ff', color: '#0369a1', fontSize: 11.6, fontWeight: 800, fontFamily: 'inherit', cursor: 'pointer' }}
                          >
                            <Camera size={12.5} /> មើលរូបសំបុត្រកំណើត
                          </button>
                        )}
                      </div>
                    );
                  })()}
                </div>

                {/* Official Image 3 A4 Paper Preview (PC & Mobile Scaled 1:1) */}
                <div style={{ background: '#e2e8f0', borderRadius: 16, padding: '14px 8px', border: '1px solid #cbd5e1' }}>
                  <A4SheetScaler orientation="portrait">
                    <OfficialStudentEnrollFormDocument
                      id="public-student-enroll-a4"
                      student={submittedResult.record}
                      gradeKey={submittedResult.targetGradeKey}
                      activeYear={year}
                      useKhmerNumerals
                      template={config?.enrollFormTemplate || null}
                      highlightExternalAttachments
                    />
                  </A4SheetScaler>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {editingMeta?.submissionId && (
                  <div style={{ background: '#fffbeb', border: '1.5px solid #f59e0b', color: '#92400e', borderRadius: 13, padding: '11px 14px', fontSize: 13.2, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 9 }}>
                    <Edit3 size={17} style={{ flexShrink: 0 }} />
                    <span>កំពុងកែព័ត៌មានពាក្យដែលបានដាក់ — ពេលចុចរក្សាទុក ប្រព័ន្ធនឹង Update លើឈ្មោះដដែល (មិនស្ទួនឈ្មោះ)។</span>
                  </div>
                )}
            {/* 2-Step Tabs: ១. ប្រវត្តិរូបផ្ទាល់ខ្លួន | ២. ព័ត៌មានអាណាព្យាបាល */}
            <div style={{ ...sectionCardStyle, padding: 10 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <button
                  type="button"
                  onClick={() => {
                    setActiveStep('personal');
                    setSubmitError('');
                  }}
                  style={{
                    minHeight: 48,
                    padding: '8px 8px',
                    borderRadius: 12,
                    border: `2px solid ${activeStep === 'personal' ? '#0f766e' : '#e2e8f0'}`,
                    background: activeStep === 'personal' ? 'linear-gradient(135deg, #0f766e 0%, #0d9488 100%)' : '#f8fafc',
                    color: activeStep === 'personal' ? '#ffffff' : '#1e293b',
                    fontSize: 13.4,
                    fontWeight: 800,
                    fontFamily: 'inherit',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    cursor: 'pointer'
                  }}
                >
                  <User size={16} style={{ flexShrink: 0 }} />
                  <span>ប្រវត្តិរូបផ្ទាល់ខ្លួន</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveStep('guardian');
                    setSubmitError('');
                  }}
                  style={{
                    minHeight: 48,
                    padding: '8px 8px',
                    borderRadius: 12,
                    border: `2px solid ${activeStep === 'guardian' ? '#0369a1' : '#e2e8f0'}`,
                    background: activeStep === 'guardian' ? 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)' : '#f8fafc',
                    color: activeStep === 'guardian' ? '#ffffff' : '#1e293b',
                    fontSize: 13.4,
                    fontWeight: 800,
                    fontFamily: 'inherit',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    cursor: 'pointer'
                  }}
                >
                  <Users size={16} style={{ flexShrink: 0 }} />
                  <span>ព័ត៌មានអាណាព្យាបាល</span>
                </button>
              </div>
            </div>

            {submitError && (
              <div style={{ background: '#fef2f2', border: '1.5px solid #fca5a5', color: '#b91c1c', borderRadius: 13, padding: '12px 14px', fontSize: 13.5, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 9 }}>
                <AlertCircle size={18} style={{ flexShrink: 0 }} />
                <span>{submitError}</span>
              </div>
            )}

            {/* STEP 1: ប្រវត្តិរូបផ្ទាល់ខ្លួន (Smart Auto-Fill for សមណសិស្សចាស់ OR Fresh Type for សិស្សថ្មី) */}
            {activeStep === 'personal' ? (
              <div key="step-personal" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {/* 3 PHOTO BOXES IN 1 SINGLE ROW — Embedded Buttons Revealed On Click (/mp) */}
                <div style={sectionCardStyle}>
                  <SectionTitle icon={Camera} number="១" title="រូប Profile និងឯកសារថតភ្លាម" />

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 9 }}>
                    {[
                      {
                        slot: 'profile',
                        title: 'រូប Profile ៤×៦',
                        hint: 'ចុចថត / Upload',
                        allowUpload: true,
                        objectFit: 'cover',
                        url: photoUrl,
                        setUrl: setPhotoUrl,
                        savedUrl: matchedReturning?.photoUrl,
                        accent: '#0f766e',
                        accentGrad: 'linear-gradient(135deg, #0f766e 0%, #0d9488 100%)',
                        softBg: '#f0fdfa',
                        softBorder: '#5eead4',
                        IconComp: User
                      },
                      {
                        slot: 'enrollForm',
                        title: 'ពាក្យចុះឈ្មោះ',
                        hint: 'ចុចថតភ្លាម',
                        allowUpload: false,
                        objectFit: 'contain',
                        url: enrollFormPhotoUrl,
                        setUrl: setEnrollFormPhotoUrl,
                        savedUrl: matchedReturning?.enrollFormPhotoUrl,
                        accent: '#0369a1',
                        accentGrad: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                        softBg: '#f0f9ff',
                        softBorder: '#7dd3fc',
                        IconComp: FileText
                      },
                      {
                        slot: 'birthCert',
                        title: 'សំបុត្រកំណើត',
                        hint: 'ចុចថតភ្លាម',
                        allowUpload: false,
                        objectFit: 'contain',
                        url: birthCertPhotoUrl,
                        setUrl: setBirthCertPhotoUrl,
                        savedUrl: matchedReturning?.birthCertPhotoUrl,
                        accent: '#0f766e',
                        accentGrad: 'linear-gradient(135deg, #0f766e 0%, #0d9488 100%)',
                        softBg: '#f0fdfa',
                        softBorder: '#5eead4',
                        IconComp: FileText
                      }
                    ].map((box) => {
                      const isThisBusy = photoBusySlot === box.slot;
                      const isOpen = activePhotoBox === box.slot;
                      const BoxIcon = box.IconComp;
                      return (
                        <div
                          key={box.slot}
                          role="button"
                          tabIndex={0}
                          onClick={() => {
                            if (photoBusy) return;
                            if (!box.allowUpload && !box.url) {
                              setActivePhotoBox(null);
                              handleOpenCamera(box.slot);
                              return;
                            }
                            setActivePhotoBox((prev) => (prev === box.slot ? null : box.slot));
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              if (photoBusy) return;
                              if (!box.allowUpload && !box.url) {
                                setActivePhotoBox(null);
                                handleOpenCamera(box.slot);
                                return;
                              }
                              setActivePhotoBox((prev) => (prev === box.slot ? null : box.slot));
                            }
                          }}
                          style={{
                            position: 'relative',
                            height: 136,
                            borderRadius: 13,
                            border: isOpen
                              ? `2px solid ${box.accent}`
                              : box.url
                                ? `1.5px solid ${box.softBorder}`
                                : '1.5px dashed #94a3b8',
                            background: box.url ? box.softBg : '#f8fafc',
                            overflow: 'hidden',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            userSelect: 'none',
                            boxShadow: isOpen ? '0 6px 16px rgba(15, 23, 42, 0.14)' : 'none',
                            transition: 'border-color 0.15s ease, box-shadow 0.15s ease'
                          }}
                        >
                          {/* Resting Preview / Placeholder */}
                          {isThisBusy ? (
                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, padding: 8 }}>
                              <RefreshCw size={22} color={box.accent} style={{ animation: 'agyPublicSpin 1s linear infinite' }} />
                              <span style={{ fontSize: 11, fontWeight: 700, color: box.accent, textAlign: 'center' }}>កំពុងផ្ទុក...</span>
                            </div>
                          ) : box.url ? (
                            <>
                              <img
                                src={box.url}
                                alt={box.title}
                                style={{
                                  width: '100%',
                                  height: '100%',
                                  objectFit: box.objectFit,
                                  display: 'block',
                                  background: '#ffffff'
                                }}
                              />
                              <span
                                style={{
                                  position: 'absolute',
                                  top: 6,
                                  right: 6,
                                  fontSize: 9.8,
                                  fontWeight: 800,
                                  padding: '1.5px 6px',
                                  borderRadius: 999,
                                  background: 'rgba(21, 128, 61, 0.92)',
                                  color: '#ffffff'
                                }}
                              >
                                ✓
                              </span>
                              <div
                                style={{
                                  position: 'absolute',
                                  left: 0,
                                  right: 0,
                                  bottom: 0,
                                  padding: '5px 6px',
                                  background: 'linear-gradient(180deg, rgba(15,23,42,0) 0%, rgba(15,23,42,0.78) 100%)',
                                  color: '#ffffff',
                                  fontSize: 11,
                                  fontWeight: 800,
                                  textAlign: 'center',
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis'
                                }}
                              >
                                {box.title}
                              </div>
                            </>
                          ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 5, padding: '8px 6px', textAlign: 'center' }}>
                              <div style={{ width: 38, height: 38, borderRadius: 11, background: '#ffffff', border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'center', color: box.accent }}>
                                <BoxIcon size={20} />
                              </div>
                              <div style={{ fontSize: 11.8, fontWeight: 800, color: '#0f172a', lineHeight: 1.3 }}>
                                {box.title}
                              </div>
                              <div style={{ fontSize: 10.2, fontWeight: 600, color: '#64748b', lineHeight: 1.25 }}>
                                {box.hint}
                              </div>
                            </div>
                          )}

                          {/* Embedded Action Buttons Overlay — Revealed Only When Box Is Clicked */}
                          {isOpen && !isThisBusy && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              style={{
                                position: 'absolute',
                                inset: 0,
                                background: 'rgba(15, 23, 42, 0.8)',
                                backdropFilter: 'blur(2px)',
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 6,
                                padding: 8,
                                zIndex: 2
                              }}
                            >
                              <button
                                type="button"
                                onClick={() => setActivePhotoBox(null)}
                                title="បិទ"
                                style={{
                                  position: 'absolute',
                                  top: 5,
                                  right: 5,
                                  width: 22,
                                  height: 22,
                                  borderRadius: 999,
                                  border: 'none',
                                  background: 'rgba(255,255,255,0.2)',
                                  color: '#ffffff',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  cursor: 'pointer'
                                }}
                              >
                                <X size={13} />
                              </button>

                              <button
                                type="button"
                                disabled={photoBusy}
                                onClick={() => {
                                  setActivePhotoBox(null);
                                  handleOpenCamera(box.slot);
                                }}
                                style={{
                                  width: '100%',
                                  height: box.allowUpload ? 32 : 36,
                                  padding: '0 8px',
                                  borderRadius: 9,
                                  border: 'none',
                                  background: box.accentGrad,
                                  color: '#ffffff',
                                  fontSize: 11.6,
                                  fontWeight: 800,
                                  fontFamily: 'inherit',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  gap: 5,
                                  cursor: 'pointer',
                                  whiteSpace: 'nowrap'
                                }}
                              >
                                <Camera size={13.5} /> {box.url ? 'ថតម្ដងទៀត' : 'ថតភ្លាម'}
                              </button>

                              {box.allowUpload && (
                                <button
                                  type="button"
                                  disabled={photoBusy}
                                  onClick={() => {
                                    setActivePhotoBox(null);
                                    uploadInputRef.current?.click();
                                  }}
                                  style={{
                                    width: '100%',
                                    height: 32,
                                    padding: '0 8px',
                                    borderRadius: 9,
                                    border: '1px solid rgba(255,255,255,0.35)',
                                    background: '#ffffff',
                                    color: '#0f172a',
                                    fontSize: 11.6,
                                    fontWeight: 800,
                                    fontFamily: 'inherit',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: 5,
                                    cursor: 'pointer',
                                    whiteSpace: 'nowrap'
                                  }}
                                >
                                  <Upload size={13.5} /> Upload
                                </button>
                              )}

                              {box.url && (
                                <div style={{ display: 'flex', gap: 5, width: '100%' }}>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActivePhotoBox(null);
                                      setPreviewPhotoModal({ url: box.url, title: box.title });
                                    }}
                                    title="ពង្រីកមើលរូប"
                                    style={{
                                      flex: 1,
                                      height: 28,
                                      borderRadius: 8,
                                      border: '1px solid rgba(255,255,255,0.3)',
                                      background: 'rgba(255,255,255,0.16)',
                                      color: '#ffffff',
                                      fontSize: 11,
                                      fontWeight: 700,
                                      fontFamily: 'inherit',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      gap: 3,
                                      cursor: 'pointer'
                                    }}
                                  >
                                    <ZoomIn size={13} /> មើល
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const oldUrl = box.url;
                                      box.setUrl('');
                                      setActivePhotoBox(null);
                                      if (oldUrl && oldUrl !== box.savedUrl) {
                                        deletePhotoFromStorageByUrl(oldUrl).catch(() => {});
                                      }
                                    }}
                                    title={`លុប${box.title}`}
                                    style={{
                                      width: 34,
                                      height: 28,
                                      borderRadius: 8,
                                      border: 'none',
                                      background: '#ef4444',
                                      color: '#ffffff',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      cursor: 'pointer',
                                      flexShrink: 0
                                    }}
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {photoError && (
                    <div role="alert" style={{ fontSize: 12.4, color: '#b91c1c', fontWeight: 700, background: '#fef2f2', border: '1.5px solid #f87171', borderRadius: 10, padding: '8px 10px', lineHeight: 1.5 }}>
                      {photoError}
                    </div>
                  )}
                </div>

                {/* PERSONAL INFO CARD WITH SMART RETURNING AUTO-FILL */}
                <div style={sectionCardStyle}>
                  <SectionTitle icon={User} number="២" title="ព័ត៌មានសមណសិស្ស" />

                  <div data-field-key="name">
                    <label style={fieldLabelStyle}>
                      គោត្តនាម និងនាម (ខ្មែរ) <span style={{ color: '#dc2626' }}>*</span>
                    </label>
                    <div style={{ position: 'relative' }}>
                      <Search size={16} color="#64748b" style={{ position: 'absolute', left: 12, top: 14, pointerEvents: 'none' }} />
                      <input
                        type="text"
                        placeholder="វាយឈ្មោះ..."
                        value={name}
                        onChange={(e) => {
                          const v = e.target.value;
                          setName(v);
                          setDismissedAutoMatch(false);
                          if (!v.trim() && matchedReturning) setMatchedReturning(null);
                          if (errors.name) setErrors((p) => ({ ...p, name: '' }));
                        }}
                        style={{ ...fieldInputStyle(Boolean(errors.name)), padding: '10px 13px 10px 36px' }}
                      />
                    </div>
                    {errors.name && <div style={{ fontSize: 12, color: '#dc2626', marginTop: 4 }}>{errors.name}</div>}

                    {/* Returning Student Auto-Fill Confirmed Banner */}
                    {matchedReturning && (
                      <div
                        style={{
                          marginTop: 9,
                          background: '#f0f9ff',
                          border: '1.5px solid #38bdf8',
                          borderRadius: 12,
                          padding: '10px 12px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                          flexWrap: 'wrap'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                          <BadgeCheck size={20} color="#0369a1" style={{ flexShrink: 0 }} />
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: 13.2, fontWeight: 800, color: '#0c4a6e' }}>
                              សមណសិស្សចាស់ — បានបំពេញទិន្នន័យ AUTO!
                            </div>
                            <div style={{ fontSize: 11.8, color: '#0369a1' }}>
                              {matchedReturning.currentGradeLabel}
                              {matchedReturning.studentId ? ` • ID ដើម៖ ${matchedReturning.studentId}` : ''} (រក្សា ID ដើម គ្មានស្ទួន)
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={handleClearReturningMatch}
                          style={{
                            height: 30,
                            padding: '0 9px',
                            borderRadius: 8,
                            border: '1px solid #bae6fd',
                            background: '#ffffff',
                            color: '#0369a1',
                            fontSize: 11.6,
                            fontWeight: 700,
                            fontFamily: 'inherit',
                            cursor: 'pointer',
                            whiteSpace: 'nowrap'
                          }}
                        >
                          × មិនមែនខ្ញុំ (សិស្សថ្មី)
                        </button>
                      </div>
                    )}

                    {/* Live Smart Suggestions when typing a Returning Student's Name or ID */}
                    {!matchedReturning && nameMatches.length > 0 && (
                      <div
                        style={{
                          marginTop: 8,
                          padding: 8,
                          borderRadius: 12,
                          background: '#f0f9ff',
                          border: '1.5px solid #7dd3fc',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 6
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                          <span style={{ fontSize: 12, fontWeight: 800, color: '#0369a1' }}>
                            រកឃើញសមណសិស្សចាស់ក្នុងបញ្ជី — ចុចជ្រើសដើម្បីបំពេញ AUTO៖
                          </span>
                          <button
                            type="button"
                            onClick={() => setDismissedAutoMatch(true)}
                            style={{ border: 'none', background: 'transparent', color: '#64748b', fontSize: 11.5, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer', padding: '2px 4px' }}
                          >
                            បិទ (សិស្សថ្មី)
                          </button>
                        </div>
                        {nameMatches.map((stu) => {
                          const lockedOther = isStudentClaimedByOtherDevice(stu, myDeviceId);
                          return (
                            <button
                              key={`${stu.profileId}-${stu.studentId}-${stu.name}`}
                              type="button"
                              disabled={lockedOther}
                              onClick={() => !lockedOther && applyReturningStudentAutoFill(stu, { preserveDraft: true })}
                              style={{
                                textAlign: 'left',
                                padding: '9px 11px',
                                borderRadius: 10,
                                border: `1px solid ${lockedOther ? '#fecaca' : '#bae6fd'}`,
                                background: lockedOther ? '#fef2f2' : '#ffffff',
                                cursor: lockedOther ? 'not-allowed' : 'pointer',
                                opacity: lockedOther ? 0.78 : 1,
                                fontFamily: 'inherit',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 8
                              }}
                            >
                              <div style={{ minWidth: 0 }}>
                                <div style={{ fontSize: 14, fontWeight: 800, color: '#0f172a' }}>{stu.name}</div>
                                <div style={{ fontSize: 11.8, color: lockedOther ? '#b91c1c' : '#475569' }}>
                                  {lockedOther
                                    ? '🔒 បានចុះឈ្មោះរួចលើឧបករណ៍ផ្សេង (មិនអាចកែជំនួសបានទេ)'
                                    : `${stu.currentGradeLabel}${stu.dob ? ` • កើត ${stu.dob}` : ''}`}
                                </div>
                              </div>
                              {stu.studentId && (
                                <span style={{ padding: '2px 8px', borderRadius: 999, background: lockedOther ? '#94a3b8' : '#0369a1', color: '#ffffff', fontSize: 12, fontWeight: 800, flexShrink: 0 }}>
                                  ID: {stu.studentId}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div>
                    <label style={fieldLabelStyle}>អក្សរឡាតាំង</label>
                    <input
                      type="text"
                      placeholder="ឧ. RUOS NARANN"
                      value={nameLatin}
                      onChange={(e) => setNameLatin(e.target.value.toUpperCase())}
                      style={fieldInputStyle(false)}
                    />
                  </div>

                  {/* Grade & Gender Category (បព្វជិត / គ្រហស្ថ) in 1 Single Row */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <div>
                      <label style={fieldLabelStyle}>ថ្នាក់ស្នើចូលរៀន</label>
                      <MobileCustomSelect
                        value={targetGrade}
                        onChange={(e) => setTargetGrade(e.target.value)}
                        style={fieldInputStyle(false)}
                      >
                        {ENROLL_GRADE_OPTIONS.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.label}
                          </option>
                        ))}
                      </MobileCustomSelect>
                    </div>
                    <div>
                      <label style={fieldLabelStyle}>ភេទ</label>
                      <MobileCustomSelect
                        value={isMonk ? 'បព្វជិត' : 'គ្រហស្ថ'}
                        onChange={(e) => handleGenderCategoryChange(e.target.value)}
                        style={fieldInputStyle(false)}
                      >
                        <option value="បព្វជិត">បព្វជិត</option>
                        <option value="គ្រហស្ថ">គ្រហស្ថ</option>
                      </MobileCustomSelect>
                    </div>
                  </div>

                  {/* When គ្រហស្ថ is selected -> reveal ប្រុស / ស្រី selector */}
                  {!isMonk && (
                    <div>
                      <label style={fieldLabelStyle}>ជ្រើសភេទគ្រហស្ថ</label>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                        {LAY_GENDER_OPTIONS.map((opt) => {
                          const active = gender === opt;
                          return (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => setGender(opt)}
                              style={{
                                height: 42,
                                borderRadius: 11,
                                border: `1.5px solid ${active ? '#0f766e' : '#cbd5e1'}`,
                                background: active ? 'linear-gradient(135deg, #0f766e 0%, #0d9488 100%)' : '#f8fafc',
                                color: active ? '#ffffff' : '#1e293b',
                                fontSize: 14,
                                fontWeight: 700,
                                fontFamily: 'inherit',
                                cursor: 'pointer'
                              }}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div data-field-key="dob">
                    <label style={fieldLabelStyle}>
                      ថ្ងៃ ខែ ឆ្នាំកំណើត {!matchedReturning && <span style={{ color: '#dc2626' }}>*</span>}
                    </label>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.35fr 1.15fr', gap: 8 }}>
                      <MobileCustomSelect
                        value={dobDay}
                        onChange={(e) => {
                          setDobDay(e.target.value);
                          if (errors.dob) setErrors((p) => ({ ...p, dob: '' }));
                        }}
                        style={fieldInputStyle(Boolean(errors.dob))}
                      >
                        <option value="">ថ្ងៃ</option>
                        {DAYS_LIST.map((d) => (
                          <option key={d} value={String(d)}>
                            {toKhmerDigits(String(d).padStart(2, '0'))}
                          </option>
                        ))}
                      </MobileCustomSelect>
                      <MobileCustomSelect
                        value={dobMonth}
                        onChange={(e) => {
                          setDobMonth(e.target.value);
                          if (errors.dob) setErrors((p) => ({ ...p, dob: '' }));
                        }}
                        style={fieldInputStyle(Boolean(errors.dob))}
                      >
                        <option value="">ខែ</option>
                        {KHMER_SOLAR_MONTHS.map((mName, idx) => (
                          <option key={mName} value={String(idx + 1)}>
                            {mName}
                          </option>
                        ))}
                      </MobileCustomSelect>
                      <MobileCustomSelect
                        value={dobYear}
                        onChange={(e) => {
                          setDobYear(e.target.value);
                          if (errors.dob) setErrors((p) => ({ ...p, dob: '' }));
                        }}
                        style={fieldInputStyle(Boolean(errors.dob))}
                      >
                        <option value="">ឆ្នាំ</option>
                        {STUDENT_BIRTH_YEARS.map((y) => (
                          <option key={y} value={String(y)}>
                            {toKhmerDigits(y)}
                          </option>
                        ))}
                      </MobileCustomSelect>
                    </div>
                    {computedDobAge.age && (
                      <div style={{ fontSize: 12.2, color: '#0f766e', fontWeight: 700, marginTop: 4 }}>
                        ✓ អាយុគណនាស្វ័យប្រវត្តិ៖ {toKhmerDigits(computedDobAge.age)} ឆ្នាំ
                      </div>
                    )}
                    {errors.dob && <div style={{ fontSize: 12, color: '#dc2626', marginTop: 4 }}>{errors.dob}</div>}
                  </div>
                </div>

                {/* BIRTHPLACE CARD */}
                <div style={sectionCardStyle}>
                  <SectionTitle icon={MapPin} number="៣" title="ទីកន្លែងកំណើត" />

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <div>
                      <label style={fieldLabelStyle}>ភូមិ</label>
                      <input type="text" placeholder="ឈ្មោះភូមិ" value={village} onChange={(e) => setVillage(e.target.value)} style={fieldInputStyle(false)} />
                    </div>
                    <div>
                      <label style={fieldLabelStyle}>ឃុំ / សង្កាត់</label>
                      <input type="text" placeholder="ឈ្មោះឃុំ/សង្កាត់" value={commune} onChange={(e) => setCommune(e.target.value)} style={fieldInputStyle(false)} />
                    </div>
                    <div>
                      <label style={fieldLabelStyle}>ស្រុក / ខណ្ឌ</label>
                      <input type="text" placeholder="ឈ្មោះស្រុក/ខណ្ឌ" value={district} onChange={(e) => setDistrict(e.target.value)} style={fieldInputStyle(false)} />
                    </div>
                    <div>
                      <label style={fieldLabelStyle}>រាជធានី / ខេត្ត</label>
                      <input type="text" placeholder="ឧ. កំពង់ចាម" value={province} onChange={(e) => setProvince(e.target.value)} style={fieldInputStyle(false)} />
                    </div>
                  </div>
                </div>

                {/* MONASTIC / ORDINATION CARD — Shown ONLY for បព្វជិត (Hidden automatically for គ្រហស្ថ!) */}
                {isMonk && (
                <div style={sectionCardStyle}>
                  <SectionTitle icon={BookOpen} number="៣.១" title="ព័ត៌មានបួស វត្ត" />

                  <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.8fr', gap: 10 }}>
                    <div>
                      <label style={fieldLabelStyle}>បួសជា</label>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                        {MONK_RANK_OPTIONS.map((rk) => {
                          const active = monkRank === rk;
                          return (
                            <button
                              key={rk}
                              type="button"
                              onClick={() => handleMonkRankSync(rk)}
                              style={{
                                height: 42,
                                borderRadius: 10,
                                border: `1.5px solid ${active ? '#0f766e' : '#cbd5e1'}`,
                                background: active ? '#f0fdfa' : '#f8fafc',
                                color: active ? '#0f766e' : '#334155',
                                fontSize: 13,
                                fontWeight: 800,
                                fontFamily: 'inherit',
                                cursor: 'pointer'
                              }}
                            >
                              {rk}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div>
                      <label style={fieldLabelStyle}>បាន (វស្សា)</label>
                      <input type="text" placeholder="ឧ. ២" value={vassa} onChange={(e) => setVassa(e.target.value)} style={fieldInputStyle(false)} />
                    </div>
                  </div>

                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6 }}>
                      <label style={{ ...fieldLabelStyle, marginBottom: 0 }}>នៅវត្ត (វត្តដែលបានបួស/គង់នៅ)</label>
                      <button
                        type="button"
                        onClick={() => {
                          setTempleName('វត្តខេមវ័ន (បឹងស្នាយ)');
                          setTempleVillage('បឹងស្នាយ');
                          setTempleCommune('សំបួរមាស');
                          setTempleDistrict('ក្រុងកំពង់ចាម');
                          setTempleProvince('កំពង់ចាម');
                        }}
                        style={{ border: '1px solid #0f766e', background: '#f0fdfa', color: '#0f766e', borderRadius: 8, padding: '3px 9px', fontSize: 11.5, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}
                      >
                        ជ្រើស វត្តខេមវ័ន
                      </button>
                    </div>
                    <input type="text" placeholder="ឧ. វត្តខេមវ័ន ឬឈ្មោះវត្ត..." value={templeName} onChange={(e) => setTempleName(e.target.value)} style={fieldInputStyle(false)} />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <div>
                      <label style={fieldLabelStyle}>ភូមិ (វត្ត)</label>
                      <input type="text" placeholder="ឈ្មោះភូមិ" value={templeVillage} onChange={(e) => setTempleVillage(e.target.value)} style={fieldInputStyle(false)} />
                    </div>
                    <div>
                      <label style={fieldLabelStyle}>ឃុំ / សង្កាត់ (វត្ត)</label>
                      <input type="text" placeholder="ឈ្មោះឃុំ/សង្កាត់" value={templeCommune} onChange={(e) => setTempleCommune(e.target.value)} style={fieldInputStyle(false)} />
                    </div>
                    <div>
                      <label style={fieldLabelStyle}>ស្រុក / ក្រុង (វត្ត)</label>
                      <input type="text" placeholder="ឈ្មោះស្រុក/ក្រុង" value={templeDistrict} onChange={(e) => setTempleDistrict(e.target.value)} style={fieldInputStyle(false)} />
                    </div>
                    <div>
                      <label style={fieldLabelStyle}>រាជធានី / ខេត្ត (វត្ត)</label>
                      <input type="text" placeholder="ឧ. កំពង់ចាម" value={templeProvince} onChange={(e) => setTempleProvince(e.target.value)} style={fieldInputStyle(false)} />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.3fr', gap: 10 }}>
                    <div>
                      <label style={fieldLabelStyle}>កាន់លេខឯកសារ</label>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                        {MONK_DOC_TYPE_OPTIONS.map((dt) => {
                          const active = monkDocType === dt;
                          return (
                            <button
                              key={dt}
                              type="button"
                              onClick={() => handleMonkDocTypeSync(dt)}
                              style={{
                                height: 42,
                                borderRadius: 10,
                                border: `1.5px solid ${active ? '#0f766e' : '#cbd5e1'}`,
                                background: active ? '#f0fdfa' : '#f8fafc',
                                color: active ? '#0f766e' : '#334155',
                                fontSize: 12.8,
                                fontWeight: 800,
                                fontFamily: 'inherit',
                                cursor: 'pointer'
                              }}
                            >
                              {dt}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div>
                      <label style={fieldLabelStyle}>លេខសង្ឃដីកា / ឆាយា</label>
                      <input type="text" placeholder="ឧ. ០៩៥២៧៥" value={monkDocNo} onChange={(e) => setMonkDocNo(e.target.value)} style={fieldInputStyle(false)} />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '0.75fr 1.5fr', gap: 10 }}>
                    <div>
                      <label style={fieldLabelStyle}>ជា</label>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 6 }}>
                        {STUDENT_ROLE_OPTIONS.map((sr) => {
                          const active = (studentRole || 'សមណៈសិស្ស') === sr;
                          return (
                            <button
                              key={sr}
                              type="button"
                              onClick={() => setStudentRole(sr)}
                              style={{
                                height: 42,
                                borderRadius: 10,
                                border: `1.5px solid ${active ? '#0f766e' : '#cbd5e1'}`,
                                background: active ? '#f0fdfa' : '#f8fafc',
                                color: active ? '#0f766e' : '#334155',
                                fontSize: 12.8,
                                fontWeight: 800,
                                fontFamily: 'inherit',
                                cursor: 'pointer'
                              }}
                            >
                              {sr}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div>
                      <label style={fieldLabelStyle}>គង់/សិក្សានៅ</label>
                      <input type="text" placeholder="ឧ. វត្តខេមវ័ន (បឹងស្នាយ)" value={studyPlace} onChange={(e) => setStudyPlace(e.target.value)} style={fieldInputStyle(false)} />
                    </div>
                  </div>
                </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setActiveStep('guardian');
                    setSubmitError('');
                    window.scrollTo({ top: 100, behavior: 'smooth' });
                  }}
                  style={{
                    width: '100%',
                    height: 50,
                    borderRadius: 14,
                    border: 'none',
                    background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                    color: '#ffffff',
                    fontSize: 15.5,
                    fontWeight: 800,
                    fontFamily: 'inherit',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                    cursor: 'pointer',
                    boxShadow: '0 6px 16px rgba(3, 105, 161, 0.25)'
                  }}
                >
                  <span>បន្តទៅ៖ ព័ត៌មានអាណាព្យាបាល</span>
                  <ArrowRight size={18} />
                </button>
              </div>
            ) : (
              <div key="step-guardian" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {/* Compact Student Context Pill on Step 2 */}
                {name.trim() && (
                  <div
                    style={{
                      background: matchedReturning ? '#f0f9ff' : '#f0fdfa',
                      border: `1.5px solid ${matchedReturning ? '#7dd3fc' : '#99f6e4'}`,
                      borderRadius: 13,
                      padding: '10px 13px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      flexWrap: 'wrap'
                    }}
                  >
                    <div style={{ fontSize: 13.2, fontWeight: 800, color: matchedReturning ? '#0c4a6e' : '#115e59' }}>
                      សមណសិស្ស៖ {name.trim()}
                    </div>
                    <span
                      style={{
                        fontSize: 11.6,
                        fontWeight: 800,
                        padding: '2px 9px',
                        borderRadius: 999,
                        background: matchedReturning ? '#0369a1' : '#0f766e',
                        color: '#ffffff'
                      }}
                    >
                      {matchedReturning
                        ? `សិស្សចាស់${matchedReturning.studentId ? ` • ID: ${matchedReturning.studentId}` : ''}`
                        : 'សិស្សថ្មី'}
                    </span>
                  </div>
                )}

                {/* STEP 2A: ព័ត៌មានឪពុក / ម្ដាយ (អាណាព្យាបាល) */}
                <div style={sectionCardStyle}>
                  <SectionTitle icon={Users} number="៤" title="ព័ត៌មានឪពុក / ម្ដាយ (អាណាព្យាបាល)" />

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <div>
                      <label style={fieldLabelStyle}>ឈ្មោះឪពុក</label>
                      <input
                        type="text"
                        placeholder="គោត្តនាម-នាមឪពុក"
                        value={fatherName}
                        onChange={(e) => setFatherName(e.target.value)}
                        style={fieldInputStyle(false)}
                      />
                    </div>
                    <div>
                      <label style={fieldLabelStyle}>ឈ្មោះម្ដាយ</label>
                      <input
                        type="text"
                        placeholder="គោត្តនាម-នាមម្ដាយ"
                        value={motherName}
                        onChange={(e) => setMotherName(e.target.value)}
                        style={fieldInputStyle(false)}
                      />
                    </div>
                  </div>

                  <div data-field-key="phone">
                    <label style={fieldLabelStyle}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <Phone size={14} color="#047857" />
                        <span>លេខទូរស័ព្ទឪពុកម្ដាយ</span>
                        <span style={{ fontSize: 11.2, fontWeight: 800, padding: '1px 7px', borderRadius: 999, background: '#dcfce7', color: '#065f46' }}>
                          (ឪ/ម)
                        </span>
                      </span>
                    </label>
                    <input
                      type="tel"
                      inputMode="tel"
                      placeholder="ឧ. 097 123 4567"
                      value={parentPhone}
                      onChange={(e) => {
                        setParentPhone(e.target.value);
                        if (errors.phone) setErrors((p) => ({ ...p, phone: '' }));
                      }}
                      style={fieldInputStyle(Boolean(errors.phone))}
                    />

                    {!showParentPhone2 ? (
                      <button
                        type="button"
                        onClick={() => setShowParentPhone2(true)}
                        style={{
                          marginTop: 8,
                          width: '100%',
                          minHeight: 38,
                          padding: '6px 10px',
                          borderRadius: 10,
                          border: '1.5px dashed #10b981',
                          background: '#f0fdf4',
                          color: '#047857',
                          fontSize: 12.6,
                          fontWeight: 700,
                          fontFamily: 'inherit',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 5,
                          cursor: 'pointer'
                        }}
                      >
                        <Plus size={15} />
                        <span>បន្ថែមលេខទូរស័ព្ទ (បើឪពុកម្ដាយមាន ២ លេខ)</span>
                      </button>
                    ) : (
                      <div style={{ marginTop: 9, padding: '9px 11px', borderRadius: 11, border: '1px solid #a7f3d0', background: '#f0fdf4', display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                          <span style={{ fontSize: 12.6, fontWeight: 700, color: '#065f46', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                            <Phone size={13} color="#047857" /> លេខទូរស័ព្ទឪពុកម្ដាយទី ២ (ឪ/ម)
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setParentPhone2('');
                              setShowParentPhone2(false);
                            }}
                            style={{ border: 'none', background: 'transparent', color: '#dc2626', fontSize: 12, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer', padding: '2px 4px' }}
                          >
                            × ដកចេញ
                          </button>
                        </div>
                        <input
                          type="tel"
                          inputMode="tel"
                          placeholder="ឧ. 088 123 4567"
                          value={parentPhone2}
                          onChange={(e) => {
                            setParentPhone2(e.target.value);
                            if (errors.phone) setErrors((p) => ({ ...p, phone: '' }));
                          }}
                          style={fieldInputStyle(false)}
                        />
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <div>
                      <label style={fieldLabelStyle}>ភូមិ (អាណាព្យាបាល)</label>
                      <input type="text" placeholder="ឈ្មោះភូមិ" value={guardianVillage} onChange={(e) => setGuardianVillage(e.target.value)} style={fieldInputStyle(false)} />
                    </div>
                    <div>
                      <label style={fieldLabelStyle}>ឃុំ / សង្កាត់</label>
                      <input type="text" placeholder="ឈ្មោះឃុំ/សង្កាត់" value={guardianCommune} onChange={(e) => setGuardianCommune(e.target.value)} style={fieldInputStyle(false)} />
                    </div>
                    <div>
                      <label style={fieldLabelStyle}>ស្រុក / ខណ្ឌ</label>
                      <input type="text" placeholder="ឈ្មោះស្រុក/ខណ្ឌ" value={guardianDistrict} onChange={(e) => setGuardianDistrict(e.target.value)} style={fieldInputStyle(false)} />
                    </div>
                    <div>
                      <label style={fieldLabelStyle}>រាជធានី / ខេត្ត</label>
                      <input type="text" placeholder="ឧ. កំពង់ចាម" value={guardianProvince} onChange={(e) => setGuardianProvince(e.target.value)} style={fieldInputStyle(false)} />
                    </div>
                  </div>
                </div>

                {/* STEP 2B: ព័ត៌មានព្រះគ្រូចៅអធិការ (វត្ត) — Fill BOTH Parents & Abbot together! */}
                <div style={sectionCardStyle}>
                  <SectionTitle icon={BadgeCheck} number="៥" title="ព័ត៌មានព្រះគ្រូចៅអធិការ (វត្ត)" />

                  <div>
                    <label style={fieldLabelStyle}>ឈ្មោះព្រះគ្រូចៅអធិការ</label>
                    <input
                      type="text"
                      placeholder="ឧ. ព្រះធម្មសាលវង្ស សា វិរៈ ឬ ភិក្ខុ..."
                      value={abbotName}
                      onChange={(e) => setAbbotName(e.target.value)}
                      style={fieldInputStyle(false)}
                    />
                  </div>

                  <div>
                    <label style={fieldLabelStyle}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <Phone size={14} color="#b45309" />
                        <span>លេខទូរស័ព្ទព្រះគ្រូចៅអធិការ</span>
                        <span style={{ fontSize: 11.2, fontWeight: 800, padding: '1px 7px', borderRadius: 999, background: '#fef3c7', color: '#92400e' }}>
                          (វត្ត)
                        </span>
                      </span>
                    </label>
                    <input
                      type="tel"
                      inputMode="tel"
                      placeholder="ឧ. 012 345 678"
                      value={abbotPhone}
                      onChange={(e) => {
                        setAbbotPhone(e.target.value);
                        if (errors.phone) setErrors((p) => ({ ...p, phone: '' }));
                      }}
                      style={fieldInputStyle(Boolean(errors.phone))}
                    />
                    {errors.phone && <div style={{ fontSize: 12, color: '#dc2626', marginTop: 5, fontWeight: 700 }}>{errors.phone}</div>}
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: 9 }}>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveStep('personal');
                      window.scrollTo({ top: 100, behavior: 'smooth' });
                    }}
                    style={{
                      height: 52,
                      padding: '0 14px',
                      borderRadius: 14,
                      border: '1.5px solid #cbd5e1',
                      background: '#ffffff',
                      color: '#334155',
                      fontSize: 14,
                      fontWeight: 700,
                      fontFamily: 'inherit',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 5,
                      cursor: 'pointer',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    <ArrowLeft size={16} /> ប្រវត្តិរូប
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    style={{
                      width: '100%',
                      height: 52,
                      borderRadius: 14,
                      border: 'none',
                      background: submitting
                        ? '#94a3b8'
                        : matchedReturning
                          ? 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)'
                          : 'linear-gradient(135deg, #0f766e 0%, #0d9488 100%)',
                      color: '#ffffff',
                      fontSize: 15.5,
                      fontWeight: 800,
                      fontFamily: 'inherit',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 8,
                      cursor: submitting ? 'not-allowed' : 'pointer',
                      boxShadow: submitting ? 'none' : '0 8px 20px rgba(15, 118, 110, 0.28)'
                    }}
                  >
                    {submitting ? <RefreshCw size={18} /> : <Send size={18} />}
                    <span>
                      {submitting
                        ? 'កំពុងបញ្ជូនព័ត៌មាន...'
                        : editingMeta?.submissionId
                          ? 'រក្សាទុកការកែសម្រួល និងមើលក្រដាស'
                          : matchedReturning
                            ? 'បញ្ជាក់បន្តការសិក្សា និងមើលក្រដាស'
                            : 'បញ្ជូនពាក្យសុំចូលរៀន'}
                    </span>
                  </button>
                </div>
              </div>
            )}
              </form>
            )}
          </div>
        )}
      </main>

      {/* Hidden inputs: Profile (Camera + Upload) & Instant Camera-Only Document Capture (NO Upload!) */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        style={{ display: 'none' }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) handlePhotoFileSelected(f);
        }}
      />
      <input
        ref={uploadInputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) handlePhotoFileSelected(f);
        }}
      />
      <input
        ref={enrollFormCameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        style={{ display: 'none' }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) handleDocumentPhotoFileSelected(f, 'enrollForm');
        }}
      />
      <input
        ref={birthCertCameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        style={{ display: 'none' }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) handleDocumentPhotoFileSelected(f, 'birthCert');
        }}
      />

      {/* Desktop Live Webcam Capture Modal (Supports Profile 4x6 & Full-Page Documents) */}
      {webcamOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            background: 'rgba(15, 23, 42, 0.78)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16
          }}
        >
          <div style={{ width: '100%', maxWidth: webcamTarget === 'profile' ? 380 : 520, background: '#ffffff', borderRadius: 18, padding: 16, display: 'flex', flexDirection: 'column', gap: 12, boxShadow: '0 20px 50px rgba(0,0,0,0.35)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ fontWeight: 800, fontSize: 15, color: '#0f172a' }}>
                {webcamTarget === 'enrollForm'
                  ? 'ថតភ្លាម ពាក្យសុំចុះឈ្មោះ'
                  : webcamTarget === 'birthCert'
                    ? 'ថតភ្លាម សំបុត្រកំណើត'
                    : 'ថតរូប Profile ៤×៦ សមណសិស្ស'}
              </div>
              <button type="button" onClick={stopWebcam} style={{ width: 32, height: 32, borderRadius: 8, border: 'none', background: '#f1f5f9', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <X size={18} />
              </button>
            </div>
            <div style={{ position: 'relative', width: '100%', aspectRatio: webcamTarget === 'profile' ? '78 / 96' : '4 / 3', background: '#0f172a', borderRadius: 12, overflow: 'hidden' }}>
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: webcamTarget === 'profile' ? 'cover' : 'contain',
                  transform: webcamTarget === 'profile' ? 'scaleX(-1)' : 'none'
                }}
              />
              <div style={{ position: 'absolute', inset: webcamTarget === 'profile' ? 14 : 10, border: '2px dashed rgba(255,255,255,0.65)', borderRadius: 10, pointerEvents: 'none' }} />
            </div>
            {webcamError && <div style={{ fontSize: 12.5, color: '#dc2626', fontWeight: 700 }}>{webcamError}</div>}
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" onClick={stopWebcam} style={{ flex: 1, height: 42, borderRadius: 11, border: '1.5px solid #cbd5e1', background: '#ffffff', fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}>
                បោះបង់
              </button>
              <button type="button" disabled={photoBusy} onClick={handleSnapWebcam} style={{ flex: 1.6, height: 42, borderRadius: 11, border: 'none', background: 'linear-gradient(135deg, #0f766e 0%, #0d9488 100%)', color: '#ffffff', fontWeight: 800, fontFamily: 'inherit', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, cursor: 'pointer' }}>
                <Camera size={16} /> {photoBusy ? 'កំពុងរក្សាទុក...' : 'ថតរូបឥឡូវ'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Photo Preview Lightbox */}
      {previewPhotoModal && (
        <div
          onClick={() => setPreviewPhotoModal(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 10000,
            background: 'rgba(15, 23, 42, 0.86)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ width: '100%', maxWidth: 680, maxHeight: '90vh', background: '#ffffff', borderRadius: 16, padding: 14, display: 'flex', flexDirection: 'column', gap: 10, boxShadow: '0 24px 60px rgba(0,0,0,0.45)' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <strong style={{ fontSize: 14.5, color: '#0f172a' }}>{previewPhotoModal.title}</strong>
              <button
                type="button"
                onClick={() => setPreviewPhotoModal(null)}
                style={{ width: 32, height: 32, borderRadius: 8, border: 'none', background: '#f1f5f9', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <X size={18} />
              </button>
            </div>
            <div style={{ overflow: 'auto', maxHeight: '76vh', background: '#0f172a', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <img src={previewPhotoModal.url} alt={previewPhotoModal.title} style={{ maxWidth: '100%', maxHeight: '75vh', objectFit: 'contain', display: 'block' }} />
            </div>
          </div>
        </div>
      )}
      <PublicFormValidationPopup
        items={validationPopupItems}
        onClose={() => setValidationPopupItems([])}
        onJumpToField={(item) => {
          setValidationPopupItems([]);
          if (item?.step) setActiveStep(item.step);
          scrollAndFocusPublicField(item?.key, { delayMs: 120 });
        }}
        accentColor="#0f766e"
      />
    </div>
  );
}
