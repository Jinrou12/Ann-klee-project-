import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Camera,
  Upload,
  CheckCircle2,
  Lock,
  AlertCircle,
  User,
  MapPin,
  GraduationCap,
  Phone,
  Send,
  RefreshCw,
  Trash2,
  X,
  FileText,
  Edit3,
  Briefcase
} from 'lucide-react';
import A4SheetScaler from './A4SheetScaler';
import AdminBlueprintSheet from './AdminBlueprintSheet';
import PublicFormValidationPopup, { scrollAndFocusPublicField } from './PublicFormValidationPopup';
import MobileCustomSelect from './mobile/MobileCustomSelect';
import {
  TEACHER_ROLE_OPTIONS,
  buildTeacherApplicationBlueprint,
  buildTeacherCvBlueprint,
  buildTeacherContractBlueprint
} from '../utils/adminDocBlueprint';
import {
  fetchTeacherApplyConfig,
  submitOnlineTeacherApplication,
  formatDobAndAgeFromParts,
  composeKhmerAddress,
  DEFAULT_WORK_UNIT
} from '../utils/teacherOnlineIntake';
import {
  uploadPortrait4x6ToStorage,
  captureAndUploadPortrait4x6,
  deletePhotoFromStorageByUrl
} from '../utils/photoStorageService';
import { KHMER_SOLAR_MONTHS, getLiveTodayKhmerDates } from '../utils/khmerCalendar';
import { toKhmerDigits } from '../utils/khmerNumerals';

const GENDER_OPTIONS = ['បព្វជិត', 'ប្រុស', 'ស្រី'];
const STAFF_STATUS_OPTIONS = ['ថ្មី', 'ចាស់'];
const EDU_QUICK_CHIPS = [
  'ពុទ្ធិកមធ្យមសិក្សា',
  'មធ្យមសិក្សាទុតិយភូមិ',
  'បរិញ្ញាបត្រ',
  'បរិញ្ញាបត្រជាន់ខ្ពស់'
];

const DAYS_LIST = Array.from({ length: 31 }, (_, i) => i + 1);
const CURRENT_YEAR = new Date().getFullYear();
const BIRTH_YEARS_LIST = Array.from({ length: 58 }, (_, i) => CURRENT_YEAR - 16 - i);

function isTouchMobileDevice() {
  if (typeof navigator === 'undefined') return false;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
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

function SectionTitle({ icon: Icon, number, title }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 9, paddingBottom: 10, borderBottom: '1px dashed #e2e8f0' }}>
      <div
        style={{
          width: 30,
          height: 30,
          borderRadius: 9,
          background: 'linear-gradient(135deg, #e11d48 0%, #be123c 100%)',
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

export default function PublicTeacherApplyPage({ year = '2026', prefillCode = '' }) {
  const yearKh = toKhmerDigits(year);
  const [config, setConfig] = useState(null);
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [pinInput, setPinInput] = useState(prefillCode || '');
  const [pinUnlocked, setPinUnlocked] = useState(false);
  const [pinError, setPinError] = useState('');

  // Form State
  const [roleType, setRoleType] = useState('');
  const [nameKh, setNameKh] = useState('');
  const [nameLatin, setNameLatin] = useState('');
  const [gender, setGender] = useState('');
  const [dobDay, setDobDay] = useState('');
  const [dobMonth, setDobMonth] = useState('');
  const [dobYear, setDobYear] = useState('');
  const [ageManual, setAgeManual] = useState('');
  const [nationality, setNationality] = useState('ខ្មែរ');

  const [birthVillage, setBirthVillage] = useState('');
  const [birthCommune, setBirthCommune] = useState('');
  const [birthDistrict, setBirthDistrict] = useState('');
  const [birthProvince, setBirthProvince] = useState('កំពង់ចាម');

  const [education, setEducation] = useState('');
  const [idCardNo, setIdCardNo] = useState('');
  const [staffStatus, setStaffStatus] = useState('ថ្មី');

  const [sameAsBirth, setSameAsBirth] = useState(false);
  const [curVillage, setCurVillage] = useState('');
  const [curCommune, setCurCommune] = useState('');
  const [curDistrict, setCurDistrict] = useState('');
  const [curProvince, setCurProvince] = useState('កំពង់ចាម');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');

  // 4x6 Portrait Photo State
  const [photoDataUrl, setPhotoDataUrl] = useState('');
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [photoPickerOpen, setPhotoPickerOpen] = useState(false);
  const [webcamOpen, setWebcamOpen] = useState(false);
  const [webcamError, setWebcamError] = useState('');
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const uploadInputRef = useRef(null);
  const cameraInputRef = useRef(null);

  // Submission & Edit-Again State
  const [errors, setErrors] = useState({});
  const [validationPopupItems, setValidationPopupItems] = useState([]);
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedResult, setSubmittedResult] = useState(null);
  const [editingMeta, setEditingMeta] = useState(null); // { submissionId, recordId, submittedAt }
  const [previewPart, setPreviewPart] = useState('request'); // 'request' | 'cv' | 'contract'

  const [liveDates] = useState(() => getLiveTodayKhmerDates(new Date(), { useKhmerNumerals: true }));

  useEffect(() => {
    document.title = `ពាក្យសុំបម្រើការងារគ្រូ ${yearKh} — ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង`;
  }, [yearKh]);

  useEffect(() => {
    let alive = true;
    fetchTeacherApplyConfig(year)
      .then((cfg) => {
        if (!alive) return;
        setConfig(cfg);
        if (!cfg.pinCode || (prefillCode && prefillCode === cfg.pinCode)) {
          setPinUnlocked(true);
        }
      })
      .finally(() => {
        if (alive) setLoadingConfig(false);
      });
    return () => {
      alive = false;
    };
  }, [year, prefillCode]);

  // Cleanup webcam stream on unmount or close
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

  const computedDobAge = useMemo(
    () => formatDobAndAgeFromParts(dobDay, dobMonth, dobYear),
    [dobDay, dobMonth, dobYear]
  );
  const effectiveAge = ageManual.trim() || computedDobAge.age;

  const effectiveCurrentAddress = useMemo(() => {
    if (sameAsBirth) {
      return composeKhmerAddress({
        village: birthVillage,
        commune: birthCommune,
        district: birthDistrict,
        province: birthProvince
      });
    }
    return composeKhmerAddress({
      village: curVillage,
      commune: curCommune,
      district: curDistrict,
      province: curProvince
    });
  }, [sameAsBirth, birthVillage, birthCommune, birthDistrict, birthProvince, curVillage, curCommune, curDistrict, curProvince]);

  const handlePhotoFileSelected = async (file) => {
    if (!file) return;
    setPhotoBusy(true);
    setPhotoError('');
    try {
      const oldUrl = photoDataUrl;
      const { publicUrl } = await uploadPortrait4x6ToStorage(file, {
        category: 'teachers',
        entityHint: nameLatin || 'teacher'
      });
      setPhotoDataUrl(publicUrl);
      if (oldUrl && oldUrl !== publicUrl) {
        deletePhotoFromStorageByUrl(oldUrl).catch(() => {});
      }
    } catch (err) {
      setPhotoError(err?.message || '⚠️ មិនអាចផ្ទុករូបភាពទៅ Cloud បានទេ សូមសាកម្ដងទៀត!');
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleOpenCamera = async () => {
    setPhotoError('');
    // On mobile phones, native capture="user" gives best HDR camera + autofocus + zero permission drama
    if (isTouchMobileDevice()) {
      cameraInputRef.current?.click();
      return;
    }
    // On PC/Laptop, try live webcam modal with 4x6 portrait guide; fallback to file picker if unavailable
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
      const oldUrl = photoDataUrl;
      const { publicUrl } = await captureAndUploadPortrait4x6(videoRef.current, {
        category: 'teachers',
        entityHint: nameLatin || 'teacher'
      });
      setPhotoDataUrl(publicUrl);
      if (oldUrl && oldUrl !== publicUrl) {
        deletePhotoFromStorageByUrl(oldUrl).catch(() => {});
      }
      stopWebcam();
    } catch (err) {
      const msg = err?.message || '⚠️ មិនអាចថត និងផ្ទុករូបភាពបានទេ សូមសាកម្ដងទៀត!';
      setWebcamError(msg);
      setPhotoError(msg);
    } finally {
      setPhotoBusy(false);
    }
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

  const validateForm = () => {
    const nextErr = {};
    const missing = [];
    if (!roleType.trim()) {
      nextErr.roleType = 'សូមជ្រើសរើស ឬវាយមុខតំណែងស្នើបម្រើការងារ';
      missing.push({ key: 'roleType', label: 'មុខតំណែងស្នើបម្រើការងារ', message: nextErr.roleType });
    }
    if (!nameKh.trim()) {
      nextErr.nameKh = 'សូមបញ្ចូលគោត្តនាម-នាមជាភាសាខ្មែរ';
      missing.push({ key: 'nameKh', label: 'គោត្តនាម និងនាម (ខ្មែរ)', message: nextErr.nameKh });
    }
    if (!gender) {
      nextErr.gender = 'សូមជ្រើសរើសភេទ';
      missing.push({ key: 'gender', label: 'ភេទ', message: nextErr.gender });
    }
    if (!computedDobAge.dob) {
      nextErr.dob = 'សូមជ្រើសរើសថ្ងៃ ខែ ឆ្នាំកំណើតឱ្យគ្រប់';
      missing.push({ key: 'dob', label: 'ថ្ងៃ ខែ ឆ្នាំកំណើត', message: nextErr.dob });
    }
    if (!education.trim()) {
      nextErr.education = 'សូមបញ្ចូលកម្រិតវប្បធម៌';
      missing.push({ key: 'education', label: 'កម្រិតវប្បធម៌', message: nextErr.education });
    }
    if (!phone.trim()) {
      nextErr.phone = 'សូមបញ្ចូលលេខទូរស័ព្ទទំនាក់ទំនង';
      missing.push({ key: 'phone', label: 'លេខទូរស័ព្ទទំនាក់ទំនង', message: nextErr.phone });
    }
    setErrors(nextErr);
    return missing;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    const missingItems = validateForm();
    if (missingItems.length > 0) {
      setSubmitError('សូមបំពេញប្រឡោះដែលមានសញ្ញា * ឱ្យគ្រប់ជាមុនសិន!');
      setValidationPopupItems(missingItems);
      return;
    }

    const isEditingExisting = Boolean(editingMeta?.submissionId);

    // Prevent accidental rapid double-submit of identical name + phone within 30s (only for fresh submissions)
    const sigKey = `${nameKh.trim()}|${phone.trim()}|${year}`;
    if (!isEditingExisting) {
      try {
        const lastRaw = sessionStorage.getItem('ann_klee_last_teacher_submit');
        if (lastRaw) {
          const last = JSON.parse(lastRaw);
          if (last.sig === sigKey && Date.now() - last.at < 30000) {
            setSubmitError('ព័ត៌មាននេះទើបតែបានបញ្ជូនរួចហើយ! សូមរង់ចាំបន្តិចបើចង់ផ្ញើម្ដងទៀត។');
            return;
          }
        }
      } catch {
        // ignore sessionStorage errors
      }
    }

    setSubmitting(true);
    try {
      // Double-check open status right before sending
      const latestCfg = await fetchTeacherApplyConfig(year);
      if (latestCfg && latestCfg.isOpen === false) {
        setConfig(latestCfg);
        setSubmitError('សុំទោស! ប្រព័ន្ធទទួលពាក្យត្រូវបានបិទបណ្ដោះអាសន្នហើយ។');
        setSubmitting(false);
        return;
      }

      const result = await submitOnlineTeacherApplication(
        {
          roleType: roleType.trim(),
          nameKh: nameKh.trim(),
          nameLatin: nameLatin.trim().toUpperCase(),
          gender,
          age: effectiveAge,
          nationality: nationality.trim() || 'ខ្មែរ',
          dob: computedDobAge.dob,
          birthVillage: birthVillage.trim(),
          birthCommune: birthCommune.trim(),
          birthDistrict: birthDistrict.trim(),
          birthProvince: birthProvince.trim(),
          currentAddress: effectiveCurrentAddress,
          education: education.trim(),
          idCardNo: idCardNo.trim(),
          phone: phone.trim(),
          email: email.trim(),
          staffStatus,
          workUnit: DEFAULT_WORK_UNIT,
          photoDataUrl,
          ...(editingMeta?.submittedAt ? { submittedAt: editingMeta.submittedAt } : {})
        },
        {
          year,
          existingSubmissionId: editingMeta?.submissionId || '',
          existingRecordId: editingMeta?.recordId || ''
        }
      );

      try {
        sessionStorage.setItem('ann_klee_last_teacher_submit', JSON.stringify({ sig: sigKey, at: Date.now() }));
      } catch {
        // ignore
      }

      setEditingMeta({
        submissionId: result.submissionId,
        recordId: result.record?.id || '',
        submittedAt: result.record?.submittedAt || ''
      });
      setSubmittedResult(result);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setSubmitError(err?.message || 'មិនអាចបញ្ជូនព័ត៌មានបានទេ សូមពិនិត្យអ៊ីនធឺណិត រួចសាកម្ដងទៀត!');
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
    setSubmitError('');
    setErrors({});
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleResetForAnother = () => {
    setSubmittedResult(null);
    setEditingMeta(null);
    setPreviewPart('request');
    setRoleType('');
    setNameKh('');
    setNameLatin('');
    setGender('');
    setDobDay('');
    setDobMonth('');
    setDobYear('');
    setAgeManual('');
    setBirthVillage('');
    setBirthCommune('');
    setBirthDistrict('');
    setBirthProvince('កំពង់ចាម');
    setEducation('');
    setIdCardNo('');
    setStaffStatus('ថ្មី');
    setSameAsBirth(false);
    setCurVillage('');
    setCurCommune('');
    setCurDistrict('');
    setCurProvince('កំពង់ចាម');
    setPhone('');
    setEmail('');
    setPhotoDataUrl('');
    setErrors({});
    setSubmitError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const submittedBlueprint = useMemo(() => {
    if (!submittedResult?.record) return null;
    const opts = { activeYear: year, useKhmerNumerals: true };
    if (previewPart === 'cv') return buildTeacherCvBlueprint(submittedResult.record, opts);
    if (previewPart === 'contract') return buildTeacherContractBlueprint(submittedResult.record, opts);
    return buildTeacherApplicationBlueprint(submittedResult.record, opts);
  }, [submittedResult, previewPart, year]);

  return (
    <div
      className="teacher-public-apply-root"
      style={{
        minHeight: '100dvh',
        background: 'linear-gradient(180deg, #fff7ed 0%, #f8fafc 32%, #f1f5f9 100%)',
        fontFamily: "'Kantumruy Pro', 'Khmer OS Siemreap', sans-serif",
        color: '#0f172a',
        paddingBottom: 42
      }}
    >
      {/* Top School Banner */}
      <header
        style={{
          background: 'linear-gradient(135deg, #9f1239 0%, #be123c 55%, #b45309 100%)',
          color: '#ffffff',
          padding: '22px 16px 26px',
          textAlign: 'center',
          boxShadow: '0 6px 20px rgba(159, 18, 57, 0.22)'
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
            ពាក្យសុំបម្រើការងារ ឆ្នាំ{yearKh}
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
            <FileText size={13.5} />
            <span>បំពេញម្ដង = ចេញទាំង ៣ ក្រដាស (ពាក្យសុំ • CV • កិច្ចសន្យា)</span>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <style>{`@keyframes agyPublicSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
      <main style={{ maxWidth: submittedResult ? 860 : 620, margin: '-14px auto 0', padding: '0 14px' }}>
        {loadingConfig ? (
          <div style={{ ...sectionCardStyle, alignItems: 'center', padding: '42px 20px', textAlign: 'center' }}>
            <RefreshCw size={28} color="#be123c" style={{ animation: 'agyPublicSpin 1s linear infinite' }} />
            <div style={{ fontSize: 14.5, fontWeight: 700, color: '#475569' }}>កំពុងបើកទម្រង់បំពេញព័ត៌មាន...</div>
          </div>
        ) : config && config.isOpen === false ? (
          <div style={{ ...sectionCardStyle, alignItems: 'center', padding: '38px 20px', textAlign: 'center' }}>
            <div
              style={{
                width: 58,
                height: 58,
                borderRadius: '50%',
                background: '#fee2e2',
                color: '#dc2626',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <Lock size={28} />
            </div>
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#0f172a' }}>
              ប្រព័ន្ធទទួលពាក្យត្រូវបានបិទបណ្ដោះអាសន្ន
            </h2>
            <p style={{ margin: 0, fontSize: 14, color: '#475569', lineHeight: 1.7 }}>
              សូមអភ័យទោស! តំណភ្ជាប់បំពេញពាក្យសុំបម្រើការងារសម្រាប់ឆ្នាំ {yearKh} មិនទាន់បើក ឬត្រូវបានបិទបញ្ចប់ហើយ។ សូមទំនាក់ទំនងការិយាល័យសាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង។
            </p>
          </div>
        ) : !pinUnlocked && config?.pinCode ? (
          <form onSubmit={handleUnlockPin} style={{ ...sectionCardStyle, padding: '26px 20px', textAlign: 'center' }}>
            <div
              style={{
                width: 52,
                height: 52,
                borderRadius: '50%',
                background: '#fef3c7',
                color: '#b45309',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto'
              }}
            >
              <Lock size={24} />
            </div>
            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: '#0f172a' }}>
              សូមបញ្ចូលកូដសម្ងាត់ពីសាលា
            </h2>
            <p style={{ margin: 0, fontSize: 13.5, color: '#64748b' }}>
              វាយលេខកូដខ្លីដែលសាលាបានផ្ញើឱ្យជាមួយ Link ដើម្បីចាប់ផ្ដើមបំពេញពាក្យ
            </p>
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
            {pinError && (
              <div style={{ fontSize: 13, color: '#dc2626', fontWeight: 700 }}>{pinError}</div>
            )}
            <button
              type="submit"
              style={{
                height: 46,
                borderRadius: 12,
                border: 'none',
                background: 'linear-gradient(135deg, #e11d48 0%, #be123c 100%)',
                color: '#ffffff',
                fontSize: 15,
                fontWeight: 800,
                fontFamily: 'inherit',
                cursor: 'pointer'
              }}
            >
              បើកទម្រង់បំពេញពាក្យ
            </button>
          </form>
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
                      {submittedResult.isUpdate ? 'បានកែសម្រួល និងរក្សាទុកពាក្យរួចរាល់!' : 'បានបញ្ជូនពាក្យសុំដោយជោគជ័យ!'}
                    </h2>
                    <div style={{ fontSize: 12.6, color: '#475569', marginTop: 2 }}>
                      សូមពិនិត្យក្រដាសទាំង ៣ ខាងក្រោម — បើឃើញខុស អាចចុច «កែព័ត៌មានម្ដងទៀត» បានភ្លាម។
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
                    onClick={handleResetForAnother}
                    style={{
                      height: 40,
                      padding: '0 14px',
                      borderRadius: 11,
                      border: '1.5px solid #cbd5e1',
                      background: '#ffffff',
                      color: '#1e293b',
                      fontSize: 13,
                      fontWeight: 700,
                      fontFamily: 'inherit',
                      cursor: 'pointer'
                    }}
                  >
                    + បំពេញពាក្យថ្មី
                  </button>
                </div>
              </div>

              {/* 3-Paper Switcher */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7, flexWrap: 'wrap', paddingTop: 10, borderTop: '1px dashed #e2e8f0' }}>
                {[
                  { id: 'request', label: '១. ពាក្យសុំបម្រើការងារ' },
                  { id: 'cv', label: '២. ប្រវត្តិរូបសង្ខេប (CV)' },
                  { id: 'contract', label: '៣. កិច្ចសន្យាបម្រើការងារ' }
                ].map((tab) => {
                  const active = previewPart === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setPreviewPart(tab.id)}
                      style={{
                        padding: '7px 13px',
                        borderRadius: 10,
                        border: `1.5px solid ${active ? '#be123c' : '#cbd5e1'}`,
                        background: active ? 'linear-gradient(135deg, #e11d48 0%, #be123c 100%)' : '#f8fafc',
                        color: active ? '#ffffff' : '#1e293b',
                        fontSize: 12.6,
                        fontWeight: 800,
                        fontFamily: 'inherit',
                        cursor: 'pointer'
                      }}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Official A4 Sheet Preview (1:1 PC & Mobile Scaled) */}
            <div style={{ background: '#e2e8f0', borderRadius: 16, padding: '14px 8px', border: '1px solid #cbd5e1' }}>
              <A4SheetScaler orientation="portrait">
                <AdminBlueprintSheet
                  id={`public-teacher-apply-a4-${previewPart}`}
                  blueprint={submittedBlueprint}
                  highlightExternalAttachments
                />
              </A4SheetScaler>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {editingMeta?.submissionId && (
              <div
                style={{
                  background: '#fffbeb',
                  border: '1.5px solid #f59e0b',
                  color: '#92400e',
                  borderRadius: 13,
                  padding: '11px 14px',
                  fontSize: 13.2,
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 9
                }}
              >
                <Edit3 size={17} style={{ flexShrink: 0 }} />
                <span>កំពុងកែសម្រួលពាក្យដែលបានដាក់ — ពេលចុចរក្សាទុក ប្រព័ន្ធនឹង Update លើក្រដាសដដែល (មិនស្ទួនឈ្មោះ)។</span>
              </div>
            )}
            {submitError && (
              <div
                style={{
                  background: '#fef2f2',
                  border: '1.5px solid #fca5a5',
                  color: '#b91c1c',
                  borderRadius: 13,
                  padding: '12px 14px',
                  fontSize: 13.5,
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 9
                }}
              >
                <AlertCircle size={18} style={{ flexShrink: 0 }} />
                <span>{submitError}</span>
              </div>
            )}

            {/* Photo 4x6 (Embedded Click Picker) + Khmer/Latin Name Card */}
            <div style={sectionCardStyle}>
              <SectionTitle icon={Camera} number="១" title="រូបថត ៤×៦ និងគោត្តនាម-នាម" />
              <div style={{ display: 'flex', alignItems: 'stretch', gap: 13 }}>
                <button
                  type="button"
                  disabled={photoBusy}
                  onClick={() => setPhotoPickerOpen(true)}
                  title="ចុចដើម្បីថតរូបភ្លាម ឬជ្រើសរូប (Upload)"
                  style={{
                    width: 102,
                    minHeight: 132,
                    padding: 0,
                    borderRadius: 11,
                    border: photoDataUrl ? '2px solid #be123c' : '2px dashed #94a3b8',
                    background: '#f8fafc',
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    position: 'relative',
                    cursor: photoBusy ? 'wait' : 'pointer',
                    fontFamily: 'inherit'
                  }}
                >
                  {photoBusy ? (
                    <RefreshCw size={22} color="#be123c" />
                  ) : photoDataUrl ? (
                    <>
                      <img
                        src={photoDataUrl}
                        alt="រូបថត ៤×៦"
                        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                      />
                      <span
                        style={{
                          position: 'absolute',
                          left: 0,
                          right: 0,
                          bottom: 0,
                          padding: '3px 4px',
                          background: 'rgba(15, 23, 42, 0.68)',
                          color: '#ffffff',
                          fontSize: 10.5,
                          fontWeight: 800,
                          textAlign: 'center'
                        }}
                      >
                        ប្ដូររូប ៤×៦
                      </span>
                    </>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, padding: '8px 6px' }}>
                      <div style={{ width: 34, height: 34, borderRadius: 10, background: '#ffe4e6', color: '#be123c', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Camera size={18} />
                      </div>
                      <span style={{ fontSize: 12, fontWeight: 800, color: '#334155' }}>រូបថត ៤×៦</span>
                      <span style={{ fontSize: 10.2, fontWeight: 700, color: '#64748b' }}>ចុចថត / Upload</span>
                    </div>
                  )}
                </button>

                <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 9 }}>
                  <div data-field-key="nameKh">
                    <label style={fieldLabelStyle}>
                      គោត្តនាម និងនាម (ខ្មែរ) <span style={{ color: '#dc2626' }}>*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="ឧ. សុខ ដារ៉ា"
                      value={nameKh}
                      onChange={(e) => {
                        setNameKh(e.target.value);
                        if (errors.nameKh) setErrors((p) => ({ ...p, nameKh: '' }));
                      }}
                      style={fieldInputStyle(Boolean(errors.nameKh))}
                    />
                    {errors.nameKh && <div style={{ fontSize: 12, color: '#dc2626', marginTop: 4 }}>{errors.nameKh}</div>}
                  </div>

                  <div>
                    <label style={fieldLabelStyle}>អក្សរពុម្ពឡាតាំង (អង់គ្លេស)</label>
                    <input
                      type="text"
                      placeholder="ឧ. SOK DARA"
                      value={nameLatin}
                      onChange={(e) => setNameLatin(e.target.value.toUpperCase())}
                      style={fieldInputStyle(false)}
                    />
                  </div>
                </div>
              </div>

              {/* Hidden file inputs */}
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="user"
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
              {photoError && (
                <div
                  role="alert"
                  style={{
                    fontSize: 12.6,
                    color: '#b91c1c',
                    fontWeight: 700,
                    background: '#fef2f2',
                    border: '1.5px solid #f87171',
                    borderRadius: 10,
                    padding: '8px 10px',
                    lineHeight: 1.5
                  }}
                >
                  {photoError}
                </div>
              )}
            </div>

            {/* Section 2: Personal Info & Role */}
            <div style={sectionCardStyle}>
              <SectionTitle icon={User} number="២" title="មុខតំណែង និងព័ត៌មានផ្ទាល់ខ្លួន" />

              <div data-field-key="roleType">
                <label style={fieldLabelStyle}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <Briefcase size={14} color="#be123c" /> សុំបម្រើការងារជា (មុខតំណែង) <span style={{ color: '#dc2626' }}>*</span>
                  </span>
                </label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, marginBottom: 8 }}>
                  {TEACHER_ROLE_OPTIONS.map((opt) => {
                    const active = roleType === opt.fullLabel;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setRoleType(opt.fullLabel);
                          if (errors.roleType) setErrors((p) => ({ ...p, roleType: '' }));
                        }}
                        style={{
                          padding: '8px 13px',
                          borderRadius: 999,
                          border: `1.5px solid ${active ? '#be123c' : errors.roleType ? '#fca5a5' : '#cbd5e1'}`,
                          background: active ? 'linear-gradient(135deg, #e11d48 0%, #be123c 100%)' : '#f8fafc',
                          color: active ? '#ffffff' : '#1e293b',
                          fontSize: 13.2,
                          fontWeight: 800,
                          fontFamily: 'inherit',
                          cursor: 'pointer'
                        }}
                      >
                        {opt.shortLabel}
                      </button>
                    );
                  })}
                </div>
                <input
                  type="text"
                  placeholder="ជ្រើសជម្រើសខាងលើ ឬវាយមុខតំណែងផ្ទាល់..."
                  value={roleType}
                  onChange={(e) => {
                    setRoleType(e.target.value);
                    if (errors.roleType) setErrors((p) => ({ ...p, roleType: '' }));
                  }}
                  style={fieldInputStyle(Boolean(errors.roleType))}
                />
                {errors.roleType && <div style={{ fontSize: 12, color: '#dc2626', marginTop: 4 }}>{errors.roleType}</div>}
              </div>

              <div data-field-key="gender">
                <label style={fieldLabelStyle}>
                  ភេទ <span style={{ color: '#dc2626' }}>*</span>
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                  {GENDER_OPTIONS.map((opt) => {
                    const active = gender === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => {
                          setGender(opt);
                          if (errors.gender) setErrors((p) => ({ ...p, gender: '' }));
                        }}
                        style={{
                          height: 44,
                          borderRadius: 11,
                          border: `1.5px solid ${active ? '#be123c' : errors.gender ? '#fca5a5' : '#cbd5e1'}`,
                          background: active ? 'linear-gradient(135deg, #e11d48 0%, #be123c 100%)' : '#f8fafc',
                          color: active ? '#ffffff' : '#1e293b',
                          fontSize: 14.5,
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
                {errors.gender && <div style={{ fontSize: 12, color: '#dc2626', marginTop: 4 }}>{errors.gender}</div>}
              </div>

              <div data-field-key="dob">
                <label style={fieldLabelStyle}>
                  ថ្ងៃ ខែ ឆ្នាំកំណើត <span style={{ color: '#dc2626' }}>*</span>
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
                    {BIRTH_YEARS_LIST.map((y) => (
                      <option key={y} value={String(y)}>
                        {toKhmerDigits(y)}
                      </option>
                    ))}
                  </MobileCustomSelect>
                </div>
                {errors.dob && <div style={{ fontSize: 12, color: '#dc2626', marginTop: 4 }}>{errors.dob}</div>}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label style={fieldLabelStyle}>អាយុ (គណនាស្វ័យប្រវត្តិ)</label>
                  <input
                    type="text"
                    placeholder="ឧ. ២៥"
                    value={ageManual || computedDobAge.age}
                    onChange={(e) => setAgeManual(e.target.value)}
                    style={fieldInputStyle(false)}
                  />
                </div>
                <div>
                  <label style={fieldLabelStyle}>សញ្ជាតិ</label>
                  <input
                    type="text"
                    value={nationality}
                    onChange={(e) => setNationality(e.target.value)}
                    style={fieldInputStyle(false)}
                  />
                </div>
              </div>
            </div>

            {/* Section 3: Birth Place & Education */}
            <div style={sectionCardStyle}>
              <SectionTitle icon={GraduationCap} number="៣" title="ទីកន្លែងកំណើត និងកម្រិតវប្បធម៌" />

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label style={fieldLabelStyle}>ភូមិកំណើត</label>
                  <input
                    type="text"
                    placeholder="ឈ្មោះភូមិ"
                    value={birthVillage}
                    onChange={(e) => setBirthVillage(e.target.value)}
                    style={fieldInputStyle(false)}
                  />
                </div>
                <div>
                  <label style={fieldLabelStyle}>ឃុំ / សង្កាត់កំណើត</label>
                  <input
                    type="text"
                    placeholder="ឈ្មោះឃុំ/សង្កាត់"
                    value={birthCommune}
                    onChange={(e) => setBirthCommune(e.target.value)}
                    style={fieldInputStyle(false)}
                  />
                </div>
                <div>
                  <label style={fieldLabelStyle}>ស្រុក / ក្រុងកំណើត</label>
                  <input
                    type="text"
                    placeholder="ឈ្មោះស្រុក/ក្រុង"
                    value={birthDistrict}
                    onChange={(e) => setBirthDistrict(e.target.value)}
                    style={fieldInputStyle(false)}
                  />
                </div>
                <div>
                  <label style={fieldLabelStyle}>ខេត្ត / រាជធានីកំណើត</label>
                  <input
                    type="text"
                    placeholder="ឧ. កំពង់ចាម"
                    value={birthProvince}
                    onChange={(e) => setBirthProvince(e.target.value)}
                    style={fieldInputStyle(false)}
                  />
                </div>
              </div>

              <div data-field-key="education">
                <label style={fieldLabelStyle}>
                  កម្រិតវប្បធម៌ <span style={{ color: '#dc2626' }}>*</span>
                </label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                  {EDU_QUICK_CHIPS.map((chip) => {
                    const active = education === chip;
                    return (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => {
                          setEducation(chip);
                          if (errors.education) setErrors((p) => ({ ...p, education: '' }));
                        }}
                        style={{
                          padding: '6px 11px',
                          borderRadius: 999,
                          border: `1.5px solid ${active ? '#be123c' : '#cbd5e1'}`,
                          background: active ? '#fff1f2' : '#f8fafc',
                          color: active ? '#be123c' : '#334155',
                          fontSize: 12.5,
                          fontWeight: 700,
                          fontFamily: 'inherit',
                          cursor: 'pointer'
                        }}
                      >
                        {chip}
                      </button>
                    );
                  })}
                </div>
                <input
                  type="text"
                  placeholder="ឬវាយកម្រិតវប្បធម៌ផ្សេងទៀត..."
                  value={education}
                  onChange={(e) => {
                    setEducation(e.target.value);
                    if (errors.education) setErrors((p) => ({ ...p, education: '' }));
                  }}
                  style={fieldInputStyle(Boolean(errors.education))}
                />
                {errors.education && <div style={{ fontSize: 12, color: '#dc2626', marginTop: 4 }}>{errors.education}</div>}
              </div>

              <div>
                <label style={fieldLabelStyle}>លេខអត្តសញ្ញាណប័ណ្ណ ឬឆាយា</label>
                <input
                  type="text"
                  placeholder="វាយលេខអត្តសញ្ញាណប័ណ្ណ ឬឆាយា"
                  value={idCardNo}
                  onChange={(e) => setIdCardNo(e.target.value)}
                  style={fieldInputStyle(false)}
                />
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 10
                }}
              >
                <label style={{ ...fieldLabelStyle, marginBottom: 0 }}>ស្ថានភាពបុគ្គលិក / គ្រូ</label>
                <div
                  role="group"
                  aria-label="ស្ថានភាពបុគ្គលិក ឬគ្រូ"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    padding: 3,
                    borderRadius: 999,
                    background: '#f1f5f9',
                    border: '1px solid #cbd5e1'
                  }}
                >
                  {STAFF_STATUS_OPTIONS.map((st) => {
                    const active = staffStatus === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setStaffStatus(st)}
                        style={{
                          height: 32,
                          minWidth: 66,
                          padding: '0 16px',
                          borderRadius: 999,
                          border: 'none',
                          background: active ? 'linear-gradient(135deg, #e11d48 0%, #be123c 100%)' : 'transparent',
                          color: active ? '#ffffff' : '#334155',
                          fontSize: 13.5,
                          fontWeight: 800,
                          fontFamily: 'inherit',
                          cursor: 'pointer',
                          boxShadow: active ? '0 2px 6px rgba(190, 18, 60, 0.25)' : 'none',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        {st}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Section 4: Current Address & Contact */}
            <div style={sectionCardStyle}>
              <SectionTitle icon={MapPin} number="៤" title="អាសយដ្ឋានបច្ចុប្បន្ន និងទំនាក់ទំនង" />

              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 9,
                  padding: '10px 12px',
                  borderRadius: 11,
                  background: sameAsBirth ? '#fff1f2' : '#f8fafc',
                  border: `1.5px solid ${sameAsBirth ? '#fda4af' : '#e2e8f0'}`,
                  cursor: 'pointer',
                  fontSize: 13.8,
                  fontWeight: 700,
                  color: '#1e293b'
                }}
              >
                <input
                  type="checkbox"
                  checked={sameAsBirth}
                  onChange={(e) => setSameAsBirth(e.target.checked)}
                  style={{ width: 18, height: 18, accentColor: '#be123c' }}
                />
                <span>អាសយដ្ឋានបច្ចុប្បន្នដូចទីកន្លែងកំណើត</span>
              </label>

              {!sameAsBirth && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <label style={fieldLabelStyle}>ភូមិបច្ចុប្បន្ន</label>
                    <input
                      type="text"
                      placeholder="ឈ្មោះភូមិ"
                      value={curVillage}
                      onChange={(e) => setCurVillage(e.target.value)}
                      style={fieldInputStyle(false)}
                    />
                  </div>
                  <div>
                    <label style={fieldLabelStyle}>ឃុំ / សង្កាត់បច្ចុប្បន្ន</label>
                    <input
                      type="text"
                      placeholder="ឈ្មោះឃុំ/សង្កាត់"
                      value={curCommune}
                      onChange={(e) => setCurCommune(e.target.value)}
                      style={fieldInputStyle(false)}
                    />
                  </div>
                  <div>
                    <label style={fieldLabelStyle}>ស្រុក / ក្រុងបច្ចុប្បន្ន</label>
                    <input
                      type="text"
                      placeholder="ឈ្មោះស្រុក/ក្រុង"
                      value={curDistrict}
                      onChange={(e) => setCurDistrict(e.target.value)}
                      style={fieldInputStyle(false)}
                    />
                  </div>
                  <div>
                    <label style={fieldLabelStyle}>ខេត្ត / រាជធានីបច្ចុប្បន្ន</label>
                    <input
                      type="text"
                      placeholder="ឧ. កំពង់ចាម"
                      value={curProvince}
                      onChange={(e) => setCurProvince(e.target.value)}
                      style={fieldInputStyle(false)}
                    />
                  </div>
                </div>
              )}

              {effectiveCurrentAddress && (
                <div style={{ fontSize: 12.8, color: '#475569', background: '#f8fafc', padding: '8px 11px', borderRadius: 9, border: '1px solid #e2e8f0' }}>
                  <strong>អាសយដ្ឋានលើក្រដាស៖</strong> {effectiveCurrentAddress}
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 10 }}>
                <div data-field-key="phone">
                  <label style={fieldLabelStyle}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <Phone size={14} color="#be123c" /> លេខទូរស័ព្ទទំនាក់ទំនង <span style={{ color: '#dc2626' }}>*</span>
                    </span>
                  </label>
                  <input
                    type="tel"
                    inputMode="tel"
                    placeholder="ឧ. 012 345 678"
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      if (errors.phone) setErrors((p) => ({ ...p, phone: '' }));
                    }}
                    style={fieldInputStyle(Boolean(errors.phone))}
                  />
                  {errors.phone && <div style={{ fontSize: 12, color: '#dc2626', marginTop: 4 }}>{errors.phone}</div>}
                </div>

                <div>
                  <label style={fieldLabelStyle}>អ៊ីម៉ែល (ប្រសិនបើមាន)</label>
                  <input
                    type="email"
                    inputMode="email"
                    placeholder="ឧ. teacher@gmail.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    style={fieldInputStyle(false)}
                  />
                </div>
              </div>

              <div style={{ fontSize: 12.2, color: '#64748b', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 10, padding: '9px 12px', lineHeight: 1.6 }}>
                📅 <strong>ថ្ងៃដាក់ពាក្យ (បំពេញស្វ័យប្រវត្តិលើក្រដាស)៖</strong>
                <br />
                {liveDates.lunarDateText} — {liveDates.solarDateMake}
              </div>
            </div>

            {/* Submit Button */}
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
                  : 'linear-gradient(135deg, #e11d48 0%, #be123c 100%)',
                color: '#ffffff',
                fontSize: 16.5,
                fontWeight: 800,
                fontFamily: 'inherit',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 9,
                cursor: submitting ? 'wait' : 'pointer',
                boxShadow: submitting ? 'none' : '0 8px 20px rgba(190, 18, 60, 0.28)'
              }}
            >
              {submitting ? <RefreshCw size={18} /> : <Send size={18} />}
              <span>
                {submitting
                  ? 'កំពុងបញ្ជូនព័ត៌មាន...'
                  : editingMeta?.submissionId
                    ? 'រក្សាទុកការកែសម្រួល និងមើលក្រដាស'
                    : 'បញ្ជូនពាក្យសុំបម្រើការងារ'}
              </span>
            </button>
          </form>
        )}
      </main>

      {/* Embedded 4x6 Photo Action Picker Modal (Triggered by tapping the 4x6 frame) */}
      {photoPickerOpen && (
        <div
          onClick={() => setPhotoPickerOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 2550,
            background: 'rgba(15, 23, 42, 0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: 340,
              background: '#ffffff',
              borderRadius: 18,
              padding: 16,
              boxShadow: '0 24px 60px rgba(15, 23, 42, 0.3)',
              display: 'flex',
              flexDirection: 'column',
              gap: 9
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 }}>
              <span style={{ fontSize: 14.5, fontWeight: 800, color: '#0f172a' }}>រូបថត ៤×៦ (CV)</span>
              <button
                type="button"
                onClick={() => setPhotoPickerOpen(false)}
                style={{ width: 28, height: 28, borderRadius: 8, border: '1px solid #e2e8f0', background: '#f8fafc', color: '#475569', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
              >
                <X size={15} />
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setPhotoPickerOpen(false);
                handleOpenCamera();
              }}
              style={{
                height: 44,
                borderRadius: 11,
                border: 'none',
                background: 'linear-gradient(135deg, #e11d48 0%, #be123c 100%)',
                color: '#ffffff',
                fontSize: 13.8,
                fontWeight: 800,
                fontFamily: 'inherit',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 7,
                cursor: 'pointer'
              }}
            >
              <Camera size={17} /> ថតរូបភ្លាម
            </button>
            <button
              type="button"
              onClick={() => {
                setPhotoPickerOpen(false);
                uploadInputRef.current?.click();
              }}
              style={{
                height: 44,
                borderRadius: 11,
                border: '1.5px solid #cbd5e1',
                background: '#f8fafc',
                color: '#0f172a',
                fontSize: 13.8,
                fontWeight: 800,
                fontFamily: 'inherit',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 7,
                cursor: 'pointer'
              }}
            >
              <Upload size={17} /> ជ្រើសរូប (Upload)
            </button>
            {photoDataUrl && (
              <button
                type="button"
                onClick={() => {
                  const oldUrl = photoDataUrl;
                  setPhotoDataUrl('');
                  setPhotoPickerOpen(false);
                  if (oldUrl) deletePhotoFromStorageByUrl(oldUrl).catch(() => {});
                }}
                style={{
                  height: 40,
                  borderRadius: 11,
                  border: '1.5px solid #fecaca',
                  background: '#fef2f2',
                  color: '#dc2626',
                  fontSize: 13.2,
                  fontWeight: 800,
                  fontFamily: 'inherit',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  cursor: 'pointer'
                }}
              >
                <Trash2 size={15} /> លុបរូបថត
              </button>
            )}
          </div>
        </div>
      )}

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
          <div
            style={{
              width: '100%',
              maxWidth: 380,
              background: '#ffffff',
              borderRadius: 18,
              padding: 16,
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
              boxShadow: '0 20px 50px rgba(0,0,0,0.35)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ fontWeight: 800, fontSize: 15, color: '#0f172a' }}>ថតរូបថត ៤×៦ ផ្ទាល់</div>
              <button
                type="button"
                onClick={stopWebcam}
                style={{ width: 32, height: 32, borderRadius: 8, border: 'none', background: '#f1f5f9', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <X size={18} />
              </button>
            </div>
            <div
              style={{
                position: 'relative',
                width: '100%',
                aspectRatio: '78 / 96',
                background: '#0f172a',
                borderRadius: 12,
                overflow: 'hidden'
              }}
            >
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                style={{ width: '100%', height: '100%', objectFit: 'cover', transform: 'scaleX(-1)' }}
              />
              {/* Subtle 4x6 head/shoulder framing guide */}
              <div
                style={{
                  position: 'absolute',
                  inset: 14,
                  border: '2px dashed rgba(255,255,255,0.65)',
                  borderRadius: 10,
                  pointerEvents: 'none'
                }}
              />
            </div>
            {webcamError && <div style={{ fontSize: 12.5, color: '#dc2626', fontWeight: 700 }}>{webcamError}</div>}
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                onClick={stopWebcam}
                style={{
                  flex: 1,
                  height: 42,
                  borderRadius: 11,
                  border: '1.5px solid #cbd5e1',
                  background: '#ffffff',
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  cursor: 'pointer'
                }}
              >
                បោះបង់
              </button>
              <button
                type="button"
                onClick={handleSnapWebcam}
                style={{
                  flex: 1.6,
                  height: 42,
                  borderRadius: 11,
                  border: 'none',
                  background: 'linear-gradient(135deg, #e11d48 0%, #be123c 100%)',
                  color: '#ffffff',
                  fontWeight: 800,
                  fontFamily: 'inherit',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  cursor: 'pointer'
                }}
              >
                <Camera size={16} /> ថតរូបឥឡូវ
              </button>
            </div>
          </div>
        </div>
      )}

      <PublicFormValidationPopup
        items={validationPopupItems}
        onClose={() => setValidationPopupItems([])}
        onJumpToField={(item) => {
          setValidationPopupItems([]);
          scrollAndFocusPublicField(item?.key);
        }}
        accentColor="#be123c"
      />
    </div>
  );
}
