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
  ArrowLeftRight,
  Undo2,
  SwitchCamera,
  Scissors
} from 'lucide-react';
import { fileToBase64, rotateImageDataUrl } from '../utils/ocrCore';
import {
  scanStudentDocumentPair,
  organizeAndPairStagedSheets,
  calculateAgeFromDob
} from '../utils/birthCertOcrEngine';
import {
  uploadDocumentPhotoToStorage,
  uploadPortrait4x6ToStorage
} from '../utils/photoStorageService';
import { processPortraitPhoto4x6 } from '../utils/teacherOnlineIntake';
import { toKhmerDigits, toArabicDigits } from '../utils/khmerNumerals';
import MobileCustomSelect from './mobile/MobileCustomSelect';
import FieldProofLoupe from './FieldProofLoupe';
import PortraitCropModal from './PortraitCropModal';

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
    studyPlace: 'វត្តខេមវ័ន (បឹងស្នាយ)',
    status: 'ថ្មី',
    dob: '',
    age: '',
    village: '',
    commune: '',
    district: '',
    province: '',
    fatherName: '',
    motherName: '',
    fatherVillage: '',
    fatherCommune: '',
    fatherDistrict: '',
    fatherProvince: '',
    motherVillage: '',
    motherCommune: '',
    motherDistrict: '',
    motherProvince: '',
    guardianVillage: '',
    guardianCommune: '',
    guardianDistrict: '',
    guardianProvince: '',
    guardianPhone: '',
    guardianPhoneOwner: 'parents',
    secondaryPhone: '',
    secondaryPhoneOwner: 'abbot',
    thirdPhone: '',
    thirdPhoneOwner: 'abbot'
  };
}

function mergeTwoStudentProfiles(existingProfile = {}, incomingProfile = {}, incomingIsBirth = false) {
  const birthSide = incomingIsBirth ? incomingProfile : existingProfile;
  const enrollSide = incomingIsBirth ? existingProfile : incomingProfile;
  const pick = (primary, secondary) => String(primary || '').trim() || String(secondary || '').trim() || '';

  return {
    ...createEmptyProfile(),
    ...enrollSide,
    ...birthSide,
    // Prefer Birth Certificate for civil identity + parents, Enrollment Form for school/monk/contact info
    name: pick(birthSide.name, enrollSide.name),
    nameLatin: pick(enrollSide.nameLatin, birthSide.nameLatin),
    gender: pick(enrollSide.monkRank ? 'បព្វជិត' : enrollSide.gender, birthSide.gender) || 'បព្វជិត',
    monkRank: pick(enrollSide.monkRank, birthSide.monkRank),
    vassa: pick(enrollSide.vassa, birthSide.vassa),
    templeName: pick(enrollSide.templeName, birthSide.templeName),
    templeVillage: pick(enrollSide.templeVillage, birthSide.templeVillage),
    templeCommune: pick(enrollSide.templeCommune, birthSide.templeCommune),
    templeDistrict: pick(enrollSide.templeDistrict, birthSide.templeDistrict),
    templeProvince: pick(enrollSide.templeProvince, birthSide.templeProvince),
    monkDocType: pick(enrollSide.monkDocType, birthSide.monkDocType),
    monkDocNo: pick(enrollSide.monkDocNo, birthSide.monkDocNo),
    studentRole: pick(enrollSide.studentRole, birthSide.studentRole),
    studyPlace: pick(enrollSide.studyPlace, birthSide.studyPlace) || 'វត្តខេមវ័ន (បឹងស្នាយ)',
    status: pick(enrollSide.status, birthSide.status) || 'ថ្មី',
    dob: pick(birthSide.dob, enrollSide.dob),
    age: pick(birthSide.age, enrollSide.age),
    village: pick(birthSide.village, enrollSide.village),
    commune: pick(birthSide.commune, enrollSide.commune),
    district: pick(birthSide.district, enrollSide.district),
    province: pick(birthSide.province, enrollSide.province),
    fatherName: pick(birthSide.fatherName, enrollSide.fatherName),
    motherName: pick(birthSide.motherName, enrollSide.motherName),
    fatherVillage: pick(birthSide.fatherVillage, enrollSide.fatherVillage),
    fatherCommune: pick(birthSide.fatherCommune, enrollSide.fatherCommune),
    fatherDistrict: pick(birthSide.fatherDistrict, enrollSide.fatherDistrict),
    fatherProvince: pick(birthSide.fatherProvince, enrollSide.fatherProvince),
    motherVillage: pick(birthSide.motherVillage, enrollSide.motherVillage),
    motherCommune: pick(birthSide.motherCommune, enrollSide.motherCommune),
    motherDistrict: pick(birthSide.motherDistrict, enrollSide.motherDistrict),
    motherProvince: pick(birthSide.motherProvince, enrollSide.motherProvince),
    guardianVillage: pick(birthSide.guardianVillage, enrollSide.guardianVillage),
    guardianCommune: pick(birthSide.guardianCommune, enrollSide.guardianCommune),
    guardianDistrict: pick(birthSide.guardianDistrict, enrollSide.guardianDistrict),
    guardianProvince: pick(birthSide.guardianProvince, enrollSide.guardianProvince),
    guardianPhone: pick(enrollSide.guardianPhone, birthSide.guardianPhone),
    guardianPhoneOwner: enrollSide.guardianPhone ? enrollSide.guardianPhoneOwner || 'parents' : birthSide.guardianPhoneOwner || 'parents',
    secondaryPhone: pick(enrollSide.secondaryPhone, birthSide.secondaryPhone),
    secondaryPhoneOwner: enrollSide.secondaryPhone ? enrollSide.secondaryPhoneOwner || 'abbot' : birthSide.secondaryPhoneOwner || 'abbot',
    thirdPhone: pick(enrollSide.thirdPhone, birthSide.thirdPhone),
    thirdPhoneOwner: enrollSide.thirdPhone ? enrollSide.thirdPhoneOwner || 'abbot' : birthSide.thirdPhoneOwner || 'abbot'
  };
}

function createPairRecord({
  enrollPhoto = null,
  birthCertPhoto = null,
  gradeKey = 'k',
  fromLiveCamera = false,
  status = 'pending',
  stage = 'pending',
  progressPct = 0,
  progressLabel = '',
  scanStartedAt = 0,
  matchReason = ''
}) {
  return {
    id: `pair-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    isPair: true,
    status,
    stage,
    progressPct,
    progressLabel,
    scanStartedAt,
    readingStartedAt: 0,
    matchReason,
    saved: false,
    error: '',
    fromLiveCamera,
    enrollPhoto,
    birthCertPhoto,
    portraitPhoto: null,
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
    fatherAddress: { village: '', commune: '', district: '', province: '' },
    motherAddress: { village: '', commune: '', district: '', province: '' },
    guardianAddressSource: '',
    fieldBoxes: { birth: {}, enroll: {} },
    gradeKey,
    defaultStatus: 'ថ្មី',
    profile: createEmptyProfile()
  };
}

function extractDataUrl(raw) {
  if (!raw) return '';
  if (typeof raw === 'string') return raw;
  if (typeof raw === 'object' && typeof raw.dataUrl === 'string') return raw.dataUrl;
  return '';
}

function normalizePhotoEntry(photo) {
  if (!photo) return null;
  const previewUrl = extractDataUrl(photo.previewUrl);
  if (!previewUrl) return null;
  if (previewUrl === photo.previewUrl) return photo;
  return { ...photo, previewUrl };
}

// Defensive helpers so any legacy single-sheet item in memory never breaks rendering
function getEnrollPhoto(item) {
  if (!item) return null;
  if (item.enrollPhoto) return normalizePhotoEntry(item.enrollPhoto);
  const legacyUrl = extractDataUrl(item.previewUrl);
  if (!item.isPair && legacyUrl && item.docType === 'enroll_form') {
    return {
      previewUrl: legacyUrl,
      fileName: item.fileName || 'enroll.jpg',
      fileSize: item.fileSize || 0,
      rotatedDegrees: item.rotatedDegrees || 0
    };
  }
  return null;
}

function getBirthPhoto(item) {
  if (!item) return null;
  if (item.birthCertPhoto) return normalizePhotoEntry(item.birthCertPhoto);
  const legacyUrl = extractDataUrl(item.previewUrl);
  if (!item.isPair && legacyUrl && item.docType !== 'enroll_form') {
    return {
      previewUrl: legacyUrl,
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
  const [scanNowMs, setScanNowMs] = useState(() => Date.now());
  const [organizingState, setOrganizingState] = useState(null); // { pct, stage, doneCount, totalCount, label, startedAt } | null
  const [lastSortBanner, setLastSortBanner] = useState('');
  const [highlightedCardId, setHighlightedCardId] = useState('');
  const [activeProof, setActiveProof] = useState(null); // { itemId, fieldKey, anchorEl } | null
  const [cropTarget, setCropTarget] = useState(null); // { itemId } | null
  const proofBlurTimerRef = useRef(null);

  // Continuous Free-Order Live Camera Modal state (also supports 1-shot missing-slot capture!)
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraFacing, setCameraFacing] = useState('environment');
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [cameraSlotTarget, setCameraSlotTarget] = useState(null); // { itemId, slot: 'enroll' | 'birth', studentName } | null
  const [cameraSessionSheets, setCameraSessionSheets] = useState([]);
  const [shutterFlash, setShutterFlash] = useState(false);
  const [cameraNotice, setCameraNotice] = useState('');

  const batchUploadRef = useRef(null);
  const slotFileInputRef = useRef(null);
  const slotCameraInputRef = useRef(null);
  const slotUploadTargetRef = useRef(null);
  const portraitFileInputRef = useRef(null);
  const portraitUploadTargetIdRef = useRef(null);
  const nativeCameraFallbackRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const noticeTimerRef = useRef(null);
  const highlightTimerRef = useRef(null);
  const processingIdsRef = useRef(new Set());
  const organizingRef = useRef(false);
  const processFreeOrderSheetsRef = useRef(null);
  const pendingAutoScanBufferRef = useRef([]);
  const cameraSessionSheetsRef = useRef([]);
  const queueRef = useRef(queue);
  queueRef.current = queue;
  const cardRefs = useRef({});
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
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
      if (proofBlurTimerRef.current) clearTimeout(proofBlurTimerRef.current);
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

  // Run combined 2-sheet paired AI OCR for 1 student (also auto-merges solo uploads into an existing unsaved opposite-slot card of the same student!)
  const runPairScanForItem = useCallback(
    async (
      itemId,
      enrollPhoto,
      birthCertPhoto,
      { skipAutoOrient = false, skipPreClassify = false, monkDefault = true } = {}
    ) => {
      if (processingIdsRef.current.has(itemId)) return;
      processingIdsRef.current.add(itemId);

      const patchItem = (updater) => {
        if (!mountedRef.current) return;
        setQueue((prev) =>
          prev.map((it) => (it.id === itemId ? (typeof updater === 'function' ? updater(it) : { ...it, ...updater }) : it))
        );
      };

      const startedAt = Date.now();
      patchItem({
        status: 'scanning',
        stage: skipPreClassify ? 'preparing' : 'orienting',
        progressPct: skipPreClassify ? 36 : 5,
        progressLabel: skipPreClassify
          ? 'ញែកប្រភេទ & ចាប់គូរួច — កំពុងពង្រីករូបច្បាស់...'
          : skipAutoOrient
            ? 'កំពុងផ្ទៀងប្រភេទក្រដាស និងពង្រីករូប...'
            : 'កំពុងពិនិត្យទិស និងប្រភេទក្រដាសទាំង ២ សន្លឹក...',
        scanStartedAt: startedAt,
        readingStartedAt: 0,
        error: ''
      });

      try {
        const res = await scanStudentDocumentPair({
          enrollDataUrl: enrollPhoto?.previewUrl || '',
          enrollFileSize: enrollPhoto?.fileSize || 0,
          birthCertDataUrl: birthCertPhoto?.previewUrl || '',
          birthCertFileSize: birthCertPhoto?.fileSize || 0,
          referenceYear: yNum,
          monkMaleDefault: monkDefault,
          skipAutoOrient,
          skipPreClassify,
          onStage: (stage) =>
            patchItem((prev) => ({
              ...prev,
              stage,
              ...(stage === 'reading' && !prev.readingStartedAt ? { readingStartedAt: Date.now() } : {})
            })),
          onProgress: ({ pct, stage, label } = {}) =>
            patchItem((prev) => ({
              ...prev,
              stage: stage || prev.stage,
              progressPct: Math.max(Number(prev.progressPct) || 0, Number(pct) || 0),
              progressLabel: label || prev.progressLabel,
              ...(stage === 'reading' && !prev.readingStartedAt ? { readingStartedAt: Date.now() } : {})
            }))
        });

        if (!mountedRef.current) return;
        setQueue((prev) => {
          const targetIdx = prev.findIndex((it) => it.id === itemId);
          if (targetIdx < 0) return prev;
          const curItem = prev[targetIdx];
          const prevEnroll = getEnrollPhoto(curItem);
          const prevBirth = getBirthPhoto(curItem);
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

          const nextProfile = {
            ...createEmptyProfile(),
            ...res.profile,
            fatherName: res.fatherName || res.profile?.fatherName || '',
            motherName: res.motherName || res.profile?.motherName || '',
            status: curItem.defaultStatus || 'ថ្មី'
          };

          const keepManualPortrait =
            curItem.portraitPhoto &&
            (curItem.portraitPhoto.source === 'upload' || curItem.portraitPhoto.source === 'manual_crop');
          const nextPortrait = keepManualPortrait
            ? curItem.portraitPhoto
            : res.portraitPhotoDataUrl
              ? {
                  previewUrl: res.portraitPhotoDataUrl,
                  source: 'auto_crop',
                  box: res.portraitPhotoBox || null
                }
              : null;

          const updatedCard = {
            ...curItem,
            isPair: true,
            status: 'ready',
            stage: 'done',
            progressPct: 100,
            progressLabel: 'រួចរាល់ ១០០%',
            error: '',
            enrollPhoto: nextEnroll,
            birthCertPhoto: nextBirth,
            portraitPhoto: nextPortrait,
            docType: res.docType || (nextEnroll && nextBirth ? 'paired' : nextEnroll ? 'enroll_form' : 'birth_cert'),
            docKind:
              res.docKind ||
              (nextEnroll && nextBirth
                ? 'ពាក្យចូលរៀន + សំបុត្រកំណើត'
                : nextEnroll
                  ? 'ពាក្យសុំចូលរៀន'
                  : 'សំបុត្រកំណើត'),
            gradeKey: res.detectedGradeKey || curItem.gradeKey,
            rawGender: res.rawGender || '',
            fatherName: res.fatherName || '',
            motherName: res.motherName || '',
            fatherAddress: res.fatherAddress || { village: '', commune: '', district: '', province: '' },
            motherAddress: res.motherAddress || { village: '', commune: '', district: '', province: '' },
            guardianAddressSource: res.guardianAddressSource || '',
            fieldBoxes: res.fieldBoxes || { birth: {}, enroll: {} },
            profile: nextProfile
          };

          // Bonus Smart Merge: if this is a 1-sheet solo card and another unsaved ready solo card
          // in the queue already holds the OPPOSITE sheet of the EXACT same student, merge them into 1 card!
          const isSoloNew = Boolean(nextEnroll) !== Boolean(nextBirth);
          const newNameKey = normalizeNameKey(nextProfile.name);
          const newDob = String(nextProfile.dob || '').trim();
          if (isSoloNew && (newNameKey || newDob)) {
            const partnerIdx = prev.findIndex((other, idx) => {
              if (idx === targetIdx || other.saved || other.status !== 'ready') return false;
              const oEnroll = getEnrollPhoto(other);
              const oBirth = getBirthPhoto(other);
              const oppositeSlot =
                (Boolean(nextEnroll) && !nextBirth && !oEnroll && Boolean(oBirth)) ||
                (!nextEnroll && Boolean(nextBirth) && Boolean(oEnroll) && !oBirth);
              if (!oppositeSlot) return false;
              const otherNameKey = normalizeNameKey(other.profile?.name);
              const otherDob = String(other.profile?.dob || '').trim();
              if (newNameKey && otherNameKey && newNameKey === otherNameKey) return true;
              if (newDob && otherDob && newDob === otherDob && newNameKey && otherNameKey) {
                // Same exact DOB + shared surname prefix (handles 1-char handwriting difference)
                const s1 = String(nextProfile.name || '').trim().split(/\s+/)[0] || '';
                const s2 = String(other.profile?.name || '').trim().split(/\s+/)[0] || '';
                if (s1 && s2 && (s1 === s2 || newNameKey.slice(0, 3) === otherNameKey.slice(0, 3))) return true;
              }
              return false;
            });

            if (partnerIdx >= 0) {
              const partner = prev[partnerIdx];
              const incomingIsBirth = Boolean(nextBirth && !nextEnroll);
              const mergedProfile = mergeTwoStudentProfiles(partner.profile, nextProfile, incomingIsBirth);
              const mergedEnroll = nextEnroll || getEnrollPhoto(partner);
              const mergedBirth = nextBirth || getBirthPhoto(partner);
              const mergedPortrait =
                (updatedCard.portraitPhoto?.source === 'upload' && updatedCard.portraitPhoto) ||
                (partner.portraitPhoto?.source === 'upload' && partner.portraitPhoto) ||
                updatedCard.portraitPhoto ||
                partner.portraitPhoto ||
                null;
              const mergedCard = {
                ...partner,
                isPair: true,
                status: 'ready',
                stage: 'done',
                progressPct: 100,
                progressLabel: 'រួចរាល់ ១០០%',
                error: '',
                enrollPhoto: mergedEnroll,
                birthCertPhoto: mergedBirth,
                portraitPhoto: mergedPortrait,
                docType: 'paired',
                docKind: 'ពាក្យចូលរៀន + សំបុត្រកំណើត',
                gradeKey: incomingIsBirth ? (partner.gradeKey || updatedCard.gradeKey) : (updatedCard.gradeKey || partner.gradeKey),
                fatherName: mergedProfile.fatherName || partner.fatherName || updatedCard.fatherName || '',
                motherName: mergedProfile.motherName || partner.motherName || updatedCard.motherName || '',
                fatherAddress: incomingIsBirth ? updatedCard.fatherAddress : partner.fatherAddress,
                motherAddress: incomingIsBirth ? updatedCard.motherAddress : partner.motherAddress,
                fieldBoxes: {
                  birth: incomingIsBirth
                    ? (updatedCard.fieldBoxes?.birth || {})
                    : (partner.fieldBoxes?.birth || {}),
                  enroll: incomingIsBirth
                    ? (partner.fieldBoxes?.enroll || {})
                    : (updatedCard.fieldBoxes?.enroll || {})
                },
                profile: mergedProfile
              };
              return prev
                .map((it, idx) => (idx === partnerIdx ? mergedCard : it))
                .filter((_, idx) => idx !== targetIdx);
            }
          }

          return prev.map((it, idx) => (idx === targetIdx ? updatedCard : it));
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

  // Master Free-Order Instant Auto-Scan Engine:
  // 1) Auto-classifies EVERY sheet (`enroll_form` vs `birth_cert`) + auto-orients upright
  // 2) Auto-pairs sheets belonging to the SAME student (never mixes different monks!)
  // 3) Immediately creates properly-slotted student cards & runs full OCR in parallel (concurrency 2)
  // Safely queues concurrent uploads via pendingAutoScanBufferRef so zero files are ever dropped!
  const processFreeOrderSheets = useCallback(
    async (incomingSheets = []) => {
      if (!canEdit) return;
      const flatSheets = (incomingSheets || []).filter((s) => Boolean(s?.photo?.previewUrl));
      if (flatSheets.length === 0) return;

      if (organizingRef.current) {
        pendingAutoScanBufferRef.current.push(...flatSheets);
        return;
      }

      organizingRef.current = true;
      const startedAt = Date.now();
      setLastSortBanner('');
      setOrganizingState({
        pct: 8,
        stage: 'classifying',
        doneCount: 0,
        totalCount: flatSheets.length,
        label: `កំពុងញែក & ចាប់គូឯកសារ (${fmtNum(flatSheets.length)} សន្លឹក)...`,
        startedAt
      });

      let createdRecords = [];
      let packets = [];
      try {
        const res = await organizeAndPairStagedSheets(flatSheets, {
          onProgress: (info) => {
            if (!mountedRef.current) return;
            setOrganizingState((prev) => ({
              ...(prev || { startedAt }),
              ...info
            }));
          }
        });
        if (!mountedRef.current) return;

        packets = res.packets || [];
        const scanBootMs = Date.now();
        createdRecords = packets.map((pkt) =>
          createPairRecord({
            enrollPhoto: pkt.enrollPhoto,
            birthCertPhoto: pkt.birthCertPhoto,
            gradeKey: defaultGradeKey,
            fromLiveCamera: false,
            status: 'scanning',
            stage: 'preparing',
            progressPct: 38,
            progressLabel: 'ញែកប្រភេទ & រៀបគូរួច — កំពុងអានទិន្នន័យ...',
            scanStartedAt: scanBootMs,
            matchReason: pkt.matchReason || ''
          })
        );

        setQueue((prev) => [...prev, ...createdRecords]);
      } catch (err) {
        if (mountedRef.current) {
          setLastSortBanner(`⚠️ ${err?.message || 'មិនអាចញែកឯកសារបានទេ — សូមសាកម្ដងទៀត'}`);
        }
      } finally {
        if (mountedRef.current) setOrganizingState(null);
        organizingRef.current = false;
      }

      // Launch OCR for this organized batch right away (non-blocking if more uploads arrive!)
      const runBatchOcr = async () => {
        if (createdRecords.length === 0) return;
        const concurrency = 2;
        let cursor = 0;
        const worker = async () => {
          while (cursor < createdRecords.length) {
            const idx = cursor++;
            const rec = createdRecords[idx];
            const pkt = packets[idx];
            await runPairScanForItem(rec.id, rec.enrollPhoto, rec.birthCertPhoto, {
              skipAutoOrient: Boolean(pkt?.preClassified),
              skipPreClassify: Boolean(pkt?.preClassified),
              monkDefault: true
            });
          }
        };
        await Promise.all(Array.from({ length: Math.min(concurrency, createdRecords.length) }, worker));
      };

      // Drain any sheets uploaded while Phase 1 was organizing
      const buffered = pendingAutoScanBufferRef.current.splice(0);
      await Promise.all([
        runBatchOcr(),
        buffered.length > 0 && processFreeOrderSheetsRef.current
          ? processFreeOrderSheetsRef.current(buffered)
          : Promise.resolve()
      ]);
    },
    [canEdit, defaultGradeKey, fmtNum, runPairScanForItem, setQueue]
  );

  useEffect(() => {
    processFreeOrderSheetsRef.current = processFreeOrderSheets;
  }, [processFreeOrderSheets]);

  // Attach a photo (from Upload or Camera) directly into a missing slot on an existing student card & auto-rescan!
  const attachPhotoToSlotAndRescan = useCallback(
    async (target, photoObj) => {
      if (!target || !photoObj || !canEdit) return;
      const existingCard = (queueRef.current || []).find((it) => it.id === target.itemId);
      if (!existingCard) return;

      const nextEnroll = target.slot === 'enroll' ? photoObj : getEnrollPhoto(existingCard);
      const nextBirth = target.slot === 'birth' ? photoObj : getBirthPhoto(existingCard);

      setQueue((prev) =>
        prev.map((it) => {
          if (it.id !== target.itemId) return it;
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

      await runPairScanForItem(target.itemId, nextEnroll, nextBirth, {
        skipAutoOrient: false,
        skipPreClassify: false,
        monkDefault: true
      });
    },
    [canEdit, runPairScanForItem, setQueue]
  );

  const openSlotCamera = useCallback(
    (item, slotKey) => {
      if (!canEdit || !item) return;
      const target = {
        itemId: item.id,
        slot: slotKey,
        studentName: String(item.profile?.name || '').trim()
      };
      slotUploadTargetRef.current = target;
      // On Mobile non-HTTPS LAN (where getUserMedia is unavailable), open phone's native camera directly in 1 tap!
      if (isMobile && !navigator?.mediaDevices?.getUserMedia) {
        slotCameraInputRef.current?.click();
        return;
      }
      setCameraSlotTarget(target);
      cameraSessionSheetsRef.current = [];
      setCameraSessionSheets([]);
      setCameraOpen(true);
    },
    [canEdit, isMobile]
  );

  // Free-Order Continuous Camera capture (or instant 1-shot missing-slot capture!)
  const pushPhotoToFreeCameraQueue = useCallback(
    (photoObj) => {
      if (!photoObj) return;
      if (cameraSlotTarget) {
        const target = cameraSlotTarget;
        setCameraSlotTarget(null);
        setCameraOpen(false);
        stopCameraStream();
        attachPhotoToSlotAndRescan(target, photoObj);
        return;
      }
      const entry = {
        id: `cam-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        photo: photoObj
      };
      const nextList = [...cameraSessionSheetsRef.current, entry];
      cameraSessionSheetsRef.current = nextList;
      setCameraSessionSheets(nextList);
      showCameraToast(`✓ បានថតសន្លឹកទី ${fmtNum(nextList.length)} — បន្តថតសន្លឹកបន្ទាប់!`);
    },
    [attachPhotoToSlotAndRescan, cameraSlotTarget, fmtNum, showCameraToast, stopCameraStream]
  );

  const handleCameraSnap = useCallback(() => {
    if (!videoRef.current || !cameraReady) return;
    const snap = captureVideoFrameDataUrl(videoRef.current, 1800, 0.88);
    if (!snap?.dataUrl) return;

    setShutterFlash(true);
    setTimeout(() => {
      if (mountedRef.current) setShutterFlash(false);
    }, 120);

    pushPhotoToFreeCameraQueue({
      previewUrl: snap.dataUrl,
      fileName: `cam-sheet-${Date.now()}.jpg`,
      fileSize: snap.approxBytes || 0,
      rotatedDegrees: 0
    });
  }, [cameraReady, pushPhotoToFreeCameraQueue]);

  const handleCameraUndoLast = useCallback(() => {
    if (cameraSessionSheetsRef.current.length === 0) return;
    const nextList = cameraSessionSheetsRef.current.slice(0, -1);
    cameraSessionSheetsRef.current = nextList;
    setCameraSessionSheets(nextList);
    showCameraToast('បានលុបសន្លឹកមុន — អាចថតម្ដងទៀត');
  }, [showCameraToast]);

  const handleCloseCamera = useCallback(() => {
    const captured = cameraSessionSheetsRef.current;
    cameraSessionSheetsRef.current = [];
    setCameraSessionSheets([]);
    setCameraSlotTarget(null);
    setCameraOpen(false);
    stopCameraStream();
    if (captured.length > 0) {
      processFreeOrderSheets(captured);
    }
  }, [processFreeOrderSheets, stopCameraStream]);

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
      const result = await fileToBase64(file);
      const dataUrl = extractDataUrl(result);
      if (!dataUrl) return;
      pushPhotoToFreeCameraQueue({
        previewUrl: dataUrl,
        fileName: file.name || `cam-sheet-${Date.now()}.jpg`,
        fileSize: file.size || 0,
        rotatedDegrees: 0
      });
    } catch {
      // ignore
    }
  };

  // Instant Auto-Scan on Upload / Drop / Ctrl+V Paste — zero staging tray waiting!
  const stageUploadedFilesAsPairs = useCallback(
    async (rawFiles) => {
      if (!canEdit) return;
      const files = Array.from(rawFiles || []).filter((f) => f && /^image\//i.test(f.type || 'image/jpeg'));
      if (files.length === 0) return;

      const sheets = [];
      for (const file of files) {
        try {
          const result = await fileToBase64(file);
          const dataUrl = extractDataUrl(result);
          if (!dataUrl) continue;
          sheets.push({
            id: `up-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            photo: {
              previewUrl: dataUrl,
              fileName: file.name || 'student-doc.jpg',
              fileSize: file.size || 0,
              rotatedDegrees: 0
            }
          });
        } catch {
          // skip unreadable file
        }
      }
      if (sheets.length === 0 || !mountedRef.current) return;
      await processFreeOrderSheets(sheets);
    },
    [canEdit, processFreeOrderSheets]
  );

  // Attach/replace a specific slot (enroll or birth) from file picker OR native mobile camera & auto-rescan!
  const handleReplaceSlotFile = async (rawFiles) => {
    const target = slotUploadTargetRef.current;
    slotUploadTargetRef.current = null;
    if (!target || !canEdit) return;
    const file = Array.from(rawFiles || []).find((f) => f && /^image\//i.test(f.type || 'image/jpeg'));
    if (!file) return;
    try {
      const result = await fileToBase64(file);
      const dataUrl = extractDataUrl(result);
      if (!dataUrl) return;
      await attachPhotoToSlotAndRescan(target, {
        previewUrl: dataUrl,
        fileName: file.name || `${target.slot}.jpg`,
        fileSize: file.size || 0,
        rotatedDegrees: 0
      });
    } catch {
      // ignore
    }
  };

  const scrollToMissingCard = useCallback((itemId) => {
    const el = cardRefs.current?.[itemId];
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    setHighlightedCardId(itemId);
    if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = setTimeout(() => {
      if (mountedRef.current) setHighlightedCardId('');
    }, 1800);
  }, []);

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
        // Keep legacy guardian* address fields synced with Father || Mother fallback
        if (/^(father|mother)(Village|Commune|District|Province)$/.test(field)) {
          const suffix = field.replace(/^(father|mother)/, '');
          nextProfile[`guardian${suffix}`] =
            nextProfile[`father${suffix}`] || nextProfile[`mother${suffix}`] || '';
        }
        return { ...it, profile: nextProfile };
      })
    );
  };

  const handleCopyParentAddress = (itemId, targetRole, sourceRole) => {
    setQueue((prev) =>
      prev.map((it) => {
        if (it.id !== itemId) return it;
        const p = it.profile || {};
        const src =
          sourceRole === 'father'
            ? {
                village: p.fatherVillage || '',
                commune: p.fatherCommune || '',
                district: p.fatherDistrict || '',
                province: p.fatherProvince || ''
              }
            : sourceRole === 'mother'
              ? {
                  village: p.motherVillage || '',
                  commune: p.motherCommune || '',
                  district: p.motherDistrict || '',
                  province: p.motherProvince || ''
                }
              : {
                  village: p.village || '',
                  commune: p.commune || '',
                  district: p.district || '',
                  province: p.province || ''
                };
        const prefix = targetRole === 'mother' ? 'mother' : 'father';
        const nextProfile = {
          ...p,
          [`${prefix}Village`]: src.village,
          [`${prefix}Commune`]: src.commune,
          [`${prefix}District`]: src.district,
          [`${prefix}Province`]: src.province
        };
        nextProfile.guardianVillage = nextProfile.fatherVillage || nextProfile.motherVillage || '';
        nextProfile.guardianCommune = nextProfile.fatherCommune || nextProfile.motherCommune || '';
        nextProfile.guardianDistrict = nextProfile.fatherDistrict || nextProfile.motherDistrict || '';
        nextProfile.guardianProvince = nextProfile.fatherProvince || nextProfile.motherProvince || '';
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
          portraitPhoto: it.portraitPhoto?.source === 'auto_crop' ? null : (it.portraitPhoto || null),
          fieldBoxes: {
            birth: it.fieldBoxes?.enroll || {},
            enroll: it.fieldBoxes?.birth || {}
          },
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

  const handleRotatePendingSheet = async (item) => {
    if (!item?.photo?.previewUrl) return;
    const rot = await rotateImageDataUrl(item.photo.previewUrl, 90, 1600);
    const updatedPhoto = {
      ...item.photo,
      previewUrl: rot?.dataUrl || item.photo.previewUrl,
      rotatedDegrees: ((item.photo.rotatedDegrees || 0) + 90) % 360
    };
    setQueue((prev) => prev.map((it) => (it.id === item.id ? { ...it, photo: updatedPhoto } : it)));
  };

  const handleRotateSlotPhoto = async (item, slot = 'enroll', rescanAfter = false) => {
    if (!item || processingIdsRef.current.has(item.id)) return;
    if (slot === 'sheet' || item.status === 'pending_sheet') {
      await handleRotatePendingSheet(item);
      return;
    }
    const curEnroll = getEnrollPhoto(item);
    const curBirth = getBirthPhoto(item);
    const targetPhoto = slot === 'enroll' ? curEnroll : curBirth;
    if (!targetPhoto?.previewUrl) return;

    const rot = await rotateImageDataUrl(targetPhoto.previewUrl, 90, 2000);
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
          ? {
              ...it,
              isPair: true,
              enrollPhoto: nextEnroll,
              birthCertPhoto: nextBirth,
              fieldBoxes: {
                birth: slot === 'birth' ? {} : (it.fieldBoxes?.birth || {}),
                enroll: slot === 'enroll' ? {} : (it.fieldBoxes?.enroll || {})
              }
            }
          : it
      )
    );

    if (rescanAfter) {
      await runPairScanForItem(item.id, nextEnroll, nextBirth, {
        skipAutoOrient: true,
        skipPreClassify: false,
        monkDefault: true
      });
    }
  };

  const handleRemoveItem = (itemId) => {
    setQueue((prev) => prev.filter((it) => it.id !== itemId));
    if (zoomTarget?.itemId === itemId) setZoomTarget(null);
    if (activeProof?.itemId === itemId) setActiveProof(null);
    if (cropTarget?.itemId === itemId) setCropTarget(null);
  };

  const handlePickPortraitDigitalFile = async (rawFiles) => {
    const targetId = portraitUploadTargetIdRef.current;
    portraitUploadTargetIdRef.current = null;
    if (!targetId || !canEdit) return;
    const file = Array.from(rawFiles || []).find((f) => f && /^image\//i.test(f.type || 'image/jpeg'));
    if (!file) return;
    try {
      const dataUrl = await processPortraitPhoto4x6(file, {
        targetWidth: 390,
        targetHeight: 480,
        quality: 0.9
      });
      if (!dataUrl || !mountedRef.current) return;
      setQueue((prev) =>
        prev.map((it) =>
          it.id === targetId
            ? {
                ...it,
                portraitPhoto: {
                  previewUrl: dataUrl,
                  source: 'upload',
                  box: null
                }
              }
            : it
        )
      );
    } catch {
      // ignore invalid image
    }
  };

  const handleClearPortraitPhoto = (itemId) => {
    setQueue((prev) => prev.map((it) => (it.id === itemId ? { ...it, portraitPhoto: null } : it)));
  };

  const handleConfirmPortraitCrop = ({ dataUrl, box }) => {
    if (!cropTarget?.itemId || !dataUrl) return;
    const targetId = cropTarget.itemId;
    setQueue((prev) =>
      prev.map((it) =>
        it.id === targetId
          ? {
              ...it,
              portraitPhoto: {
                previewUrl: dataUrl,
                source: 'manual_crop',
                box: box || null
              }
            }
          : it
      )
    );
    setCropTarget(null);
  };

  const openFieldProof = useCallback((itemId, fieldKey, el) => {
    if (proofBlurTimerRef.current) {
      clearTimeout(proofBlurTimerRef.current);
      proofBlurTimerRef.current = null;
    }
    setActiveProof({ itemId, fieldKey, anchorEl: el });
  }, []);

  const scheduleCloseFieldProof = useCallback(() => {
    if (proofBlurTimerRef.current) clearTimeout(proofBlurTimerRef.current);
    proofBlurTimerRef.current = setTimeout(() => {
      if (mountedRef.current) setActiveProof(null);
    }, 140);
  }, []);

  const proofProps = (itemId, fieldKey) => ({
    onFocus: (e) => openFieldProof(itemId, fieldKey, e.currentTarget),
    onBlur: scheduleCloseFieldProof
  });

  const prepareCommitEntryWithPhotos = async (item) => {
    const trimmedName = String(item?.profile?.name || '').trim();
    const enrollPhoto = getEnrollPhoto(item);
    const birthPhoto = getBirthPhoto(item);
    const portraitPhoto = normalizePhotoEntry(item?.portraitPhoto);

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

    const uploadPortraitSafe = async (dataUrl) => {
      if (!dataUrl) return '';
      try {
        const res = await uploadPortrait4x6ToStorage(dataUrl, {
          category: 'students',
          entityHint: 'scan_portrait'
        });
        return res?.publicUrl || '';
      } catch {
        return '';
      }
    };

    const [enrollFormPhotoUrl, birthCertPhotoUrl, photoUrl] = await Promise.all([
      uploadSafe(enrollPhoto?.previewUrl, 'enroll'),
      uploadSafe(birthPhoto?.previewUrl, 'birthcert'),
      uploadPortraitSafe(portraitPhoto?.previewUrl)
    ]);

    return {
      gradeKey: item.gradeKey || defaultGradeKey,
      docType: enrollPhoto && birthPhoto ? 'paired' : enrollPhoto ? 'enroll_form' : 'birth_cert',
      profile: {
        ...item.profile,
        name: trimmedName,
        dob: toArabicDigits(String(item.profile.dob || '')).trim(),
        age: toArabicDigits(String(item.profile.age || '')).trim(),
        monkDocNo: toArabicDigits(String(item.profile.monkDocNo || '')).trim(),
        studyPlace: String(item.profile.studyPlace || '').trim() || 'វត្តខេមវ័ន (បឹងស្នាយ)',
        fatherName: String(item.profile.fatherName || item.fatherName || '').trim(),
        motherName: String(item.profile.motherName || item.motherName || '').trim(),
        fatherVillage: String(item.profile.fatherVillage || '').trim(),
        fatherCommune: String(item.profile.fatherCommune || '').trim(),
        fatherDistrict: String(item.profile.fatherDistrict || '').trim(),
        fatherProvince: String(item.profile.fatherProvince || '').trim(),
        motherVillage: String(item.profile.motherVillage || '').trim(),
        motherCommune: String(item.profile.motherCommune || '').trim(),
        motherDistrict: String(item.profile.motherDistrict || '').trim(),
        motherProvince: String(item.profile.motherProvince || '').trim(),
        guardianVillage: String(
          item.profile.guardianVillage || item.profile.fatherVillage || item.profile.motherVillage || ''
        ).trim(),
        guardianCommune: String(
          item.profile.guardianCommune || item.profile.fatherCommune || item.profile.motherCommune || ''
        ).trim(),
        guardianDistrict: String(
          item.profile.guardianDistrict || item.profile.fatherDistrict || item.profile.motherDistrict || ''
        ).trim(),
        guardianProvince: String(
          item.profile.guardianProvince || item.profile.fatherProvince || item.profile.motherProvince || ''
        ).trim(),
        guardianPhone: toArabicDigits(String(item.profile.guardianPhone || '')).trim(),
        secondaryPhone: toArabicDigits(String(item.profile.secondaryPhone || '')).trim(),
        thirdPhone: toArabicDigits(String(item.profile.thirdPhone || '')).trim(),
        ...(photoUrl ? { photoUrl } : {}),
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

  const scannedItems = useMemo(
    () => queue.filter((it) => it.status !== 'pending_sheet' && it.status !== 'pending'),
    [queue]
  );

  const readyUnsavedItems = useMemo(
    () =>
      queue.filter(
        (it) =>
          !it.saved &&
          it.status !== 'pending_sheet' &&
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
  const cropItem = cropTarget ? queue.find((it) => it.id === cropTarget.itemId) : null;
  const proofItem = activeProof && !zoomTarget && !cameraOpen && !cropTarget
    ? queue.find((it) => it.id === activeProof.itemId && !it.saved && it.status !== 'scanning')
    : null;
  const zoomPhoto = zoomItem
    ? zoomTarget.slot === 'sheet'
      ? normalizePhotoEntry(zoomItem.photo)
      : zoomTarget.slot === 'portrait'
        ? normalizePhotoEntry(zoomItem.portraitPhoto)
        : zoomTarget.slot === 'enroll'
          ? getEnrollPhoto(zoomItem)
          : getBirthPhoto(zoomItem)
    : null;
  const scanningCount = queue.filter((it) => it.status === 'scanning').length;

  // Smooth live ticker ONLY while at least 1 student is actively scanning or organizing (0 CPU when idle)
  useEffect(() => {
    if (scanningCount <= 0 && !organizingState) return undefined;
    setScanNowMs(Date.now());
    const id = setInterval(() => {
      if (mountedRef.current) setScanNowMs(Date.now());
    }, 300);
    return () => clearInterval(id);
  }, [scanningCount, organizingState]);

  // Compute honest milestone-driven % for a scanning item (real milestones 5->48% & 97->100%,
  // smooth real-time asymptotic crawl capped strictly at 95% while awaiting Google AI response)
  const getLiveScanProgress = useCallback(
    (item) => {
      const basePct = Math.max(5, Math.min(100, Number(item?.progressPct) || 5));
      const startedAt = Number(item?.scanStartedAt) || scanNowMs;
      const elapsedSec = Math.max(0, Math.floor((scanNowMs - startedAt) / 1000));
      if (item?.status !== 'scanning') {
        return { pct: item?.status === 'ready' ? 100 : 0, elapsedSec };
      }
      let livePct = basePct;
      if (item.stage === 'reading' && item.readingStartedAt) {
        const readSec = Math.max(0, (scanNowMs - item.readingStartedAt) / 1000);
        const smoothAiPct = Math.min(95, 48 + Math.round(47 * (1 - Math.exp(-readSec / 6.5))));
        livePct = Math.max(basePct, smoothAiPct);
      } else if (item.stage === 'orienting') {
        const orientSec = Math.max(0, (scanNowMs - startedAt) / 1000);
        const smoothOrientPct = Math.min(28, basePct + Math.floor(orientSec * 4));
        livePct = Math.max(basePct, smoothOrientPct);
      } else if (item.stage === 'preparing') {
        livePct = Math.max(basePct, 40);
      }
      return { pct: Math.min(99, livePct), elapsedSec };
    },
    [scanNowMs]
  );

  const avgScanningPct = useMemo(() => {
    const active = queue.filter((it) => it.status === 'scanning');
    if (active.length === 0) return 0;
    const sum = active.reduce((acc, it) => acc + getLiveScanProgress(it).pct, 0);
    return Math.round(sum / active.length);
  }, [queue, getLiveScanProgress]);
  const savedCount = scannedItems.filter((it) => Boolean(it.saved)).length;
  const errorItems = useMemo(
    () => scannedItems.filter((it) => it.status === 'error' && !it.saved),
    [scannedItems]
  );
  const errorCount = errorItems.length;
  const needsNameCount = scannedItems.filter(
    (it) => !it.saved && it.status === 'ready' && !String(it.profile?.name || '').trim()
  ).length;
  const handleRetryAllErrors = useCallback(async () => {
    if (!canEdit) return;
    const toRetry = errorItems.filter((it) => !processingIdsRef.current.has(it.id));
    if (toRetry.length === 0) return;
    const concurrency = 2;
    let cursor = 0;
    const worker = async () => {
      while (cursor < toRetry.length) {
        const next = toRetry[cursor++];
        await runPairScanForItem(next.id, getEnrollPhoto(next), getBirthPhoto(next), {
          skipAutoOrient: false,
          monkDefault: true
        });
      }
    };
    await Promise.all(Array.from({ length: Math.min(concurrency, toRetry.length) }, worker));
  }, [canEdit, errorItems, runPairScanForItem]);
  const incompleteItems = useMemo(
    () =>
      scannedItems
        .map((it, idx) => {
          if (it.saved || it.status === 'scanning' || it.status === 'error') return null;
          const hasE = Boolean(getEnrollPhoto(it));
          const hasB = Boolean(getBirthPhoto(it));
          if (hasE === hasB) return null;
          return {
            item: it,
            index: idx,
            name: String(it.profile?.name || '').trim() || `បុគ្គល #${fmtNum(idx + 1)}`,
            missingSlot: hasE ? 'birth' : 'enroll',
            missingLabel: hasE ? 'ខ្វះសំបុត្រកំណើត' : 'ខ្វះពាក្យចូលរៀន'
          };
        })
        .filter(Boolean),
    [scannedItems, fmtNum]
  );

  const lastCapturedSheetPhoto = useMemo(() => {
    if (cameraSessionSheets.length === 0) return null;
    return normalizePhotoEntry(cameraSessionSheets[cameraSessionSheets.length - 1]?.photo);
  }, [cameraSessionSheets]);
  const cameraCapturedSheetsTotal = cameraSessionSheets.length;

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
        ref={slotCameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={(e) => {
          handleReplaceSlotFile(e.target.files);
          e.target.value = '';
        }}
        style={{ display: 'none' }}
      />
      <input
        ref={portraitFileInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => {
          handlePickPortraitDigitalFile(e.target.files);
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
          <div style={{ display: 'flex', flexDirection: 'column', gap: isMobile ? 8 : 12, maxWidth: 660, margin: '0 auto' }}>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: isMobile ? 10 : 16
              }}
            >
              {/* Primary Hero Button: Free-Order Continuous Live Camera (auto-scans on Done!) */}
              <button
                type="button"
                onClick={() => {
                  setCameraSlotTarget(null);
                  cameraSessionSheetsRef.current = [];
                  setCameraSessionSheets([]);
                  setCameraOpen(true);
                }}
                style={{
                  minHeight: isMobile ? 88 : 98,
                  padding: isMobile ? '12px 10px' : '16px 18px',
                  borderRadius: 15,
                  border: '1.5px solid #5eead4',
                  background: 'linear-gradient(180deg, #ecfeff 0%, #ccfbf1 100%)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 7,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  boxShadow: '0 4px 14px rgba(15, 118, 110, 0.12)'
                }}
              >
                <span
                  style={{
                    width: isMobile ? 40 : 44,
                    height: isMobile ? 40 : 44,
                    borderRadius: '50%',
                    background: 'linear-gradient(135deg, #0d9488 0%, #0f766e 100%)',
                    color: '#ffffff',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 4px 12px rgba(15, 118, 110, 0.28)'
                  }}
                >
                  <Camera size={isMobile ? 20 : 22} />
                </span>
                <div style={{ fontSize: isMobile ? 14.5 : 15.8, fontWeight: 900, color: '#0f766e', lineHeight: 1.2 }}>
                  ថតភ្លាម
                </div>
              </button>

              {/* Secondary Button: Free-Order Multi-Photo Upload */}
              <button
                type="button"
                onClick={() => batchUploadRef.current?.click()}
                style={{
                  minHeight: isMobile ? 88 : 98,
                  padding: isMobile ? '12px 10px' : '16px 18px',
                  borderRadius: 15,
                  border: '1.5px dashed #f59e0b',
                  background: 'linear-gradient(180deg, #fffbeb 0%, #fef3c7 100%)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 7,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  boxShadow: '0 4px 14px rgba(217, 119, 6, 0.08)'
                }}
              >
                <span
                  style={{
                    width: isMobile ? 40 : 44,
                    height: isMobile ? 40 : 44,
                    borderRadius: '50%',
                    background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
                    color: '#ffffff',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 4px 12px rgba(217, 119, 6, 0.25)'
                  }}
                >
                  <Upload size={isMobile ? 19 : 21} />
                </span>
                <div style={{ fontSize: isMobile ? 14.5 : 15.8, fontWeight: 900, color: '#b45309', lineHeight: 1.2 }}>
                  Upload
                </div>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Live Smart Classify & Auto-Pair Progress Banner */}
      {organizingState && (() => {
        const orgPct = Math.max(5, Math.min(99, Number(organizingState.pct) || 6));
        const orgSec = Math.max(0, Math.floor((scanNowMs - (organizingState.startedAt || scanNowMs)) / 1000));
        const ringSize = isMobile ? 54 : 60;
        const strokeW = 5.5;
        const r = (ringSize - strokeW) / 2;
        const circ = 2 * Math.PI * r;
        const dashOffset = circ * (1 - orgPct / 100);
        return (
          <div
            style={{
              background: 'linear-gradient(135deg, #f0f9ff 0%, #f0fdfa 100%)',
              border: '2px solid #0284c7',
              borderRadius: 16,
              padding: isMobile ? '12px 14px' : '14px 18px',
              display: 'flex',
              alignItems: 'center',
              gap: isMobile ? 12 : 16,
              boxShadow: '0 4px 16px rgba(2, 132, 199, 0.14)'
            }}
          >
            <div style={{ position: 'relative', width: ringSize, height: ringSize, flexShrink: 0 }}>
              <svg width={ringSize} height={ringSize} style={{ transform: 'rotate(-90deg)' }}>
                <circle cx={ringSize / 2} cy={ringSize / 2} r={r} fill="none" stroke="#dbeafe" strokeWidth={strokeW} />
                <circle
                  cx={ringSize / 2}
                  cy={ringSize / 2}
                  r={r}
                  fill="none"
                  stroke="#0284c7"
                  strokeWidth={strokeW}
                  strokeLinecap="round"
                  strokeDasharray={circ}
                  strokeDashoffset={dashOffset}
                  style={{ transition: 'stroke-dashoffset 0.35s ease' }}
                />
              </svg>
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: isMobile ? 13 : 14,
                  fontWeight: 900,
                  color: '#0369a1'
                }}
              >
                {fmtNum(orgPct)}%
              </div>
            </div>
            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: isMobile ? 'flex-start' : 'space-between', gap: 8, flexWrap: 'wrap' }}>
                {!isMobile && (
                  <span style={{ fontSize: 13.8, fontWeight: 900, color: '#0c4a6e' }}>
                    {organizingState.label}
                  </span>
                )}
                <span
                  style={{
                    fontSize: 11.4,
                    fontWeight: 800,
                    padding: '2px 8px',
                    borderRadius: 999,
                    background: '#e0f2fe',
                    color: '#0369a1'
                  }}
                >
                  {fmtNum(orgSec)} វិនាទី
                </span>
                {isMobile && (
                  <span style={{ fontSize: 12.2, fontWeight: 800, color: '#0c4a6e' }}>
                    កំពុងញែក & ចាប់គូឯកសារ...
                  </span>
                )}
              </div>
              <div style={{ height: 7, borderRadius: 999, background: '#dbeafe', overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${orgPct}%`,
                    height: '100%',
                    borderRadius: 999,
                    background: 'linear-gradient(90deg, #0284c7 0%, #0d9488 100%)',
                    transition: 'width 0.35s ease'
                  }}
                />
              </div>
              {!isMobile && (
                <div style={{ fontSize: 11.4, fontWeight: 700, color: '#0f766e' }}>
                  ✨ AI កំពុងញែក «ពាក្យសុំចូលរៀន» ⇄ «សំបុត្រកំណើត» និងចាប់គូសិស្សតែមួយដោយស្វ័យប្រវត្តិ
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* Error Warning Banner (only if auto-sort fails) */}
      {lastSortBanner && lastSortBanner.startsWith('⚠️') && !organizingState && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            padding: '8px 13px',
            borderRadius: 11,
            background: '#fffbeb',
            border: '1px solid #fde68a',
            color: '#92400e',
            fontSize: 12.2,
            fontWeight: 800
          }}
        >
          <span>{lastSortBanner}</span>
          <button
            type="button"
            onClick={() => setLastSortBanner('')}
            style={{
              border: 'none',
              background: 'transparent',
              color: 'inherit',
              cursor: 'pointer',
              padding: 2,
              display: 'inline-flex'
            }}
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Batch Commit Bar (Shown when scanned items exist) */}
      {(readyUnsavedItems.length > 0 || scannedItems.length > 0) && (() => {
        const isAllErrorState = readyUnsavedItems.length === 0 && scanningCount === 0 && errorCount > 0 && savedCount === 0;
        const isNeedsNameState = readyUnsavedItems.length === 0 && scanningCount === 0 && errorCount === 0 && needsNameCount > 0 && savedCount === 0;
        const isScanningOnlyState = readyUnsavedItems.length === 0 && scanningCount > 0;
        if (isMobile && isScanningOnlyState) return null;
        const barBg = readyUnsavedItems.length > 0
          ? '#ecfdf5'
          : isAllErrorState
            ? '#fef2f2'
            : isNeedsNameState
              ? '#fffbeb'
              : isScanningOnlyState
                ? '#f0f9ff'
                : '#f8fafc';
        const barBorder = readyUnsavedItems.length > 0
          ? '#86efac'
          : isAllErrorState
            ? '#fca5a5'
            : isNeedsNameState
              ? '#fde68a'
              : isScanningOnlyState
                ? '#7dd3fc'
                : '#e2e8f0';
        const barTextColor = isAllErrorState
          ? '#991b1b'
          : isNeedsNameState
            ? '#92400e'
            : isScanningOnlyState
              ? '#0369a1'
              : '#14532d';

        return (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
            padding: isMobile ? '10px 12px' : '12px 16px',
            borderRadius: 14,
            background: barBg,
            border: `1.5px solid ${barBorder}`
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: barTextColor, fontSize: 13.5, fontWeight: 800 }}>
            {isAllErrorState || isNeedsNameState ? (
              <AlertTriangle size={18} color={isAllErrorState ? '#dc2626' : '#d97706'} />
            ) : isScanningOnlyState ? (
              <RefreshCw size={17} color="#0284c7" style={{ animation: 'spin 1s linear infinite' }} />
            ) : (
              <CheckCircle2 size={18} color="#15803d" />
            )}
            <span>
              {readyUnsavedItems.length > 0
                ? `រួចរាល់ ${fmtNum(readyUnsavedItems.length)} បុគ្គល${scanningCount > 0 ? ` (កំពុងស្កេន ${fmtNum(scanningCount)} • ${fmtNum(avgScanningPct)}%)` : ''}${errorCount > 0 ? ` • ស្កេនបរាជ័យ ${fmtNum(errorCount)}` : ''}`
                : scanningCount > 0
                  ? `កំពុងស្កេន ${fmtNum(scanningCount)} បុគ្គល • ${fmtNum(avgScanningPct)}%`
                  : isAllErrorState
                    ? `ស្កេនមិនទាន់ជោគជ័យ (${fmtNum(errorCount)} បុគ្គល) — សូមចុចស្កេនម្ដងទៀត`
                    : isNeedsNameState
                      ? `រង់ចាំបំពេញឈ្មោះសិស្ស (${fmtNum(needsNameCount)} បុគ្គល)`
                      : `បានបញ្ចូលរួចរាល់ (${fmtNum(savedCount)} បុគ្គល)${errorCount > 0 ? ` • ស្កេនបរាជ័យ ${fmtNum(errorCount)}` : ''}`}
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
            {errorCount > 0 && canEdit && (
              <button
                type="button"
                onClick={handleRetryAllErrors}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '8px 13px',
                  borderRadius: 10,
                  border: '1px solid #fca5a5',
                  background: '#ffffff',
                  color: '#b91c1c',
                  fontSize: 12.6,
                  fontWeight: 800,
                  fontFamily: 'inherit',
                  cursor: 'pointer'
                }}
              >
                <RefreshCw size={14} /> ស្កេនឡើងវិញ ({fmtNum(errorCount)})
              </button>
            )}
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
              onClick={() => {
                setLastSortBanner('');
                setQueue((prev) => prev.filter((it) => it.status === 'pending_sheet' || it.status === 'pending'));
              }}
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
        );
      })()}

      {/* Smart Missing-Sheet Alert Bar (concise: count + clickable monk name pills) */}
      {incompleteItems.length > 0 && !organizingState && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 7,
            padding: isMobile ? '9px 12px' : '10px 14px',
            borderRadius: 13,
            background: '#fffbeb',
            border: '1.5px solid #f59e0b',
            boxShadow: '0 2px 8px rgba(245, 158, 11, 0.08)'
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#92400e', fontSize: isMobile ? 12.6 : 13, fontWeight: 900, whiteSpace: 'nowrap' }}>
            <AlertTriangle size={15} color="#d97706" style={{ flexShrink: 0 }} />
            ខ្វះឯកសារ {fmtNum(incompleteItems.length)} អង្គ៖
          </span>
          {incompleteItems.map((entry) => (
            <button
              key={entry.item.id}
              type="button"
              onClick={() => scrollToMissingCard(entry.item.id)}
              title={`${entry.name} • ${entry.missingLabel}`}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                padding: isMobile ? '4px 10px' : '4px 11px',
                borderRadius: 999,
                border: '1px solid #f59e0b',
                background: '#ffffff',
                color: '#92400e',
                fontSize: isMobile ? 12 : 12.4,
                fontWeight: 800,
                fontFamily: 'inherit',
                cursor: 'pointer',
                boxShadow: '0 1px 3px rgba(217, 119, 6, 0.12)'
              }}
            >
              {entry.name}
            </button>
          ))}
        </div>
      )}

      {/* Unified 1-Person Review Cards (2 Paired Photos -> 1 Single Student Form!) */}
      {scannedItems.map((item, idx) => {
        const isScanning = item.status === 'scanning';
        const isError = item.status === 'error';
        const isSaved = Boolean(item.saved);
        const enrollPhoto = getEnrollPhoto(item);
        const birthPhoto = getBirthPhoto(item);
        const isMissingOneSheet = !isSaved && !isScanning && !isError && Boolean(enrollPhoto) !== Boolean(birthPhoto);
        const isHighlighted = highlightedCardId === item.id;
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
            ref={(el) => {
              if (el) cardRefs.current[item.id] = el;
              else delete cardRefs.current[item.id];
            }}
            style={{
              background: isSaved ? '#f0fdf4' : '#ffffff',
              border: `1.5px solid ${
                isSaved
                  ? '#86efac'
                  : isError
                    ? '#fca5a5'
                    : isHighlighted
                      ? '#d97706'
                      : isMissingOneSheet
                        ? '#fbbf24'
                        : '#cbd5e1'
              }`,
              borderRadius: 16,
              padding: isMobile ? 12 : 16,
              boxShadow: isHighlighted
                ? '0 0 0 4px rgba(245, 158, 11, 0.28), 0 4px 16px rgba(217, 119, 6, 0.16)'
                : '0 2px 10px rgba(15, 23, 42, 0.05)',
              transition: 'box-shadow 0.25s ease, border-color 0.25s ease'
            }}
          >
            {/* Card Header (hidden while scanning on Mobile; compact 1-row toolbar on Mobile ready state; full header on PC) */}
            {!(isMobile && isScanning) && (
              isMobile ? (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                    flexWrap: 'nowrap',
                    paddingBottom: 9,
                    marginBottom: 10,
                    borderBottom: '1px solid #e2e8f0'
                  }}
                >
                  {isSaved ? (
                    <span
                      style={{
                        flex: 1,
                        minWidth: 0,
                        fontSize: 12,
                        fontWeight: 700,
                        padding: '3px 10px',
                        borderRadius: 999,
                        background: '#dcfce7',
                        color: '#15803d',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      ✓ បានបញ្ចូលទៅ {targetGradeObj.label}
                    </span>
                  ) : (
                    <>
                      {/* Short Grade Select: មត្តេយ្យ / ទី១ / ទី២ / ទី៣ */}
                      <MobileCustomSelect
                        value={item.gradeKey || defaultGradeKey}
                        onChange={(e) => handleUpdateGrade(item.id, e.target.value)}
                        style={{
                          height: 30,
                          padding: '0 5px',
                          borderRadius: 8,
                          border: '1px solid #94a3b8',
                          background: '#f8fafc',
                          color: '#0f172a',
                          fontSize: 11.4,
                          fontWeight: 800,
                          fontFamily: 'inherit',
                          flexShrink: 0
                        }}
                      >
                        {GRADE_OPTIONS.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.short}
                          </option>
                        ))}
                      </MobileCustomSelect>

                      {/* 1-Tap Status Toggle: ថ្មី ⇄ ចាស់ */}
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdateField(
                            item.id,
                            'status',
                            (item.profile.status || 'ថ្មី') === 'ថ្មី' ? 'ចាស់' : 'ថ្មី'
                          )
                        }
                        title="ចុចដើម្បីប្ដូរ សិស្សថ្មី ⇄ សិស្សចាស់"
                        style={{
                          height: 30,
                          padding: '0 8px',
                          borderRadius: 8,
                          border: `1px solid ${(item.profile.status || 'ថ្មី') === 'ថ្មី' ? '#6ee7b7' : '#fcd34d'}`,
                          background: (item.profile.status || 'ថ្មី') === 'ថ្មី' ? '#ecfdf5' : '#fffbeb',
                          color: (item.profile.status || 'ថ្មី') === 'ថ្មី' ? '#047857' : '#b45309',
                          fontSize: 11.4,
                          fontWeight: 800,
                          fontFamily: 'inherit',
                          whiteSpace: 'nowrap',
                          flexShrink: 0,
                          cursor: 'pointer'
                        }}
                      >
                        {item.profile.status || 'ថ្មី'}
                      </button>

                      {showMonkFields ? (
                        <>
                          {/* 1-Tap Monk Rank Toggle: សាមណេរ ⇄ ភិក្ខុ */}
                          <button
                            type="button"
                            onClick={() => {
                              const cur = item.profile.monkRank || '';
                              const nextRank = cur === 'សាមណេរ' ? 'ភិក្ខុ' : cur === 'ភិក្ខុ' ? '' : 'សាមណេរ';
                              handleUpdateField(item.id, 'monkRank', nextRank);
                            }}
                            title="ចុចដើម្បីប្ដូរ សាមណេរ ⇄ ភិក្ខុ"
                            style={{
                              height: 30,
                              padding: '0 7px',
                              borderRadius: 8,
                              border: `1px solid ${item.profile.monkRank ? '#cbd5e1' : '#e2e8f0'}`,
                              background: item.profile.monkRank ? '#f8fafc' : '#ffffff',
                              color: item.profile.monkRank ? '#0f172a' : '#64748b',
                              fontSize: 11.4,
                              fontWeight: 800,
                              fontFamily: 'inherit',
                              whiteSpace: 'nowrap',
                              flexShrink: 0,
                              cursor: 'pointer'
                            }}
                          >
                            {item.profile.monkRank || 'បួស?'}
                          </button>

                          {/* Compact Vassa Input */}
                          <input
                            type="text"
                            value={item.profile.vassa || ''}
                            onChange={(e) => handleUpdateField(item.id, 'vassa', e.target.value)}
                            placeholder="វស្សា"
                            title="វស្សា"
                            style={{
                              width: 34,
                              height: 30,
                              padding: '0 3px',
                              borderRadius: 8,
                              border: '1px solid #cbd5e1',
                              background: '#f8fafc',
                              color: '#0f172a',
                              fontSize: 11.6,
                              fontWeight: 800,
                              fontFamily: 'inherit',
                              textAlign: 'center',
                              flexShrink: 0,
                              boxSizing: 'border-box'
                            }}
                          />

                          {/* Flex Sangha Doc Input */}
                          <input
                            type="text"
                            value={item.profile.monkDocNo || ''}
                            onChange={(e) => handleUpdateField(item.id, 'monkDocNo', e.target.value)}
                            placeholder="សង្ឃដីកា/ឆាយា"
                            title="លេខសង្ឃដីកា/ឆាយា"
                            style={{
                              flex: 1,
                              minWidth: 48,
                              width: '100%',
                              height: 30,
                              padding: '0 6px',
                              borderRadius: 8,
                              border: '1px solid #cbd5e1',
                              background: '#f8fafc',
                              color: '#0f172a',
                              fontSize: 11.4,
                              fontFamily: 'inherit',
                              boxSizing: 'border-box'
                            }}
                          />
                        </>
                      ) : (
                        <div style={{ flex: 1 }} />
                      )}
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => handleRemoveItem(item.id)}
                    title="ដកចេញពីបញ្ជី"
                    style={{
                      width: 28,
                      height: 30,
                      borderRadius: 8,
                      border: '1px solid #fecaca',
                      background: '#fef2f2',
                      color: '#dc2626',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}
                  >
                    <Trash2 size={13.5} />
                  </button>
                </div>
              ) : (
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
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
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
                {(isSaved || isScanning) && (
                  <span
                    style={{
                      fontSize: 12,
                      fontWeight: 700,
                      padding: '2px 9px',
                      borderRadius: 999,
                      background: isSaved ? '#dcfce7' : '#e0f2fe',
                      color: isSaved ? '#15803d' : '#0369a1',
                      whiteSpace: 'nowrap',
                      flexShrink: 0
                    }}
                  >
                    {isSaved
                      ? `✓ បានបញ្ចូលទៅ ${targetGradeObj.label}`
                      : `${fmtNum(getLiveScanProgress(item).pct)}% • ${item.progressLabel || 'កំពុងស្កេនឯកសារ...'}`}
                  </span>
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', flexShrink: 0 }}>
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
                      <ArrowLeftRight size={13} /> ប្ដូរគូ
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        runPairScanForItem(item.id, enrollPhoto, birthPhoto, {
                          skipAutoOrient: false,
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
                      <RefreshCw size={13} /> ស្កេនម្ដងទៀត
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
                    justifyContent: 'center',
                    flexShrink: 0
                  }}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
              )
            )}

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
                      <div
                        style={{
                          width: '100%',
                          minHeight: isMobile ? 115 : 112,
                          borderRadius: 9,
                          border: '1.5px dashed #f59e0b',
                          background: '#fffbeb',
                          padding: isMobile ? '10px 6px' : '12px 8px',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 8,
                          boxSizing: 'border-box'
                        }}
                      >
                        <div style={{ fontSize: 11.2, fontWeight: 800, color: '#b45309', textAlign: 'center', lineHeight: 1.25 }}>
                          ⚠️ ខ្វះ{slot.label}
                        </div>
                        {!isSaved && !isScanning && (
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5, width: '100%' }}>
                            <button
                              type="button"
                              onClick={() => openSlotCamera(item, slot.key)}
                              style={{
                                height: 32,
                                padding: '0 6px',
                                borderRadius: 8,
                                border: 'none',
                                background: '#0f766e',
                                color: '#ffffff',
                                fontSize: 11.2,
                                fontWeight: 800,
                                fontFamily: 'inherit',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 4,
                                cursor: 'pointer',
                                whiteSpace: 'nowrap'
                              }}
                            >
                              <Camera size={12.5} /> ថត
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                slotUploadTargetRef.current = { itemId: item.id, slot: slot.key };
                                slotFileInputRef.current?.click();
                              }}
                              style={{
                                height: 32,
                                padding: '0 6px',
                                borderRadius: 8,
                                border: '1px solid #f59e0b',
                                background: '#ffffff',
                                color: '#b45309',
                                fontSize: 11.2,
                                fontWeight: 800,
                                fontFamily: 'inherit',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 4,
                                cursor: 'pointer',
                                whiteSpace: 'nowrap'
                              }}
                            >
                              <Upload size={12.5} /> Upload
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}

                {/* 3rd Slot: Auto-Extracted or Digital 4x6 Portrait Preview */}
                {(() => {
                  const portraitPhoto = normalizePhotoEntry(item.portraitPhoto);
                  const hasPortrait = Boolean(portraitPhoto?.previewUrl);
                  const sourceBadge =
                    portraitPhoto?.source === 'upload'
                      ? 'រូប Digital'
                      : portraitPhoto?.source === 'manual_crop'
                        ? 'កែស៊ុម ✓'
                        : isMobile
                          ? 'កាត់ពីពាក្យចូលរៀន ✓'
                          : 'កាត់ពីពាក្យ ✓';
                  return (
                    <div
                      style={{
                        gridColumn: isMobile ? '1 / -1' : undefined,
                        borderRadius: 12,
                        border: `1.5px solid ${hasPortrait ? '#6ee7b7' : '#e2e8f0'}`,
                        background: hasPortrait ? '#ecfdf5' : '#f8fafc',
                        padding: 7,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8
                      }}
                    >
                      <button
                        type="button"
                        disabled={!hasPortrait}
                        onClick={() => hasPortrait && setZoomTarget({ itemId: item.id, slot: 'portrait' })}
                        style={{
                          width: 52,
                          height: 64,
                          padding: 0,
                          borderRadius: 8,
                          border: hasPortrait ? '1.5px solid #059669' : '1.5px dashed #cbd5e1',
                          background: '#ffffff',
                          overflow: 'hidden',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#94a3b8',
                          fontSize: 10,
                          fontWeight: 700,
                          cursor: hasPortrait ? 'zoom-in' : 'default',
                          flexShrink: 0
                        }}
                      >
                        {hasPortrait ? (
                          <img
                            src={portraitPhoto.previewUrl}
                            alt="រូប ៤×៦"
                            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                          />
                        ) : (
                          '៤×៦'
                        )}
                      </button>

                      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 5 }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
                          <span style={{ fontSize: 11.2, fontWeight: 800, color: hasPortrait ? '#065f46' : '#475569' }}>
                            រូបថត ៤×៦
                          </span>
                          <span
                            style={{
                              fontSize: 9.8,
                              fontWeight: 800,
                              padding: '1px 6px',
                              borderRadius: 999,
                              background: hasPortrait ? '#d1fae5' : '#f1f5f9',
                              color: hasPortrait ? '#047857' : '#64748b',
                              whiteSpace: 'nowrap'
                            }}
                          >
                            {isScanning ? 'កំពុងកាត់...' : hasPortrait ? sourceBadge : 'គ្មានរូប'}
                          </span>
                        </div>

                        {!isSaved && !isScanning && (
                          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                            {enrollPhoto && (
                              <button
                                type="button"
                                onClick={() => setCropTarget({ itemId: item.id })}
                                style={{
                                  flex: 1,
                                  minWidth: 68,
                                  height: 26,
                                  padding: '0 7px',
                                  borderRadius: 7,
                                  border: hasPortrait ? '1px solid #059669' : 'none',
                                  background: hasPortrait ? '#ffffff' : '#0f766e',
                                  color: hasPortrait ? '#047857' : '#ffffff',
                                  fontSize: 10.6,
                                  fontWeight: 800,
                                  fontFamily: 'inherit',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  gap: 3,
                                  cursor: 'pointer',
                                  whiteSpace: 'nowrap'
                                }}
                              >
                                <Scissors size={11} />
                                {hasPortrait ? 'កែស៊ុម' : 'កាត់ពីពាក្យ'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                portraitUploadTargetIdRef.current = item.id;
                                portraitFileInputRef.current?.click();
                              }}
                              title="ដាក់រូប Digital ៤×៦ ពីម៉ាស៊ីន"
                              style={{
                                height: 26,
                                padding: '0 7px',
                                borderRadius: 7,
                                border: '1px solid #cbd5e1',
                                background: '#ffffff',
                                color: '#334155',
                                fontSize: 10.6,
                                fontWeight: 700,
                                fontFamily: 'inherit',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 3,
                                cursor: 'pointer',
                                whiteSpace: 'nowrap'
                              }}
                            >
                              <Upload size={10.5} /> ដូរ
                            </button>
                            {hasPortrait && (
                              <button
                                type="button"
                                onClick={() => handleClearPortraitPhoto(item.id)}
                                title="លុបរូប ៤×៦ នេះ"
                                style={{
                                  width: 26,
                                  height: 26,
                                  borderRadius: 7,
                                  border: '1px solid #fecaca',
                                  background: '#fef2f2',
                                  color: '#dc2626',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  cursor: 'pointer',
                                  flexShrink: 0
                                }}
                              >
                                <Trash2 size={11} />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}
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

                {isScanning ? (() => {
                  const { pct, elapsedSec } = getLiveScanProgress(item);
                  const ringSize = isMobile ? 68 : 76;
                  const strokeW = 6;
                  const r = (ringSize - strokeW) / 2;
                  const circ = 2 * Math.PI * r;
                  const dashOffset = circ * (1 - pct / 100);
                  const milestones = [
                    { id: 'orient', label: 'តម្រង់ទិស & ប្រភេទ', done: pct >= 30, active: item.stage === 'orienting' },
                    { id: 'crop', label: 'ពង្រីករូបច្បាស់', done: pct >= 46, active: item.stage === 'preparing' },
                    { id: 'ai', label: 'AI អាន ២ សន្លឹក', done: pct >= 96, active: item.stage === 'reading' },
                    { id: 'fill', label: 'រៀបចូលប្រឡោះ', done: pct >= 100, active: item.stage === 'parsing' }
                  ];

                  return (
                    <div
                      style={{
                        padding: isMobile ? '18px 12px' : '22px 20px',
                        borderRadius: 12,
                        background: 'linear-gradient(180deg, #f8fafc 0%, #f0f9ff 100%)',
                        border: '1.5px dashed #7dd3fc',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 12
                      }}
                    >
                      <div
                        style={{
                          width: '100%',
                          maxWidth: 480,
                          display: 'flex',
                          alignItems: 'center',
                          gap: isMobile ? 12 : 16
                        }}
                      >
                        {/* Circular SVG % Progress Ring */}
                        <div style={{ position: 'relative', width: ringSize, height: ringSize, flexShrink: 0 }}>
                          <svg width={ringSize} height={ringSize} style={{ transform: 'rotate(-90deg)', display: 'block' }}>
                            <circle
                              cx={ringSize / 2}
                              cy={ringSize / 2}
                              r={r}
                              fill="none"
                              stroke="#e0f2fe"
                              strokeWidth={strokeW}
                            />
                            <circle
                              cx={ringSize / 2}
                              cy={ringSize / 2}
                              r={r}
                              fill="none"
                              stroke="#0284c7"
                              strokeWidth={strokeW}
                              strokeLinecap="round"
                              strokeDasharray={circ}
                              strokeDashoffset={dashOffset}
                              style={{ transition: 'stroke-dashoffset 0.28s ease-out' }}
                            />
                          </svg>
                          <div
                            style={{
                              position: 'absolute',
                              inset: 0,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: isMobile ? 15 : 17,
                              fontWeight: 900,
                              color: '#0369a1'
                            }}
                          >
                            {fmtNum(pct)}%
                          </div>
                        </div>

                        {/* Stage Label (PC) + Linear Bar + Real Elapsed Timer */}
                        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 7 }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: isMobile ? 'flex-start' : 'space-between', gap: 6, flexWrap: 'wrap' }}>
                            {!isMobile && (
                              <span style={{ fontSize: 13.4, fontWeight: 800, color: '#0c4a6e' }}>
                                {item.progressLabel || 'AI កំពុងអានផ្ទៀងផ្ទាត់ ២ សន្លឹកបញ្ចូលគ្នា...'}
                              </span>
                            )}
                            <span
                              style={{
                                fontSize: 11.2,
                                fontWeight: 800,
                                padding: '2px 8px',
                                borderRadius: 999,
                                background: '#e0f2fe',
                                color: '#0369a1',
                                whiteSpace: 'nowrap'
                              }}
                            >
                              {fmtNum(elapsedSec)} វិនាទី
                            </span>
                          </div>

                          <div
                            style={{
                              width: '100%',
                              height: 8,
                              borderRadius: 999,
                              background: '#e0f2fe',
                              overflow: 'hidden'
                            }}
                          >
                            <div
                              style={{
                                width: `${pct}%`,
                                height: '100%',
                                borderRadius: 999,
                                background: 'linear-gradient(90deg, #0ea5e9 0%, #0284c7 100%)',
                                transition: 'width 0.28s ease-out'
                              }}
                            />
                          </div>

                          {/* 4 Real Pipeline Milestone Pills */}
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                            {milestones.map((m) => (
                              <span
                                key={m.id}
                                style={{
                                  fontSize: 10.6,
                                  fontWeight: 700,
                                  padding: '2px 7px',
                                  borderRadius: 999,
                                  background: m.done ? '#dcfce7' : m.active ? '#0284c7' : '#ffffff',
                                  color: m.done ? '#15803d' : m.active ? '#ffffff' : '#64748b',
                                  border: `1px solid ${m.done ? '#86efac' : m.active ? '#0284c7' : '#cbd5e1'}`,
                                  whiteSpace: 'nowrap'
                                }}
                              >
                                {m.done ? '✓ ' : m.active ? '● ' : '○ '}
                                {m.label}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })() : (() => {
                  const compactField = {
                    ...fieldStyle,
                    height: 33,
                    padding: '0 8px',
                    borderRadius: 7,
                    fontSize: 12.6
                  };
                  const compactLabel = {
                    ...labelStyle,
                    fontSize: 10.8,
                    marginBottom: 2,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis'
                  };
                  const quickCopyBtn = (color, borderColor) => ({
                    height: 21,
                    padding: '0 7px',
                    borderRadius: 999,
                    border: `1px solid ${borderColor}`,
                    background: '#ffffff',
                    color,
                    fontSize: 10.2,
                    fontWeight: 800,
                    fontFamily: 'inherit',
                    cursor: isSaved ? 'default' : 'pointer',
                    whiteSpace: 'nowrap'
                  });

                  return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                    {/* Section 1: Student Identity, Birthplace, Monastic/Temple & Contact Numbers (Unified Box 1) */}
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 7,
                        padding: '9px 10px',
                        borderRadius: 10,
                        background: '#f8fafc',
                        border: '1px solid #cbd5e1',
                        borderLeft: '3.5px solid #334155'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span
                          style={{
                            padding: '1.5px 8px',
                            borderRadius: 999,
                            background: '#334155',
                            color: '#ffffff',
                            fontSize: 10.6,
                            fontWeight: 800
                          }}
                        >
                          {showMonkFields ? '១. ព័ត៌មានសិស្ស • វត្ត & ទំនាក់ទំនង' : '១. ព័ត៌មានសិស្ស & ទំនាក់ទំនង'}
                        </span>
                      </div>

                      {isMobile ? (
                        <>
                          <div style={{ display: 'grid', gridTemplateColumns: '1.35fr 0.85fr 54px', gap: 6 }}>
                            <div>
                              <label style={compactLabel}>គោត្តនាម-នាម *</label>
                              <input
                                type="text"
                                value={item.profile.name || ''}
                                disabled={isSaved}
                                {...proofProps(item.id, 'name')}
                                onChange={(e) => handleUpdateField(item.id, 'name', e.target.value)}
                                placeholder="នាមត្រកូល នាមខ្លួន"
                                style={compactField}
                              />
                            </div>
                            <div>
                              <label style={compactLabel}>ភេទ</label>
                              <MobileCustomSelect
                                value={item.profile.gender || 'បព្វជិត'}
                                disabled={isSaved}
                                onChange={(e) => handleUpdateField(item.id, 'gender', e.target.value)}
                                style={compactField}
                              >
                                <option value="បព្វជិត">បព្វជិត</option>
                                <option value="ប្រុស">ប្រុស</option>
                                <option value="ស្រី">ស្រី</option>
                              </MobileCustomSelect>
                            </div>
                            <div>
                              <label style={compactLabel}>អាយុ</label>
                              <input
                                type="text"
                                value={item.profile.age || ''}
                                disabled={isSaved}
                                {...proofProps(item.id, 'age')}
                                onChange={(e) => handleUpdateField(item.id, 'age', e.target.value)}
                                placeholder="១៣"
                                style={{ ...compactField, textAlign: 'center', padding: '0 4px' }}
                              />
                            </div>
                          </div>
                          <div style={{ display: 'grid', gridTemplateColumns: showMonkFields ? '1fr 1fr' : '1fr', gap: 6 }}>
                            <div>
                              <label style={compactLabel}>ថ្ងៃខែឆ្នាំកំណើត</label>
                              <input
                                type="text"
                                value={item.profile.dob || ''}
                                disabled={isSaved}
                                {...proofProps(item.id, 'dob')}
                                onChange={(e) => handleUpdateField(item.id, 'dob', e.target.value)}
                                placeholder="dd/mm/yyyy"
                                style={compactField}
                              />
                            </div>
                            {showMonkFields && (
                              <div>
                                <label style={compactLabel}>អក្សរឡាតាំង</label>
                                <input
                                  type="text"
                                  value={item.profile.nameLatin || ''}
                                  disabled={isSaved}
                                  {...proofProps(item.id, 'nameLatin')}
                                  onChange={(e) => handleUpdateField(item.id, 'nameLatin', e.target.value.toUpperCase())}
                                  placeholder="RUOS NARANN"
                                  style={compactField}
                                />
                              </div>
                            )}
                          </div>
                        </>
                      ) : (
                        <div
                          style={{
                            display: 'grid',
                            gridTemplateColumns: showMonkFields
                              ? '1.55fr 1.15fr 0.8fr 0.56fr 1.02fr 0.44fr'
                              : '1.7fr 0.85fr 0.62fr 1.05fr 0.46fr',
                            gap: 7
                          }}
                        >
                          <div>
                            <label style={compactLabel}>គោត្តនាម-នាម *</label>
                            <input
                              type="text"
                              value={item.profile.name || ''}
                              disabled={isSaved}
                              {...proofProps(item.id, 'name')}
                              onChange={(e) => handleUpdateField(item.id, 'name', e.target.value)}
                              placeholder="នាមត្រកូល នាមខ្លួន"
                              style={compactField}
                            />
                          </div>
                          {showMonkFields && (
                            <div>
                              <label style={compactLabel}>អក្សរឡាតាំង</label>
                              <input
                                type="text"
                                value={item.profile.nameLatin || ''}
                                disabled={isSaved}
                                {...proofProps(item.id, 'nameLatin')}
                                onChange={(e) => handleUpdateField(item.id, 'nameLatin', e.target.value.toUpperCase())}
                                placeholder="RUOS NARANN"
                                style={compactField}
                              />
                            </div>
                          )}
                          <div>
                            <label style={compactLabel}>ភេទ</label>
                            <MobileCustomSelect
                              value={item.profile.gender || 'បព្វជិត'}
                              disabled={isSaved}
                              onChange={(e) => handleUpdateField(item.id, 'gender', e.target.value)}
                              style={compactField}
                            >
                              <option value="បព្វជិត">បព្វជិត</option>
                              <option value="ប្រុស">ប្រុស</option>
                              <option value="ស្រី">ស្រី</option>
                            </MobileCustomSelect>
                          </div>
                          <div>
                            <label style={compactLabel}>សិស្ស</label>
                            <MobileCustomSelect
                              value={item.profile.status || 'ថ្មី'}
                              disabled={isSaved}
                              onChange={(e) => handleUpdateField(item.id, 'status', e.target.value)}
                              style={compactField}
                            >
                              <option value="ថ្មី">ថ្មី</option>
                              <option value="ចាស់">ចាស់</option>
                            </MobileCustomSelect>
                          </div>
                          <div>
                            <label style={compactLabel}>ថ្ងៃខែឆ្នាំកំណើត</label>
                            <input
                              type="text"
                              value={item.profile.dob || ''}
                              disabled={isSaved}
                              {...proofProps(item.id, 'dob')}
                              onChange={(e) => handleUpdateField(item.id, 'dob', e.target.value)}
                              placeholder="dd/mm/yyyy"
                              style={{ ...compactField, textAlign: 'center' }}
                            />
                          </div>
                          <div>
                            <label style={compactLabel}>អាយុ</label>
                            <input
                              type="text"
                              value={item.profile.age || ''}
                              disabled={isSaved}
                              {...proofProps(item.id, 'age')}
                              onChange={(e) => handleUpdateField(item.id, 'age', e.target.value)}
                              placeholder="១៣"
                              style={{ ...compactField, textAlign: 'center' }}
                            />
                          </div>
                        </div>
                      )}

                      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr 1fr' : '1fr 1fr 1fr 1fr', gap: 7 }}>
                        <div>
                          <label style={compactLabel}>ភូមិកំណើតសិស្ស</label>
                          <input
                            type="text"
                            value={item.profile.village || ''}
                            disabled={isSaved}
                            {...proofProps(item.id, 'village')}
                            onChange={(e) => handleUpdateField(item.id, 'village', e.target.value)}
                            style={compactField}
                          />
                        </div>
                        <div>
                          <label style={compactLabel}>ឃុំ/សង្កាត់</label>
                          <input
                            type="text"
                            value={item.profile.commune || ''}
                            disabled={isSaved}
                            {...proofProps(item.id, 'commune')}
                            onChange={(e) => handleUpdateField(item.id, 'commune', e.target.value)}
                            style={compactField}
                          />
                        </div>
                        <div>
                          <label style={compactLabel}>ស្រុក/ខណ្ឌ</label>
                          <input
                            type="text"
                            value={item.profile.district || ''}
                            disabled={isSaved}
                            {...proofProps(item.id, 'district')}
                            onChange={(e) => handleUpdateField(item.id, 'district', e.target.value)}
                            style={compactField}
                          />
                        </div>
                        <div>
                          <label style={compactLabel}>រាជធានី/ខេត្ត</label>
                          <input
                            type="text"
                            value={item.profile.province || ''}
                            disabled={isSaved}
                            {...proofProps(item.id, 'province')}
                            onChange={(e) => handleUpdateField(item.id, 'province', e.target.value)}
                            style={compactField}
                          />
                        </div>
                      </div>

                      {/* Merged Temple & Contact Row inside Section 1 */}
                      <div
                        style={{
                          borderTop: '1px dashed #cbd5e1',
                          paddingTop: 7,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 6
                        }}
                      >
                        {isMobile ? (
                          <>
                            {showMonkFields && (
                              <div>
                                <label style={compactLabel}>វត្តបួស</label>
                                <input
                                  type="text"
                                  value={item.profile.templeName || ''}
                                  disabled={isSaved}
                                  {...proofProps(item.id, 'templeName')}
                                  onChange={(e) => handleUpdateField(item.id, 'templeName', e.target.value)}
                                  placeholder="ឈ្មោះវត្តដែលបួស"
                                  style={compactField}
                                />
                              </div>
                            )}
                            <div style={{ display: 'grid', gridTemplateColumns: showMonkFields ? '1fr 1fr' : '1fr', gap: 6 }}>
                              <div>
                                <label style={{ ...compactLabel, color: '#0f766e' }}>ទូរសព្ទអាណាព្យាបាល</label>
                                <input
                                  type="tel"
                                  value={item.profile.guardianPhone || ''}
                                  disabled={isSaved}
                                  {...proofProps(item.id, 'guardianPhone')}
                                  onChange={(e) => handleUpdateField(item.id, 'guardianPhone', e.target.value)}
                                  placeholder="097 / 012..."
                                  style={{
                                    ...compactField,
                                    border: item.profile.guardianPhone ? '1px solid #cbd5e1' : '1.5px solid #0d9488'
                                  }}
                                />
                              </div>
                              {showMonkFields && (
                                <div>
                                  <label style={compactLabel}>ទូរសព្ទចៅអធិការ</label>
                                  <input
                                    type="tel"
                                    value={item.profile.secondaryPhone || ''}
                                    disabled={isSaved}
                                    {...proofProps(item.id, 'secondaryPhone')}
                                    onChange={(e) => handleUpdateField(item.id, 'secondaryPhone', e.target.value)}
                                    placeholder="012 / 097..."
                                    style={compactField}
                                  />
                                </div>
                              )}
                            </div>
                          </>
                        ) : showMonkFields ? (
                          <div style={{ display: 'grid', gridTemplateColumns: '0.84fr 0.44fr 1.18fr 0.92fr 1.15fr 1.15fr', gap: 7 }}>
                            <div>
                              <label style={compactLabel}>បួសជា</label>
                              <MobileCustomSelect
                                value={item.profile.monkRank || ''}
                                disabled={isSaved}
                                onChange={(e) => handleUpdateField(item.id, 'monkRank', e.target.value)}
                                style={compactField}
                              >
                                <option value="">—</option>
                                <option value="សាមណេរ">សាមណេរ</option>
                                <option value="ភិក្ខុ">ភិក្ខុ</option>
                              </MobileCustomSelect>
                            </div>
                            <div>
                              <label style={compactLabel}>វស្សា</label>
                              <input
                                type="text"
                                value={item.profile.vassa || ''}
                                disabled={isSaved}
                                {...proofProps(item.id, 'vassa')}
                                onChange={(e) => handleUpdateField(item.id, 'vassa', e.target.value)}
                                style={{ ...compactField, textAlign: 'center' }}
                              />
                            </div>
                            <div>
                              <label style={compactLabel}>វត្តបួស</label>
                              <input
                                type="text"
                                value={item.profile.templeName || ''}
                                disabled={isSaved}
                                {...proofProps(item.id, 'templeName')}
                                onChange={(e) => handleUpdateField(item.id, 'templeName', e.target.value)}
                                placeholder="ឈ្មោះវត្តដែលបួស"
                                style={compactField}
                              />
                            </div>
                            <div>
                              <label style={compactLabel}>សង្ឃដីកា/ឆាយា</label>
                              <input
                                type="text"
                                value={item.profile.monkDocNo || ''}
                                disabled={isSaved}
                                {...proofProps(item.id, 'monkDocNo')}
                                onChange={(e) => handleUpdateField(item.id, 'monkDocNo', e.target.value)}
                                style={compactField}
                              />
                            </div>
                            <div>
                              <label style={{ ...compactLabel, color: '#0f766e' }}>ទូរសព្ទអាណាព្យាបាល</label>
                              <input
                                type="tel"
                                value={item.profile.guardianPhone || ''}
                                disabled={isSaved}
                                {...proofProps(item.id, 'guardianPhone')}
                                onChange={(e) => handleUpdateField(item.id, 'guardianPhone', e.target.value)}
                                placeholder="097 / 012..."
                                style={{
                                  ...compactField,
                                  border: item.profile.guardianPhone ? '1px solid #cbd5e1' : '1.5px solid #0d9488'
                                }}
                              />
                            </div>
                            <div>
                              <label style={compactLabel}>ទូរសព្ទចៅអធិការ</label>
                              <input
                                type="tel"
                                value={item.profile.secondaryPhone || ''}
                                disabled={isSaved}
                                {...proofProps(item.id, 'secondaryPhone')}
                                onChange={(e) => handleUpdateField(item.id, 'secondaryPhone', e.target.value)}
                                placeholder="012 / 097..."
                                style={compactField}
                              />
                            </div>
                          </div>
                        ) : (
                          <div style={{ display: 'grid', gridTemplateColumns: '260px', gap: 7 }}>
                            <div>
                              <label style={{ ...compactLabel, color: '#0f766e' }}>ទូរសព្ទអាណាព្យាបាល</label>
                              <input
                                type="tel"
                                value={item.profile.guardianPhone || ''}
                                disabled={isSaved}
                                {...proofProps(item.id, 'guardianPhone')}
                                onChange={(e) => handleUpdateField(item.id, 'guardianPhone', e.target.value)}
                                placeholder="097 / 012 / 088..."
                                style={{
                                  ...compactField,
                                  border: item.profile.guardianPhone ? '1px solid #cbd5e1' : '1.5px solid #0d9488'
                                }}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Sections 2 & 3: Distinct Side-by-Side Color-Coded Cards -> Left = Father (Blue) | Right = Mother (Rose) */}
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr',
                        gap: 9
                      }}
                    >
                      {/* Section 2: Father (Blue Card — Left, matching Birth Certificate) */}
                      <div
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 6,
                          padding: '9px 10px',
                          borderRadius: 10,
                          background: '#eff6ff',
                          border: '1px solid #bfdbfe',
                          borderLeft: '3.5px solid #2563eb'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                          <span
                            style={{
                              padding: '1.5px 8px',
                              borderRadius: 999,
                              background: '#2563eb',
                              color: '#ffffff',
                              fontSize: 10.6,
                              fontWeight: 800
                            }}
                          >
                            ២. ឪពុក (ឪ)
                          </span>
                          {!isSaved && (
                            <button
                              type="button"
                              onClick={() => handleCopyParentAddress(item.id, 'father', 'student')}
                              style={quickCopyBtn('#1d4ed8', '#93c5fd')}
                            >
                              ដូចកំណើតសិស្ស
                            </button>
                          )}
                        </div>

                        <div>
                          <label style={{ ...compactLabel, color: '#1e40af' }}>ឈ្មោះឪពុក</label>
                          <input
                            type="text"
                            value={item.profile.fatherName ?? item.fatherName ?? ''}
                            disabled={isSaved}
                            {...proofProps(item.id, 'fatherName')}
                            onChange={(e) => handleUpdateField(item.id, 'fatherName', e.target.value)}
                            placeholder="គោត្តនាម-នាម ឪពុក"
                            style={{ ...compactField, borderColor: '#bfdbfe' }}
                          />
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                          <div>
                            <label style={{ ...compactLabel, color: '#1e40af' }}>ភូមិ</label>
                            <input
                              type="text"
                              value={item.profile.fatherVillage || ''}
                              disabled={isSaved}
                              {...proofProps(item.id, 'fatherVillage')}
                              onChange={(e) => handleUpdateField(item.id, 'fatherVillage', e.target.value)}
                              placeholder="ភូមិឪពុក"
                              style={{ ...compactField, borderColor: '#bfdbfe' }}
                            />
                          </div>
                          <div>
                            <label style={{ ...compactLabel, color: '#1e40af' }}>ឃុំ/សង្កាត់</label>
                            <input
                              type="text"
                              value={item.profile.fatherCommune || ''}
                              disabled={isSaved}
                              {...proofProps(item.id, 'fatherCommune')}
                              onChange={(e) => handleUpdateField(item.id, 'fatherCommune', e.target.value)}
                              placeholder="ឃុំ/សង្កាត់"
                              style={{ ...compactField, borderColor: '#bfdbfe' }}
                            />
                          </div>
                          <div>
                            <label style={{ ...compactLabel, color: '#1e40af' }}>ស្រុក/ខណ្ឌ</label>
                            <input
                              type="text"
                              value={item.profile.fatherDistrict || ''}
                              disabled={isSaved}
                              {...proofProps(item.id, 'fatherDistrict')}
                              onChange={(e) => handleUpdateField(item.id, 'fatherDistrict', e.target.value)}
                              placeholder="ស្រុក/ខណ្ឌ"
                              style={{ ...compactField, borderColor: '#bfdbfe' }}
                            />
                          </div>
                          <div>
                            <label style={{ ...compactLabel, color: '#1e40af' }}>រាជធានី/ខេត្ត</label>
                            <input
                              type="text"
                              value={item.profile.fatherProvince || ''}
                              disabled={isSaved}
                              {...proofProps(item.id, 'fatherProvince')}
                              onChange={(e) => handleUpdateField(item.id, 'fatherProvince', e.target.value)}
                              placeholder="ខេត្ត/រាជធានី"
                              style={{ ...compactField, borderColor: '#bfdbfe' }}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Section 3: Mother (Rose Card — Right, matching Birth Certificate) */}
                      <div
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 6,
                          padding: '9px 10px',
                          borderRadius: 10,
                          background: '#fdf2f8',
                          border: '1px solid #fbcfe8',
                          borderLeft: '3.5px solid #db2777'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                          <span
                            style={{
                              padding: '1.5px 8px',
                              borderRadius: 999,
                              background: '#db2777',
                              color: '#ffffff',
                              fontSize: 10.6,
                              fontWeight: 800
                            }}
                          >
                            ៣. ម្ដាយ (ម)
                          </span>
                          {!isSaved && (
                            <div style={{ display: 'flex', gap: 4 }}>
                              <button
                                type="button"
                                onClick={() => handleCopyParentAddress(item.id, 'mother', 'father')}
                                style={quickCopyBtn('#be185d', '#f9a8d4')}
                              >
                                ដូចឪពុក
                              </button>
                              <button
                                type="button"
                                onClick={() => handleCopyParentAddress(item.id, 'mother', 'student')}
                                style={quickCopyBtn('#be185d', '#f9a8d4')}
                              >
                                ដូចសិស្ស
                              </button>
                            </div>
                          )}
                        </div>

                        <div>
                          <label style={{ ...compactLabel, color: '#9d174d' }}>ឈ្មោះម្ដាយ</label>
                          <input
                            type="text"
                            value={item.profile.motherName ?? item.motherName ?? ''}
                            disabled={isSaved}
                            {...proofProps(item.id, 'motherName')}
                            onChange={(e) => handleUpdateField(item.id, 'motherName', e.target.value)}
                            placeholder="គោត្តនាម-នាម ម្ដាយ"
                            style={{ ...compactField, borderColor: '#fbcfe8' }}
                          />
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                          <div>
                            <label style={{ ...compactLabel, color: '#9d174d' }}>ភូមិ</label>
                            <input
                              type="text"
                              value={item.profile.motherVillage || ''}
                              disabled={isSaved}
                              {...proofProps(item.id, 'motherVillage')}
                              onChange={(e) => handleUpdateField(item.id, 'motherVillage', e.target.value)}
                              placeholder="ភូមិម្ដាយ"
                              style={{ ...compactField, borderColor: '#fbcfe8' }}
                            />
                          </div>
                          <div>
                            <label style={{ ...compactLabel, color: '#9d174d' }}>ឃុំ/សង្កាត់</label>
                            <input
                              type="text"
                              value={item.profile.motherCommune || ''}
                              disabled={isSaved}
                              {...proofProps(item.id, 'motherCommune')}
                              onChange={(e) => handleUpdateField(item.id, 'motherCommune', e.target.value)}
                              placeholder="ឃុំ/សង្កាត់"
                              style={{ ...compactField, borderColor: '#fbcfe8' }}
                            />
                          </div>
                          <div>
                            <label style={{ ...compactLabel, color: '#9d174d' }}>ស្រុក/ខណ្ឌ</label>
                            <input
                              type="text"
                              value={item.profile.motherDistrict || ''}
                              disabled={isSaved}
                              {...proofProps(item.id, 'motherDistrict')}
                              onChange={(e) => handleUpdateField(item.id, 'motherDistrict', e.target.value)}
                              placeholder="ស្រុក/ខណ្ឌ"
                              style={{ ...compactField, borderColor: '#fbcfe8' }}
                            />
                          </div>
                          <div>
                            <label style={{ ...compactLabel, color: '#9d174d' }}>រាជធានី/ខេត្ត</label>
                            <input
                              type="text"
                              value={item.profile.motherProvince || ''}
                              disabled={isSaved}
                              {...proofProps(item.id, 'motherProvince')}
                              onChange={(e) => handleUpdateField(item.id, 'motherProvince', e.target.value)}
                              placeholder="ខេត្ត/រាជធានី"
                              style={{ ...compactField, borderColor: '#fbcfe8' }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginTop: 2 }}>
                      <div style={{ fontSize: 11.4, color: '#0369a1', fontWeight: 600 }}>
                        {(() => {
                          const hasP = Boolean(normalizePhotoEntry(item.portraitPhoto)?.previewUrl);
                          const totalFiles = (enrollPhoto ? 1 : 0) + (birthPhoto ? 1 : 0) + (hasP ? 1 : 0);
                          return hasP
                            ? `💡 រក្សាទុកនឹងភ្ជាប់គ្រប់ទាំង ${fmtNum(totalFiles)} (រូប ៤×៦ + ឯកសារស្កេន) ចូលសិស្សនេះ`
                            : `💡 រក្សាទុកនឹងភ្ជាប់រូបឯកសារទាំង ${fmtNum(totalFiles)} សន្លឹកចូលសិស្សនេះ (មិនស្ទួន)`;
                        })()}
                      </div>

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
                  </div>
                  );
                })()}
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
          {/* Camera Top Header (Free-Order Continuous Capture) */}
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
              {cameraSlotTarget ? (
                <span
                  style={{
                    padding: '4px 11px',
                    borderRadius: 999,
                    background: '#f59e0b',
                    color: '#ffffff',
                    fontSize: 12.2,
                    fontWeight: 900
                  }}
                >
                  📷 ថតបំពេញ {cameraSlotTarget.slot === 'enroll' ? 'ពាក្យសុំចូលរៀន' : 'សំបុត្រកំណើត'}
                  {cameraSlotTarget.studentName ? ` • ${cameraSlotTarget.studentName}` : ''}
                </span>
              ) : (
                <>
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
                    📷 បានថត {fmtNum(cameraCapturedSheetsTotal)} សន្លឹក
                  </span>

                  <span
                    style={{
                      padding: '4px 10px',
                      borderRadius: 999,
                      border: '1px solid rgba(94, 234, 212, 0.45)',
                      background: 'rgba(15, 118, 110, 0.38)',
                      color: '#ccfbf1',
                      fontSize: 11.4,
                      fontWeight: 800
                    }}
                  >
                    ✨ ថតសន្លឹកណាមុនក៏បាន — បិទភ្លាម Scan Auto
                  </span>
                </>
              )}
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
                  background: cameraCapturedSheetsTotal > 0 ? '#16a34a' : 'rgba(255,255,255,0.18)',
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
                {cameraCapturedSheetsTotal > 0
                  ? `✓ Scan (${fmtNum(cameraCapturedSheetsTotal)} សន្លឹក)`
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
                    border: '2.5px dashed rgba(94, 234, 212, 0.88)',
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
                    background: 'rgba(15, 118, 110, 0.92)',
                    color: '#ffffff',
                    fontSize: isMobile ? 12.2 : 13.6,
                    fontWeight: 900,
                    whiteSpace: 'nowrap',
                    boxShadow: '0 4px 14px rgba(0,0,0,0.35)',
                    pointerEvents: 'none'
                  }}
                >
                  {cameraSlotTarget
                    ? `📷 ថត «${cameraSlotTarget.slot === 'enroll' ? 'ពាក្យសុំចូលរៀន' : 'សំបុត្រកំណើត'}»${cameraSlotTarget.studentName ? ` (${cameraSlotTarget.studentName})` : ''}`
                    : `📄 ដាក់ក្រដាសក្នុងស៊ុម ហើយចុចថត (សន្លឹកទី ${fmtNum(cameraCapturedSheetsTotal + 1)})`}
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
                    background: '#0f766e',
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
                  ថតសន្លឹកទី {fmtNum(cameraCapturedSheetsTotal + 1)} (សន្លឹកណាមុនក៏បាន)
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
            {/* Left: Last Captured Preview + Undo/Retake */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {lastCapturedSheetPhoto && (
                <img
                  src={lastCapturedSheetPhoto.previewUrl}
                  alt="last-sheet"
                  style={{
                    width: 44,
                    height: 54,
                    borderRadius: 8,
                    objectFit: 'cover',
                    border: '2px solid #5eead4'
                  }}
                />
              )}
              {cameraSessionSheets.length > 0 && !cameraSlotTarget && (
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
                border: '4px solid #5eead4',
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
                  background: '#0f766e',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#ffffff'
                }}
              >
                <Camera size={24} />
              </span>
            </button>

            {/* Right: Thumb-friendly Done Button */}
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={handleCloseCamera}
                style={{
                  height: 38,
                  padding: '0 13px',
                  borderRadius: 10,
                  border: '1px solid rgba(255,255,255,0.25)',
                  background: cameraCapturedSheetsTotal > 0 ? '#16a34a' : 'rgba(255,255,255,0.1)',
                  color: '#ffffff',
                  fontSize: 12.4,
                  fontWeight: 800,
                  fontFamily: 'inherit',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  cursor: 'pointer'
                }}
              >
                <CheckCircle2 size={14} />
                {cameraCapturedSheetsTotal > 0 ? 'រួចរាល់' : 'បិទ'}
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
                    background:
                      zoomTarget.slot === 'sheet'
                        ? '#0284c7'
                        : zoomTarget.slot === 'portrait'
                          ? '#059669'
                          : zoomTarget.slot === 'enroll'
                            ? '#0f766e'
                            : '#d97706',
                    color: '#ffffff',
                    fontSize: 12.4,
                    fontWeight: 800
                  }}
                >
                  {zoomTarget.slot === 'sheet'
                    ? 'រូបឯកសាររង់ចាំ Scan'
                    : zoomTarget.slot === 'portrait'
                      ? 'រូបថត ៤×៦'
                      : zoomTarget.slot === 'enroll'
                        ? 'ពាក្យសុំចូលរៀន'
                        : 'សំបុត្រកំណើត'}
                </span>
                {zoomTarget.slot !== 'portrait' && (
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
                )}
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

      {/* Interactive 4x6 Portrait Crop & Tilt Adjust Modal */}
      <PortraitCropModal
        isOpen={Boolean(cropItem && getEnrollPhoto(cropItem)?.previewUrl)}
        sourceUrl={getEnrollPhoto(cropItem)?.previewUrl || ''}
        initialBox={cropItem?.portraitPhoto?.box || null}
        studentName={cropItem?.profile?.name || ''}
        isMobile={isMobile}
        onClose={() => setCropTarget(null)}
        onConfirm={handleConfirmPortraitCrop}
      />

      {/* Field-Focused Live Source Proof Loupe (PC Popover + Mobile Top Bar above Keyboard) */}
      <FieldProofLoupe
        activeProof={proofItem ? activeProof : null}
        birthPhotoUrl={getBirthPhoto(proofItem)?.previewUrl || ''}
        enrollPhotoUrl={getEnrollPhoto(proofItem)?.previewUrl || ''}
        fieldBoxes={proofItem?.fieldBoxes || null}
        isMobile={isMobile}
        onClose={() => setActiveProof(null)}
        onOpenFullZoom={(id, slot) => {
          setActiveProof(null);
          setZoomTarget({ itemId: id, slot });
        }}
      />
    </div>
  );
}
