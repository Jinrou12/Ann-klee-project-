import React, { useState, useRef, useMemo } from 'react';
import {
  Camera,
  Upload,
  Trash2,
  X,
  User,
  Search,
  RefreshCw,
  AlertCircle,
  ZoomIn
} from 'lucide-react';
import {
  uploadPortrait4x6ToStorage,
  deletePhotoFromStorageByUrl,
  isValidPhotoSrc
} from '../utils/photoStorageService';
import { toKhmerDigits } from '../utils/khmerNumerals';

/**
 * Reusable 4x6 Portrait Photo Modal for Students (PC + Mobile /mp):
 * - Mode 1 (`singleStudent` provided): Focused 4x6 lightbox + quick Camera / Upload / Delete for 1 student.
 * - Mode 2 (`students` array provided): Full-grade 4x6 photo gallery grid with search, tap-to-zoom, and 1-tap Camera / Upload.
 */
export default function StudentPhotoGalleryModal({
  isOpen,
  onClose,
  title = 'រូបថត ៤×៦ សមណសិស្ស',
  singleStudent = null,
  students = [],
  canEdit = true,
  isMobile = false,
  useKhmerNumerals = true,
  onUpdatePhoto // (student, nextPhotoUrl) => void
}) {
  const [search, setSearch] = useState('');
  const [zoomedStudent, setZoomedStudent] = useState(null);
  const [uploadingId, setUploadingId] = useState(null);
  const [uploadError, setUploadError] = useState('');
  const activeTargetRef = useRef(null);
  const uploadInputRef = useRef(null);
  const cameraInputRef = useRef(null);

  const fmtNum = (n) => (useKhmerNumerals ? toKhmerDigits(n) : String(n));

  const filteredList = useMemo(() => {
    if (singleStudent) return [singleStudent];
    const q = String(search || '').trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        String(s?.name || '').toLowerCase().includes(q) ||
        String(s?.studentId || '').toLowerCase().includes(q)
    );
  }, [singleStudent, students, search]);

  if (!isOpen) return null;

  const focusStudent = singleStudent || zoomedStudent;
  const withPhotoCount = students.filter((s) => isValidPhotoSrc(s?.photoUrl)).length;

  const triggerPick = (student, useCamera = false) => {
    if (!canEdit || uploadingId) return;
    setUploadError('');
    activeTargetRef.current = student;
    if (useCamera) {
      cameraInputRef.current?.click();
    } else {
      uploadInputRef.current?.click();
    }
  };

  const handleFileChange = async (file) => {
    const target = activeTargetRef.current;
    if (!file || !target) return;
    const targetKey = target.id || target.name;
    setUploadingId(targetKey);
    setUploadError('');
    try {
      const oldUrl = target.photoUrl || '';
      const { publicUrl } = await uploadPortrait4x6ToStorage(file, {
        category: 'students',
        entityHint: target.studentId || target.id || 'student'
      });
      if (typeof onUpdatePhoto === 'function') {
        onUpdatePhoto(target, publicUrl);
      }
      if (zoomedStudent && (zoomedStudent.id === target.id || zoomedStudent.name === target.name)) {
        setZoomedStudent({ ...zoomedStudent, photoUrl: publicUrl });
      }
      if (oldUrl && oldUrl !== publicUrl) {
        deletePhotoFromStorageByUrl(oldUrl).catch(() => {});
      }
    } catch (err) {
      setUploadError(err?.message || '⚠️ មិនអាច Upload រូបថតបានទេ សូមសាកម្ដងទៀត!');
    } finally {
      setUploadingId(null);
      activeTargetRef.current = null;
    }
  };

  const handleDeletePhoto = (student) => {
    if (!canEdit || !student?.photoUrl) return;
    if (!window.confirm(`លុបរូបថត ៤×៦ របស់ «${student.name}» មែនទេ?`)) return;
    const oldUrl = student.photoUrl;
    if (typeof onUpdatePhoto === 'function') {
      onUpdatePhoto(student, '');
    }
    if (zoomedStudent && (zoomedStudent.id === student.id || zoomedStudent.name === student.name)) {
      setZoomedStudent({ ...zoomedStudent, photoUrl: '' });
    }
    deletePhotoFromStorageByUrl(oldUrl).catch(() => {});
  };

  return (
    <div
      className="no-print"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          if (zoomedStudent && !singleStudent) setZoomedStudent(null);
          else onClose?.();
        }
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 2300,
        background: 'rgba(15, 23, 42, 0.68)',
        display: 'flex',
        alignItems: isMobile ? 'flex-end' : 'center',
        justifyContent: 'center',
        padding: isMobile ? 0 : 16
      }}
    >
      {/* Hidden global file inputs for camera & gallery */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        style={{ display: 'none' }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) handleFileChange(f);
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
          if (f) handleFileChange(f);
        }}
      />

      {focusStudent ? (
        /* Single Student 4x6 Lightbox + Quick Upload Card */
        <div
          style={{
            width: '100%',
            maxWidth: isMobile ? '100%' : 390,
            background: '#ffffff',
            color: '#0f172a',
            borderRadius: isMobile ? '20px 20px 0 0' : 18,
            padding: isMobile ? '18px 16px 26px' : 22,
            boxShadow: '0 24px 60px rgba(15, 23, 42, 0.4)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 13
          }}
        >
          <div style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 16, fontWeight: 800, color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {focusStudent.name}
              </div>
              <div style={{ fontSize: 12, color: '#64748b' }}>
                {focusStudent.studentId ? `ID: ${focusStudent.studentId}` : 'មិនទាន់មាន ID'}
                {focusStudent.dob ? ` • កើត ${fmtNum(focusStudent.dob)}` : ''}
              </div>
            </div>
            <button
              type="button"
              onClick={() => (singleStudent ? onClose?.() : setZoomedStudent(null))}
              style={{ width: 34, height: 34, borderRadius: 9, border: '1px solid #e2e8f0', background: '#f8fafc', color: '#334155', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0 }}
            >
              <X size={18} />
            </button>
          </div>

          {uploadError && (
            <div style={{ width: '100%', background: '#fef2f2', border: '1.5px solid #f87171', color: '#b91c1c', borderRadius: 11, padding: '10px 12px', fontSize: 12.6, fontWeight: 700, display: 'flex', alignItems: 'flex-start', gap: 7, boxSizing: 'border-box' }}>
              <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{uploadError}</span>
            </div>
          )}

          <div
            style={{
              width: 210,
              height: 258,
              borderRadius: 12,
              border: isValidPhotoSrc(focusStudent.photoUrl) ? '2px solid #0f766e' : '2px dashed #94a3b8',
              background: '#f8fafc',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#94a3b8'
            }}
          >
            {uploadingId === (focusStudent.id || focusStudent.name) ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, color: '#0f766e' }}>
                <RefreshCw size={28} />
                <span style={{ fontSize: 12.5, fontWeight: 700 }}>កំពុង Upload រូប...</span>
              </div>
            ) : isValidPhotoSrc(focusStudent.photoUrl) ? (
              <img
                src={focusStudent.photoUrl}
                alt={focusStudent.name}
                crossOrigin="anonymous"
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              />
            ) : (
              <>
                <User size={46} />
                <span style={{ fontSize: 13, fontWeight: 700, marginTop: 6 }}>មិនទាន់មានរូបថត ៤×៦</span>
              </>
            )}
          </div>

          {canEdit && (
            <div style={{ width: '100%', display: 'flex', gap: 8 }}>
              <button
                type="button"
                disabled={Boolean(uploadingId)}
                onClick={() => triggerPick(focusStudent, true)}
                style={{
                  flex: 1,
                  height: 42,
                  borderRadius: 11,
                  border: 'none',
                  background: 'linear-gradient(135deg, #0f766e 0%, #0d9488 100%)',
                  color: '#ffffff',
                  fontSize: 13.5,
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  cursor: 'pointer'
                }}
              >
                <Camera size={16} /> ថតភ្លាម
              </button>
              <button
                type="button"
                disabled={Boolean(uploadingId)}
                onClick={() => triggerPick(focusStudent, false)}
                style={{
                  flex: 1,
                  height: 42,
                  borderRadius: 11,
                  border: '1.5px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#0f172a',
                  fontSize: 13.5,
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  cursor: 'pointer'
                }}
              >
                <Upload size={16} /> Upload រូប
              </button>
              {isValidPhotoSrc(focusStudent.photoUrl) && (
                <button
                  type="button"
                  disabled={Boolean(uploadingId)}
                  onClick={() => handleDeletePhoto(focusStudent)}
                  title="លុបរូបថត"
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 11,
                    border: '1.5px solid #fecaca',
                    background: '#fef2f2',
                    color: '#dc2626',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer'
                  }}
                >
                  <Trash2 size={16} />
                </button>
              )}
            </div>
          )}
        </div>
      ) : (
        /* Full-Grade 4x6 Photo Gallery Grid */
        <div
          style={{
            width: '100%',
            maxWidth: isMobile ? '100%' : 860,
            maxHeight: '90dvh',
            background: '#ffffff',
            color: '#0f172a',
            borderRadius: isMobile ? '20px 20px 0 0' : 18,
            padding: isMobile ? '16px 14px 22px' : '20px 22px',
            boxShadow: '0 24px 60px rgba(15, 23, 42, 0.4)',
            display: 'flex',
            flexDirection: 'column',
            gap: 12
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <div>
              <div style={{ fontSize: 16, fontWeight: 800, color: '#0f172a' }}>{title}</div>
              <div style={{ fontSize: 12.2, color: '#64748b' }}>
                មានរូបថត៖ <strong style={{ color: '#0f766e' }}>{fmtNum(withPhotoCount)} / {fmtNum(students.length)}</strong> អង្គ/នាក់ • ផ្ទុកលើ Supabase Storage
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              style={{ width: 34, height: 34, borderRadius: 9, border: '1px solid #e2e8f0', background: '#f8fafc', color: '#334155', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
            >
              <X size={18} />
            </button>
          </div>

          {uploadError && (
            <div style={{ background: '#fef2f2', border: '1.5px solid #f87171', color: '#b91c1c', borderRadius: 11, padding: '10px 12px', fontSize: 12.8, fontWeight: 700, display: 'flex', alignItems: 'flex-start', gap: 7 }}>
              <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{uploadError}</span>
            </div>
          )}

          <div style={{ position: 'relative' }}>
            <Search size={15} color="#64748b" style={{ position: 'absolute', left: 11, top: 11, pointerEvents: 'none' }} />
            <input
              type="text"
              placeholder="ស្វែងរកឈ្មោះ ឬ ID សម្គាល់..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ width: '100%', height: 38, padding: '0 12px 0 34px', borderRadius: 10, border: '1.5px solid #cbd5e1', fontSize: 13.5, fontFamily: 'inherit', boxSizing: 'border-box', background: '#f8fafc', color: '#0f172a' }}
            />
          </div>

          <div
            style={{
              overflowY: 'auto',
              display: 'grid',
              gridTemplateColumns: isMobile ? 'repeat(2, minmax(0, 1fr))' : 'repeat(auto-fill, minmax(150px, 1fr))',
              gap: 10,
              padding: '2px 2px 6px'
            }}
          >
            {filteredList.map((stu, idx) => {
              const stuKey = stu.id || stu.name;
              const isBusy = uploadingId === stuKey;
              const hasPhoto = isValidPhotoSrc(stu.photoUrl);
              return (
                <div
                  key={stuKey}
                  style={{
                    background: '#f8fafc',
                    border: hasPhoto ? '1.5px solid #99f6e4' : '1px solid #e2e8f0',
                    borderRadius: 12,
                    padding: 9,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 7
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setZoomedStudent(stu)}
                    style={{
                      width: 86,
                      height: 106,
                      borderRadius: 9,
                      border: hasPhoto ? '1.5px solid #0f766e' : '1.5px dashed #cbd5e1',
                      background: '#ffffff',
                      overflow: 'hidden',
                      padding: 0,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      position: 'relative',
                      color: '#94a3b8'
                    }}
                    title="ចុចមើលធំ"
                  >
                    {isBusy ? (
                      <RefreshCw size={20} color="#0f766e" />
                    ) : hasPhoto ? (
                      <>
                        <img
                          src={stu.photoUrl}
                          alt={stu.name}
                          crossOrigin="anonymous"
                          loading="lazy"
                          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                        />
                        <span style={{ position: 'absolute', right: 4, bottom: 4, width: 20, height: 20, borderRadius: 6, background: 'rgba(15,23,42,0.58)', color: '#ffffff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                          <ZoomIn size={11} />
                        </span>
                      </>
                    ) : (
                      <>
                        <User size={26} />
                        <span style={{ fontSize: 10, fontWeight: 700, marginTop: 3 }}>៤×៦</span>
                      </>
                    )}
                  </button>

                  <div style={{ textAlign: 'center', width: '100%', minWidth: 0 }}>
                    <div style={{ fontSize: 12.3, fontWeight: 800, color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {fmtNum(idx + 1)}. {stu.name}
                    </div>
                    <div style={{ fontSize: 10.8, color: '#64748b' }}>
                      {stu.studentId ? `ID: ${stu.studentId}` : 'គ្មាន ID'}
                    </div>
                  </div>

                  {canEdit && (
                    <div style={{ display: 'flex', gap: 4, width: '100%' }}>
                      <button
                        type="button"
                        disabled={Boolean(uploadingId)}
                        onClick={() => triggerPick(stu, true)}
                        style={{ flex: 1, height: 28, borderRadius: 7, border: 'none', background: '#0f766e', color: '#ffffff', fontSize: 11, fontWeight: 700, fontFamily: 'inherit', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 3, cursor: 'pointer' }}
                        title="ថតរូបភ្លាម"
                      >
                        <Camera size={12} /> ថត
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(uploadingId)}
                        onClick={() => triggerPick(stu, false)}
                        style={{ flex: 1, height: 28, borderRadius: 7, border: '1px solid #cbd5e1', background: '#ffffff', color: '#0f172a', fontSize: 11, fontWeight: 700, fontFamily: 'inherit', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 3, cursor: 'pointer' }}
                        title="Upload រូប"
                      >
                        <Upload size={12} /> Upload
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
