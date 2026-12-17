import React, { useState, useEffect, useMemo } from 'react';
import {
  GraduationCap,
  UserPlus,
  RefreshCw,
  CheckCircle2,
  Lock,
  AlertCircle,
  User,
  MapPin,
  Phone,
  Search,
  Send,
  BadgeCheck
} from 'lucide-react';
import {
  fetchStudentEnrollConfig,
  fetchReturningStudentDirectory,
  submitOnlineStudentEnrollment,
  formatStudentDobAndAge,
  ENROLL_GRADE_OPTIONS
} from '../utils/studentOnlineEnroll';
import { INITIAL_STUDENT_PROFILES_2026 } from '../utils/studentHistoryData';
import { KHMER_SOLAR_MONTHS } from '../utils/khmerCalendar';
import { toKhmerDigits, toArabicDigits } from '../utils/khmerNumerals';

const GENDER_OPTIONS = ['បព្វជិត', 'ប្រុស', 'ស្រី'];
const DAYS_LIST = Array.from({ length: 31 }, (_, i) => i + 1);
const CURRENT_YEAR = new Date().getFullYear();
const STUDENT_BIRTH_YEARS = Array.from({ length: 30 }, (_, i) => CURRENT_YEAR - 5 - i);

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
        guardianPhone: r.guardianPhone || ''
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

  // Mode: 'new' (សិស្សថ្មី) | 'returning' (សិស្សចាស់)
  const [enrollMode, setEnrollMode] = useState('new');

  // Returning Student Directory & Selection
  const [directory, setDirectory] = useState(() => buildFallbackDirectoryFromSeed());
  const [retSearch, setRetSearch] = useState('');
  const [selectedReturning, setSelectedReturning] = useState(null);
  const [retTargetGrade, setRetTargetGrade] = useState('g1');
  const [retPhone, setRetPhone] = useState('');

  // New Student Form State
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
  const [guardianPhone, setGuardianPhone] = useState('');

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

  const returningMatches = useMemo(() => {
    const qRaw = String(retSearch || '').trim();
    if (!qRaw) return [];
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
      .slice(0, 10);
  }, [retSearch, directory]);

  const handleSelectReturning = (stu) => {
    setSelectedReturning(stu);
    setRetTargetGrade(stu.suggestedNextGradeKey || stu.currentGradeKey || 'g1');
    setRetPhone(stu.guardianPhone || '');
    setRetSearch('');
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

    if (enrollMode === 'returning') {
      if (!selectedReturning) {
        setSubmitError('សូមស្វែងរក និងចុចជ្រើសរើសឈ្មោះសិស្សចាស់ជាមុនសិន!');
        return;
      }
    } else {
      const nextErr = {};
      if (!name.trim()) nextErr.name = 'សូមបញ្ចូលគោត្តនាម-នាមសមណសិស្ស';
      if (!computedDobAge.dob) nextErr.dob = 'សូមជ្រើសរើសថ្ងៃ ខែ ឆ្នាំកំណើតឱ្យគ្រប់';
      if (!guardianPhone.trim()) nextErr.guardianPhone = 'សូមបញ្ចូលលេខទូរស័ព្ទទំនាក់ទំនង';
      setErrors(nextErr);
      if (Object.keys(nextErr).length > 0) {
        setSubmitError('សូមបំពេញប្រឡោះដែលមានសញ្ញា * ឱ្យគ្រប់ជាមុនសិន!');
        window.scrollTo({ top: 140, behavior: 'smooth' });
        return;
      }
    }

    const sigKey =
      enrollMode === 'returning'
        ? `ret|${selectedReturning.studentId || selectedReturning.name}|${year}`
        : `new|${name.trim()}|${computedDobAge.dob}|${year}`;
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

      const payload =
        enrollMode === 'returning'
          ? {
              enrollmentType: 'returning',
              existingProfileId: selectedReturning.profileId,
              studentId: selectedReturning.studentId,
              name: selectedReturning.name,
              gender: selectedReturning.gender || 'បព្វជិត',
              targetGradeKey: retTargetGrade,
              dob: selectedReturning.dob,
              age: selectedReturning.age,
              village: selectedReturning.village,
              commune: selectedReturning.commune,
              district: selectedReturning.district,
              province: selectedReturning.province,
              guardianPhone: retPhone.trim() || selectedReturning.guardianPhone
            }
          : {
              enrollmentType: 'new',
              name: name.trim(),
              gender,
              targetGradeKey: targetGrade,
              dob: computedDobAge.dob,
              age: computedDobAge.age,
              village: village.trim(),
              commune: commune.trim(),
              district: district.trim(),
              province: province.trim(),
              guardianPhone: guardianPhone.trim()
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
    setSelectedReturning(null);
    setRetSearch('');
    setRetPhone('');
    setName('');
    setGender('បព្វជិត');
    setDobDay('');
    setDobMonth('');
    setDobYear('');
    setVillage('');
    setCommune('');
    setDistrict('');
    setProvince('កំពង់ចាម');
    setGuardianPhone('');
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
            <div style={{ width: '100%', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 14, padding: 14, textAlign: 'left', fontSize: 13.5, lineHeight: 1.75, boxSizing: 'border-box' }}>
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
                <div><strong>ទូរស័ព្ទ៖</strong> {submittedResult.record.guardianPhone}</div>
              )}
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
            {/* Mode Switcher: New Student vs Returning Student */}
            <div style={{ ...sectionCardStyle, padding: 10 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <button
                  type="button"
                  onClick={() => {
                    setEnrollMode('new');
                    setSubmitError('');
                    setErrors({});
                  }}
                  style={{
                    minHeight: 48,
                    padding: '8px 10px',
                    borderRadius: 12,
                    border: `2px solid ${enrollMode === 'new' ? '#0f766e' : '#e2e8f0'}`,
                    background: enrollMode === 'new' ? 'linear-gradient(135deg, #0f766e 0%, #0d9488 100%)' : '#f8fafc',
                    color: enrollMode === 'new' ? '#ffffff' : '#1e293b',
                    fontSize: 13.8,
                    fontWeight: 800,
                    fontFamily: 'inherit',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    cursor: 'pointer'
                  }}
                >
                  <UserPlus size={16} />
                  <span>សិស្សថ្មី (ចូលដំបូង)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEnrollMode('returning');
                    setSubmitError('');
                    setErrors({});
                  }}
                  style={{
                    minHeight: 48,
                    padding: '8px 10px',
                    borderRadius: 12,
                    border: `2px solid ${enrollMode === 'returning' ? '#0369a1' : '#e2e8f0'}`,
                    background: enrollMode === 'returning' ? 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)' : '#f8fafc',
                    color: enrollMode === 'returning' ? '#ffffff' : '#1e293b',
                    fontSize: 13.8,
                    fontWeight: 800,
                    fontFamily: 'inherit',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    cursor: 'pointer'
                  }}
                >
                  <BadgeCheck size={16} />
                  <span>សិស្សចាស់ (មាន ID)</span>
                </button>
              </div>
            </div>

            {submitError && (
              <div style={{ background: '#fef2f2', border: '1.5px solid #fca5a5', color: '#b91c1c', borderRadius: 13, padding: '12px 14px', fontSize: 13.5, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 9 }}>
                <AlertCircle size={18} style={{ flexShrink: 0 }} />
                <span>{submitError}</span>
              </div>
            )}

            {/* RETURNING STUDENT FLOW (No duplicate profiles, keeps original ID!) */}
            {enrollMode === 'returning' ? (
              <div style={sectionCardStyle}>
                <SectionTitle icon={Search} number="១" title="ស្វែងរកឈ្មោះ ឬ ID សម្គាល់សិស្សចាស់" />
                <div style={{ fontSize: 13, color: '#475569', lineHeight: 1.6 }}>
                  សិស្សចាស់មិនបាច់បំពេញប្រវត្តិរូបឡើងវិញទេ — គ្រាន់តែវាយ <strong>លេខ ID (ឧ. 1309)</strong> ឬ <strong>ឈ្មោះ</strong> ដើម្បីរក្សាលេខ ID ដើម និងបញ្ជាក់បន្តការសិក្សា។
                </div>

                <div style={{ position: 'relative' }}>
                  <Search size={17} color="#64748b" style={{ position: 'absolute', left: 13, top: 14, pointerEvents: 'none' }} />
                  <input
                    type="text"
                    placeholder="វាយ ID សម្គាល់ (ឧ. 1309) ឬឈ្មោះសិស្ស..."
                    value={retSearch}
                    onChange={(e) => setRetSearch(e.target.value)}
                    style={{ ...fieldInputStyle(false), paddingLeft: 38 }}
                  />
                </div>

                {retSearch.trim() && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 260, overflowY: 'auto' }}>
                    {returningMatches.length === 0 ? (
                      <div style={{ fontSize: 13, color: '#64748b', padding: '10px 12px', background: '#f8fafc', borderRadius: 10, border: '1px dashed #cbd5e1' }}>
                        រកមិនឃើញឈ្មោះ ឬ ID នេះទេ។ បើជាសិស្សថ្មី សូមចុចប៊ូតុង <strong>«សិស្សថ្មី (ចូលដំបូង)»</strong> ខាងលើ។
                      </div>
                    ) : (
                      returningMatches.map((stu) => (
                        <button
                          key={`${stu.profileId}-${stu.studentId}-${stu.name}`}
                          type="button"
                          onClick={() => handleSelectReturning(stu)}
                          style={{
                            textAlign: 'left',
                            padding: '10px 12px',
                            borderRadius: 11,
                            border: '1.5px solid #cbd5e1',
                            background: '#f8fafc',
                            cursor: 'pointer',
                            fontFamily: 'inherit',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 10
                          }}
                        >
                          <div>
                            <div style={{ fontSize: 14.5, fontWeight: 800, color: '#0f172a' }}>{stu.name}</div>
                            <div style={{ fontSize: 12, color: '#64748b' }}>
                              {stu.currentGradeLabel}{stu.dob ? ` • កើត ${stu.dob}` : ''}
                            </div>
                          </div>
                          {stu.studentId && (
                            <span style={{ padding: '3px 9px', borderRadius: 999, background: '#e0f2fe', color: '#0369a1', fontSize: 12.5, fontWeight: 800, flexShrink: 0 }}>
                              ID: {stu.studentId}
                            </span>
                          )}
                        </button>
                      ))
                    )}
                  </div>
                )}

                {selectedReturning && (
                  <div style={{ background: '#f0f9ff', border: '1.5px solid #7dd3fc', borderRadius: 13, padding: 14, display: 'flex', flexDirection: 'column', gap: 11 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <div>
                        <div style={{ fontSize: 16, fontWeight: 800, color: '#0c4a6e' }}>{selectedReturning.name}</div>
                        <div style={{ fontSize: 12.5, color: '#475569' }}>
                          ថ្នាក់ចាស់៖ <strong>{selectedReturning.currentGradeLabel}</strong>
                          {selectedReturning.dob ? ` • កើត៖ ${selectedReturning.dob}` : ''}
                        </div>
                      </div>
                      {selectedReturning.studentId && (
                        <span style={{ padding: '4px 11px', borderRadius: 999, background: '#0369a1', color: '#ffffff', fontSize: 13, fontWeight: 800 }}>
                          ID: {selectedReturning.studentId}
                        </span>
                      )}
                    </div>

                    <div>
                      <label style={fieldLabelStyle}>ថ្នាក់ស្នើរៀនសម្រាប់ឆ្នាំសិក្សា {academicYearKh}</label>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 7 }}>
                        {ENROLL_GRADE_OPTIONS.map((g) => {
                          const active = retTargetGrade === g.id;
                          return (
                            <button
                              key={g.id}
                              type="button"
                              onClick={() => setRetTargetGrade(g.id)}
                              style={{
                                height: 40,
                                borderRadius: 10,
                                border: `1.5px solid ${active ? '#0369a1' : '#cbd5e1'}`,
                                background: active ? '#0369a1' : '#ffffff',
                                color: active ? '#ffffff' : '#1e293b',
                                fontSize: 13.5,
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
                      <label style={fieldLabelStyle}>លេខទូរស័ព្ទទំនាក់ទំនង (កែបានបើប្ដូរលេខថ្មី)</label>
                      <input
                        type="tel"
                        inputMode="tel"
                        placeholder="ឧ. 097 123 4567"
                        value={retPhone}
                        onChange={(e) => setRetPhone(e.target.value)}
                        style={fieldInputStyle(false)}
                      />
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <>
                {/* NEW STUDENT FLOW */}
                <div style={sectionCardStyle}>
                  <SectionTitle icon={User} number="១" title="ព័ត៌មានសមណសិស្សថ្មី" />

                  <div>
                    <label style={fieldLabelStyle}>ថ្នាក់ស្នើចូលរៀន</label>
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
                    <label style={fieldLabelStyle}>
                      គោត្តនាម និងនាម (ខ្មែរ) <span style={{ color: '#dc2626' }}>*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="ឧ. សុខ បញ្ញា"
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        if (errors.name) setErrors((p) => ({ ...p, name: '' }));
                      }}
                      style={fieldInputStyle(Boolean(errors.name))}
                    />
                    {errors.name && <div style={{ fontSize: 12, color: '#dc2626', marginTop: 4 }}>{errors.name}</div>}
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
                      ថ្ងៃ ខែ ឆ្នាំកំណើត <span style={{ color: '#dc2626' }}>*</span>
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

                <div style={sectionCardStyle}>
                  <SectionTitle icon={MapPin} number="២" title="ទីកន្លែងកំណើត និងទំនាក់ទំនង" />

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

                  <div>
                    <label style={fieldLabelStyle}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <Phone size={14} color="#0f766e" /> លេខទូរស័ព្ទអាណាព្យាបាល <span style={{ color: '#dc2626' }}>*</span>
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
                  </div>

                  <div style={{ fontSize: 12.2, color: '#475569', background: '#f0fdfa', border: '1px solid #99f6e4', borderRadius: 10, padding: '9px 12px', lineHeight: 1.6 }}>
                    🏷️ <strong>ID សម្គាល់ផ្លូវការ៖</strong> សិស្សថ្មីនឹងរត់ចូលបញ្ជី <strong>«រងចាំ Test»</strong> ហើយទទួលបានលេខ ID បន្តស្វ័យប្រវត្តិក្រោយពេលប្រឡងជាប់ចូលរៀនផ្លូវការ។
                  </div>
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={submitting || (enrollMode === 'returning' && !selectedReturning)}
              style={{
                width: '100%',
                height: 52,
                borderRadius: 14,
                border: 'none',
                background:
                  submitting || (enrollMode === 'returning' && !selectedReturning)
                    ? '#94a3b8'
                    : enrollMode === 'returning'
                      ? 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)'
                      : 'linear-gradient(135deg, #0f766e 0%, #0d9488 100%)',
                color: '#ffffff',
                fontSize: 16.5,
                fontWeight: 800,
                fontFamily: 'inherit',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 9,
                cursor: submitting || (enrollMode === 'returning' && !selectedReturning) ? 'not-allowed' : 'pointer',
                boxShadow:
                  submitting || (enrollMode === 'returning' && !selectedReturning)
                    ? 'none'
                    : '0 8px 20px rgba(15, 118, 110, 0.28)'
              }}
            >
              {submitting ? <RefreshCw size={18} /> : <Send size={18} />}
              <span>
                {submitting
                  ? 'កំពុងបញ្ជូនព័ត៌មាន...'
                  : enrollMode === 'returning'
                    ? 'បញ្ជាក់បន្តការសិក្សា (សិស្សចាស់)'
                    : 'បញ្ជូនពាក្យសុំចូលរៀន (សិស្សថ្មី)'}
              </span>
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
