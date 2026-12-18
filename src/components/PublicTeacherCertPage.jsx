import React, { useState, useEffect, useMemo } from 'react';
import {
  Award,
  CheckCircle2,
  Lock,
  AlertCircle,
  User,
  MapPin,
  Briefcase,
  Send,
  RefreshCw,
  Edit3
} from 'lucide-react';
import A4SheetScaler from './A4SheetScaler';
import AdminBlueprintSheet from './AdminBlueprintSheet';
import PublicFormValidationPopup, { scrollAndFocusPublicField } from './PublicFormValidationPopup';
import MobileCustomSelect from './mobile/MobileCustomSelect';
import { TEACHER_ROLE_OPTIONS, buildTeacherCertificateBlueprint } from '../utils/adminDocBlueprint';
import {
  fetchTeacherHrConfig,
  submitOnlineTeacherCertificate,
  formatCertDobFromParts,
  composeKhmerAddress
} from '../utils/teacherOnlineIntake';
import { KHMER_SOLAR_MONTHS, getLiveTodayKhmerDates } from '../utils/khmerCalendar';
import { toKhmerDigits } from '../utils/khmerNumerals';

const GENDER_OPTIONS = ['បព្វជិត', 'ប្រុស', 'ស្រី'];
const POSITION_QUICK_CHIPS = TEACHER_ROLE_OPTIONS.map((o) => o.fullLabel);
const DAYS_LIST = Array.from({ length: 31 }, (_, i) => i + 1);
const CURRENT_YEAR = new Date().getFullYear();
const BIRTH_YEARS_LIST = Array.from({ length: 58 }, (_, i) => CURRENT_YEAR - 16 - i);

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

export default function PublicTeacherCertPage({ year = '2026', prefillCode = '' }) {
  const yearKh = toKhmerDigits(year);
  const [config, setConfig] = useState(null);
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [pinInput, setPinInput] = useState(prefillCode || '');
  const [pinUnlocked, setPinUnlocked] = useState(false);
  const [pinError, setPinError] = useState('');

  const [nameKh, setNameKh] = useState('');
  const [nameLatin, setNameLatin] = useState('');
  const [gender, setGender] = useState('');
  const [dobDay, setDobDay] = useState('');
  const [dobMonth, setDobMonth] = useState('');
  const [dobYear, setDobYear] = useState('');

  const [birthVillage, setBirthVillage] = useState('');
  const [birthCommune, setBirthCommune] = useState('');
  const [birthDistrict, setBirthDistrict] = useState('');
  const [birthProvince, setBirthProvince] = useState('កំពង់ចាម');

  const [sameAsBirth, setSameAsBirth] = useState(false);
  const [curVillage, setCurVillage] = useState('');
  const [curCommune, setCurCommune] = useState('');
  const [curDistrict, setCurDistrict] = useState('');
  const [curProvince, setCurProvince] = useState('កំពង់ចាម');

  const [position, setPosition] = useState('គ្រូបង្រៀនកិច្ចសន្យា');

  const [errors, setErrors] = useState({});
  const [validationPopupItems, setValidationPopupItems] = useState([]);
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedResult, setSubmittedResult] = useState(null);
  const [editingMeta, setEditingMeta] = useState(null);

  const [liveDates] = useState(() => getLiveTodayKhmerDates(new Date(), { useKhmerNumerals: true }));

  useEffect(() => {
    document.title = `ស្នើសុំលិខិតបញ្ជាក់រដ្ឋបាលគ្រូ ${yearKh} — ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង`;
  }, [yearKh]);

  useEffect(() => {
    let alive = true;
    fetchTeacherHrConfig('certificate', year)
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

  const computedDob = useMemo(() => formatCertDobFromParts(dobDay, dobMonth, dobYear), [dobDay, dobMonth, dobYear]);

  const effectiveBirthPlace = useMemo(
    () =>
      composeKhmerAddress({
        village: birthVillage,
        commune: birthCommune,
        district: birthDistrict,
        province: birthProvince
      }),
    [birthVillage, birthCommune, birthDistrict, birthProvince]
  );

  const effectiveCurrentAddress = useMemo(() => {
    if (sameAsBirth) return effectiveBirthPlace;
    return composeKhmerAddress({
      village: curVillage,
      commune: curCommune,
      district: curDistrict,
      province: curProvince
    });
  }, [sameAsBirth, effectiveBirthPlace, curVillage, curCommune, curDistrict, curProvince]);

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
    if (!nameKh.trim()) {
      nextErr.nameKh = 'សូមបញ្ចូលគោត្តនាម-នាមជាភាសាខ្មែរ';
      missing.push({ key: 'nameKh', label: 'នាមត្រកូល និងនាមខ្លួន (ខ្មែរ)', message: nextErr.nameKh });
    }
    if (!gender) {
      nextErr.gender = 'សូមជ្រើសរើសភេទ';
      missing.push({ key: 'gender', label: 'ភេទ', message: nextErr.gender });
    }
    if (!computedDob) {
      nextErr.dob = 'សូមជ្រើសរើសថ្ងៃ ខែ ឆ្នាំកំណើតឱ្យគ្រប់';
      missing.push({ key: 'dob', label: 'ថ្ងៃ ខែ ឆ្នាំកំណើត', message: nextErr.dob });
    }
    if (!position.trim()) {
      nextErr.position = 'សូមជ្រើសរើស ឬវាយមុខតំណែង';
      missing.push({ key: 'position', label: 'មុខតំណែង', message: nextErr.position });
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
    const sigKey = `cert|${nameKh.trim()}|${computedDob}|${year}`;
    if (!isEditingExisting) {
      try {
        const lastRaw = sessionStorage.getItem('ann_klee_last_cert_submit');
        if (lastRaw) {
          const last = JSON.parse(lastRaw);
          if (last.sig === sigKey && Date.now() - last.at < 30000) {
            setSubmitError('សំណើនេះទើបតែបានបញ្ជូនរួចហើយ! សូមរង់ចាំបន្តិចបើចង់ផ្ញើម្ដងទៀត។');
            return;
          }
        }
      } catch {
        // ignore
      }
    }

    setSubmitting(true);
    try {
      const latestCfg = await fetchTeacherHrConfig('certificate', year);
      if (latestCfg && latestCfg.isOpen === false) {
        setConfig(latestCfg);
        setSubmitError('សុំទោស! ប្រព័ន្ធទទួលសំណើលិខិតបញ្ជាក់ត្រូវបានបិទបណ្ដោះអាសន្នហើយ។');
        setSubmitting(false);
        return;
      }

      const result = await submitOnlineTeacherCertificate(
        {
          nameKh: nameKh.trim(),
          nameLatin: nameLatin.trim().toUpperCase(),
          gender,
          dob: computedDob,
          birthPlace: effectiveBirthPlace,
          currentAddress: effectiveCurrentAddress,
          position: position.trim(),
          ...(editingMeta?.submittedAt ? { submittedAt: editingMeta.submittedAt } : {})
        },
        {
          year,
          existingSubmissionId: editingMeta?.submissionId || '',
          existingRecordId: editingMeta?.recordId || ''
        }
      );

      try {
        sessionStorage.setItem('ann_klee_last_cert_submit', JSON.stringify({ sig: sigKey, at: Date.now() }));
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

  const handleReset = () => {
    setSubmittedResult(null);
    setEditingMeta(null);
    setNameKh('');
    setNameLatin('');
    setGender('');
    setDobDay('');
    setDobMonth('');
    setDobYear('');
    setBirthVillage('');
    setBirthCommune('');
    setBirthDistrict('');
    setBirthProvince('កំពង់ចាម');
    setSameAsBirth(false);
    setCurVillage('');
    setCurCommune('');
    setCurDistrict('');
    setCurProvince('កំពង់ចាម');
    setPosition('គ្រូបង្រៀនកិច្ចសន្យា');
    setErrors({});
    setSubmitError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const submittedBlueprint = useMemo(() => {
    if (!submittedResult?.record) return null;
    return buildTeacherCertificateBlueprint(submittedResult.record, { activeYear: year, useKhmerNumerals: true });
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
            ស្នើសុំលិខិតបញ្ជាក់រដ្ឋបាលគ្រូ ឆ្នាំ{yearKh}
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
            <Award size={13.5} />
            <span>វិញ្ញាបនបត្ររដ្ឋបាលគ្រូ — រត់ចូលប្រព័ន្ធសាលាស្វ័យប្រវត្តិ</span>
          </div>
        </div>
      </header>

      <main style={{ maxWidth: submittedResult ? 860 : 620, margin: '-14px auto 0', padding: '0 14px' }}>
        {loadingConfig ? (
          <div style={{ ...sectionCardStyle, alignItems: 'center', padding: '42px 20px', textAlign: 'center' }}>
            <RefreshCw size={28} color="#be123c" style={{ animation: 'agyPublicSpin 1s linear infinite' }} />
            <div style={{ fontSize: 14.5, fontWeight: 700, color: '#475569' }}>កំពុងបើកទម្រង់ស្នើសុំលិខិតបញ្ជាក់...</div>
          </div>
        ) : config && config.isOpen === false ? (
          <div style={{ ...sectionCardStyle, alignItems: 'center', padding: '38px 20px', textAlign: 'center' }}>
            <div style={{ width: 58, height: 58, borderRadius: '50%', background: '#fee2e2', color: '#dc2626', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Lock size={28} />
            </div>
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#0f172a' }}>
              ប្រព័ន្ធទទួលសំណើត្រូវបានបិទបណ្ដោះអាសន្ន
            </h2>
            <p style={{ margin: 0, fontSize: 14, color: '#475569', lineHeight: 1.7 }}>
              សូមអភ័យទោស! តំណភ្ជាប់ស្នើសុំលិខិតបញ្ជាក់រដ្ឋបាលគ្រូសម្រាប់ឆ្នាំ {yearKh} ត្រូវបានបិទបណ្ដោះអាសន្ន។ សូមទំនាក់ទំនងការិយាល័យសាលា។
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
              បើកទម្រង់ស្នើសុំ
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
                      {submittedResult.isUpdate ? 'បានកែសម្រួលលិខិតបញ្ជាក់រួចរាល់!' : 'បានបញ្ជូនសំណើលិខិតបញ្ជាក់រួចរាល់!'}
                    </h2>
                    <div style={{ fontSize: 12.6, color: '#475569', marginTop: 2 }}>
                      សូមពិនិត្យក្រដាសវិញ្ញាបនបត្ររដ្ឋបាលខាងក្រោម — បើឃើញខុស អាចចុច «កែព័ត៌មានម្ដងទៀត» បានភ្លាម។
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
                    + ស្នើសុំថ្មី
                  </button>
                </div>
              </div>
            </div>

            <div style={{ background: '#e2e8f0', borderRadius: 16, padding: '14px 8px', border: '1px solid #cbd5e1' }}>
              <A4SheetScaler orientation="portrait">
                <AdminBlueprintSheet id="public-teacher-cert-a4" blueprint={submittedBlueprint} />
              </A4SheetScaler>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {editingMeta?.submissionId && (
              <div style={{ background: '#fffbeb', border: '1.5px solid #f59e0b', color: '#92400e', borderRadius: 13, padding: '11px 14px', fontSize: 13.2, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 9 }}>
                <Edit3 size={17} style={{ flexShrink: 0 }} />
                <span>កំពុងកែសម្រួលសំណើដែលបានដាក់ — ពេលរក្សាទុក ប្រព័ន្ធនឹង Update លើក្រដាសដដែល (មិនស្ទួន)។</span>
              </div>
            )}
            {submitError && (
              <div style={{ background: '#fef2f2', border: '1.5px solid #fca5a5', color: '#b91c1c', borderRadius: 13, padding: '12px 14px', fontSize: 13.5, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 9 }}>
                <AlertCircle size={18} style={{ flexShrink: 0 }} />
                <span>{submitError}</span>
              </div>
            )}

            {/* Section 1: Personal Info */}
            <div style={sectionCardStyle}>
              <SectionTitle icon={User} number="១" title="ព័ត៌មានផ្ទាល់ខ្លួនគ្រូ" />

              <div data-field-key="nameKh">
                <label style={fieldLabelStyle}>
                  នាមត្រកូល និងនាមខ្លួន (ខ្មែរ) <span style={{ color: '#dc2626' }}>*</span>
                </label>
                <input
                  type="text"
                  placeholder="ឧ. យូ ផានិត"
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
                <label style={fieldLabelStyle}>អក្សរឡាតាំង (អង់គ្លេស)</label>
                <input
                  type="text"
                  placeholder="ឧ. YOU PHANIT"
                  value={nameLatin}
                  onChange={(e) => setNameLatin(e.target.value.toUpperCase())}
                  style={fieldInputStyle(false)}
                />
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
            </div>

            {/* Section 2: Birth Place & Current Address */}
            <div style={sectionCardStyle}>
              <SectionTitle icon={MapPin} number="២" title="ទីកន្លែងកំណើត និងអាសយដ្ឋានបច្ចុប្បន្ន" />

              <div style={{ fontSize: 13, fontWeight: 800, color: '#be123c' }}>ទីកន្លែងកំណើត៖</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label style={fieldLabelStyle}>ភូមិកំណើត</label>
                  <input type="text" placeholder="ឈ្មោះភូមិ" value={birthVillage} onChange={(e) => setBirthVillage(e.target.value)} style={fieldInputStyle(false)} />
                </div>
                <div>
                  <label style={fieldLabelStyle}>ឃុំ / សង្កាត់កំណើត</label>
                  <input type="text" placeholder="ឈ្មោះឃុំ/សង្កាត់" value={birthCommune} onChange={(e) => setBirthCommune(e.target.value)} style={fieldInputStyle(false)} />
                </div>
                <div>
                  <label style={fieldLabelStyle}>ស្រុក / ក្រុងកំណើត</label>
                  <input type="text" placeholder="ឈ្មោះស្រុក/ក្រុង" value={birthDistrict} onChange={(e) => setBirthDistrict(e.target.value)} style={fieldInputStyle(false)} />
                </div>
                <div>
                  <label style={fieldLabelStyle}>ខេត្ត / រាជធានីកំណើត</label>
                  <input type="text" placeholder="ឧ. កំពង់ចាម" value={birthProvince} onChange={(e) => setBirthProvince(e.target.value)} style={fieldInputStyle(false)} />
                </div>
              </div>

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
                <>
                  <div style={{ fontSize: 13, fontWeight: 800, color: '#be123c' }}>អាសយដ្ឋានបច្ចុប្បន្ន៖</div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <div>
                      <label style={fieldLabelStyle}>ភូមិបច្ចុប្បន្ន</label>
                      <input type="text" placeholder="ឈ្មោះភូមិ" value={curVillage} onChange={(e) => setCurVillage(e.target.value)} style={fieldInputStyle(false)} />
                    </div>
                    <div>
                      <label style={fieldLabelStyle}>ឃុំ / សង្កាត់បច្ចុប្បន្ន</label>
                      <input type="text" placeholder="ឈ្មោះឃុំ/សង្កាត់" value={curCommune} onChange={(e) => setCurCommune(e.target.value)} style={fieldInputStyle(false)} />
                    </div>
                    <div>
                      <label style={fieldLabelStyle}>ស្រុក / ក្រុងបច្ចុប្បន្ន</label>
                      <input type="text" placeholder="ឈ្មោះស្រុក/ក្រុង" value={curDistrict} onChange={(e) => setCurDistrict(e.target.value)} style={fieldInputStyle(false)} />
                    </div>
                    <div>
                      <label style={fieldLabelStyle}>ខេត្ត / រាជធានីបច្ចុប្បន្ន</label>
                      <input type="text" placeholder="ឧ. កំពង់ចាម" value={curProvince} onChange={(e) => setCurProvince(e.target.value)} style={fieldInputStyle(false)} />
                    </div>
                  </div>
                </>
              )}

              {effectiveCurrentAddress && (
                <div style={{ fontSize: 12.6, color: '#475569', background: '#f8fafc', padding: '8px 11px', borderRadius: 9, border: '1px solid #e2e8f0' }}>
                  <strong>អាសយដ្ឋានលើលិខិត៖</strong> {effectiveCurrentAddress}
                </div>
              )}
            </div>

            {/* Section 3: Position */}
            <div style={sectionCardStyle}>
              <SectionTitle icon={Briefcase} number="៣" title="មុខតំណែង និងកាលបរិច្ឆេទ" />

              <div data-field-key="position">
                <label style={fieldLabelStyle}>
                  មុខតំណែង <span style={{ color: '#dc2626' }}>*</span>
                </label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                  {POSITION_QUICK_CHIPS.map((chip) => {
                    const active = position === chip;
                    return (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => {
                          setPosition(chip);
                          if (errors.position) setErrors((p) => ({ ...p, position: '' }));
                        }}
                        style={{
                          padding: '6px 12px',
                          borderRadius: 999,
                          border: `1.5px solid ${active ? '#be123c' : '#cbd5e1'}`,
                          background: active ? '#fff1f2' : '#f8fafc',
                          color: active ? '#be123c' : '#334155',
                          fontSize: 12.8,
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
                  placeholder="ឬវាយមុខតំណែងផ្សេងទៀត..."
                  value={position}
                  onChange={(e) => {
                    setPosition(e.target.value);
                    if (errors.position) setErrors((p) => ({ ...p, position: '' }));
                  }}
                  style={fieldInputStyle(Boolean(errors.position))}
                />
                {errors.position && <div style={{ fontSize: 12, color: '#dc2626', marginTop: 4 }}>{errors.position}</div>}
              </div>

              <div style={{ fontSize: 12.2, color: '#64748b', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 10, padding: '9px 12px', lineHeight: 1.6 }}>
                📅 <strong>ថ្ងៃស្នើសុំ (បំពេញស្វ័យប្រវត្តិ)៖</strong> {liveDates.lunarDateText} — {liveDates.solarDatePlace}
                <br />
                🔒 <em>លេខលិខិតផ្លូវការនឹងត្រូវចុះដោយរដ្ឋបាលសាលាពេលចេញលិខិត។</em>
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
                  ? 'កំពុងបញ្ជូនសំណើ...'
                  : editingMeta?.submissionId
                    ? 'រក្សាទុកការកែសម្រួល និងមើលក្រដាស'
                    : 'បញ្ជូនសំណើសុំលិខិតបញ្ជាក់'}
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
