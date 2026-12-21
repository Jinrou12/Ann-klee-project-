import React, { useState, useEffect, useMemo } from 'react';
import {
  LayoutGrid,
  Lock,
  Unlock,
  Edit3,
  Eye,
  RefreshCw,
  ShieldCheck,
  AlertCircle,
  Monitor,
  Link2,
  ArrowLeft
} from 'lucide-react';
import ClassroomSeatingPlanner from './ClassroomSeatingPlanner';
import {
  fetchSeatingConfig,
  fetchSeatingStudentRoster,
  normalizeSeatingYear,
  normalizeSeatingGradeKey
} from '../utils/classroomSeating';
import { loadAuthSession } from '../utils/auth';
import { toKhmerDigits } from '../utils/khmerNumerals';
import { getBuddhistEra } from '../utils/khmerCalendar';

function detectIsMobileViewport() {
  if (typeof window === 'undefined') return false;
  const uaMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
  return uaMobile || window.innerWidth <= 920;
}

export default function PublicClassroomSeatingPage({
  year = '2026',
  initialGradeKey = '',
  prefillCode = ''
}) {
  const normYear = normalizeSeatingYear(year);
  const resolvedInitialGrade = initialGradeKey ? normalizeSeatingGradeKey(initialGradeKey) : 'k';

  const authSession = useMemo(() => loadAuthSession(), []);
  const isSchoolAdmin = authSession?.role === 'owner' || authSession?.role === 'admin';

  const [isMobile, setIsMobile] = useState(() => detectIsMobileViewport());
  const [loadedYear, setLoadedYear] = useState('');
  const loading = loadedYear !== normYear;
  const [cfg, setCfg] = useState({
    isOpen: true,
    allowPublicEdit: false,
    pinCode: '',
    pinScope: 'edit'
  });
  const [students, setStudents] = useState([]);

  // PIN gate state (for external visitors when `pinScope === 'all'` OR unlocking PC edit when `pinScope === 'edit'`)
  const [pinInput, setPinInput] = useState(() => String(prefillCode || '').trim());
  const [pinVerified, setPinVerified] = useState(false);
  const [pinError, setPinError] = useState('');
  const [showEditPinBox, setShowEditPinBox] = useState(false);

  // PC Edit Mode toggle (starts clean like Image 2; Admin or allowed PC teacher clicks "✏️ កែប្លង់" to open Studio!)
  const [pcEditActive, setPcEditActive] = useState(false);
  // Admin Link Manager drawer toggle right from the top bar (PC Admin only)
  const [adminLinkPanelOpen, setAdminLinkPanelOpen] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onResize = () => setIsMobile(detectIsMobileViewport());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    let alive = true;
    Promise.all([fetchSeatingConfig(normYear), fetchSeatingStudentRoster(normYear)])
      .then(([loadedCfg, loadedRoster]) => {
        if (!alive) return;
        const cleanCfg = {
          isOpen: loadedCfg?.isOpen !== false,
          allowPublicEdit: Boolean(loadedCfg?.allowPublicEdit),
          pinCode: String(loadedCfg?.pinCode || '').trim(),
          pinScope: loadedCfg?.pinScope === 'all' ? 'all' : 'edit'
        };
        setCfg(cleanCfg);
        setStudents(Array.isArray(loadedRoster) ? loadedRoster : []);
        if (cleanCfg.pinCode && prefillCode && String(prefillCode).trim() === cleanCfg.pinCode) {
          setPinVerified(true);
        }
        setLoadedYear(normYear);
      })
      .catch(() => {
        if (!alive) return;
        setLoadedYear(normYear);
      });
    return () => {
      alive = false;
    };
  }, [normYear, prefillCode]);

  const yNum = parseInt(normYear, 10) || 2026;
  const academicYearLabel = `ព.ស.${toKhmerDigits(getBuddhistEra(yNum))} • គ.ស.${toKhmerDigits(yNum)}-${toKhmerDigits(yNum + 1)}`;

  // Admin on PC bypasses public closed/PIN gates so they can always manage & edit the seating chart cleanly
  const isAdminOnPc = Boolean(isSchoolAdmin && !isMobile);
  const isLinkBlocked = !isAdminOnPc && !cfg.isOpen;
  const needsViewPin = !isAdminOnPc && Boolean(cfg.pinCode && cfg.pinScope === 'all' && !pinVerified);

  // STRICT DEVICE POLICY: Mobile NEVER edits (view, download PNG/PDF, Print ONLY!)
  const canPcUnlockEdit = Boolean(!isMobile && (isSchoolAdmin || cfg.allowPublicEdit));
  const needsEditPin = Boolean(!isSchoolAdmin && canPcUnlockEdit && cfg.pinCode && !pinVerified);
  const isEditingNow = Boolean(
    canPcUnlockEdit && pcEditActive && (isSchoolAdmin || !cfg.pinCode || pinVerified)
  );

  const handleSubmitPin = (e, { activateEdit = false } = {}) => {
    e.preventDefault();
    const entered = String(pinInput || '').trim();
    if (!entered) {
      setPinError('សូមបញ្ចូលកូដ PIN');
      return;
    }
    if (entered !== cfg.pinCode) {
      setPinError('កូដ PIN មិនត្រឹមត្រូវទេ សូមសាកល្បងម្ដងទៀត');
      return;
    }
    setPinError('');
    setPinVerified(true);
    setShowEditPinBox(false);
    if (activateEdit && canPcUnlockEdit) {
      setPcEditActive(true);
    }
  };

  if (loading) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 12,
          background: '#f8fafc',
          color: '#78350f',
          fontFamily: "'Kantumruy Pro', 'Khmer OS Siemreap', sans-serif",
          padding: 24
        }}
      >
        <img
          src="/logo-header.png"
          alt=""
          width={56}
          height={56}
          style={{ borderRadius: '50%', background: '#ffffff', padding: 3, boxShadow: '0 4px 14px rgba(120,53,15,0.18)' }}
        />
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 15 }}>
          <RefreshCw size={17} className="spin" />
          <span>កំពុងផ្ទុកប្លង់អង្គុយសមណសិស្ស...</span>
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#f1f5f9',
        color: '#0f172a',
        fontFamily: "'Kantumruy Pro', 'Khmer OS Siemreap', system-ui, sans-serif",
        display: 'flex',
        flexDirection: 'column'
      }}
    >
      {/* Official Branded Top Bar (Image 2 style + PC Admin Edit & Link Controls) */}
      <header
        style={{
          background: 'linear-gradient(135deg, #7c2d12 0%, #9a3412 52%, #b45309 100%)',
          color: '#ffffff',
          padding: isMobile ? '12px 14px' : isEditingNow ? '7px 14px' : '10px 18px',
          boxShadow: '0 4px 16px rgba(124, 45, 18, 0.22)',
          position: 'sticky',
          top: 0,
          zIndex: 50
        }}
      >
        <div
          style={{
            maxWidth: isMobile ? 1540 : '100%',
            margin: '0 auto',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 11, minWidth: 0 }}>
            {isSchoolAdmin && (
              <a
                href="/"
                title="ត្រឡប់ទៅប្រព័ន្ធរដ្ឋបាល"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  padding: isMobile ? '6px 8px' : '6px 10px',
                  borderRadius: 9,
                  background: 'rgba(255,255,255,0.16)',
                  border: '1px solid rgba(255,255,255,0.28)',
                  color: '#ffffff',
                  fontSize: 12,
                  fontWeight: 700,
                  textDecoration: 'none',
                  flexShrink: 0
                }}
              >
                <ArrowLeft size={14} />
                {!isMobile && <span>ត្រឡប់ទៅ App</span>}
              </a>
            )}
            <img
              src="/logo-header.png"
              alt=""
              width={isMobile ? 40 : 46}
              height={isMobile ? 40 : 46}
              style={{
                borderRadius: '50%',
                background: '#ffffff',
                padding: 2,
                boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
                flexShrink: 0
              }}
            />
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <LayoutGrid size={16} color="#fde68a" />
                <h1 style={{ margin: 0, fontSize: isMobile ? 14.5 : 17, fontWeight: 800, lineHeight: 1.3 }}>
                  ប្លង់អង្គុយសមណសិស្ស Online
                </h1>
                {isAdminOnPc && !cfg.isOpen && (
                  <span
                    style={{
                      fontSize: 10.6,
                      fontWeight: 800,
                      background: '#fee2e2',
                      color: '#b91c1c',
                      padding: '1px 7px',
                      borderRadius: 999
                    }}
                  >
                    Link សាធារណៈកំពុងបិទ
                  </span>
                )}
              </div>
              <div style={{ fontSize: isMobile ? 11.2 : 12.2, color: '#fef3c7', opacity: 0.94 }}>
                ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង • ឆ្នាំសិក្សា {academicYearLabel}
              </div>
            </div>
          </div>

          {/* Right Mode Indicator / PC Admin Controls (`✏️ កែប្លង់` & `🔗 កំណត់ Link`) */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {isMobile ? (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '5px 10px',
                  borderRadius: 999,
                  background: 'rgba(255,255,255,0.16)',
                  border: '1px solid rgba(255,255,255,0.28)',
                  fontSize: 11.4,
                  fontWeight: 700
                }}
              >
                <Eye size={13} />
                <span>មើល • Download • Print</span>
              </span>
            ) : !isLinkBlocked && !needsViewPin ? (
              <>
                {isAdminOnPc && (
                  <button
                    type="button"
                    onClick={() => setAdminLinkPanelOpen((v) => !v)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      padding: '7px 13px',
                      borderRadius: 9,
                      border: `1.5px solid ${adminLinkPanelOpen ? '#99f6e4' : 'rgba(255,255,255,0.42)'}`,
                      background: adminLinkPanelOpen ? '#ffffff' : 'rgba(15, 118, 110, 0.9)',
                      color: adminLinkPanelOpen ? '#0f766e' : '#ffffff',
                      fontSize: 12.5,
                      fontWeight: 800,
                      cursor: 'pointer'
                    }}
                  >
                    <Link2 size={15} />
                    <span>កំណត់ Link</span>
                  </button>
                )}

                {canPcUnlockEdit ? (
                  isEditingNow ? (
                    <button
                      type="button"
                      onClick={() => setPcEditActive(false)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        padding: '7px 13px',
                        borderRadius: 9,
                        border: '1.5px solid #fde68a',
                        background: '#ffffff',
                        color: '#92400e',
                        fontSize: 12.5,
                        fontWeight: 800,
                        cursor: 'pointer'
                      }}
                    >
                      <Eye size={15} />
                      <span>បិទផ្ទាំងកែ (មើលស្អាត)</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        if (needsEditPin) setShowEditPinBox((v) => !v);
                        else setPcEditActive(true);
                      }}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        padding: '7px 13px',
                        borderRadius: 9,
                        border: '1.5px solid #fde68a',
                        background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                        color: '#ffffff',
                        fontSize: 12.5,
                        fontWeight: 800,
                        cursor: 'pointer',
                        boxShadow: '0 2px 8px rgba(0,0,0,0.18)'
                      }}
                    >
                      {needsEditPin ? <Unlock size={15} /> : <Edit3 size={15} />}
                      <span>{needsEditPin ? 'កែប្លង់ (បញ្ចូល PIN)' : 'កែប្លង់'}</span>
                    </button>
                  )
                ) : (
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      padding: '6px 12px',
                      borderRadius: 999,
                      background: 'rgba(255,255,255,0.16)',
                      border: '1px solid rgba(255,255,255,0.28)',
                      fontSize: 12,
                      fontWeight: 700
                    }}
                  >
                    <Eye size={14} />
                    <span>របៀបមើល ទាញយក និង Print</span>
                  </span>
                )}
              </>
            ) : null}
          </div>
        </div>
      </header>

      {/* Main Content (PC uses full edge-to-edge viewport width so tools dock flush to screen edges) */}
      <main
        style={{
          flex: '1 1 auto',
          width: '100%',
          maxWidth: isMobile ? 1540 : '100%',
          margin: '0 auto',
          padding: isMobile ? '12px 10px 28px' : isEditingNow ? '8px 8px 10px' : '12px 14px 20px',
          boxSizing: 'border-box'
        }}
      >
        {isLinkBlocked ? (
          /* Link Closed Card (External Visitors Only) */
          <div
            style={{
              maxWidth: 460,
              margin: '54px auto',
              background: '#ffffff',
              borderRadius: 16,
              border: '1px solid #fecaca',
              padding: 28,
              textAlign: 'center',
              boxShadow: '0 10px 30px rgba(15,23,42,0.08)'
            }}
          >
            <div
              style={{
                width: 54,
                height: 54,
                borderRadius: '50%',
                background: '#fee2e2',
                color: '#dc2626',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 12
              }}
            >
              <Lock size={26} />
            </div>
            <h2 style={{ margin: '0 0 8px', fontSize: 18, fontWeight: 800, color: '#0f172a' }}>
              Link ប្លង់អង្គុយត្រូវបានបិទបណ្ដោះអាសន្ន
            </h2>
            <p style={{ margin: 0, fontSize: 13.5, color: '#64748b', lineHeight: 1.6 }}>
              សូមទាក់ទងគណៈគ្រប់គ្រងសាលា ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង ដើម្បីបើក Link ប្លង់អង្គុយឡើងវិញ។
            </p>
          </div>
        ) : needsViewPin ? (
          /* Full-Page View PIN Gate (External Visitors Only) */
          <div
            style={{
              maxWidth: 420,
              margin: '48px auto',
              background: '#ffffff',
              borderRadius: 16,
              border: '1px solid #cbd5e1',
              padding: 24,
              boxShadow: '0 12px 32px rgba(15,23,42,0.08)'
            }}
          >
            <div style={{ textAlign: 'center', marginBottom: 16 }}>
              <div
                style={{
                  width: 50,
                  height: 50,
                  borderRadius: '50%',
                  background: '#fef3c7',
                  color: '#b45309',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: 10
                }}
              >
                <ShieldCheck size={25} />
              </div>
              <h2 style={{ margin: '0 0 4px', fontSize: 17, fontWeight: 800 }}>
                បញ្ចូលកូដ PIN ដើម្បីបើកប្លង់អង្គុយ
              </h2>
              <p style={{ margin: 0, fontSize: 12.6, color: '#64748b' }}>
                Link នេះត្រូវបានការពារដោយកូដ PIN ពីសាលា
              </p>
            </div>

            <form onSubmit={(e) => handleSubmitPin(e, { activateEdit: false })} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <input
                type="password"
                autoFocus
                value={pinInput}
                onChange={(e) => {
                  setPinInput(e.target.value);
                  setPinError('');
                }}
                placeholder="បញ្ចូលកូដ PIN..."
                style={{
                  width: '100%',
                  padding: '11px 14px',
                  borderRadius: 10,
                  border: `1.5px solid ${pinError ? '#dc2626' : '#cbd5e1'}`,
                  fontSize: 16,
                  textAlign: 'center',
                  letterSpacing: 3,
                  fontWeight: 700,
                  boxSizing: 'border-box'
                }}
              />
              {pinError && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12.4, color: '#dc2626', fontWeight: 700 }}>
                  <AlertCircle size={14} />
                  <span>{pinError}</span>
                </div>
              )}
              <button
                type="submit"
                style={{
                  padding: '11px 16px',
                  borderRadius: 10,
                  border: 'none',
                  background: '#b45309',
                  color: '#ffffff',
                  fontSize: 14,
                  fontWeight: 800,
                  cursor: 'pointer'
                }}
              >
                បើកមើលប្លង់អង្គុយ
              </button>
            </form>
          </div>
        ) : (
          <>
            {/* Optional Inline PIN Box on PC when external teacher unlocks Edit Mode */}
            {!isMobile && showEditPinBox && needsEditPin && (
              <form
                onSubmit={(e) => handleSubmitPin(e, { activateEdit: true })}
                style={{
                  marginBottom: 12,
                  background: '#fffbeb',
                  border: '1.5px solid #f59e0b',
                  borderRadius: 12,
                  padding: '10px 14px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 10
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 700, color: '#78350f' }}>
                  <Monitor size={16} color="#b45309" />
                  <span>បញ្ចូលកូដ PIN ដើម្បីបើកសិទ្ធិកែប្លង់អង្គុយលើ PC៖</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                  <input
                    type="password"
                    autoFocus
                    value={pinInput}
                    onChange={(e) => {
                      setPinInput(e.target.value);
                      setPinError('');
                    }}
                    placeholder="កូដ PIN..."
                    style={{
                      width: 140,
                      padding: '6px 10px',
                      borderRadius: 8,
                      border: `1.5px solid ${pinError ? '#dc2626' : '#f59e0b'}`,
                      fontSize: 13.5,
                      fontWeight: 700
                    }}
                  />
                  <button
                    type="submit"
                    style={{
                      padding: '7px 14px',
                      borderRadius: 8,
                      border: 'none',
                      background: '#0f766e',
                      color: '#ffffff',
                      fontSize: 12.5,
                      fontWeight: 800,
                      cursor: 'pointer'
                    }}
                  >
                    ដោះសោកែប្លង់
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowEditPinBox(false)}
                    style={{
                      padding: '7px 10px',
                      borderRadius: 8,
                      border: '1px solid #cbd5e1',
                      background: '#ffffff',
                      color: '#475569',
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    បោះបង់
                  </button>
                </div>
                {pinError && (
                  <div style={{ width: '100%', fontSize: 12, color: '#dc2626', fontWeight: 700 }}>
                    ⚠️ {pinError}
                  </div>
                )}
              </form>
            )}

            <ClassroomSeatingPlanner
              students={students}
              activeYear={normYear}
              isMobile={isMobile}
              canEdit={isEditingNow}
              initialGradeKey={resolvedInitialGrade}
              showLinkManager={isAdminOnPc}
              hideInlineLinkButton
              externalLinkPanelOpen={adminLinkPanelOpen}
              onLinkPanelOpenChange={setAdminLinkPanelOpen}
              onConfigSaved={(saved) => setCfg(saved)}
              showTelegramExport={isAdminOnPc}
              updatedBy={isSchoolAdmin ? 'admin' : 'public_link'}
              compactHeader
            />
          </>
        )}
      </main>
    </div>
  );
}
