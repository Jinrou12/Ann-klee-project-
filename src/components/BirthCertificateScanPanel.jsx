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
  Lock,
  Sparkles,
  ArrowLeftRight,
  SkipForward,
  Undo2,
  SwitchCamera,
  Plus
} from 'lucide-react';
import { fileToBase64, rotateImageDataUrl } from '../utils/ocrCore';
import {
  scanStudentDocumentPair,
  calculateAgeFromDob
} from '../utils/birthCertOcrEngine';
import { uploadDocumentPhotoToStorage } from '../utils/photoStorageService';
import { toKhmerDigits, toArabicDigits } from '../utils/khmerNumerals';
import MobileCustomSelect from './mobile/MobileCustomSelect';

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

function createEmptyProfile() {
  return {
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
  };
}

function createPairRecord({ enrollPhoto = null, birthCertPhoto = null, gradeKey = 'k', fromLiveCamera = false }) {
  return {
    id: `pair-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    isPair: true,
    status: 'pending',
    stage: 'pending',
    saved: false,
    error: '',
    fromLiveCamera,
    enrollPhoto,
    birthCertPhoto,
    docType: enrollPhoto && birthCertPhoto ? 'paired' : enrollPhoto ? 'enroll_form' : 'birth_cert',
    docKind:
      enrollPhoto && birthCertPhoto
        ? 'ពាក្យចូលរៀន + សំបុត្រកំណើត'
        : enrollPhoto
          ? 'ពាក្យសុំចូលរៀន'
          : 'សំបុត្រកំណើត',
    rawGender: '',
    fatherName: '',
    motherName: '',
    gradeKey,
    defaultStatus: 'ថ្មី',
    profile: createEmptyProfile()
  };
}

// Defensive helpers so any legacy single-sheet item in memory never breaks rendering
function getEnrollPhoto(item) {
  if (!item) return null;
  if (item.enrollPhoto) return item.enrollPhoto;
  if (!item.isPair && item.previewUrl && item.docType === 'enroll_form') {
    return {
      previewUrl: item.previewUrl,
      fileName: item.fileName || 'enroll.jpg',
      fileSize: item.fileSize || 0,
      rotatedDegrees: item.rotatedDegrees || 0
    };
  }
  return null;
}

function getBirthPhoto(item) {
  if (!item) return null;
  if (item.birthCertPhoto) return item.birthCertPhoto;
  if (!item.isPair && item.previewUrl && item.docType !== 'enroll_form') {
    return {
      previewUrl: item.previewUrl,
      fileName: item.fileName || 'birth-cert.jpg',
      fileSize: item.fileSize || 0,
      rotatedDegrees: item.rotatedDegrees || 0
    };
  }
  return null;
}

function captureVideoFrameDataUrl(videoEl, maxEdge = 1800, quality = 0.88) {
  if (!videoEl || !videoEl.videoWidth || !videoEl.videoHeight) return null;
  const vw = videoEl.videoWidth;
  const vh = videoEl.videoHeight;
  const scale = Math.min(1, maxEdge / Math.max(vw, vh));
  const tw = Math.max(1, Math.round(vw * scale));
  const th = Math.max(1, Math.round(vh * scale));
  const canvas = document.createElement('canvas');
  canvas.width = tw;
  canvas.height = th;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(videoEl, 0, 0, tw, th);
  const dataUrl = canvas.toDataURL('image/jpeg', quality);
  canvas.width = 0;
  canvas.height = 0;
  const approxBytes = Math.round((dataUrl.length * 3) / 4);
  return { dataUrl, approxBytes };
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
  const [zoomTarget, setZoomTarget] = useState(null); // { itemId, slot: 'enroll' | 'birth' } | null
  const [committingIds, setCommittingIds] = useState(() => new Set());
  const [slotUploadTarget, setSlotUploadTarget] = useState(null); // { itemId, slot: 'enroll' | 'birth' } | null

  // Continuous Paired Live Camera Modal state
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraFacing, setCameraFacing] = useState('environment');
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [cameraStep, setCameraStep] = useState('enroll'); // 'enroll' | 'birth'
  const [draftPair, setDraftPair] = useState({ enrollPhoto: null, birthCertPhoto: null });
  const [sessionPairIds, setSessionPairIds] = useState([]);
  const [shutterFlash, setShutterFlash] = useState(false);
  const [cameraNotice, setCameraNotice] = useState('');

  const batchUploadRef = useRef(null);
  const slotFileInputRef = useRef(null);
  const nativeCameraFallbackRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const noticeTimerRef = useRef(null);
  const processingIdsRef = useRef(new Set());
  const mountedRef = useRef(true);

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // ignore
        }
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraReady(false);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      stopCameraStream();
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    };
  }, [stopCameraStream]);

  const showCameraToast = useCallback((msg) => {
    setCameraNotice(msg);
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => {
      if (mountedRef.current) setCameraNotice('');
    }, 1800);
  }, []);

  const fmtNum = useCallback(
    (n) => (useKhmerNumerals ? toKhmerDigits(n) : String(n)),
    [useKhmerNumerals]
  );

  const yNum = parseInt(toArabicDigits(String(activeYear || '2026')), 10) || 2026;

  // Map existing student names across all 4 grades for instant duplicate/merge alerts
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

  // Start / restart live camera stream whenever camera modal is open or facing mode flips
  useEffect(() => {
    if (!cameraOpen) {
      stopCameraStream();
      return undefined;
    }

    let cancelled = false;
    const startStream = async () => {
      stopCameraStream();
      setCameraError('');
      if (!navigator?.mediaDevices?.getUserMedia) {
        setCameraError('កម្មវិធីរុករកមិនអនុញ្ញាតកាមេរ៉ាផ្ទាល់លើអាសយដ្ឋាននេះទេ — អាចប្រើកាមេរ៉ាទូរសព្ទខាងក្រោមបានភ្លាម!');
        return;
      }

      const tryConstraints = [
        {
          video: {
            facingMode: { ideal: cameraFacing },
            width: { ideal: 1920 },
            height: { ideal: 1080 }
          },
          audio: false
        },
        {
          video: { facingMode: cameraFacing },
          audio: false
        },
        { video: true, audio: false }
      ];

      let stream = null;
      for (const constraints of tryConstraints) {
        try {
          stream = await navigator.mediaDevices.getUserMedia(constraints);
          if (stream) break;
        } catch {
          // Try softer fallback constraints
        }
      }

      if (cancelled) {
        if (stream) stream.getTracks().forEach((t) => t.stop());
        return;
      }

      if (!stream) {
        setCameraError('មិនអាចបើកកាមេរ៉ាផ្ទាល់បានទេ (សូមអនុញ្ញាតសិទ្ធិកាមេរ៉ា ឬប្រើប៊ូតុងថតខាងក្រោម)!');
        return;
      }

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        try {
          await videoRef.current.play();
        } catch {
          // Autoplay handled by muted+playsInline
        }
      }
      if (!cancelled) setCameraReady(true);
    };

    startStream();
    return () => {
      cancelled = true;
      stopCameraStream();
    };
  }, [cameraOpen, cameraFacing, stopCameraStream]);

  // Run combined 2-sheet paired AI OCR for 1 student
  const runPairScanForItem = useCallback(
    async (itemId, enrollPhoto, birthCertPhoto, { skipAutoOrient = false, monkDefault = true } = {}) => {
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
        const res = await scanStudentDocumentPair({
          enrollDataUrl: enrollPhoto?.previewUrl || '',
          enrollFileSize: enrollPhoto?.fileSize || 0,
          birthCertDataUrl: birthCertPhoto?.previewUrl || '',
          birthCertFileSize: birthCertPhoto?.fileSize || 0,
          referenceYear: yNum,
          monkMaleDefault: monkDefault,
          skipAutoOrient,
          onStage: (stage) => patchItem({ stage })
        });

        patchItem((prev) => {
          const prevEnroll = getEnrollPhoto(prev);
          const prevBirth = getBirthPhoto(prev);
          const nextEnroll = res.enrollDataUrl
            ? {
                ...(res.swappedOrder ? prevBirth || prevEnroll : prevEnroll || prevBirth),
                previewUrl: res.enrollDataUrl
              }
            : null;
          const nextBirth = res.birthCertDataUrl
            ? {
                ...(res.swappedOrder ? prevEnroll || prevBirth : prevBirth || prevEnroll),
                previewUrl: res.birthCertDataUrl
              }
            : null;

          return {
            ...prev,
            isPair: true,
            status: 'ready',
            stage: 'done',
            error: '',
            enrollPhoto: nextEnroll,
            birthCertPhoto: nextBirth,
            docType: res.docType || (nextEnroll && nextBirth ? 'paired' : nextEnroll ? 'enroll_form' : 'birth_cert'),
            docKind:
              res.docKind ||
              (nextEnroll && nextBirth
                ? 'ពាក្យចូលរៀន + សំបុត្រកំណើត'
                : nextEnroll
                  ? 'ពាក្យសុំចូលរៀន'
                  : 'សំបុត្រកំណើត'),
            gradeKey: res.detectedGradeKey || prev.gradeKey,
            rawGender: res.rawGender || '',
            fatherName: res.fatherName || '',
            motherName: res.motherName || '',
            profile: {
              ...createEmptyProfile(),
              ...res.profile,
              fatherName: res.fatherName || res.profile?.fatherName || '',
              motherName: res.motherName || res.profile?.motherName || '',
              status: prev.defaultStatus || 'ថ្មី'
            }
          };
        });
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

  // Commit a photo into the live camera's active 2-sheet pair state machine
  const pushPhotoToCameraPair = useCallback(
    (photoObj) => {
      if (!photoObj) return;
      if (cameraStep === 'enroll') {
        if (draftPair.birthCertPhoto) {
          // Both sheets ready -> commit student pair and jump to next student!
          const record = createPairRecord({
            enrollPhoto: photoObj,
            birthCertPhoto: draftPair.birthCertPhoto,
            gradeKey: defaultGradeKey,
            fromLiveCamera: true
          });
          setQueue((prev) => [...prev, record]);
          setSessionPairIds((prev) => [...prev, record.id]);
          setDraftPair({ enrollPhoto: null, birthCertPhoto: null });
          setCameraStep('enroll');
          showCameraToast(`✓ គ្រប់ ២ សន្លឹក! បន្តថតសិស្សបន្ទាប់`);
        } else {
          // Sheet 1 done -> immediately advance to Sheet 2 (Birth Cert) for the SAME person!
          setDraftPair({ enrollPhoto: photoObj, birthCertPhoto: null });
          setCameraStep('birth');
          showCameraToast('✓ បានពាក្យចូលរៀន → បន្តថតសំបុត្រកំណើត');
        }
      } else {
        // Sheet 2 captured -> commit student pair (with Sheet 1 if captured, or Sheet 2 alone) & advance to next student!
        const record = createPairRecord({
          enrollPhoto: draftPair.enrollPhoto || null,
          birthCertPhoto: photoObj,
          gradeKey: defaultGradeKey,
          fromLiveCamera: true
        });
        setQueue((prev) => [...prev, record]);
        setSessionPairIds((prev) => [...prev, record.id]);
        setDraftPair({ enrollPhoto: null, birthCertPhoto: null });
        setCameraStep('enroll');
        showCameraToast(
          draftPair.enrollPhoto
            ? '✓ គ្រប់ ២ សន្លឹក! បន្តថតសិស្សបន្ទាប់'
            : '✓ បានសំបុត្រកំណើត! បន្តថតសិស្សបន្ទាប់'
        );
      }
    },
    [cameraStep, draftPair, defaultGradeKey, setQueue, showCameraToast]
  );

  const handleCameraSnap = useCallback(() => {
    if (!videoRef.current || !cameraReady) return;
    const snap = captureVideoFrameDataUrl(videoRef.current, 1800, 0.88);
    if (!snap?.dataUrl) return;

    setShutterFlash(true);
    setTimeout(() => {
      if (mountedRef.current) setShutterFlash(false);
    }, 120);

    pushPhotoToCameraPair({
      previewUrl: snap.dataUrl,
      fileName: `cam-${cameraStep}-${Date.now()}.jpg`,
      fileSize: snap.approxBytes || 0,
      rotatedDegrees: 0
    });
  }, [cameraReady, cameraStep, pushPhotoToCameraPair]);

  const handleCameraSkipStep = useCallback(() => {
    if (cameraStep === 'enroll') {
      setCameraStep('birth');
      showCameraToast('រំលងពាក្យចូលរៀន → ថតសំបុត្រកំណើត');
    } else if (draftPair.enrollPhoto) {
      // Save partial 1-sheet student (enroll only) and jump to next student
      const record = createPairRecord({
        enrollPhoto: draftPair.enrollPhoto,
        birthCertPhoto: null,
        gradeKey: defaultGradeKey,
        fromLiveCamera: true
      });
      setQueue((prev) => [...prev, record]);
      setSessionPairIds((prev) => [...prev, record.id]);
      setDraftPair({ enrollPhoto: null, birthCertPhoto: null });
      setCameraStep('enroll');
      showCameraToast('✓ រក្សាទុក ១ សន្លឹក → បន្តសិស្សបន្ទាប់');
    } else {
      setCameraStep('enroll');
    }
  }, [cameraStep, draftPair, defaultGradeKey, setQueue, showCameraToast]);

  const handleCameraUndoLast = useCallback(() => {
    if (draftPair.enrollPhoto && !draftPair.birthCertPhoto) {
      setDraftPair({ enrollPhoto: null, birthCertPhoto: null });
      setCameraStep('enroll');
      showCameraToast('បានលុបរូបមុន — ថតពាក្យចូលរៀនម្ដងទៀត');
      return;
    }
    if (draftPair.birthCertPhoto && !draftPair.enrollPhoto) {
      setDraftPair({ enrollPhoto: null, birthCertPhoto: null });
      setCameraStep('birth');
      showCameraToast('បានលុបរូបមុន — ថតសំបុត្រកំណើតម្ដងទៀត');
      return;
    }
    if (sessionPairIds.length > 0) {
      const lastId = sessionPairIds[sessionPairIds.length - 1];
      const existing = queue.find((it) => it.id === lastId && it.status === 'pending');
      if (existing) {
        setQueue((prev) => prev.filter((it) => it.id !== lastId));
        setSessionPairIds((prev) => prev.slice(0, -1));
        if (existing.enrollPhoto && existing.birthCertPhoto) {
          // Keep Sheet 1, let user retake Sheet 2
          setDraftPair({ enrollPhoto: existing.enrollPhoto, birthCertPhoto: null });
          setCameraStep('birth');
          showCameraToast('ថតសំបុត្រកំណើតរបស់សិស្សមុនម្ដងទៀត');
        } else {
          setDraftPair({ enrollPhoto: null, birthCertPhoto: null });
          setCameraStep('enroll');
          showCameraToast('បានដកសិស្សមុនចេញ — ថតម្ដងទៀត');
        }
      }
    }
  }, [draftPair, sessionPairIds, queue, setQueue, showCameraToast]);

  const handleCloseCamera = useCallback(() => {
    // Save any half-captured student so nothing is ever lost
    if (draftPair.enrollPhoto || draftPair.birthCertPhoto) {
      const record = createPairRecord({
        enrollPhoto: draftPair.enrollPhoto || null,
        birthCertPhoto: draftPair.birthCertPhoto || null,
        gradeKey: defaultGradeKey,
        fromLiveCamera: true
      });
      setQueue((prev) => [...prev, record]);
      setDraftPair({ enrollPhoto: null, birthCertPhoto: null });
    }
    setCameraStep('enroll');
    setSessionPairIds([]);
    setCameraOpen(false);
    stopCameraStream();
  }, [draftPair, defaultGradeKey, setQueue, stopCameraStream]);

  // PC keyboard shortcuts while camera modal is open (Space/Enter = snap, Esc = done)
  useEffect(() => {
    if (!cameraOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleCloseCamera();
      } else if ((e.key === ' ' || e.key === 'Enter') && cameraReady) {
        e.preventDefault();
        handleCameraSnap();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cameraOpen, cameraReady, handleCameraSnap, handleCloseCamera]);

  const handleNativeCameraFallbackFile = async (rawFiles) => {
    const file = Array.from(rawFiles || []).find((f) => f && /^image\//i.test(f.type || 'image/jpeg'));
    if (!file) return;
    try {
      const dataUrl = await fileToBase64(file);
      pushPhotoToCameraPair({
        previewUrl: dataUrl,
        fileName: file.name || `cam-${cameraStep}.jpg`,
        fileSize: file.size || 0,
        rotatedDegrees: 0
      });
    } catch {
      // ignore
    }
  };

  // Stage uploaded/dropped/pasted files as Auto-Paired Student Packets (2 photos in order = 1 Person!)
  const stageUploadedFilesAsPairs = useCallback(
    async (rawFiles) => {
      if (!canEdit) return;
      const files = Array.from(rawFiles || []).filter((f) => f && /^image\//i.test(f.type || 'image/jpeg'));
      if (files.length === 0) return;

      const photos = [];
      for (const file of files) {
        try {
          const dataUrl = await fileToBase64(file);
          photos.push({
            previewUrl: dataUrl,
            fileName: file.name || 'student-doc.jpg',
            fileSize: file.size || 0,
            rotatedDegrees: 0
          });
        } catch {
          // skip unreadable file
        }
      }
      if (photos.length === 0 || !mountedRef.current) return;

      setQueue((prev) => {
        const next = [...prev];
        let idx = 0;

        // If user uploaded 1 photo and the last pending student packet is missing its 2nd sheet, pair it right into that student!
        if (photos.length === 1 && next.length > 0) {
          const lastPendingIdx = [...next]
            .map((it, i) => ({ it, i }))
            .reverse()
            .find(({ it }) => it.status === 'pending' && (!getEnrollPhoto(it) || !getBirthPhoto(it)))?.i;
          if (typeof lastPendingIdx === 'number') {
            const target = next[lastPendingIdx];
            const curEnroll = getEnrollPhoto(target);
            const curBirth = getBirthPhoto(target);
            next[lastPendingIdx] = {
              ...target,
              isPair: true,
              enrollPhoto: curEnroll || photos[0],
              birthCertPhoto: curEnroll ? curBirth || photos[0] : curBirth,
              docType: 'paired',
              docKind: 'ពាក្យចូលរៀន + សំបុត្រកំណើត'
            };
            return next;
          }
        }

        // Pair consecutive photos 2-by-2 => 1 Student Packet per pair!
        while (idx < photos.length) {
          const first = photos[idx++];
          const second = idx < photos.length ? photos[idx++] : null;
          next.push(
            createPairRecord({
              enrollPhoto: first,
              birthCertPhoto: second,
              gradeKey: defaultGradeKey,
              fromLiveCamera: false
            })
          );
        }
        return next;
      });
    },
    [canEdit, defaultGradeKey, setQueue]
  );

  // Attach/replace a specific slot (enroll or birth) on an existing student card
  const handleReplaceSlotFile = async (rawFiles) => {
    const target = slotUploadTarget;
    setSlotUploadTarget(null);
    if (!target || !canEdit) return;
    const file = Array.from(rawFiles || []).find((f) => f && /^image\//i.test(f.type || 'image/jpeg'));
    if (!file) return;
    try {
      const dataUrl = await fileToBase64(file);
      const photoObj = {
        previewUrl: dataUrl,
        fileName: file.name || `${target.slot}.jpg`,
        fileSize: file.size || 0,
        rotatedDegrees: 0
      };
      setQueue((prev) =>
        prev.map((it) => {
          if (it.id !== target.itemId) return it;
          const nextEnroll = target.slot === 'enroll' ? photoObj : getEnrollPhoto(it);
          const nextBirth = target.slot === 'birth' ? photoObj : getBirthPhoto(it);
          return {
            ...it,
            isPair: true,
            enrollPhoto: nextEnroll,
            birthCertPhoto: nextBirth,
            docType: nextEnroll && nextBirth ? 'paired' : nextEnroll ? 'enroll_form' : 'birth_cert',
            docKind:
              nextEnroll && nextBirth
                ? 'ពាក្យចូលរៀន + សំបុត្រកំណើត'
                : nextEnroll
                  ? 'ពាក្យសុំចូលរៀន'
                  : 'សំបុត្រកំណើត'
          };
        })
      );
    } catch {
      // ignore
    }
  };

  // Batch-scan ALL staged pending student packets in parallel (2 students concurrently; 1 AI call per 2-sheet student!)
  const handleStartScanAllPending = useCallback(async () => {
    if (!canEdit) return;
    const toScan = queue.filter((it) => it.status === 'pending' && !processingIdsRef.current.has(it.id));
    if (toScan.length === 0) return;

    const concurrency = 2;
    let cursor = 0;
    const worker = async () => {
      while (cursor < toScan.length) {
        const next = toScan[cursor++];
        await runPairScanForItem(next.id, getEnrollPhoto(next), getBirthPhoto(next), {
          skipAutoOrient: false,
          monkDefault: true
        });
      }
    };
    await Promise.all(Array.from({ length: Math.min(concurrency, toScan.length) }, worker));
  }, [canEdit, queue, runPairScanForItem]);

  // PC Clipboard Ctrl+V image paste support (auto-pairs into pending tray)
  useEffect(() => {
    if (isMobile || !canEdit || cameraOpen) return undefined;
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
        stageUploadedFilesAsPairs(imgFiles);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [isMobile, canEdit, cameraOpen, stageUploadedFilesAsPairs]);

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

  const handleSwapPairPhotos = (itemId) => {
    setQueue((prev) =>
      prev.map((it) => {
        if (it.id !== itemId) return it;
        const curEnroll = getEnrollPhoto(it);
        const curBirth = getBirthPhoto(it);
        const nextEnroll = curBirth;
        const nextBirth = curEnroll;
        return {
          ...it,
          isPair: true,
          enrollPhoto: nextEnroll,
          birthCertPhoto: nextBirth,
          docType: nextEnroll && nextBirth ? 'paired' : nextEnroll ? 'enroll_form' : 'birth_cert',
          docKind:
            nextEnroll && nextBirth
              ? 'ពាក្យចូលរៀន + សំបុត្រកំណើត'
              : nextEnroll
                ? 'ពាក្យសុំចូលរៀន'
                : 'សំបុត្រកំណើត'
        };
      })
    );
  };

  const handleRotateSlotPhoto = async (item, slot = 'enroll', rescanAfter = false) => {
    if (!item || processingIdsRef.current.has(item.id)) return;
    const curEnroll = getEnrollPhoto(item);
    const curBirth = getBirthPhoto(item);
    const targetPhoto = slot === 'enroll' ? curEnroll : curBirth;
    if (!targetPhoto?.previewUrl) return;

    const rot = await rotateImageDataUrl(targetPhoto.previewUrl, 90, 1600);
    const updatedPhoto = {
      ...targetPhoto,
      previewUrl: rot?.dataUrl || targetPhoto.previewUrl,
      rotatedDegrees: ((targetPhoto.rotatedDegrees || 0) + 90) % 360
    };
    const nextEnroll = slot === 'enroll' ? updatedPhoto : curEnroll;
    const nextBirth = slot === 'birth' ? updatedPhoto : curBirth;

    setQueue((prev) =>
      prev.map((it) =>
        it.id === item.id
          ? { ...it, isPair: true, enrollPhoto: nextEnroll, birthCertPhoto: nextBirth }
          : it
      )
    );

    if (rescanAfter) {
      await runPairScanForItem(item.id, nextEnroll, nextBirth, {
        skipAutoOrient: true,
        monkDefault: true
      });
    }
  };

  const handleRemoveItem = (itemId) => {
    setQueue((prev) => prev.filter((it) => it.id !== itemId));
    if (zoomTarget?.itemId === itemId) setZoomTarget(null);
  };

  const prepareCommitEntryWithPhotos = async (item) => {
    const trimmedName = String(item?.profile?.name || '').trim();
    const enrollPhoto = getEnrollPhoto(item);
    const birthPhoto = getBirthPhoto(item);

    const uploadSafe = async (dataUrl, suffix) => {
      if (!dataUrl) return '';
      try {
        const res = await uploadDocumentPhotoToStorage(dataUrl, {
          category: 'students',
          entityHint: `scan_${suffix}`
        });
        return res?.publicUrl || '';
      } catch {
        return '';
      }
    };

    const [enrollFormPhotoUrl, birthCertPhotoUrl] = await Promise.all([
      uploadSafe(enrollPhoto?.previewUrl, 'enroll'),
      uploadSafe(birthPhoto?.previewUrl, 'birthcert')
    ]);

    return {
      gradeKey: item.gradeKey || defaultGradeKey,
      docType: enrollPhoto && birthPhoto ? 'paired' : enrollPhoto ? 'enroll_form' : 'birth_cert',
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
        ...(enrollFormPhotoUrl ? { enrollFormPhotoUrl } : {}),
        ...(birthCertPhotoUrl ? { birthCertPhotoUrl } : {})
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
      const entry = await prepareCommitEntryWithPhotos(item);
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

  const pendingItems = useMemo(
    () => queue.filter((it) => it.status === 'pending'),
    [queue]
  );

  const scannedItems = useMemo(
    () => queue.filter((it) => it.status !== 'pending'),
    [queue]
  );

  const totalPendingPhotos = useMemo(
    () =>
      pendingItems.reduce(
        (sum, it) => sum + (getEnrollPhoto(it) ? 1 : 0) + (getBirthPhoto(it) ? 1 : 0),
        0
      ),
    [pendingItems]
  );

  const readyUnsavedItems = useMemo(
    () =>
      queue.filter(
        (it) =>
          !it.saved &&
          it.status !== 'pending' &&
          it.status !== 'scanning' &&
          String(it.profile?.name || '').trim().length > 0
      ),
    [queue]
  );

  const handleCommitAll = async () => {
    if (!canEdit || !onCommitProfiles || readyUnsavedItems.length === 0) return;
    const targetIds = readyUnsavedItems.map((it) => it.id);
    setCommittingIds((prev) => new Set([...prev, ...targetIds]));
    try {
      const prepared = [];
      for (const it of readyUnsavedItems) {
        prepared.push(await prepareCommitEntryWithPhotos(it));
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

  const zoomItem = zoomTarget ? queue.find((it) => it.id === zoomTarget.itemId) : null;
  const zoomPhoto = zoomItem
    ? zoomTarget.slot === 'enroll'
      ? getEnrollPhoto(zoomItem)
      : getBirthPhoto(zoomItem)
    : null;
  const scanningCount = queue.filter((it) => it.status === 'scanning').length;
  const activeStudentNumber = pendingItems.length + 1;
  const cameraCapturedStudentsTotal = pendingItems.length + (draftPair.enrollPhoto || draftPair.birthCertPhoto ? 1 : 0);

  return (
    <div className="no-print" style={{ display: 'flex', flexDirection: 'column', gap: isMobile ? 10 : 14 }}>
      {/* Hidden File Inputs */}
      <input
        ref={batchUploadRef}
        type="file"
        accept="image/*"
        multiple
        onChange={(e) => {
          stageUploadedFilesAsPairs(e.target.files);
          e.target.value = '';
        }}
        style={{ display: 'none' }}
      />
      <input
        ref={slotFileInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => {
          handleReplaceSlotFile(e.target.files);
          e.target.value = '';
        }}
        style={{ display: 'none' }}
      />
      <input
        ref={nativeCameraFallbackRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={(e) => {
          handleNativeCameraFallbackFile(e.target.files);
          e.target.value = '';
        }}
        style={{ display: 'none' }}
      />

      {/* Top Action Stage: 1 Big Continuous Paired Camera Button + Multi-Photo Auto-Pair Upload */}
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
          stageUploadedFilesAsPairs(e.dataTransfer?.files);
        }}
        style={{
          background: isDragging ? '#f0fdf4' : '#ffffff',
          border: isDragging ? '2px dashed #16a34a' : '1px solid #e2e8f0',
          borderRadius: 18,
          padding: isMobile ? '14px 12px' : '22px 26px',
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
          <div style={{ display: 'flex', flexDirection: 'column', gap: isMobile ? 10 : 14, maxWidth: 700, margin: '0 auto' }}>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: isMobile ? 10 : 18
              }}
            >
              {/* Primary Hero Button: Continuous Paired Camera (1 Person = 2 Sheets back-to-back!) */}
              <button
                type="button"
                onClick={() => {
                  setCameraStep('enroll');
                  setCameraOpen(true);
                }}
                style={{
                  minHeight: isMobile ? 124 : 138,
                  padding: isMobile ? '14px 10px' : '20px 18px',
                  borderRadius: 16,
                  border: '1.5px solid #5eead4',
                  background: 'linear-gradient(180deg, #ecfeff 0%, #ccfbf1 100%)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  boxShadow: '0 4px 14px rgba(15, 118, 110, 0.12)'
                }}
              >
                <span
                  style={{
                    width: isMobile ? 44 : 50,
                    height: isMobile ? 44 : 50,
                    borderRadius: '50%',
                    background: 'linear-gradient(135deg, #0d9488 0%, #0f766e 100%)',
                    color: '#ffffff',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 4px 12px rgba(15, 118, 110, 0.28)'
                  }}
                >
                  <Camera size={isMobile ? 22 : 24} />
                </span>
                <div style={{ fontSize: isMobile ? 13.8 : 15.6, fontWeight: 900, color: '#0f766e', lineHeight: 1.25 }}>
                  ថតជាគូ (១ នាក់ = ២ សន្លឹក)
                </div>
                <div style={{ fontSize: isMobile ? 11 : 12, fontWeight: 700, color: '#115e59', lineHeight: 1.35 }}>
                  កាមេរ៉ាបើកជាប់ • ពាក្យចូលរៀន + សំបុត្រកំណើត
                </div>
              </button>

              {/* Secondary Button: Multi-Photo Upload (Auto-Pairs 2 photos = 1 Person) */}
              <button
                type="button"
                onClick={() => batchUploadRef.current?.click()}
                style={{
                  minHeight: isMobile ? 124 : 138,
                  padding: isMobile ? '14px 10px' : '20px 18px',
                  borderRadius: 16,
                  border: '1.5px dashed #f59e0b',
                  background: 'linear-gradient(180deg, #fffbeb 0%, #fef3c7 100%)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  boxShadow: '0 4px 14px rgba(217, 119, 6, 0.08)'
                }}
              >
                <span
                  style={{
                    width: isMobile ? 44 : 50,
                    height: isMobile ? 44 : 50,
                    borderRadius: '50%',
                    background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
                    color: '#ffffff',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 4px 12px rgba(217, 119, 6, 0.25)'
                  }}
                >
                  <Upload size={isMobile ? 21 : 23} />
                </span>
                <div style={{ fontSize: isMobile ? 13.8 : 15.6, fontWeight: 900, color: '#b45309', lineHeight: 1.25 }}>
                  Upload រូបជាគូ
                </div>
                <div style={{ fontSize: isMobile ? 11 : 12, fontWeight: 700, color: '#92400e', lineHeight: 1.35 }}>
                  រើសម្ដង ២ ឬច្រើនសន្លឹក (ផ្គូផ្គង Auto)
                </div>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Staging Tray: Paired Student Packets Waiting to Be Batch-Scanned Together */}
      {pendingItems.length > 0 && (
        <div
          style={{
            background: '#ffffff',
            border: '2px solid #0284c7',
            borderRadius: 16,
            padding: isMobile ? 12 : 16,
            boxShadow: '0 4px 16px rgba(2, 132, 199, 0.1)',
            display: 'flex',
            flexDirection: 'column',
            gap: 12
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 14.5, fontWeight: 900, color: '#0369a1' }}>
                រង់ចាំ Scan៖ {fmtNum(pendingItems.length)} បុគ្គល ({fmtNum(totalPendingPhotos)} សន្លឹក)
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={handleStartScanAllPending}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  height: 40,
                  padding: '0 18px',
                  borderRadius: 11,
                  border: 'none',
                  background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                  color: '#ffffff',
                  fontSize: 13.8,
                  fontWeight: 900,
                  fontFamily: 'inherit',
                  cursor: 'pointer',
                  boxShadow: '0 4px 12px rgba(2, 132, 199, 0.3)'
                }}
              >
                <Sparkles size={16} /> ចាប់ផ្ដើម Scan ទាំងអស់ ({fmtNum(pendingItems.length)} នាក់)
              </button>
              <button
                type="button"
                onClick={() => {
                  setCameraStep('enroll');
                  setCameraOpen(true);
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  height: 40,
                  padding: '0 12px',
                  borderRadius: 11,
                  border: '1.5px solid #0f766e',
                  background: '#f0fdfa',
                  color: '#0f766e',
                  fontSize: 12.6,
                  fontWeight: 800,
                  fontFamily: 'inherit',
                  cursor: 'pointer'
                }}
              >
                <Camera size={14} /> ថតបន្ថែម
              </button>
              <button
                type="button"
                onClick={() => setQueue((prev) => prev.filter((it) => it.status !== 'pending'))}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  height: 40,
                  padding: '0 11px',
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
                <Trash2 size={13} /> លុប
              </button>
            </div>
          </div>

          {/* 1 Card = 1 Student Pair (2 Side-by-Side Thumbnails) */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: isMobile ? '1fr' : 'repeat(auto-fill, minmax(280px, 1fr))',
              gap: 10
            }}
          >
            {pendingItems.map((item, idx) => {
              const enrollPhoto = getEnrollPhoto(item);
              const birthPhoto = getBirthPhoto(item);
              const bothReady = Boolean(enrollPhoto && birthPhoto);

              return (
                <div
                  key={item.id}
                  style={{
                    borderRadius: 14,
                    border: `1.5px solid ${bothReady ? '#5eead4' : '#cbd5e1'}`,
                    background: '#f8fafc',
                    padding: 10,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span
                        style={{
                          padding: '2px 9px',
                          borderRadius: 999,
                          background: '#0f172a',
                          color: '#ffffff',
                          fontSize: 11.4,
                          fontWeight: 800
                        }}
                      >
                        បុគ្គលទី {fmtNum(idx + 1)}
                      </span>
                      <span style={{ fontSize: 11.2, fontWeight: 700, color: bothReady ? '#0f766e' : '#b45309' }}>
                        {bothReady ? 'គ្រប់ ២ សន្លឹក ✓' : '១ សន្លឹក'}
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <button
                        type="button"
                        onClick={() => handleSwapPairPhotos(item.id)}
                        title="ប្ដូរទីតាំង ពាក្យចូលរៀន ⇄ សំបុត្រកំណើត"
                        style={{
                          height: 24,
                          padding: '0 7px',
                          borderRadius: 7,
                          border: '1px solid #cbd5e1',
                          background: '#ffffff',
                          color: '#334155',
                          fontSize: 11,
                          fontWeight: 700,
                          fontFamily: 'inherit',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 3,
                          cursor: 'pointer'
                        }}
                      >
                        <ArrowLeftRight size={11.5} /> ប្ដូរ
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(item.id)}
                        title="លុបបុគ្គលនេះចេញ"
                        style={{
                          width: 24,
                          height: 24,
                          borderRadius: 7,
                          border: '1px solid #fecaca',
                          background: '#ffffff',
                          color: '#dc2626',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer'
                        }}
                      >
                        <X size={13} />
                      </button>
                    </div>
                  </div>

                  {/* 2 Paired Slots Side-by-Side */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    {[
                      { key: 'enroll', label: '១. ពាក្យចូលរៀន', photo: enrollPhoto, accent: '#0f766e', bg: '#f0fdfa', border: '#99f6e4' },
                      { key: 'birth', label: '២. សំបុត្រកំណើត', photo: birthPhoto, accent: '#b45309', bg: '#fffbeb', border: '#fcd34d' }
                    ].map((slot) => (
                      <div
                        key={slot.key}
                        style={{
                          borderRadius: 10,
                          border: `1px solid ${slot.photo ? slot.border : '#cbd5e1'}`,
                          background: slot.photo ? slot.bg : '#ffffff',
                          padding: 5,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 4
                        }}
                      >
                        <div style={{ fontSize: 10.6, fontWeight: 800, color: slot.accent, textAlign: 'center' }}>
                          {slot.label}
                        </div>
                        {slot.photo ? (
                          <>
                            <button
                              type="button"
                              onClick={() => setZoomTarget({ itemId: item.id, slot: slot.key })}
                              style={{
                                width: '100%',
                                height: 92,
                                padding: 0,
                                border: '1px solid #cbd5e1',
                                borderRadius: 7,
                                overflow: 'hidden',
                                background: '#ffffff',
                                cursor: 'zoom-in'
                              }}
                            >
                              <img
                                src={slot.photo.previewUrl}
                                alt={slot.label}
                                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                              />
                            </button>
                            <div style={{ display: 'flex', gap: 4 }}>
                              <button
                                type="button"
                                onClick={() => handleRotateSlotPhoto(item, slot.key, false)}
                                style={{
                                  flex: 1,
                                  height: 22,
                                  borderRadius: 6,
                                  border: '1px solid #cbd5e1',
                                  background: '#ffffff',
                                  color: '#334155',
                                  fontSize: 10.5,
                                  fontWeight: 700,
                                  fontFamily: 'inherit',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  gap: 3,
                                  cursor: 'pointer'
                                }}
                              >
                                <RotateCw size={10.5} /> 90°
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setSlotUploadTarget({ itemId: item.id, slot: slot.key });
                                  slotFileInputRef.current?.click();
                                }}
                                title="ប្ដូររូប"
                                style={{
                                  height: 22,
                                  padding: '0 6px',
                                  borderRadius: 6,
                                  border: '1px solid #cbd5e1',
                                  background: '#ffffff',
                                  color: '#334155',
                                  fontSize: 10.5,
                                  fontWeight: 700,
                                  fontFamily: 'inherit',
                                  cursor: 'pointer'
                                }}
                              >
                                ប្ដូរ
                              </button>
                            </div>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setSlotUploadTarget({ itemId: item.id, slot: slot.key });
                              slotFileInputRef.current?.click();
                            }}
                            style={{
                              width: '100%',
                              height: 118,
                              borderRadius: 7,
                              border: '1.5px dashed #cbd5e1',
                              background: '#f8fafc',
                              color: '#64748b',
                              fontSize: 11.2,
                              fontWeight: 700,
                              fontFamily: 'inherit',
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: 4,
                              cursor: 'pointer'
                            }}
                          >
                            <Plus size={16} />
                            <span>បន្ថែមរូប</span>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Batch Commit Bar (Shown when scanned items exist) */}
      {(readyUnsavedItems.length > 0 || scannedItems.length > 0) && (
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
                ? `រួចរាល់ ${fmtNum(readyUnsavedItems.length)} បុគ្គល${scanningCount > 0 ? ` (កំពុងស្កេន ${fmtNum(scanningCount)}...)` : ''}`
                : scanningCount > 0
                  ? `កំពុងស្កេន ${fmtNum(scanningCount)} បុគ្គល...`
                  : `បានបញ្ចូលរួចរាល់ (${fmtNum(scannedItems.length)} បុគ្គល)`}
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
                <CheckCircle2 size={15} /> បញ្ចូលទាំងអស់ ({fmtNum(readyUnsavedItems.length)} នាក់)
              </button>
            )}
            <button
              type="button"
              onClick={() => setQueue((prev) => prev.filter((it) => it.status === 'pending'))}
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

      {/* Unified 1-Person Review Cards (2 Paired Photos -> 1 Single Student Form!) */}
      {scannedItems.map((item, idx) => {
        const isScanning = item.status === 'scanning';
        const isError = item.status === 'error';
        const isSaved = Boolean(item.saved);
        const enrollPhoto = getEnrollPhoto(item);
        const birthPhoto = getBirthPhoto(item);
        const hasBothPhotos = Boolean(enrollPhoto && birthPhoto);
        const showMonkFields = Boolean(
          enrollPhoto ||
            item.profile?.nameLatin ||
            item.profile?.monkRank ||
            item.profile?.templeName ||
            item.profile?.monkDocNo ||
            item.profile?.secondaryPhone
        );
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
                    padding: '2px 9px',
                    borderRadius: 999,
                    background: '#0f172a',
                    color: '#ffffff'
                  }}
                >
                  បុគ្គល #{fmtNum(idx + 1)}
                </span>
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    padding: '2px 9px',
                    borderRadius: 999,
                    background: isSaved ? '#dcfce7' : isScanning ? '#e0f2fe' : hasBothPhotos ? '#f0fdfa' : '#f1f5f9',
                    color: isSaved ? '#15803d' : isScanning ? '#0369a1' : hasBothPhotos ? '#0f766e' : '#334155',
                    border: hasBothPhotos && !isSaved && !isScanning ? '1px solid #99f6e4' : 'none'
                  }}
                >
                  {isSaved
                    ? `✓ បានបញ្ចូលទៅ ${targetGradeObj.label}`
                    : isScanning
                      ? item.stage === 'orienting'
                        ? 'កំពុងពិនិត្យទិសរូបភាពទាំង ២...'
                        : 'AI កំពុងអានផ្ទៀងផ្ទាត់ ២ សន្លឹកបញ្ចូលគ្នា...'
                      : hasBothPhotos
                        ? '✓ គូ ២ សន្លឹក (ពាក្យចូលរៀន + សំបុត្រកំណើត)'
                        : enrollPhoto
                          ? 'ពាក្យសុំចូលរៀន (១ សន្លឹក)'
                          : 'សំបុត្រកំណើត (១ សន្លឹក)'}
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
                  <MobileCustomSelect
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
                  </MobileCustomSelect>
                )}

                {!isScanning && !isSaved && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleSwapPairPhotos(item.id)}
                      title="ប្ដូរទីតាំង ពាក្យចូលរៀន ⇄ សំបុត្រកំណើត"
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
                      <ArrowLeftRight size={13} /> {isMobile ? '' : 'ប្ដូរគូ'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        runPairScanForItem(item.id, enrollPhoto, birthPhoto, {
                          skipAutoOrient: true,
                          monkDefault: true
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

            {/* 2-Panel Body: Left = Paired 2-Sheet Thumbnails | Right = Unified Student Form */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: isMobile ? '1fr' : '236px 1fr',
                gap: isMobile ? 12 : 16,
                alignItems: 'start'
              }}
            >
              {/* Left/Top: Paired Document Thumbnails (1 Person = 2 Sheets) */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: isMobile ? '1fr 1fr' : '1fr',
                  gap: 8
                }}
              >
                {[
                  { key: 'enroll', label: 'ពាក្យសុំចូលរៀន', photo: enrollPhoto, accent: '#0f766e', bg: '#f0fdfa', border: '#99f6e4' },
                  { key: 'birth', label: 'សំបុត្រកំណើត', photo: birthPhoto, accent: '#b45309', bg: '#fffbeb', border: '#fcd34d' }
                ].map((slot) => (
                  <div
                    key={slot.key}
                    style={{
                      borderRadius: 12,
                      border: `1.5px solid ${slot.photo ? slot.border : '#e2e8f0'}`,
                      background: slot.photo ? slot.bg : '#f8fafc',
                      padding: 6,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 5
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
                      <span style={{ fontSize: 11, fontWeight: 800, color: slot.accent }}>{slot.label}</span>
                      {slot.photo && !isSaved && !isScanning && (
                        <button
                          type="button"
                          onClick={() => handleRotateSlotPhoto(item, slot.key, true)}
                          title="បង្វិល 90° រួចស្កេនម្ដងទៀត"
                          style={{
                            height: 22,
                            padding: '0 6px',
                            borderRadius: 6,
                            border: '1px solid #cbd5e1',
                            background: '#ffffff',
                            color: '#334155',
                            fontSize: 10.5,
                            fontWeight: 700,
                            fontFamily: 'inherit',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 3,
                            cursor: 'pointer'
                          }}
                        >
                          <RotateCw size={10.5} /> 90°
                        </button>
                      )}
                    </div>
                    {slot.photo ? (
                      <button
                        type="button"
                        onClick={() => setZoomTarget({ itemId: item.id, slot: slot.key })}
                        style={{
                          display: 'block',
                          width: '100%',
                          padding: 0,
                          border: '1px solid #cbd5e1',
                          borderRadius: 9,
                          overflow: 'hidden',
                          background: '#ffffff',
                          cursor: 'zoom-in',
                          position: 'relative'
                        }}
                      >
                        <img
                          src={slot.photo.previewUrl}
                          alt={slot.label}
                          style={{
                            display: 'block',
                            width: '100%',
                            height: isMobile ? 115 : 136,
                            objectFit: 'contain',
                            background: '#f1f5f9'
                          }}
                        />
                        <span
                          style={{
                            position: 'absolute',
                            right: 6,
                            bottom: 6,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 3,
                            background: 'rgba(15, 23, 42, 0.76)',
                            color: '#ffffff',
                            fontSize: 10.2,
                            fontWeight: 700,
                            padding: '2px 7px',
                            borderRadius: 999
                          }}
                        >
                          <ZoomIn size={11} /> មើលធំ
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isSaved || isScanning}
                        onClick={() => {
                          setSlotUploadTarget({ itemId: item.id, slot: slot.key });
                          slotFileInputRef.current?.click();
                        }}
                        style={{
                          width: '100%',
                          height: isMobile ? 96 : 86,
                          borderRadius: 9,
                          border: '1.5px dashed #cbd5e1',
                          background: '#ffffff',
                          color: '#64748b',
                          fontSize: 11.4,
                          fontWeight: 700,
                          fontFamily: 'inherit',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 4,
                          cursor: isSaved || isScanning ? 'default' : 'pointer'
                        }}
                      >
                        <Plus size={15} />
                        <span>បន្ថែម{slot.label}</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {/* Right/Bottom: Unified Editable Student Profile Form */}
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
                      padding: '32px 16px',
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
                        ? 'កំពុងពិនិត្យ និងបង្វិលឯកសារទាំង ២ សន្លឹកឱ្យឈរត្រង់...'
                        : 'AI កំពុងអានផ្ទៀងផ្ទាត់ពាក្យសុំចូលរៀន + សំបុត្រកំណើត បញ្ចូលជាសិស្សតែ ១...'}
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
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, gridColumn: isMobile ? 'auto' : 'span 2' }}>
                        <div>
                          <label style={labelStyle}>ភេទ</label>
                          <MobileCustomSelect
                            value={item.profile.gender || 'បព្វជិត'}
                            disabled={isSaved}
                            onChange={(e) => handleUpdateField(item.id, 'gender', e.target.value)}
                            style={fieldStyle}
                          >
                            <option value="បព្វជិត">បព្វជិត</option>
                            <option value="ប្រុស">ប្រុស</option>
                            <option value="ស្រី">ស្រី</option>
                          </MobileCustomSelect>
                        </div>
                        <div>
                          <label style={labelStyle}>សិស្ស</label>
                          <MobileCustomSelect
                            value={item.profile.status || 'ថ្មី'}
                            disabled={isSaved}
                            onChange={(e) => handleUpdateField(item.id, 'status', e.target.value)}
                            style={fieldStyle}
                          >
                            <option value="ថ្មី">ថ្មី</option>
                            <option value="ចាស់">ចាស់</option>
                          </MobileCustomSelect>
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr 1fr' : '1.1fr 1.1fr 1.2fr', gap: 8 }}>
                      <div>
                        <label style={labelStyle}>ឈ្មោះឪពុក (សំបុត្រកំណើត)</label>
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
                        <label style={labelStyle}>ឈ្មោះម្ដាយ (សំបុត្រកំណើត)</label>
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
                        <label style={{ ...labelStyle, color: '#0f766e' }}>លេខទូរសព្ទអាណាព្យាបាល</label>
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

                    {showMonkFields && (
                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: isMobile ? '1fr 1fr' : '1.2fr 0.8fr 0.55fr 1.15fr 1fr 1.05fr',
                          gap: 8,
                          padding: 9,
                          borderRadius: 10,
                          background: '#f0f9ff',
                          border: '1px solid #bae6fd'
                        }}
                      >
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
                          <MobileCustomSelect
                            value={item.profile.monkRank || ''}
                            disabled={isSaved}
                            onChange={(e) => handleUpdateField(item.id, 'monkRank', e.target.value)}
                            style={fieldStyle}
                          >
                            <option value="">—</option>
                            <option value="សាមណេរ">សាមណេរ</option>
                            <option value="ភិក្ខុ">ភិក្ខុ</option>
                          </MobileCustomSelect>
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
                        <div>
                          <label style={labelStyle}>លេខសង្ឃដីកា/ឆាយា</label>
                          <input
                            type="text"
                            value={item.profile.monkDocNo || ''}
                            disabled={isSaved}
                            onChange={(e) => handleUpdateField(item.id, 'monkDocNo', e.target.value)}
                            style={fieldStyle}
                          />
                        </div>
                        <div>
                          <label style={labelStyle}>ទូរសព្ទចៅអធិការ</label>
                          <input
                            type="tel"
                            value={item.profile.secondaryPhone || ''}
                            disabled={isSaved}
                            onChange={(e) => handleUpdateField(item.id, 'secondaryPhone', e.target.value)}
                            placeholder="012 / 097..."
                            style={fieldStyle}
                          />
                        </div>
                      </div>
                    )}

                    <div style={{ fontSize: 11.5, color: '#0369a1', fontWeight: 600 }}>
                      💡 ពេលចុចរក្សាទុក ប្រព័ន្ធនឹងភ្ជាប់រូបឯកសារទាំង {fmtNum((enrollPhoto ? 1 : 0) + (birthPhoto ? 1 : 0))} សន្លឹកចូលសិស្សនេះតែម្ដង (មិនស្ទួន)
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

      {/* Fullscreen Continuous Paired Live Camera Modal */}
      {cameraOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 2000,
            background: '#020617',
            display: 'flex',
            flexDirection: 'column',
            color: '#ffffff'
          }}
        >
          {/* Camera Top Header */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              padding: isMobile ? '10px 12px' : '12px 18px',
              background: 'rgba(15, 23, 42, 0.92)',
              borderBottom: '1px solid rgba(255,255,255,0.12)',
              zIndex: 3
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span
                style={{
                  padding: '4px 10px',
                  borderRadius: 999,
                  background: '#ffffff',
                  color: '#0f172a',
                  fontSize: 12.2,
                  fontWeight: 900
                }}
              >
                សិស្សទី {fmtNum(activeStudentNumber)}
              </span>

              <button
                type="button"
                onClick={() => setCameraStep('enroll')}
                style={{
                  padding: '4px 10px',
                  borderRadius: 999,
                  border: cameraStep === 'enroll' ? '1.5px solid #5eead4' : '1px solid rgba(255,255,255,0.2)',
                  background: cameraStep === 'enroll' ? '#0f766e' : draftPair.enrollPhoto ? 'rgba(16, 185, 129, 0.25)' : 'rgba(255,255,255,0.08)',
                  color: '#ffffff',
                  fontSize: 11.6,
                  fontWeight: 800,
                  fontFamily: 'inherit',
                  cursor: 'pointer'
                }}
              >
                {draftPair.enrollPhoto ? '✓ ' : '១. '}ពាក្យចូលរៀន
              </button>

              <button
                type="button"
                onClick={() => setCameraStep('birth')}
                style={{
                  padding: '4px 10px',
                  borderRadius: 999,
                  border: cameraStep === 'birth' ? '1.5px solid #fcd34d' : '1px solid rgba(255,255,255,0.2)',
                  background: cameraStep === 'birth' ? '#d97706' : draftPair.birthCertPhoto ? 'rgba(245, 158, 11, 0.25)' : 'rgba(255,255,255,0.08)',
                  color: '#ffffff',
                  fontSize: 11.6,
                  fontWeight: 800,
                  fontFamily: 'inherit',
                  cursor: 'pointer'
                }}
              >
                {draftPair.birthCertPhoto ? '✓ ' : '២. '}សំបុត្រកំណើត
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {cameraReady && (
                <button
                  type="button"
                  onClick={() => setCameraFacing((f) => (f === 'environment' ? 'user' : 'environment'))}
                  title="ប្ដូរកាមេរ៉ាមុខ/ក្រោយ"
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 10,
                    border: '1px solid rgba(255,255,255,0.22)',
                    background: 'rgba(255,255,255,0.1)',
                    color: '#ffffff',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer'
                  }}
                >
                  <SwitchCamera size={16} />
                </button>
              )}

              <button
                type="button"
                onClick={handleCloseCamera}
                style={{
                  height: 34,
                  padding: '0 13px',
                  borderRadius: 10,
                  border: 'none',
                  background: cameraCapturedStudentsTotal > 0 ? '#16a34a' : 'rgba(255,255,255,0.18)',
                  color: '#ffffff',
                  fontSize: 12.6,
                  fontWeight: 800,
                  fontFamily: 'inherit',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                  cursor: 'pointer'
                }}
              >
                {cameraCapturedStudentsTotal > 0
                  ? `✓ រួចរាល់ (${fmtNum(cameraCapturedStudentsTotal)} នាក់)`
                  : '✕ បិទ'}
              </button>
            </div>
          </div>

          {/* Center Live Viewfinder (or Graceful Native Capture Fallback) */}
          <div style={{ flex: 1, position: 'relative', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {!cameraError ? (
              <>
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    display: 'block'
                  }}
                />

                {/* A4 Document Framing Guide */}
                <div
                  style={{
                    position: 'absolute',
                    inset: isMobile ? '10% 7%' : '8% 22%',
                    border: `2.5px dashed ${cameraStep === 'enroll' ? 'rgba(94, 234, 212, 0.85)' : 'rgba(252, 211, 77, 0.9)'}`,
                    borderRadius: 16,
                    pointerEvents: 'none',
                    boxShadow: '0 0 0 9999px rgba(2, 6, 23, 0.28)'
                  }}
                />

                {/* Active Prompt Banner on Viewfinder */}
                <div
                  style={{
                    position: 'absolute',
                    top: 14,
                    left: '50%',
                    transform: 'translateX(-50%)',
                    maxWidth: '92%',
                    padding: '7px 15px',
                    borderRadius: 999,
                    background: cameraStep === 'enroll' ? 'rgba(15, 118, 110, 0.92)' : 'rgba(217, 119, 6, 0.92)',
                    color: '#ffffff',
                    fontSize: isMobile ? 12.6 : 13.8,
                    fontWeight: 900,
                    whiteSpace: 'nowrap',
                    boxShadow: '0 4px 14px rgba(0,0,0,0.35)',
                    pointerEvents: 'none'
                  }}
                >
                  {cameraStep === 'enroll'
                    ? `📄 ថត «ពាក្យសុំចូលរៀន» (សិស្សទី ${fmtNum(activeStudentNumber)})`
                    : `🪪 ថត «សំបុត្រកំណើត» (សិស្សទី ${fmtNum(activeStudentNumber)})`}
                </div>

                {/* Live Toast Feedback */}
                {cameraNotice && (
                  <div
                    style={{
                      position: 'absolute',
                      bottom: 16,
                      left: '50%',
                      transform: 'translateX(-50%)',
                      maxWidth: '92%',
                      padding: '7px 14px',
                      borderRadius: 10,
                      background: 'rgba(15, 23, 42, 0.88)',
                      border: '1px solid rgba(255,255,255,0.22)',
                      color: '#86efac',
                      fontSize: 12.5,
                      fontWeight: 800,
                      whiteSpace: 'nowrap',
                      pointerEvents: 'none'
                    }}
                  >
                    {cameraNotice}
                  </div>
                )}

                {/* Brief Camera Shutter Flash */}
                {shutterFlash && (
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      background: 'rgba(255, 255, 255, 0.65)',
                      pointerEvents: 'none'
                    }}
                  />
                )}
              </>
            ) : (
              /* Fallback UI if getUserMedia is blocked (e.g. non-HTTPS LAN IP or PC without webcam) */
              <div
                style={{
                  maxWidth: 420,
                  margin: '0 16px',
                  padding: 20,
                  borderRadius: 18,
                  background: '#0f172a',
                  border: '1px solid rgba(255,255,255,0.16)',
                  textAlign: 'center',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 12
                }}
              >
                <AlertTriangle size={28} color="#fbbf24" />
                <div style={{ fontSize: 13.5, fontWeight: 700, color: '#e2e8f0', lineHeight: 1.5 }}>
                  {cameraError}
                </div>
                <button
                  type="button"
                  onClick={() => nativeCameraFallbackRef.current?.click()}
                  style={{
                    width: '100%',
                    height: 46,
                    borderRadius: 12,
                    border: 'none',
                    background: cameraStep === 'enroll' ? '#0f766e' : '#d97706',
                    color: '#ffffff',
                    fontSize: 14,
                    fontWeight: 900,
                    fontFamily: 'inherit',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                    cursor: 'pointer'
                  }}
                >
                  <Camera size={18} />
                  {cameraStep === 'enroll'
                    ? `ថត ពាក្យសុំចូលរៀន (សិស្សទី ${fmtNum(activeStudentNumber)})`
                    : `ថត សំបុត្រកំណើត (សិស្សទី ${fmtNum(activeStudentNumber)})`}
                </button>
              </div>
            )}
          </div>

          {/* Bottom Thumb-Friendly Shutter Dock */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr auto 1fr',
              alignItems: 'center',
              gap: 10,
              padding: isMobile ? '14px 16px 22px' : '14px 24px 18px',
              background: 'rgba(15, 23, 42, 0.96)',
              borderTop: '1px solid rgba(255,255,255,0.12)'
            }}
          >
            {/* Left: Current Draft Preview + Undo/Retake */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {(draftPair.enrollPhoto || draftPair.birthCertPhoto) && (
                <img
                  src={(draftPair.enrollPhoto || draftPair.birthCertPhoto).previewUrl}
                  alt="draft"
                  style={{
                    width: 44,
                    height: 54,
                    borderRadius: 8,
                    objectFit: 'cover',
                    border: '2px solid #5eead4'
                  }}
                />
              )}
              {(draftPair.enrollPhoto || draftPair.birthCertPhoto || sessionPairIds.length > 0) && (
                <button
                  type="button"
                  onClick={handleCameraUndoLast}
                  style={{
                    height: 36,
                    padding: '0 10px',
                    borderRadius: 10,
                    border: '1px solid rgba(255,255,255,0.22)',
                    background: 'rgba(255,255,255,0.1)',
                    color: '#ffffff',
                    fontSize: 12,
                    fontWeight: 700,
                    fontFamily: 'inherit',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    cursor: 'pointer'
                  }}
                >
                  <Undo2 size={14} /> ថតវិញ
                </button>
              )}
            </div>

            {/* Center: BIG Circular Shutter Button */}
            <button
              type="button"
              disabled={!cameraReady}
              onClick={handleCameraSnap}
              title="ចុចថត (Space / Enter)"
              style={{
                width: 72,
                height: 72,
                borderRadius: '50%',
                border: `4px solid ${cameraStep === 'enroll' ? '#5eead4' : '#fcd34d'}`,
                background: cameraReady ? '#ffffff' : 'rgba(255,255,255,0.3)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: cameraReady ? 'pointer' : 'not-allowed',
                boxShadow: '0 0 0 4px rgba(255,255,255,0.14)'
              }}
            >
              <span
                style={{
                  width: 54,
                  height: 54,
                  borderRadius: '50%',
                  background: cameraStep === 'enroll' ? '#0f766e' : '#d97706',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#ffffff'
                }}
              >
                <Camera size={24} />
              </span>
            </button>

            {/* Right: Skip Sheet / Next Student */}
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={handleCameraSkipStep}
                style={{
                  height: 38,
                  padding: '0 12px',
                  borderRadius: 10,
                  border: '1px solid rgba(255,255,255,0.25)',
                  background: 'rgba(255,255,255,0.1)',
                  color: '#ffffff',
                  fontSize: 12.2,
                  fontWeight: 800,
                  fontFamily: 'inherit',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  cursor: 'pointer'
                }}
              >
                <SkipForward size={14} />
                {cameraStep === 'birth' && draftPair.enrollPhoto ? 'សិស្សបន្ទាប់' : 'រំលង'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Image Zoom Lightbox */}
      {zoomItem && zoomPhoto && (
        <div
          onClick={() => setZoomTarget(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.88)',
            zIndex: 2100,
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
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span
                  style={{
                    padding: '5px 11px',
                    borderRadius: 999,
                    background: zoomTarget.slot === 'enroll' ? '#0f766e' : '#d97706',
                    color: '#ffffff',
                    fontSize: 12.4,
                    fontWeight: 800
                  }}
                >
                  {zoomTarget.slot === 'enroll' ? 'ពាក្យសុំចូលរៀន' : 'សំបុត្រកំណើត'}
                </span>
                <button
                  type="button"
                  onClick={() => handleRotateSlotPhoto(zoomItem, zoomTarget.slot, false)}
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
              </div>
              <button
                type="button"
                onClick={() => setZoomTarget(null)}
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
                src={zoomPhoto.previewUrl}
                alt={zoomTarget.slot}
                style={{ maxWidth: '100%', maxHeight: '80vh', objectFit: 'contain', display: 'block', margin: '0 auto' }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
