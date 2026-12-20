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
import { scanDhammaExamApplicationImage } from '../utils/dhammaExamOcrEngine';
import { EXAM_CLASS_META, EXAM_GENDERS, EXAM_MONTH_OPTIONS } from '../utils/examApplicationBuilder';
import { toKhmerDigits, toArabicDigits } from '../utils/khmerNumerals';
import MobileCustomSelect from './mobile/MobileCustomSelect';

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

export default function DhammaExamScanPanel({
  queue = [],
  setQueue,
  defaultClassKey = 'tri',
  examClasses = { tri: { rows: [] }, tho: { rows: [] }, ek: { rows: [] } },
  activeYear = '2026',
  useKhmerNumerals = true,
  isMobile = false,
  canEdit = true,
  onCommitCandidates = null,
  onJumpToClass = null
}) {
  const [selectedBatchClass, setSelectedBatchClass] = useState(
    ['tri', 'tho', 'ek'].includes(defaultClassKey) ? defaultClassKey : 'tri'
  );
  const [isDragging, setIsDragging] = useState(false);
  const [zoomItemId, setZoomItemId] = useState(null);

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

  // Map existing Dhamma exam candidates across tri/tho/ek for instant duplicate alerts
  const existingRosterMap = useMemo(() => {
    const map = new Map();
    EXAM_CLASS_META.forEach((cls) => {
      const rows = examClasses?.[cls.key]?.rows || [];
      rows.forEach((r) => {
        const key = normalizeNameKey(r.name);
        if (key && !map.has(key)) {
          map.set(key, { classKey: cls.key, classLabel: cls.label });
        }
      });
    });
    return map;
  }, [examClasses]);

  const runScanForItem = useCallback(
    async (itemId, dataUrl, fileSize, { skipAutoOrient = false, fallbackClassKey = 'tri' } = {}) => {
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
        const res = await scanDhammaExamApplicationImage({
          dataUrl,
          originalFileSizeBytes: fileSize || 0,
          defaultClassKey: fallbackClassKey,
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
          detectedClass: res.detectedClass || '',
          classKey: res.detectedClass || prev.classKey || fallbackClassKey,
          candidate: {
            ...prev.candidate,
            ...res.candidate
          }
        }));
      } catch (err) {
        patchItem({
          status: 'error',
          stage: 'error',
          error: err?.message || 'មិនអាចអានពាក្យសុំប្រឡងធម្មវិន័យបានទេ — សូមសាកម្ដងទៀត'
        });
      } finally {
        processingIdsRef.current.delete(itemId);
      }
    },
    [setQueue]
  );

  const enqueueFiles = useCallback(
    async (rawFiles) => {
      if (!canEdit) return;
      const files = Array.from(rawFiles || []).filter((f) => f && /^image\//i.test(f.type || 'image/jpeg'));
      if (files.length === 0) return;

      const created = [];
      for (const file of files) {
        try {
          const result = await fileToBase64(file);
          const dataUrl = typeof result === 'string' ? result : result?.dataUrl || '';
          if (!dataUrl) continue;
          const id = `dh-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
          created.push({
            id,
            fileName: file.name || 'dhamma-exam-form.jpg',
            fileSize: file.size || 0,
            previewUrl: dataUrl,
            rotatedDegrees: 0,
            status: 'scanning',
            stage: 'orienting',
            error: '',
            detectedClass: '',
            classKey: selectedBatchClass,
            saved: false,
            candidate: {
              name: '',
              gender: 'បព្វជិត',
              birthDay: '',
              birthMonth: '',
              birthYear: '',
              vassa: '',
              monkTitle: '',
              pagoda: '',
              commune: '',
              district: '',
              province: '',
              note: ''
            }
          });
        } catch {
          // Skip unreadable file cleanly
        }
      }

      if (created.length === 0 || !mountedRef.current) return;
      setQueue((prev) => [...created, ...prev]);

      // Process up to 2 application forms concurrently
      const concurrency = 2;
      let cursor = 0;
      const worker = async () => {
        while (cursor < created.length) {
          const next = created[cursor++];
          await runScanForItem(next.id, next.previewUrl, next.fileSize, {
            skipAutoOrient: false,
            fallbackClassKey: selectedBatchClass
          });
        }
      };
      await Promise.all(Array.from({ length: Math.min(concurrency, created.length) }, worker));
    },
    [canEdit, selectedBatchClass, runScanForItem, setQueue]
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
        const nextCand = { ...it.candidate, [field]: value };
        if (field === 'gender' && value !== 'បព្វជិត') {
          nextCand.vassa = '';
          nextCand.monkTitle = '';
        }
        return { ...it, candidate: nextCand };
      })
    );
  };

  const handleUpdateClass = (itemId, classKey) => {
    setQueue((prev) => prev.map((it) => (it.id === itemId ? { ...it, classKey } : it)));
  };

  const handleManualRotate = async (item, rescanAfter = false) => {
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
        fallbackClassKey: item.classKey || selectedBatchClass
      });
    }
  };

  const handleRemoveItem = (itemId) => {
    setQueue((prev) => prev.filter((it) => it.id !== itemId));
    if (zoomItemId === itemId) setZoomItemId(null);
  };

  const sanitizeForCommit = (item) => {
    const c = item.candidate || {};
    return {
      classKey: ['tri', 'tho', 'ek'].includes(item.classKey) ? item.classKey : selectedBatchClass,
      candidate: {
        name: String(c.name || '').trim(),
        gender: c.gender || 'បព្វជិត',
        birthDay: toArabicDigits(String(c.birthDay || '')).replace(/[^0-9]/g, ''),
        birthMonth: String(c.birthMonth || '').trim(),
        birthYear: toArabicDigits(String(c.birthYear || '')).replace(/[^0-9]/g, ''),
        vassa: c.gender === 'បព្វជិត' ? toArabicDigits(String(c.vassa || '')).replace(/[^0-9]/g, '') : '',
        monkTitle: c.gender === 'បព្វជិត' ? String(c.monkTitle || '').trim() : '',
        pagoda: String(c.pagoda || '').trim(),
        commune: String(c.commune || '').trim(),
        district: String(c.district || '').trim(),
        province: String(c.province || '').trim(),
        note: String(c.note || '').trim()
      }
    };
  };

  const handleCommitSingle = (item) => {
    if (!canEdit || !onCommitCandidates) return;
    const trimmedName = String(item?.candidate?.name || '').trim();
    if (!trimmedName) {
      alert('សូមបញ្ចូលគោត្តនាម-នាមបេក្ខជនជាមុនសិន!');
      return;
    }
    onCommitCandidates([sanitizeForCommit(item)]);
    setQueue((prev) => prev.map((it) => (it.id === item.id ? { ...it, saved: true } : it)));
  };

  const readyUnsavedItems = useMemo(
    () => queue.filter((it) => !it.saved && it.status !== 'scanning' && String(it.candidate?.name || '').trim().length > 0),
    [queue]
  );

  const handleCommitAll = () => {
    if (!canEdit || !onCommitCandidates || readyUnsavedItems.length === 0) return;
    onCommitCandidates(readyUnsavedItems.map(sanitizeForCommit));
    const savedIds = new Set(readyUnsavedItems.map((it) => it.id));
    setQueue((prev) => prev.map((it) => (savedIds.has(it.id) ? { ...it, saved: true } : it)));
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

      {/* Hero Upload / Capture Card */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (canEdit) setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          if (canEdit && e.dataTransfer?.files?.length) {
            enqueueFiles(e.dataTransfer.files);
          }
        }}
        style={{
          background: isDragging ? '#eef2ff' : '#ffffff',
          border: isDragging ? '2px dashed #4f46e5' : '1.5px dashed #a5b4fc',
          borderRadius: 16,
          padding: isMobile ? '16px 13px' : '22px 24px',
          textAlign: 'center',
          boxShadow: '0 2px 10px rgba(15, 23, 42, 0.04)',
          transition: 'all 0.16s ease'
        }}
      >
        <div
          style={{
            width: 48,
            height: 48,
            borderRadius: 14,
            margin: '0 auto 10px',
            background: 'linear-gradient(135deg, #4f46e5 0%, #3730a3 100%)',
            color: '#ffffff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 4px 12px rgba(79, 70, 229, 0.28)'
          }}
        >
          <Camera size={24} />
        </div>

        <h3 style={{ margin: '0 0 4px', fontSize: isMobile ? 15.5 : 17.5, fontWeight: 800, color: '#0f172a' }}>
          Scan ពាក្យសុំប្រឡងធម្មវិន័យ (ថ្នាក់ ត្រី-ទោ-ឯក)
        </h3>
        <p style={{ margin: '0 auto 12px', maxWidth: 640, fontSize: isMobile ? 12.2 : 13, color: '#475569', lineHeight: 1.6 }}>
          ថតរូប ឬជ្រើសរូបពាក្យសុំប្រឡងធម្មវិន័យម្ដងច្រើនសន្លឹក — AI នឹងបង្វិលត្រង់ និងអានឈ្មោះ ភេទ ថ្ងៃខែឆ្នាំកំណើត វស្សា នាមបញ្ញត្តិ វត្ត ទីលំនៅ ព្រមទាំងថ្នាក់ប្រឡងស្វ័យប្រវត្តិ (ឆ្នាំសិក្សា {fmtNum(activeYear)})។
        </p>

        {/* Default Target Exam Class Picker */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
          <span style={{ fontSize: 12.2, fontWeight: 700, color: '#334155' }}>ថ្នាក់ប្រឡងលំនាំដើម៖</span>
          {EXAM_CLASS_META.map((cls) => {
            const active = selectedBatchClass === cls.key;
            return (
              <button
                key={cls.key}
                type="button"
                onClick={() => setSelectedBatchClass(cls.key)}
                style={{
                  padding: '5px 12px',
                  borderRadius: 999,
                  border: `1.5px solid ${active ? cls.accent : '#cbd5e1'}`,
                  background: active ? cls.accent : '#f8fafc',
                  color: active ? '#ffffff' : '#334155',
                  fontSize: 12.2,
                  fontWeight: 800,
                  fontFamily: 'inherit',
                  cursor: 'pointer'
                }}
              >
                {cls.label}
              </button>
            );
          })}
        </div>

        {!canEdit ? (
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '8px 14px',
              borderRadius: 10,
              background: '#fef3c7',
              color: '#92400e',
              fontSize: 12.5,
              fontWeight: 700
            }}
          >
            <Lock size={14} /> ទិន្នន័យកំពុងចាក់សោ — សូមដោះសោជាមុនសិនដើម្បី Scan បញ្ចូល
          </div>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
            {isMobile && (
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '10px 18px',
                  borderRadius: 11,
                  border: 'none',
                  background: 'linear-gradient(135deg, #4f46e5 0%, #3730a3 100%)',
                  color: '#ffffff',
                  fontSize: 13.5,
                  fontWeight: 800,
                  fontFamily: 'inherit',
                  cursor: 'pointer',
                  boxShadow: '0 3px 10px rgba(79, 70, 229, 0.28)'
                }}
              >
                <Camera size={16} /> ថតរូបពាក្យប្រឡង
              </button>
            )}
            <button
              type="button"
              onClick={() => galleryInputRef.current?.click()}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '10px 18px',
                borderRadius: 11,
                border: isMobile ? '1.5px solid #4f46e5' : 'none',
                background: isMobile ? '#eef2ff' : 'linear-gradient(135deg, #4f46e5 0%, #3730a3 100%)',
                color: isMobile ? '#3730a3' : '#ffffff',
                fontSize: 13.5,
                fontWeight: 800,
                fontFamily: 'inherit',
                cursor: 'pointer',
                boxShadow: isMobile ? 'none' : '0 3px 10px rgba(79, 70, 229, 0.28)'
              }}
            >
              <Upload size={16} /> {isMobile ? 'ជ្រើសរូប (ច្រើនសន្លឹក)' : 'ជ្រើសរូបភាព / អូសទម្លាក់ ឬ Ctrl+V'}
            </button>
          </div>
        )}
      </div>

      {/* Queue Summary & Batch Commit Bar */}
      {queue.length > 0 && (
        <div
          style={{
            background: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: 13,
            padding: isMobile ? '10px 12px' : '11px 16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 8
          }}
        >
          <div style={{ fontSize: 12.8, fontWeight: 700, color: '#334155' }}>
            បញ្ជី Scan៖ <strong>{fmtNum(queue.length)}</strong> សន្លឹក
            {scanningCount > 0 && <span style={{ color: '#4f46e5' }}> • កំពុងអាន {fmtNum(scanningCount)}...</span>}
            {readyUnsavedItems.length > 0 && (
              <span style={{ color: '#047857' }}> • រួចរាល់រង់ចាំបញ្ចូល {fmtNum(readyUnsavedItems.length)}</span>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
            {readyUnsavedItems.length > 0 && canEdit && (
              <button
                type="button"
                onClick={handleCommitAll}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '7px 14px',
                  borderRadius: 9,
                  border: 'none',
                  background: '#059669',
                  color: '#ffffff',
                  fontSize: 12.6,
                  fontWeight: 800,
                  fontFamily: 'inherit',
                  cursor: 'pointer'
                }}
              >
                <CheckCircle2 size={15} /> បញ្ចូលទាំងអស់ ({fmtNum(readyUnsavedItems.length)})
              </button>
            )}
            <button
              type="button"
              onClick={() => setQueue((prev) => prev.filter((it) => it.status === 'scanning'))}
              style={{
                padding: '7px 11px',
                borderRadius: 9,
                border: '1px solid #cbd5e1',
                background: '#f8fafc',
                color: '#475569',
                fontSize: 12.2,
                fontWeight: 700,
                fontFamily: 'inherit',
                cursor: 'pointer'
              }}
            >
              សម្អាតបញ្ជី
            </button>
          </div>
        </div>
      )}

      {/* Review Cards */}
      {queue.map((item, idx) => {
        const isScanning = item.status === 'scanning';
        const isError = item.status === 'error';
        const isSaved = Boolean(item.saved);
        const isMonk = item.candidate?.gender === 'បព្វជិត';
        const targetClassObj = EXAM_CLASS_META.find((c) => c.key === item.classKey) || EXAM_CLASS_META[0];
        const dupInfo = item.candidate?.name ? existingRosterMap.get(normalizeNameKey(item.candidate.name)) : null;

        return (
          <div
            key={item.id}
            style={{
              background: '#ffffff',
              border: isSaved
                ? '1.5px solid #86efac'
                : isError
                  ? '1.5px solid #fca5a5'
                  : '1px solid #cbd5e1',
              borderRadius: 15,
              padding: isMobile ? 12 : 16,
              boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)'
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
                marginBottom: 11,
                borderBottom: '1px solid #f1f5f9'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                <span
                  style={{
                    fontSize: 11.5,
                    fontWeight: 800,
                    padding: '2px 8px',
                    borderRadius: 999,
                    background: '#eef2ff',
                    color: '#3730a3'
                  }}
                >
                  #{fmtNum(queue.length - idx)}
                </span>
                <MobileCustomSelect
                  value={item.classKey || selectedBatchClass}
                  disabled={isSaved || isScanning}
                  onChange={(e) => handleUpdateClass(item.id, e.target.value)}
                  style={{
                    height: 30,
                    padding: '0 8px',
                    borderRadius: 8,
                    border: `1.5px solid ${targetClassObj.accent}`,
                    background: '#f8fafc',
                    color: targetClassObj.accent,
                    fontSize: 12.2,
                    fontWeight: 800,
                    fontFamily: 'inherit'
                  }}
                >
                  {EXAM_CLASS_META.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.label}
                    </option>
                  ))}
                </MobileCustomSelect>
                {item.detectedClass && (
                  <span style={{ fontSize: 11, fontWeight: 700, color: '#047857', background: '#ecfdf5', padding: '2px 7px', borderRadius: 999 }}>
                    AI ស្គាល់៖ {targetClassObj.label}
                  </span>
                )}
                {dupInfo && !isSaved && (
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      fontSize: 11.2,
                      fontWeight: 700,
                      color: '#b45309',
                      background: '#fffbeb',
                      border: '1px solid #fde68a',
                      padding: '2px 8px',
                      borderRadius: 999
                    }}
                  >
                    <AlertTriangle size={12} /> មានឈ្មោះរួចហើយក្នុង {dupInfo.classLabel}
                  </span>
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                {!isScanning && !isSaved && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleManualRotate(item, false)}
                      title="បង្វិលរូប 90°"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        padding: '5px 8px',
                        borderRadius: 7,
                        border: '1px solid #cbd5e1',
                        background: '#f8fafc',
                        color: '#334155',
                        fontSize: 11.5,
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      <RotateCw size={13} /> ៩០°
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        runScanForItem(item.id, item.previewUrl, item.fileSize, {
                          skipAutoOrient: true,
                          fallbackClassKey: item.classKey || selectedBatchClass
                        })
                      }
                      title="ស្កេនឡើងវិញ"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        padding: '5px 8px',
                        borderRadius: 7,
                        border: '1px solid #c7d2fe',
                        background: '#eef2ff',
                        color: '#3730a3',
                        fontSize: 11.5,
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      <RefreshCw size={13} /> ស្កេនឡើងវិញ
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => handleRemoveItem(item.id)}
                  title="ដកចេញពីបញ្ជី Scan"
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 7,
                    border: '1px solid #fecaca',
                    background: '#fef2f2',
                    color: '#dc2626',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer'
                  }}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>

            {/* 2-Panel Body: Thumbnail + Review Form */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: isMobile ? '1fr' : '220px 1fr',
                gap: isMobile ? 11 : 16,
                alignItems: 'start'
              }}
            >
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
                    height: isMobile ? 185 : 265,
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
                      padding: '30px 16px',
                      borderRadius: 12,
                      background: '#f8fafc',
                      border: '1px dashed #94a3b8',
                      textAlign: 'center',
                      color: '#4338ca',
                      fontSize: 13.5,
                      fontWeight: 700
                    }}
                  >
                    <RefreshCw size={22} style={{ marginBottom: 8, animation: 'spin 1s linear infinite' }} />
                    <div>
                      {item.stage === 'orienting'
                        ? 'កំពុងពិនិត្យ និងបង្វិលពាក្យសុំប្រឡងឱ្យឈរត្រង់...'
                        : 'AI កំពុងអានឈ្មោះ ថ្ងៃខែឆ្នាំកំណើត វស្សា នាមបញ្ញត្តិ និងទីលំនៅ...'}
                    </div>
                  </div>
                ) : (
                  <>
                    <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr 110px' : '2fr 1fr', gap: 8 }}>
                      <div>
                        <label style={labelStyle}>គោត្តនាម-នាម *</label>
                        <input
                          type="text"
                          value={item.candidate.name || ''}
                          disabled={isSaved}
                          onChange={(e) => handleUpdateField(item.id, 'name', e.target.value)}
                          placeholder="នាមត្រកូល នាមខ្លួន"
                          style={fieldStyle}
                        />
                      </div>
                      <div>
                        <label style={labelStyle}>ភេទ</label>
                        <MobileCustomSelect
                          value={item.candidate.gender || 'បព្វជិត'}
                          disabled={isSaved}
                          onChange={(e) => handleUpdateField(item.id, 'gender', e.target.value)}
                          style={fieldStyle}
                        >
                          {EXAM_GENDERS.map((g) => (
                            <option key={g} value={g}>
                              {g}
                            </option>
                          ))}
                        </MobileCustomSelect>
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '0.8fr 1.2fr 1fr', gap: 8 }}>
                      <div>
                        <label style={labelStyle}>ថ្ងៃកំណើត</label>
                        <input
                          type="text"
                          value={item.candidate.birthDay || ''}
                          disabled={isSaved}
                          onChange={(e) => handleUpdateField(item.id, 'birthDay', e.target.value)}
                          placeholder="15"
                          style={fieldStyle}
                        />
                      </div>
                      <div>
                        <label style={labelStyle}>ខែកំណើត</label>
                        <MobileCustomSelect
                          value={item.candidate.birthMonth || ''}
                          disabled={isSaved}
                          onChange={(e) => handleUpdateField(item.id, 'birthMonth', e.target.value)}
                          style={fieldStyle}
                        >
                          <option value="">-- រើសខែ --</option>
                          {EXAM_MONTH_OPTIONS.map((m) => (
                            <option key={m} value={m}>
                              {m}
                            </option>
                          ))}
                        </MobileCustomSelect>
                      </div>
                      <div>
                        <label style={labelStyle}>ឆ្នាំកំណើត</label>
                        <input
                          type="text"
                          value={item.candidate.birthYear || ''}
                          disabled={isSaved}
                          onChange={(e) => handleUpdateField(item.id, 'birthYear', e.target.value)}
                          placeholder="2011"
                          style={fieldStyle}
                        />
                      </div>
                    </div>

                    {isMonk && (
                      <div style={{ display: 'grid', gridTemplateColumns: '0.7fr 1.6fr', gap: 8 }}>
                        <div>
                          <label style={labelStyle}>វស្សា</label>
                          <input
                            type="text"
                            value={item.candidate.vassa || ''}
                            disabled={isSaved}
                            onChange={(e) => handleUpdateField(item.id, 'vassa', e.target.value)}
                            placeholder="2"
                            style={fieldStyle}
                          />
                        </div>
                        <div>
                          <label style={labelStyle}>នាមបញ្ញត្តិ (ឆាយា)</label>
                          <input
                            type="text"
                            value={item.candidate.monkTitle || ''}
                            disabled={isSaved}
                            onChange={(e) => handleUpdateField(item.id, 'monkTitle', e.target.value)}
                            placeholder="ឧ. ចិត្តសាមណេរោ"
                            style={fieldStyle}
                          />
                        </div>
                      </div>
                    )}

                    <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr 1fr' : '1fr 1fr 1fr 1fr', gap: 8 }}>
                      <div>
                        <label style={labelStyle}>វត្ត</label>
                        <input
                          type="text"
                          value={item.candidate.pagoda || ''}
                          disabled={isSaved}
                          onChange={(e) => handleUpdateField(item.id, 'pagoda', e.target.value)}
                          placeholder="ខេមវ័ន"
                          style={fieldStyle}
                        />
                      </div>
                      <div>
                        <label style={labelStyle}>ឃុំ/សង្កាត់</label>
                        <input
                          type="text"
                          value={item.candidate.commune || ''}
                          disabled={isSaved}
                          onChange={(e) => handleUpdateField(item.id, 'commune', e.target.value)}
                          style={fieldStyle}
                        />
                      </div>
                      <div>
                        <label style={labelStyle}>ស្រុក/ខណ្ឌ</label>
                        <input
                          type="text"
                          value={item.candidate.district || ''}
                          disabled={isSaved}
                          onChange={(e) => handleUpdateField(item.id, 'district', e.target.value)}
                          style={fieldStyle}
                        />
                      </div>
                      <div>
                        <label style={labelStyle}>រាជធានី/ខេត្ត</label>
                        <input
                          type="text"
                          value={item.candidate.province || ''}
                          disabled={isSaved}
                          onChange={(e) => handleUpdateField(item.id, 'province', e.target.value)}
                          style={fieldStyle}
                        />
                      </div>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
                      {isSaved ? (
                        <button
                          type="button"
                          onClick={() => onJumpToClass?.(item.classKey || selectedBatchClass)}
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
                          <CheckCircle2 size={14} /> មើលក្នុង {targetClassObj.label}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleCommitSingle(item)}
                          disabled={!String(item.candidate?.name || '').trim()}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                            padding: '8px 16px',
                            borderRadius: 9,
                            border: 'none',
                            background: String(item.candidate?.name || '').trim() ? '#4f46e5' : '#94a3b8',
                            color: '#ffffff',
                            fontSize: 12.8,
                            fontWeight: 800,
                            fontFamily: 'inherit',
                            cursor: String(item.candidate?.name || '').trim() ? 'pointer' : 'not-allowed'
                          }}
                        >
                          <CheckCircle2 size={15} /> បញ្ចូលទៅ {targetClassObj.label}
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

      {/* Fullscreen Zoom Modal */}
      {zoomItem && (
        <div
          onClick={() => setZoomItemId(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.85)',
            zIndex: 2200,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'relative',
              maxWidth: '94vw',
              maxHeight: '90vh',
              background: '#0f172a',
              borderRadius: 12,
              overflow: 'hidden',
              padding: 8
            }}
          >
            <button
              type="button"
              onClick={() => setZoomItemId(null)}
              style={{
                position: 'absolute',
                top: 10,
                right: 10,
                width: 34,
                height: 34,
                borderRadius: '50%',
                border: 'none',
                background: 'rgba(15, 23, 42, 0.8)',
                color: '#ffffff',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer'
              }}
            >
              <X size={18} />
            </button>
            <img
              src={zoomItem.previewUrl}
              alt={zoomItem.fileName}
              style={{ maxWidth: '90vw', maxHeight: '84vh', objectFit: 'contain', display: 'block' }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
