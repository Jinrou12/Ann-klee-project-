import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Camera,
  Upload,
  RotateCw,
  RefreshCw,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  ZoomIn,
  X,
  Lock
} from 'lucide-react';
import { fileToBase64, rotateImageDataUrl } from '../utils/ocrCore';
import {
  scanStudentDocumentImage,
  calculateAgeFromDob
} from '../utils/birthCertOcrEngine';
import { uploadDocumentPhotoToStorage } from '../utils/photoStorageService';
import { toKhmerDigits, toArabicDigits } from '../utils/khmerNumerals';

const GRADE_OPTIONS = [
  { id: 'k', label: 'ថ្នាក់មត្តេយ្យ', short: 'មត្តេយ្យ' },
  { id: 'g1', label: 'ថ្នាក់ទី១', short: 'ទី១' },
  { id: 'g2', label: 'ថ្នាក់ទី២', short: 'ទី២' },
  { id: 'g3', label: 'ថ្នាក់ទី៣', short: 'ទី៣' }
];

const labelStyle = {
  display: 'block',
  fontSize: 11.5,
  fontWeight: 700,
  color: '#475569',
  marginBottom: 3
};

const fieldStyle = {
  width: '100%',
  height: 35,
  padding: '0 9px',
  borderRadius: 8,
  border: '1px solid #cbd5e1',
  background: '#ffffff',
  color: '#0f172a',
  fontSize: 13,
  fontFamily: 'inherit',
  boxSizing: 'border-box'
};

function normalizeNameKey(name = '') {
  return String(name || '')
    .replace(/[\u200B-\u200D\uFEFF\s]+/g, '')
    .trim()
    .toLowerCase();
}

export default function BirthCertificateScanPanel({
  queue = [],
  setQueue,
  defaultGradeKey = 'k',
  gradesData = { k: [], g1: [], g2: [], g3: [] },
  activeYear = '2026',
  useKhmerNumerals = true,
  isMobile = false,
  canEdit = true,
  onCommitProfiles = null,
  onJumpToGrade = null
}) {
  const [isDragging, setIsDragging] = useState(false);
  const [zoomItemId, setZoomItemId] = useState(null);
  const [scanDocMode, setScanDocMode] = useState('auto'); // 'auto' | 'enroll_form' | 'birth_cert'
  const [committingIds, setCommittingIds] = useState(() => new Set());

  const cameraInputRef = useRef(null);
  const galleryInputRef = useRef(null);
  const processingIdsRef = useRef(new Set());
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const fmtNum = useCallback(
    (n) => (useKhmerNumerals ? toKhmerDigits(n) : String(n)),
    [useKhmerNumerals]
  );

  const yNum = parseInt(toArabicDigits(String(activeYear || '2026')), 10) || 2026;

  // Map existing student names across all 4 grades for instant duplicate alerts
  const existingRosterMap = useMemo(() => {
    const map = new Map();
    GRADE_OPTIONS.forEach((g) => {
      (gradesData?.[g.id] || []).forEach((r) => {
        const key = normalizeNameKey(r.name);
        if (key && !map.has(key)) {
          map.set(key, { gradeId: g.id, gradeLabel: g.label, dob: r.dob || '' });
        }
      });
    });
    return map;
  }, [gradesData]);

  const runScanForItem = useCallback(
    async (itemId, dataUrl, fileSize, { skipAutoOrient = false, monkDefault = true, scanMode = 'auto' } = {}) => {
      if (processingIdsRef.current.has(itemId)) return;
      processingIdsRef.current.add(itemId);

      const patchItem = (updater) => {
        if (!mountedRef.current) return;
        setQueue((prev) =>
          prev.map((it) => (it.id === itemId ? (typeof updater === 'function' ? updater(it) : { ...it, ...updater }) : it))
        );
      };

      patchItem({ status: 'scanning', stage: skipAutoOrient ? 'reading' : 'orienting', error: '' });

      try {
        const res = await scanStudentDocumentImage({
          dataUrl,
          originalFileSizeBytes: fileSize || 0,
          referenceYear: yNum,
          scanMode,
          monkMaleDefault: monkDefault,
          skipAutoOrient,
          onStage: (stage) => patchItem({ stage })
        });

        patchItem((prev) => ({
          ...prev,
          status: 'ready',
          stage: 'done',
          error: '',
          previewUrl: res.rotatedDataUrl || prev.previewUrl,
          rotatedDegrees: res.rotatedDegrees || 0,
          docType: res.docType || 'birth_cert',
          docKind: res.docKind || (res.docType === 'enroll_form' ? 'ពាក្យសុំចុះឈ្មោះ' : 'សំបុត្រកំណើត'),
          gradeKey: res.detectedGradeKey || prev.gradeKey,
          rawGender: res.rawGender || '',
          fatherName: res.fatherName || '',
          motherName: res.motherName || '',
          profile: {
            ...res.profile,
            fatherName: res.fatherName || res.profile?.fatherName || '',
            motherName: res.motherName || res.profile?.motherName || '',
            status: prev.defaultStatus || 'ថ្មី'
          }
        }));
      } catch (err) {
        patchItem({
          status: 'error',
          stage: 'error',
          error: err?.message || 'មិនអាចអានឯកសារបានទេ — សូមសាកម្ដងទៀត'
        });
      } finally {
        processingIdsRef.current.delete(itemId);
      }
    },
    [setQueue, yNum]
  );

  const enqueueFiles = useCallback(
    async (rawFiles) => {
      if (!canEdit) return;
      const files = Array.from(rawFiles || []).filter((f) => f && /^image\//i.test(f.type || 'image/jpeg'));
      if (files.length === 0) return;

      const modeForBatch = scanDocMode;
      const created = [];
      for (const file of files) {
        try {
          const dataUrl = await fileToBase64(file);
          const id = `bc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
          created.push({
            id,
            fileName: file.name || 'student-doc.jpg',
            fileSize: file.size || 0,
            previewUrl: dataUrl,
            rotatedDegrees: 0,
            status: 'scanning',
            stage: 'orienting',
            error: '',
            docType: modeForBatch === 'enroll_form' ? 'enroll_form' : 'birth_cert',
            docKind: modeForBatch === 'enroll_form' ? 'ពាក្យសុំចុះឈ្មោះ' : 'សំបុត្រកំណើត',
            rawGender: '',
            fatherName: '',
            motherName: '',
            gradeKey: defaultGradeKey,
            defaultStatus: 'ថ្មី',
            profile: {
              name: '',
              nameLatin: '',
              gender: 'បព្វជិត',
              monkRank: '',
              vassa: '',
              templeName: '',
              templeVillage: '',
              templeCommune: '',
              templeDistrict: '',
              templeProvince: '',
              monkDocType: '',
              monkDocNo: '',
              studentRole: '',
              studyPlace: '',
              status: 'ថ្មី',
              dob: '',
              age: '',
              village: '',
              commune: '',
              district: '',
              province: '',
              fatherName: '',
              motherName: '',
              guardianPhone: '',
              guardianPhoneOwner: 'parents',
              secondaryPhone: '',
              secondaryPhoneOwner: 'abbot',
              thirdPhone: '',
              thirdPhoneOwner: 'abbot'
            }
          });
        } catch {
          // Skip unreadable file cleanly
        }
      }

      if (created.length === 0 || !mountedRef.current) return;
      setQueue((prev) => [...created, ...prev]);

      // Process up to 2 documents concurrently for crisp speed without rate-limit spikes
      const concurrency = 2;
      let cursor = 0;
      const worker = async () => {
        while (cursor < created.length) {
          const next = created[cursor++];
          await runScanForItem(next.id, next.previewUrl, next.fileSize, {
            skipAutoOrient: false,
            monkDefault: true,
            scanMode: modeForBatch
          });
        }
      };
      await Promise.all(Array.from({ length: Math.min(concurrency, created.length) }, worker));
    },
    [canEdit, defaultGradeKey, runScanForItem, scanDocMode, setQueue]
  );

  // PC Clipboard Ctrl+V image paste support
  useEffect(() => {
    if (isMobile || !canEdit) return undefined;
    const onPaste = (e) => {
      const tag = (e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      const items = Array.from(e.clipboardData?.items || []);
      const imgFiles = items
        .filter((it) => it.kind === 'file' && /^image\//i.test(it.type))
        .map((it) => it.getAsFile())
        .filter(Boolean);
      if (imgFiles.length > 0) {
        e.preventDefault();
        enqueueFiles(imgFiles);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [isMobile, canEdit, enqueueFiles]);

  const handleUpdateField = (itemId, field, value) => {
    setQueue((prev) =>
      prev.map((it) => {
        if (it.id !== itemId) return it;
        const nextProfile = { ...it.profile, [field]: value };
        if (field === 'dob') {
          const autoAge = calculateAgeFromDob(value, yNum);
          if (autoAge) nextProfile.age = autoAge;
        }
        return { ...it, profile: nextProfile };
      })
    );
  };

  const handleUpdateGrade = (itemId, nextGradeKey) => {
    setQueue((prev) => prev.map((it) => (it.id === itemId ? { ...it, gradeKey: nextGradeKey } : it)));
  };

  const handleUpdateDocType = (itemId, nextDocType) => {
    setQueue((prev) =>
      prev.map((it) =>
        it.id === itemId
          ? {
              ...it,
              docType: nextDocType,
              docKind: nextDocType === 'enroll_form' ? 'ពាក្យសុំចុះឈ្មោះ' : 'សំបុត្រកំណើត'
            }
          : it
      )
    );
  };

  const handleRotateAndRescan = async (item, rescanAfter = true) => {
    if (!item?.previewUrl || processingIdsRef.current.has(item.id)) return;
    const rot = await rotateImageDataUrl(item.previewUrl, 90, 1600);
    const nextUrl = rot?.dataUrl || item.previewUrl;
    setQueue((prev) =>
      prev.map((it) =>
        it.id === item.id ? { ...it, previewUrl: nextUrl, rotatedDegrees: (it.rotatedDegrees + 90) % 360 } : it
      )
    );
    if (rescanAfter) {
      await runScanForItem(item.id, nextUrl, item.fileSize, {
        skipAutoOrient: true,
        monkDefault: true,
        scanMode: item.docType === 'enroll_form' ? 'enroll_form' : scanDocMode
      });
    }
  };

  const handleRemoveItem = (itemId) => {
    setQueue((prev) => prev.filter((it) => it.id !== itemId));
    if (zoomItemId === itemId) setZoomItemId(null);
  };

  const prepareCommitEntryWithPhoto = async (item) => {
    const trimmedName = String(item?.profile?.name || '').trim();
    const isEnrollDoc = item?.docType === 'enroll_form';
    let uploadedDocUrl = '';
    if (item?.previewUrl) {
      try {
        const res = await uploadDocumentPhotoToStorage(item.previewUrl, {
          category: 'students',
          entityHint: `scan_${isEnrollDoc ? 'enroll' : 'birthcert'}`
        });
        uploadedDocUrl = res?.publicUrl || '';
      } catch {
        // Non-blocking: still commit the extracted profile text even if Storage is unreachable
      }
    }
    return {
      gradeKey: item.gradeKey || defaultGradeKey,
      docType: isEnrollDoc ? 'enroll_form' : 'birth_cert',
      profile: {
        ...item.profile,
        name: trimmedName,
        dob: toArabicDigits(String(item.profile.dob || '')).trim(),
        age: toArabicDigits(String(item.profile.age || '')).trim(),
        fatherName: String(item.profile.fatherName || item.fatherName || '').trim(),
        motherName: String(item.profile.motherName || item.motherName || '').trim(),
        guardianPhone: toArabicDigits(String(item.profile.guardianPhone || '')).trim(),
        secondaryPhone: toArabicDigits(String(item.profile.secondaryPhone || '')).trim(),
        thirdPhone: toArabicDigits(String(item.profile.thirdPhone || '')).trim(),
        ...(uploadedDocUrl
          ? isEnrollDoc
            ? { enrollFormPhotoUrl: uploadedDocUrl }
            : { birthCertPhotoUrl: uploadedDocUrl }
          : {})
      }
    };
  };

  const handleCommitSingle = async (item) => {
    if (!canEdit || !onCommitProfiles || committingIds.has(item.id)) return;
    const trimmedName = String(item?.profile?.name || '').trim();
    if (!trimmedName) {
      alert('សូមបញ្ចូលគោត្តនាម-នាមសមណសិស្សជាមុនសិន!');
      return;
    }
    setCommittingIds((prev) => new Set([...prev, item.id]));
    try {
      const entry = await prepareCommitEntryWithPhoto(item);
      onCommitProfiles([entry]);
      setQueue((prev) => prev.map((it) => (it.id === item.id ? { ...it, saved: true } : it)));
    } finally {
      setCommittingIds((prev) => {
        const next = new Set(prev);
        next.delete(item.id);
        return next;
      });
    }
  };

  const readyUnsavedItems = useMemo(
    () => queue.filter((it) => !it.saved && it.status !== 'scanning' && String(it.profile?.name || '').trim().length > 0),
    [queue]
  );

  const handleCommitAll = async () => {
    if (!canEdit || !onCommitProfiles || readyUnsavedItems.length === 0) return;
    const targetIds = readyUnsavedItems.map((it) => it.id);
    setCommittingIds((prev) => new Set([...prev, ...targetIds]));
    try {
      const prepared = [];
      for (const it of readyUnsavedItems) {
        prepared.push(await prepareCommitEntryWithPhoto(it));
      }
      onCommitProfiles(prepared);
      const savedIds = new Set(targetIds);
      setQueue((prev) => prev.map((it) => (savedIds.has(it.id) ? { ...it, saved: true } : it)));
    } finally {
      setCommittingIds((prev) => {
        const next = new Set(prev);
        targetIds.forEach((id) => next.delete(id));
        return next;
      });
    }
  };

  const zoomItem = zoomItemId ? queue.find((it) => it.id === zoomItemId) : null;
  const scanningCount = queue.filter((it) => it.status === 'scanning').length;

  return (
    <div className="no-print" style={{ display: 'flex', flexDirection: 'column', gap: isMobile ? 10 : 14 }}>
      {/* Hidden File Inputs */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={(e) => {
          enqueueFiles(e.target.files);
          e.target.value = '';
        }}
        style={{ display: 'none' }}
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={(e) => {
          enqueueFiles(e.target.files);
          e.target.value = '';
        }}
        style={{ display: 'none' }}
      />

      {/* Clean Decorated 2-Tile Capture Stage (Supports Drag & Drop + Ctrl+V silently) */}
      <div
        className={`birth-cert-scan-stage${isDragging ? ' is-dragging' : ''}`}
        onDragOver={(e) => {
          if (!canEdit) return;
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          if (!canEdit) return;
          enqueueFiles(e.dataTransfer?.files);
        }}
        style={{
          background: isDragging ? '#f0fdf4' : '#ffffff',
          border: isDragging ? '2px dashed #16a34a' : '1px solid #e2e8f0',
          borderRadius: 18,
          padding: isMobile ? '14px 12px' : '24px 28px',
          boxShadow: '0 2px 12px rgba(15, 23, 42, 0.05)'
        }}
      >
        {!canEdit ? (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              padding: '16px 14px',
              borderRadius: 12,
              background: '#fffbeb',
              border: '1px solid #fde68a',
              color: '#92400e',
              fontSize: 13,
              fontWeight: 700
            }}
          >
            <Lock size={16} /> ទិន្នន័យកំពុងចាក់សោ — សូមបើកសិទ្ធិកែជាមុនសិន
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: isMobile ? 10 : 14, maxWidth: 680, margin: '0 auto' }}>
            {/* Document Type Selector (Auto / Enrollment Form / Birth Cert) */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 6 }}>
              {[
                { id: 'auto', label: isMobile ? 'ស្គាល់ទាំង ២' : 'ស្គាល់ស្វ័យប្រវត្តិ (ទាំង ២)' },
                { id: 'enroll_form', label: 'ពាក្យសុំចុះឈ្មោះ' },
                { id: 'birth_cert', label: 'សំបុត្រកំណើត' }
              ].map((opt) => {
                const active = scanDocMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setScanDocMode(opt.id)}
                    style={{
                      height: 34,
                      padding: '0 8px',
                      borderRadius: 10,
                      border: `1.5px solid ${active ? '#0f766e' : '#cbd5e1'}`,
                      background: active ? '#0f766e' : '#f8fafc',
                      color: active ? '#ffffff' : '#334155',
                      fontSize: isMobile ? 11.4 : 12.4,
                      fontWeight: 800,
                      fontFamily: 'inherit',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: isMobile ? 10 : 20
              }}
            >
            {/* Tile 1: Camera Capture (Emerald Viewfinder Tile) */}
            <button
              type="button"
              className="birth-cert-scan-tile is-camera"
              onClick={() => cameraInputRef.current?.click()}
              style={{
                minHeight: isMobile ? 106 : 132,
                padding: isMobile ? '14px 10px' : '20px 18px'
              }}
            >
              <span aria-hidden="true" className="bc-corner bc-tl" />
              <span aria-hidden="true" className="bc-corner bc-tr" />
              <span aria-hidden="true" className="bc-corner bc-bl" />
              <span aria-hidden="true" className="bc-corner bc-br" />
              <span
                className="bc-tile-medallion"
                style={{
                  width: isMobile ? 46 : 56,
                  height: isMobile ? 46 : 56
                }}
              >
                <Camera size={isMobile ? 22 : 26} strokeWidth={2.2} />
              </span>
              <span
                className="bc-tile-label"
                style={{ fontSize: isMobile ? 13.8 : 15.5 }}
              >
                ថតរូប
              </span>
            </button>

            {/* Tile 2: Upload Images (Warm Amber Drop-Zone Tile) */}
            <button
              type="button"
              className="birth-cert-scan-tile is-upload"
              onClick={() => galleryInputRef.current?.click()}
              style={{
                minHeight: isMobile ? 106 : 132,
                padding: isMobile ? '14px 10px' : '20px 18px'
              }}
            >
              <span
                className="bc-tile-medallion"
                style={{
                  width: isMobile ? 46 : 56,
                  height: isMobile ? 46 : 56
                }}
              >
                <Upload size={isMobile ? 22 : 26} strokeWidth={2.2} />
              </span>
              <span
                className="bc-tile-label"
                style={{ fontSize: isMobile ? 13.8 : 15.5 }}
              >
                Upload រូបភាព
              </span>
            </button>
            </div>
          </div>
        )}
      </div>

      {/* Batch Commit Bar (Shown only when scanned items exist) */}
      {(readyUnsavedItems.length > 0 || queue.length > 0) && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
            padding: isMobile ? '10px 12px' : '12px 16px',
            borderRadius: 14,
            background: readyUnsavedItems.length > 0 ? '#ecfdf5' : '#f8fafc',
            border: `1.5px solid ${readyUnsavedItems.length > 0 ? '#86efac' : '#e2e8f0'}`
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#14532d', fontSize: 13.5, fontWeight: 800 }}>
            <CheckCircle2 size={18} color="#15803d" />
            <span>
              {readyUnsavedItems.length > 0
                ? `រួចរាល់ ${fmtNum(readyUnsavedItems.length)} សន្លឹក${scanningCount > 0 ? ` (កំពុងស្កេន ${fmtNum(scanningCount)}...)` : ''}`
                : scanningCount > 0
                  ? `កំពុងស្កេន ${fmtNum(scanningCount)} សន្លឹក...`
                  : `បានបញ្ចូលរួចរាល់ (${fmtNum(queue.length)})`}
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
            {readyUnsavedItems.length > 0 && (
              <button
                type="button"
                onClick={handleCommitAll}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '8px 15px',
                  borderRadius: 10,
                  border: 'none',
                  background: '#15803d',
                  color: '#ffffff',
                  fontSize: 13,
                  fontWeight: 800,
                  fontFamily: 'inherit',
                  cursor: 'pointer',
                  boxShadow: '0 3px 10px rgba(21, 128, 61, 0.24)'
                }}
              >
                <CheckCircle2 size={15} /> បញ្ចូលទាំងអស់ ({fmtNum(readyUnsavedItems.length)})
              </button>
            )}
            <button
              type="button"
              onClick={() => setQueue([])}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '8px 11px',
                borderRadius: 10,
                border: '1px solid #fecaca',
                background: '#fef2f2',
                color: '#dc2626',
                fontSize: 12.2,
                fontWeight: 700,
                fontFamily: 'inherit',
                cursor: 'pointer'
              }}
            >
              <Trash2 size={13} /> សម្អាត
            </button>
          </div>
        </div>
      )}

      {/* Review Cards List */}
      {queue.map((item, idx) => {
        const isScanning = item.status === 'scanning';
        const isError = item.status === 'error';
        const isSaved = Boolean(item.saved);
        const dupInfo =
          !isSaved && item.profile?.name
            ? existingRosterMap.get(normalizeNameKey(item.profile.name)) || null
            : null;
        const targetGradeObj = GRADE_OPTIONS.find((g) => g.id === (item.gradeKey || defaultGradeKey)) || GRADE_OPTIONS[0];

        return (
          <div
            key={item.id}
            style={{
              background: isSaved ? '#f0fdf4' : '#ffffff',
              border: `1.5px solid ${isSaved ? '#86efac' : isError ? '#fca5a5' : '#cbd5e1'}`,
              borderRadius: 16,
              padding: isMobile ? 12 : 16,
              boxShadow: '0 2px 10px rgba(15, 23, 42, 0.05)'
            }}
          >
            {/* Card Header */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 8,
                paddingBottom: 10,
                marginBottom: 12,
                borderBottom: '1px solid #e2e8f0'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                <span
                  style={{
                    fontSize: 11.5,
                    fontWeight: 800,
                    padding: '2px 8px',
                    borderRadius: 6,
                    background: '#e2e8f0',
                    color: '#1e293b'
                  }}
                >
                  #{fmtNum(queue.length - idx)}
                </span>
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    padding: '2px 9px',
                    borderRadius: 999,
                    background: isSaved ? '#dcfce7' : isScanning ? '#e0f2fe' : '#f1f5f9',
                    color: isSaved ? '#15803d' : isScanning ? '#0369a1' : '#334155'
                  }}
                >
                  {isSaved
                    ? `✓ បានបញ្ចូលទៅ ${targetGradeObj.label}`
                    : isScanning
                      ? item.stage === 'orienting'
                        ? 'កំពុងពិនិត្យទិសរូបភាព...'
                        : 'AI កំពុងអានសំបុត្រកំណើត...'
                      : item.docKind || 'សំបុត្រកំណើត'}
                </span>
                {dupInfo && (
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      fontSize: 11.2,
                      fontWeight: 700,
                      padding: '2px 8px',
                      borderRadius: 999,
                      background: '#f0fdfa',
                      color: '#0f766e',
                      border: '1px solid #5eead4'
                    }}
                  >
                    🔄 មានឈ្មោះក្នុង {dupInfo.gradeLabel} — រក្សាទុកនឹងផ្គុំភ្ជាប់រូប Auto (មិនស្ទួន)
                  </span>
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                {!isSaved && (
                  <select
                    value={item.docType === 'enroll_form' ? 'enroll_form' : 'birth_cert'}
                    onChange={(e) => handleUpdateDocType(item.id, e.target.value)}
                    disabled={isScanning}
                    title="ប្រភេទឯកសារភ្ជាប់"
                    style={{
                      height: 30,
                      padding: '0 8px',
                      borderRadius: 8,
                      border: '1px solid #5eead4',
                      background: '#f0fdfa',
                      color: '#0f766e',
                      fontSize: 11.8,
                      fontWeight: 800,
                      fontFamily: 'inherit'
                    }}
                  >
                    <option value="enroll_form">📋 ពាក្យចុះឈ្មោះ</option>
                    <option value="birth_cert">🪪 សំបុត្រកំណើត</option>
                  </select>
                )}
                {!isSaved && (
                  <select
                    value={item.gradeKey || defaultGradeKey}
                    onChange={(e) => handleUpdateGrade(item.id, e.target.value)}
                    disabled={isScanning}
                    style={{
                      height: 30,
                      padding: '0 8px',
                      borderRadius: 8,
                      border: '1px solid #94a3b8',
                      background: '#f8fafc',
                      color: '#0f172a',
                      fontSize: 12,
                      fontWeight: 700,
                      fontFamily: 'inherit'
                    }}
                  >
                    {GRADE_OPTIONS.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.label}
                      </option>
                    ))}
                  </select>
                )}

                {!isScanning && !isSaved && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleRotateAndRescan(item, true)}
                      title="បង្វិលរូប 90° រួចស្កេនម្ដងទៀត"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        height: 30,
                        padding: '0 9px',
                        borderRadius: 8,
                        border: '1px solid #cbd5e1',
                        background: '#f8fafc',
                        color: '#334155',
                        fontSize: 11.8,
                        fontWeight: 700,
                        fontFamily: 'inherit',
                        cursor: 'pointer'
                      }}
                    >
                      <RotateCw size={13} /> 90°
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        runScanForItem(item.id, item.previewUrl, item.fileSize, {
                          skipAutoOrient: true,
                          monkDefault: true,
                          scanMode: item.docType === 'enroll_form' ? 'enroll_form' : scanDocMode
                        })
                      }
                      title="ស្កេនម្ដងទៀត"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        height: 30,
                        padding: '0 9px',
                        borderRadius: 8,
                        border: '1px solid #cbd5e1',
                        background: '#f8fafc',
                        color: '#334155',
                        fontSize: 11.8,
                        fontWeight: 700,
                        fontFamily: 'inherit',
                        cursor: 'pointer'
                      }}
                    >
                      <RefreshCw size={13} /> {isMobile ? '' : 'ស្កេនម្ដងទៀត'}
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => handleRemoveItem(item.id)}
                  title="ដកចេញពីបញ្ជី"
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 8,
                    border: '1px solid #fecaca',
                    background: '#fef2f2',
                    color: '#dc2626',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>

            {/* 2-Panel Body (PC side-by-side / Mobile stacked) */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: isMobile ? '1fr' : '220px 1fr',
                gap: isMobile ? 12 : 16,
                alignItems: 'start'
              }}
            >
              {/* Left/Top: Birth Certificate Thumbnail */}
              <div style={{ position: 'relative' }}>
                <button
                  type="button"
                  onClick={() => setZoomItemId(item.id)}
                  style={{
                    display: 'block',
                    width: '100%',
                    padding: 0,
                    border: '1px solid #cbd5e1',
                    borderRadius: 12,
                    overflow: 'hidden',
                    background: '#f8fafc',
                    cursor: 'zoom-in',
                    position: 'relative'
                  }}
                >
                  <img
                    src={item.previewUrl}
                    alt={item.fileName}
                    style={{
                      display: 'block',
                      width: '100%',
                      height: isMobile ? 180 : 250,
                      objectFit: 'contain',
                      background: '#f1f5f9'
                    }}
                  />
                  <span
                    style={{
                      position: 'absolute',
                      right: 8,
                      bottom: 8,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      background: 'rgba(15, 23, 42, 0.78)',
                      color: '#ffffff',
                      fontSize: 11,
                      fontWeight: 700,
                      padding: '3px 8px',
                      borderRadius: 999
                    }}
                  >
                    <ZoomIn size={12} /> ពង្រីកមើល
                  </span>
                </button>
              </div>

              {/* Right/Bottom: Editable Student Profile Form */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                {isError && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      padding: '9px 11px',
                      borderRadius: 10,
                      background: '#fef2f2',
                      border: '1px solid #fecaca',
                      color: '#991b1b',
                      fontSize: 12.2,
                      fontWeight: 700
                    }}
                  >
                    <AlertTriangle size={15} style={{ flexShrink: 0 }} />
                    <span>{item.error}</span>
                  </div>
                )}

                {isScanning ? (
                  <div
                    style={{
                      padding: '28px 16px',
                      borderRadius: 12,
                      background: '#f8fafc',
                      border: '1px dashed #94a3b8',
                      textAlign: 'center',
                      color: '#0369a1',
                      fontSize: 13.5,
                      fontWeight: 700
                    }}
                  >
                    <RefreshCw
                      size={22}
                      style={{ marginBottom: 8, animation: 'spin 1s linear infinite' }}
                    />
                    <div>
                      {item.stage === 'orienting'
                        ? 'កំពុងពិនិត្យ និងបង្វិលសំបុត្រកំណើតឱ្យឈរត្រង់...'
                        : 'AI កំពុងអានឈ្មោះ ឪពុក-ម្ដាយ ថ្ងៃខែឆ្នាំកំណើត និងទីកន្លែងកំណើត...'}
                    </div>
                  </div>
                ) : (
                  <>
                    <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '2fr 1fr 1fr', gap: 8 }}>
                      <div>
                        <label style={labelStyle}>គោត្តនាម-នាម *</label>
                        <input
                          type="text"
                          value={item.profile.name || ''}
                          disabled={isSaved}
                          onChange={(e) => handleUpdateField(item.id, 'name', e.target.value)}
                          placeholder="នាមត្រកូល នាមខ្លួន"
                          style={fieldStyle}
                        />
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr 1fr' : '1fr', gap: 8, gridColumn: isMobile ? 'auto' : 'span 2' }}>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                          <div>
                            <label style={labelStyle}>ភេទ</label>
                            <select
                              value={item.profile.gender || 'បព្វជិត'}
                              disabled={isSaved}
                              onChange={(e) => handleUpdateField(item.id, 'gender', e.target.value)}
                              style={fieldStyle}
                            >
                              <option value="បព្វជិត">បព្វជិត</option>
                              <option value="ប្រុស">ប្រុស</option>
                              <option value="ស្រី">ស្រី</option>
                            </select>
                          </div>
                          <div>
                            <label style={labelStyle}>សិស្ស</label>
                            <select
                              value={item.profile.status || 'ថ្មី'}
                              disabled={isSaved}
                              onChange={(e) => handleUpdateField(item.id, 'status', e.target.value)}
                              style={fieldStyle}
                            >
                              <option value="ថ្មី">ថ្មី</option>
                              <option value="ចាស់">ចាស់</option>
                            </select>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr 1fr' : '1.1fr 1.1fr 1.2fr', gap: 8 }}>
                      <div>
                        <label style={labelStyle}>ឈ្មោះឪពុក (ពីសំបុត្រកំណើត)</label>
                        <input
                          type="text"
                          value={item.profile.fatherName ?? item.fatherName ?? ''}
                          disabled={isSaved}
                          onChange={(e) => handleUpdateField(item.id, 'fatherName', e.target.value)}
                          placeholder="គោត្តនាម-នាម ឪពុក"
                          style={fieldStyle}
                        />
                      </div>
                      <div>
                        <label style={labelStyle}>ឈ្មោះម្ដាយ (ពីសំបុត្រកំណើត)</label>
                        <input
                          type="text"
                          value={item.profile.motherName ?? item.motherName ?? ''}
                          disabled={isSaved}
                          onChange={(e) => handleUpdateField(item.id, 'motherName', e.target.value)}
                          placeholder="គោត្តនាម-នាម ម្ដាយ"
                          style={fieldStyle}
                        />
                      </div>
                      <div style={{ gridColumn: isMobile ? 'span 2' : 'auto' }}>
                        <label style={{ ...labelStyle, color: '#0f766e' }}>លេខទូរសព្ទអាណាព្យាបាល (សូមបញ្ចូល)</label>
                        <input
                          type="tel"
                          value={item.profile.guardianPhone || ''}
                          disabled={isSaved}
                          onChange={(e) => handleUpdateField(item.id, 'guardianPhone', e.target.value)}
                          placeholder="097 / 012 / 088..."
                          style={{
                            ...fieldStyle,
                            border: item.profile.guardianPhone ? '1px solid #cbd5e1' : '1.5px solid #0d9488',
                            background: item.profile.guardianPhone ? '#ffffff' : '#f0fdfa'
                          }}
                        />
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1.3fr 0.7fr' : '1.2fr 0.8fr', gap: 8 }}>
                      <div>
                        <label style={labelStyle}>ថ្ងៃខែឆ្នាំកំណើត</label>
                        <input
                          type="text"
                          value={item.profile.dob || ''}
                          disabled={isSaved}
                          onChange={(e) => handleUpdateField(item.id, 'dob', e.target.value)}
                          placeholder="dd/mm/yyyy"
                          style={fieldStyle}
                        />
                      </div>
                      <div>
                        <label style={labelStyle}>អាយុ</label>
                        <input
                          type="text"
                          value={item.profile.age || ''}
                          disabled={isSaved}
                          onChange={(e) => handleUpdateField(item.id, 'age', e.target.value)}
                          placeholder="១២"
                          style={fieldStyle}
                        />
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr 1fr' : '1fr 1fr 1fr 1fr', gap: 8 }}>
                      <div>
                        <label style={labelStyle}>ភូមិ</label>
                        <input
                          type="text"
                          value={item.profile.village || ''}
                          disabled={isSaved}
                          onChange={(e) => handleUpdateField(item.id, 'village', e.target.value)}
                          style={fieldStyle}
                        />
                      </div>
                      <div>
                        <label style={labelStyle}>ឃុំ/សង្កាត់</label>
                        <input
                          type="text"
                          value={item.profile.commune || ''}
                          disabled={isSaved}
                          onChange={(e) => handleUpdateField(item.id, 'commune', e.target.value)}
                          style={fieldStyle}
                        />
                      </div>
                      <div>
                        <label style={labelStyle}>ស្រុក/ខណ្ឌ</label>
                        <input
                          type="text"
                          value={item.profile.district || ''}
                          disabled={isSaved}
                          onChange={(e) => handleUpdateField(item.id, 'district', e.target.value)}
                          style={fieldStyle}
                        />
                      </div>
                      <div>
                        <label style={labelStyle}>រាជធានី/ខេត្ត</label>
                        <input
                          type="text"
                          value={item.profile.province || ''}
                          disabled={isSaved}
                          onChange={(e) => handleUpdateField(item.id, 'province', e.target.value)}
                          style={fieldStyle}
                        />
                      </div>
                    </div>

                    {item.docType === 'enroll_form' && (
                      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr 1fr' : '1.3fr 0.8fr 0.6fr 1.2fr 1fr', gap: 8, padding: 9, borderRadius: 10, background: '#f0f9ff', border: '1px solid #bae6fd' }}>
                        <div>
                          <label style={labelStyle}>អក្សរឡាតាំង</label>
                          <input
                            type="text"
                            value={item.profile.nameLatin || ''}
                            disabled={isSaved}
                            onChange={(e) => handleUpdateField(item.id, 'nameLatin', e.target.value.toUpperCase())}
                            placeholder="RUOS NARANN"
                            style={fieldStyle}
                          />
                        </div>
                        <div>
                          <label style={labelStyle}>បួសជា</label>
                          <select
                            value={item.profile.monkRank || ''}
                            disabled={isSaved}
                            onChange={(e) => handleUpdateField(item.id, 'monkRank', e.target.value)}
                            style={fieldStyle}
                          >
                            <option value="">—</option>
                            <option value="សាមណេរ">សាមណេរ</option>
                            <option value="ភិក្ខុ">ភិក្ខុ</option>
                          </select>
                        </div>
                        <div>
                          <label style={labelStyle}>វស្សា</label>
                          <input
                            type="text"
                            value={item.profile.vassa || ''}
                            disabled={isSaved}
                            onChange={(e) => handleUpdateField(item.id, 'vassa', e.target.value)}
                            style={fieldStyle}
                          />
                        </div>
                        <div>
                          <label style={labelStyle}>នៅវត្ត</label>
                          <input
                            type="text"
                            value={item.profile.templeName || ''}
                            disabled={isSaved}
                            onChange={(e) => handleUpdateField(item.id, 'templeName', e.target.value)}
                            style={fieldStyle}
                          />
                        </div>
                        <div style={{ gridColumn: isMobile ? 'span 2' : 'auto' }}>
                          <label style={labelStyle}>លេខសង្ឃដីកា/ឆាយា</label>
                          <input
                            type="text"
                            value={item.profile.monkDocNo || ''}
                            disabled={isSaved}
                            onChange={(e) => handleUpdateField(item.id, 'monkDocNo', e.target.value)}
                            style={fieldStyle}
                          />
                        </div>
                      </div>
                    )}

                    <div style={{ fontSize: 11.5, color: '#0369a1', fontWeight: 600 }}>
                      💡 ពេលចុចរក្សាទុក ប្រព័ន្ធនឹងភ្ជាប់រូបឯកសារនេះចូល Cloud ស្វ័យប្រវត្តិ (បើសិស្សមានឈ្មោះរួច នឹងផ្គុំបំពេញគ្នាមិនស្ទួន)
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
                      {isSaved ? (
                        <button
                          type="button"
                          onClick={() => onJumpToGrade?.(item.gradeKey || defaultGradeKey)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 5,
                            padding: '7px 14px',
                            borderRadius: 9,
                            border: '1px solid #86efac',
                            background: '#dcfce7',
                            color: '#15803d',
                            fontSize: 12.5,
                            fontWeight: 800,
                            fontFamily: 'inherit',
                            cursor: 'pointer'
                          }}
                        >
                          <CheckCircle2 size={14} /> មើលក្នុង {targetGradeObj.label}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleCommitSingle(item)}
                          disabled={!String(item.profile?.name || '').trim() || committingIds.has(item.id)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                            padding: '8px 16px',
                            borderRadius: 9,
                            border: 'none',
                            background:
                              String(item.profile?.name || '').trim() && !committingIds.has(item.id)
                                ? '#0f766e'
                                : '#94a3b8',
                            color: '#ffffff',
                            fontSize: 12.8,
                            fontWeight: 800,
                            fontFamily: 'inherit',
                            cursor:
                              String(item.profile?.name || '').trim() && !committingIds.has(item.id)
                                ? 'pointer'
                                : 'not-allowed'
                          }}
                        >
                          <CheckCircle2 size={15} />{' '}
                          {committingIds.has(item.id)
                            ? 'កំពុងភ្ជាប់រូប & រក្សាទុក...'
                            : dupInfo
                              ? `ផ្គុំបញ្ចូលទៅ ${dupInfo.gradeLabel}`
                              : `បញ្ចូលទៅ ${targetGradeObj.label}`}
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        );
      })}

      {/* Fullscreen Image Zoom Lightbox */}
      {zoomItem && (
        <div
          onClick={() => setZoomItemId(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.86)',
            zIndex: 1600,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: 900,
              maxHeight: '92vh',
              display: 'flex',
              flexDirection: 'column',
              gap: 10
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <button
                type="button"
                onClick={() => handleRotateAndRescan(zoomItem, false)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '7px 13px',
                  borderRadius: 9,
                  border: '1px solid rgba(255,255,255,0.28)',
                  background: 'rgba(255,255,255,0.14)',
                  color: '#ffffff',
                  fontSize: 12.5,
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  cursor: 'pointer'
                }}
              >
                <RotateCw size={14} /> បង្វិលរូប 90°
              </button>
              <button
                type="button"
                onClick={() => setZoomItemId(null)}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 10,
                  border: 'none',
                  background: 'rgba(255,255,255,0.18)',
                  color: '#ffffff',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <X size={20} />
              </button>
            </div>
            <div style={{ overflow: 'auto', borderRadius: 12, background: '#0f172a', textAlign: 'center' }}>
              <img
                src={zoomItem.previewUrl}
                alt={zoomItem.fileName}
                style={{ maxWidth: '100%', maxHeight: '80vh', objectFit: 'contain', display: 'block', margin: '0 auto' }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
