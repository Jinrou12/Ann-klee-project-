import React, { useState, useEffect, useMemo } from 'react';
import {
  CalendarOff,
  CheckCircle2,
  Lock,
  AlertCircle,
  User,
  Calendar,
  Send,
  RefreshCw,
  Phone,
  Edit3
} from 'lucide-react';
import A4SheetScaler from './A4SheetScaler';
import AdminBlueprintSheet from './AdminBlueprintSheet';
import PublicFormValidationPopup, { scrollAndFocusPublicField } from './PublicFormValidationPopup';
import { TEACHER_ROLE_OPTIONS, buildTeacherLeaveBlueprint } from '../utils/adminDocBlueprint';
import {
  fetchTeacherHrConfig,
  submitOnlineTeacherLeave,
  formatIsoDateToKhmerOfficial,
  computeInclusiveDaysKhmer,
  computeToIsoFromStartAndDays,
  normalizeLeaveDaysDisplay,
  formatLeaveDaysPhrase
} from '../utils/teacherOnlineIntake';
import { getLiveTodayKhmerDates, getLocalIsoDateKey } from '../utils/khmerCalendar';
import { toKhmerDigits } from '../utils/khmerNumerals';

const GENDER_OPTIONS = ['បព្វជិត', 'ប្រុស', 'ស្រី'];
const POSITION_CHIPS = TEACHER_ROLE_OPTIONS.map((o) => o.fullLabel);
const CLASS_CHIPS = [
  'បង្រៀនថ្នាក់មត្តេយ្យ',
  'បង្រៀនថ្នាក់ទី១',
  'បង្រៀនថ្នាក់ទី២',
  'បង្រៀនថ្នាក់ទី៣'
];
const DAYS_QUICK_CHIPS = [
  { value: 'កន្លះថ្ងៃ', label: 'កន្លះថ្ងៃ' },
  { value: '០១', label: '០១ ថ្ងៃ' },
  { value: '១ថ្ងៃកន្លះ', label: '១ថ្ងៃកន្លះ' },
  { value: '០២', label: '០២ ថ្ងៃ' },
  { value: '០៣', label: '០៣ ថ្ងៃ' },
  { value: '០៥', label: '០៥ ថ្ងៃ' },
  { value: '០៧', label: '០៧ ថ្ងៃ' }
];
const REASON_CHIPS = [
  'មានធុរៈផ្ទាល់ខ្លួន',
  'មិនស្រួលខ្លួន / អាពាធ',
  'ទៅបុណ្យ / កម្មវិធីគ្រួសារ',
  'ទៅពិនិត្យសុខភាពនៅមន្ទីរពេទ្យ'
];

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
  outline: 'none'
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

export default function PublicTeacherLeavePage({ year = '2026', prefillCode = '' }) {
  const yearKh = toKhmerDigits(year);
  const [config, setConfig] = useState(null);
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [pinInput, setPinInput] = useState(prefillCode || '');
  const [pinUnlocked, setPinUnlocked] = useState(false);
  const [pinError, setPinError] = useState('');

  const [todayIso] = useState(() => getLocalIsoDateKey(new Date()));
  const [liveDates] = useState(() => getLiveTodayKhmerDates(new Date(), { useKhmerNumerals: true }));

  const [teacherName, setTeacherName] = useState('');
  const [gender, setGender] = useState('');
  const [position, setPosition] = useState('គ្រូបង្រៀនក្របខណ្ឌ');
  const [subjectOrClass, setSubjectOrClass] = useState('');
  const [phone, setPhone] = useState('');

  const [fromIso, setFromIso] = useState(todayIso);
  const [toIso, setToIso] = useState(todayIso);
  // `null` = auto-computed from dates; string (including '') = user's free custom entry (never snaps back on backspace!)
  const [daysManual, setDaysManual] = useState(null);
  const [reason, setReason] = useState('');

  const [errors, setErrors] = useState({});
  const [validationPopupItems, setValidationPopupItems] = useState([]);
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedResult, setSubmittedResult] = useState(null);
  const [editingMeta, setEditingMeta] = useState(null);

  useEffect(() => {
    document.title = `ពាក្យសុំច្បាប់ឈប់សម្រាកគ្រូ ${yearKh} — ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង`;
  }, [yearKh]);

  useEffect(() => {
    let alive = true;
    fetchTeacherHrConfig('leave', year)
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

  const autoDaysKh = useMemo(() => computeInclusiveDaysKhmer(fromIso, toIso), [fromIso, toIso]);
  const daysInputValue = daysManual !== null ? daysManual : autoDaysKh;
  const effectiveDays = useMemo(() => normalizeLeaveDaysDisplay(daysInputValue), [daysInputValue]);
  const effectiveDaysPhrase = useMemo(() => formatLeaveDaysPhrase(daysInputValue), [daysInputValue]);
  const fromDateKh = useMemo(() => formatIsoDateToKhmerOfficial(fromIso), [fromIso]);
  const toDateKh = useMemo(() => formatIsoDateToKhmerOfficial(toIso), [toIso]);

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
    if (!teacherName.trim()) {
      nextErr.teacherName = 'សូមបញ្ចូលឈ្មោះគ្រូសុំច្បាប់';
      missing.push({ key: 'teacherName', label: 'ឈ្មោះគ្រូសុំច្បាប់', message: nextErr.teacherName });
    }
    if (!gender) {
      nextErr.gender = 'សូមជ្រើសរើសភេទ';
      missing.push({ key: 'gender', label: 'ភេទ', message: nextErr.gender });
    }
    if (!subjectOrClass.trim()) {
      nextErr.subjectOrClass = 'សូមបញ្ចូលថ្នាក់ ឬមុខវិជ្ជាបង្រៀន';
      missing.push({ key: 'subjectOrClass', label: 'មុខវិជ្ជា / ថ្នាក់បង្រៀន', message: nextErr.subjectOrClass });
    }
    if (!fromDateKh || !toDateKh) {
      nextErr.dates = 'សូមជ្រើសរើសថ្ងៃចាប់ផ្ដើម និងថ្ងៃបញ្ចប់ឱ្យត្រឹមត្រូវ';
      missing.push({ key: 'dates', label: 'ថ្ងៃចាប់ផ្ដើម និងដល់ថ្ងៃឈប់សម្រាក', message: nextErr.dates });
    }
    if (!effectiveDays) {
      nextErr.daysCount = 'សូមបញ្ចូលចំនួនថ្ងៃឈប់សម្រាក (ឧ. កន្លះថ្ងៃ, ១ថ្ងៃកន្លះ, 1.5 ឬ ០៣)';
      missing.push({ key: 'daysCount', label: 'ចំនួនថ្ងៃឈប់សម្រាក', message: nextErr.daysCount });
    }
    if (!reason.trim()) {
      nextErr.reason = 'សូមបញ្ជាក់មូលហេតុសុំច្បាប់';
      missing.push({ key: 'reason', label: 'មូលហេតុសុំច្បាប់', message: nextErr.reason });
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
    const sigKey = `leave|${teacherName.trim()}|${fromIso}|${toIso}|${year}`;
    if (!isEditingExisting) {
      try {
        const lastRaw = sessionStorage.getItem('ann_klee_last_leave_submit');
        if (lastRaw) {
          const last = JSON.parse(lastRaw);
          if (last.sig === sigKey && Date.now() - last.at < 30000) {
            setSubmitError('ពាក្យសុំច្បាប់នេះទើបតែបានបញ្ជូនរួចហើយ! សូមរង់ចាំបន្តិចបើចង់ផ្ញើម្ដងទៀត។');
            return;
          }
        }
      } catch {
        // ignore
      }
    }

    setSubmitting(true);
    try {
      const latestCfg = await fetchTeacherHrConfig('leave', year);
      if (latestCfg && latestCfg.isOpen === false) {
        setConfig(latestCfg);
        setSubmitError('សុំទោស! ប្រព័ន្ធទទួលពាក្យសុំច្បាប់គ្រូត្រូវបានបិទបណ្ដោះអាសន្នហើយ។');
        setSubmitting(false);
        return;
      }

      const result = await submitOnlineTeacherLeave(
        {
          teacherName: teacherName.trim(),
          gender,
          position: position.trim() || 'គ្រូបង្រៀនក្របខណ្ឌ',
          subjectOrClass: subjectOrClass.trim(),
          phone: phone.trim(),
          daysCount: effectiveDays,
          fromDate: fromDateKh,
          toDate: toDateKh,
          reason: reason.trim(),
          ...(editingMeta?.submittedAt ? { submittedAt: editingMeta.submittedAt } : {})
        },
        {
          year,
          existingSubmissionId: editingMeta?.submissionId || '',
          existingRecordId: editingMeta?.recordId || ''
        }
      );

      try {
        sessionStorage.setItem('ann_klee_last_leave_submit', JSON.stringify({ sig: sigKey, at: Date.now() }));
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
      setSubmitError(err?.message || 'មិនអាចបញ្ជូនពាក្យសុំច្បាប់បានទេ សូមពិនិត្យអ៊ីនធឺណិត រួចសាកម្ដងទៀត!');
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

  const handleReset = () => {
    setSubmittedResult(null);
    setEditingMeta(null);
    setTeacherName('');
    setGender('');
    setPosition('គ្រូបង្រៀនក្របខណ្ឌ');
    setSubjectOrClass('');
    setPhone('');
    setFromIso(todayIso);
    setToIso(todayIso);
    setDaysManual(null);
    setReason('');
    setErrors({});
    setSubmitError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const submittedBlueprint = useMemo(() => {
    if (!submittedResult?.record) return null;
    return buildTeacherLeaveBlueprint(submittedResult.record, { activeYear: year, useKhmerNumerals: true });
  }, [submittedResult, year]);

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
      <style>{`@keyframes agyPublicSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>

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
            មន្ទីរធម្មការ និងសាសនាខេត្តកំពង់ចាម • ក្រុងកំពង់ចាម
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
            ពាក្យសុំច្បាប់ឈប់សម្រាកគ្រូ ឆ្នាំ{yearKh}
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
            <CalendarOff size={13.5} />
            <span>ស្នើសុំច្បាប់ Online — បញ្ជូនជូនព្រះនាយកសាលាស្វ័យប្រវត្តិ</span>
          </div>
        </div>
      </header>

      <main style={{ maxWidth: submittedResult ? 860 : 620, margin: '-14px auto 0', padding: '0 14px' }}>
        {loadingConfig ? (
          <div style={{ ...sectionCardStyle, alignItems: 'center', padding: '42px 20px', textAlign: 'center' }}>
            <RefreshCw size={28} color="#be123c" style={{ animation: 'agyPublicSpin 1s linear infinite' }} />
            <div style={{ fontSize: 14.5, fontWeight: 700, color: '#475569' }}>កំពុងបើកទម្រង់សុំច្បាប់គ្រូ...</div>
          </div>
        ) : config && config.isOpen === false ? (
          <div style={{ ...sectionCardStyle, alignItems: 'center', padding: '38px 20px', textAlign: 'center' }}>
            <div style={{ width: 58, height: 58, borderRadius: '50%', background: '#fee2e2', color: '#dc2626', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Lock size={28} />
            </div>
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#0f172a' }}>
              ប្រព័ន្ធសុំច្បាប់គ្រូត្រូវបានបិទបណ្ដោះអាសន្ន
            </h2>
            <p style={{ margin: 0, fontSize: 14, color: '#475569', lineHeight: 1.7 }}>
              សូមអភ័យទោស! តំណភ្ជាប់សុំច្បាប់គ្រូសម្រាប់ឆ្នាំ {yearKh} ត្រូវបានបិទបណ្ដោះអាសន្ន។ សូមទំនាក់ទំនងការិយាល័យសាលាដោយផ្ទាល់។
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
              style={{ height: 46, borderRadius: 12, border: 'none', background: 'linear-gradient(135deg, #e11d48 0%, #be123c 100%)', color: '#ffffff', fontSize: 15, fontWeight: 800, fontFamily: 'inherit', cursor: 'pointer' }}
            >
              បើកទម្រង់សុំច្បាប់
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
                      {submittedResult.isUpdate ? 'បានកែសម្រួលពាក្យសុំច្បាប់រួចរាល់!' : 'បានបញ្ជូនពាក្យសុំច្បាប់រួចរាល់!'}
                    </h2>
                    <div style={{ fontSize: 12.6, color: '#475569', marginTop: 2 }}>
                      សូមពិនិត្យក្រដាសពាក្យសុំច្បាប់ខាងក្រោម — បើឃើញខុស អាចចុច «កែព័ត៌មានម្ដងទៀត» បានភ្លាម។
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
                    onClick={handleReset}
                    style={{ height: 40, padding: '0 14px', borderRadius: 11, border: '1.5px solid #cbd5e1', background: '#ffffff', color: '#1e293b', fontSize: 13, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}
                  >
                    + សុំច្បាប់ថ្មី
                  </button>
                </div>
              </div>
            </div>

            <div style={{ background: '#e2e8f0', borderRadius: 16, padding: '14px 8px', border: '1px solid #cbd5e1' }}>
              <A4SheetScaler orientation="portrait">
                <AdminBlueprintSheet id="public-teacher-leave-a4" blueprint={submittedBlueprint} />
              </A4SheetScaler>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {editingMeta?.submissionId && (
              <div style={{ background: '#fffbeb', border: '1.5px solid #f59e0b', color: '#92400e', borderRadius: 13, padding: '11px 14px', fontSize: 13.2, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 9 }}>
                <Edit3 size={17} style={{ flexShrink: 0 }} />
                <span>កំពុងកែសម្រួលពាក្យសុំច្បាប់ដែលបានដាក់ — ពេលរក្សាទុក ប្រព័ន្ធនឹង Update លើក្រដាសដដែល (មិនស្ទួន)។</span>
              </div>
            )}
            {submitError && (
              <div style={{ background: '#fef2f2', border: '1.5px solid #fca5a5', color: '#b91c1c', borderRadius: 13, padding: '12px 14px', fontSize: 13.5, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 9 }}>
                <AlertCircle size={18} style={{ flexShrink: 0 }} />
                <span>{submitError}</span>
              </div>
            )}

            {/* Section 1: Teacher Info */}
            <div style={sectionCardStyle}>
              <SectionTitle icon={User} number="១" title="ព័ត៌មានគ្រូសុំច្បាប់" />

              <div data-field-key="teacherName">
                <label style={fieldLabelStyle}>
                  ឈ្មោះគ្រូសុំច្បាប់ <span style={{ color: '#dc2626' }}>*</span>
                </label>
                <input
                  type="text"
                  placeholder="វាយឈ្មោះគ្រូ (ឧ. សុខ ដារ៉ា)"
                  value={teacherName}
                  onChange={(e) => {
                    setTeacherName(e.target.value);
                    if (errors.teacherName) setErrors((p) => ({ ...p, teacherName: '' }));
                  }}
                  style={fieldInputStyle(Boolean(errors.teacherName))}
                />
                {errors.teacherName && <div style={{ fontSize: 12, color: '#dc2626', marginTop: 4 }}>{errors.teacherName}</div>}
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

              <div>
                <label style={fieldLabelStyle}>មុខតំណែង</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                  {POSITION_CHIPS.map((chip) => {
                    const active = position === chip;
                    return (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => setPosition(chip)}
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
                <input type="text" placeholder="ឧ. គ្រូបង្រៀន" value={position} onChange={(e) => setPosition(e.target.value)} style={fieldInputStyle(false)} />
              </div>

              <div data-field-key="subjectOrClass">
                <label style={fieldLabelStyle}>
                  មុខវិជ្ជា / ថ្នាក់បង្រៀន <span style={{ color: '#dc2626' }}>*</span>
                </label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                  {CLASS_CHIPS.map((chip) => {
                    const active = subjectOrClass === chip;
                    return (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => {
                          setSubjectOrClass(chip);
                          if (errors.subjectOrClass) setErrors((p) => ({ ...p, subjectOrClass: '' }));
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
                  placeholder="ឧ. បង្រៀនថ្នាក់ទី១ ឬបង្រៀនភាសាបាលី"
                  value={subjectOrClass}
                  onChange={(e) => {
                    setSubjectOrClass(e.target.value);
                    if (errors.subjectOrClass) setErrors((p) => ({ ...p, subjectOrClass: '' }));
                  }}
                  style={fieldInputStyle(Boolean(errors.subjectOrClass))}
                />
                {errors.subjectOrClass && <div style={{ fontSize: 12, color: '#dc2626', marginTop: 4 }}>{errors.subjectOrClass}</div>}
              </div>

              <div>
                <label style={fieldLabelStyle}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <Phone size={14} color="#be123c" /> លេខទូរស័ព្ទទំនាក់ទំនង
                  </span>
                </label>
                <input
                  type="tel"
                  inputMode="tel"
                  placeholder="ឧ. 012 345 678"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  style={fieldInputStyle(false)}
                />
              </div>
            </div>

            {/* Section 2: Dates & Reason */}
            <div style={sectionCardStyle}>
              <SectionTitle icon={Calendar} number="២" title="រយៈពេល និងមូលហេតុឈប់សម្រាក" />

              <div data-field-key="dates" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 10 }}>
                <div style={{ minWidth: 0 }}>
                  <label style={fieldLabelStyle}>
                    ចាប់ពីថ្ងៃ <span style={{ color: '#dc2626' }}>*</span>
                  </label>
                  <input
                    type="date"
                    value={fromIso}
                    onChange={(e) => {
                      const nextFrom = e.target.value;
                      setFromIso(nextFrom);
                      if (daysManual !== null) {
                        const syncedTo = computeToIsoFromStartAndDays(nextFrom, daysManual);
                        if (syncedTo) {
                          setToIso(syncedTo);
                        } else if (nextFrom && toIso && toIso < nextFrom) {
                          setToIso(nextFrom);
                        }
                      } else if (nextFrom && toIso && toIso < nextFrom) {
                        setToIso(nextFrom);
                      }
                      if (errors.dates) setErrors((p) => ({ ...p, dates: '' }));
                      if (errors.daysCount) setErrors((p) => ({ ...p, daysCount: '' }));
                    }}
                    style={{ ...fieldInputStyle(Boolean(errors.dates)), minWidth: 0, maxWidth: '100%' }}
                  />
                </div>
                <div style={{ minWidth: 0 }}>
                  <label style={fieldLabelStyle}>
                    ដល់ថ្ងៃ <span style={{ color: '#dc2626' }}>*</span>
                  </label>
                  <input
                    type="date"
                    min={fromIso || undefined}
                    value={toIso}
                    onChange={(e) => {
                      setToIso(e.target.value);
                      setDaysManual(null);
                      if (errors.dates) setErrors((p) => ({ ...p, dates: '' }));
                      if (errors.daysCount) setErrors((p) => ({ ...p, daysCount: '' }));
                    }}
                    style={{ ...fieldInputStyle(Boolean(errors.dates)), minWidth: 0, maxWidth: '100%' }}
                  />
                </div>
              </div>

              <div data-field-key="daysCount">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
                  <label style={{ ...fieldLabelStyle, marginBottom: 0 }}>
                    ចំនួនថ្ងៃឈប់សម្រាក <span style={{ color: '#dc2626' }}>*</span>{' '}
                    <span style={{ fontWeight: 500, color: '#64748b', fontSize: 12 }}>(វាយលេខ ឬអក្សរបានតាមចិត្ត)</span>
                  </label>
                  {daysManual !== null && autoDaysKh && effectiveDays !== autoDaysKh && (
                    <button
                      type="button"
                      onClick={() => {
                        setDaysManual(null);
                        if (errors.daysCount) setErrors((p) => ({ ...p, daysCount: '' }));
                      }}
                      style={{
                        padding: '2px 8px',
                        borderRadius: 999,
                        border: '1px solid #cbd5e1',
                        background: '#f8fafc',
                        color: '#475569',
                        fontSize: 11.5,
                        fontWeight: 700,
                        fontFamily: 'inherit',
                        cursor: 'pointer'
                      }}
                    >
                      គណនាស្វ័យប្រវត្តិ ({autoDaysKh})
                    </button>
                  )}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 7 }}>
                  {DAYS_QUICK_CHIPS.map((chip) => {
                    const active = effectiveDays === chip.value;
                    return (
                      <button
                        key={chip.value}
                        type="button"
                        onClick={() => {
                          setDaysManual(chip.value);
                          const syncedTo = computeToIsoFromStartAndDays(fromIso, chip.value);
                          if (syncedTo) {
                            setToIso(syncedTo);
                          }
                          if (errors.daysCount) setErrors((p) => ({ ...p, daysCount: '' }));
                          if (errors.dates) setErrors((p) => ({ ...p, dates: '' }));
                        }}
                        style={{
                          padding: '5px 10px',
                          borderRadius: 999,
                          border: `1.5px solid ${active ? '#be123c' : '#cbd5e1'}`,
                          background: active ? '#fff1f2' : '#f8fafc',
                          color: active ? '#be123c' : '#334155',
                          fontSize: 12.2,
                          fontWeight: 700,
                          fontFamily: 'inherit',
                          cursor: 'pointer'
                        }}
                      >
                        {chip.label}
                      </button>
                    );
                  })}
                </div>
                <input
                  type="text"
                  placeholder="ឧ. កន្លះថ្ងៃ, ១ថ្ងៃកន្លះ, 0.5, 1.5, ០.១, ០៣..."
                  value={daysInputValue}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setDaysManual(nextVal);
                    const syncedTo = computeToIsoFromStartAndDays(fromIso, nextVal);
                    if (syncedTo) {
                      setToIso(syncedTo);
                    }
                    if (errors.daysCount) setErrors((p) => ({ ...p, daysCount: '' }));
                    if (errors.dates) setErrors((p) => ({ ...p, dates: '' }));
                  }}
                  style={fieldInputStyle(Boolean(errors.daysCount))}
                />
                {errors.daysCount && <div style={{ fontSize: 12, color: '#dc2626', marginTop: 4 }}>{errors.daysCount}</div>}
              </div>

              {fromDateKh && toDateKh && effectiveDaysPhrase && (
                <div style={{ fontSize: 12.8, color: '#065f46', background: '#ecfdf5', border: '1px solid #6ee7b7', borderRadius: 10, padding: '9px 12px', lineHeight: 1.6 }}>
                  ✅ <strong>សង្ខេបលើក្រដាស៖</strong> ឈប់សម្រាកចំនួន <strong>{effectiveDaysPhrase}</strong>
                  <br />
                  គិតចាប់ពី {fromDateKh} ដល់ {toDateKh}
                </div>
              )}
              {errors.dates && <div style={{ fontSize: 12, color: '#dc2626' }}>{errors.dates}</div>}

              <div data-field-key="reason">
                <label style={fieldLabelStyle}>
                  មូលហេតុសុំច្បាប់ <span style={{ color: '#dc2626' }}>*</span>
                </label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                  {REASON_CHIPS.map((chip) => {
                    const active = reason === chip;
                    return (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => {
                          setReason(chip);
                          if (errors.reason) setErrors((p) => ({ ...p, reason: '' }));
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
                <textarea
                  rows={3}
                  placeholder="សរសេរមូលហេតុសុំច្បាប់..."
                  value={reason}
                  onChange={(e) => {
                    setReason(e.target.value);
                    if (errors.reason) setErrors((p) => ({ ...p, reason: '' }));
                  }}
                  style={{ ...fieldInputStyle(Boolean(errors.reason)), minHeight: 88, resize: 'vertical' }}
                />
                {errors.reason && <div style={{ fontSize: 12, color: '#dc2626', marginTop: 4 }}>{errors.reason}</div>}
              </div>

              <div style={{ fontSize: 12.2, color: '#64748b', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 10, padding: '9px 12px', lineHeight: 1.6 }}>
                📅 <strong>ថ្ងៃដាក់ពាក្យ (បំពេញស្វ័យប្រវត្តិ)៖</strong> {liveDates.lunarDateText} — {liveDates.solarDatePlace}
                <br />
                🔒 <em>ប្រឡោះ «អនុញ្ញាតច្បាប់» ទុកទទេសម្រាប់ព្រះនាយកសាលាពិនិត្យសម្រេច។</em>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              style={{
                width: '100%',
                height: 52,
                borderRadius: 14,
                border: 'none',
                background: submitting ? '#94a3b8' : 'linear-gradient(135deg, #e11d48 0%, #be123c 100%)',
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
                  ? 'កំពុងបញ្ជូនពាក្យសុំច្បាប់...'
                  : editingMeta?.submissionId
                    ? 'រក្សាទុកការកែសម្រួល និងមើលក្រដាស'
                    : 'បញ្ជូនពាក្យសុំច្បាប់គ្រូ'}
              </span>
            </button>
          </form>
        )}
      </main>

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
