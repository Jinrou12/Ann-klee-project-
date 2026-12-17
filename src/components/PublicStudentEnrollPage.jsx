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
  X
} from 'lucide-react';
import {
  fetchStudentEnrollConfig,
  fetchReturningStudentDirectory,
  submitOnlineStudentEnrollment,
  formatStudentDobAndAge,
  ENROLL_GRADE_OPTIONS
} from '../utils/studentOnlineEnroll';
import {
  uploadPortrait4x6ToStorage,
  captureAndUploadPortrait4x6,
  deletePhotoFromStorageByUrl
} from '../utils/photoStorageService';
import { INITIAL_STUDENT_PROFILES_2026 } from '../utils/studentHistoryData';
import { KHMER_SOLAR_MONTHS } from '../utils/khmerCalendar';
import { toKhmerDigits, toArabicDigits } from '../utils/khmerNumerals';

const GENDER_OPTIONS = ['បព្វជិត', 'ប្រុស', 'ស្រី'];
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

export default function PublicStudentEnrollPage({ year = '2026', prefillCode = '' }) {
  const yNum = parseInt(String(year || '2026'), 10) || 2026;
  const academicYearKh = `${toKhmerDigits(yNum)}-${toKhmerDigits(yNum + 1)}`;

  const [config, setConfig] = useState(null);
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [pinInput, setPinInput] = useState(prefillCode || '');
  const [pinUnlocked, setPinUnlocked] = useState(false);
  const [pinError, setPinError] = useState('');

  // 2-Step Unified Form Tab: 'personal' (១. ប្រវត្តិរូបផ្ទាល់ខ្លួន) | 'guardian' (២. ព័ត៌មានអាណាព្យាបាល)
  const [activeStep, setActiveStep] = useState('personal');

  // Directory for Smart Auto-Fill when typing an existing student's Name or ID
  const [directory, setDirectory] = useState(() => buildFallbackDirectoryFromSeed());
  const [matchedReturning, setMatchedReturning] = useState(null);
  const [dismissedAutoMatch, setDismissedAutoMatch] = useState(false);

  // Unified Student + Guardian Form State (auto-filled for សិស្សចាស់, typed fresh for សិស្សថ្មី)
  const [targetGrade, setTargetGrade] = useState('k');
  const [name, setName] = useState('');
  const [gender, setGender] = useState('បព្វជិត');
  const [dobDay, setDobDay] = useState('');
  const [dobMonth, setDobMonth] = useState('');
  const [dobYear, setDobYear] = useState('');
  const [village, setVillage] = useState('');
  const [commune, setCommune] = useState('');
  const [district, setDistrict] = useState('');
  const [province, setProvince] = useState('កំពង់ចាម');
  const [guardianType, setGuardianType] = useState('parents'); // 'parents' | 'abbot'
  const [fatherName, setFatherName] = useState('');
  const [motherName, setMotherName] = useState('');
  const [abbotName, setAbbotName] = useState('');
  const [sameGuardianAddress, setSameGuardianAddress] = useState(true);
  const [guardianVillage, setGuardianVillage] = useState('');
  const [guardianCommune, setGuardianCommune] = useState('');
  const [guardianDistrict, setGuardianDistrict] = useState('');
  const [guardianProvince, setGuardianProvince] = useState('កំពង់ចាម');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [guardianPhoneOwner, setGuardianPhoneOwner] = useState('parents'); // 'parents' | 'abbot'
  const [showSecondaryPhone, setShowSecondaryPhone] = useState(false);
  const [secondaryPhone, setSecondaryPhone] = useState('');
  const [secondaryPhoneOwner, setSecondaryPhoneOwner] = useState('abbot'); // 'parents' | 'abbot'

  // 4x6 Student Portrait Photo State (Supabase Storage `school-photos/students/...`)
  const [photoUrl, setPhotoUrl] = useState('');
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [webcamOpen, setWebcamOpen] = useState(false);
  const [webcamError, setWebcamError] = useState('');
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const uploadInputRef = useRef(null);
  const cameraInputRef = useRef(null);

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
    setPhotoBusy(true);
    setPhotoError('');
    try {
      const oldUrl = photoUrl;
      const hint = matchedReturning?.studentId || matchedReturning?.profileId || 'student';
      const { publicUrl } = await uploadPortrait4x6ToStorage(file, {
        category: 'students',
        entityHint: hint
      });
      setPhotoUrl(publicUrl);
      if (oldUrl && oldUrl !== publicUrl && oldUrl !== matchedReturning?.photoUrl) {
        deletePhotoFromStorageByUrl(oldUrl).catch(() => {});
      }
    } catch (err) {
      setPhotoError(err?.message || '⚠️ មិនអាចផ្ទុករូបថតទៅ Cloud បានទេ សូមសាកម្ដងទៀត!');
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleOpenCamera = async () => {
    setPhotoError('');
    const isTouch = typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
    if (isTouch) {
      cameraInputRef.current?.click();
      return;
    }
    if (navigator?.mediaDevices?.getUserMedia) {
      setWebcamError('');
      setWebcamOpen(true);
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 720 }, height: { ideal: 960 } },
          audio: false
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
      } catch {
        stopWebcam();
        setPhotoError('មិនអាចបើកកាមេរ៉ាបានទេ សូមជ្រើសរូបពីឯកសារជំនួសវិញ');
        uploadInputRef.current?.click();
      }
    } else {
      cameraInputRef.current?.click();
    }
  };

  const handleSnapWebcam = async () => {
    setPhotoBusy(true);
    setWebcamError('');
    try {
      const oldUrl = photoUrl;
      const hint = matchedReturning?.studentId || matchedReturning?.profileId || 'student';
      const { publicUrl } = await captureAndUploadPortrait4x6(videoRef.current, {
        category: 'students',
        entityHint: hint
      });
      setPhotoUrl(publicUrl);
      if (oldUrl && oldUrl !== publicUrl && oldUrl !== matchedReturning?.photoUrl) {
        deletePhotoFromStorageByUrl(oldUrl).catch(() => {});
      }
      stopWebcam();
    } catch (err) {
      const msg = err?.message || '⚠️ មិនអាចថត និងផ្ទុករូបភាពបានទេ!';
      setWebcamError(msg);
      setPhotoError(msg);
    } finally {
      setPhotoBusy(false);
    }
  };

  // Submission State
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedResult, setSubmittedResult] = useState(null);

  useEffect(() => {
    document.title = `ពាក្យសុំចូលរៀនសមណសិស្ស ${academicYearKh} — ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង`;
  }, [academicYearKh]);

  useEffect(() => {
    let alive = true;
    Promise.all([
      fetchStudentEnrollConfig(year),
      fetchReturningStudentDirectory(year)
    ])
      .then(([cfg, dirList]) => {
        if (!alive) return;
        setConfig(cfg);
        if (!cfg.pinCode || (prefillCode && prefillCode === cfg.pinCode)) {
          setPinUnlocked(true);
        }
        if (Array.isArray(dirList) && dirList.length > 0) {
          setDirectory(dirList);
        }
      })
      .finally(() => {
        if (alive) setLoadingConfig(false);
      });
    return () => {
      alive = false;
    };
  }, [year, prefillCode]);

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
    return directory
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
  }, [name, directory, matchedReturning, dismissedAutoMatch]);

  const applyReturningStudentAutoFill = (stu) => {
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
    const hasCustomGuardianAddr = Boolean(
      (stu.guardianVillage && stu.guardianVillage !== stu.village) ||
        (stu.guardianCommune && stu.guardianCommune !== stu.commune) ||
        (stu.guardianDistrict && stu.guardianDistrict !== stu.district) ||
        (stu.guardianProvince && stu.guardianProvince !== stu.province)
    );

    setMatchedReturning(stu);
    setDismissedAutoMatch(false);
    setName(stu.name || '');
    setGender(stu.gender || 'បព្វជិត');
    setTargetGrade(stu.suggestedNextGradeKey || stu.currentGradeKey || 'g1');
    setDobDay(dobParts.day);
    setDobMonth(dobParts.month);
    setDobYear(dobParts.year);
    setVillage(stu.village || '');
    setCommune(stu.commune || '');
    setDistrict(stu.district || '');
    setProvince(stu.province || 'កំពង់ចាម');
    if (stu.photoUrl) setPhotoUrl(stu.photoUrl);

    setGuardianType(gType);
    setFatherName(stu.fatherName || '');
    setMotherName(stu.motherName || '');
    setAbbotName(stu.abbotName || '');
    setSameGuardianAddress(!hasCustomGuardianAddr);
    setGuardianVillage(stu.guardianVillage || '');
    setGuardianCommune(stu.guardianCommune || '');
    setGuardianDistrict(stu.guardianDistrict || '');
    setGuardianProvince(stu.guardianProvince || stu.province || 'កំពង់ចាម');
    setGuardianPhone(stu.guardianPhone || '');
    setGuardianPhoneOwner(pOwner);
    setSecondaryPhone(stu.secondaryPhone || '');
    setShowSecondaryPhone(Boolean(stu.secondaryPhone));
    setSecondaryPhoneOwner(secOwner);
    setPhotoError('');
    setErrors({});
    setSubmitError('');
  };

  const handleClearReturningMatch = () => {
    setMatchedReturning(null);
    setDismissedAutoMatch(true);
    setTargetGrade('k');
    setGender('បព្វជិត');
    setDobDay('');
    setDobMonth('');
    setDobYear('');
    setVillage('');
    setCommune('');
    setDistrict('');
    setProvince('កំពង់ចាម');
    setGuardianType('parents');
    setFatherName('');
    setMotherName('');
    setAbbotName('');
    setSameGuardianAddress(true);
    setGuardianVillage('');
    setGuardianCommune('');
    setGuardianDistrict('');
    setGuardianProvince('កំពង់ចាម');
    setGuardianPhone('');
    setGuardianPhoneOwner('parents');
    setShowSecondaryPhone(false);
    setSecondaryPhone('');
    setSecondaryPhoneOwner('abbot');
    setPhotoUrl('');
    setErrors({});
    setSubmitError('');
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

    const nextErr = {};
    if (!name.trim()) nextErr.name = 'សូមបញ្ចូលគោត្តនាម-នាមសមណសិស្ស';
    if (!isReturning && !resolvedDob) nextErr.dob = 'សូមជ្រើសរើសថ្ងៃ ខែ ឆ្នាំកំណើតឱ្យគ្រប់';
    if (!guardianPhone.trim()) nextErr.guardianPhone = 'សូមបញ្ចូលលេខទូរស័ព្ទទំនាក់ទំនង';
    setErrors(nextErr);
    if (Object.keys(nextErr).length > 0) {
      if (nextErr.name || nextErr.dob) {
        setActiveStep('personal');
      } else {
        setActiveStep('guardian');
      }
      setSubmitError('សូមបំពេញប្រឡោះដែលមានសញ្ញា * ឱ្យគ្រប់ជាមុនសិន!');
      window.scrollTo({ top: 140, behavior: 'smooth' });
      return;
    }

    const sigKey = isReturning
      ? `ret|${matchedReturning.studentId || name.trim()}|${year}`
      : `new|${name.trim()}|${resolvedDob}|${year}`;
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

    setSubmitting(true);
    try {
      const latestCfg = await fetchStudentEnrollConfig(year);
      if (latestCfg && latestCfg.isOpen === false) {
        setConfig(latestCfg);
        setSubmitError('សុំទោស! ប្រព័ន្ធទទួលពាក្យសិស្សត្រូវបានបិទបណ្ដោះអាសន្នហើយ។');
        setSubmitting(false);
        return;
      }

      const payload = {
        enrollmentType: isReturning ? 'returning' : 'new',
        ...(isReturning
          ? {
              existingProfileId: matchedReturning.profileId,
              studentId: matchedReturning.studentId
            }
          : {}),
        name: name.trim(),
        gender,
        targetGradeKey: targetGrade,
        dob: resolvedDob,
        age: resolvedAge,
        village: village.trim(),
        commune: commune.trim(),
        district: district.trim(),
        province: province.trim(),
        guardianType,
        fatherName: guardianType === 'parents' ? fatherName.trim() : '',
        motherName: guardianType === 'parents' ? motherName.trim() : '',
        abbotName: guardianType === 'abbot' ? abbotName.trim() : '',
        guardianVillage: (sameGuardianAddress ? village : guardianVillage).trim(),
        guardianCommune: (sameGuardianAddress ? commune : guardianCommune).trim(),
        guardianDistrict: (sameGuardianAddress ? district : guardianDistrict).trim(),
        guardianProvince: (sameGuardianAddress ? province : guardianProvince).trim(),
        guardianPhone: guardianPhone.trim(),
        guardianPhoneOwner,
        secondaryPhone: showSecondaryPhone ? secondaryPhone.trim() : '',
        secondaryPhoneOwner,
        photoUrl: photoUrl || (isReturning ? matchedReturning.photoUrl || '' : '')
      };

      const res = await submitOnlineStudentEnrollment(payload, { year });
      try {
        sessionStorage.setItem('ann_klee_last_student_enroll', JSON.stringify({ sig: sigKey, at: Date.now() }));
      } catch {
        // ignore
      }
      setSubmittedResult(res);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setSubmitError(err?.message || 'មិនអាចបញ្ជូនពាក្យបានទេ សូមពិនិត្យអ៊ីនធឺណិត រួចសាកម្ដងទៀត!');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setSubmittedResult(null);
    setActiveStep('personal');
    setMatchedReturning(null);
    setDismissedAutoMatch(false);
    setTargetGrade('k');
    setName('');
    setGender('បព្វជិត');
    setDobDay('');
    setDobMonth('');
    setDobYear('');
    setVillage('');
    setCommune('');
    setDistrict('');
    setProvince('កំពង់ចាម');
    setGuardianType('parents');
    setFatherName('');
    setMotherName('');
    setAbbotName('');
    setSameGuardianAddress(true);
    setGuardianVillage('');
    setGuardianCommune('');
    setGuardianDistrict('');
    setGuardianProvince('កំពង់ចាម');
    setGuardianPhone('');
    setGuardianPhoneOwner('parents');
    setShowSecondaryPhone(false);
    setSecondaryPhone('');
    setSecondaryPhoneOwner('abbot');
    setPhotoUrl('');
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
            ចុះឈ្មោះចូលរៀនសមណសិស្ស ឆ្នាំសិក្សា {academicYearKh}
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

      <main style={{ maxWidth: 620, margin: '-14px auto 0', padding: '0 14px' }}>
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
        ) : submittedResult ? (
          <div style={{ ...sectionCardStyle, padding: '28px 20px', alignItems: 'center', textAlign: 'center' }}>
            <div style={{ width: 66, height: 66, borderRadius: '50%', background: '#dcfce7', color: '#15803d', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <CheckCircle2 size={38} />
            </div>
            <h2 style={{ margin: 0, fontSize: 19, fontWeight: 800, color: '#15803d' }}>
              {submittedResult.enrollmentType === 'returning'
                ? 'បានបញ្ជាក់បន្តការសិក្សាដោយជោគជ័យ!'
                : 'បានចុះឈ្មោះសិស្សថ្មីដោយជោគជ័យ!'}
            </h2>
            <p style={{ margin: 0, fontSize: 14, color: '#334155', lineHeight: 1.7 }}>
              {submittedResult.enrollmentType === 'returning'
                ? 'ព័ត៌មានសិស្សចាស់ និងលេខ ID សម្គាល់ដើមរបស់អ្នកត្រូវបានបញ្ជូនចូលប្រព័ន្ធសាលាដោយស្វ័យប្រវត្តិ (មិនស្ទួនឈ្មោះ) រួចរាល់ហើយ។'
                : 'ព័ត៌មានសិស្សថ្មីត្រូវបានបញ្ជូនចូលបញ្ជី «រងចាំ Test» និងប្រវត្តិរូបសមណសិស្សរបស់សាលាស្វ័យប្រវត្តិហើយ។ លេខ ID សម្គាល់ផ្លូវការនឹងចេញជូនក្រោយពេលប្រឡង Test ជាប់ចូលរៀន។'}
            </p>
            <div style={{ width: '100%', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 14, padding: 14, textAlign: 'left', fontSize: 13.5, lineHeight: 1.75, boxSizing: 'border-box', display: 'flex', gap: 13, alignItems: 'center' }}>
              {submittedResult.record.photoUrl && (
                <img
                  src={submittedResult.record.photoUrl}
                  alt="រូបថត ៤×៦"
                  style={{ width: 64, height: 78, objectFit: 'cover', borderRadius: 8, border: '1.5px solid #0f766e', flexShrink: 0 }}
                />
              )}
              <div style={{ minWidth: 0 }}>
                <div><strong>ឈ្មោះសមណសិស្ស៖</strong> {submittedResult.record.name}</div>
                <div>
                  <strong>ប្រភេទ៖</strong> {submittedResult.enrollmentType === 'returning' ? 'សិស្សចាស់ (បន្តការសិក្សា)' : 'សិស្សថ្មី (រងចាំ Test)'}
                  {submittedResult.record.studentId && <> • <strong>ID ដើម៖</strong> <code>{submittedResult.record.studentId}</code></>}
                </div>
                <div>
                  <strong>ថ្នាក់ស្នើរៀន៖</strong>{' '}
                  {ENROLL_GRADE_OPTIONS.find((g) => g.id === submittedResult.targetGradeKey)?.label || 'ថ្នាក់មត្តេយ្យ'}
                </div>
                {submittedResult.record.guardianPhone && (
                  <div>
                    <strong>ទូរស័ព្ទ៖</strong>{' '}
                    {submittedResult.record.guardianPhoneOwner === 'abbot' ? '(វត្ត)' : '(ឪ/ម)'}{' '}
                    {submittedResult.record.guardianPhone}
                    {submittedResult.record.secondaryPhone && (
                      <>
                        {' • '}
                        {submittedResult.record.secondaryPhoneOwner === 'abbot' ? '(វត្ត)' : '(ឪ/ម)'}{' '}
                        {submittedResult.record.secondaryPhone}
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={handleReset}
              style={{ marginTop: 6, height: 44, padding: '0 22px', borderRadius: 12, border: '1.5px solid #cbd5e1', background: '#ffffff', color: '#1e293b', fontSize: 14, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}
            >
              ចុះឈ្មោះសមណសិស្សថ្មីមួយអង្គទៀត
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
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
              <>
                {/* 4x6 PHOTO CARD */}
                <div style={sectionCardStyle}>
                  <SectionTitle icon={Camera} number="១" title="រូបថត ៤×៦ សមណសិស្ស (លោកបង)" />
                  <div style={{ display: 'flex', alignItems: 'center', gap: 15, flexWrap: 'wrap' }}>
                    <div
                      style={{
                        width: 96,
                        height: 118,
                        borderRadius: 10,
                        border: photoUrl ? '2px solid #0f766e' : '2px dashed #94a3b8',
                        background: '#f8fafc',
                        overflow: 'hidden',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                        color: '#64748b'
                      }}
                    >
                      {photoBusy ? (
                        <RefreshCw size={22} color="#0f766e" />
                      ) : photoUrl ? (
                        <img src={photoUrl} alt="រូបថត ៤×៦" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                      ) : (
                        <>
                          <User size={28} color="#94a3b8" />
                          <span style={{ fontSize: 11.5, fontWeight: 700, marginTop: 4 }}>រូបថត ៤×៦</span>
                        </>
                      )}
                    </div>

                    <div style={{ flex: '1 1 190px', display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <div style={{ fontSize: 12.6, color: '#475569', lineHeight: 1.55 }}>
                        ថតផ្ទាល់ ឬជ្រើសរូបថត ៤×៦ — ប្រព័ន្ធនឹងកាត់សមាមាត្រ និងរក្សាទុកក្នុងឃ្លាំងរូបសាលាស្វ័យប្រវត្តិ។
                      </div>
                      <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          disabled={photoBusy}
                          onClick={handleOpenCamera}
                          style={{ flex: '1 1 110px', height: 40, padding: '0 12px', borderRadius: 10, border: 'none', background: 'linear-gradient(135deg, #0f766e 0%, #0d9488 100%)', color: '#ffffff', fontSize: 13.2, fontWeight: 700, fontFamily: 'inherit', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, cursor: 'pointer' }}
                        >
                          <Camera size={15} /> ថតរូបភ្លាម
                        </button>
                        <button
                          type="button"
                          disabled={photoBusy}
                          onClick={() => uploadInputRef.current?.click()}
                          style={{ flex: '1 1 110px', height: 40, padding: '0 12px', borderRadius: 10, border: '1.5px solid #cbd5e1', background: '#f8fafc', color: '#0f172a', fontSize: 13.2, fontWeight: 700, fontFamily: 'inherit', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, cursor: 'pointer' }}
                        >
                          <Upload size={15} /> ជ្រើសរូប (Upload)
                        </button>
                        {photoUrl && (
                          <button
                            type="button"
                            onClick={() => {
                              const oldUrl = photoUrl;
                              setPhotoUrl('');
                              if (oldUrl && oldUrl !== matchedReturning?.photoUrl) {
                                deletePhotoFromStorageByUrl(oldUrl).catch(() => {});
                              }
                            }}
                            title="លុបរូបថត"
                            style={{ width: 40, height: 40, borderRadius: 10, border: '1.5px solid #fecaca', background: '#fef2f2', color: '#dc2626', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </div>
                      {photoError && (
                        <div role="alert" style={{ fontSize: 12.4, color: '#b91c1c', fontWeight: 700, background: '#fef2f2', border: '1.5px solid #f87171', borderRadius: 10, padding: '8px 10px', lineHeight: 1.5 }}>
                          {photoError}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* PERSONAL INFO CARD WITH SMART RETURNING AUTO-FILL */}
                <div style={sectionCardStyle}>
                  <SectionTitle icon={User} number="២" title="ព័ត៌មានសមណសិស្ស" />

                  <div>
                    <label style={fieldLabelStyle}>
                      គោត្តនាម និងនាម (ខ្មែរ) ឬវាយ ID សិស្សចាស់ <span style={{ color: '#dc2626' }}>*</span>
                    </label>
                    <div style={{ position: 'relative' }}>
                      <Search size={16} color="#64748b" style={{ position: 'absolute', left: 12, top: 14, pointerEvents: 'none' }} />
                      <input
                        type="text"
                        placeholder="វាយឈ្មោះ (ឧ. ធាន មាសឆៃ) ឬ ID (ឧ. 1309)..."
                        value={name}
                        onChange={(e) => {
                          const v = e.target.value;
                          setName(v);
                          setDismissedAutoMatch(false);
                          if (!v.trim() && matchedReturning) setMatchedReturning(null);
                          if (errors.name) setErrors((p) => ({ ...p, name: '' }));
                        }}
                        style={{ ...fieldInputStyle(Boolean(errors.name)), paddingLeft: 36 }}
                      />
                    </div>
                    <div style={{ fontSize: 11.8, color: '#64748b', marginTop: 4, lineHeight: 1.5 }}>
                      💡 បើជា <strong>សមណសិស្សចាស់</strong> វាយឈ្មោះ ឬ ID នឹងលោតទិន្នន័យចាស់ AUTO • បើជា <strong>សិស្សថ្មី</strong> សូមបន្តបំពេញថ្មីទាំងអស់។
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
                        {nameMatches.map((stu) => (
                          <button
                            key={`${stu.profileId}-${stu.studentId}-${stu.name}`}
                            type="button"
                            onClick={() => applyReturningStudentAutoFill(stu)}
                            style={{
                              textAlign: 'left',
                              padding: '9px 11px',
                              borderRadius: 10,
                              border: '1px solid #bae6fd',
                              background: '#ffffff',
                              cursor: 'pointer',
                              fontFamily: 'inherit',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 8
                            }}
                          >
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontSize: 14, fontWeight: 800, color: '#0f172a' }}>{stu.name}</div>
                              <div style={{ fontSize: 11.8, color: '#475569' }}>
                                {stu.currentGradeLabel}
                                {stu.dob ? ` • កើត ${stu.dob}` : ''}
                              </div>
                            </div>
                            {stu.studentId && (
                              <span style={{ padding: '2px 8px', borderRadius: 999, background: '#0369a1', color: '#ffffff', fontSize: 12, fontWeight: 800, flexShrink: 0 }}>
                                ID: {stu.studentId}
                              </span>
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <label style={fieldLabelStyle}>
                      ថ្នាក់ស្នើចូលរៀន {matchedReturning ? `(ឆ្នាំសិក្សា ${academicYearKh})` : ''}
                    </label>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                      {ENROLL_GRADE_OPTIONS.map((g) => {
                        const active = targetGrade === g.id;
                        return (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => setTargetGrade(g.id)}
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
                            {g.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label style={fieldLabelStyle}>ភេទ</label>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                      {GENDER_OPTIONS.map((opt) => {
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

                  <div>
                    <label style={fieldLabelStyle}>
                      ថ្ងៃ ខែ ឆ្នាំកំណើត {!matchedReturning && <span style={{ color: '#dc2626' }}>*</span>}
                    </label>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.35fr 1.15fr', gap: 8 }}>
                      <select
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
                      </select>
                      <select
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
                      </select>
                      <select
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
                      </select>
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
                  <SectionTitle icon={MapPin} number="៣" title="ទីកន្លែងកំណើតសមណសិស្ស" />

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
              </>
            ) : (
              <>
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

                {/* STEP 2: ព័ត៌មានអាណាព្យាបាល ឬព្រះគ្រូចៅអធិការ */}
                <div style={sectionCardStyle}>
                  <SectionTitle icon={Users} number="៤" title="ព័ត៌មានអាណាព្យាបាល ឬព្រះគ្រូចៅអធិការ" />

                  <div>
                    <label style={fieldLabelStyle}>ជ្រើសរើសប្រភេទអាណាព្យាបាល</label>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                      {[
                        { id: 'parents', label: 'ឪពុក / ម្ដាយ (២ ប្រអប់)' },
                        { id: 'abbot', label: 'ព្រះគ្រូចៅអធិការ (១ ប្រអប់)' }
                      ].map((opt) => {
                        const active = guardianType === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setGuardianType(opt.id);
                              setGuardianPhoneOwner(opt.id === 'abbot' ? 'abbot' : 'parents');
                            }}
                            style={{
                              minHeight: 42,
                              padding: '6px 8px',
                              borderRadius: 11,
                              border: `1.5px solid ${active ? '#0f766e' : '#cbd5e1'}`,
                              background: active ? 'linear-gradient(135deg, #0f766e 0%, #0d9488 100%)' : '#f8fafc',
                              color: active ? '#ffffff' : '#1e293b',
                              fontSize: 13,
                              fontWeight: 700,
                              fontFamily: 'inherit',
                              cursor: 'pointer'
                            }}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {guardianType === 'abbot' ? (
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
                  ) : (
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
                  )}

                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      fontSize: 13.2,
                      fontWeight: 700,
                      color: '#0f766e',
                      background: '#f0fdfa',
                      border: '1px solid #99f6e4',
                      borderRadius: 10,
                      padding: '9px 11px',
                      cursor: 'pointer'
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={sameGuardianAddress}
                      onChange={(e) => setSameGuardianAddress(e.target.checked)}
                      style={{ width: 17, height: 17, accentColor: '#0f766e' }}
                    />
                    <span>ទីតាំងអាណាព្យាបាលដូចទីកន្លែងកំណើតសិស្សខាងលើ</span>
                  </label>

                  {!sameGuardianAddress && (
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
                  )}

                  <div>
                    <label style={fieldLabelStyle}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <Phone size={14} color="#0f766e" /> លេខទូរស័ព្ទទំនាក់ទំនង <span style={{ color: '#dc2626' }}>*</span>
                      </span>
                    </label>
                    <input
                      type="tel"
                      inputMode="tel"
                      placeholder="ឧ. 097 123 4567"
                      value={guardianPhone}
                      onChange={(e) => {
                        setGuardianPhone(e.target.value);
                        if (errors.guardianPhone) setErrors((p) => ({ ...p, guardianPhone: '' }));
                      }}
                      style={fieldInputStyle(Boolean(errors.guardianPhone))}
                    />
                    {errors.guardianPhone && <div style={{ fontSize: 12, color: '#dc2626', marginTop: 4 }}>{errors.guardianPhone}</div>}

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 7, marginTop: 8 }}>
                      {[
                        { id: 'parents', label: '(ឪ/ម) លេខអាណាព្យាបាល' },
                        { id: 'abbot', label: '(វត្ត) លេខព្រះគ្រូចៅអធិការ' }
                      ].map((opt) => {
                        const active = guardianPhoneOwner === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setGuardianPhoneOwner(opt.id);
                              if (!secondaryPhone.trim()) {
                                setSecondaryPhoneOwner(opt.id === 'abbot' ? 'parents' : 'abbot');
                              }
                            }}
                            style={{
                              minHeight: 36,
                              padding: '4px 8px',
                              borderRadius: 9,
                              border: `1.5px solid ${active ? (opt.id === 'abbot' ? '#b45309' : '#047857') : '#cbd5e1'}`,
                              background: active ? (opt.id === 'abbot' ? '#fef3c7' : '#dcfce7') : '#ffffff',
                              color: active ? (opt.id === 'abbot' ? '#92400e' : '#065f46') : '#475569',
                              fontSize: 12.2,
                              fontWeight: 700,
                              fontFamily: 'inherit',
                              cursor: 'pointer'
                            }}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>

                    {/* Optional 2nd Phone Number (when student has BOTH parent phone & abbot phone) */}
                    {!showSecondaryPhone ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSecondaryPhoneOwner(guardianPhoneOwner === 'abbot' ? 'parents' : 'abbot');
                          setShowSecondaryPhone(true);
                        }}
                        style={{
                          marginTop: 8,
                          width: '100%',
                          minHeight: 36,
                          padding: '6px 10px',
                          borderRadius: 9,
                          border: '1.5px dashed #94a3b8',
                          background: '#f8fafc',
                          color: '#334155',
                          fontSize: 12.5,
                          fontWeight: 700,
                          fontFamily: 'inherit',
                          cursor: 'pointer'
                        }}
                      >
                        + បន្ថែមលេខទូរស័ព្ទទី ២ (បើមានទាំងលេខម៉ែឪ និងលេខវត្ត)
                      </button>
                    ) : (
                      <div style={{ marginTop: 10, padding: '10px 11px', borderRadius: 11, border: '1px solid #cbd5e1', background: '#f8fafc', display: 'flex', flexDirection: 'column', gap: 8 }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                          <span style={{ fontSize: 12.6, fontWeight: 700, color: '#334155' }}>លេខទូរស័ព្ទទី ២ (ជម្រើស)</span>
                          <button
                            type="button"
                            onClick={() => {
                              setSecondaryPhone('');
                              setShowSecondaryPhone(false);
                            }}
                            style={{ border: 'none', background: 'transparent', color: '#dc2626', fontSize: 12, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer', padding: '2px 4px' }}
                          >
                            ដកចេញ
                          </button>
                        </div>
                        <div style={{ display: 'flex', gap: 7, alignItems: 'center' }}>
                          <button
                            type="button"
                            onClick={() => setSecondaryPhoneOwner((prev) => (prev === 'abbot' ? 'parents' : 'abbot'))}
                            style={{
                              height: 44,
                              padding: '0 11px',
                              borderRadius: 11,
                              border: `1.5px solid ${secondaryPhoneOwner === 'abbot' ? '#b45309' : '#047857'}`,
                              background: secondaryPhoneOwner === 'abbot' ? '#fef3c7' : '#dcfce7',
                              color: secondaryPhoneOwner === 'abbot' ? '#92400e' : '#065f46',
                              fontSize: 13,
                              fontWeight: 800,
                              fontFamily: 'inherit',
                              whiteSpace: 'nowrap',
                              cursor: 'pointer',
                              flexShrink: 0
                            }}
                          >
                            {secondaryPhoneOwner === 'abbot' ? '(វត្ត)' : '(ឪ/ម)'}
                          </button>
                          <input
                            type="tel"
                            inputMode="tel"
                            placeholder="ឧ. 012 345 678"
                            value={secondaryPhone}
                            onChange={(e) => setSecondaryPhone(e.target.value)}
                            style={{ ...fieldInputStyle(false), flex: 1, minWidth: 0 }}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  <div style={{ fontSize: 12.2, color: '#475569', background: '#f0fdfa', border: '1px solid #99f6e4', borderRadius: 10, padding: '9px 12px', lineHeight: 1.6 }}>
                    🏷️{' '}
                    {matchedReturning ? (
                      <>
                        <strong>សមណសិស្សចាស់ (ID: {matchedReturning.studentId || 'ដើម'})៖</strong> ព័ត៌មាននឹងធ្វើបច្ចុប្បន្នភាពចូលប្រព័ន្ធសាលាដោយស្វ័យប្រវត្តិ និង<strong>មិនស្ទួនឈ្មោះទេ</strong>។
                      </>
                    ) : (
                      <>
                        <strong>ID សម្គាល់ផ្លូវការ៖</strong> សិស្សថ្មីនឹងរត់ចូលបញ្ជី <strong>«រងចាំ Test»</strong> ហើយទទួលបានលេខ ID បន្តស្វ័យប្រវត្តិក្រោយពេលប្រឡងជាប់ចូលរៀនផ្លូវការ។
                      </>
                    )}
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
                        : matchedReturning
                          ? 'បញ្ជាក់បន្តការសិក្សា (សិស្សចាស់)'
                          : 'បញ្ជូនពាក្យសុំចូលរៀន'}
                    </span>
                  </button>
                </div>
              </>
            )}
          </form>
        )}
      </main>

      {/* Hidden inputs for Camera & File Upload (shared across New & Returning modes) */}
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

      {/* Desktop Live Webcam 4x6 Capture Modal */}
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
          <div style={{ width: '100%', maxWidth: 380, background: '#ffffff', borderRadius: 18, padding: 16, display: 'flex', flexDirection: 'column', gap: 12, boxShadow: '0 20px 50px rgba(0,0,0,0.35)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ fontWeight: 800, fontSize: 15, color: '#0f172a' }}>ថតរូបថត ៤×៦ សមណសិស្ស</div>
              <button type="button" onClick={stopWebcam} style={{ width: 32, height: 32, borderRadius: 8, border: 'none', background: '#f1f5f9', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <X size={18} />
              </button>
            </div>
            <div style={{ position: 'relative', width: '100%', aspectRatio: '78 / 96', background: '#0f172a', borderRadius: 12, overflow: 'hidden' }}>
              <video ref={videoRef} autoPlay playsInline muted style={{ width: '100%', height: '100%', objectFit: 'cover', transform: 'scaleX(-1)' }} />
              <div style={{ position: 'absolute', inset: 14, border: '2px dashed rgba(255,255,255,0.65)', borderRadius: 10, pointerEvents: 'none' }} />
            </div>
            {webcamError && <div style={{ fontSize: 12.5, color: '#dc2626', fontWeight: 700 }}>{webcamError}</div>}
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" onClick={stopWebcam} style={{ flex: 1, height: 42, borderRadius: 11, border: '1.5px solid #cbd5e1', background: '#ffffff', fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}>
                បោះបង់
              </button>
              <button type="button" disabled={photoBusy} onClick={handleSnapWebcam} style={{ flex: 1.6, height: 42, borderRadius: 11, border: 'none', background: 'linear-gradient(135deg, #0f766e 0%, #0d9488 100%)', color: '#ffffff', fontWeight: 800, fontFamily: 'inherit', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, cursor: 'pointer' }}>
                <Camera size={16} /> {photoBusy ? 'កំពុង Upload...' : 'ថតរូបឥឡូវ'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
