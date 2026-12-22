import React, { useState, useEffect, useCallback, useMemo, useRef, startTransition, useTransition, lazy, Suspense } from 'react';
import Header from './components/Header';
import MonthSelector from './components/MonthSelector';
import TabNavigation from './components/TabNavigation';
import AdminModulePlaceholderView from './components/AdminModulePlaceholderView';
import {
  findExtraAdminModule,
  sanitizeHomeAppMode,
  loadHomeAppMode,
  saveHomeAppMode,
  sanitizeModuleBarOrder,
  loadModuleBarOrder,
  saveModuleBarOrder,
  swapModuleIntoHomeSlot
} from './utils/adminModulesConfig';

// Mobile-Dedicated Bottom Nav (lightweight shell)
import MobileBottomNav from './components/mobile/MobileBottomNav';

// Lazy-Loaded Module Views & Modals (Code-Splitting for fast initial open on PC & Mobile /mp)
const LeaveTableView = lazy(() => import('./components/LeaveTableView'));
const IdCardTableView = lazy(() => import('./components/IdCardTableView'));
const FinanceTableView = lazy(() => import('./components/FinanceTableView'));
const UploadSection = lazy(() => import('./components/UploadSection'));
const SummaryTableView = lazy(() => import('./components/SummaryTableView'));
const AdminReportView = lazy(() => import('./components/AdminReportView'));
const AwardCeremonyView = lazy(() => import('./components/AwardCeremonyView'));
const ExamApplicationView = lazy(() => import('./components/ExamApplicationView'));
const HourlyTeacherReportView = lazy(() => import('./components/HourlyTeacherReportView'));
const NoticeInvitationView = lazy(() => import('./components/NoticeInvitationView'));
const MeetingMinutesView = lazy(() => import('./components/MeetingMinutesView'));
const TeacherHrLeaveView = lazy(() => import('./components/TeacherHrLeaveView'));
const StudentHistoryView = lazy(() => import('./components/StudentHistoryView'));
const SchoolClassroomAdminView = lazy(() => import('./components/SchoolClassroomAdminView'));
const StudentMasterModal = lazy(() => import('./components/StudentMasterModal'));
const ApiKeyModal = lazy(() => import('./components/ApiKeyModal'));
const LeaveMobileView = lazy(() => import('./components/mobile/LeaveMobileView'));
const IdCardMobileView = lazy(() => import('./components/mobile/IdCardMobileView'));
const FinanceMobileView = lazy(() => import('./components/mobile/FinanceMobileView'));
const SummaryMobileView = lazy(() => import('./components/mobile/SummaryMobileView'));
import { useDeviceMode } from './utils/useDeviceMode';
import { useStandalonePinchZoom } from './utils/useStandalonePinchZoom';
import {
  syncMobilePaginatedPrintStage,
  clearMobilePaginatedPrintStage,
  findActiveMobilePdfTarget
} from './utils/mobilePrintPaginator';
import { exportElementToPdf } from './utils/pdfExporter';
import { startFileCapture, stopFileCapture, consumeFileCaptureError } from './utils/openXmlZip';
import { isAcademicMonthKey, ACADEMIC_MONTH_NUMS } from './utils/summaryAnalytics';
import { INITIAL_ADMIN_REPORTS, computeStudentStatsFromMaster } from './utils/adminReportBuilder';
import { unlinkDeletedAwardRowsFromAdminReports } from './utils/awardCeremonyBuilder';
import { INITIAL_STUDENT_PROFILES_2026 } from './utils/studentHistoryData';
import { INITIAL_PRIMARY_STATS_2026 } from './utils/schoolAdminData';
import {
  STUDENT_GRADUATED_REPORT_KEY,
  STUDENT_GRADE_ORDER,
  normalizeStudentGrade,
  normalizeStudentNameKey,
  masterGradeToProfileKey,
  profileKeyToMasterGrade
} from './utils/studentMaster';

import {
  loadAppState,
  saveAppState,
  INITIAL_ID_CARD_DATA,
  sanitizeLeaveState,
  sanitizeAdminReportsState,
  recomputeLinkedFinance,
  exportBackup,
  importBackup,
  DEFAULT_GEMINI_KEYS,
  getStoredApiKey,
  setStoredApiKey,
  getGeminiKeyPool,
  setStoredApiKeyPool,
  parseApiKeyList,
  getRealCurrentAcademicMonthKey,
  getPresentAcademicMonthKey,
  academicMonthKeyToCalendarYearMonth,
  compareAcademicMonthKeys,
  isPastAcademicMonthKey,
  getLastAutoRolledMonth,
  setLastAutoRolledMonth,
  getOfflineQueue,
  saveOfflineQueue,
  getStoredTrainingDataset,
  saveTrainingSample,
  saveTrainingBatch,
  exportTrainingDataset,
  fetchCloudAppState,
  syncAppStateToCloud,
  subscribeToCloudAppState,
  fetchTrainingFromCloud,
  subscribeToCloudTraining,
  isBareGenericCameraFilename,
  normalizeOriginalFilename
} from './utils/storage';
import {
  processUploadedImage,
  fileToBase64,
  autoOrientDocumentImage,
  classifyMobileCapture,
  rotateImageDataUrl,
  detectUprightRotationWithAI,
  compressImageForOCR,
  formatKhmerScanError,
  computeImageFingerprint,
  matchByImageFingerprint
} from './utils/ocrService';
import { ensurePeriodicKeyHealthMonitor, setScanInProgress } from './utils/geminiKeyMonitor';
import { reportScanDiagnosticIfNeeded } from './utils/scanDiagnostics';
import { parseDurationShorthand, normalizeCurrency, toKhmerDigits } from './utils/khmerNumerals';
import { loadAuthSession, authenticateUser, logoutAuthSession } from './utils/auth';
import {
  fetchOnlineTeacherSubmissions,
  subscribeToOnlineTeacherSubmissions,
  getTeacherHrReportKeyForYear,
  DEFAULT_WORK_UNIT
} from './utils/teacherOnlineIntake';
import {
  fetchOnlineStudentEnrollments,
  subscribeToOnlineStudentEnrollments,
  deleteOnlineStudentEnrollment,
  getStudentProfilesReportKeyForYear,
  publishReturningStudentDirectory
} from './utils/studentOnlineEnroll';

const EMPTY_ARRAY = [];
const EMPTY_FINANCE = { income: [], expense: [] };

function areShallowDepsEqual(a, b) {
  if (a === b) return true;
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (!Object.is(a[i], b[i])) return false;
  }
  return true;
}

const FrozenPanelBody = React.memo(
  function FrozenPanelBody({ render }) {
    return render();
  },
  (prev, next) => {
    // Hidden Keep-Alive panels never re-render while inactive (0ms background CPU cost)
    if (!next.active) return true;
    // Active panel (staying active during urgent visual switch OR returning from Keep-Alive):
    // Only re-render when at least one prop dependency actually changed
    return areShallowDepsEqual(prev.deps, next.deps);
  }
);

function ModuleChunkLoader() {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        minHeight: 220,
        padding: 28,
        color: '#64748b',
        fontSize: 14,
        fontWeight: 600
      }}
    >
      <span
        style={{
          width: 18,
          height: 18,
          borderRadius: '50%',
          border: '2.5px solid #cbd5e1',
          borderTopColor: '#b45309',
          display: 'inline-block',
          animation: 'spin 0.75s linear infinite'
        }}
      />
      <span>កំពុងផ្ទុកទំព័រ...</span>
    </div>
  );
}

function KeepAliveModulePanel({ active, deps, render }) {
  return (
    <div
      className={active ? 'agy-keepalive-panel' : 'agy-keepalive-panel agy-keepalive-hidden no-print'}
      style={active ? undefined : { display: 'none' }}
      aria-hidden={!active || undefined}
    >
      <Suspense fallback={<ModuleChunkLoader />}>
        <FrozenPanelBody active={active} deps={deps} render={render} />
      </Suspense>
    </div>
  );
}

export default function App() {
  // Device mode detection (Rule: Clean PC vs Mobile Separation)
  const { isMobile, overrideMode, setViewMode } = useDeviceMode();
  const isMobileRef = useRef(isMobile);
  useEffect(() => {
    isMobileRef.current = isMobile;
  }, [isMobile]);
  const mainContainerRef = useRef(null);
  useStandalonePinchZoom(mainContainerRef, isMobile);

  // 1. Central App State (Rule 7: Single State Mutator Guard)
  const [appState, setAppState] = useState(() => loadAppState());
  const [authSession, setAuthSession] = useState(() => loadAuthSession());
  const [undoToastMsg, setUndoToastMsg] = useState('');
  const undoStackRef = useRef([]);
  const appStateRef = useRef(appState);
  useEffect(() => {
    appStateRef.current = appState;
  }, [appState]);
  const [apiKey, setApiKey] = useState(() => getStoredApiKey());
  const [queue, setQueue] = useState(() => getOfflineQueue());
  const [trainingCount, setTrainingCount] = useState(() => getStoredTrainingDataset().length);

  // Active view states + Keep-Alive LRU cache (PC keeps up to 6 visited modules, Mobile keeps last 4 to save RAM)
  // CRITICAL PERF: `mountedModes` preserves STABLE DOM insertion order so switching cached modules NEVER detaches/re-appends
  // 1,100+ node DOM subtrees via appendChild; recency order is tracked purely in `mountedLruRef`.
  const initialHomeMode = sanitizeHomeAppMode(appState?.meta?.homeAppMode || loadHomeAppMode());
  const [appMode, setAppMode] = useState(initialHomeMode); // 'main' | 'admin_report' | 'award_ceremony' | ...
  const [visualAppMode, setVisualAppMode] = useState(initialHomeMode);
  const visualAppModeRef = useRef(initialHomeMode);
  const hasUserNavigatedRef = useRef(false);
  const [mountedModes, setMountedModes] = useState([initialHomeMode]);
  const mountedModesRef = useRef([initialHomeMode]);
  const mountedLruRef = useRef([initialHomeMode]);
  const [isModeTransitionPending, startModeTransition] = useTransition();
  const [historyTabRequest, setHistoryTabRequest] = useState(null);
  const [activeTab, setActiveTab] = useState('leave'); // 'leave' | 'idcard' | 'finance' | 'upload' | 'summary'
  const [visualActiveTab, setVisualActiveTab] = useState('leave');

  const recordLruVisit = useCallback((modeId) => {
    const nextLru = mountedLruRef.current.filter((m) => m !== modeId);
    nextLru.push(modeId);
    mountedLruRef.current = nextLru;
  }, []);

  const ensureMountedMode = useCallback((modeId, limit) => {
    recordLruVisit(modeId);
    // Already mounted -> keep DOM order 100% frozen (0 appendChild DOM moves, 0 redundant setMountedModes!)
    if (mountedModesRef.current.includes(modeId)) return;
    setMountedModes((prev) => {
      if (prev.includes(modeId)) return prev;
      let nextList = [...prev, modeId];
      while (nextList.length > limit) {
        // Evict the least-recently-used mode (never evicting modeId) while keeping remaining DOM nodes in place!
        const evictId = mountedLruRef.current.find((id) => id !== modeId && nextList.includes(id)) || nextList[0];
        nextList = nextList.filter((m) => m !== evictId);
        mountedLruRef.current = mountedLruRef.current.filter((m) => m !== evictId);
      }
      mountedModesRef.current = nextList;
      return nextList;
    });
  }, [recordLruVisit]);

  useEffect(() => {
    const limit = isMobile ? 4 : 6;
    setMountedModes((prev) => {
      if (prev.length <= limit) return prev;
      let nextList = [...prev];
      while (nextList.length > limit) {
        const evictId = mountedLruRef.current.find((id) => id !== appMode && nextList.includes(id)) || nextList.find((m) => m !== appMode);
        if (!evictId) break;
        nextList = nextList.filter((m) => m !== evictId);
        mountedLruRef.current = mountedLruRef.current.filter((m) => m !== evictId);
      }
      mountedModesRef.current = nextList;
      return nextList;
    });
  }, [isMobile, appMode]);

  const switchAppMode = useCallback((nextOrUpdater, options = {}) => {
    const next = typeof nextOrUpdater === 'function'
      ? nextOrUpdater(visualAppModeRef.current)
      : nextOrUpdater;
    if (options?.userInitiated !== false) {
      hasUserNavigatedRef.current = true;
    }
    if (next === visualAppModeRef.current) return;
    visualAppModeRef.current = next;
    const limit = isMobileRef.current ? 4 : 6;

    if (mountedModesRef.current.includes(next)) {
      // Already cached in Keep-Alive -> update LRU ref ONLY (0 DOM moves!) and flip visibility in 1 frame
      recordLruVisit(next);
      setVisualAppMode(next);
      setAppMode(next);
      return;
    }

    // First cold visit -> paint active button + subtle progress bar immediately (outgoing panel stays frozen),
    // then mount the new module cleanly inside transition
    setVisualAppMode(next);
    startModeTransition(() => {
      ensureMountedMode(next, limit);
      setAppMode(next);
    });
  }, [recordLruVisit, ensureMountedMode, startModeTransition]);

  const homeAppMode = sanitizeHomeAppMode(appState?.meta?.homeAppMode || loadHomeAppMode());
  const prevHomeAppModeRef = useRef(homeAppMode);
  const moduleBarOrder = useMemo(() => {
    const cloudOrder =
      Array.isArray(appState?.meta?.moduleBarOrder) && appState.meta.moduleBarOrder.length > 0
        ? appState.meta.moduleBarOrder
        : null;
    return sanitizeModuleBarOrder(cloudOrder || loadModuleBarOrder(homeAppMode), homeAppMode);
  }, [appState?.meta?.moduleBarOrder, homeAppMode]);

  // Cloud-Synced Homepage & Module Order Watcher: keeps localStorage cache warm & syncs PC <-> Mobile 1:1
  useEffect(() => {
    saveHomeAppMode(homeAppMode);
    const prevHome = prevHomeAppModeRef.current;
    if (prevHome !== homeAppMode) {
      prevHomeAppModeRef.current = homeAppMode;
      if (!hasUserNavigatedRef.current || visualAppModeRef.current === prevHome) {
        switchAppMode(homeAppMode, { userInitiated: false });
      }
    }
  }, [homeAppMode, switchAppMode]);

  useEffect(() => {
    saveModuleBarOrder(moduleBarOrder, homeAppMode);
  }, [moduleBarOrder, homeAppMode]);

  const switchActiveTab = useCallback((nextTab) => {
    setVisualActiveTab(nextTab);
    startTransition(() => {
      setActiveTab(nextTab);
    });
  }, []);
  const [summaryPeriodMode, setSummaryPeriodMode] = useState('month'); // 'month' | 'semester1' | 'semester2' | 'year'
  const [hourlyPeriodMode, setHourlyPeriodMode] = useState('month'); // 'month' | 'semester1' | 'semester2' | 'year'
  const [summarySectionMode, setSummarySectionMode] = useState('students'); // 'students' | 'idcards' | 'finance'
  const [mobilePreviewA4, setMobilePreviewA4] = useState(true); // false = Mobile Card (📱), true = Official A4 Preview (🖥️)
  const [isProcessing, setIsProcessing] = useState(false);
  const [cloudStatus, setCloudStatus] = useState('idle'); // 'idle' | 'connected' | 'syncing' | 'error'
  const [themeMode, setThemeMode] = useState(() => {
    try {
      return localStorage.getItem('ann_klee_theme_mode_v1') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('ann_klee_theme_mode_v1', themeMode);
    } catch {
      // ignore storage errors
    }
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.setAttribute('data-theme', themeMode);
    }
  }, [themeMode]);

  const handleToggleThemeMode = useCallback(() => {
    setThemeMode(prev => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  // Modals state
  const [isStudentModalOpen, setIsStudentModalOpen] = useState(false);
  const [isApiKeyModalOpen, setIsApiKeyModalOpen] = useState(false);

  // Cloud-First Hydration & Versioned Sync Guards (Rule 7 & Rule 17)
  // Monotonic localEditVersionRef vs syncedVersionRef guarantees:
  // - Navigation / remote snapshots NEVER cancel a pending user edit upload
  // - React state bailouts NEVER leave a sticky flag that drops the next genuine edit
  const isHydratedRef = useRef(false);
  const localEditVersionRef = useRef(0);
  const syncedVersionRef = useRef(0);
  const urgentCloudSyncRef = useRef(false);
  const skipNextLocalSaveRef = useRef(false);
  const apiKeyRef = useRef(apiKey);
  useEffect(() => {
    apiKeyRef.current = apiKey;
  }, [apiKey]);

  // 1. Initial Cloud Sync on Mount & Realtime Subscription
  useEffect(() => {
    let isMounted = true;
    // Defer secondary Training Dataset cloud fetch so initial open & app_state hydration finish first
    const trainingFetchTimer = setTimeout(() => {
      if (!isMounted) return;
      fetchTrainingFromCloud().then(merged => {
        if (isMounted && merged) {
          setTrainingCount(merged.length);
        }
      });
    }, 2400);

    fetchCloudAppState().then(cloudData => {
      if (!isMounted) return;
      // Read LIVE latest local state (not stale mount closure!) so early edits on slow mobile networks are never wiped
      const latestLocal = appStateRef.current;
      const latestApiKey = apiKeyRef.current;
      if (cloudData && cloudData.leaves && cloudData.finance) {
        const existingCloudPool = parseApiKeyList(cloudData.meta?.geminiKeys);
        // Authoritative Key Pool: Vercel VITE_GEMINI_KEYS (DEFAULT_GEMINI_KEYS) overrides stale cloud keys
        // so deleting a key (e.g. 13 -> 12) automatically prunes Supabase & all browsers!
        const authoritativeKeyPool = DEFAULT_GEMINI_KEYS.length > 0
          ? Array.from(new Set(DEFAULT_GEMINI_KEYS))
          : (existingCloudPool.length > 0
              ? existingCloudPool
              : Array.from(new Set([
                  ...parseApiKeyList(cloudData.meta?.geminiKey),
                  ...parseApiKeyList(latestApiKey)
                ])));
        if (authoritativeKeyPool.length > 0) {
          setStoredApiKeyPool(authoritativeKeyPool);
          setApiKey(authoritativeKeyPool[0]);
          setStoredApiKey(authoritativeKeyPool[0]);
        }
        const presentMonthKey = getPresentAcademicMonthKey(new Date());
        let resolvedCurrentMonth =
          latestLocal?.meta?.currentMonth ||
          cloudData.meta?.currentMonth ||
          presentMonthKey ||
          '2026-07';
        if (presentMonthKey && isPastAcademicMonthKey(resolvedCurrentMonth)) {
          resolvedCurrentMonth = presentMonthKey;
          setLastAutoRolledMonth(presentMonthKey);
        }
        const cloudMeta = {
          ...(latestLocal?.meta || {}),
          ...(cloudData.meta || {}),
          currentMonth: resolvedCurrentMonth,
          geminiKey: authoritativeKeyPool[0] || cloudData.meta?.geminiKey || latestLocal?.meta?.geminiKey || latestApiKey || '',
          geminiKeys: authoritativeKeyPool.length > 0
            ? authoritativeKeyPool.join(',')
            : (cloudData.meta?.geminiKeys || latestLocal?.meta?.geminiKeys || '')
        };
        let needsCloudUpdate =
          DEFAULT_GEMINI_KEYS.length > 0 &&
          authoritativeKeyPool.join(',') !== existingCloudPool.join(',');
        if (!cloudMeta.directorTitle || cloudMeta.directorTitle === 'ព្រះនាយក' || cloudMeta.directorTitle === 'ព្រះចៅអធិការ') {
          cloudMeta.directorTitle = 'នាយកសាលា';
          needsCloudUpdate = true;
        }
        if (!cloudData.meta?.cleanedSeptUnlockV1) {
          if (Array.isArray(cloudMeta.unlockedMonths)) {
            cloudMeta.unlockedMonths = cloudMeta.unlockedMonths.filter(k => k !== '2026-09');
          }
          cloudMeta.cleanedSeptUnlockV1 = true;
          needsCloudUpdate = true;
        }
        // Timestamp Guard: if this device holds newer data than the cloud, keep local and push it up
        const localUpdatedMs = latestLocal?.meta?.updatedAt ? new Date(latestLocal.meta.updatedAt).getTime() : 0;
        const cloudUpdatedMs = cloudData.meta?.updatedAt ? new Date(cloudData.meta.updatedAt).getTime() : 0;
        if (localUpdatedMs > 0 && localUpdatedMs > cloudUpdatedMs) {
          isHydratedRef.current = true;
          setCloudStatus('connected');
          syncAppStateToCloud(latestLocal).catch(e => console.warn('Sync newer local state to cloud error:', e));
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('teacher-online-refresh-request'));
            window.dispatchEvent(new CustomEvent('student-online-enroll-refresh'));
          }
          return;
        }

        // Authoritative Cloud Snapshot: replace idCards & adminReports from cloudData (do not spread stale local keys back, preventing zombie resurrection of reset reports)
        const mergedIdCards = { ...INITIAL_ID_CARD_DATA, ...(cloudData.idCards || {}) };
        const rawMergedAdminReports = { ...INITIAL_ADMIN_REPORTS, ...(cloudData.adminReports || {}) };
        const mergedAdminReports = sanitizeAdminReportsState(rawMergedAdminReports);
        if (JSON.stringify(mergedAdminReports) !== JSON.stringify(rawMergedAdminReports)) {
          needsCloudUpdate = true;
        }
        const normalizedCloudLeaves = sanitizeLeaveState(cloudData.leaves);
        const recomputedCloudFinance = recomputeLinkedFinance(
          cloudData.finance,
          normalizedCloudLeaves,
          mergedIdCards,
          [],
          mergedAdminReports
        );
        if (JSON.stringify(recomputedCloudFinance) !== JSON.stringify(cloudData.finance)) {
          needsCloudUpdate = true;
        }

        const mergedState = {
          ...latestLocal,
          ...cloudData,
          leaves: normalizedCloudLeaves,
          finance: recomputedCloudFinance,
          idCards: mergedIdCards,
          adminReports: mergedAdminReports,
          meta: cloudMeta
        };
        setAppState(mergedState);
        saveAppState(mergedState); // Refresh local storage with true authoritative cloud data
        isHydratedRef.current = true;
        setCloudStatus('connected');
        if (needsCloudUpdate) {
          syncAppStateToCloud(mergedState).catch(e => console.warn('Sync updated cloud meta error:', e));
        }
        // Trigger online intake sync AFTER authoritative cloud hydration completes (never before!)
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('teacher-online-refresh-request'));
          window.dispatchEvent(new CustomEvent('student-online-enroll-refresh'));
        }
      } else if (cloudData) {
        const seedPool = DEFAULT_GEMINI_KEYS.length > 0
          ? Array.from(new Set(DEFAULT_GEMINI_KEYS))
          : Array.from(new Set([
              ...parseApiKeyList(cloudData.meta?.geminiKeys),
              ...parseApiKeyList(cloudData.meta?.geminiKey),
              ...parseApiKeyList(latestApiKey)
            ]));
        if (seedPool.length > 0) {
          setStoredApiKeyPool(seedPool);
        }
        // Table exists but is completely empty: seed with latest local state
        syncAppStateToCloud({
          ...latestLocal,
          meta: {
            ...(latestLocal?.meta || {}),
            geminiKey: seedPool[0] || cloudData.meta?.geminiKey || latestApiKey || '',
            geminiKeys: seedPool.join(',')
          }
        }).then(ok => {
          if (isMounted) {
            isHydratedRef.current = true;
            setCloudStatus(ok ? 'connected' : 'idle');
          }
        });
      } else {
        // Offline or cloud unreachable: allow local operation
        isHydratedRef.current = true;
        setCloudStatus('idle');
      }
    }).catch(err => {
      console.warn('Initial cloud fetch error:', err);
      if (isMounted) {
        isHydratedRef.current = true;
      }
    });

    const unsubscribe = subscribeToCloudAppState((remoteState) => {
      if (!isMounted) return;
      if (remoteState && remoteState.leaves && remoteState.finance) {
        const remoteCloudKeys = parseApiKeyList(remoteState.meta?.geminiKeys);
        const remotePool = DEFAULT_GEMINI_KEYS.length > 0
          ? Array.from(new Set(DEFAULT_GEMINI_KEYS))
          : (remoteCloudKeys.length > 0
              ? remoteCloudKeys
              : parseApiKeyList(remoteState.meta?.geminiKey));
        if (remotePool.length > 0) {
          setStoredApiKeyPool(remotePool);
          setApiKey(remotePool[0]);
          setStoredApiKey(remotePool[0]);
        }
        setAppState(prev => {
          const prevUpdatedMs = prev.meta?.updatedAt ? new Date(prev.meta.updatedAt).getTime() : 0;
          const remoteUpdatedMs = remoteState.meta?.updatedAt ? new Date(remoteState.meta.updatedAt).getTime() : 0;
          // Ignore stale payloads AND self-echoes (<=)
          if (prevUpdatedMs > 0 && remoteUpdatedMs > 0 && remoteUpdatedMs <= prevUpdatedMs) {
            return prev;
          }
          const mergedMeta = {
            ...prev.meta,
            ...(remoteState.meta || {}),
            currentMonth: prev.meta?.currentMonth || remoteState.meta?.currentMonth || '2026-07',
            geminiKey: remotePool[0] || remoteState.meta?.geminiKey || prev.meta?.geminiKey || '',
            geminiKeys: remotePool.length > 0
              ? remotePool.join(',')
              : (remoteState.meta?.geminiKeys || prev.meta?.geminiKeys || '')
          };
          if (!mergedMeta.directorTitle || mergedMeta.directorTitle === 'ព្រះនាយក' || mergedMeta.directorTitle === 'ព្រះចៅអធិការ') {
            mergedMeta.directorTitle = 'នាយកសាលា';
          }
          if (!remoteState.meta?.cleanedSeptUnlockV1) {
            if (Array.isArray(mergedMeta.unlockedMonths)) {
              mergedMeta.unlockedMonths = mergedMeta.unlockedMonths.filter(k => k !== '2026-09');
            }
            mergedMeta.cleanedSeptUnlockV1 = true;
          }
          // Replace idCards & adminReports from authoritative remote snapshot (no zombie resurrection of reset keys)
          const mergedRemoteIdCards = { ...INITIAL_ID_CARD_DATA, ...(remoteState.idCards || {}) };
          const mergedRemoteAdminReports = sanitizeAdminReportsState({
            ...INITIAL_ADMIN_REPORTS,
            ...(remoteState.adminReports || {})
          });
          const normalizedRemoteLeaves = sanitizeLeaveState(remoteState.leaves);
          const syncedRemoteFinance = recomputeLinkedFinance(
            remoteState.finance,
            normalizedRemoteLeaves,
            mergedRemoteIdCards,
            [],
            mergedRemoteAdminReports
          );
          return {
            ...prev,
            ...remoteState,
            leaves: normalizedRemoteLeaves,
            finance: syncedRemoteFinance,
            idCards: mergedRemoteIdCards,
            adminReports: mergedRemoteAdminReports,
            meta: mergedMeta
          };
        });
        setCloudStatus('connected');
      }
    });

    const unsubscribeTraining = subscribeToCloudTraining((remoteTraining) => {
      if (isMounted && Array.isArray(remoteTraining)) {
        setTrainingCount(remoteTraining.length);
      }
    });

    // Auto-import Online Teacher HR Forms (`/apply/YYYY`, `/cert/YYYY`, `/leave/YYYY`) into `teacher-hr-leave-YYYY`
    // Strictly isolated to Teacher HR module — zero impact on legacy modules
    const mergeOnlineTeacherSubmissions = (rawList) => {
      // CRITICAL GUARD: never run online auto-import before initial Cloud hydration finishes
      // (prevents stamping a fresh `updatedAt` onto stale localStorage that could resurrect deleted data!)
      if (!isHydratedRef.current) return;
      const list = Array.isArray(rawList) ? rawList.filter((x) => x && !x.deleted && x.record) : [];
      if (list.length === 0) return;

      const resolveFormType = (item) => {
        const raw = String(item.formType || '').toLowerCase();
        if (raw === 'certificate' || raw === 'cert') return 'certificate';
        if (raw === 'leave' || raw === 'tleave') return 'leave';
        const sid = String(item.submissionId || '');
        if (sid.includes('_cert_')) return 'certificate';
        if (sid.includes('_leave_')) return 'leave';
        return 'application';
      };

      const FIELD_MAP = {
        application: { listKey: 'applications', dismissedKey: 'dismissedOnlineIds' },
        certificate: { listKey: 'certificates', dismissedKey: 'dismissedCertOnlineIds' },
        leave: { listKey: 'teacherLeaves', dismissedKey: 'dismissedLeaveOnlineIds' }
      };

      const byYear = new Map();
      list.forEach((item) => {
        const y = String(item.year || '2026').replace(/[^0-9]/g, '') || '2026';
        if (!byYear.has(y)) byYear.set(y, []);
        byYear.get(y).push(item);
      });

      const canPersistCloud = permRef.current?.role !== 'user';
      const snapReports = appStateRef.current?.adminReports || {};
      let previewImportedCount = 0;
      let previewLatest = null;

      byYear.forEach((items, yearStr) => {
        const reportKey = getTeacherHrReportKeyForYear(yearStr);
        const existing = snapReports[reportKey] || null;
        const seenSubIdsByType = { application: new Map(), certificate: new Map(), leave: new Map() };
        const seenRecIdsByType = { application: new Set(), certificate: new Set(), leave: new Set() };
        const dismissedByType = {
          application: new Set(Array.isArray(existing?.dismissedOnlineIds) ? existing.dismissedOnlineIds : []),
          certificate: new Set(Array.isArray(existing?.dismissedCertOnlineIds) ? existing.dismissedCertOnlineIds : []),
          leave: new Set(Array.isArray(existing?.dismissedLeaveOnlineIds) ? existing.dismissedLeaveOnlineIds : [])
        };
        (['application', 'certificate', 'leave']).forEach((ft) => {
          const arr = Array.isArray(existing?.[FIELD_MAP[ft].listKey]) ? existing[FIELD_MAP[ft].listKey] : [];
          arr.forEach((r) => {
            const stamp = String(r?.onlineUpdatedAt || r?.updatedAt || r?.submittedAt || '');
            if (r?.onlineSubmissionId) {
              seenSubIdsByType[ft].set(r.onlineSubmissionId, stamp);
            }
            if (Array.isArray(r?.mergedOnlineSubIds)) {
              r.mergedOnlineSubIds.forEach((msid) => {
                if (msid) seenSubIdsByType[ft].set(msid, stamp);
              });
            }
            if (r?.id) seenRecIdsByType[ft].add(r.id);
          });
        });

        items.forEach((item) => {
          const ft = resolveFormType(item);
          const subId = item.submissionId;
          if (!subId || dismissedByType[ft].has(subId)) return;
          const incomingUpdated = String(item.updatedAt || item.record?.updatedAt || item.submittedAt || '');
          if (seenSubIdsByType[ft].has(subId)) {
            const prevUpdated = seenSubIdsByType[ft].get(subId) || '';
            if (!incomingUpdated || incomingUpdated <= prevUpdated) return;
            seenSubIdsByType[ft].set(subId, incomingUpdated);
            previewImportedCount += 1;
            if (!previewLatest) {
              previewLatest = {
                formType: ft,
                year: yearStr,
                id: item.record?.id,
                nameKh: item.record?.nameKh || item.record?.teacherName || 'គ្រូថ្មី'
              };
            }
            return;
          }
          if (item.record?.id && seenRecIdsByType[ft].has(item.record.id)) return;
          seenSubIdsByType[ft].set(subId, incomingUpdated);
          previewImportedCount += 1;
          if (!previewLatest) {
            previewLatest = {
              formType: ft,
              year: yearStr,
              id: item.record?.id,
              nameKh: item.record?.nameKh || item.record?.teacherName || 'គ្រូថ្មី'
            };
          }
        });
      });

      if (previewImportedCount === 0) return;

      if (canPersistCloud && isHydratedRef.current) {
        localEditVersionRef.current += 1;
      }

      setAppState((prev) => {
        let changed = false;
        const nextAdminReports = { ...(prev.adminReports || {}) };

        byYear.forEach((items, yearStr) => {
          const reportKey = getTeacherHrReportKeyForYear(yearStr);
          const existing = nextAdminReports[reportKey] || null;

          const makeDefaultList = (ft) => {
            if (ft === 'application') {
              return [
                {
                  id: 'app-1',
                  yearText: toKhmerDigits(yearStr),
                  nameKh: '',
                  nameLatin: '',
                  gender: '',
                  age: '',
                  nationality: 'ខ្មែរ',
                  dob: '',
                  birthVillage: '',
                  birthCommune: '',
                  birthDistrict: '',
                  birthProvince: '',
                  currentAddress: '',
                  education: '',
                  idCardNo: '',
                  phone: '',
                  email: '',
                  staffStatus: 'ថ្មី',
                  workUnit: DEFAULT_WORK_UNIT,
                  lunarDate: '',
                  solarDate: '',
                  directorLunarDate: '',
                  directorSolarDate: ''
                }
              ];
            }
            if (ft === 'leave') {
              return [
                {
                  id: 'tleave-1',
                  ministryLine: 'មន្ទីរធម្មការ និងសាសនាខេត្តកំពង់ចាម',
                  schoolLine: 'សាលាពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង',
                  districtLine: 'ក្រុងកំពង់ចាម',
                  teacherName: '',
                  gender: '',
                  position: '',
                  subjectOrClass: '',
                  phone: '',
                  daysCount: '',
                  fromDate: '',
                  toDate: '',
                  reason: '',
                  approvedDaysText: '',
                  lunarDate: '',
                  solarDate: ''
                }
              ];
            }
            return [];
          };

          const grouped = { application: [], certificate: [], leave: [] };
          items.forEach((item) => {
            grouped[resolveFormType(item)].push(item);
          });

          let nextBucket = existing ? { ...existing } : { id: `admin-${reportKey}`, teacherHrV1: true, year: yearStr };
          let bucketChanged = false;

          (['application', 'certificate', 'leave']).forEach((ft) => {
            const groupItems = grouped[ft];
            if (groupItems.length === 0) return;
            const { listKey, dismissedKey } = FIELD_MAP[ft];
            const dismissed = new Set(Array.isArray(nextBucket[dismissedKey]) ? nextBucket[dismissedKey] : []);
            const currentList =
              Array.isArray(nextBucket[listKey]) && nextBucket[listKey].length > 0
                ? [...nextBucket[listKey]]
                : makeDefaultList(ft);
            const existingSubIndex = new Map();
            currentList.forEach((r, i) => {
              if (r?.onlineSubmissionId) existingSubIndex.set(r.onlineSubmissionId, i);
              if (Array.isArray(r?.mergedOnlineSubIds)) {
                r.mergedOnlineSubIds.forEach((msid) => {
                  if (msid) existingSubIndex.set(msid, i);
                });
              }
            });
            const existingRecIds = new Set(currentList.map((r) => r?.id).filter(Boolean));

            const normTName = (v) => String(v || '').replace(/[\s\u200B]+/g, '').trim().toLowerCase();
            const normTDigits = (v) =>
              String(v || '')
                .replace(/[០-៩]/g, (c) => String(c.charCodeAt(0) - 0x17e0))
                .replace(/[^0-9]/g, '');
            const normTVal = (v) =>
              String(v || '')
                .replace(/[០-៩]/g, (c) => String(c.charCodeAt(0) - 0x17e0))
                .replace(/\s+/g, '')
                .trim()
                .toLowerCase();

            const isSemanticTeacherDuplicate = (existingRow, incomingRec) => {
              if (!existingRow || !incomingRec) return false;
              if (ft === 'application') {
                const n1 = normTName(existingRow.nameKh);
                const n2 = normTName(incomingRec.nameKh);
                if (!n1 || !n2 || n1 !== n2) return false;
                const d1 = normTVal(existingRow.dob);
                const d2 = normTVal(incomingRec.dob);
                const p1 = normTDigits(existingRow.phone);
                const p2 = normTDigits(incomingRec.phone);
                const id1 = normTVal(existingRow.idCardNo);
                const id2 = normTVal(incomingRec.idCardNo);
                if (id1 && id2 && id1 === id2) return true;
                if (d1 && d2 && d1 === d2) return true;
                if (p1 && p2 && p1 === p2) return true;
                if ((!d1 || !d2) && (!p1 || !p2)) return true;
                return false;
              }
              if (ft === 'certificate') {
                const n1 = normTName(existingRow.teacherName);
                const n2 = normTName(incomingRec.teacherName);
                if (!n1 || !n2 || n1 !== n2) return false;
                const s1 = normTVal(existingRow.solarDate);
                const s2 = normTVal(incomingRec.solarDate);
                if (s1 && s2 && s1 === s2) return true;
                return !s1 && !s2 && normTVal(existingRow.position) === normTVal(incomingRec.position);
              }
              if (ft === 'leave') {
                const n1 = normTName(existingRow.teacherName);
                const n2 = normTName(incomingRec.teacherName);
                if (!n1 || !n2 || n1 !== n2) return false;
                const f1 = normTVal(existingRow.fromDate);
                const f2 = normTVal(incomingRec.fromDate);
                const c1 = normTVal(existingRow.daysCount);
                const c2 = normTVal(incomingRec.daysCount);
                return Boolean(f1 && f2 && f1 === f2 && (!c1 || !c2 || c1 === c2));
              }
              return false;
            };

            const mergePreservingAdminFields = (cur, incomingRec, subId, incomingUpdated) => ({
              ...cur,
              ...incomingRec,
              id: cur.id,
              onlineSubmissionId: subId,
              mergedOnlineSubIds: Array.from(
                new Set([
                  ...(Array.isArray(cur?.mergedOnlineSubIds) ? cur.mergedOnlineSubIds : []),
                  cur?.onlineSubmissionId,
                  subId
                ].filter(Boolean))
              ),
              submittedVia: 'online',
              onlineUpdatedAt: incomingUpdated,
              ...(cur.docNoLine ? { docNoLine: cur.docNoLine } : {}),
              ...(cur.approvedDaysText ? { approvedDaysText: cur.approvedDaysText } : {}),
              ...(cur.directorLunarDate ? { directorLunarDate: cur.directorLunarDate } : {}),
              ...(cur.directorSolarDate ? { directorSolarDate: cur.directorSolarDate } : {})
            });

            const freshRecords = [];
            let listUpdatedInPlace = false;
            groupItems.forEach((item) => {
              const subId = item.submissionId;
              if (!subId || dismissed.has(subId)) return;
              const incomingUpdated = String(item.updatedAt || item.record?.updatedAt || item.submittedAt || '');
              if (existingSubIndex.has(subId)) {
                const hitIdx = existingSubIndex.get(subId);
                if (hitIdx >= 0) {
                  const cur = currentList[hitIdx];
                  const prevUpdated = String(cur?.onlineUpdatedAt || cur?.updatedAt || cur?.submittedAt || '');
                  if (incomingUpdated && incomingUpdated > prevUpdated) {
                    currentList[hitIdx] = mergePreservingAdminFields(cur, item.record, subId, incomingUpdated);
                    listUpdatedInPlace = true;
                  }
                }
                return;
              }
              if (item.record?.id && existingRecIds.has(item.record.id)) return;

              // Semantic duplicate guard: merge re-submitted same-person teacher forms in-place (ZERO duplicate rows!)
              const curDupIdx = currentList.findIndex((r) => isSemanticTeacherDuplicate(r, item.record));
              if (curDupIdx >= 0) {
                const cur = currentList[curDupIdx];
                const prevUpdated = String(cur?.onlineUpdatedAt || cur?.updatedAt || cur?.submittedAt || '');
                if (!prevUpdated || !incomingUpdated || incomingUpdated >= prevUpdated) {
                  currentList[curDupIdx] = mergePreservingAdminFields(cur, item.record, subId, incomingUpdated);
                  existingSubIndex.set(subId, curDupIdx);
                  listUpdatedInPlace = true;
                }
                return;
              }

              const batchDupIdx = freshRecords.findIndex((r) => isSemanticTeacherDuplicate(r, item.record));
              if (batchDupIdx >= 0) {
                const cur = freshRecords[batchDupIdx];
                const prevUpdated = String(cur?.onlineUpdatedAt || cur?.updatedAt || cur?.submittedAt || '');
                if (!prevUpdated || !incomingUpdated || incomingUpdated >= prevUpdated) {
                  freshRecords[batchDupIdx] = mergePreservingAdminFields(cur, item.record, subId, incomingUpdated);
                }
                existingSubIndex.set(subId, -1);
                return;
              }

              existingSubIndex.set(subId, -1);
              freshRecords.push({
                ...item.record,
                onlineSubmissionId: subId,
                submittedVia: 'online',
                onlineUpdatedAt: incomingUpdated
              });
            });

            if (freshRecords.length > 0 || listUpdatedInPlace) {
              bucketChanged = true;
              nextBucket[listKey] = [...freshRecords, ...currentList];
            }
          });

          if (bucketChanged) {
            changed = true;
            nextAdminReports[reportKey] = nextBucket;
          }
        });

        if (!changed) return prev;
        return {
          ...prev,
          adminReports: nextAdminReports,
          meta: canPersistCloud
            ? { ...(prev.meta || {}), updatedAt: new Date().toISOString() }
            : prev.meta
        };
      });

      if (previewLatest && typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('teacher-online-auto-imported', {
            detail: {
              formType: previewLatest.formType,
              count: previewImportedCount,
              latestId: previewLatest.id,
              latestName: previewLatest.nameKh,
              year: previewLatest.year
            }
          })
        );
      }
    };

    const syncOnlineTeacherSubmissionsNow = () => {
      if (!isMounted) return;
      fetchOnlineTeacherSubmissions().then((items) => {
        if (isMounted && items.length > 0) {
          mergeOnlineTeacherSubmissions(items);
        }
      });
    };

    // Auto-import Online Student Enrollments (`/enroll/YYYY`) — both សិស្សថ្មី (pending_test, no ID yet) & សិស្សចាស់ (keeps original ID, zero duplicate)
    const mergeOnlineStudentEnrollments = (rawList) => {
      // CRITICAL GUARD: never run online auto-import before initial Cloud hydration finishes
      // (prevents stale localStorage from getting a newer `updatedAt` and overwriting deleted students on Cloud!)
      if (!isHydratedRef.current) return;
      const list = Array.isArray(rawList) ? rawList.filter((x) => x && !x.deleted && x.record?.name) : [];
      if (list.length === 0) return;

      const byYear = new Map();
      list.forEach((item) => {
        const y = String(item.year || '2026').replace(/[^0-9]/g, '') || '2026';
        if (!byYear.has(y)) byYear.set(y, []);
        byYear.get(y).push(item);
      });

      const canPersistCloud = permRef.current?.role !== 'user';
      const snapReports = appStateRef.current?.adminReports || {};
      let previewCount = 0;
      let previewLatest = null;

      byYear.forEach((items, yearStr) => {
        const reportKey = getStudentProfilesReportKeyForYear(yearStr);
        const existing = snapReports[reportKey] || null;
        const dismissed = new Set(Array.isArray(existing?.dismissedEnrollIds) ? existing.dismissedEnrollIds : []);
        const seenSubUpdated = new Map();
        ['k', 'g1', 'g2', 'g3'].forEach((bKey) => {
          (existing?.[bKey] || []).forEach((r) => {
            const stamp = String(r?.onlineUpdatedAt || r?.updatedAt || r?.submittedAt || '');
            if (r?.onlineSubmissionId) seenSubUpdated.set(r.onlineSubmissionId, stamp);
            if (r?.lastReturningSubId) seenSubUpdated.set(r.lastReturningSubId, stamp);
            if (Array.isArray(r?.mergedOnlineSubIds)) {
              r.mergedOnlineSubIds.forEach((msid) => {
                if (msid) seenSubUpdated.set(msid, stamp);
              });
            }
          });
        });

        items.forEach((item) => {
          const sid = item.submissionId;
          if (!sid || dismissed.has(sid)) return;
          const incomingStamp = String(item.updatedAt || item.record?.updatedAt || item.submittedAt || '');
          if (seenSubUpdated.has(sid)) {
            const prevStamp = seenSubUpdated.get(sid) || '';
            if (!incomingStamp || incomingStamp <= prevStamp) return;
          }
          seenSubUpdated.set(sid, incomingStamp);
          previewCount += 1;
          if (!previewLatest) {
            previewLatest = {
              year: yearStr,
              enrollmentType: item.enrollmentType === 'returning' ? 'returning' : 'new',
              gradeKey: item.targetGradeKey || 'k',
              name: item.record.name,
              studentId: item.record.studentId || ''
            };
          }
        });
      });

      if (previewCount === 0) return;

      if (canPersistCloud && isHydratedRef.current) {
        localEditVersionRef.current += 1;
      }

      setAppState((prev) => {
        let changed = false;
        const nextReports = { ...(prev.adminReports || {}) };
        const nextMaster = [...(prev.studentMaster || [])];
        let masterChanged = false;

        byYear.forEach((items, yearStr) => {
          const reportKey = getStudentProfilesReportKeyForYear(yearStr);
          const existing = nextReports[reportKey];
          const baseBuckets =
            existing && existing.studentProfilesV1
              ? {
                  k: [...(existing.k || [])],
                  g1: [...(existing.g1 || [])],
                  g2: [...(existing.g2 || [])],
                  g3: [...(existing.g3 || [])]
                }
              : yearStr === '2026'
                ? {
                    k: [...(INITIAL_STUDENT_PROFILES_2026.k || [])],
                    g1: [...(INITIAL_STUDENT_PROFILES_2026.g1 || [])],
                    g2: [...(INITIAL_STUDENT_PROFILES_2026.g2 || [])],
                    g3: [...(INITIAL_STUDENT_PROFILES_2026.g3 || [])]
                  }
                : { k: [], g1: [], g2: [], g3: [] };

          const dismissed = new Set(Array.isArray(existing?.dismissedEnrollIds) ? existing.dismissedEnrollIds : []);
          const seenSubUpdated = new Map();
          ['k', 'g1', 'g2', 'g3'].forEach((bKey) => {
            (baseBuckets[bKey] || []).forEach((r) => {
              const stamp = String(r?.onlineUpdatedAt || r?.updatedAt || r?.submittedAt || '');
              if (r?.onlineSubmissionId) seenSubUpdated.set(r.onlineSubmissionId, stamp);
              if (r?.lastReturningSubId) seenSubUpdated.set(r.lastReturningSubId, stamp);
              if (Array.isArray(r?.mergedOnlineSubIds)) {
                r.mergedOnlineSubIds.forEach((msid) => {
                  if (msid) seenSubUpdated.set(msid, stamp);
                });
              }
            });
          });

          const schoolAdminKey = `school-classroom-admin-${yearStr}`;
          const existingSchoolRec = nextReports[schoolAdminKey];
          const baseSchoolStats = existingSchoolRec?.stats || INITIAL_PRIMARY_STATS_2026;
          const baseSchoolStudents = baseSchoolStats?.students || INITIAL_PRIMARY_STATS_2026.students;
          const schoolBuckets = {
            k: [...(baseSchoolStudents?.k || [])],
            g1: [...(baseSchoolStudents?.g1 || [])],
            g2: [...(baseSchoolStudents?.g2 || [])],
            g3: [...(baseSchoolStudents?.g3 || [])]
          };
          let yearChanged = false;
          let schoolChanged = false;

          items.forEach((item, idx) => {
            const sid = item.submissionId;
            if (!sid || dismissed.has(sid)) return;
            const rec = item.record || {};
            const cleanName = String(rec.name || '').trim();
            if (!cleanName) return;

            const incomingStamp = String(item.updatedAt || rec.updatedAt || item.submittedAt || '');
            const extractMonasticPatch = (r, prevRow = {}) => ({
              nameLatin: r.nameLatin || prevRow.nameLatin || '',
              monkRank: r.monkRank || prevRow.monkRank || '',
              vassa: r.vassa || prevRow.vassa || '',
              templeName: r.templeName || prevRow.templeName || '',
              templeVillage: r.templeVillage || prevRow.templeVillage || '',
              templeCommune: r.templeCommune || prevRow.templeCommune || '',
              templeDistrict: r.templeDistrict || prevRow.templeDistrict || '',
              templeProvince: r.templeProvince || prevRow.templeProvince || '',
              monkDocType: r.monkDocType || prevRow.monkDocType || '',
              monkDocNo: r.monkDocNo || prevRow.monkDocNo || '',
              studentRole: r.studentRole || prevRow.studentRole || '',
              studyPlace: r.studyPlace || prevRow.studyPlace || '',
              studyYear: r.studyYear || prevRow.studyYear || '',
              enrollPlace: r.enrollPlace || prevRow.enrollPlace || '',
              enrollLunarDate: r.enrollLunarDate || prevRow.enrollLunarDate || '',
              enrollSolarDate: r.enrollSolarDate || prevRow.enrollSolarDate || '',
              submittedByDeviceId: r.submittedByDeviceId || prevRow.submittedByDeviceId || ''
            });

            if (seenSubUpdated.has(sid)) {
              const prevStamp = seenSubUpdated.get(sid) || '';
              if (incomingStamp && incomingStamp > prevStamp) {
                // Applicant edited & re-submitted the SAME submission -> update in-place, NEVER overwrite admin payment flag!
                for (const bKey of ['k', 'g1', 'g2', 'g3']) {
                  const hitIdx = baseBuckets[bKey].findIndex(
                    (r) =>
                      r?.lastReturningSubId === sid ||
                      r?.onlineSubmissionId === sid ||
                      (Array.isArray(r?.mergedOnlineSubIds) && r.mergedOnlineSubIds.includes(sid))
                  );
                  if (hitIdx >= 0) {
                    const cur = baseBuckets[bKey][hitIdx];
                    const nextGKey = ['k', 'g1', 'g2', 'g3'].includes(item.targetGradeKey) ? item.targetGradeKey : bKey;
                    const updatedCur = {
                      ...cur,
                      ...extractMonasticPatch(rec, cur),
                      name: cleanName || cur.name,
                      gender: rec.gender || cur.gender || 'បព្វជិត',
                      dob: rec.dob || cur.dob || '',
                      age: rec.age || cur.age || '',
                      village: rec.village ?? cur.village ?? '',
                      commune: rec.commune ?? cur.commune ?? '',
                      district: rec.district ?? cur.district ?? '',
                      province: rec.province ?? cur.province ?? '',
                      guardianType: rec.guardianType || cur.guardianType || 'parents',
                      fatherName: rec.fatherName ?? cur.fatherName ?? '',
                      motherName: rec.motherName ?? cur.motherName ?? '',
                      abbotName: rec.abbotName ?? cur.abbotName ?? '',
                      guardianVillage: rec.guardianVillage ?? cur.guardianVillage ?? '',
                      guardianCommune: rec.guardianCommune ?? cur.guardianCommune ?? '',
                      guardianDistrict: rec.guardianDistrict ?? cur.guardianDistrict ?? '',
                      guardianProvince: rec.guardianProvince ?? cur.guardianProvince ?? '',
                      guardianPhone: rec.guardianPhone ?? cur.guardianPhone ?? '',
                      guardianPhoneOwner:
                        rec.guardianPhoneOwner === 'abbot' || rec.guardianPhoneOwner === 'parents'
                          ? rec.guardianPhoneOwner
                          : cur.guardianPhoneOwner || 'parents',
                      secondaryPhone: rec.secondaryPhone ?? cur.secondaryPhone ?? '',
                      secondaryPhoneOwner:
                        rec.secondaryPhoneOwner === 'abbot' || rec.secondaryPhoneOwner === 'parents'
                          ? rec.secondaryPhoneOwner
                          : cur.secondaryPhoneOwner || 'abbot',
                      thirdPhone: rec.thirdPhone ?? cur.thirdPhone ?? '',
                      thirdPhoneOwner:
                        rec.thirdPhoneOwner === 'abbot' || rec.thirdPhoneOwner === 'parents'
                          ? rec.thirdPhoneOwner
                          : cur.thirdPhoneOwner || 'abbot',
                      photoUrl: rec.photoUrl || cur.photoUrl || '',
                      enrollFormPhotoUrl:
                        typeof rec.enrollFormPhotoUrl === 'string' && rec.enrollFormPhotoUrl.trim()
                          ? rec.enrollFormPhotoUrl
                          : cur.enrollFormPhotoUrl || '',
                      birthCertPhotoUrl:
                        typeof rec.birthCertPhotoUrl === 'string' && rec.birthCertPhotoUrl.trim()
                          ? rec.birthCertPhotoUrl
                          : cur.birthCertPhotoUrl || '',
                      enrollFeePaid: Boolean(cur.enrollFeePaid),
                      enrollFeeAmount: cur.enrollFeeAmount || 0,
                      enrollFeePaidAt: cur.enrollFeePaidAt || '',
                      mergedOnlineSubIds: Array.from(
                        new Set([
                          ...(Array.isArray(cur?.mergedOnlineSubIds) ? cur.mergedOnlineSubIds : []),
                          cur?.onlineSubmissionId,
                          cur?.lastReturningSubId,
                          sid
                        ].filter(Boolean))
                      ),
                      onlineUpdatedAt: incomingStamp,
                      removedFromActive: Boolean(cur.removedFromActive)
                    };
                    if (nextGKey !== bKey) {
                      baseBuckets[bKey].splice(hitIdx, 1);
                      baseBuckets[nextGKey].unshift(updatedCur);
                    } else {
                      baseBuckets[bKey][hitIdx] = updatedCur;
                    }
                    seenSubUpdated.set(sid, incomingStamp);
                    yearChanged = true;
                    break;
                  }
                }
                return;
              }
              // Backfill newly added fields (e.g. thirdPhone / abbotName) if an older app client already imported this sid
              if (rec.thirdPhone || rec.abbotName) {
                for (const bKey of ['k', 'g1', 'g2', 'g3']) {
                  const hitIdx = baseBuckets[bKey].findIndex(
                    (r) =>
                      r?.lastReturningSubId === sid ||
                      r?.onlineSubmissionId === sid ||
                      (Array.isArray(r?.mergedOnlineSubIds) && r.mergedOnlineSubIds.includes(sid))
                  );
                  if (hitIdx >= 0) {
                    const cur = baseBuckets[bKey][hitIdx];
                    const needThird = Boolean(rec.thirdPhone && !cur.thirdPhone);
                    const needAbbot = Boolean(rec.abbotName && !cur.abbotName);
                    if (needThird || needAbbot) {
                      baseBuckets[bKey][hitIdx] = {
                        ...cur,
                        ...(needAbbot ? { abbotName: rec.abbotName } : {}),
                        ...(needThird
                          ? {
                              thirdPhone: rec.thirdPhone,
                              thirdPhoneOwner:
                                rec.thirdPhoneOwner === 'parents' ? 'parents' : 'abbot'
                            }
                          : {})
                      };
                      yearChanged = true;
                    }
                    break;
                  }
                }
              }
              return;
            }
            seenSubUpdated.set(sid, incomingStamp);

            const gKey = ['k', 'g1', 'g2', 'g3'].includes(item.targetGradeKey) ? item.targetGradeKey : 'k';
            const targetMasterGrade = profileKeyToMasterGrade(gKey);
            const nameKey = normalizeStudentNameKey(cleanName);
            const recStudentId = String(rec.studentId || '').trim();

            // Check if student already exists across any of the 4 grade buckets (by studentId or name)
            let existingHit = null;
            for (const bKey of ['k', 'g1', 'g2', 'g3']) {
              const hitIdx = baseBuckets[bKey].findIndex(
                (r) =>
                  (recStudentId && String(r?.studentId || '').trim() === recStudentId) ||
                  normalizeStudentNameKey(r?.name) === nameKey
              );
              if (hitIdx >= 0) {
                existingHit = { bKey, idx: hitIdx, row: baseBuckets[bKey][hitIdx] };
                break;
              }
            }

            if (item.enrollmentType === 'returning' && existingHit) {
              // Returning student: preserve original studentId & profile, update phone & mark re-enrolled (ZERO duplicate!)
              const updatedRow = {
                ...existingHit.row,
                ...extractMonasticPatch(rec, existingHit.row),
                status: 'ចាស់',
                gender: rec.gender || existingHit.row.gender || 'បព្វជិត',
                dob: rec.dob || existingHit.row.dob || '',
                age: rec.age || existingHit.row.age || '',
                village: rec.village || existingHit.row.village || '',
                commune: rec.commune || existingHit.row.commune || '',
                district: rec.district || existingHit.row.district || '',
                province: rec.province || existingHit.row.province || '',
                studentId: existingHit.row.studentId || recStudentId,
                guardianType: rec.guardianType || existingHit.row.guardianType || 'parents',
                fatherName: rec.fatherName || existingHit.row.fatherName || '',
                motherName: rec.motherName || existingHit.row.motherName || '',
                abbotName: rec.abbotName || existingHit.row.abbotName || '',
                guardianVillage: rec.guardianVillage || existingHit.row.guardianVillage || '',
                guardianCommune: rec.guardianCommune || existingHit.row.guardianCommune || '',
                guardianDistrict: rec.guardianDistrict || existingHit.row.guardianDistrict || '',
                guardianProvince: rec.guardianProvince || existingHit.row.guardianProvince || '',
                guardianPhone: rec.guardianPhone || existingHit.row.guardianPhone || '',
                guardianPhoneOwner:
                  rec.guardianPhoneOwner === 'abbot' || rec.guardianPhoneOwner === 'parents'
                    ? rec.guardianPhoneOwner
                    : existingHit.row.guardianPhoneOwner || 'parents',
                secondaryPhone: rec.secondaryPhone || existingHit.row.secondaryPhone || '',
                secondaryPhoneOwner:
                  rec.secondaryPhoneOwner === 'abbot' || rec.secondaryPhoneOwner === 'parents'
                    ? rec.secondaryPhoneOwner
                    : existingHit.row.secondaryPhoneOwner || 'abbot',
                thirdPhone: rec.thirdPhone || existingHit.row.thirdPhone || '',
                thirdPhoneOwner:
                  rec.thirdPhoneOwner === 'abbot' || rec.thirdPhoneOwner === 'parents'
                    ? rec.thirdPhoneOwner
                    : existingHit.row.thirdPhoneOwner || 'abbot',
                photoUrl: rec.photoUrl || existingHit.row.photoUrl || '',
                enrollFormPhotoUrl: rec.enrollFormPhotoUrl || existingHit.row.enrollFormPhotoUrl || '',
                birthCertPhotoUrl: rec.birthCertPhotoUrl || existingHit.row.birthCertPhotoUrl || '',
                reEnrolledOnlineYear: yearStr,
                lastReturningSubId: sid,
                mergedOnlineSubIds: Array.from(
                  new Set([
                    ...(Array.isArray(existingHit.row?.mergedOnlineSubIds) ? existingHit.row.mergedOnlineSubIds : []),
                    existingHit.row?.onlineSubmissionId,
                    existingHit.row?.lastReturningSubId,
                    sid
                  ].filter(Boolean))
                ),
                onlineUpdatedAt: incomingStamp,
                removedFromActive: Boolean(existingHit.row?.removedFromActive)
              };
              baseBuckets[existingHit.bKey][existingHit.idx] = updatedRow;
              yearChanged = true;

              const mIdx = nextMaster.findIndex((s) => normalizeStudentNameKey(s.name) === nameKey);
              if (mIdx >= 0) {
                nextMaster[mIdx] = {
                  ...nextMaster[mIdx],
                  studentId: updatedRow.studentId || nextMaster[mIdx].studentId || '',
                  guardianPhone: updatedRow.guardianPhone || nextMaster[mIdx].guardianPhone || '',
                  photoUrl: updatedRow.photoUrl || nextMaster[mIdx].photoUrl || ''
                };
                masterChanged = true;
              }
              return;
            }

            // New student (or returning student enrolling into a fresh next year bucket):
            if (existingHit) {
              // Avoid duplicate name in same year — update existing row cleanly
              baseBuckets[existingHit.bKey][existingHit.idx] = {
                ...existingHit.row,
                ...extractMonasticPatch(rec, existingHit.row),
                guardianType: rec.guardianType || existingHit.row.guardianType || 'parents',
                fatherName: rec.fatherName || existingHit.row.fatherName || '',
                motherName: rec.motherName || existingHit.row.motherName || '',
                abbotName: rec.abbotName || existingHit.row.abbotName || '',
                guardianVillage: rec.guardianVillage || existingHit.row.guardianVillage || '',
                guardianCommune: rec.guardianCommune || existingHit.row.guardianCommune || '',
                guardianDistrict: rec.guardianDistrict || existingHit.row.guardianDistrict || '',
                guardianProvince: rec.guardianProvince || existingHit.row.guardianProvince || '',
                guardianPhone: rec.guardianPhone || existingHit.row.guardianPhone || '',
                guardianPhoneOwner:
                  rec.guardianPhoneOwner === 'abbot' || rec.guardianPhoneOwner === 'parents'
                    ? rec.guardianPhoneOwner
                    : existingHit.row.guardianPhoneOwner || 'parents',
                secondaryPhone: rec.secondaryPhone || existingHit.row.secondaryPhone || '',
                secondaryPhoneOwner:
                  rec.secondaryPhoneOwner === 'abbot' || rec.secondaryPhoneOwner === 'parents'
                    ? rec.secondaryPhoneOwner
                    : existingHit.row.secondaryPhoneOwner || 'abbot',
                thirdPhone: rec.thirdPhone || existingHit.row.thirdPhone || '',
                thirdPhoneOwner:
                  rec.thirdPhoneOwner === 'abbot' || rec.thirdPhoneOwner === 'parents'
                    ? rec.thirdPhoneOwner
                    : existingHit.row.thirdPhoneOwner || 'abbot',
                photoUrl: rec.photoUrl || existingHit.row.photoUrl || '',
                enrollFormPhotoUrl: rec.enrollFormPhotoUrl || existingHit.row.enrollFormPhotoUrl || '',
                birthCertPhotoUrl: rec.birthCertPhotoUrl || existingHit.row.birthCertPhotoUrl || '',
                onlineSubmissionId: existingHit.row.onlineSubmissionId || sid,
                mergedOnlineSubIds: Array.from(
                  new Set([
                    ...(Array.isArray(existingHit.row?.mergedOnlineSubIds) ? existingHit.row.mergedOnlineSubIds : []),
                    existingHit.row?.onlineSubmissionId,
                    existingHit.row?.lastReturningSubId,
                    sid
                  ].filter(Boolean))
                ),
                onlineUpdatedAt: incomingStamp,
                removedFromActive: Boolean(existingHit.row?.removedFromActive)
              };
              yearChanged = true;
              return;
            }

            const newProfile = {
              id: rec.id || `prof-${gKey}-online-${Date.now()}-${idx}`,
              onlineSubmissionId: sid,
              submittedVia: 'online',
              submittedAt: rec.submittedAt || item.submittedAt || new Date().toISOString(),
              onlineUpdatedAt: incomingStamp,
              ...extractMonasticPatch(rec, {}),
              name: cleanName,
              gender: rec.gender || 'បព្វជិត',
              status: item.enrollmentType === 'returning' ? 'ចាស់' : 'ថ្មី',
              dob: rec.dob || '',
              age: rec.age || '',
              village: rec.village || '',
              commune: rec.commune || '',
              district: rec.district || '',
              province: rec.province || '',
              studentId: item.enrollmentType === 'returning' ? recStudentId : '',
              guardianType: rec.guardianType === 'abbot' ? 'abbot' : 'parents',
              fatherName: rec.fatherName || '',
              motherName: rec.motherName || '',
              abbotName: rec.abbotName || '',
              guardianVillage: rec.guardianVillage || '',
              guardianCommune: rec.guardianCommune || '',
              guardianDistrict: rec.guardianDistrict || '',
              guardianProvince: rec.guardianProvince || '',
              guardianPhone: rec.guardianPhone || '',
              guardianPhoneOwner:
                rec.guardianPhoneOwner === 'abbot' || rec.guardianPhoneOwner === 'parents'
                  ? rec.guardianPhoneOwner
                  : rec.guardianType === 'abbot'
                    ? 'abbot'
                    : 'parents',
              secondaryPhone: rec.secondaryPhone || '',
              secondaryPhoneOwner:
                rec.secondaryPhoneOwner === 'abbot' || rec.secondaryPhoneOwner === 'parents'
                  ? rec.secondaryPhoneOwner
                  : rec.guardianPhoneOwner === 'abbot' || (!rec.guardianPhoneOwner && rec.guardianType === 'abbot')
                    ? 'parents'
                    : 'abbot',
              thirdPhone: rec.thirdPhone || '',
              thirdPhoneOwner:
                rec.thirdPhoneOwner === 'abbot' || rec.thirdPhoneOwner === 'parents' ? rec.thirdPhoneOwner : 'abbot',
              photoUrl: rec.photoUrl || '',
              enrollFormPhotoUrl: rec.enrollFormPhotoUrl || '',
              birthCertPhotoUrl: rec.birthCertPhotoUrl || '',
              ...(item.enrollmentType === 'returning' ? { reEnrolledOnlineYear: yearStr, lastReturningSubId: sid } : {}),
              removedFromActive: false
            };
            baseBuckets[gKey].unshift(newProfile);
            yearChanged = true;

            // Add to active studentMaster as `pending_test` so admin can confirm placement test & auto-issue ID!
            const mIdx = nextMaster.findIndex((s) => normalizeStudentNameKey(s.name) === nameKey);
            if (mIdx < 0) {
              nextMaster.push({
                id: `std-online-${Date.now()}-${idx}`,
                name: cleanName,
                grade: targetMasterGrade,
                gender: newProfile.gender === 'បព្វជិត' ? 'សមណសិស្ស' : newProfile.gender,
                monkStatus: newProfile.gender === 'បព្វជិត' ? 'សាមណេរ' : newProfile.gender,
                studentId: newProfile.studentId || '',
                dob: newProfile.dob,
                age: newProfile.age,
                commune: newProfile.commune,
                district: newProfile.district,
                province: newProfile.province,
                guardianPhone: newProfile.guardianPhone,
                photoUrl: newProfile.photoUrl || '',
                onlineSubmissionId: sid,
                placementStatus: item.enrollmentType === 'returning' ? undefined : 'pending_test',
                placementDecision: item.enrollmentType === 'returning' ? 'returning' : 'new'
              });
              masterChanged = true;
            }

            // Sync into រដ្ឋបាលសាលា (សមណសិស្ស ៤ ថ្នាក់)
            const hasInSchool = ['k', 'g1', 'g2', 'g3'].some((bk) =>
              schoolBuckets[bk].some((sr) => normalizeStudentNameKey(sr.name) === nameKey)
            );
            if (!hasInSchool) {
              schoolBuckets[gKey].push({
                id: `st-${gKey}-online-${Date.now()}-${idx}`,
                name: cleanName,
                gender: newProfile.gender,
                dob: newProfile.dob,
                age: newProfile.age,
                commune: newProfile.commune,
                district: newProfile.district,
                province: newProfile.province,
                note: '',
                removedFromActive: false
              });
              schoolChanged = true;
            }
          });

          if (yearChanged) {
            changed = true;
            nextReports[reportKey] = {
              ...(existing || {}),
              id: `admin-${reportKey}`,
              studentProfilesV1: true,
              seededStudentIds2026: existing?.seededStudentIds2026 ?? true,
              ...baseBuckets
            };
            publishReturningStudentDirectory(yearStr, baseBuckets).catch(() => {});
          }
          if (schoolChanged) {
            nextReports[schoolAdminKey] = {
              ...(existingSchoolRec || {}),
              id: `admin-${schoolAdminKey}`,
              schoolAdminV1: true,
              stats: {
                ...baseSchoolStats,
                students: schoolBuckets
              }
            };
          }
        });

        if (!changed && !masterChanged) return prev;
        return {
          ...prev,
          ...(masterChanged ? { studentMaster: nextMaster } : {}),
          adminReports: nextReports,
          meta: canPersistCloud
            ? { ...(prev.meta || {}), updatedAt: new Date().toISOString() }
            : prev.meta
        };
      });

      if (previewLatest && typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('student-online-enroll-imported', {
            detail: { count: previewCount, ...previewLatest }
          })
        );
      }
    };

    const syncOnlineStudentEnrollmentsNow = () => {
      if (!isMounted) return;
      fetchOnlineStudentEnrollments().then((items) => {
        if (isMounted && items.length > 0) {
          mergeOnlineStudentEnrollments(items);
        }
      });
    };

    // Run after initial cloud hydration (plus a safety follow-up for slow mobile networks)
    const initialIntakeTimer = setTimeout(() => {
      syncOnlineTeacherSubmissionsNow();
      syncOnlineStudentEnrollmentsNow();
    }, 1100);
    const lateIntakeTimer = setTimeout(() => {
      syncOnlineTeacherSubmissionsNow();
      syncOnlineStudentEnrollmentsNow();
    }, 3200);
    const unsubscribeTeacherIntake = subscribeToOnlineTeacherSubmissions((item) => {
      if (isMounted && item) {
        mergeOnlineTeacherSubmissions([item]);
      }
    });
    const unsubscribeStudentEnroll = subscribeToOnlineStudentEnrollments((item) => {
      if (isMounted && item) {
        mergeOnlineStudentEnrollments([item]);
      }
    });
    const handleTeacherIntakeRefreshReq = () => syncOnlineTeacherSubmissionsNow();
    const handleStudentEnrollRefreshReq = () => syncOnlineStudentEnrollmentsNow();
    const handleIntakeVisibilityRefresh = () => {
      if (document.visibilityState === 'visible') {
        syncOnlineTeacherSubmissionsNow();
        syncOnlineStudentEnrollmentsNow();
      }
    };
    window.addEventListener('teacher-online-refresh-request', handleTeacherIntakeRefreshReq);
    window.addEventListener('student-online-enroll-refresh', handleStudentEnrollRefreshReq);
    document.addEventListener('visibilitychange', handleIntakeVisibilityRefresh);

    return () => {
      isMounted = false;
      clearTimeout(trainingFetchTimer);
      clearTimeout(initialIntakeTimer);
      clearTimeout(lateIntakeTimer);
      window.removeEventListener('teacher-online-refresh-request', handleTeacherIntakeRefreshReq);
      window.removeEventListener('student-online-enroll-refresh', handleStudentEnrollRefreshReq);
      document.removeEventListener('visibilitychange', handleIntakeVisibilityRefresh);
      unsubscribe();
      unsubscribeTraining();
      unsubscribeTeacherIntake();
      unsubscribeStudentEnroll();
    };
  }, []);

  // 2. Auto-save locally and debounce sync to Cloud (Versioned Anti-Echo & Anti-Cancel Guard)
  useEffect(() => {
    appStateRef.current = appState;

    // Cross-tab storage adoption: skip redundant local write & cloud echo
    if (skipNextLocalSaveRef.current) {
      skipNextLocalSaveRef.current = false;
      return;
    }

    // 1. Always persist locally
    saveAppState(appState);

    // GUARD 1: If not yet hydrated from cloud, DO NOT sync to cloud (prevents stale localStorage stomping)
    if (!isHydratedRef.current) {
      return;
    }

    // GUARD 2: Only sync when genuine local edits exist beyond the last synced version
    const targetVersion = localEditVersionRef.current;
    if (targetVersion <= syncedVersionRef.current) {
      return;
    }

    // 2. Genuine user edit on this device: sync immediately (120ms) for deletions/roster/report edits, or 1200ms debounce for typing
    const delayMs = urgentCloudSyncRef.current ? 120 : 1200;
    urgentCloudSyncRef.current = false;

    const timer = setTimeout(() => {
      setCloudStatus('syncing');
      const fullPool = getGeminiKeyPool();
      const latest = appStateRef.current;
      const stateToSync = {
        ...latest,
        meta: {
          ...latest.meta,
          geminiKey: apiKey || fullPool[0] || latest.meta?.geminiKey || '',
          geminiKeys: fullPool.length > 0 ? fullPool.join(',') : (latest.meta?.geminiKeys || '')
        }
      };
      syncAppStateToCloud(stateToSync).then(ok => {
        if (ok && syncedVersionRef.current < targetVersion) {
          syncedVersionRef.current = targetVersion;
        }
        setCloudStatus(ok ? 'connected' : 'error');
      });
    }, delayMs);

    return () => clearTimeout(timer);
  }, [appState, apiKey]);

  // 2b. Flush pending edits immediately on tab close/reload/background + live cross-tab sync within the same browser
  useEffect(() => {
    const flushPendingCloudSync = () => {
      if (!isHydratedRef.current) return;
      const targetVersion = localEditVersionRef.current;
      if (targetVersion <= syncedVersionRef.current) return;
      const latest = appStateRef.current;
      if (!latest) return;
      saveAppState(latest);
      const fullPool = getGeminiKeyPool();
      const latestKey = apiKeyRef.current;
      const stateToSync = {
        ...latest,
        meta: {
          ...latest.meta,
          geminiKey: latestKey || fullPool[0] || latest.meta?.geminiKey || '',
          geminiKeys: fullPool.length > 0 ? fullPool.join(',') : (latest.meta?.geminiKeys || '')
        }
      };
      syncAppStateToCloud(stateToSync).then(ok => {
        if (ok && syncedVersionRef.current < targetVersion) {
          syncedVersionRef.current = targetVersion;
        }
      }).catch(() => {});
    };

    const handlePageHide = () => flushPendingCloudSync();
    const handleVisibilityHidden = () => {
      if (document.visibilityState === 'hidden') {
        flushPendingCloudSync();
      }
    };

    const handleCrossTabStorage = (event) => {
      if (!event || event.key !== 'ann_klee_app_state_v1' || !event.newValue) return;
      let incoming = null;
      try {
        incoming = JSON.parse(event.newValue);
      } catch {
        return;
      }
      if (!incoming || !incoming.leaves || !incoming.finance) return;
      const incomingUpdatedMs = incoming.meta?.updatedAt ? new Date(incoming.meta.updatedAt).getTime() : 0;
      if (!incomingUpdatedMs) return;

      setAppState(prev => {
        const prevUpdatedMs = prev.meta?.updatedAt ? new Date(prev.meta.updatedAt).getTime() : 0;
        if (prevUpdatedMs > 0 && incomingUpdatedMs <= prevUpdatedMs) {
          return prev;
        }
        skipNextLocalSaveRef.current = true;
        const mergedIdCards = { ...INITIAL_ID_CARD_DATA, ...(incoming.idCards || {}) };
        const mergedAdminReports = sanitizeAdminReportsState({
          ...INITIAL_ADMIN_REPORTS,
          ...(incoming.adminReports || {})
        });
        const normalizedLeaves = sanitizeLeaveState(incoming.leaves);
        const syncedFinance = recomputeLinkedFinance(
          incoming.finance,
          normalizedLeaves,
          mergedIdCards,
          [],
          mergedAdminReports
        );
        return {
          ...prev,
          ...incoming,
          leaves: normalizedLeaves,
          finance: syncedFinance,
          idCards: mergedIdCards,
          adminReports: mergedAdminReports,
          meta: {
            ...(prev.meta || {}),
            ...(incoming.meta || {}),
            currentMonth: prev.meta?.currentMonth || incoming.meta?.currentMonth || '2026-07'
          }
        };
      });
    };

    window.addEventListener('pagehide', handlePageHide);
    document.addEventListener('visibilitychange', handleVisibilityHidden);
    window.addEventListener('storage', handleCrossTabStorage);
    return () => {
      window.removeEventListener('pagehide', handlePageHide);
      document.removeEventListener('visibilitychange', handleVisibilityHidden);
      window.removeEventListener('storage', handleCrossTabStorage);
    };
  }, []);

  // Debounce localStorage queue writes so mid-scan stage ticks never freeze mobile browsers with Base64 JSON serialization
  useEffect(() => {
    const delay = isProcessing ? 1200 : 250;
    const timer = setTimeout(() => {
      saveOfflineQueue(queue);
    }, delay);
    return () => clearTimeout(timer);
  }, [queue, isProcessing]);

  // 24/7 Cloud-Shared Gemini Model & API Key Health Monitor (deferred slightly so initial paint & hydration stay instant)
  useEffect(() => {
    const timer = setTimeout(() => {
      ensurePeriodicKeyHealthMonitor(apiKey);
    }, 2800);
    return () => clearTimeout(timer);
  }, [apiKey]);

  // Auto-generate current academic month & next academic month starting on the last Saturday of each month
  const getAutoAcademicMonthsForDate = useCallback((now = new Date()) => {
    const curY = now.getFullYear();
    const curM = now.getMonth() + 1;
    const curKey = `${curY}-${String(curM).padStart(2, '0')}`;
    const keys = [];
    if (isAcademicMonthKey(curKey)) {
      keys.push(curKey);
    }
    const lastDayDate = new Date(curY, curM, 0);
    const lastDateNum = lastDayDate.getDate();
    const lastDayOfWeek = lastDayDate.getDay(); // 0 = Sun ... 6 = Sat
    const offsetToSat = (lastDayOfWeek - 6 + 7) % 7;
    const lastSaturdayDate = new Date(curY, curM - 1, lastDateNum - offsetToSat, 0, 0, 0, 0);
    if (now >= lastSaturdayDate) {
      let nextY = curM === 12 ? curY + 1 : curY;
      let nextM = curM === 12 ? 1 : curM + 1;
      // Skip March (03) & April (04) vacation months -> jump to May (05)
      if (nextM === 3 || nextM === 4) {
        nextM = 5;
      }
      const nextKey = `${nextY}-${String(nextM).padStart(2, '0')}`;
      if (isAcademicMonthKey(nextKey) && !keys.includes(nextKey)) {
        keys.push(nextKey);
      }
    }
    return keys;
  }, []);

  // Track calendar/midnight ticks so installed PWAs waking up from background immediately rollover into the new month
  const [calendarTick, setCalendarTick] = useState(() => Date.now());
  // Session-only month lock/unlock overrides (declared before resetPastMonthToPresent to satisfy React Compiler & TDZ safety)
  const [sessionUnlockedMonths, setSessionUnlockedMonths] = useState([]);
  const [sessionLockedMonths, setSessionLockedMonths] = useState([]);
  // Guard native OS dialogs (file picker / camera / mobile AirPrint share) from triggering an immediate past-month exit reset
  const nativeDialogGuardUntilRef = useRef(0);
  const mobilePrintActiveRef = useRef(false);
  // Mobile-PWA-only lifecycle tracking (strictly scoped to /mobile; PC behavior remains untouched)
  const wasMobileBackgroundedRef = useRef(false);
  const mobileBlurAtRef = useRef(0);
  const lastMobileCloudRefreshRef = useRef(0);

  // Immediately reset any viewed past month (< present month) back to the present month locally (without echoing to Cloud)
  const resetPastMonthToPresent = useCallback((reason = 'leave') => {
    const presentKey = getPresentAcademicMonthKey(new Date());
    if (!presentKey) return;

    // On visibilitychange (background), respect short native file-picker / camera / share dialog guard
    // On pagehide / resume / bfcache restore (swiping away, reopening PWA, or refreshing), reset unconditionally
    if (reason === 'background') {
      const guardActive =
        mobilePrintActiveRef.current ||
        Date.now() < nativeDialogGuardUntilRef.current;
      if (guardActive) return;
    }

    const refCurMonth = appStateRef.current?.meta?.currentMonth;
    const isRefPast = Boolean(refCurMonth && isPastAcademicMonthKey(refCurMonth));

    // On background/pagehide, skip quickly if already on present/future month.
    // On Mobile PWA resume/pageshow, ALWAYS check React's committed `prev` inside `setAppState`
    // in case iOS/Android froze the WebView before an earlier background `setAppState` could flush.
    if (reason !== 'resume' && reason !== 'pageshow' && !isRefPast) return;

    if (isRefPast) {
      setSessionUnlockedMonths([]);
      setSessionLockedMonths([]);
      setLastAutoRolledMonth(presentKey);

      // Persist synchronously first so even if iOS/Android immediately kills the PWA process, localStorage already holds presentKey
      const snap = appStateRef.current;
      if (snap && snap.meta) {
        const nextSnap = {
          ...snap,
          leaves: snap.leaves?.[presentKey] ? snap.leaves : { ...(snap.leaves || {}), [presentKey]: [] },
          idCards: snap.idCards?.[presentKey] ? snap.idCards : { ...(snap.idCards || INITIAL_ID_CARD_DATA), [presentKey]: [] },
          finance: snap.finance?.[presentKey]
            ? snap.finance
            : { ...(snap.finance || {}), [presentKey]: { income: [], expense: [] } },
          meta: {
            ...snap.meta,
            currentMonth: presentKey
          }
        };
        saveAppState(nextSnap);
      }
    }

    if (isRefPast || reason === 'resume' || reason === 'pageshow') {
      setSessionUnlockedMonths((prev) => (prev.length > 0 ? [] : prev));
      setSessionLockedMonths((prev) => (prev.length > 0 ? [] : prev));
    }

    setAppState(prev => {
      if (!prev?.meta?.currentMonth || !isPastAcademicMonthKey(prev.meta.currentMonth)) {
        return prev;
      }
      const nextLeaves = prev.leaves?.[presentKey]
        ? prev.leaves
        : { ...(prev.leaves || {}), [presentKey]: [] };
      const nextIdCards = prev.idCards?.[presentKey]
        ? prev.idCards
        : { ...(prev.idCards || INITIAL_ID_CARD_DATA), [presentKey]: [] };
      const nextFinance = prev.finance?.[presentKey]
        ? prev.finance
        : { ...(prev.finance || {}), [presentKey]: { income: [], expense: [] } };
      return {
        ...prev,
        leaves: nextLeaves,
        idCards: nextIdCards,
        finance: nextFinance,
        meta: {
          ...prev.meta,
          currentMonth: presentKey
        }
      };
    });
  }, []);

  // Mobile PWA only: silently pull latest Cloud state when waking up from background
  // (recovers from iOS/Android suspending Supabase WebSocket while the app was minimized)
  const refreshCloudOnMobileResume = useCallback(() => {
    if (!isMobileRef.current || !isHydratedRef.current) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    const now = Date.now();
    if (now - lastMobileCloudRefreshRef.current < 4000) return;
    lastMobileCloudRefreshRef.current = now;

    fetchCloudAppState()
      .then((cloudData) => {
        if (!cloudData || !cloudData.leaves || !cloudData.finance) return;
        const localSnap = appStateRef.current;
        const localUpdatedMs = localSnap?.meta?.updatedAt ? new Date(localSnap.meta.updatedAt).getTime() : 0;
        const cloudUpdatedMs = cloudData.meta?.updatedAt ? new Date(cloudData.meta.updatedAt).getTime() : 0;
        // Timestamp Guard (Rule 17): never overwrite newer local edits with older cloud data
        if (localUpdatedMs > 0 && cloudUpdatedMs > 0 && cloudUpdatedMs <= localUpdatedMs) {
          return;
        }
        const presentMonthKey = getPresentAcademicMonthKey(new Date());
        setAppState((prev) => {
          const prevUpdatedMs = prev.meta?.updatedAt ? new Date(prev.meta.updatedAt).getTime() : 0;
          if (prevUpdatedMs > 0 && cloudUpdatedMs > 0 && cloudUpdatedMs <= prevUpdatedMs) {
            return prev;
          }
          let resolvedCurrentMonth =
            prev.meta?.currentMonth || cloudData.meta?.currentMonth || presentMonthKey || '2026-07';
          if (presentMonthKey && isPastAcademicMonthKey(resolvedCurrentMonth)) {
            resolvedCurrentMonth = presentMonthKey;
          }
          const mergedIdCards = { ...INITIAL_ID_CARD_DATA, ...(cloudData.idCards || {}) };
          const mergedAdminReports = sanitizeAdminReportsState({
            ...INITIAL_ADMIN_REPORTS,
            ...(cloudData.adminReports || {})
          });
          const normalizedLeaves = sanitizeLeaveState(cloudData.leaves);
          const syncedFinance = recomputeLinkedFinance(
            cloudData.finance,
            normalizedLeaves,
            mergedIdCards,
            [],
            mergedAdminReports
          );
          return {
            ...prev,
            ...cloudData,
            leaves: normalizedLeaves,
            finance: syncedFinance,
            idCards: mergedIdCards,
            adminReports: mergedAdminReports,
            meta: {
              ...prev.meta,
              ...(cloudData.meta || {}),
              currentMonth: resolvedCurrentMonth
            }
          };
        });
        setCloudStatus('connected');
      })
      .catch(() => {
        // Silent fallback when offline/flaky mobile network
      });
  }, []);

  useEffect(() => {
    const bumpCalendar = () => setCalendarTick(Date.now());

    // Detect when user taps a file/camera picker so OS gallery/camera popup does not abort an unlocked past-month scan
    const onCaptureClick = (e) => {
      const target = e?.target;
      if (!target || typeof target.closest !== 'function') return;
      const fileInput = target.matches?.('input[type="file"]')
        ? target
        : target.closest?.('label')?.querySelector?.('input[type="file"]');
      if (fileInput) {
        nativeDialogGuardUntilRef.current = Date.now() + 25000;
      }
    };

    const isNativeDialogGuardActive = () =>
      mobilePrintActiveRef.current || Date.now() < nativeDialogGuardUntilRef.current;

    const handleMobileResume = (source = 'resume') => {
      if (!isMobileRef.current) return;
      wasMobileBackgroundedRef.current = false;
      mobileBlurAtRef.current = 0;
      resetPastMonthToPresent(source);
      refreshCloudOnMobileResume();
    };

    const onVisibilityChange = () => {
      if (typeof document === 'undefined') return;
      if (document.visibilityState === 'hidden') {
        if (isMobileRef.current && !isNativeDialogGuardActive()) {
          wasMobileBackgroundedRef.current = true;
        }
        resetPastMonthToPresent('background');
      } else if (document.visibilityState === 'visible') {
        // Clear any completed file-picker grace period once user returns to the app
        const shouldResetOnMobileResume = isMobileRef.current && wasMobileBackgroundedRef.current;
        nativeDialogGuardUntilRef.current = 0;
        if (shouldResetOnMobileResume) {
          handleMobileResume('resume');
        } else if (isMobileRef.current) {
          refreshCloudOnMobileResume();
        }
        bumpCalendar();
      }
    };

    const onPageHide = () => {
      if (isMobileRef.current) {
        wasMobileBackgroundedRef.current = true;
      }
      resetPastMonthToPresent('pagehide');
    };

    const onPageShow = (e) => {
      if (e?.persisted) {
        resetPastMonthToPresent('pageshow');
        if (isMobileRef.current) {
          wasMobileBackgroundedRef.current = false;
          refreshCloudOnMobileResume();
        }
      } else if (isMobileRef.current && wasMobileBackgroundedRef.current) {
        handleMobileResume('pageshow');
      }
      bumpCalendar();
    };

    // Mobile PWA Page Lifecycle API (Android Chrome / WebAPK freeze & resume)
    const onFreeze = () => {
      if (!isMobileRef.current) return;
      if (!isNativeDialogGuardActive()) {
        wasMobileBackgroundedRef.current = true;
        resetPastMonthToPresent('background');
      }
    };

    const onResume = () => {
      if (!isMobileRef.current) return;
      handleMobileResume('resume');
      bumpCalendar();
    };

    // Mobile iOS Standalone PWA fallback: some iOS versions fire blur/focus on Home-swipe without reliably flushing hidden state
    const onWindowBlur = () => {
      if (!isMobileRef.current || isNativeDialogGuardActive()) return;
      const activeTag = document.activeElement?.tagName?.toUpperCase() || '';
      if (activeTag === 'SELECT' || activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;
      mobileBlurAtRef.current = Date.now();
    };

    const onWindowFocus = () => {
      if (isMobileRef.current) {
        const blurredLongEnough =
          mobileBlurAtRef.current > 0 && Date.now() - mobileBlurAtRef.current >= 400;
        if (wasMobileBackgroundedRef.current || (blurredLongEnough && !isNativeDialogGuardActive())) {
          handleMobileResume('resume');
        } else {
          mobileBlurAtRef.current = 0;
          refreshCloudOnMobileResume();
        }
      }
      bumpCalendar();
    };

    document.addEventListener('click', onCaptureClick, true);
    document.addEventListener('visibilitychange', onVisibilityChange);
    document.addEventListener('freeze', onFreeze);
    document.addEventListener('resume', onResume);
    window.addEventListener('blur', onWindowBlur);
    window.addEventListener('focus', onWindowFocus);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('pageshow', onPageShow);
    const intervalId = setInterval(bumpCalendar, 5 * 60 * 1000);
    return () => {
      document.removeEventListener('click', onCaptureClick, true);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      document.removeEventListener('freeze', onFreeze);
      document.removeEventListener('resume', onResume);
      window.removeEventListener('blur', onWindowBlur);
      window.removeEventListener('focus', onWindowFocus);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('pageshow', onPageShow);
      clearInterval(intervalId);
    };
  }, [resetPastMonthToPresent, refreshCloudOnMobileResume]);

  useEffect(() => {
    const ensureAutoMonths = () => {
      const now = new Date();
      const targetKeys = getAutoAcademicMonthsForDate(now);
      const realMonthKey = getRealCurrentAcademicMonthKey(now);
      const lastAutoMonth = getLastAutoRolledMonth();
      if (targetKeys.length === 0 && !realMonthKey) return;

      setAppState(prev => {
        const missingKeys = isHydratedRef.current
          ? targetKeys.filter(k =>
              !Object.prototype.hasOwnProperty.call(prev.leaves || {}, k) ||
              !Object.prototype.hasOwnProperty.call(prev.finance || {}, k) ||
              !Object.prototype.hasOwnProperty.call(prev.idCards || {}, k)
            )
          : [];

        const shouldAutoJumpMonth = Boolean(
          realMonthKey &&
          (!lastAutoMonth || compareAcademicMonthKeys(lastAutoMonth, realMonthKey) < 0) &&
          (!prev.meta?.currentMonth || compareAcademicMonthKeys(prev.meta.currentMonth, realMonthKey) < 0)
        );

        if (missingKeys.length === 0 && !shouldAutoJumpMonth) return prev;

        const nextLeaves = { ...(prev.leaves || {}) };
        const nextIdCards = { ...(prev.idCards || INITIAL_ID_CARD_DATA) };
        const rawNextFinance = { ...(prev.finance || {}) };
        const keysToEnsure = shouldAutoJumpMonth
          ? Array.from(new Set([...missingKeys, realMonthKey]))
          : missingKeys;

        keysToEnsure.forEach(k => {
          if (!nextLeaves[k]) nextLeaves[k] = [];
          if (!nextIdCards[k]) nextIdCards[k] = [];
          if (!rawNextFinance[k]) rawNextFinance[k] = { income: [], expense: [] };
        });

        const nextFinance = missingKeys.length > 0
          ? recomputeLinkedFinance(rawNextFinance, nextLeaves, nextIdCards, missingKeys, prev.adminReports)
          : rawNextFinance;

        if (shouldAutoJumpMonth) {
          setLastAutoRolledMonth(realMonthKey);
        }
        if (missingKeys.length > 0 && isHydratedRef.current) {
          localEditVersionRef.current += 1;
        }

        return {
          ...prev,
          leaves: nextLeaves,
          idCards: nextIdCards,
          finance: nextFinance,
          meta: {
            ...prev.meta,
            currentMonth: shouldAutoJumpMonth ? realMonthKey : prev.meta?.currentMonth,
            updatedAt: missingKeys.length > 0 ? new Date().toISOString() : prev.meta?.updatedAt
          }
        };
      });
    };

    ensureAutoMonths();
  }, [calendarTick, cloudStatus, appState.leaves, appState.finance, appState.idCards, getAutoAcademicMonthsForDate]);

  const rawCurrentMonthKey = appState.meta.currentMonth || '2026-07';
  const activeYear = (rawCurrentMonthKey || '2026-07').split('-')[0] || '2026';
  const currentMonthKey = isAcademicMonthKey(rawCurrentMonthKey)
    ? rawCurrentMonthKey
    : `${activeYear}-05`;

  const presentMonthKey = useMemo(() => getPresentAcademicMonthKey(new Date(calendarTick)), [calendarTick]);

  // Scoped available months for the currently selected activeYear (excluding March 03 & April 04)
  const availableMonths = useMemo(() => {
    const calNow = new Date(calendarTick);
    const autoAcademic = getAutoAcademicMonthsForDate(calNow);
    const realCalYr = calNow.getFullYear();
    const activeYrNum = parseInt(activeYear, 10) || realCalYr;
    const futureYrMonths =
      activeYrNum > realCalYr
        ? ACADEMIC_MONTH_NUMS.map(m => `${activeYear}-${m}`)
        : [];
    return Array.from(new Set([
      ...Object.keys(appState.leaves).filter(k => k.startsWith(`${activeYear}-`) && isAcademicMonthKey(k)),
      ...Object.keys(appState.finance).filter(k => k.startsWith(`${activeYear}-`) && isAcademicMonthKey(k)),
      ...Object.keys(appState.idCards || {}).filter(k => k.startsWith(`${activeYear}-`) && isAcademicMonthKey(k)),
      ...autoAcademic.filter(k => k.startsWith(`${activeYear}-`)),
      ...futureYrMonths,
      currentMonthKey
    ])).sort((a, b) => {
      // Keep latest -> earliest in exact academic order (02, 01, 12, 11, 10..05)
      const idxA = ACADEMIC_MONTH_NUMS.indexOf(String(a).split('-')[1]);
      const idxB = ACADEMIC_MONTH_NUMS.indexOf(String(b).split('-')[1]);
      if (idxA >= 0 && idxB >= 0) return idxB - idxA;
      return b.localeCompare(a);
    });
  }, [calendarTick, getAutoAcademicMonthsForDate, activeYear, appState.leaves, appState.finance, appState.idCards, currentMonthKey]);

  // Compute Year Stats List for the Left School Logo Drawer (2027, 2026 + any custom year, excluding 2025)
  const yearStatsList = useMemo(() => {
    const allYearKeys = Array.from(new Set([
      '2027',
      '2026',
      ...(appState.meta.availableYears || []),
      ...Object.keys(appState.leaves).map(k => k.split('-')[0]).filter(Boolean),
      ...Object.keys(appState.finance).map(k => k.split('-')[0]).filter(Boolean),
      ...Object.keys(appState.idCards || {}).map(k => k.split('-')[0]).filter(Boolean),
      activeYear
    ])).filter(yr => yr !== '2025').sort().reverse();

    return allYearKeys.map(yr => {
      const monthKeysInYear = Array.from(new Set([
        ...Object.keys(appState.leaves).filter(k => k.startsWith(`${yr}-`) && isAcademicMonthKey(k)),
        ...Object.keys(appState.finance).filter(k => k.startsWith(`${yr}-`) && isAcademicMonthKey(k)),
        ...Object.keys(appState.idCards || {}).filter(k => k.startsWith(`${yr}-`) && isAcademicMonthKey(k))
      ]));
      let leaveCount = 0;
      let financeCount = 0;
      let activeMonthsCount = 0;
      monthKeysInYear.forEach(mk => {
        const l = appState.leaves[mk]?.length || 0;
        const f = (appState.finance[mk]?.income?.length || 0) + (appState.finance[mk]?.expense?.length || 0);
        const idc = (appState.idCards && appState.idCards[mk]?.length) || 0;
        leaveCount += l;
        financeCount += f;
        if (l > 0 || f > 0 || idc > 0) activeMonthsCount += 1;
      });
      return {
        year: yr,
        activeMonthsCount,
        leaveCount,
        financeCount
      };
    });
  }, [appState.meta.availableYears, appState.leaves, appState.finance, appState.idCards, activeYear]);

  const pendingQueueCount = useMemo(() => queue.filter(q => q.status === 'pending').length, [queue]);

  const currentLeaves = appState.leaves[currentMonthKey] || EMPTY_ARRAY;
  const currentFinance = appState.finance[currentMonthKey] || EMPTY_FINANCE;
  const currentIdCards = (appState.idCards && appState.idCards[currentMonthKey]) || EMPTY_ARRAY;

  // ================================================================
  // 3-Tier Role Permissions (Owner / Admin / User) + Old Month Lock
  // Automatic Lock Rule: Starting from May (2026-05), an old month is
  // locked starting on the 10th day (ថ្ងៃទី ១០) of the following month.
  // Both Owner and Admin can click Unlock (🔓) to edit an old month,
  // and it automatically re-locks on month switch or page refresh.
  // ================================================================
  const isMonthLockedByRule = useCallback((monthKey) => {
    if (!monthKey || !/^\d{4}-\d{2}$/.test(String(monthKey))) return false;
    if (sessionLockedMonths.includes(monthKey)) return true;
    if (sessionUnlockedMonths.includes(monthKey)) return false;
    if (compareAcademicMonthKeys(monthKey, '2026-05') < 0) return false;
    const cal = academicMonthKeyToCalendarYearMonth(monthKey);
    if (!cal) return false;
    // Day 10 at 00:00:00 of the Gregorian calendar month immediately following (calYear, calMonth)
    const lockCutoffDate = new Date(cal.calYear, cal.calMonth, 10, 0, 0, 0, 0);
    return new Date() >= lockCutoffDate;
  }, [sessionLockedMonths, sessionUnlockedMonths]);

  const authRole = authSession?.role || 'user';
  const isOwner = authRole === 'owner';
  const isAdmin = authRole === 'admin';
  const isOldLockedMonth = isMonthLockedByRule(currentMonthKey);
  const canEditCurrentMonth = (isOwner || isAdmin) && !isOldLockedMonth;
  const canDownloadPdf = isOwner || isAdmin;
  const canExportOffice = isOwner || (isAdmin && !isMobile);
  const canUploadOcr = canEditCurrentMonth;
  const canEditStudentMaster = isOwner || isAdmin;
  const canAddNewYear = isOwner;

  const permRef = useRef({ canEdit: false, isOwner: false, canEditStudents: false, isOldLockedMonth: false, role: 'user' });
  useEffect(() => {
    permRef.current = {
      canEdit: canEditCurrentMonth,
      isOwner,
      canEditStudents: canEditStudentMaster,
      isOldLockedMonth,
      role: authRole
    };
  }, [canEditCurrentMonth, isOwner, canEditStudentMaster, isOldLockedMonth, authRole]);

  const undoToastTimerRef = useRef(null);

  // Central commit for genuine user edits: permission guard + hidden undo snapshot + updatedAt stamp
  const commitUserEdit = useCallback((updater, { permission = 'month', immediateSync = false } = {}) => {
    const perm = permRef.current;
    const allowed =
      permission === 'owner'
        ? perm.isOwner
        : permission === 'students'
          ? perm.canEditStudents
          : permission === 'any'
            ? perm.role !== 'user'
            : perm.canEdit;
    if (!allowed) {
      if (perm.role === 'user') {
        alert('គណនីនេះបានត្រឹមតែមើលប៉ុណ្ណោះ (View-Only)។');
      } else if (perm.isOldLockedMonth) {
        alert('ទិន្នន័យខែចាស់ត្រូវបានចាក់សោការពារ។ សូមចុចប៊ូតុងដោះសោ (🔓 Unlock) នៅរបារខែជាមុនសិន ទើបអាចកែប្រែបាន។');
      } else {
        alert('អ្នកមិនមានសិទ្ធិធ្វើសកម្មភាពនេះទេ។');
      }
      return false;
    }
    // Hidden undo snapshot (max 20)
    undoStackRef.current = [...undoStackRef.current, appStateRef.current].slice(-20);
    if (immediateSync) {
      urgentCloudSyncRef.current = true;
    }
    localEditVersionRef.current += 1;
    setAppState(prev => {
      const next = updater(prev);
      if (!next || next === prev) return prev;
      return {
        ...next,
        meta: { ...(next.meta || prev.meta), updatedAt: new Date().toISOString() }
      };
    });
    return true;
  }, []);

  const handleUndo = useCallback(() => {
    if (permRef.current.role === 'user') return false;
    const stack = undoStackRef.current;
    if (stack.length === 0) return false;
    const snapshot = stack[stack.length - 1];
    undoStackRef.current = stack.slice(0, -1);
    localEditVersionRef.current += 1;
    setAppState({
      ...snapshot,
      meta: { ...snapshot.meta, updatedAt: new Date().toISOString() }
    });
    setUndoToastMsg('↩️ បានត្រឡប់សកម្មភាពចុងក្រោយវិញ (Undo)');
    if (undoToastTimerRef.current) clearTimeout(undoToastTimerRef.current);
    undoToastTimerRef.current = setTimeout(() => setUndoToastMsg(''), 2200);
    return true;
  }, []);

  // Hidden Ctrl+Z / Cmd+Z undo (no visible button). Native undo still works inside text inputs.
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.defaultPrevented) return;
      const isUndo = (e.ctrlKey || e.metaKey) && !e.shiftKey && String(e.key).toLowerCase() === 'z';
      if (!isUndo) return;
      const t = e.target;
      const tag = t?.tagName ? t.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || t?.isContentEditable) return;
      if (permRef.current.role === 'user') return;
      if (undoStackRef.current.length === 0) return;
      e.preventDefault();
      handleUndo();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (undoToastTimerRef.current) clearTimeout(undoToastTimerRef.current);
    };
  }, [handleUndo]);

  // Derive visible tab safely so View-Only / locked-month users never stay on OCR upload tab (avoids setState-in-effect)
  const effectiveActiveTab = !canUploadOcr && activeTab === 'upload' ? 'leave' : activeTab;
  const effectiveVisualActiveTab = !canUploadOcr && visualActiveTab === 'upload' ? 'leave' : visualActiveTab;

  const handleLoginSubmit = useCallback((username, pin) => {
    const res = authenticateUser(username, pin);
    if (res.ok) {
      setAuthSession(res.session);
      setSessionUnlockedMonths([]);
      setSessionLockedMonths([]);
    }
    return res;
  }, []);

  const handleLogout = useCallback(() => {
    setAuthSession(logoutAuthSession());
    setSessionUnlockedMonths([]);
    setSessionLockedMonths([]);
    undoStackRef.current = [];
  }, []);

  const mutateToggleMonthLock = useCallback((monthKey) => {
    if (permRef.current.role === 'user') {
      alert('គណនីនេះបានត្រឹមតែមើលប៉ុណ្ណោះ (View-Only)។');
      return;
    }
    const targetKey = monthKey || currentMonthKey;
    const currentlyLocked = isMonthLockedByRule(targetKey);
    if (currentlyLocked) {
      setSessionUnlockedMonths(prev => Array.from(new Set([...prev, targetKey])));
      setSessionLockedMonths(prev => prev.filter(k => k !== targetKey));
    } else {
      setSessionUnlockedMonths(prev => prev.filter(k => k !== targetKey));
      setSessionLockedMonths(prev => Array.from(new Set([...prev, targetKey])));
    }
  }, [currentMonthKey, isMonthLockedByRule]);

  // 2. Central Mutator Functions (with 3-Channel Real-Time Auto-Sync)
  const mutateLeaves = useCallback((updatedLeaves) => {
    return commitUserEdit(prev => {
      const nextLeaves = {
        ...prev.leaves,
        [currentMonthKey]: updatedLeaves
      };
      const nextFinance = recomputeLinkedFinance(
        prev.finance,
        nextLeaves,
        prev.idCards || INITIAL_ID_CARD_DATA,
        [currentMonthKey],
        prev.adminReports
      );
      return {
        ...prev,
        leaves: nextLeaves,
        finance: nextFinance
      };
    });
  }, [currentMonthKey, commitUserEdit]);

  const mutateIdCards = useCallback((updatedIdCards) => {
    return commitUserEdit(prev => {
      const nextIdCards = {
        ...(prev.idCards || INITIAL_ID_CARD_DATA),
        [currentMonthKey]: updatedIdCards
      };
      const nextFinance = recomputeLinkedFinance(
        prev.finance,
        prev.leaves,
        nextIdCards,
        [currentMonthKey],
        prev.adminReports
      );
      return {
        ...prev,
        idCards: nextIdCards,
        finance: nextFinance
      };
    });
  }, [currentMonthKey, commitUserEdit]);

  const mutateAddIdCardToMonth = useCallback((targetMonthKey, newRecord) => {
    const perm = permRef.current;
    if (perm.role === 'user') {
      alert('គណនីនេះបានត្រឹមតែមើលប៉ុណ្ណោះ (View-Only)។');
      return false;
    }
    if (isMonthLockedByRule(targetMonthKey)) {
      alert(`ទិន្នន័យខែចាស់ (${targetMonthKey}) ត្រូវបានចាក់សោការពារ។ សូមជ្រើសរើសខែនោះ រួចចុចប៊ូតុងដោះសោ (🔓 Unlock) ជាមុនសិន ទើបអាចបន្ថែម ឬកែប្រែបាន។`);
      return false;
    }
    return commitUserEdit(prev => {
      const existingIdCards = prev.idCards || INITIAL_ID_CARD_DATA;
      const existingMonthList = existingIdCards[targetMonthKey] || [];
      const nextIdCards = {
        ...existingIdCards,
        [targetMonthKey]: [...existingMonthList, newRecord]
      };
      const nextFinance = recomputeLinkedFinance(
        prev.finance,
        prev.leaves,
        nextIdCards,
        [targetMonthKey],
        prev.adminReports
      );
      return {
        ...prev,
        idCards: nextIdCards,
        finance: nextFinance,
        meta: {
          ...prev.meta,
          currentMonth: targetMonthKey
        }
      };
    }, { permission: 'any' });
  }, [commitUserEdit, isMonthLockedByRule]);

  const mutateFinance = useCallback((updatedFinance) => {
    return commitUserEdit(prev => {
      const prevMonthFinance = prev.finance?.[currentMonthKey] || { income: [], expense: [] };
      const { changed: awardUnlinked, adminReports: nextAdminReports } =
        unlinkDeletedAwardRowsFromAdminReports(
          prev.adminReports,
          currentMonthKey,
          prevMonthFinance,
          updatedFinance
        );
      const rawNextFinance = {
        ...prev.finance,
        [currentMonthKey]: updatedFinance
      };
      const nextFinance = recomputeLinkedFinance(
        rawNextFinance,
        prev.leaves,
        prev.idCards || INITIAL_ID_CARD_DATA,
        [currentMonthKey],
        nextAdminReports
      );
      return {
        ...prev,
        ...(awardUnlinked ? { adminReports: nextAdminReports } : {}),
        finance: nextFinance
      };
    });
  }, [currentMonthKey, commitUserEdit]);

  const mutateStudents = useCallback((updatedStudents, syncOptions = null) => {
    const preEditReports = appStateRef.current?.adminReports || {};
    const yearDigits = String(activeYear || '2026').replace(/[^0-9]/g, '') || '2026';
    const profileKey = `student-history-profiles-${yearDigits}`;
    const schoolAdminKey = `school-classroom-admin-${yearDigits}`;

    const committed = commitUserEdit(prev => {
      // Auto-sync live student roster stats to the active month & any post-September academic month (>= 2026-10 incl. 2026-01/02)
      const prevReports = prev.adminReports || {};
      const nextReports = { ...prevReports };
      const liveStats = computeStudentStatsFromMaster(updatedStudents);
      Object.keys(nextReports).forEach(rKey => {
        if (rKey === currentMonthKey || (/^\d{4}-\d{2}$/.test(rKey) && compareAcademicMonthKeys(rKey, '2026-10') >= 0)) {
          const rep = nextReports[rKey];
          if (rep && typeof rep === 'object') {
            nextReports[rKey] = {
              ...rep,
              manualStudentStatsOverride: false,
              manualChallengesOverride: false,
              studentStats: liveStats
                ? { ...(rep.studentStats || {}), ...liveStats }
                : rep.studentStats
            };
          }
        }
      });

      // Keep graduated archive, year student-history profiles & school-admin 4-grade student lists in atomic sync (Ctrl+Z restores all together!)
      let nextGraduated = Array.isArray(syncOptions?.graduatedStudents)
        ? syncOptions.graduatedStudents.map(g => ({ ...g }))
        : null;

      const buildActiveNameSet = (list = []) => {
        const set = new Set();
        (list || []).forEach(s => {
          const k = normalizeStudentNameKey(s?.name);
          if (k) set.add(k);
          if (Array.isArray(s?.aliases)) {
            s.aliases.forEach(al => {
              const ak = normalizeStudentNameKey(al);
              if (ak) set.add(ak);
            });
          }
        });
        return set;
      };

      const findInBucketsByCandidates = (bucketsObj, candidates = []) => {
        const keys = candidates.map(c => normalizeStudentNameKey(c)).filter(Boolean);
        if (keys.length === 0) return null;
        for (const key of keys) {
          for (const bKey of ['k', 'g1', 'g2', 'g3']) {
            const idx = (bucketsObj[bKey] || []).findIndex(r => normalizeStudentNameKey(r.name) === key);
            if (idx >= 0) {
              return { bucketKey: bKey, idx, row: bucketsObj[bKey][idx] };
            }
          }
        }
        return null;
      };

      const upsertIntoBuckets = (bucketsObj, targetBKey, candidates, buildRow) => {
        const hit = findInBucketsByCandidates(bucketsObj, candidates);
        if (hit && hit.bucketKey === targetBKey) {
          bucketsObj[targetBKey][hit.idx] = buildRow(hit.row);
          return hit.row;
        }
        if (hit) {
          const [pulled] = bucketsObj[hit.bucketKey].splice(hit.idx, 1);
          bucketsObj[targetBKey].push(buildRow(pulled));
          return pulled;
        }
        bucketsObj[targetBKey].push(buildRow(null));
        return null;
      };

      if (Array.isArray(syncOptions?.syncChanges) && syncOptions.syncChanges.length > 0) {
        const existingRec = nextReports[profileKey];
        const buckets = existingRec && existingRec.studentProfilesV1
          ? {
              k: [...(existingRec.k || [])],
              g1: [...(existingRec.g1 || [])],
              g2: [...(existingRec.g2 || [])],
              g3: [...(existingRec.g3 || [])]
            }
          : {
              k: [...(INITIAL_STUDENT_PROFILES_2026.k || [])],
              g1: [...(INITIAL_STUDENT_PROFILES_2026.g1 || [])],
              g2: [...(INITIAL_STUDENT_PROFILES_2026.g2 || [])],
              g3: [...(INITIAL_STUDENT_PROFILES_2026.g3 || [])]
            };

        const existingSchoolRec = nextReports[schoolAdminKey];
        const baseSchoolStats = existingSchoolRec?.stats || INITIAL_PRIMARY_STATS_2026;
        const baseSchoolStudents = baseSchoolStats?.students || INITIAL_PRIMARY_STATS_2026.students;
        const schoolBuckets = {
          k: [...(baseSchoolStudents?.k || [])],
          g1: [...(baseSchoolStudents?.g1 || [])],
          g2: [...(baseSchoolStudents?.g2 || [])],
          g3: [...(baseSchoolStudents?.g3 || [])]
        };

        const makeProfileRow = (student, targetBKey, baseRow = null, markAsOld = false) => ({
          ...(baseRow || {}),
          id: baseRow?.id || `prof-${targetBKey}-sync-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: student.name,
          gender: student.officialGender || (student.gender && student.gender !== 'សមណសិស្ស' ? student.gender : (baseRow?.gender || 'បព្វជិត')),
          status: markAsOld ? 'ចាស់' : (baseRow?.status || 'ថ្មី'),
          dob: student.dob !== undefined ? student.dob : (baseRow?.dob || ''),
          age: student.age !== undefined ? student.age : (baseRow?.age || ''),
          village: baseRow?.village || '',
          commune: student.commune !== undefined ? student.commune : (baseRow?.commune || ''),
          district: student.district !== undefined ? student.district : (baseRow?.district || ''),
          province: student.province !== undefined ? student.province : (baseRow?.province || ''),
          fatherName: student.fatherName !== undefined ? student.fatherName : (baseRow?.fatherName || ''),
          motherName: student.motherName !== undefined ? student.motherName : (baseRow?.motherName || ''),
          guardianType: student.guardianType !== undefined ? student.guardianType : (baseRow?.guardianType || 'parents'),
          abbotName: student.abbotName !== undefined ? student.abbotName : (baseRow?.abbotName || ''),
          guardianVillage: student.guardianVillage !== undefined ? student.guardianVillage : (baseRow?.guardianVillage || ''),
          guardianCommune: student.guardianCommune !== undefined ? student.guardianCommune : (baseRow?.guardianCommune || ''),
          guardianDistrict: student.guardianDistrict !== undefined ? student.guardianDistrict : (baseRow?.guardianDistrict || ''),
          guardianProvince: student.guardianProvince !== undefined ? student.guardianProvince : (baseRow?.guardianProvince || ''),
          guardianPhoneOwner: student.guardianPhoneOwner !== undefined ? student.guardianPhoneOwner : (baseRow?.guardianPhoneOwner || (baseRow?.guardianType === 'abbot' ? 'abbot' : 'parents')),
          secondaryPhone: student.secondaryPhone !== undefined ? student.secondaryPhone : (baseRow?.secondaryPhone || ''),
          secondaryPhoneOwner:
            student.secondaryPhoneOwner !== undefined
              ? student.secondaryPhoneOwner
              : baseRow?.secondaryPhoneOwner || (baseRow?.guardianPhoneOwner === 'abbot' ? 'parents' : 'abbot'),
          thirdPhone: student.thirdPhone !== undefined ? student.thirdPhone : (baseRow?.thirdPhone || ''),
          thirdPhoneOwner:
            student.thirdPhoneOwner !== undefined
              ? student.thirdPhoneOwner
              : baseRow?.thirdPhoneOwner || 'abbot',
          studentId: student.studentId !== undefined && student.studentId !== '' ? student.studentId : (baseRow?.studentId || ''),
          guardianPhone: student.guardianPhone !== undefined ? student.guardianPhone : (baseRow?.guardianPhone || ''),
          photoUrl: student.photoUrl !== undefined ? student.photoUrl : (baseRow?.photoUrl || ''),
          enrollFormPhotoUrl:
            student.enrollFormPhotoUrl !== undefined
              ? student.enrollFormPhotoUrl
              : (baseRow?.enrollFormPhotoUrl || ''),
          birthCertPhotoUrl:
            student.birthCertPhotoUrl !== undefined
              ? student.birthCertPhotoUrl
              : (baseRow?.birthCertPhotoUrl || ''),
          ...(baseRow?.onlineSubmissionId ? { onlineSubmissionId: baseRow.onlineSubmissionId, submittedVia: baseRow.submittedVia } : {}),
          ...(baseRow?.reEnrolledOnlineYear ? { reEnrolledOnlineYear: baseRow.reEnrolledOnlineYear, lastReturningSubId: baseRow.lastReturningSubId } : {}),
          ...(Array.isArray(baseRow?.mergedOnlineSubIds) && baseRow.mergedOnlineSubIds.length > 0 ? { mergedOnlineSubIds: baseRow.mergedOnlineSubIds } : {}),
          removedFromActive: false
        });

        const makeSchoolStudentRow = (student, targetBKey, baseRow = null) => ({
          id: baseRow?.id || `st-${targetBKey}-sync-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: student.name,
          gender: student.officialGender || (student.gender && student.gender !== 'សមណសិស្ស' ? student.gender : (baseRow?.gender || 'បព្វជិត')),
          dob: student.dob !== undefined ? student.dob : (baseRow?.dob || ''),
          age: student.age !== undefined ? student.age : (baseRow?.age || ''),
          commune: student.commune !== undefined ? student.commune : (baseRow?.commune || ''),
          district: student.district !== undefined ? student.district : (baseRow?.district || ''),
          province: student.province !== undefined ? student.province : (baseRow?.province || ''),
          note: student.note !== undefined ? student.note : (baseRow?.note || ''),
          removedFromActive: false
        });

        const dismissedEnrollSet = new Set(
          Array.isArray(existingRec?.dismissedEnrollIds) ? existingRec.dismissedEnrollIds : []
        );

        syncOptions.syncChanges.forEach(change => {
          const stu = change?.student;
          if (!stu || !stu.name) return;
          const nameCandidates = [
            change.previousName,
            stu.name,
            ...(Array.isArray(stu.aliases) ? stu.aliases : [])
          ].filter(Boolean);

          if (change.type === 'graduate' || change.type === 'remove') {
            // Rule: NEVER erase student from ប្រវត្តិរូបសមណសិស្ស or រដ្ឋបាលសាលា (សមណសិស្ស ៤ ថ្នាក់) — keep archived & flag for screen-only highlight!
            const profHit = findInBucketsByCandidates(buckets, nameCandidates);
            if (change.type === 'remove') {
              // Dismiss every linked online submission ID so cloud online intake NEVER resurrects a removed student
              [
                stu.onlineSubmissionId,
                stu.lastReturningSubId,
                ...(Array.isArray(stu.mergedOnlineSubIds) ? stu.mergedOnlineSubIds : []),
                profHit?.row?.onlineSubmissionId,
                profHit?.row?.lastReturningSubId,
                ...(Array.isArray(profHit?.row?.mergedOnlineSubIds) ? profHit.row.mergedOnlineSubIds : [])
              ]
                .filter(Boolean)
                .forEach(sid => dismissedEnrollSet.add(sid));
            }
            if (profHit) {
              buckets[profHit.bucketKey][profHit.idx] = {
                ...profHit.row,
                removedFromActive: true
              };
              if (change.type === 'graduate' && nextGraduated) {
                const gIdx = nextGraduated.findIndex(g => g.id === stu.id);
                if (gIdx >= 0) {
                  nextGraduated[gIdx] = {
                    ...nextGraduated[gIdx],
                    studentId: profHit.row.studentId || nextGraduated[gIdx].studentId || '',
                    photoUrl: profHit.row.photoUrl || nextGraduated[gIdx].photoUrl || '',
                    archivedProfile: { ...profHit.row }
                  };
                }
              }
            }
            const schoolHit = findInBucketsByCandidates(schoolBuckets, nameCandidates);
            if (schoolHit) {
              schoolBuckets[schoolHit.bucketKey][schoolHit.idx] = {
                ...schoolHit.row,
                removedFromActive: true
              };
            }
          } else if (change.type === 'restore') {
            const targetBKey = masterGradeToProfileKey(stu.grade);
            upsertIntoBuckets(buckets, targetBKey, nameCandidates, (existingRow) =>
              makeProfileRow(stu, targetBKey, existingRow || change.archivedProfile || null, false)
            );
            upsertIntoBuckets(schoolBuckets, targetBKey, nameCandidates, (existingRow) =>
              makeSchoolStudentRow(stu, targetBKey, existingRow || change.archivedProfile || null)
            );
          } else if (change.type === 'move') {
            const targetBKey = masterGradeToProfileKey(change.newGrade || stu.grade);
            upsertIntoBuckets(buckets, targetBKey, nameCandidates, (existingRow) =>
              makeProfileRow(stu, targetBKey, existingRow, Boolean(change.markAsOld))
            );
            upsertIntoBuckets(schoolBuckets, targetBKey, nameCandidates, (existingRow) =>
              makeSchoolStudentRow(stu, targetBKey, existingRow)
            );
          } else if (change.type === 'update' || change.type === 'upsert') {
            const targetBKey = masterGradeToProfileKey(stu.grade);
            const profHit = findInBucketsByCandidates(buckets, nameCandidates);
            if (profHit || change.type === 'upsert') {
              upsertIntoBuckets(buckets, targetBKey, nameCandidates, (existingRow) =>
                makeProfileRow(stu, targetBKey, existingRow, false)
              );
            }
            const schoolHit = findInBucketsByCandidates(schoolBuckets, nameCandidates);
            if (schoolHit || change.type === 'upsert') {
              upsertIntoBuckets(schoolBuckets, targetBKey, nameCandidates, (existingRow) =>
                makeSchoolStudentRow(stu, targetBKey, existingRow)
              );
            }
          }
        });

        nextReports[profileKey] = {
          ...(existingRec || {}),
          id: `admin-${profileKey}`,
          studentProfilesV1: true,
          seededStudentIds2026: existingRec?.seededStudentIds2026 ?? true,
          ...(dismissedEnrollSet.size > 0 ? { dismissedEnrollIds: Array.from(dismissedEnrollSet) } : {}),
          ...buckets
        };
        nextReports[schoolAdminKey] = {
          ...(existingSchoolRec || {}),
          id: `admin-${schoolAdminKey}`,
          schoolAdminV1: true,
          stats: {
            ...baseSchoolStats,
            students: schoolBuckets
          }
        };
      } else {
        // Bulk reset / external master replacement without granular syncChanges:
        // Clear stale removedFromActive flags for students who are active again in updatedStudents.
        const activeSet = buildActiveNameSet(updatedStudents);
        const existingRec = nextReports[profileKey];
        if (existingRec && existingRec.studentProfilesV1) {
          let profChanged = false;
          const nextProf = { ...existingRec };
          ['k', 'g1', 'g2', 'g3'].forEach(bKey => {
            if (!Array.isArray(existingRec[bKey])) return;
            nextProf[bKey] = existingRec[bKey].map(row => {
              if (row?.removedFromActive && activeSet.has(normalizeStudentNameKey(row.name))) {
                profChanged = true;
                return { ...row, removedFromActive: false };
              }
              return row;
            });
          });
          if (profChanged) nextReports[profileKey] = nextProf;
        }
        const existingSchoolRec = nextReports[schoolAdminKey];
        if (existingSchoolRec?.stats?.students) {
          let schoolChanged = false;
          const nextStudBuckets = { ...existingSchoolRec.stats.students };
          ['k', 'g1', 'g2', 'g3'].forEach(bKey => {
            if (!Array.isArray(nextStudBuckets[bKey])) return;
            nextStudBuckets[bKey] = nextStudBuckets[bKey].map(row => {
              if (row?.removedFromActive && activeSet.has(normalizeStudentNameKey(row.name))) {
                schoolChanged = true;
                return { ...row, removedFromActive: false };
              }
              return row;
            });
          });
          if (schoolChanged) {
            nextReports[schoolAdminKey] = {
              ...existingSchoolRec,
              stats: {
                ...existingSchoolRec.stats,
                students: nextStudBuckets
              }
            };
          }
        }
      }

      if (nextGraduated !== null) {
        nextReports[STUDENT_GRADUATED_REPORT_KEY] = {
          id: `admin-${STUDENT_GRADUATED_REPORT_KEY}`,
          students: nextGraduated,
          updatedAt: new Date().toISOString()
        };
      }

      return {
        ...prev,
        studentMaster: updatedStudents,
        adminReports: nextReports,
        meta: { ...prev.meta, hasCustomizedStudents: true }
      };
    }, { permission: 'students', immediateSync: true });

    if (committed && Array.isArray(syncOptions?.syncChanges)) {
      const preProfileRec = preEditReports[profileKey];
      const onlineIdsToDelete = new Set();
      syncOptions.syncChanges.forEach(change => {
        if (change?.type !== 'remove' || !change?.student) return;
        const stu = change.student;
        [
          stu.onlineSubmissionId,
          stu.lastReturningSubId,
          ...(Array.isArray(stu.mergedOnlineSubIds) ? stu.mergedOnlineSubIds : [])
        ]
          .filter(Boolean)
          .forEach(sid => onlineIdsToDelete.add(sid));

        if (preProfileRec && preProfileRec.studentProfilesV1) {
          const keys = [
            change.previousName,
            stu.name,
            ...(Array.isArray(stu.aliases) ? stu.aliases : [])
          ]
            .map(c => normalizeStudentNameKey(c))
            .filter(Boolean);
          if (keys.length > 0) {
            ['k', 'g1', 'g2', 'g3'].forEach(bKey => {
              (preProfileRec[bKey] || []).forEach(row => {
                if (keys.includes(normalizeStudentNameKey(row?.name))) {
                  [
                    row.onlineSubmissionId,
                    row.lastReturningSubId,
                    ...(Array.isArray(row.mergedOnlineSubIds) ? row.mergedOnlineSubIds : [])
                  ]
                    .filter(Boolean)
                    .forEach(sid => onlineIdsToDelete.add(sid));
                }
              });
            });
          }
        }
      });
      onlineIdsToDelete.forEach(sid => {
        deleteOnlineStudentEnrollment(sid).catch(() => {});
      });
    }

    return committed;
  }, [currentMonthKey, activeYear, commitUserEdit]);

  const mutateSyncScannedProfilesToMaster = useCallback(({ storageKey, nextGrades, entries = [] }) => {
    return commitUserEdit(prev => {
      const prevReports = prev.adminReports || {};
      const nextReports = {
        ...prevReports,
        [storageKey]: {
          id: `admin-${storageKey}`,
          studentProfilesV1: true,
          ...nextGrades
        }
      };

      const nextMaster = [...(prev.studentMaster || [])];
      const ts = Date.now();
      const yearMatch = String(storageKey || '').match(/(\d{4})$/);
      const scanYearDigits = yearMatch ? yearMatch[1] : (String(activeYear || '2026').replace(/[^0-9]/g, '') || '2026');
      const schoolAdminKey = `school-classroom-admin-${scanYearDigits}`;
      const existingSchoolRec = nextReports[schoolAdminKey];
      const baseSchoolStats = existingSchoolRec?.stats || INITIAL_PRIMARY_STATS_2026;
      const baseSchoolStudents = baseSchoolStats?.students || INITIAL_PRIMARY_STATS_2026.students;
      const schoolBuckets = {
        k: [...(baseSchoolStudents?.k || [])],
        g1: [...(baseSchoolStudents?.g1 || [])],
        g2: [...(baseSchoolStudents?.g2 || [])],
        g3: [...(baseSchoolStudents?.g3 || [])]
      };
      let schoolSyncedAny = false;

      entries.forEach((entry, idx) => {
        const p = entry?.profile || {};
        const cleanName = String(p.name || '').trim();
        if (!cleanName) return;
        const gKey = ['k', 'g1', 'g2', 'g3'].includes(entry?.gradeKey) ? entry.gradeKey : 'k';
        const targetGrade = profileKeyToMasterGrade(gKey);
        const key = normalizeStudentNameKey(cleanName);
        const existingIdx = nextMaster.findIndex(s => normalizeStudentNameKey(s.name) === key);
        if (existingIdx >= 0) {
          nextMaster[existingIdx] = {
            ...nextMaster[existingIdx],
            grade: targetGrade,
            ...(p.fatherName ? { fatherName: p.fatherName } : {}),
            ...(p.motherName ? { motherName: p.motherName } : {}),
            ...(p.fatherVillage ? { fatherVillage: p.fatherVillage } : {}),
            ...(p.fatherCommune ? { fatherCommune: p.fatherCommune } : {}),
            ...(p.fatherDistrict ? { fatherDistrict: p.fatherDistrict } : {}),
            ...(p.fatherProvince ? { fatherProvince: p.fatherProvince } : {}),
            ...(p.motherVillage ? { motherVillage: p.motherVillage } : {}),
            ...(p.motherCommune ? { motherCommune: p.motherCommune } : {}),
            ...(p.motherDistrict ? { motherDistrict: p.motherDistrict } : {}),
            ...(p.motherProvince ? { motherProvince: p.motherProvince } : {}),
            ...(p.guardianVillage ? { guardianVillage: p.guardianVillage } : {}),
            ...(p.guardianCommune ? { guardianCommune: p.guardianCommune } : {}),
            ...(p.guardianDistrict ? { guardianDistrict: p.guardianDistrict } : {}),
            ...(p.guardianProvince ? { guardianProvince: p.guardianProvince } : {}),
            ...(p.guardianPhone ? { guardianPhone: p.guardianPhone } : {}),
            placementStatus: 'pending_test'
          };
        } else {
          nextMaster.push({
            id: `std-scan-${ts}-${idx}`,
            name: cleanName,
            grade: targetGrade,
            gender: p.gender === 'បព្វជិត' ? 'សមណសិស្ស' : (p.gender || 'សមណសិស្ស'),
            monkStatus: p.gender === 'បព្វជិត' ? 'សាមណេរ' : (p.gender || 'សាមណេរ'),
            ...(p.fatherName ? { fatherName: p.fatherName } : {}),
            ...(p.motherName ? { motherName: p.motherName } : {}),
            ...(p.fatherVillage ? { fatherVillage: p.fatherVillage } : {}),
            ...(p.fatherCommune ? { fatherCommune: p.fatherCommune } : {}),
            ...(p.fatherDistrict ? { fatherDistrict: p.fatherDistrict } : {}),
            ...(p.fatherProvince ? { fatherProvince: p.fatherProvince } : {}),
            ...(p.motherVillage ? { motherVillage: p.motherVillage } : {}),
            ...(p.motherCommune ? { motherCommune: p.motherCommune } : {}),
            ...(p.motherDistrict ? { motherDistrict: p.motherDistrict } : {}),
            ...(p.motherProvince ? { motherProvince: p.motherProvince } : {}),
            ...(p.guardianVillage ? { guardianVillage: p.guardianVillage } : {}),
            ...(p.guardianCommune ? { guardianCommune: p.guardianCommune } : {}),
            ...(p.guardianDistrict ? { guardianDistrict: p.guardianDistrict } : {}),
            ...(p.guardianProvince ? { guardianProvince: p.guardianProvince } : {}),
            ...(p.guardianPhone ? { guardianPhone: p.guardianPhone } : {}),
            placementStatus: 'pending_test',
            placementDecision: 'new'
          });
        }

        // Also keep រដ្ឋបាលសាលា (សមណសិស្ស ៤ ថ្នាក់) synced with newly scanned students
        let foundSchool = null;
        for (const bKey of ['k', 'g1', 'g2', 'g3']) {
          const sIdx = schoolBuckets[bKey].findIndex(r => normalizeStudentNameKey(r.name) === key);
          if (sIdx >= 0) {
            foundSchool = { bKey, sIdx, row: schoolBuckets[bKey][sIdx] };
            break;
          }
        }
        const schoolRow = {
          id: foundSchool?.row?.id || `st-${gKey}-scan-${ts}-${idx}`,
          name: cleanName,
          gender: p.gender || foundSchool?.row?.gender || 'បព្វជិត',
          dob: p.dob || foundSchool?.row?.dob || '',
          age: p.age || foundSchool?.row?.age || '',
          commune: p.commune || foundSchool?.row?.commune || '',
          district: p.district || foundSchool?.row?.district || '',
          province: p.province || foundSchool?.row?.province || '',
          note: foundSchool?.row?.note || '',
          removedFromActive: false
        };
        if (foundSchool && foundSchool.bKey === gKey) {
          schoolBuckets[gKey][foundSchool.sIdx] = schoolRow;
        } else {
          if (foundSchool) schoolBuckets[foundSchool.bKey].splice(foundSchool.sIdx, 1);
          schoolBuckets[gKey].push(schoolRow);
        }
        schoolSyncedAny = true;
      });

      if (schoolSyncedAny) {
        nextReports[schoolAdminKey] = {
          ...(existingSchoolRec || {}),
          id: `admin-${schoolAdminKey}`,
          schoolAdminV1: true,
          stats: {
            ...baseSchoolStats,
            students: schoolBuckets
          }
        };
      }

      nextMaster.sort((a, b) => {
        const ra = STUDENT_GRADE_ORDER.indexOf(normalizeStudentGrade(a?.grade));
        const rb = STUDENT_GRADE_ORDER.indexOf(normalizeStudentGrade(b?.grade));
        const rankDiff = (ra >= 0 ? ra : 99) - (rb >= 0 ? rb : 99);
        if (rankDiff !== 0) return rankDiff;
        return String(a?.name || '').localeCompare(String(b?.name || ''), 'km');
      });

      const liveStats = computeStudentStatsFromMaster(nextMaster);
      Object.keys(nextReports).forEach(rKey => {
        if (rKey === currentMonthKey || (/^\d{4}-\d{2}$/.test(rKey) && compareAcademicMonthKeys(rKey, '2026-10') >= 0)) {
          const rep = nextReports[rKey];
          if (rep && typeof rep === 'object') {
            nextReports[rKey] = {
              ...rep,
              manualStudentStatsOverride: false,
              manualChallengesOverride: false,
              studentStats: liveStats
                ? { ...(rep.studentStats || {}), ...liveStats }
                : rep.studentStats
            };
          }
        }
      });

      return {
        ...prev,
        studentMaster: nextMaster,
        adminReports: nextReports,
        meta: { ...prev.meta, hasCustomizedStudents: true }
      };
    });
  }, [currentMonthKey, activeYear, commitUserEdit]);

  const mutateAdminReport = useCallback((reportKey, updatedReportData) => {
    const monthlyMatch = String(reportKey || '').match(/^(?:hourly-teacher-|meeting-minutes-)?(\d{4}-\d{2})$/);
    if (monthlyMatch && isMonthLockedByRule(monthlyMatch[1])) {
      alert('ទិន្នន័យខែចាស់ត្រូវបានចាក់សោការពារ។ សូមចុចប៊ូតុងដោះសោ (🔓 Unlock) នៅរបារខែជាមុនសិន ទើបអាចកែប្រែបាន។');
      return false;
    }
    return commitUserEdit(prev => {
      const nextReports = {
        ...INITIAL_ADMIN_REPORTS,
        ...(prev.adminReports || {}),
        [reportKey]: updatedReportData
      };
      const keyStr = String(reportKey || '');
      const shouldRecomputeFinance =
        keyStr.startsWith('award-finance-') ||
        /^hourly-teacher-\d{4}-\d{2}$/.test(keyStr) ||
        keyStr.startsWith('exam-application-');
      const nextFinance = shouldRecomputeFinance
        ? recomputeLinkedFinance(
            prev.finance,
            prev.leaves,
            prev.idCards || INITIAL_ID_CARD_DATA,
            [],
            nextReports
          )
        : prev.finance;
      return {
        ...prev,
        adminReports: nextReports,
        finance: nextFinance
      };
    }, { permission: 'any', immediateSync: true });
  }, [commitUserEdit, isMonthLockedByRule]);

  const mutateResetAdminReport = useCallback((reportKey) => {
    const monthlyMatch = String(reportKey || '').match(/^(?:hourly-teacher-|meeting-minutes-)?(\d{4}-\d{2})$/);
    if (monthlyMatch && isMonthLockedByRule(monthlyMatch[1])) {
      alert('ទិន្នន័យខែចាស់ត្រូវបានចាក់សោការពារ។ សូមចុចប៊ូតុងដោះសោ (🔓 Unlock) នៅរបារខែជាមុនសិន ទើបអាចកែប្រែបាន។');
      return false;
    }
    return commitUserEdit(prev => {
      const nextReports = {
        ...INITIAL_ADMIN_REPORTS,
        ...(prev.adminReports || {})
      };
      delete nextReports[reportKey];
      const keyStr = String(reportKey || '');
      const shouldRecomputeFinance =
        keyStr.startsWith('award-finance-') ||
        /^hourly-teacher-\d{4}-\d{2}$/.test(keyStr) ||
        keyStr.startsWith('exam-application-');
      const nextFinance = shouldRecomputeFinance
        ? recomputeLinkedFinance(
            prev.finance,
            prev.leaves,
            prev.idCards || INITIAL_ID_CARD_DATA,
            [],
            nextReports
          )
        : prev.finance;
      return {
        ...prev,
        adminReports: nextReports,
        finance: nextFinance
      };
    }, { permission: 'any', immediateSync: true });
  }, [commitUserEdit, isMonthLockedByRule]);

  const mutateMonth = useCallback((monthKey) => {
    // Auto-relock any temporarily unlocked old month when switching months (local navigation only — no cloud echo)
    setSessionUnlockedMonths([]);
    setSessionLockedMonths([]);
    setSummaryPeriodMode('month');
    setHourlyPeriodMode('month');
    setAppState(prev => ({
      ...prev,
      meta: {
        ...prev.meta,
        currentMonth: monthKey
      }
    }));
  }, []);

  const mutateTelegramConfig = useCallback((tgConfig) => {
    localEditVersionRef.current += 1;
    setAppState(prev => ({
      ...prev,
      meta: {
        ...prev.meta,
        telegramConfig: tgConfig,
        updatedAt: new Date().toISOString()
      }
    }));
  }, []);

  useEffect(() => {
    const handleOpenTgSettings = () => {
      if (permRef.current?.isOwner) {
        setIsApiKeyModalOpen(true);
      }
    };
    window.addEventListener('open-telegram-settings', handleOpenTgSettings);
    return () => window.removeEventListener('open-telegram-settings', handleOpenTgSettings);
  }, []);

  // Local navigation when switching between existing years (safe for View-Only users, never writes to Supabase)
  const mutateSelectYear = useCallback((targetYear) => {
    const cleanYr = String(targetYear || '').trim();
    if (!cleanYr) return;
    setSessionUnlockedMonths([]);
    setSessionLockedMonths([]);
    setAppState(prev => {
      const existingMonthsInYear = Array.from(new Set([
        ...Object.keys(prev.leaves || {}).filter(k => k.startsWith(`${cleanYr}-`) && isAcademicMonthKey(k)),
        ...Object.keys(prev.finance || {}).filter(k => k.startsWith(`${cleanYr}-`) && isAcademicMonthKey(k)),
        ...Object.keys(prev.idCards || {}).filter(k => k.startsWith(`${cleanYr}-`) && isAcademicMonthKey(k))
      ])).sort((a, b) => compareAcademicMonthKeys(b, a));
      const nextMonthKey = existingMonthsInYear[0] || `${cleanYr}-05`;
      return {
        ...prev,
        meta: {
          ...prev.meta,
          currentMonth: nextMonthKey
        }
      };
    });
  }, []);

  // Owner-only creation of a new academic year (persists availableYears & initial month bucket with updatedAt to Cloud)
  const mutateAddYear = useCallback((targetYear) => {
    const cleanYr = String(targetYear || '').trim();
    if (!cleanYr) return;
    setSessionUnlockedMonths([]);
    setSessionLockedMonths([]);
    commitUserEdit(prev => {
      const existingMonthsInYear = Array.from(new Set([
        ...Object.keys(prev.leaves || {}).filter(k => k.startsWith(`${cleanYr}-`) && isAcademicMonthKey(k)),
        ...Object.keys(prev.finance || {}).filter(k => k.startsWith(`${cleanYr}-`) && isAcademicMonthKey(k)),
        ...Object.keys(prev.idCards || {}).filter(k => k.startsWith(`${cleanYr}-`) && isAcademicMonthKey(k))
      ])).sort((a, b) => compareAcademicMonthKeys(b, a));

      const nextMonthKey = existingMonthsInYear[0] || `${cleanYr}-05`;
      const prevYears = Array.isArray(prev.meta?.availableYears) ? prev.meta.availableYears : [];
      const updatedYears = Array.from(new Set([...prevYears, cleanYr]));

      const nextLeaves = {
        ...prev.leaves,
        [nextMonthKey]: prev.leaves[nextMonthKey] || []
      };
      const rawNextFinance = {
        ...prev.finance,
        [nextMonthKey]: prev.finance[nextMonthKey] || { income: [], expense: [] }
      };
      const nextIdCards = prev.idCards || INITIAL_ID_CARD_DATA;
      const syncedFinance = recomputeLinkedFinance(
        rawNextFinance,
        nextLeaves,
        nextIdCards,
        [nextMonthKey],
        prev.adminReports
      );

      return {
        ...prev,
        leaves: nextLeaves,
        finance: syncedFinance,
        meta: {
          ...prev.meta,
          currentMonth: nextMonthKey,
          availableYears: updatedYears
        }
      };
    }, { permission: 'owner' });
  }, [commitUserEdit]);

  // 3. Queue & Upload Actions (Concurrent-Safe Auto-Scan & Sequential Review Pipeline)
  const queueRef = useRef(queue);
  const isWorkerRunningRef = useRef(false);

  useEffect(() => {
    queueRef.current = queue;
  }, [queue]);

  const updateQueueSafe = useCallback((updater) => {
    const prev = queueRef.current || [];
    const next = typeof updater === 'function' ? updater(prev) : updater;
    queueRef.current = next;
    setQueue(next);
  }, []);

  const processQueueWorker = useCallback(async () => {
    if (isWorkerRunningRef.current) return;
    isWorkerRunningRef.current = true;
    setScanInProgress(true);
    setIsProcessing(true);

    try {
      // Zero-wait local training dataset (never blocks Mobile 900ms waiting on Supabase!)
      // Cloud training refreshes silently in the background and updates batchTrainingDataset if ready in time.
      let batchTrainingDataset = getStoredTrainingDataset();
      if (navigator.onLine) {
        fetchTrainingFromCloud()
          .then(cloudMerged => {
            if (Array.isArray(cloudMerged) && cloudMerged.length > 0) {
              batchTrainingDataset = cloudMerged;
            }
          })
          .catch(() => {});
      }

      // Synchronously claim the next 'pending' item and mark it 'processing' before any await
      // so parallel worker lanes never pick the same item twice.
      const claimNextPendingItem = () => {
        const currentList = queueRef.current || [];
        const nextItem = currentList.find(q => q.status === 'pending');
        if (!nextItem) return null;
        const startedAt = Date.now();
        updateQueueSafe(prev => prev.map(q => q.id === nextItem.id ? {
          ...q,
          status: 'processing',
          scanStartedAt: startedAt,
          scanStage: 'orient',
          error: null
        } : q));
        return nextItem;
      };

      const processSingleQueueItem = async (nextItem) => {
        const itemId = nextItem.id;
        const targetFile = nextItem.file;
        const targetDocType = nextItem.docTypeHint || 'auto';
        const oldBlobUrl = (nextItem.previewUrl && nextItem.previewUrl.startsWith('blob:')) ? nextItem.previewUrl : '';

        // 2. Orientation check:
        //    - Mobile (/mobile): instant on-device 2-format check (~0.1s, 0 Gemini calls, max 1800px!)
        //      * Format 1 (upright full page) -> keep 0°
        //      * Format 2 (sideways top-half) -> rotate 270°
        //      * Unknown (dark/blank/non-doc) -> reject immediately without calling Gemini
        //    - PC: existing AI 4-candidate orientation check
        let orientedDataUrl = nextItem.previewUrl;
        let preResolvedDocType = '';
        let preRouterError = '';
        let preRouterTrace = [];
        let preRouterMs = 0;
        let preReadMs = 0;
        let preCompressMs = 0;
        let preCompressed = false;
        let precomputedImageHash = '';
        let mobileRejectedEarly = false;
        // Mobile Format-2 (sideways) guard: remember the original photo so a receipt that was
        // wrongly rotated 270° (vertical table borders look like sideways text) can be restored after OCR.
        let mobileOriginalDataUrl = '';
        let mobileSidewaysRotated = false;
        let deferredBlobUrlToRevoke = '';
        try {
          if (targetFile) {
            const tRead0 = Date.now();
            const { dataUrl: rawFileDataUrl } = await fileToBase64(targetFile);
            preReadMs = Date.now() - tRead0;
            // Shrink 4-12MB raw phone camera photos ONCE up front so mobile RAM & decoders stay fast!
            let dataUrl = rawFileDataUrl;
            if ((targetFile.size || 0) > 350 * 1024) {
              const tComp0 = Date.now();
              const compressedEarly = await compressImageForOCR(rawFileDataUrl, targetFile.size || 0, targetFile.type || 'image/jpeg');
              preCompressMs = Date.now() - tComp0;
              if (compressedEarly?.dataUrl) {
                dataUrl = compressedEarly.dataUrl;
                preCompressed = true;
              }
            }
            if (isMobile) {
              const mobileCheck = await classifyMobileCapture(dataUrl, targetDocType);
              if (mobileCheck.format === 'unknown') {
                mobileRejectedEarly = true;
                const rejectMsg = targetDocType === 'leave'
                  ? 'ប្រព័ន្ធមិនស្គាល់ទម្រង់រូបនេះទេ (រូបងងឹត ព្រិល ឬមិនមែនជាក្រដាសច្បាប់)។ សូមថតម្ដងទៀតតាមទម្រង់ទី ១ ឬទី ២។'
                  : 'ប្រព័ន្ធមិនអាចសម្គាល់ឯកសារបានទេ (រូបងងឹតខ្លាំង ឬព្រិលខ្លាំង)។ សូមថតឱ្យច្បាស់ម្ដងទៀត។';
                updateQueueSafe(prev => prev.map(q => q.id === itemId ? {
                  ...q,
                  previewUrl: dataUrl,
                  status: 'unrecognized',
                  scanStage: null,
                  error: rejectMsg,
                  processedData: {
                    detectedType: targetDocType === 'finance' ? 'finance' : 'leave',
                    unrecognizedFormat: true,
                    unrecognizedReason: rejectMsg,
                    leaveItems: [],
                    financeItems: []
                  }
                } : q));
              } else if (mobileCheck?.dataUrl) {
                orientedDataUrl = mobileCheck.dataUrl;
                if (mobileCheck.format === 'sideways_half') {
                  mobileOriginalDataUrl = dataUrl;
                  mobileSidewaysRotated = true;
                  preCompressed = false;
                  deferredBlobUrlToRevoke = oldBlobUrl;
                } else {
                  updateQueueSafe(prev => prev.map(q => q.id === itemId ? {
                    ...q,
                    previewUrl: orientedDataUrl
                  } : q));
                  if (oldBlobUrl) {
                    try { URL.revokeObjectURL(oldBlobUrl); } catch { /* ignore */ }
                  }
                }
              }
            } else {
              // PC Optimization: check AI Flywheel Memory BEFORE calling Gemini Router (0 API calls for previously verified photos!)
              let hasVerifiedMemoryHit = false;
              try {
                const quickHash = await computeImageFingerprint(dataUrl);
                precomputedImageHash = quickHash;
                let memHit = matchByImageFingerprint(quickHash, batchTrainingDataset);
                if (!memHit && targetFile?.name && !isBareGenericCameraFilename(targetFile.name) && Array.isArray(batchTrainingDataset)) {
                  const cleanTargetName = normalizeOriginalFilename(targetFile.name)
                    .toLowerCase()
                    .replace(/\s*\(\d+\)\s*(?=\.[^.]+$|$)/, '')
                    .trim();
                  memHit = batchTrainingDataset.find(s => {
                    const sOrig = normalizeOriginalFilename(s.originalFileName || s.fileName || '')
                      .toLowerCase()
                      .replace(/\s*\(\d+\)\s*(?=\.[^.]+$|$)/, '')
                      .trim();
                    return sOrig && !isBareGenericCameraFilename(sOrig) && sOrig === cleanTargetName;
                  }) || null;
                }
                if (memHit && memHit.groundTruth) {
                  const isLeaveMem = memHit.docType !== 'finance';
                  if (!isLeaveMem || (memHit.groundTruth.name && String(memHit.groundTruth.name).trim())) {
                    hasVerifiedMemoryHit = true;
                  }
                }
              } catch {
                hasVerifiedMemoryHit = false;
              }

              if (hasVerifiedMemoryHit) {
                orientedDataUrl = dataUrl;
                updateQueueSafe(prev => prev.map(q => q.id === itemId ? {
                  ...q,
                  previewUrl: dataUrl,
                  scanStage: 'ocr'
                } : q));
                if (oldBlobUrl) {
                  try { URL.revokeObjectURL(oldBlobUrl); } catch { /* ignore */ }
                }
              } else {
                const tRouter0 = Date.now();
                const oriented = await autoOrientDocumentImage(dataUrl, targetDocType, apiKey);
                preRouterMs = Date.now() - tRouter0;
                preResolvedDocType = oriented?.detectedDocType || '';
                preRouterError = oriented?.routerError || '';
                preRouterTrace = oriented?.routerTrace || [];
                if (oriented?.rotatedDegrees) {
                  precomputedImageHash = '';
                  preCompressed = false;
                }
                if (oriented?.dataUrl) {
                  orientedDataUrl = oriented.dataUrl;
                  updateQueueSafe(prev => prev.map(q => q.id === itemId ? {
                    ...q,
                    previewUrl: orientedDataUrl,
                    scanStage: 'ocr'
                  } : q));
                  if (oldBlobUrl) {
                    try { URL.revokeObjectURL(oldBlobUrl); } catch { /* ignore */ }
                  }
                }
              }
            }
          }
        } catch (e) {
          console.warn('Pre-orientation fallback for item', itemId, e);
        }

        if (mobileRejectedEarly) {
          return;
        }

        // 3. AI OCR Recognition (Isolated Leave vs Finance Engines)
        const itemScanStart = Date.now();
        try {
          const res = await processUploadedImage(targetFile, {
            docTypeHint: targetDocType,
            resolvedDocType: preResolvedDocType,
            preRouterError,
            preRouterTrace,
            preRouterMs,
            preReadMs,
            preCompressMs,
            precomputedImageHash,
            preCompressed,
            apiKey,
            studentMaster: appState.studentMaster,
            allLeaves: appState.leaves,
            preOrientedDataUrl: (orientedDataUrl && orientedDataUrl.startsWith('data:')) ? orientedDataUrl : '',
            isMobileCapture: isMobile,
            prefetchedTrainingDataset: batchTrainingDataset,
            onStageChange: (stage) => {
              updateQueueSafe(prev => prev.map(q => q.id === itemId ? { ...q, scanStage: stage } : q));
            },
            onOrientedPreview: isMobile
              ? (newPreviewUrl) => {
                  if (newPreviewUrl) {
                    orientedDataUrl = newPreviewUrl;
                    updateQueueSafe(prev => prev.map(q => q.id === itemId ? { ...q, previewUrl: newPreviewUrl } : q));
                  }
                }
              : null
          });

          // Receipt Orientation Restore: the local Mobile check rotated this photo 270° as a sideways
          // leave slip, but OCR says it is a finance receipt → pick the true upright angle from the ORIGINAL
          // photo (AI 4-candidate check), fallback to Gemini's own rotate hint, and never leave it sideways.
          let finalPreviewUrl = res.previewUrl || orientedDataUrl;
          const resolvedType = res.result?.detectedType;
          if (mobileSidewaysRotated && mobileOriginalDataUrl && resolvedType === 'finance') {
            try {
              const upright = await detectUprightRotationWithAI(mobileOriginalDataUrl, apiKey || getStoredApiKey());
              let restoreDegrees;
              if (upright) {
                restoreDegrees = upright.degrees;
              } else {
                const geminiHint = Number(res.result?.rotateClockwiseDegrees) || 0;
                restoreDegrees = [90, 180, 270].includes(geminiHint) ? (270 + geminiHint) % 360 : 0;
              }
              if (restoreDegrees === 0) {
                const compressed = await compressImageForOCR(mobileOriginalDataUrl, targetFile?.size || 0, 'image/jpeg');
                finalPreviewUrl = compressed?.dataUrl || mobileOriginalDataUrl;
              } else {
                const rotated = await rotateImageDataUrl(mobileOriginalDataUrl, restoreDegrees, 1800);
                finalPreviewUrl = rotated?.dataUrl || finalPreviewUrl;
              }
              console.log(`🧾 [Receipt Orientation Restore] finance receipt → upright at ${restoreDegrees}° (${upright ? 'AI' : 'hint'})`);
            } catch (orientErr) {
              console.warn('Receipt orientation restore failed, keeping scanned preview', orientErr);
            }
          }
          if (deferredBlobUrlToRevoke) {
            try { URL.revokeObjectURL(deferredBlobUrlToRevoke); } catch { /* ignore */ }
            deferredBlobUrlToRevoke = '';
          }

          const isUnrecognized = Boolean(isMobile && (res.unrecognizedFormat || res.result?.unrecognizedFormat));
          const unrecognizedReason = res.unrecognizedReason || res.result?.unrecognizedReason || '';
          const slimRawScan = res ? { ...res, previewUrl: undefined } : null;

          updateQueueSafe(prev => prev.map(q => {
            if (q.id !== itemId) return q;
            return {
              ...q,
              previewUrl: finalPreviewUrl || q.previewUrl,
              status: isUnrecognized ? 'unrecognized' : 'processed',
              scanStage: null,
              error: isUnrecognized ? unrecognizedReason : null,
              imageHash: res.imageHash || res.result?.imageHash || '',
              processedData: {
                ...(res.result || {}),
                unrecognizedFormat: isUnrecognized,
                unrecognizedReason,
                imageHash: res.imageHash || res.result?.imageHash || '',
                initialOcrName: res.result?.initialOcrName || res.result?.leaveItems?.[0]?.initialOcrName || '',
                initialFinanceItems: res.result?.initialFinanceItems || res.result?.financeItems || [],
                rawScan: slimRawScan
              }
            };
          }));
        } catch (err) {
          console.error('Error processing queue item', itemId, err);
          const khmerMsg = formatKhmerScanError(err);
          reportScanDiagnosticIfNeeded({
            ok: false,
            isMobile,
            fileName: targetFile?.name || nextItem.fileName || '',
            mimeType: targetFile?.type || '',
            originalBytes: targetFile?.size || nextItem.fileSize || 0,
            compressedBytes: 0,
            docType: preResolvedDocType || targetDocType,
            processingMode: 'exception',
            totalMs: Date.now() - itemScanStart + preReadMs + preCompressMs + preRouterMs,
            timings: { readMs: preReadMs, compressMs: preCompressMs, routerMs: preRouterMs },
            routerTrace: preRouterTrace,
            ocrTrace: err?.attemptsTrace || [],
            errorKind: err?.scanErrorKind || 'exception',
            userErrorMessage: khmerMsg,
            rawError: err?.message || String(err || '')
          });
          updateQueueSafe(prev => prev.map(q => q.id === itemId ? {
            ...q,
            status: 'error',
            scanStage: null,
            error: khmerMsg
          } : q));
        }
      };

      // Mobile uses CONCURRENCY = 1 so weak 4G uplinks upload each photo at full speed without mutual timeouts;
      // PC keeps CONCURRENCY = 2 for fast broadband batch uploads.
      const CONCURRENCY = isMobile ? 1 : 2;
      const runWorkerLane = async () => {
        while (true) {
          const nextItem = claimNextPendingItem();
          if (!nextItem) break;
          await processSingleQueueItem(nextItem);
        }
      };

      while ((queueRef.current || []).some(q => q.status === 'pending')) {
        await Promise.all(
          Array.from({ length: CONCURRENCY }, () => runWorkerLane())
        );
      }
    } finally {
      isWorkerRunningRef.current = false;
      setScanInProgress(false);
      // If new pending items arrived while finishing, loop again
      const hasMorePending = (queueRef.current || []).some(q => q.status === 'pending');
      if (hasMorePending) {
        setTimeout(() => {
          processQueueWorker();
        }, 50);
      } else {
        setIsProcessing(false);
      }
    }
  }, [apiKey, appState.studentMaster, appState.leaves, isMobile, updateQueueSafe]);

  const handleAddToQueue = useCallback((files, docTypeHint) => {
    switchActiveTab('upload');

    // Instantly enroll all files into queue with object URLs and pending status
    const newItems = files.map((file, idx) => ({
      id: `q-${Date.now()}-${idx}-${Math.random().toString(36).substr(2, 6)}`,
      file,
      fileName: file.name,
      fileSize: file.size,
      docTypeHint,
      previewUrl: URL.createObjectURL(file),
      status: 'pending',
      processedData: null
    }));

    // Atomically prepend new items so user sees them appear immediately on top
    updateQueueSafe(prev => [...newItems, ...prev]);

    // Kick off worker safely
    setTimeout(() => {
      processQueueWorker();
    }, 10);
  }, [switchActiveTab, updateQueueSafe, processQueueWorker]);

  const revokeBlobUrl = useCallback((url) => {
    if (typeof url === 'string' && url.startsWith('blob:')) {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // ignore revoke error
      }
    }
  }, []);

  useEffect(() => () => {
    (queueRef.current || []).forEach((it) => revokeBlobUrl(it?.previewUrl));
  }, [revokeBlobUrl]);

  const handleRetakeQueueItem = useCallback((id, newFile) => {
    if (!newFile) return;
    updateQueueSafe(prev => prev.map(item => {
      if (item.id !== id) return item;
      revokeBlobUrl(item.previewUrl);
      return {
        ...item,
        file: newFile,
        fileName: newFile.name,
        fileSize: newFile.size,
        previewUrl: URL.createObjectURL(newFile),
        status: 'pending',
        error: null,
        processedData: null
      };
    }));

    setTimeout(() => {
      processQueueWorker();
    }, 10);
  }, [updateQueueSafe, processQueueWorker, revokeBlobUrl]);

  const handleRetryQueueItem = useCallback((id) => {
    if (!id) return;
    updateQueueSafe(prev => prev.map(item => item.id === id ? {
      ...item,
      status: 'pending',
      scanStage: null,
      error: null,
      processedData: null
    } : item));

    setTimeout(() => {
      processQueueWorker();
    }, 10);
  }, [updateQueueSafe, processQueueWorker]);

  const handleRotateQueueItem = async (id, degreesClockwise = 90) => {
    const currentList = queueRef.current || queue;
    const target = currentList.find(q => q.id === id);
    if (!target || !target.previewUrl) return;

    try {
      const rotated = await rotateImageDataUrl(target.previewUrl, degreesClockwise);
      if (!rotated?.dataUrl) return;

      // Immediately update previewUrl so user sees the rotated image right away (revoking replaced blob URL)
      revokeBlobUrl(target.previewUrl);
      updateQueueSafe(prev => prev.map(item => item.id === id ? {
        ...item,
        previewUrl: rotated.dataUrl,
        status: 'processing',
        scanStartedAt: Date.now(),
        scanStage: 'ocr',
        error: null
      } : item));

      // Re-run OCR on the newly rotated upright image (skipOrientRetry: true so manual rotation is respected)
      const knownType = target.processedData?.detectedType;
      const effectiveRotateHint = (knownType === 'leave' || knownType === 'finance')
        ? knownType
        : target.docTypeHint;
      const res = await processUploadedImage(target.file, {
        docTypeHint: effectiveRotateHint,
        apiKey,
        studentMaster: appState.studentMaster,
        allLeaves: appState.leaves,
        preOrientedDataUrl: rotated.dataUrl,
        skipOrientRetry: true,
        isMobileCapture: isMobile,
        prefetchedTrainingDataset: getStoredTrainingDataset(),
        onStageChange: (stage) => {
          updateQueueSafe(prev => prev.map(item => item.id === id ? { ...item, scanStage: stage } : item));
        }
      });

      const slimRawScan = res ? { ...res, previewUrl: undefined } : null;

      updateQueueSafe(prev => prev.map(item => item.id === id ? {
        ...item,
        previewUrl: res.previewUrl || rotated.dataUrl,
        status: 'processed',
        scanStage: null,
        error: null,
        imageHash: res.imageHash || res.result?.imageHash || '',
        processedData: {
          ...(res.result || {}),
          unrecognizedFormat: false,
          unrecognizedReason: '',
          imageHash: res.imageHash || res.result?.imageHash || '',
          initialOcrName: res.result?.initialOcrName || res.result?.leaveItems?.[0]?.initialOcrName || '',
          initialFinanceItems: res.result?.initialFinanceItems || res.result?.financeItems || [],
          rawScan: slimRawScan
        }
      } : item));
    } catch (err) {
      console.error('Error rotating queue item:', err);
      updateQueueSafe(prev => prev.map(item => item.id === id ? {
        ...item,
        status: 'error',
        scanStage: null,
        error: formatKhmerScanError(err)
      } : item));
    }
  };

  const handleRemoveFromQueue = (id) => {
    updateQueueSafe(prev => {
      const removed = prev.find(item => item.id === id);
      if (removed) revokeBlobUrl(removed.previewUrl);
      return prev.filter(item => item.id !== id);
    });
  };

  const handleClearQueue = () => {
    updateQueueSafe(prev => {
      (prev || []).forEach(item => revokeBlobUrl(item?.previewUrl));
      return [];
    });
  };

  const handleUpdateQueueItem = (id, updates) => {
    updateQueueSafe(prev => prev.map(item => {
      if (item.id === id) {
        return {
          ...item,
          ...updates
        };
      }
      return item;
    }));
  };

  const handleSetAllQueueLeaveDates = (targetDateStr) => {
    if (!targetDateStr) return;
    updateQueueSafe(prev => prev.map(qItem => {
      if (qItem.status !== 'processed') return qItem;
      const res = qItem.processedData?.result || qItem.processedData || {};
      const rawType = qItem.processedData?.detectedType || res.detectedType || qItem.docTypeHint || 'leave';
      const resolvedType = rawType === 'auto' ? 'leave' : rawType;
      if (resolvedType !== 'leave') return qItem;
      const baseLeave = qItem.processedData?.leaveItems?.[0] || res.leaveItems?.[0] || {
        name: '',
        grade: '៣',
        reason: 'ការងារផ្ទាល់ខ្លួន',
        duration: '១ថ្ងៃ',
        note: ''
      };
      return {
        ...qItem,
        processedData: {
          ...qItem.processedData,
          detectedType: 'leave',
          leaveItems: [{ ...baseLeave, date: targetDateStr }]
        }
      };
    }));
  };

  const handleProcessQueue = useCallback(() => {
    processQueueWorker();
  }, [processQueueWorker]);

  const handleApproveQueueItem = ({ type, item, queueId, rawOcr, imagePreview, fileName, fileSize, imageHash }) => {
    // 1. Add to active monthly table
    let finalItem = item;
    let savedOk = false;
    if (type === 'leave') {
      let cleanDate = String(item.date || '').trim();
      cleanDate = cleanDate.replace(/2024/g, activeYear).replace(/២០២៤/g, toKhmerDigits(activeYear));
      if (cleanDate.includes('ដល់') || (!/^\d{4}-\d{1,2}-\d{1,2}$/.test(cleanDate) && cleanDate.includes('-'))) {
        const parts = cleanDate.split(/ដល់|-/);
        if (parts[0] && parts[0].trim().length >= 6) {
          cleanDate = parts[0].trim();
        }
      }
      finalItem = { ...item, date: cleanDate };
      savedOk = mutateLeaves([...currentLeaves, finalItem]);
    } else {
      const rawFinanceItems = rawOcr?.financeItems;
      if (Array.isArray(rawFinanceItems) && rawFinanceItems.length > 1) {
        let updatedFin = {
          ...currentFinance,
          income: [...(currentFinance.income || [])],
          expense: [...(currentFinance.expense || [])]
        };
        rawFinanceItems.forEach((f, idx) => {
          const sec = f.category === 'income' ? 'income' : 'expense';
          updatedFin[sec].push({
            id: `fin-${Date.now()}-${idx}-${Math.random().toString(36).substr(2, 4)}`,
            category: sec,
            desc: f.desc?.trim() || 'ទំនិញ/សេវា',
            qty: f.qty || '1',
            unitPrice: Number(f.unitPrice) || 0,
            total: Number(f.total) || 0,
            currency: normalizeCurrency(f.currency),
            note: f.note || ''
          });
        });
        savedOk = mutateFinance(updatedFin);
        finalItem = { items: rawFinanceItems };
      } else {
        const section = item.category === 'income' ? 'income' : 'expense';
        savedOk = mutateFinance({
          ...currentFinance,
          [section]: [...(currentFinance[section] || []), item]
        });
      }
    }

    // Abort queue removal & training log if commit was rejected (e.g. locked month or View-Only)
    if (!savedOk) return;

    // 2. AI Flywheel: Harvest ONLY verified, non-blank ground-truth pairs (NEVER let failed/blank scans poison cloud memory!)
    const isBlankFailedScan = Boolean(rawOcr?.isOfflineNoScan || rawOcr?.unrecognizedFormat);
    const hasRealLeaveName = type === 'leave' && Boolean(finalItem?.name && String(finalItem.name).trim() && String(finalItem.name).trim() !== 'សមណសិស្ស');
    const hasRealFinance = type === 'finance' && (
      Array.isArray(finalItem?.items)
        ? finalItem.items.some(f => (f?.desc && String(f.desc).trim()) || Number(f?.total) > 0)
        : Boolean((finalItem?.desc && String(finalItem.desc).trim() && finalItem.desc !== 'ទំនិញ/សេវា') || Number(finalItem?.total) > 0)
    );
    if (!isBlankFailedScan && (hasRealLeaveName || hasRealFinance)) {
      const resolvedHash = imageHash || rawOcr?.imageHash || rawOcr?.rawScan?.imageHash || '';
      const resolvedRawName = rawOcr?.initialOcrName || rawOcr?.leaveItems?.[0]?.initialOcrName || '';
      const resolvedRawFinanceItems = type === 'finance'
        ? (rawOcr?.initialFinanceItems || rawOcr?.rawScan?.result?.initialFinanceItems || rawOcr?.rawScan?.result?.financeItems || undefined)
        : undefined;
      const sample = {
        id: `train-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
        fileName: fileName || 'sample',
        originalFileName: fileName || 'sample',
        fileSize: fileSize || rawOcr?.rawScan?.fileSize || undefined,
        imageHash: resolvedHash || undefined,
        rawOcrName: resolvedRawName || undefined,
        rawOcrFinanceItems: resolvedRawFinanceItems,
        docType: type,
        timestamp: new Date().toISOString(),
        rawOcr: rawOcr || null,
        groundTruth: finalItem,
        imagePreview: imagePreview || null
      };
      const updatedDataset = saveTrainingSample(sample);
      setTrainingCount(updatedDataset.length);
    }

    // 3. Remove approved item from queue safely & revoke its object URL
    updateQueueSafe(prev => {
      const approved = prev.find(q => q.id === queueId);
      if (approved) revokeBlobUrl(approved.previewUrl);
      const remainingQueue = prev.filter(q => q.id !== queueId);
      // 4. If all items in queue are approved, navigate to table tab
      if (remainingQueue.length === 0) {
        if (type === 'leave') {
          switchActiveTab('leave');
        } else {
          switchActiveTab('finance');
        }
      }
      return remainingQueue;
    });
  };

  const handleApproveSingleItem = (qItem) => {
    const rawType = qItem.processedData?.detectedType || qItem.docTypeHint || 'leave';
    const type = rawType === 'auto' ? 'leave' : rawType;
    const itemHash = qItem.imageHash || qItem.processedData?.imageHash || qItem.processedData?.rawScan?.imageHash || '';
    if (type === 'leave') {
      const l = qItem.processedData?.leaveItems?.[0] || {};
      handleApproveQueueItem({
        type: 'leave',
        item: {
          id: `leave-${Date.now()}`,
          name: l.name?.trim() || 'សមណសិស្ស',
          grade: l.grade || '៣',
          reason: l.reason || 'ការងារផ្ទាល់ខ្លួន',
          duration: parseDurationShorthand(l.duration) || '១ថ្ងៃ',
          date: l.date || new Date().toLocaleDateString('en-GB'),
          note: l.note || ''
        },
        queueId: qItem.id,
        rawOcr: qItem.processedData,
        imagePreview: qItem.previewUrl,
        fileName: qItem.fileName,
        fileSize: qItem.fileSize,
        imageHash: itemHash
      });
    } else {
      const f = qItem.processedData?.financeItems?.[0] || {};
      handleApproveQueueItem({
        type: 'finance',
        item: {
          id: `fin-${Date.now()}`,
          category: f.category || 'expense',
          desc: f.desc?.trim() || 'ទំនិញ/សេវា',
          qty: f.qty || '1',
          unitPrice: Number(f.unitPrice) || 0,
          total: Number(f.total) || 0,
          currency: normalizeCurrency(f.currency),
          note: f.note || ''
        },
        queueId: qItem.id,
        rawOcr: qItem.processedData,
        imagePreview: qItem.previewUrl,
        fileName: qItem.fileName,
        fileSize: qItem.fileSize,
        imageHash: itemHash
      });
    }
  };

  const handleApproveAllQueue = () => {
    const readyItems = queue.filter(q => q.status === 'processed' && !q.processedData?.isOfflineNoScan && !q.processedData?.unrecognizedFormat);
    if (readyItems.length === 0) return;

    let newLeaves = [...currentLeaves];
    let newFinance = {
      ...currentFinance,
      income: [...(currentFinance.income || [])],
      expense: [...(currentFinance.expense || [])]
    };
    const batchSamples = [];

    readyItems.forEach(qItem => {
      const rawType = qItem.processedData?.detectedType || qItem.docTypeHint || 'leave';
      const type = rawType === 'auto' ? 'leave' : rawType;
      const itemHash = qItem.imageHash || qItem.processedData?.imageHash || qItem.processedData?.rawScan?.imageHash || '';
      const resolvedRawName = qItem.processedData?.initialOcrName || qItem.processedData?.leaveItems?.[0]?.initialOcrName || '';
      if (type === 'leave') {
        const l = qItem.processedData?.leaveItems?.[0] || {};
        let cleanDate = String(l.date || new Date().toLocaleDateString('en-GB')).trim();
        cleanDate = cleanDate.replace(/2024/g, activeYear).replace(/២០២៤/g, toKhmerDigits(activeYear));
        if (cleanDate.includes('ដល់') || cleanDate.includes('-')) {
          const parts = cleanDate.split(/ដល់|-/);
          if (parts[0] && parts[0].trim().length >= 6) {
            cleanDate = parts[0].trim();
          }
        }
        const leaveRecord = {
          id: `leave-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
          name: l.name?.trim() || 'សមណសិស្ស',
          grade: l.grade || '៣',
          reason: l.reason || 'ការងារផ្ទាល់ខ្លួន',
          duration: parseDurationShorthand(l.duration) || '១ថ្ងៃ',
          date: cleanDate,
          note: l.note || ''
        };
        newLeaves.push(leaveRecord);
        if (l.name && String(l.name).trim() && String(l.name).trim() !== 'សមណសិស្ស') {
          batchSamples.push({
            id: `train-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
            fileName: qItem.fileName,
            originalFileName: qItem.fileName,
            fileSize: qItem.fileSize,
            imageHash: itemHash || undefined,
            rawOcrName: resolvedRawName || undefined,
            docType: 'leave',
            timestamp: new Date().toISOString(),
            groundTruth: leaveRecord
          });
        }
      } else {
        const rawFinanceItems = qItem.processedData?.financeItems;
        if (Array.isArray(rawFinanceItems) && rawFinanceItems.length > 0) {
          rawFinanceItems.forEach((f, fIdx) => {
            const cat = f.category === 'income' ? 'income' : 'expense';
            const finRecord = {
              id: `fin-${Date.now()}-${fIdx}-${Math.random().toString(36).substr(2, 5)}`,
              category: cat,
              desc: f.desc?.trim() || 'ទំនិញ/សេវា',
              qty: f.qty || '1',
              unitPrice: Number(f.unitPrice) || 0,
              total: Number(f.total) || 0,
              currency: normalizeCurrency(f.currency),
              note: f.note || ''
            };
            newFinance[cat].push(finRecord);
          });
          if (rawFinanceItems.some(f => (f?.desc && String(f.desc).trim()) || Number(f?.total) > 0)) {
            batchSamples.push({
              id: `train-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
              fileName: qItem.fileName,
              originalFileName: qItem.fileName,
              fileSize: qItem.fileSize,
              imageHash: itemHash || undefined,
              rawOcrFinanceItems: qItem.processedData?.initialFinanceItems || qItem.processedData?.rawScan?.result?.financeItems || undefined,
              docType: 'finance',
              timestamp: new Date().toISOString(),
              groundTruth: { items: rawFinanceItems }
            });
          }
        }
      }
    });

    const addedLeavesCount = newLeaves.length - currentLeaves.length;
    const addedFinCount =
      (newFinance.income.length - (currentFinance.income?.length || 0)) +
      (newFinance.expense.length - (currentFinance.expense?.length || 0));

    let leavesOk = true;
    let finOk = true;
    if (addedLeavesCount > 0) {
      leavesOk = mutateLeaves(newLeaves);
    }
    if (addedFinCount > 0 && leavesOk) {
      finOk = mutateFinance(newFinance);
    }
    if (!leavesOk || !finOk) return;

    if (batchSamples.length > 0) {
      const updatedDataset = saveTrainingBatch(batchSamples);
      setTrainingCount(updatedDataset.length);
    }
    const approvedIds = new Set(readyItems.map(q => q.id));
    updateQueueSafe(prev => {
      prev.forEach(q => {
        if (approvedIds.has(q.id)) revokeBlobUrl(q.previewUrl);
      });
      return prev.filter(q => !approvedIds.has(q.id));
    });
    if (readyItems.length === queue.length) {
      switchActiveTab(addedLeavesCount === 0 && addedFinCount > 0 ? 'finance' : 'leave');
    }
  };

  // 4. Backup & Restore
  const handleExportBackup = useCallback(() => {
    exportBackup(appStateRef.current);
  }, []);

  const handleImportBackup = useCallback(async (file) => {
    if (!permRef.current?.isOwner) {
      alert('មានតែ Owner ប៉ុណ្ណោះដែលអាចបញ្ចូលទិន្នន័យបម្រុងទុក (Backup) បាន។');
      return;
    }
    try {
      const restored = await importBackup(file);
      undoStackRef.current = [...undoStackRef.current, appStateRef.current].slice(-20);
      localEditVersionRef.current += 1;
      setAppState({
        ...restored,
        meta: { ...(restored.meta || {}), updatedAt: new Date().toISOString() }
      });
      alert('បានបញ្ចូលទិន្នន័យបម្រុងទុកដោយជោគជ័យ!');
    } catch (err) {
      alert('មានបញ្ហាក្នុងការអាន File Backup: ' + err.message);
    }
  }, []);

  const applyDynamicPrintPageCssOnly = useCallback(() => {
    if (typeof document === 'undefined') return;

    const isPrintableActive = (el) => {
      if (!el) return false;
      if (el.closest('.no-print') || el.closest('.admin-a4-measure-probe')) return false;
      if (el.closest('.offscreen-print-container') || el.closest('.pc-offscreen-print-container')) return true;
      return el.offsetParent !== null || el.getClientRects().length > 0;
    };

    const hideBrowserMarginBoxes =
      '@top-left { content: ""; } @top-center { content: ""; } @top-right { content: ""; } ' +
      '@bottom-left { content: ""; } @bottom-center { content: ""; } @bottom-right { content: ""; }';

    const stageEl = document.getElementById('agy-unified-print-stage');
    const activeSheets = Array.from(document.querySelectorAll('.admin-a4-page-sheet')).filter(isPrintableActive);
    // Use @page { margin: 0 } universally so Edge/Chrome NEVER stamp Date/Title/URL headers & footers;
    // real 14mm/12mm (Portrait) & 15mm (Landscape) repeating margins are supplied by .print-margin-frame / print stage
    let pageCss = `@page { size: A4 portrait; margin: 0; ${hideBrowserMarginBoxes} }`;
    let includeNamedPages = false;

    if (stageEl && stageEl.classList.contains('is-mixed-stage')) {
      includeNamedPages = true;
      pageCss = `@page { size: A4 landscape; margin: 0; ${hideBrowserMarginBoxes} }`;
    } else if (stageEl && stageEl.classList.contains('is-landscape-stage')) {
      pageCss = `@page { size: A4 landscape; margin: 0; ${hideBrowserMarginBoxes} }`;
    } else if (stageEl && stageEl.classList.contains('is-portrait-stage')) {
      pageCss = `@page { size: A4 portrait; margin: 0; ${hideBrowserMarginBoxes} }`;
    } else if (activeSheets.length > 0) {
      const isLandscapeSheet = activeSheets.some(
        el => el.dataset?.orientation === 'landscape' || el.classList.contains('printable-document-landscape')
      );
      const isLetter = activeSheets.some(el => el.dataset?.pageFormat === 'letter');
      pageCss = isLandscapeSheet
        ? `@page { size: A4 landscape; margin: 0; ${hideBrowserMarginBoxes} }`
        : isLetter
          ? `@page { size: letter portrait; margin: 0; ${hideBrowserMarginBoxes} }`
          : `@page { size: A4 portrait; margin: 0; ${hideBrowserMarginBoxes} }`;
    } else {
      const activeLandscapes = Array.from(
        document.querySelectorAll('.printable-document-landscape, [data-orientation="landscape"]')
      ).filter(isPrintableActive);
      if (activeLandscapes.length > 0) {
        const multiWrap = activeLandscapes[0]?.closest('[data-multi-printable-docs="true"]');
        if (multiWrap) {
          const hasPortraitSibling = Array.from(multiWrap.querySelectorAll('.printable-document')).some(
            el => !el.classList.contains('printable-document-landscape') && el.dataset?.orientation !== 'landscape'
          );
          if (hasPortraitSibling) includeNamedPages = true;
        }
        pageCss = `@page { size: A4 landscape; margin: 0; ${hideBrowserMarginBoxes} }`;
      }
    }

    let styleEl = document.getElementById('dynamic-print-page-style');
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'dynamic-print-page-style';
      document.head.appendChild(styleEl);
    }
    const namedPagesCss = includeNamedPages
      ? `@page agy-portrait { size: A4 portrait; margin: 0; ${hideBrowserMarginBoxes} } ` +
        `@page agy-landscape { size: A4 landscape; margin: 0; ${hideBrowserMarginBoxes} } `
      : '';
    // Emit pure single-orientation @page for single-orientation docs (prevents Chrome/Edge jumping to Portrait on Landscape docs)
    const nextCss = `${namedPagesCss}${pageCss}`;
    if (styleEl.textContent !== nextCss) {
      styleEl.textContent = nextCss;
    }
  }, []);

  const syncDynamicPrintPageRule = useCallback(() => {
    if (typeof document === 'undefined') return;
    // Build discrete per-page sheets synchronously for unified PC & Mobile pagination
    syncMobilePaginatedPrintStage();
    applyDynamicPrintPageCssOnly();
  }, [applyDynamicPrintPageCssOnly]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    let afterPrintTimer = 0;
    const handleAfterPrint = () => {
      const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
      const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      if (isIOS) {
        // On iOS Safari, afterprint can fire early before AirPrint dismissal; defer cleanup safely
        return;
      }
      clearTimeout(afterPrintTimer);
      afterPrintTimer = window.setTimeout(() => {
        clearMobilePaginatedPrintStage();
        applyDynamicPrintPageCssOnly();
      }, 120);
    };
    window.addEventListener('beforeprint', syncDynamicPrintPageRule);
    window.addEventListener('afterprint', handleAfterPrint);
    return () => {
      clearTimeout(afterPrintTimer);
      window.removeEventListener('beforeprint', syncDynamicPrintPageRule);
      window.removeEventListener('afterprint', handleAfterPrint);
      clearMobilePaginatedPrintStage();
    };
  }, [syncDynamicPrintPageRule, applyDynamicPrintPageCssOnly]);

  // Proactively keep @page orientation synced to the active visible sheet so Ctrl+P & Print always open in the right orientation
  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return undefined;
    clearMobilePaginatedPrintStage();
    let rafId = window.requestAnimationFrame(() => {
      rafId = 0;
      applyDynamicPrintPageCssOnly();
    });
    const scheduleSync = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        applyDynamicPrintPageCssOnly();
      });
    };
    const rootNode = document.querySelector('.monastic-app');
    let observer = null;
    if (rootNode && typeof MutationObserver !== 'undefined') {
      observer = new MutationObserver(scheduleSync);
      observer.observe(rootNode, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class', 'data-orientation', 'data-page-format']
      });
    }
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      if (observer) observer.disconnect();
    };
  }, [effectiveActiveTab, appMode, currentMonthKey, isMobile, applyDynamicPrintPageCssOnly]);

  const [mobilePrintSheet, setMobilePrintSheet] = useState(null);
  const mobilePrintUrlRef = useRef('');
  useEffect(() => {
    mobilePrintActiveRef.current = Boolean(mobilePrintSheet);
  }, [mobilePrintSheet]);

  const closeMobilePrintSheet = useCallback(() => {
    if (mobilePrintUrlRef.current) {
      try {
        URL.revokeObjectURL(mobilePrintUrlRef.current);
      } catch {
        // ignore revoke error
      }
      mobilePrintUrlRef.current = '';
    }
    setMobilePrintSheet(null);
  }, []);

  useEffect(() => () => {
    if (mobilePrintUrlRef.current) {
      try {
        URL.revokeObjectURL(mobilePrintUrlRef.current);
      } catch {
        // ignore
      }
      mobilePrintUrlRef.current = '';
    }
  }, []);

  const triggerMobileSharePrint = useCallback(async (pdfFile) => {
    if (!pdfFile || typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
      return false;
    }
    const shareData = {
      files: [pdfFile],
      title: pdfFile.name.replace(/\.pdf$/i, '')
    };
    if (typeof navigator.canShare === 'function' && !navigator.canShare(shareData)) {
      return false;
    }
    await navigator.share(shareData);
    return true;
  }, []);

  const handleMobilePdfPrint = useCallback(async () => {
    if (mobilePrintSheet?.status === 'building') return;
    const target = findActiveMobilePdfTarget();
    if (!target || !target.element) {
      syncDynamicPrintPageRule();
      window.print();
      return;
    }

    closeMobilePrintSheet();
    setMobilePrintSheet({
      status: 'building',
      percent: 8,
      stageLabel: 'កំពុងរៀបចំក្រដាស Print ស្អាត...',
      filename: target.filename
    });

    startFileCapture(({ fraction, stageLabel }) => {
      const pct = Math.max(8, Math.min(98, Math.round(8 + fraction * 90)));
      setMobilePrintSheet(prev => (prev && prev.status === 'building'
        ? { ...prev, percent: Math.max(prev.percent || 0, pct), stageLabel: stageLabel || prev.stageLabel }
        : prev));
    });

    let capturedFiles = [];
    try {
      await exportElementToPdf(target.element, target.filename, { isMobile: true });
    } catch (err) {
      stopFileCapture();
      consumeFileCaptureError();
      setMobilePrintSheet({
        status: 'error',
        errorMsg: err?.message || 'មិនអាចបង្កើតក្រដាស PDF សម្រាប់ Print បានទេ។',
        filename: target.filename
      });
      return;
    } finally {
      capturedFiles = stopFileCapture();
    }

    const firstFile = capturedFiles?.[0];
    if (!firstFile?.blob) {
      const capErr = consumeFileCaptureError();
      setMobilePrintSheet({
        status: 'error',
        errorMsg: capErr?.message || 'មិនអាចបង្កើតក្រដាស PDF សម្រាប់ Print បានទេ។',
        filename: target.filename
      });
      return;
    }
    consumeFileCaptureError();

    const cleanName = firstFile.filename || target.filename || 'ឯកសារបោះពុម្ព.pdf';
    const pdfFile = new File([firstFile.blob], cleanName, { type: 'application/pdf' });
    const pdfUrl = URL.createObjectURL(firstFile.blob);
    mobilePrintUrlRef.current = pdfUrl;

    const canShareFiles =
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      (typeof navigator.canShare !== 'function' || navigator.canShare({ files: [pdfFile] }));

    // Try opening iOS/Android native Share -> Print sheet immediately while user gesture may still be warm
    if (canShareFiles) {
      try {
        await triggerMobileSharePrint(pdfFile);
        closeMobilePrintSheet();
        return;
      } catch (shareErr) {
        if (shareErr?.name === 'AbortError') {
          closeMobilePrintSheet();
          return;
        }
        // NotAllowedError (transient activation expired during PDF build): show 1-tap Ready sheet below
      }
    }

    setMobilePrintSheet({
      status: 'ready',
      percent: 100,
      pdfFile,
      pdfUrl,
      canShareFiles,
      filename: cleanName
    });
  }, [mobilePrintSheet?.status, closeMobilePrintSheet, syncDynamicPrintPageRule, triggerMobileSharePrint]);

  const handlePrint = useCallback(() => {
    if (isMobile) {
      handleMobilePdfPrint();
      return;
    }
    syncDynamicPrintPageRule();
    // Flush CSSOM/layout & yield 1 paint frame so Chrome/Edge locks the updated @page orientation before opening Print Preview
    if (typeof document !== 'undefined' && document.documentElement) {
      void document.documentElement.offsetHeight;
    }
    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(() => {
        window.print();
      });
    } else {
      window.print();
    }
  }, [isMobile, handleMobilePdfPrint, syncDynamicPrintPageRule]);

  // Stable navigation & modal callbacks so memoized Header / MonthSelector never re-render needlessly
  const handleOpenStudentMaster = useCallback(() => setIsStudentModalOpen(true), []);
  const handleOpenSettingsModal = useCallback(() => setIsApiKeyModalOpen(true), []);
  const handleOpenMobileNavDrawer = useCallback(() => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('open-mobile-nav-drawer'));
    }
  }, []);
  const mutateModuleBarOrder = useCallback((nextOrder) => {
    const cleanOrder = sanitizeModuleBarOrder(nextOrder, homeAppMode);
    saveModuleBarOrder(cleanOrder, homeAppMode);
    if (permRef.current.role !== 'user') {
      commitUserEdit(prev => ({
        ...prev,
        meta: {
          ...(prev.meta || {}),
          moduleBarOrder: cleanOrder
        }
      }), { permission: 'any', immediateSync: true });
    } else {
      setAppState(prev => ({
        ...prev,
        meta: {
          ...(prev.meta || {}),
          moduleBarOrder: cleanOrder
        }
      }));
    }
    return true;
  }, [commitUserEdit, homeAppMode]);
  const mutateHomeAppMode = useCallback((nextModeId, nextOrder = null) => {
    const cleanHome = sanitizeHomeAppMode(nextModeId);
    const cleanOrder = sanitizeModuleBarOrder(
      nextOrder || swapModuleIntoHomeSlot(moduleBarOrder, cleanHome, homeAppMode),
      cleanHome
    );
    saveHomeAppMode(cleanHome);
    saveModuleBarOrder(cleanOrder, cleanHome);
    prevHomeAppModeRef.current = cleanHome;
    if (permRef.current.role !== 'user') {
      commitUserEdit(prev => ({
        ...prev,
        meta: {
          ...(prev.meta || {}),
          homeAppMode: cleanHome,
          moduleBarOrder: cleanOrder
        }
      }), { permission: 'any', immediateSync: true });
    } else {
      setAppState(prev => ({
        ...prev,
        meta: {
          ...(prev.meta || {}),
          homeAppMode: cleanHome,
          moduleBarOrder: cleanOrder
        }
      }));
    }
    switchAppMode(cleanHome, { userInitiated: true });
    return true;
  }, [commitUserEdit, switchAppMode, moduleBarOrder, homeAppMode]);
  const handleGoHome = useCallback(() => switchAppMode(homeAppMode), [switchAppMode, homeAppMode]);
  const handleSelectAppMode = useCallback(
    (modeId) => switchAppMode(prev => (prev === modeId ? homeAppMode : modeId)),
    [switchAppMode, homeAppMode]
  );
  const handleToggleAppMode = useCallback(
    () => switchAppMode(prev => (prev === 'admin_report' ? homeAppMode : 'admin_report')),
    [switchAppMode, homeAppMode]
  );
  const handleToggleAwardMode = useCallback(
    () => switchAppMode(prev => (prev === 'award_ceremony' ? homeAppMode : 'award_ceremony')),
    [switchAppMode, homeAppMode]
  );
  const handleToggleMobilePreviewA4 = useCallback(() => setMobilePreviewA4(prev => !prev), []);
  const handleMobileNavSelectTab = useCallback((tab) => {
    switchAppMode('main');
    switchActiveTab(tab);
  }, [switchAppMode, switchActiveTab]);

  return (
    <div className="monastic-app" data-theme={themeMode}>
      {/* Top Header (Includes Big Active Year + Unified Smart Period Selector + Icon-Only Lock) */}
      <Header
        metadata={appState.meta}
        activeYear={activeYear}
        yearStatsList={yearStatsList}
        onSelectYear={mutateSelectYear}
        onAddYear={mutateAddYear}
        studentCount={appState.studentMaster.length}
        trainingCount={trainingCount}
        hasApiKey={Boolean(apiKey || getGeminiKeyPool().length > 0)}
        cloudStatus={cloudStatus}
        authSession={authSession}
        canAddNewYear={canAddNewYear}
        onLoginSubmit={handleLoginSubmit}
        onLogout={handleLogout}
        onExportTrainingDataset={exportTrainingDataset}
        onOpenStudentMaster={handleOpenStudentMaster}
        onOpenSettings={isOwner ? handleOpenSettingsModal : undefined}
        onExportBackup={handleExportBackup}
        onImportBackup={handleImportBackup}
        onPrint={handlePrint}
        themeMode={themeMode}
        onToggleThemeMode={handleToggleThemeMode}
        isMobile={isMobile}
        appMode={visualAppMode}
        homeMode={homeAppMode}
        moduleBarOrder={moduleBarOrder}
        onSetHomeMode={mutateHomeAppMode}
        onGoHome={handleGoHome}
        onSelectAppMode={handleSelectAppMode}
        mobilePreviewA4={mobilePreviewA4}
        onToggleMobilePreviewA4={handleToggleMobilePreviewA4}
        currentMonth={currentMonthKey}
        presentMonthKey={presentMonthKey}
        availableMonths={availableMonths}
        onSelectMonth={mutateMonth}
        isOldLockedMonth={isOldLockedMonth}
        isMonthLocked={isMonthLockedByRule}
        onToggleMonthLock={mutateToggleMonthLock}
        enableMultiPeriod={
          visualAppMode === 'main' && effectiveVisualActiveTab === 'summary'
        }
        periodMode={
          visualAppMode === 'main' && effectiveVisualActiveTab === 'summary'
            ? summaryPeriodMode
            : 'month'
        }
        onSelectPeriodMode={setSummaryPeriodMode}
        sectionMode={
          visualAppMode === 'hourly_teacher_report'
            ? 'hourly'
            : visualAppMode === 'main' && effectiveVisualActiveTab === 'summary'
              ? summarySectionMode
              : effectiveVisualActiveTab === 'finance'
                ? 'finance'
                : effectiveVisualActiveTab === 'idcard'
                  ? 'idcards'
                  : 'students'
        }
        allLeaves={appState.leaves}
        allFinance={appState.finance}
        allIdCards={appState.idCards}
        allAdminReports={appState.adminReports}
      />

      {/* Main Content Area */}
      <main ref={mainContainerRef} className="app-container">
        {/* 9-Ribbon Administrative Action Bar + Permanent [ប្រចាំថ្ងៃ] Home Button (+ Mobile Card ⇄ PC A4 Switch) */}
        <MonthSelector
          useKhmerNumerals={appState.meta.useKhmerNumerals}
          isMobile={isMobile}
          mobilePreviewA4={mobilePreviewA4}
          onToggleMobilePreviewA4={handleToggleMobilePreviewA4}
          onOpenMobileMenu={handleOpenMobileNavDrawer}
          appMode={visualAppMode}
          homeMode={homeAppMode}
          moduleBarOrder={moduleBarOrder}
          onSetModuleBarOrder={mutateModuleBarOrder}
          onSetHomeMode={mutateHomeAppMode}
          onGoHome={handleGoHome}
          onSelectAppMode={handleSelectAppMode}
          onToggleAppMode={handleToggleAppMode}
          onToggleAwardMode={handleToggleAwardMode}
          enableMultiPeriod={
            visualAppMode === 'main' && effectiveVisualActiveTab === 'summary'
          }
          periodMode={
            visualAppMode === 'main' && effectiveVisualActiveTab === 'summary'
              ? summaryPeriodMode
              : 'month'
          }
        />

        {/* View Switcher Banner for Mobile users who manually forced PC view */}
        {overrideMode === 'desktop' && (
          <div className="no-print" style={{
            background: '#fef3c7',
            border: '1px solid #fcd34d',
            borderRadius: 8,
            padding: '8px 12px',
            marginBottom: 12,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: 12,
            color: '#92400e'
          }}>
            <span>កំពុងមើលទម្រង់ <strong>PC A4 (Desktop View)</strong></span>
            <button
              onClick={() => setViewMode('auto')}
              style={{
                background: '#b45309',
                color: '#ffffff',
                border: 'none',
                borderRadius: 6,
                padding: '4px 10px',
                fontSize: 12,
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              📱 ប្ដូរមក Mobile វិញ
            </button>
          </div>
        )}

        {/* Subtle instant feedback bar ONLY during cold 1st-visit module mount */}
        {(visualAppMode !== appMode || isModeTransitionPending) && (
          <div className="no-print" aria-live="polite" style={{ marginBottom: 6 }}>
            <div className="agy-mode-switch-progress" />
          </div>
        )}

        {/* Keep-Alive Memoized Module Panels (instant revisit switching + 0ms background re-renders + 100% print/PDF isolation) */}
        {(mountedModes.includes(appMode) ? mountedModes : [...mountedModes, appMode]).map((panelMode) => {
          const isPanelActive = appMode === panelMode;

          if (panelMode === 'award_ceremony') {
            return (
              <KeepAliveModulePanel
                key="panel-award_ceremony"
                active={isPanelActive}
                deps={[
                  activeYear,
                  currentMonthKey,
                  appState.adminReports,
                  appState.studentMaster,
                  appState.finance,
                  appState.meta,
                  isMobile,
                  mobilePreviewA4,
                  isOwner,
                  isAdmin,
                  canEditCurrentMonth,
                  canDownloadPdf,
                  canExportOffice,
                  handlePrint,
                  mutateAdminReport,
                  mutateResetAdminReport
                ]}
                render={() => (
                  <AwardCeremonyView
                    key={activeYear}
                    currentMonthKey={currentMonthKey}
                    activeYear={activeYear}
                    adminReports={appState.adminReports}
                    studentMaster={appState.studentMaster}
                    allFinance={appState.finance}
                    metadata={appState.meta}
                    useKhmerNumerals={appState.meta.useKhmerNumerals}
                    isMobile={isMobile}
                    mobilePreviewA4={mobilePreviewA4}
                    canEdit={isOwner || isAdmin || canEditCurrentMonth}
                    canDownloadPdf={canDownloadPdf}
                    canExportOffice={canExportOffice}
                    onPrint={handlePrint}
                    onUpdateAdminReport={mutateAdminReport}
                    onResetSynthesizedReport={mutateResetAdminReport}
                  />
                )}
              />
            );
          }

          if (panelMode === 'admin_report') {
            return (
              <KeepAliveModulePanel
                key="panel-admin_report"
                active={isPanelActive}
                deps={[
                  currentMonthKey,
                  activeYear,
                  appState.adminReports,
                  appState.studentMaster,
                  appState.finance,
                  appState.meta,
                  isMobile,
                  mobilePreviewA4,
                  canEditCurrentMonth,
                  isOwner,
                  isAdmin,
                  canDownloadPdf,
                  canExportOffice,
                  handlePrint,
                  mutateAdminReport,
                  mutateResetAdminReport
                ]}
                render={() => (
                  <AdminReportView
                    currentMonthKey={currentMonthKey}
                    activeYear={activeYear}
                    adminReports={appState.adminReports}
                    studentMaster={appState.studentMaster}
                    allFinance={appState.finance}
                    metadata={appState.meta}
                    useKhmerNumerals={appState.meta.useKhmerNumerals}
                    isMobile={isMobile}
                    mobilePreviewA4={mobilePreviewA4}
                    canEdit={canEditCurrentMonth}
                    canEditSummary={isOwner || isAdmin}
                    canDownloadPdf={canDownloadPdf}
                    canExportOffice={canExportOffice}
                    onPrint={handlePrint}
                    onUpdateAdminReport={mutateAdminReport}
                    onResetSynthesizedReport={mutateResetAdminReport}
                  />
                )}
              />
            );
          }

          if (panelMode === 'exam_application') {
            return (
              <KeepAliveModulePanel
                key="panel-exam_application"
                active={isPanelActive}
                deps={[
                  activeYear,
                  currentMonthKey,
                  appState.adminReports,
                  appState.studentMaster,
                  appState.meta.useKhmerNumerals,
                  isMobile,
                  mobilePreviewA4,
                  isOwner,
                  isAdmin,
                  canEditCurrentMonth,
                  canDownloadPdf,
                  canExportOffice,
                  handlePrint,
                  mutateAdminReport,
                  handleGoHome
                ]}
                render={() => (
                  <ExamApplicationView
                    key={`exam-${activeYear}`}
                    activeYear={activeYear}
                    currentMonthKey={currentMonthKey}
                    adminReports={appState.adminReports}
                    studentMaster={appState.studentMaster}
                    useKhmerNumerals={appState.meta.useKhmerNumerals}
                    isMobile={isMobile}
                    mobilePreviewA4={mobilePreviewA4}
                    canEdit={isOwner || isAdmin || canEditCurrentMonth}
                    canDownloadPdf={canDownloadPdf}
                    canExportOffice={canExportOffice}
                    onPrint={handlePrint}
                    onUpdateAdminReport={mutateAdminReport}
                    onBackToMain={handleGoHome}
                  />
                )}
              />
            );
          }

          if (panelMode === 'hourly_teacher_report') {
            return (
              <KeepAliveModulePanel
                key="panel-hourly_teacher_report"
                active={isPanelActive}
                deps={[
                  activeYear,
                  currentMonthKey,
                  presentMonthKey,
                  availableMonths,
                  hourlyPeriodMode,
                  isOldLockedMonth,
                  isMonthLockedByRule,
                  appState.adminReports,
                  appState.meta.useKhmerNumerals,
                  isMobile,
                  mobilePreviewA4,
                  isOwner,
                  isAdmin,
                  canEditCurrentMonth,
                  canDownloadPdf,
                  canExportOffice,
                  handlePrint,
                  mutateMonth,
                  mutateToggleMonthLock,
                  mutateAdminReport,
                  handleGoHome
                ]}
                render={() => (
                  <HourlyTeacherReportView
                    key={`hourly-${activeYear}-${hourlyPeriodMode}-${hourlyPeriodMode === 'month' ? currentMonthKey : 'agg'}`}
                    currentMonthKey={currentMonthKey}
                    presentMonthKey={presentMonthKey}
                    availableMonths={availableMonths}
                    periodMode={hourlyPeriodMode}
                    onSelectPeriodMode={setHourlyPeriodMode}
                    onSelectMonth={mutateMonth}
                    isMonthLocked={isOldLockedMonth}
                    isMonthLockedFn={isMonthLockedByRule}
                    canUnlockMonth={isOwner || isAdmin}
                    onToggleMonthLock={() => mutateToggleMonthLock(currentMonthKey)}
                    adminReports={appState.adminReports}
                    useKhmerNumerals={appState.meta.useKhmerNumerals}
                    isMobile={isMobile}
                    mobilePreviewA4={mobilePreviewA4}
                    canEdit={isOwner || isAdmin || canEditCurrentMonth}
                    canDownloadPdf={canDownloadPdf}
                    canExportOffice={canExportOffice}
                    onPrint={handlePrint}
                    onUpdateAdminReport={mutateAdminReport}
                    onBackToMain={handleGoHome}
                  />
                )}
              />
            );
          }

          if (panelMode === 'notice_invitation') {
            return (
              <KeepAliveModulePanel
                key="panel-notice_invitation"
                active={isPanelActive}
                deps={[
                  activeYear,
                  appState.adminReports,
                  appState.meta.useKhmerNumerals,
                  isMobile,
                  mobilePreviewA4,
                  isOwner,
                  isAdmin,
                  canEditCurrentMonth,
                  canDownloadPdf,
                  canExportOffice,
                  handlePrint,
                  mutateAdminReport,
                  handleGoHome
                ]}
                render={() => (
                  <NoticeInvitationView
                    key={`notice-${activeYear}`}
                    activeYear={activeYear}
                    adminReports={appState.adminReports}
                    useKhmerNumerals={appState.meta.useKhmerNumerals}
                    isMobile={isMobile}
                    mobilePreviewA4={mobilePreviewA4}
                    canEdit={isOwner || isAdmin || canEditCurrentMonth}
                    canDownloadPdf={canDownloadPdf}
                    canExportOffice={canExportOffice}
                    onPrint={handlePrint}
                    onUpdateAdminReport={mutateAdminReport}
                    onBackToMain={handleGoHome}
                  />
                )}
              />
            );
          }

          if (panelMode === 'meeting_minutes') {
            return (
              <KeepAliveModulePanel
                key="panel-meeting_minutes"
                active={isPanelActive}
                deps={[
                  currentMonthKey,
                  appState.adminReports,
                  appState.meta.useKhmerNumerals,
                  isMobile,
                  mobilePreviewA4,
                  isOwner,
                  isAdmin,
                  canEditCurrentMonth,
                  canDownloadPdf,
                  canExportOffice,
                  handlePrint,
                  mutateAdminReport,
                  handleGoHome
                ]}
                render={() => (
                  <MeetingMinutesView
                    key={`meeting-${currentMonthKey}`}
                    currentMonthKey={currentMonthKey}
                    adminReports={appState.adminReports}
                    useKhmerNumerals={appState.meta.useKhmerNumerals}
                    isMobile={isMobile}
                    mobilePreviewA4={mobilePreviewA4}
                    canEdit={isOwner || isAdmin || canEditCurrentMonth}
                    canDownloadPdf={canDownloadPdf}
                    canExportOffice={canExportOffice}
                    onPrint={handlePrint}
                    onUpdateAdminReport={mutateAdminReport}
                    onBackToMain={handleGoHome}
                  />
                )}
              />
            );
          }

          if (panelMode === 'teacher_hr_leave') {
            return (
              <KeepAliveModulePanel
                key="panel-teacher_hr_leave"
                active={isPanelActive}
                deps={[
                  activeYear,
                  appState.adminReports,
                  appState.meta.useKhmerNumerals,
                  isMobile,
                  mobilePreviewA4,
                  isOwner,
                  isAdmin,
                  canEditCurrentMonth,
                  canDownloadPdf,
                  canExportOffice,
                  handlePrint,
                  mutateAdminReport,
                  handleGoHome
                ]}
                render={() => (
                  <TeacherHrLeaveView
                    key={`teacher-hr-${activeYear}`}
                    activeYear={activeYear}
                    adminReports={appState.adminReports}
                    useKhmerNumerals={appState.meta.useKhmerNumerals}
                    isMobile={isMobile}
                    mobilePreviewA4={mobilePreviewA4}
                    canEdit={isOwner || isAdmin || canEditCurrentMonth}
                    canDownloadPdf={canDownloadPdf}
                    canExportOffice={canExportOffice}
                    onPrint={handlePrint}
                    onUpdateAdminReport={mutateAdminReport}
                    onBackToMain={handleGoHome}
                  />
                )}
              />
            );
          }

          if (panelMode === 'history_profile') {
            return (
              <KeepAliveModulePanel
                key="panel-history_profile"
                active={isPanelActive}
                deps={[
                  activeYear,
                  appState.adminReports,
                  appState.studentMaster,
                  appState.meta.useKhmerNumerals,
                  isMobile,
                  mobilePreviewA4,
                  handleToggleMobilePreviewA4,
                  isOwner,
                  isAdmin,
                  canEditCurrentMonth,
                  canDownloadPdf,
                  canExportOffice,
                  handlePrint,
                  mutateAdminReport,
                  mutateSyncScannedProfilesToMaster,
                  historyTabRequest,
                  handleGoHome
                ]}
                render={() => (
                  <StudentHistoryView
                    key={`history-${activeYear}`}
                    activeYear={activeYear}
                    adminReports={appState.adminReports}
                    studentMaster={appState.studentMaster}
                    useKhmerNumerals={appState.meta.useKhmerNumerals}
                    isMobile={isMobile}
                    mobilePreviewA4={mobilePreviewA4}
                    onToggleMobilePreviewA4={handleToggleMobilePreviewA4}
                    canEdit={isOwner || isAdmin || canEditCurrentMonth}
                    canDownloadPdf={canDownloadPdf}
                    canExportOffice={canExportOffice}
                    onPrint={handlePrint}
                    onUpdateAdminReport={mutateAdminReport}
                    onSyncScannedToMaster={mutateSyncScannedProfilesToMaster}
                    initialTabRequest={historyTabRequest}
                    onBackToMain={handleGoHome}
                  />
                )}
              />
            );
          }

          if (panelMode === 'school_classroom_admin') {
            return (
              <KeepAliveModulePanel
                key="panel-school_classroom_admin"
                active={isPanelActive}
                deps={[
                  activeYear,
                  appState.adminReports,
                  appState.studentMaster,
                  appState.meta.useKhmerNumerals,
                  isMobile,
                  mobilePreviewA4,
                  isOwner,
                  isAdmin,
                  canEditCurrentMonth,
                  canDownloadPdf,
                  canExportOffice,
                  handlePrint,
                  mutateAdminReport,
                  handleGoHome
                ]}
                render={() => (
                  <SchoolClassroomAdminView
                    key={`school-admin-${activeYear}`}
                    activeYear={activeYear}
                    adminReports={appState.adminReports}
                    studentMaster={appState.studentMaster}
                    useKhmerNumerals={appState.meta.useKhmerNumerals}
                    isMobile={isMobile}
                    mobilePreviewA4={mobilePreviewA4}
                    canEdit={isOwner || isAdmin || canEditCurrentMonth}
                    canDownloadPdf={canDownloadPdf}
                    canExportOffice={canExportOffice}
                    onPrint={handlePrint}
                    onUpdateAdminReport={mutateAdminReport}
                    onBackToMain={handleGoHome}
                  />
                )}
              />
            );
          }

          const extraMod = panelMode !== 'main' ? findExtraAdminModule(panelMode) : null;
          if (extraMod) {
            return (
              <KeepAliveModulePanel
                key={`panel-${panelMode}`}
                active={isPanelActive}
                deps={[extraMod, activeYear, currentMonthKey, appState.meta, handleGoHome]}
                render={() => (
                  <AdminModulePlaceholderView
                    moduleItem={extraMod}
                    activeYear={activeYear}
                    currentMonthKey={currentMonthKey}
                    metadata={appState.meta}
                    useKhmerNumerals={appState.meta.useKhmerNumerals}
                    isMobile={isMobile}
                    onBackToMain={handleGoHome}
                  />
                )}
              />
            );
          }

          return (
            <KeepAliveModulePanel
              key="panel-main"
              active={isPanelActive}
              deps={[
                isMobile,
                effectiveVisualActiveTab,
                effectiveActiveTab,
                switchActiveTab,
                currentLeaves,
                currentIdCards,
                currentFinance,
                pendingQueueCount,
                appState.meta,
                appState.studentMaster,
                appState.leaves,
                appState.idCards,
                appState.finance,
                currentMonthKey,
                canUploadOcr,
                canEditCurrentMonth,
                canDownloadPdf,
                canExportOffice,
                mobilePreviewA4,
                summaryPeriodMode,
                summarySectionMode,
                queue,
                isProcessing,
                handlePrint,
                mutateLeaves,
                mutateIdCards,
                mutateAddIdCardToMonth,
                mutateFinance,
                handleAddToQueue
              ]}
              render={() => (
                <>
                  {/* Desktop Tab Navigation (Hidden on Mobile since Mobile has bottom nav) */}
                  {!isMobile && (
                    <TabNavigation
                      activeTab={effectiveVisualActiveTab}
                      onSelectTab={switchActiveTab}
                      leaveCount={currentLeaves.length}
                      queueCount={pendingQueueCount}
                      useKhmerNumerals={appState.meta.useKhmerNumerals}
                      canUploadOcr={canUploadOcr}
                    />
                  )}

                  {/* ======================================================== */}
                  {/* VIEW 1: STUDENT LEAVE VIEW (PDF 2)                       */}
                  {/* ======================================================== */}
                  {effectiveActiveTab === 'leave' && (
                    isMobile ? (
                      <LeaveMobileView
                        records={currentLeaves}
                        monthKey={currentMonthKey}
                        metadata={appState.meta}
                        useKhmerNumerals={appState.meta.useKhmerNumerals}
                        studentMaster={appState.studentMaster}
                        onUpdateRecords={mutateLeaves}
                        onPrint={handlePrint}
                        onSwitchToDesktop={() => setViewMode('desktop')}
                        mobilePreviewA4={mobilePreviewA4}
                        canEdit={canEditCurrentMonth}
                        canDownloadPdf={canDownloadPdf}
                      />
                    ) : (
                      <LeaveTableView
                        records={currentLeaves}
                        monthKey={currentMonthKey}
                        metadata={appState.meta}
                        useKhmerNumerals={appState.meta.useKhmerNumerals}
                        studentMaster={appState.studentMaster}
                        onUpdateRecords={mutateLeaves}
                        onPrint={handlePrint}
                        canEdit={canEditCurrentMonth}
                        canDownloadPdf={canDownloadPdf}
                        canExportOffice={canExportOffice}
                      />
                    )
                  )}

                  {/* ======================================================== */}
                  {/* VIEW 1.5: STUDENT ID CARD PURCHASE VIEW                  */}
                  {/* ======================================================== */}
                  {effectiveActiveTab === 'idcard' && (
                    isMobile ? (
                      <IdCardMobileView
                        records={currentIdCards}
                        monthKey={currentMonthKey}
                        metadata={appState.meta}
                        useKhmerNumerals={appState.meta.useKhmerNumerals}
                        studentMaster={appState.studentMaster}
                        onUpdateRecords={mutateIdCards}
                        onAddRecordToMonth={mutateAddIdCardToMonth}
                        onPrint={handlePrint}
                        mobilePreviewA4={mobilePreviewA4}
                        canEdit={canEditCurrentMonth}
                        canDownloadPdf={canDownloadPdf}
                      />
                    ) : (
                      <IdCardTableView
                        records={currentIdCards}
                        monthKey={currentMonthKey}
                        metadata={appState.meta}
                        useKhmerNumerals={appState.meta.useKhmerNumerals}
                        studentMaster={appState.studentMaster}
                        onUpdateRecords={mutateIdCards}
                        onAddRecordToMonth={mutateAddIdCardToMonth}
                        onPrint={handlePrint}
                        canEdit={canEditCurrentMonth}
                        canDownloadPdf={canDownloadPdf}
                        canExportOffice={canExportOffice}
                      />
                    )
                  )}

                  {/* ======================================================== */}
                  {/* VIEW 2: FINANCE VIEW (PDF 1)                             */}
                  {/* ======================================================== */}
                  {effectiveActiveTab === 'finance' && (
                    isMobile ? (
                      <FinanceMobileView
                        financeData={currentFinance}
                        monthKey={currentMonthKey}
                        metadata={appState.meta}
                        useKhmerNumerals={appState.meta.useKhmerNumerals}
                        onUpdateFinance={mutateFinance}
                        onPrint={handlePrint}
                        onSwitchToDesktop={() => setViewMode('desktop')}
                        mobilePreviewA4={mobilePreviewA4}
                        canEdit={canEditCurrentMonth}
                        canDownloadPdf={canDownloadPdf}
                      />
                    ) : (
                      <FinanceTableView
                        financeData={currentFinance}
                        monthKey={currentMonthKey}
                        metadata={appState.meta}
                        useKhmerNumerals={appState.meta.useKhmerNumerals}
                        onUpdateFinance={mutateFinance}
                        onPrint={handlePrint}
                        canEdit={canEditCurrentMonth}
                        canDownloadPdf={canDownloadPdf}
                        canExportOffice={canExportOffice}
                      />
                    )
                  )}

                  {/* ======================================================== */}
                  {/* VIEW 3: UPLOAD & OCR SCANNER                             */}
                  {/* ======================================================== */}
                  {effectiveActiveTab === 'upload' && canUploadOcr && (
                    <UploadSection
                      queue={queue}
                      currentMonthKey={currentMonthKey}
                      studentMaster={appState.studentMaster}
                      allLeaves={appState.leaves}
                      onAddToQueue={handleAddToQueue}
                      onRemoveFromQueue={handleRemoveFromQueue}
                      onClearQueue={handleClearQueue}
                      onProcessQueue={handleProcessQueue}
                      onUpdateQueueItem={handleUpdateQueueItem}
                      onSetAllLeaveDates={handleSetAllQueueLeaveDates}
                      onRotateQueueItem={handleRotateQueueItem}
                      onRetakeQueueItem={handleRetakeQueueItem}
                      onRetryQueueItem={handleRetryQueueItem}
                      onApproveItem={handleApproveSingleItem}
                      onApproveAll={handleApproveAllQueue}
                      isProcessing={isProcessing}
                      isMobile={isMobile}
                    />
                  )}

                  {/* ======================================================== */}
                  {/* VIEW 4: MONTHLY & YEARLY SUMMARY ANALYTICS               */}
                  {/* ======================================================== */}
                  {effectiveActiveTab === 'summary' && (
                    isMobile ? (
                      <SummaryMobileView
                        currentMonthKey={currentMonthKey}
                        allLeaves={appState.leaves}
                        allFinance={appState.finance}
                        allIdCards={appState.idCards}
                        studentMaster={appState.studentMaster}
                        metadata={appState.meta}
                        useKhmerNumerals={appState.meta.useKhmerNumerals}
                        periodMode={summaryPeriodMode}
                        sectionMode={summarySectionMode}
                        onChangeSectionMode={setSummarySectionMode}
                        onPrint={handlePrint}
                        mobilePreviewA4={mobilePreviewA4}
                        canDownloadPdf={canDownloadPdf}
                      />
                    ) : (
                      <SummaryTableView
                        currentMonthKey={currentMonthKey}
                        allLeaves={appState.leaves}
                        allFinance={appState.finance}
                        allIdCards={appState.idCards}
                        studentMaster={appState.studentMaster}
                        metadata={appState.meta}
                        useKhmerNumerals={appState.meta.useKhmerNumerals}
                        periodMode={summaryPeriodMode}
                        sectionMode={summarySectionMode}
                        onChangeSectionMode={setSummarySectionMode}
                        canDownloadPdf={canDownloadPdf}
                        canExportOffice={canExportOffice}
                        onPrint={handlePrint}
                      />
                    )
                  )}
                </>
              )}
            />
          );
        })}
      </main>

      {/* Mobile Fixed Bottom Navigation Bar */}
      {isMobile && (
        <MobileBottomNav
          appMode={visualAppMode}
          activeTab={effectiveVisualActiveTab}
          onSelectTab={handleMobileNavSelectTab}
          leaveCount={currentLeaves.length}
          queueCount={pendingQueueCount}
          useKhmerNumerals={appState.meta.useKhmerNumerals}
          isForcedDesktop={overrideMode === 'desktop'}
          onToggleViewMode={() => setViewMode(overrideMode === 'desktop' ? 'mobile' : 'desktop')}
          canUploadOcr={canUploadOcr}
        />
      )}

      {/* Hidden Ctrl+Z Undo confirmation toast */}
      {undoToastMsg && (
        <div
          className="no-print"
          style={{
            position: 'fixed',
            left: '50%',
            bottom: isMobile ? 96 : 28,
            transform: 'translateX(-50%)',
            background: 'rgba(15, 23, 42, 0.92)',
            color: '#ffffff',
            padding: '8px 16px',
            borderRadius: 10,
            fontSize: 13,
            fontWeight: 700,
            zIndex: 1300,
            boxShadow: '0 6px 18px rgba(15, 23, 42, 0.3)',
            pointerEvents: 'none'
          }}
        >
          {undoToastMsg}
        </div>
      )}

      {/* Mobile Clean PDF-Print Progress & 1-Tap AirPrint/Share Sheet (Zero Safari URL/Page Footer) */}
      {isMobile && mobilePrintSheet && (
        <div
          className="no-print"
          role="dialog"
          aria-modal="true"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.56)',
            backdropFilter: 'blur(3px)',
            WebkitBackdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 18,
            zIndex: 2400
          }}
          onClick={() => {
            if (mobilePrintSheet.status !== 'building') closeMobilePrintSheet();
          }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: 360,
              background: themeMode === 'dark' ? '#2f3e52' : '#ffffff',
              color: themeMode === 'dark' ? '#f1f5f9' : '#0f172a',
              borderRadius: 16,
              padding: '20px 18px',
              boxShadow: '0 20px 50px rgba(15, 23, 42, 0.35)',
              border: themeMode === 'dark' ? '1px solid #41556e' : '1px solid #e2e8f0',
              textAlign: 'center'
            }}
          >
            {mobilePrintSheet.status === 'building' && (
              <>
                <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 6 }}>
                  🖨️ កំពុងរៀបចំក្រដាស Print ស្អាត (PDF)
                </div>
                <div style={{ fontSize: 12.5, opacity: 0.8, marginBottom: 12 }}>
                  {mobilePrintSheet.stageLabel || 'សូមរង់ចាំបន្តិច...'} ({mobilePrintSheet.percent || 0}%)
                </div>
                <div
                  style={{
                    width: '100%',
                    height: 8,
                    borderRadius: 999,
                    background: themeMode === 'dark' ? '#232f3e' : '#e2e8f0',
                    overflow: 'hidden'
                  }}
                >
                  <div
                    style={{
                      width: `${Math.max(8, Math.min(100, mobilePrintSheet.percent || 10))}%`,
                      height: '100%',
                      background: '#0ea5e9',
                      borderRadius: 999,
                      transition: 'width 0.18s ease-out'
                    }}
                  />
                </div>
              </>
            )}

            {mobilePrintSheet.status === 'ready' && (
              <>
                <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 6 }}>
                  ✅ ក្រដាស Print រួចរាល់!
                </div>
                <div style={{ fontSize: 12.5, opacity: 0.85, marginBottom: 16, lineHeight: 1.55 }}>
                  ទម្រង់ A4 ស្តង់ដារ ១០០% ដូច PDF — គ្មានអក្សរ Link ឬលេខទំព័រជាប់ជើងក្រដាសឡើយ។ ចុចខាងក្រោម រួចរើស <strong>Print</strong>។
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                  {mobilePrintSheet.canShareFiles && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await triggerMobileSharePrint(mobilePrintSheet.pdfFile);
                          closeMobilePrintSheet();
                        } catch (err) {
                          if (err?.name === 'AbortError') {
                            closeMobilePrintSheet();
                          }
                        }
                      }}
                      style={{
                        width: '100%',
                        background: '#0f172a',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: 11,
                        padding: '12px 14px',
                        fontSize: 14,
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      🖨️ បើកផ្ទាំង Print (iOS / Share)
                    </button>
                  )}
                  <a
                    href={mobilePrintSheet.pdfUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      width: '100%',
                      display: 'block',
                      background: themeMode === 'dark' ? '#3b4e66' : '#f1f5f9',
                      color: themeMode === 'dark' ? '#f8fafc' : '#0f172a',
                      textDecoration: 'none',
                      borderRadius: 11,
                      padding: '11px 14px',
                      fontSize: 13.5,
                      fontWeight: 700
                    }}
                  >
                    📄 បើកមើលក្រដាស PDF ផ្ទាល់
                  </a>
                  <button
                    type="button"
                    onClick={closeMobilePrintSheet}
                    style={{
                      width: '100%',
                      background: 'transparent',
                      color: themeMode === 'dark' ? '#cbd5e1' : '#64748b',
                      border: 'none',
                      padding: '7px 10px',
                      fontSize: 13,
                      fontWeight: 600,
                      cursor: 'pointer'
                    }}
                  >
                    បិទ
                  </button>
                </div>
              </>
            )}

            {mobilePrintSheet.status === 'error' && (
              <>
                <div style={{ fontSize: 15, fontWeight: 700, color: '#dc2626', marginBottom: 6 }}>
                  មិនអាចរៀបចំក្រដាស Print បានទេ
                </div>
                <div style={{ fontSize: 12.5, opacity: 0.85, marginBottom: 14 }}>
                  {mobilePrintSheet.errorMsg}
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => {
                      closeMobilePrintSheet();
                      syncDynamicPrintPageRule();
                      window.print();
                    }}
                    style={{
                      flex: 1,
                      background: '#0f172a',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: 10,
                      padding: '10px 12px',
                      fontSize: 13,
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    Print ធម្មតា
                  </button>
                  <button
                    type="button"
                    onClick={closeMobilePrintSheet}
                    style={{
                      flex: 1,
                      background: '#e2e8f0',
                      color: '#334155',
                      border: 'none',
                      borderRadius: 10,
                      padding: '10px 12px',
                      fontSize: 13,
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    បិទ
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Modals (mounted strictly while open so closed modals never re-run hooks/memos on module switches) */}
      {isStudentModalOpen && (
        <Suspense fallback={null}>
          <StudentMasterModal
            isOpen={isStudentModalOpen}
            onClose={() => setIsStudentModalOpen(false)}
            students={appState.studentMaster}
            graduatedStudents={appState.adminReports?.[STUDENT_GRADUATED_REPORT_KEY]?.students || EMPTY_ARRAY}
            adminReports={appState.adminReports}
            activeYear={activeYear}
            isMobile={isMobile}
            onUpdateStudents={mutateStudents}
            onOpenBirthCertScan={() => {
              setIsStudentModalOpen(false);
              setHistoryTabRequest((prev) => ({ tab: 'scan', seq: (prev?.seq || 0) + 1 }));
              switchAppMode('history_profile');
            }}
            canEdit={canEditStudentMaster}
            canUploadExcel={canExportOffice}
            canReset={isOwner}
          />
        </Suspense>
      )}

      {isApiKeyModalOpen && (
        <Suspense fallback={null}>
          <ApiKeyModal
            isOpen={isApiKeyModalOpen}
            onClose={() => setIsApiKeyModalOpen(false)}
            onKeySaved={key => {
              localEditVersionRef.current += 1;
              setApiKey(key);
            }}
            onTelegramConfigSaved={mutateTelegramConfig}
          />
        </Suspense>
      )}
    </div>
  );
}
