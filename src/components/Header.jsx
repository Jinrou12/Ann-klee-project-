import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Users,
  Sparkles,
  Database,
  Wifi,
  WifiOff,
  FolderOpen,
  Folder,
  Plus,
  X,
  CheckCircle2,
  Download,
  Smartphone,
  Monitor,
  Share,
  Lock,
  Unlock,
  ShieldCheck,
  LogOut,
  Sun,
  Moon,
  Home,
  Award,
  FileText,
  LayoutGrid,
  ChevronRight,
  ChevronLeft
} from 'lucide-react';
import { toKhmerDigits } from '../utils/khmerNumerals';
import { isAcademicMonthKey } from '../utils/summaryAnalytics';
import {
  EXTRA_ADMIN_MODULES,
  sanitizeHomeAppMode,
  loadModuleBarOrder,
  saveModuleBarOrder,
  swapModuleIntoHomeSlot
} from '../utils/adminModulesConfig';
import { renderModuleIcon } from './AdminModulePlaceholderView';
import PeriodDropdown from './PeriodDropdown';

function Header({
  metadata,
  activeYear = '2026',
  yearStatsList = [],
  onSelectYear,
  onAddYear,
  studentCount = 0,
  hasApiKey = true,
  cloudStatus = 'idle',
  authSession = { role: 'user' },
  canAddNewYear = false,
  onLoginSubmit,
  onLogout,
  onOpenStudentMaster,
  onOpenSettings,
  themeMode = 'light',
  onToggleThemeMode,
  isMobile = false,
  appMode = 'main',
  homeMode = 'main',
  onSetHomeMode,
  onGoHome,
  onSelectAppMode,
  mobilePreviewA4 = false,
  onToggleMobilePreviewA4,
  currentMonth = '',
  presentMonthKey = '',
  availableMonths = [],
  onSelectMonth,
  isOldLockedMonth = false,
  isMonthLocked = null,
  onToggleMonthLock,
  enableMultiPeriod = false,
  periodMode = 'month',
  onSelectPeriodMode,
  sectionMode = 'students',
  allLeaves = {},
  allFinance = {},
  allIdCards = {},
  allAdminReports = {}
}) {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isYearDrawerOpen, setIsYearDrawerOpen] = useState(false);
  const [isMobileDrawerMounted, setIsMobileDrawerMounted] = useState(false);
  const [isMobileDrawerShown, setIsMobileDrawerShown] = useState(false);
  const [mobileDrawerDragX, setMobileDrawerDragX] = useState(null); // null = resting; [-drawerWidth..0] during live swipe
  const [isMobileDrawerDragging, setIsMobileDrawerDragging] = useState(false);
  const mobileDrawerSheetRef = useRef(null);
  const mobileDrawerOpenRef = useRef(false);
  const mobileDrawerCloseTimerRef = useRef(null);
  const mobileDrawerSwipeRef = useRef({
    active: false,
    mode: null, // 'open' | 'close'
    axis: null, // 'h' | 'v'
    startX: 0,
    startY: 0,
    lastX: 0,
    lastTime: 0,
    velocityX: 0,
    drawerWidth: 316,
    fromPeekTab: false,
    moved: false
  });
  const suppressPeekClickRef = useRef(false);
  const [newYearInput, setNewYearInput] = useState('');
  const [showAddYearForm, setShowAddYearForm] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPin, setLoginPin] = useState('');
  const [loginError, setLoginError] = useState('');
  const [deferredPrompt, setDeferredPrompt] = useState(() => window.__deferredPwaPrompt || null);
  const [isStandalone, setIsStandalone] = useState(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true
    );
  });
  const [showInstallGuideModal, setShowInstallGuideModal] = useState(false);

  const useKhmerNumerals = metadata?.useKhmerNumerals !== false;
  const fmtNum = (n) => (useKhmerNumerals ? toKhmerDigits(n) : String(n));

  const cleanAvailableMonths = (availableMonths || []).filter(isAcademicMonthKey);
  const selectedYear = String(currentMonth || activeYear || '2026').split('-')[0] || String(activeYear || '2026');
  const latestMonthKey = presentMonthKey
    ? (presentMonthKey.startsWith(`${selectedYear}-`) ? presentMonthKey : '')
    : (cleanAvailableMonths[0] || currentMonth || `${selectedYear}-07`);
  const isMultiMonthPeriod =
    enableMultiPeriod && (periodMode === 'year' || periodMode === 'semester1' || periodMode === 'semester2');
  const authRole = authSession?.role || 'user';
  const showLockToggle =
    !isMultiMonthPeriod && (authRole === 'owner' || authRole === 'admin') && typeof onToggleMonthLock === 'function';
  const safeHomeMode = sanitizeHomeAppMode(homeMode);
  const mobileNineModuleIds = loadModuleBarOrder(safeHomeMode);

  const getMobileDrawerModuleMeta = (id) => {
    if (id === 'main') {
      return {
        id: 'main',
        label: 'ប្រចាំថ្ងៃ',
        gradient: 'linear-gradient(135deg, #d97706 0%, #b45309 100%)',
        accent: '#d97706',
        renderIcon: () => <Home size={15} strokeWidth={2.4} color="#ffffff" />
      };
    }
    if (id === 'award_ceremony') {
      return {
        id: 'award_ceremony',
        label: 'ចែកបណ្ណសរសើរ',
        gradient: 'linear-gradient(135deg, #d97706 0%, #b45309 100%)',
        accent: '#d97706',
        renderIcon: () => <Award size={15} strokeWidth={2.4} color="#ffffff" />
      };
    }
    if (id === 'admin_report') {
      return {
        id: 'admin_report',
        label: 'របាយការណ៍',
        gradient: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
        accent: '#0284c7',
        renderIcon: () => <FileText size={15} strokeWidth={2.4} color="#ffffff" />
      };
    }
    const mod = EXTRA_ADMIN_MODULES.find((item) => item.id === id);
    if (!mod) return null;
    return {
      id: mod.id,
      label: mod.label,
      gradient: mod.gradient,
      accent: mod.accent,
      renderIcon: () => renderModuleIcon(mod.iconName, 15, '#ffffff')
    };
  };

  useEffect(() => {
    mobileDrawerOpenRef.current = isYearDrawerOpen;
  }, [isYearDrawerOpen]);

  const getMobileDrawerWidth = useCallback(() => {
    const measured = mobileDrawerSheetRef.current?.getBoundingClientRect().width;
    if (measured && measured > 120) return measured;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 390;
    return Math.min(316, Math.round(vw * 0.84));
  }, []);

  // Mobile-only smooth slide mount/unmount transitions (PC stays instant & untouched)
  useEffect(() => {
    if (!isMobile) {
      setIsMobileDrawerMounted(false);
      setIsMobileDrawerShown(false);
      setMobileDrawerDragX(null);
      setIsMobileDrawerDragging(false);
      return undefined;
    }

    if (mobileDrawerCloseTimerRef.current) {
      window.clearTimeout(mobileDrawerCloseTimerRef.current);
      mobileDrawerCloseTimerRef.current = null;
    }

    if (isYearDrawerOpen) {
      setIsMobileDrawerMounted(true);
      let raf2 = 0;
      const raf1 = window.requestAnimationFrame(() => {
        raf2 = window.requestAnimationFrame(() => {
          setIsMobileDrawerShown(true);
        });
      });
      return () => {
        window.cancelAnimationFrame(raf1);
        if (raf2) window.cancelAnimationFrame(raf2);
      };
    }

    setIsMobileDrawerShown(false);
    if (isMobileDrawerMounted && !isMobileDrawerDragging) {
      mobileDrawerCloseTimerRef.current = window.setTimeout(() => {
        setIsMobileDrawerMounted(false);
        mobileDrawerCloseTimerRef.current = null;
      }, 270);
    }

    return () => {
      if (mobileDrawerCloseTimerRef.current) {
        window.clearTimeout(mobileDrawerCloseTimerRef.current);
        mobileDrawerCloseTimerRef.current = null;
      }
    };
  }, [isMobile, isYearDrawerOpen, isMobileDrawerMounted, isMobileDrawerDragging]);

  // Mobile-only global swipe gestures:
  // - Swipe RIGHT from left screen edge (or from the mini left-edge peek tab) to smoothly pull open the drawer
  // - Swipe LEFT anywhere on the open drawer (or its right-edge tab) to smoothly push closed
  useEffect(() => {
    if (!isMobile || typeof window === 'undefined' || typeof document === 'undefined') return undefined;

    const EDGE_ZONE_PX = 28;
    const AXIS_SLOP_PX = 10;

    const hasBlockingOverlay = () =>
      Boolean(
        document.querySelector(
          '[data-report-section-drawer="true"], [role="dialog"][aria-modal="true"], .agy-select-popover'
        )
      );

    const isHorizontalScrollableTarget = (target) => {
      if (!(target instanceof Element)) return false;
      const scroller = target.closest('.module-bar-mobile-scroll, [data-horizontal-scroll="true"]');
      if (!scroller) return false;
      return scroller.scrollWidth > scroller.clientWidth + 4;
    };

    const startSwipe = (clientX, clientY, target, isFromPeekTab = false) => {
      const s = mobileDrawerSwipeRef.current;
      const isOpen = mobileDrawerOpenRef.current;

      if (!isOpen) {
        if (!isFromPeekTab && clientX > EDGE_ZONE_PX) return false;
        if (hasBlockingOverlay()) return false;
        if (target instanceof Element && target.closest('input, textarea, select, [contenteditable="true"]')) {
          return false;
        }
        s.mode = 'open';
      } else {
        if (isHorizontalScrollableTarget(target)) return false;
        s.mode = 'close';
      }

      s.active = true;
      s.axis = null;
      s.startX = clientX;
      s.startY = clientY;
      s.lastX = clientX;
      s.lastTime = performance.now();
      s.velocityX = 0;
      s.drawerWidth = getMobileDrawerWidth();
      s.fromPeekTab = isFromPeekTab;
      s.moved = false;
      return true;
    };

    const moveSwipe = (clientX, clientY, eventForPreventDefault) => {
      const s = mobileDrawerSwipeRef.current;
      if (!s.active) return;

      const dx = clientX - s.startX;
      const dy = clientY - s.startY;
      const absX = Math.abs(dx);
      const absY = Math.abs(dy);

      if (!s.axis) {
        if (absX < AXIS_SLOP_PX && absY < AXIS_SLOP_PX) return;
        if (absX > absY * 1.15) {
          if ((s.mode === 'open' && dx > 0) || (s.mode === 'close' && dx < 0)) {
            s.axis = 'h';
            s.moved = true;
            if (mobileDrawerCloseTimerRef.current) {
              window.clearTimeout(mobileDrawerCloseTimerRef.current);
              mobileDrawerCloseTimerRef.current = null;
            }
            setIsMobileDrawerMounted(true);
            setIsMobileDrawerDragging(true);
          } else {
            s.axis = 'v';
            s.active = false;
            return;
          }
        } else {
          s.axis = 'v';
          s.active = false;
          return;
        }
      }

      if (s.axis !== 'h') return;
      if (eventForPreventDefault && eventForPreventDefault.cancelable) {
        eventForPreventDefault.preventDefault();
      }

      const now = performance.now();
      const dt = Math.max(1, now - s.lastTime);
      s.velocityX = (clientX - s.lastX) / dt;
      s.lastX = clientX;
      s.lastTime = now;

      const width = s.drawerWidth || 316;
      const offset =
        s.mode === 'open'
          ? Math.max(-width, Math.min(0, -width + dx))
          : Math.max(-width, Math.min(0, dx));
      setMobileDrawerDragX(offset);
    };

    const endSwipe = () => {
      const s = mobileDrawerSwipeRef.current;
      if (!s.active) return;
      const wasHorizontal = s.axis === 'h';
      const mode = s.mode;
      const width = s.drawerWidth || 316;
      const dx = s.lastX - s.startX;
      const vx = s.velocityX;
      const fromPeek = s.fromPeekTab;

      s.active = false;
      s.axis = null;
      s.mode = null;

      if (!wasHorizontal) return;

      suppressPeekClickRef.current = true;
      window.setTimeout(() => {
        suppressPeekClickRef.current = false;
      }, 240);

      setIsMobileDrawerDragging(false);
      setMobileDrawerDragX(null);

      if (mode === 'open') {
        const shouldOpen = dx > width * 0.25 || (vx > 0.32 && dx > 24);
        if (shouldOpen) {
          setIsYearDrawerOpen(true);
          setIsMobileDrawerShown(true);
        } else {
          setIsYearDrawerOpen(false);
          setIsMobileDrawerShown(false);
          mobileDrawerCloseTimerRef.current = window.setTimeout(() => {
            setIsMobileDrawerMounted(false);
            mobileDrawerCloseTimerRef.current = null;
          }, 270);
        }
      } else {
        const shouldClose = dx < -width * 0.24 || (vx < -0.32 && dx < -24);
        if (shouldClose) {
          setIsYearDrawerOpen(false);
          setIsMobileDrawerShown(false);
        } else {
          setIsYearDrawerOpen(true);
          setIsMobileDrawerShown(true);
        }
      }
    };

    const onTouchStart = (e) => {
      if (!e.touches || e.touches.length !== 1) return;
      const t = e.touches[0];
      const fromPeek =
        e.target instanceof Element && Boolean(e.target.closest('.agy-mobile-drawer-edge-peek'));
      startSwipe(t.clientX, t.clientY, e.target, fromPeek);
    };

    const onTouchMove = (e) => {
      if (!mobileDrawerSwipeRef.current.active || !e.touches || e.touches.length !== 1) return;
      const t = e.touches[0];
      moveSwipe(t.clientX, t.clientY, e);
    };

    const onTouchEnd = () => endSwipe();

    // Pointer fallback for mouse/stylus dragging directly on edge tabs or open drawer
    const onPointerDown = (e) => {
      if (e.pointerType === 'touch' || e.button !== 0) return;
      if (!(e.target instanceof Element)) return;
      const fromPeek = Boolean(e.target.closest('.agy-mobile-drawer-edge-peek'));
      const fromCloseTabOrSheet = Boolean(
        e.target.closest('.agy-mobile-drawer-close-tab, .agy-mobile-drawer-sheet-mobile')
      );
      if (!mobileDrawerOpenRef.current && !fromPeek) return;
      if (mobileDrawerOpenRef.current && !fromCloseTabOrSheet) return;
      startSwipe(e.clientX, e.clientY, e.target, fromPeek);
    };

    const onPointerMove = (e) => {
      if (e.pointerType === 'touch' || !mobileDrawerSwipeRef.current.active) return;
      moveSwipe(e.clientX, e.clientY, e);
    };

    const onPointerUp = (e) => {
      if (e.pointerType === 'touch') return;
      endSwipe();
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('touchcancel', onTouchEnd, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: false });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('pointercancel', onPointerUp, { passive: true });

    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, [isMobile, getMobileDrawerWidth]);

  useEffect(() => {
    const handleOpenDrawerEvent = () => setIsYearDrawerOpen(true);
    window.addEventListener('open-mobile-nav-drawer', handleOpenDrawerEvent);
    return () => window.removeEventListener('open-mobile-nav-drawer', handleOpenDrawerEvent);
  }, []);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      window.__deferredPwaPrompt = e;
      setDeferredPrompt(e);
    };

    const handlePromptReady = () => {
      if (window.__deferredPwaPrompt) {
        setDeferredPrompt(window.__deferredPwaPrompt);
      }
    };

    const handleAppInstalled = () => {
      window.__deferredPwaPrompt = null;
      setDeferredPrompt(null);
      setIsStandalone(true);
      setShowInstallGuideModal(false);
    };

    const mediaQuery = window.matchMedia('(display-mode: standalone)');
    const handleDisplayModeChange = (e) => {
      if (e.matches) setIsStandalone(true);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('pwa-prompt-ready', handlePromptReady);
    window.addEventListener('appinstalled', handleAppInstalled);
    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener('change', handleDisplayModeChange);
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('pwa-prompt-ready', handlePromptReady);
      window.removeEventListener('appinstalled', handleAppInstalled);
      if (mediaQuery.removeEventListener) {
        mediaQuery.removeEventListener('change', handleDisplayModeChange);
      }
    };
  }, []);

  const handleInstallAppClick = async () => {
    const promptEvent = deferredPrompt || window.__deferredPwaPrompt;
    if (promptEvent) {
      try {
        promptEvent.prompt();
        const { outcome } = await promptEvent.userChoice;
        if (outcome === 'accepted') {
          window.__deferredPwaPrompt = null;
          setDeferredPrompt(null);
        }
        return;
      } catch {
        // Fallback to guide modal if prompt fails
      }
    }
    setShowInstallGuideModal(true);
  };

  const handleChooseYear = (yr) => {
    if (onSelectYear) {
      onSelectYear(String(yr));
    }
    setIsYearDrawerOpen(false);
  };

  const handleCreateNewYear = (e) => {
    e.preventDefault();
    const cleaned = String(newYearInput || '').trim();
    if (!/^\d{4}$/.test(cleaned)) return;
    if (onAddYear) {
      onAddYear(cleaned);
    }
    setNewYearInput('');
    setShowAddYearForm(false);
    setIsYearDrawerOpen(false);
  };

  return (
    <>
      <header className="no-print" style={{
        background: 'linear-gradient(135deg, #78350f 0%, #b45309 60%, #d97706 100%)',
        color: '#ffffff',
        padding: isMobile ? '8px 10px 9px' : '11px 20px',
        boxShadow: '0 4px 12px rgba(180, 83, 9, 0.25)',
        position: 'sticky',
        top: 0,
        zIndex: 100
      }}>
        {isMobile ? (
          <div style={{
            maxWidth: 1200,
            margin: '0 auto',
            display: 'flex',
            flexDirection: 'column',
            gap: 7
          }}>
            {/* Mobile Row 1: School Logo & Title (+ compact Install button if in browser) */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              minWidth: 0
            }}>
              <div
                onClick={() => setIsYearDrawerOpen(true)}
                title="ចុចទីនេះដើម្បីប្ដូរឆ្នាំ ឬជ្រើសរើសឯកសារទាំង ៩"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 9,
                  cursor: 'pointer',
                  minWidth: 0,
                  flex: 1
                }}
              >
                <img
                  src="/logo-header.png"
                  alt="ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង Logo"
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: '50%',
                    objectFit: 'contain',
                    background: '#ffffff',
                    padding: 2,
                    boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
                    border: '2px solid rgba(255, 255, 255, 0.8)',
                    flexShrink: 0
                  }}
                />
                <div style={{ minWidth: 0 }}>
                  <h1 className="font-moul" style={{ fontSize: 13.2, margin: 0, textShadow: '0 1px 2px rgba(0,0,0,0.2)', lineHeight: 1.35, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {metadata.school}
                  </h1>
                  <p style={{ fontSize: 10.2, opacity: 0.9, margin: 0, lineHeight: 1.3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {metadata.ministry} • {metadata.location}
                  </p>
                </div>
              </div>

              {!isStandalone && (
                <button
                  type="button"
                  onClick={handleInstallAppClick}
                  title="ដំឡើងកម្មវិធីលើទូរសព្ទ (Install App)"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    background: '#ffffff',
                    border: '1px solid rgba(255, 255, 255, 0.9)',
                    color: '#92400e',
                    padding: '4px 8px',
                    borderRadius: 8,
                    fontSize: 11,
                    fontWeight: 800,
                    cursor: 'pointer',
                    boxShadow: '0 2px 6px rgba(0, 0, 0, 0.16)',
                    flexShrink: 0,
                    whiteSpace: 'nowrap'
                  }}
                >
                  <Download size={13} strokeWidth={2.5} color="#b45309" />
                  <span>ដំឡើង</span>
                </button>
              )}
            </div>

            {/* Mobile Row 2: Single Unified Row — Status + បញ្ជីសិស្ស + ឆ្នាំ/ខែ/សោ + 📱/🖥️ */}
            <div
              className="module-bar-mobile-scroll"
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'nowrap',
                gap: 5,
                overflowX: 'auto',
                overflowY: 'hidden',
                paddingBottom: 1
              }}
            >
              {/* Left Cluster: AI, Cloud DB, Theme, បញ្ជីសិស្ស */}
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                <div
                  onClick={onOpenSettings || undefined}
                  title={
                    onOpenSettings
                      ? (isOnline && hasApiKey
                          ? "AI Vision សកម្ម (Gemini) • ចុចដើម្បីកំណត់ Telegram Bot & AI"
                          : isOnline
                            ? "Online • ចុចដើម្បីកំណត់ Telegram Bot & AI"
                            : "Offline Mode • ចុចដើម្បីកំណត់")
                      : (isOnline && hasApiKey ? "AI Vision សកម្ម (Gemini)" : isOnline ? "Online" : "Offline Mode")
                  }
                  style={{
                    width: 26,
                    height: 26,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: (isOnline && hasApiKey) ? 'rgba(22, 101, 52, 0.45)' : isOnline ? 'rgba(180, 83, 9, 0.45)' : 'rgba(185, 28, 28, 0.45)',
                    border: `1px solid ${(isOnline && hasApiKey) ? 'rgba(74, 222, 128, 0.5)' : isOnline ? 'rgba(251, 191, 36, 0.5)' : 'rgba(248, 113, 113, 0.4)'}`,
                    borderRadius: 999,
                    cursor: onOpenSettings ? 'pointer' : 'default',
                    flexShrink: 0
                  }}
                >
                  {isOnline && hasApiKey ? (
                    <Sparkles size={13} color="#86efac" />
                  ) : isOnline ? (
                    <Wifi size={13} color="#fde047" />
                  ) : (
                    <WifiOff size={13} color="#fca5a5" />
                  )}
                </div>

                {cloudStatus === 'connected' && (
                  <div
                    title="ភ្ជាប់ Cloud Database (Supabase) ដោយជោគជ័យ"
                    style={{
                      width: 26,
                      height: 26,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: 'rgba(15, 118, 110, 0.45)',
                      border: '1px solid rgba(45, 212, 191, 0.5)',
                      borderRadius: 999,
                      flexShrink: 0
                    }}
                  >
                    <Database size={13} color="#2dd4bf" />
                  </div>
                )}
                {cloudStatus === 'syncing' && (
                  <div
                    title="កំពុងដំណើរការ Syncing..."
                    style={{
                      width: 26,
                      height: 26,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: 'rgba(217, 119, 6, 0.45)',
                      border: '1px solid rgba(251, 191, 36, 0.5)',
                      borderRadius: 999,
                      flexShrink: 0
                    }}
                  >
                    <Database size={13} color="#fde047" className="spin" />
                  </div>
                )}

                {onToggleThemeMode && (
                  <button
                    type="button"
                    onClick={onToggleThemeMode}
                    aria-label={themeMode === 'dark' ? 'ប្ដូរទៅទម្រង់ភ្លឺ (Light Mode)' : 'ប្ដូរទៅទម្រង់ងងឹត (Dark Mode)'}
                    style={{
                      width: 26,
                      height: 26,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: themeMode === 'dark' ? 'rgba(15, 23, 42, 0.68)' : 'rgba(254, 243, 199, 0.22)',
                      border: themeMode === 'dark'
                        ? '1px solid rgba(147, 197, 253, 0.65)'
                        : '1px solid rgba(253, 224, 71, 0.65)',
                      borderRadius: 999,
                      padding: 0,
                      cursor: 'pointer',
                      flexShrink: 0
                    }}
                  >
                    {themeMode === 'dark' ? (
                      <Moon size={13} color="#93c5fd" fill="#93c5fd" />
                    ) : (
                      <Sun size={13} color="#fde047" />
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={onOpenStudentMaster}
                  title="គ្រប់គ្រងបញ្ជីឈ្មោះសមណសិស្ស"
                  style={{
                    height: 26,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    background: 'rgba(255, 255, 255, 0.16)',
                    border: '1px solid rgba(255, 255, 255, 0.32)',
                    color: '#ffffff',
                    padding: '0 6px',
                    borderRadius: 8,
                    fontSize: 11.5,
                    cursor: 'pointer',
                    flexShrink: 0
                  }}
                >
                  <Users size={13.5} />
                  <span style={{
                    background: '#ffffff',
                    color: '#92400e',
                    fontSize: 10.5,
                    fontWeight: 800,
                    padding: '0.5px 5px',
                    borderRadius: 999,
                    lineHeight: 1.35
                  }}>
                    {studentCount}
                  </span>
                </button>
              </div>

              {/* Center Cluster: Compact Inline Year + Month + Lock Capsule */}
              {onSelectMonth && (
                <div
                  className="header-period-capsule"
                  style={{
                    height: 28,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    background: 'rgba(255, 255, 255, 0.18)',
                    border: '1px solid rgba(255, 255, 255, 0.28)',
                    borderRadius: 9,
                    padding: '2px 3px 2px 6px',
                    boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.16)',
                    flexShrink: 0,
                    minWidth: 0
                  }}
                >
                  <button
                    type="button"
                    className="header-year-btn"
                    onClick={() => setIsYearDrawerOpen(true)}
                    title={`ឆ្នាំសិក្សា ${fmtNum(selectedYear)} • ចុចដើម្បីប្ដូរឆ្នាំ`}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      padding: '0 2px',
                      margin: 0,
                      color: '#ffffff',
                      fontSize: 13.5,
                      fontWeight: 900,
                      lineHeight: 1,
                      fontFamily: 'inherit',
                      cursor: 'pointer',
                      textShadow: '0 1px 4px rgba(0, 0, 0, 0.24)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      flexShrink: 0,
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {fmtNum(selectedYear)}
                  </button>

                  <PeriodDropdown
                    periodMode={enableMultiPeriod ? periodMode : 'month'}
                    setPeriodMode={onSelectPeriodMode}
                    selectedYear={selectedYear}
                    selectedMonth={currentMonth}
                    onSelectMonth={onSelectMonth}
                    allLeaves={allLeaves}
                    allFinance={allFinance}
                    allIdCards={allIdCards}
                    allAdminReports={allAdminReports}
                    sectionMode={sectionMode}
                    fmtNum={fmtNum}
                    useKhmerNumerals={useKhmerNumerals}
                    isMobile={true}
                    enableMultiPeriod={enableMultiPeriod}
                    latestMonthKey={latestMonthKey}
                    isMonthLocked={isMonthLocked}
                    compactTrigger={true}
                    compactMobileInline={true}
                    variant="header"
                  />

                  {showLockToggle && (
                    <button
                      type="button"
                      className="header-lock-icon-btn"
                      data-locked={isOldLockedMonth ? 'true' : 'false'}
                      onClick={() => onToggleMonthLock(currentMonth)}
                      aria-label={
                        isOldLockedMonth
                          ? 'ខែចាស់កំពុងជាប់សោរការពារ (ចុចដើម្បីដោះសោ)'
                          : 'កំពុងបើកសិទ្ធិកែប្រែ (ចុចដើម្បីចាក់សោរ)'
                      }
                      style={{
                        width: 24,
                        height: 24,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: isOldLockedMonth ? 'rgba(254, 243, 199, 0.96)' : 'rgba(209, 250, 229, 0.96)',
                        border: `1px solid ${isOldLockedMonth ? '#fbbf24' : '#34d399'}`,
                        color: isOldLockedMonth ? '#b45309' : '#047857',
                        padding: 0,
                        borderRadius: 6,
                        cursor: 'pointer',
                        flexShrink: 0
                      }}
                    >
                      {isOldLockedMonth ? <Lock size={12.5} strokeWidth={2.4} /> : <Unlock size={12.5} strokeWidth={2.4} />}
                    </button>
                  )}
                </div>
              )}

              {/* Right Cluster: Compact Sliding Mobile / PC A4 Toggle Switch */}
              {onToggleMobilePreviewA4 && (
                <button
                  type="button"
                  role="switch"
                  aria-checked={mobilePreviewA4}
                  onClick={onToggleMobilePreviewA4}
                  title={mobilePreviewA4 ? 'ប្ដូរមកទម្រង់កាតទូរសព្ទ (Mobile)' : 'ប្ដូរទៅមើលទម្រង់ក្រដាសកុំព្យូទ័រ (PC A4)'}
                  style={{
                    position: 'relative',
                    width: 48,
                    height: 28,
                    borderRadius: 999,
                    border: mobilePreviewA4
                      ? '1.2px solid rgba(125, 211, 252, 0.9)'
                      : '1.2px solid rgba(255, 255, 255, 0.42)',
                    background: mobilePreviewA4
                      ? 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)'
                      : 'rgba(255, 255, 255, 0.22)',
                    padding: 2,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    transition: 'all 0.22s cubic-bezier(0.4, 0, 0.2, 1)',
                    boxShadow: 'inset 0 1px 2px rgba(0, 0, 0, 0.14)',
                    flexShrink: 0
                  }}
                >
                  <span style={{
                    width: 20,
                    height: 20,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: mobilePreviewA4 ? 'rgba(255,255,255,0.75)' : 'transparent'
                  }}>
                    <Smartphone size={11.5} strokeWidth={2.3} />
                  </span>
                  <span style={{
                    width: 20,
                    height: 20,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: mobilePreviewA4 ? 'transparent' : 'rgba(255,255,255,0.88)'
                  }}>
                    <Monitor size={11.5} strokeWidth={2.3} />
                  </span>
                  <span style={{
                    position: 'absolute',
                    top: 2,
                    left: 2,
                    width: 22,
                    height: 22,
                    borderRadius: '50%',
                    background: '#ffffff',
                    color: mobilePreviewA4 ? '#0284c7' : '#b45309',
                    boxShadow: '0 1.5px 4px rgba(15, 23, 42, 0.26)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transform: mobilePreviewA4 ? 'translateX(20px)' : 'translateX(0px)',
                    transition: 'transform 0.22s cubic-bezier(0.4, 0, 0.2, 1), color 0.2s'
                  }}>
                    {mobilePreviewA4 ? (
                      <Monitor size={12} strokeWidth={2.5} />
                    ) : (
                      <Smartphone size={12} strokeWidth={2.5} />
                    )}
                  </span>
                </button>
              )}
            </div>
          </div>
        ) : (
        <div style={{
          maxWidth: 1200,
          margin: '0 auto',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12
        }}>
          {/* Left: Clickable School Logo & Branding -> Opens Left Year Drawer */}
          <div
            onClick={() => setIsYearDrawerOpen(true)}
            title="ចុចទីនេះដើម្បីប្ដូរឆ្នាំទិន្នន័យ (២០២៦, ២០២៧...)"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: isMobile ? 9 : 11,
              cursor: 'pointer',
              minWidth: 0
            }}
          >
            <img
              src="/logo-header.png"
              alt="ពុទ្ធិកបឋមសិក្សាកម្រង ហ៊ុន ណេង Logo"
              style={{
                width: isMobile ? 40 : 48,
                height: isMobile ? 40 : 48,
                borderRadius: '50%',
                objectFit: 'contain',
                background: '#ffffff',
                padding: 2,
                boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
                border: '2px solid rgba(255, 255, 255, 0.8)',
                flexShrink: 0
              }}
            />

            <div style={{ minWidth: 0 }}>
              <h1 className="font-moul" style={{ fontSize: isMobile ? 13.5 : 15, margin: 0, textShadow: '0 1px 2px rgba(0,0,0,0.2)', lineHeight: 1.35 }}>
                {metadata.school}
              </h1>
              <p style={{ fontSize: isMobile ? 10.5 : 12, opacity: 0.9, margin: 0, lineHeight: 1.3 }}>
                {metadata.ministry} • {metadata.location}
              </p>
            </div>
          </div>

          {/* Center (PC) / Bottom Strip (Mobile): Big Active Year (២០២៦) + Smart Date Button + Icon-Only Lock Toggle */}
          {onSelectMonth && (
            <div
              className="header-period-capsule"
              style={{
                order: isMobile ? 3 : 0,
                width: isMobile ? '100%' : 'auto',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: isMobile ? 'space-between' : 'center',
                gap: isMobile ? 8 : 10,
                background: 'rgba(255, 255, 255, 0.18)',
                border: '1px solid rgba(255, 255, 255, 0.28)',
                borderRadius: isMobile ? 12 : 14,
                padding: isMobile ? '5px 8px 5px 12px' : '4px 6px 4px 13px',
                boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.16), 0 2px 8px rgba(0, 0, 0, 0.12)',
                flexShrink: 0
              }}
            >
              {/* Big Active Year Display (Click to open Year Switcher Drawer) */}
              <button
                type="button"
                className="header-year-btn"
                onClick={() => setIsYearDrawerOpen(true)}
                title={`ឆ្នាំសិក្សា ${fmtNum(selectedYear)} • ចុចដើម្បីប្ដូរឆ្នាំទិន្នន័យ`}
                style={{
                  background: 'transparent',
                  border: 'none',
                  padding: '2px 4px',
                  margin: 0,
                  color: '#ffffff',
                  fontSize: isMobile ? 23 : 27,
                  fontWeight: 900,
                  lineHeight: 1,
                  letterSpacing: '0.03em',
                  fontFamily: 'inherit',
                  cursor: 'pointer',
                  textShadow: '0 2px 6px rgba(0, 0, 0, 0.24)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  borderRadius: 8,
                  transition: 'opacity 0.15s ease, transform 0.15s ease',
                  flexShrink: 0
                }}
              >
                {fmtNum(selectedYear)}
              </button>

              {!isMobile && (
                <span
                  aria-hidden="true"
                  style={{
                    width: 1,
                    height: 24,
                    background: 'rgba(255, 255, 255, 0.32)',
                    flexShrink: 0
                  }}
                />
              )}

              {/* Date Picker Button + Icon-Only Lock Toggle */}
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                <PeriodDropdown
                  periodMode={enableMultiPeriod ? periodMode : 'month'}
                  setPeriodMode={onSelectPeriodMode}
                  selectedYear={selectedYear}
                  selectedMonth={currentMonth}
                  onSelectMonth={onSelectMonth}
                  allLeaves={allLeaves}
                  allFinance={allFinance}
                  allIdCards={allIdCards}
                  allAdminReports={allAdminReports}
                  sectionMode={sectionMode}
                  fmtNum={fmtNum}
                  useKhmerNumerals={useKhmerNumerals}
                  isMobile={isMobile}
                  enableMultiPeriod={enableMultiPeriod}
                  latestMonthKey={latestMonthKey}
                  isMonthLocked={isMonthLocked}
                  compactTrigger={true}
                  variant="header"
                />

                {showLockToggle && (
                  <button
                    type="button"
                    className="header-lock-icon-btn"
                    data-locked={isOldLockedMonth ? 'true' : 'false'}
                    onClick={() => onToggleMonthLock(currentMonth)}
                    aria-label={
                      isOldLockedMonth
                        ? 'ខែចាស់កំពុងជាប់សោរការពារ (ចុចដើម្បីដោះសោ កែប្រែទិន្នន័យ)'
                        : 'កំពុងបើកសិទ្ធិកែប្រែ (ចុចដើម្បីចាក់សោរ ការពារ)'
                    }
                    title={
                      isOldLockedMonth
                        ? 'ខែចាស់កំពុងជាប់សោរការពារ (ចុចដើម្បីដោះសោ 🔓 កែប្រែទិន្នន័យ)'
                        : 'កំពុងបើកសិទ្ធិកែប្រែ (ចុចដើម្បីចាក់សោរ 🔒 ការពារ)'
                    }
                    style={{
                      width: isMobile ? 32 : 34,
                      height: isMobile ? 32 : 34,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: isOldLockedMonth ? 'rgba(254, 243, 199, 0.96)' : 'rgba(209, 250, 229, 0.96)',
                      border: `1px solid ${isOldLockedMonth ? '#fbbf24' : '#34d399'}`,
                      color: isOldLockedMonth ? '#b45309' : '#047857',
                      padding: 0,
                      borderRadius: 9,
                      cursor: 'pointer',
                      boxShadow: '0 2px 5px rgba(0, 0, 0, 0.14)',
                      transition: 'all 0.15s ease',
                      flexShrink: 0
                    }}
                  >
                    {isOldLockedMonth ? <Lock size={15} strokeWidth={2.3} /> : <Unlock size={15} strokeWidth={2.3} />}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Right: Actions and Status Indicators */}
          <div style={{
            order: isMobile ? 2 : 0,
            display: 'flex',
            alignItems: 'center',
            gap: isMobile ? 6 : 8,
            flexWrap: 'wrap'
          }}>
            {/* Online/Offline & AI Vision / Telegram Settings Shortcut */}
            <div
              onClick={onOpenSettings || undefined}
              title={
                onOpenSettings
                  ? (isOnline && hasApiKey
                      ? "AI Vision សកម្ម (Gemini) • ចុចដើម្បីកំណត់ Telegram Bot & AI"
                      : isOnline
                        ? "Online • ចុចដើម្បីកំណត់ Telegram Bot & AI"
                        : "Offline Mode • ចុចដើម្បីកំណត់")
                  : (isOnline && hasApiKey ? "AI Vision សកម្ម (Gemini)" : isOnline ? "Online" : "Offline Mode")
              }
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: (isOnline && hasApiKey) ? 'rgba(22, 101, 52, 0.45)' : isOnline ? 'rgba(180, 83, 9, 0.45)' : 'rgba(185, 28, 28, 0.45)',
                border: `1px solid ${(isOnline && hasApiKey) ? 'rgba(74, 222, 128, 0.5)' : isOnline ? 'rgba(251, 191, 36, 0.5)' : 'rgba(248, 113, 113, 0.4)'}`,
                padding: '6px 8px',
                borderRadius: 20,
                cursor: onOpenSettings ? 'pointer' : 'default'
              }}
            >
              {isOnline && hasApiKey ? (
                <Sparkles size={15} color="#86efac" />
              ) : isOnline ? (
                <Wifi size={15} color="#fde047" />
              ) : (
                <WifiOff size={15} color="#fca5a5" />
              )}
            </div>

            {/* Cloud Database Sync Status */}
            {cloudStatus === 'connected' && (
              <div
                title="ភ្ជាប់ Cloud Database (Supabase) ដោយជោគជ័យ"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: 'rgba(15, 118, 110, 0.45)',
                  border: '1px solid rgba(45, 212, 191, 0.5)',
                  padding: '6px 8px',
                  borderRadius: 20
                }}
              >
                <Database size={15} color="#2dd4bf" />
              </div>
            )}
            {cloudStatus === 'syncing' && (
              <div
                title="កំពុងដំណើរការ Syncing..."
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: 'rgba(217, 119, 6, 0.45)',
                  border: '1px solid rgba(251, 191, 36, 0.5)',
                  padding: '6px 8px',
                  borderRadius: 20
                }}
              >
                <Database size={15} color="#fde047" className="spin" />
              </div>
            )}

            {/* Light Mode (Sun ☀️) / Dark Mode (Moon 🌙) Toggle Button */}
            {onToggleThemeMode && (
              <button
                type="button"
                onClick={onToggleThemeMode}
                aria-label={themeMode === 'dark' ? 'ប្ដូរទៅទម្រង់ភ្លឺ (Light Mode)' : 'ប្ដូរទៅទម្រង់ងងឹត (Dark Mode)'}
                title={
                  themeMode === 'dark'
                    ? 'កំពុងប្រើទម្រង់ងងឹត (Dark Mode) • ចុចដើម្បីប្ដូរទៅទម្រង់ភ្លឺ (Light Mode)'
                    : 'កំពុងប្រើទម្រង់ភ្លឺ (Light Mode) • ចុចដើម្បីប្ដូរទៅទម្រង់ងងឹត (Dark Mode)'
                }
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: themeMode === 'dark' ? 'rgba(15, 23, 42, 0.68)' : 'rgba(254, 243, 199, 0.22)',
                  border: themeMode === 'dark'
                    ? '1px solid rgba(147, 197, 253, 0.65)'
                    : '1px solid rgba(253, 224, 71, 0.65)',
                  padding: '6px 9px',
                  borderRadius: 20,
                  cursor: 'pointer',
                  boxShadow: themeMode === 'dark'
                    ? '0 2px 6px rgba(15, 23, 42, 0.35)'
                    : '0 2px 6px rgba(251, 191, 36, 0.18)',
                  transition: 'all 0.2s ease'
                }}
              >
                {themeMode === 'dark' ? (
                  <Moon size={15} color="#93c5fd" fill="#93c5fd" />
                ) : (
                  <Sun size={15} color="#fde047" />
                )}
              </button>
            )}

            {/* Discreet Student Master Button */}
            <button
              onClick={onOpenStudentMaster}
              title="គ្រប់គ្រងបញ្ជីឈ្មោះសមណសិស្ស"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                background: 'rgba(255, 255, 255, 0.15)',
                border: '1px solid rgba(255, 255, 255, 0.3)',
                color: '#ffffff',
                padding: '6px 12px',
                borderRadius: 8,
                fontSize: 13,
                cursor: 'pointer'
              }}
            >
              <Users size={16} />
              <span className="hide-on-mobile">បញ្ជីសិស្ស</span>
              <span style={{
                background: '#ffffff',
                color: '#92400e',
                fontSize: 11,
                fontWeight: 700,
                padding: '1px 6px',
                borderRadius: 10
              }}>
                {studentCount}
              </span>
            </button>

            {/* Install Standalone App (PWA) Button */}
            {!isStandalone && (
              <button
                type="button"
                onClick={handleInstallAppClick}
                title="ទាញយក និងដំឡើងកម្មវិធីដាក់លើទូរសព្ទ ឬកុំព្យូទ័រ (Install App)"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  background: '#ffffff',
                  border: '1px solid rgba(255, 255, 255, 0.9)',
                  color: '#92400e',
                  padding: '6px 11px',
                  borderRadius: 8,
                  fontSize: 12.5,
                  fontWeight: 800,
                  cursor: 'pointer',
                  boxShadow: '0 2px 6px rgba(0, 0, 0, 0.16)'
                }}
              >
                <Download size={15} strokeWidth={2.5} color="#b45309" />
                <span>ដំឡើង App</span>
              </button>
            )}
          </div>
        </div>
        )}
      </header>

      {/* ================================================================== */}
      {/* MOBILE LEFT-EDGE MINI PEEK TAB (Signals & pulls open 9-doc drawer) */}
      {/* Kept mounted while isMobile so W3C Touch Events stay attached when */}
      {/* swiping directly on this tab (never detached mid-touchmove!).      */}
      {/* ================================================================== */}
      {isMobile && (() => {
        const isPeekHidden = Boolean(isMobileDrawerMounted || showLoginModal || showInstallGuideModal);
        return (
          <button
            type="button"
            className={`no-print agy-mobile-drawer-edge-peek${isPeekHidden ? ' is-hidden' : ''}`}
            tabIndex={isPeekHidden ? -1 : 0}
            aria-hidden={isPeekHidden || undefined}
            onClick={() => {
              if (suppressPeekClickRef.current || isPeekHidden) return;
              setIsYearDrawerOpen(true);
            }}
            aria-label="អូស ឬចុចដើម្បីបើកបញ្ជីឯកសារទាំង ៩"
            title="អូសទៅស្ដាំ ឬចុចដើម្បីបើកបញ្ជីឯកសារទាំង ៩"
          >
            <span className="agy-mobile-drawer-edge-chevron" aria-hidden="true">
              <ChevronRight size={9.5} strokeWidth={2.8} />
            </span>
          </button>
        );
      })()}

      {/* ================================================================== */}
      {/* LEFT SIDEBAR DRAWER FOR SELECTING YEAR (2025, 2026, 2027...)       */}
      {/* ================================================================== */}
      {((isMobile && isMobileDrawerMounted) || (!isMobile && isYearDrawerOpen)) && (() => {
        const mobileWidthEst = getMobileDrawerWidth();
        const mobileProgress = isMobile
          ? (isMobileDrawerDragging && mobileDrawerDragX !== null
              ? Math.max(0, Math.min(1, 1 + mobileDrawerDragX / Math.max(1, mobileWidthEst)))
              : isMobileDrawerShown
                ? 1
                : 0)
          : 1;
        const mobileTranslate = isMobile
          ? (isMobileDrawerDragging && mobileDrawerDragX !== null
              ? `translate3d(${mobileDrawerDragX}px, 0, 0)`
              : isMobileDrawerShown
                ? 'translate3d(0, 0, 0)'
                : 'translate3d(-100%, 0, 0)')
          : undefined;

        return (
        <div
          className="no-print"
          onClick={() => {
            if (suppressPeekClickRef.current) return;
            setIsYearDrawerOpen(false);
          }}
          style={{
            position: 'fixed',
            inset: 0,
            background: isMobile
              ? `rgba(15, 23, 42, ${(0.55 * mobileProgress).toFixed(3)})`
              : 'rgba(15, 23, 42, 0.55)',
            backdropFilter: isMobile ? `blur(${(2.4 * mobileProgress).toFixed(2)}px)` : 'blur(2px)',
            WebkitBackdropFilter: isMobile ? `blur(${(2.4 * mobileProgress).toFixed(2)}px)` : 'blur(2px)',
            transition: isMobile && !isMobileDrawerDragging ? 'background 0.24s ease, backdrop-filter 0.24s ease' : 'none',
            zIndex: 999,
            display: 'flex',
            justifyContent: 'flex-start'
          }}
        >
          <div
            ref={isMobile ? mobileDrawerSheetRef : undefined}
            className={isMobile ? 'agy-mobile-drawer-sheet-mobile' : undefined}
            onClick={e => e.stopPropagation()}
            style={
              isMobile
                ? {
                    transform: mobileTranslate,
                    transition: isMobileDrawerDragging
                      ? 'none'
                      : 'transform 0.26s cubic-bezier(0.22, 1, 0.36, 1)'
                  }
                : {
                    width: 320,
                    maxWidth: '86vw',
                    height: '100%',
                    background: '#ffffff',
                    boxShadow: '8px 0 28px rgba(0,0,0,0.22)',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    overflowY: 'auto'
                  }
            }
          >
            {isMobile && (
              <button
                type="button"
                className="no-print agy-mobile-drawer-close-tab"
                onClick={() => {
                  if (suppressPeekClickRef.current) return;
                  setIsYearDrawerOpen(false);
                }}
                aria-label="អូសទៅឆ្វេង ឬចុចដើម្បីបិទបញ្ជីឯកសារ"
                title="អូសទៅឆ្វេង ឬចុចដើម្បីបិទ"
              >
                <ChevronLeft size={9.5} strokeWidth={2.8} />
              </button>
            )}

            <div
              className={isMobile ? 'agy-mobile-drawer-panel-mobile' : undefined}
              style={isMobile ? undefined : { display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: '100%' }}
            >
            {/* Top Drawer Header */}
            <div style={isMobile ? { display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 } : undefined}>
              <div style={{
                background: 'linear-gradient(135deg, #78350f 0%, #b45309 100%)',
                color: '#ffffff',
                padding: '18px 16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                flexShrink: 0
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <img
                    src="/logo-header.png"
                    alt="Logo"
                    onClick={() => {
                      setIsYearDrawerOpen(false);
                      setLoginError('');
                      setLoginUsername('');
                      setLoginPin('');
                      setShowLoginModal(true);
                    }}
                    style={{
                      width: 42,
                      height: 42,
                      borderRadius: '50%',
                      background: '#ffffff',
                      padding: 2,
                      objectFit: 'contain',
                      cursor: 'pointer'
                    }}
                  />
                  <div>
                    <div className="font-moul" style={{ fontSize: 13 }}>
                      {metadata.school}
                    </div>
                    <div style={{ fontSize: 11, opacity: 0.9 }}>
                      {isMobile ? 'ជ្រើសរើសឆ្នាំ និងឯកសារទាំង ៩' : 'ជ្រើសរើសសៀវភៅទិន្នន័យប្រចាំឆ្នាំ'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsYearDrawerOpen(false)}
                  style={{
                    background: 'rgba(255,255,255,0.18)',
                    border: 'none',
                    color: '#ffffff',
                    width: 30,
                    height: 30,
                    borderRadius: 8,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer'
                  }}
                >
                  <X size={18} />
                </button>
              </div>

              {/* Year List (+ Mobile 9-Document Vertical List) */}
              {isMobile ? (
                <div style={{ padding: '12px 12px 18px', display: 'flex', flexDirection: 'column', gap: 12, flex: 1, minHeight: 0, overflowY: 'auto', WebkitOverflowScrolling: 'touch' }}>
                  {/* 1-Row Horizontal Years Strip (Mobile) */}
                  <div>
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      marginBottom: 8,
                      padding: '0 2px'
                    }}>
                      <span style={{ fontSize: 12, fontWeight: 700, color: '#64748b' }}>
                        📅 ឆ្នាំទិន្នន័យ៖
                      </span>
                      {(() => {
                        const curYrItem = yearStatsList.find(it => String(it.year) === String(activeYear));
                        if (!curYrItem) return null;
                        return (
                          <span style={{ fontSize: 11, fontWeight: 600, color: '#94a3b8' }}>
                            {curYrItem.leaveCount > 0 || curYrItem.financeCount > 0
                              ? `${fmtNum(curYrItem.activeMonthsCount)} ខែ • ច្បាប់ ${fmtNum(curYrItem.leaveCount)}`
                              : 'ទិន្នន័យទទេ'}
                          </span>
                        );
                      })()}
                    </div>

                    <div
                      className="module-bar-mobile-scroll"
                      style={{
                        display: 'flex',
                        flexDirection: 'row',
                        flexWrap: 'nowrap',
                        alignItems: 'center',
                        gap: 7,
                        overflowX: 'auto',
                        overflowY: 'hidden',
                        paddingBottom: 2
                      }}
                    >
                      {yearStatsList.map(item => {
                        const isCurrent = String(item.year) === String(activeYear);
                        return (
                          <button
                            key={item.year}
                            type="button"
                            onClick={() => handleChooseYear(item.year)}
                            style={{
                              height: 34,
                              padding: '0 12px',
                              borderRadius: 10,
                              border: isCurrent ? '1.8px solid #d97706' : '1px solid #e2e8f0',
                              background: isCurrent
                                ? 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)'
                                : '#f8fafc',
                              color: isCurrent ? '#92400e' : '#334155',
                              fontSize: 13.5,
                              fontWeight: isCurrent ? 800 : 700,
                              fontFamily: 'inherit',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 5,
                              whiteSpace: 'nowrap',
                              flexShrink: 0,
                              boxShadow: isCurrent ? '0 2px 8px rgba(217,119,6,0.16)' : 'none',
                              transition: 'all 0.15s'
                            }}
                          >
                            <span>ឆ្នាំ {fmtNum(item.year)}</span>
                            {isCurrent && <CheckCircle2 size={14} color="#d97706" strokeWidth={2.5} />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Divider */}
                  <div style={{ height: 1, background: '#e2e8f0' }} />

                  {/* Mobile Home + 9 Document Modules Vertical List */}
                  <div>
                    <div style={{
                      fontSize: 12,
                      fontWeight: 700,
                      color: '#64748b',
                      marginBottom: 8,
                      paddingLeft: 2
                    }}>
                      📂 បញ្ជីឯកសារទាំង ៩ និងទំព័រដើម៖
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {/* Active Homepage Row */}
                      {(() => {
                        const homeMeta = getMobileDrawerModuleMeta(safeHomeMode);
                        if (!homeMeta) return null;
                        const isHomeActive = appMode === safeHomeMode;
                        return (
                          <button
                            type="button"
                            onClick={() => {
                              if (onGoHome) onGoHome();
                              setIsYearDrawerOpen(false);
                            }}
                            style={{
                              width: '100%',
                              textAlign: 'left',
                              padding: '8px 10px',
                              borderRadius: 11,
                              border: isHomeActive ? '1.8px solid #d97706' : '1px solid #fde68a',
                              background: isHomeActive ? '#fffbeb' : '#fffdf5',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 9,
                              boxShadow: isHomeActive ? '0 2px 8px rgba(217,119,6,0.15)' : 'none'
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
                              <span style={{
                                width: 30,
                                height: 30,
                                borderRadius: 8,
                                background: homeMeta.gradient,
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0,
                                boxShadow: '0 2px 5px rgba(15,23,42,0.16)'
                              }}>
                                <Home size={15} strokeWidth={2.5} color="#ffffff" />
                              </span>
                              <span style={{
                                fontSize: 13.2,
                                fontWeight: 800,
                                color: '#92400e',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap'
                              }}>
                                {homeMeta.label}
                              </span>
                            </div>
                            <span style={{
                              fontSize: 10,
                              fontWeight: 800,
                              padding: '2px 7px',
                              borderRadius: 999,
                              background: isHomeActive ? '#d97706' : '#fef3c7',
                              color: isHomeActive ? '#ffffff' : '#b45309',
                              flexShrink: 0
                            }}>
                              {isHomeActive ? 'កំពុងបើក' : 'ទំព័រដើម'}
                            </span>
                          </button>
                        );
                      })()}

                      {/* 9 Document Modules Vertical List */}
                      {mobileNineModuleIds.map((modId) => {
                        const meta = getMobileDrawerModuleMeta(modId);
                        if (!meta) return null;
                        const isActive = appMode === modId;
                        return (
                          <div
                            key={modId}
                            onClick={() => {
                              if (modId !== appMode && onSelectAppMode) {
                                onSelectAppMode(modId);
                              }
                              setIsYearDrawerOpen(false);
                            }}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                if (modId !== appMode && onSelectAppMode) {
                                  onSelectAppMode(modId);
                                }
                                setIsYearDrawerOpen(false);
                              }
                            }}
                            style={{
                              width: '100%',
                              padding: '7px 8px 7px 10px',
                              borderRadius: 11,
                              border: isActive ? `1.8px solid ${meta.accent}` : '1px solid #e2e8f0',
                              background: isActive ? '#f8fafc' : '#ffffff',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 8,
                              boxShadow: isActive ? '0 2px 8px rgba(15,23,42,0.1)' : 'none',
                              transition: 'all 0.14s'
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0, flex: 1 }}>
                              <span style={{
                                width: 30,
                                height: 30,
                                borderRadius: 8,
                                background: meta.gradient,
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0,
                                boxShadow: '0 2px 5px rgba(15,23,42,0.16)'
                              }}>
                                {isActive ? <LayoutGrid size={15} strokeWidth={2.4} color="#ffffff" /> : meta.renderIcon()}
                              </span>
                              <span style={{
                                fontSize: 13,
                                fontWeight: isActive ? 800 : 700,
                                color: '#0f172a',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap'
                              }}>
                                {meta.label}
                              </span>
                            </div>

                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
                              {isActive && (
                                <span style={{
                                  fontSize: 10,
                                  fontWeight: 800,
                                  padding: '2px 7px',
                                  borderRadius: 999,
                                  background: meta.accent,
                                  color: '#ffffff'
                                }}>
                                  កំពុងបើក
                                </span>
                              )}
                              {onSetHomeMode && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    const swapped = swapModuleIntoHomeSlot(mobileNineModuleIds, modId, safeHomeMode);
                                    saveModuleBarOrder(swapped, modId);
                                    onSetHomeMode(modId);
                                    setIsYearDrawerOpen(false);
                                  }}
                                  title={`ដាក់ «${meta.label}» ជាទំព័រដើម (Homepage)`}
                                  aria-label={`ដាក់ ${meta.label} ជាទំព័រដើម`}
                                  style={{
                                    width: 26,
                                    height: 26,
                                    borderRadius: 8,
                                    border: '1px solid #e2e8f0',
                                    background: '#f8fafc',
                                    color: '#94a3b8',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    cursor: 'pointer',
                                    padding: 0
                                  }}
                                >
                                  <Home size={13} strokeWidth={2.3} />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ) : (
              <div style={{ padding: '16px 14px' }}>
                <div style={{
                  fontSize: 12,
                  fontWeight: 700,
                  color: '#64748b',
                  marginBottom: 10,
                  paddingLeft: 4
                }}>
                  📅 បញ្ជីឆ្នាំទិន្នន័យទាំងអស់៖
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {yearStatsList.map(item => {
                    const isCurrent = String(item.year) === String(activeYear);
                    return (
                      <button
                        key={item.year}
                        type="button"
                        onClick={() => handleChooseYear(item.year)}
                        style={{
                          width: '100%',
                          textAlign: 'left',
                          padding: '12px 14px',
                          borderRadius: 12,
                          border: isCurrent ? '2px solid #d97706' : '1px solid #e2e8f0',
                          background: isCurrent ? '#fffbeb' : '#f8fafc',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 10,
                          boxShadow: isCurrent ? '0 3px 10px rgba(217,119,6,0.12)' : 'none',
                          transition: 'all 0.15s'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                          <div style={{
                            width: 40,
                            height: 40,
                            borderRadius: 10,
                            background: isCurrent ? '#d97706' : '#e2e8f0',
                            color: isCurrent ? '#ffffff' : '#475569',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0
                          }}>
                            {isCurrent ? <FolderOpen size={20} /> : <Folder size={20} />}
                          </div>
                          <div>
                            <div style={{
                              fontSize: 15,
                              fontWeight: 800,
                              color: isCurrent ? '#92400e' : '#0f172a',
                              display: 'flex',
                              alignItems: 'center',
                              gap: 6
                            }}>
                              <span>ឆ្នាំ {fmtNum(item.year)}</span>
                              {isCurrent && (
                                <span style={{
                                  fontSize: 10,
                                  background: '#d97706',
                                  color: '#ffffff',
                                  padding: '1px 7px',
                                  borderRadius: 10,
                                  fontWeight: 700
                                }}>
                                  កំពុងបើក
                                </span>
                              )}
                            </div>
                            <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                              {item.leaveCount > 0 || item.financeCount > 0
                                ? `មានទិន្នន័យ ${fmtNum(item.activeMonthsCount)} ខែ • ច្បាប់ ${fmtNum(item.leaveCount)} លើក`
                                : 'មិនទាន់មានទិន្នន័យ (ទទេ)'}
                            </div>
                          </div>
                        </div>

                        {isCurrent && <CheckCircle2 size={18} color="#d97706" />}
                      </button>
                    );
                  })}
                </div>
              </div>
              )}
            </div>

            {/* Bottom Add New Year Action (Owner Only) */}
            {canAddNewYear && (
              <div style={{
                padding: 14,
                borderTop: '1px solid #e2e8f0',
                background: '#f8fafc',
                flexShrink: 0
              }}>
                {!showAddYearForm ? (
                  <button
                    type="button"
                    onClick={() => setShowAddYearForm(true)}
                    style={{
                      width: '100%',
                      padding: '10px 14px',
                      borderRadius: 10,
                      border: '1.5px dashed #cbd5e1',
                      background: '#ffffff',
                      color: '#334155',
                      fontSize: 13,
                      fontWeight: 700,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6,
                      cursor: 'pointer'
                    }}
                  >
                    <Plus size={16} color="#b45309" />
                    <span>បន្ថែមឆ្នាំសិក្សាថ្មី (ឧ. ២០២៨)...</span>
                  </button>
                ) : (
                  <form onSubmit={handleCreateNewYear} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: '#475569' }}>
                      វាយបញ្ចូលឆ្នាំថ្មី (ជាលេខ ៤ ខ្ទង់ ឧ. 2028)៖
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <input
                        type="number"
                        min="2020"
                        max="2100"
                        placeholder="2028"
                        value={newYearInput}
                        onChange={e => setNewYearInput(e.target.value)}
                        style={{
                          flex: 1,
                          padding: '7px 10px',
                          fontSize: 14,
                          fontWeight: 700,
                          borderRadius: 8,
                          border: '1px solid #cbd5e1'
                        }}
                      />
                      <button
                        type="submit"
                        style={{
                          background: '#b45309',
                          color: '#ffffff',
                          border: 'none',
                          borderRadius: 8,
                          padding: '7px 12px',
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: 'pointer'
                        }}
                      >
                        យល់ព្រម
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowAddYearForm(false)}
                        style={{
                          background: '#e2e8f0',
                          color: '#475569',
                          border: 'none',
                          borderRadius: 8,
                          padding: '7px 10px',
                          fontSize: 12,
                          fontWeight: 600,
                          cursor: 'pointer'
                        }}
                      >
                        បិទ
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}
            </div>
          </div>
        </div>
        );
      })()}

      {/* ================================================================== */}
      {/* STEALTH LOGIN MODAL (Triggered by Click 2 on Logo in Year Drawer)  */}
      {/* ================================================================== */}
      {showLoginModal && (
        <div
          className="no-print"
          onClick={() => setShowLoginModal(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(4px)',
            zIndex: 1200,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: 380,
              background: '#ffffff',
              borderRadius: 18,
              overflow: 'hidden',
              boxShadow: '0 22px 48px rgba(15, 23, 42, 0.35)',
              border: '1.5px solid #fde68a'
            }}
          >
            {/* Header */}
            <div style={{
              background: 'linear-gradient(135deg, #78350f 0%, #b45309 65%, #d97706 100%)',
              color: '#ffffff',
              padding: '16px 18px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <img
                  src="/logo-header.png"
                  alt="Logo"
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: '50%',
                    background: '#ffffff',
                    padding: 2,
                    objectFit: 'contain'
                  }}
                />
                <div>
                  <div className="font-moul" style={{ fontSize: 13 }}>
                    ផ្ទៀងផ្ទាត់សិទ្ធិប្រើប្រាស់
                  </div>
                  <div style={{ fontSize: 11, opacity: 0.9, marginTop: 2 }}>
                    {metadata.school}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowLoginModal(false)}
                style={{
                  background: 'rgba(255,255,255,0.2)',
                  border: 'none',
                  color: '#ffffff',
                  width: 30,
                  height: 30,
                  borderRadius: 8,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer'
                }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Body */}
            <div style={{ padding: '18px 18px 20px', display: 'flex', flexDirection: 'column', gap: 14 }}>
              {/* Current Role Status Badge */}
              <div style={{
                background: authSession?.role === 'owner'
                  ? '#fef3c7'
                  : authSession?.role === 'admin'
                    ? '#e0f2fe'
                    : '#f1f5f9',
                border: authSession?.role === 'owner'
                  ? '1px solid #f59e0b'
                  : authSession?.role === 'admin'
                    ? '1px solid #38bdf8'
                    : '1px solid #cbd5e1',
                borderRadius: 10,
                padding: '10px 12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <ShieldCheck
                    size={18}
                    color={
                      authSession?.role === 'owner'
                        ? '#b45309'
                        : authSession?.role === 'admin'
                          ? '#0284c7'
                          : '#64748b'
                    }
                  />
                  <div>
                    <div style={{ fontSize: 11, color: '#64748b', fontWeight: 600 }}>
                      សិទ្ធិបច្ចុប្បន្នលើឧបករណ៍នេះ៖
                    </div>
                    <div style={{ fontSize: 13, fontWeight: 800, color: '#0f172a' }}>
                      {authSession?.role === 'owner'
                        ? 'Owner (ម្ចាស់ប្រព័ន្ធ • សិទ្ធិពេញ ១០០%)'
                        : authSession?.role === 'admin'
                          ? 'Admin (អ្នកគ្រប់គ្រងគម្រោង)'
                          : 'User (អ្នកទស្សនា • បានត្រឹមតែមើល)'}
                    </div>
                  </div>
                </div>
                {authSession?.role && authSession.role !== 'user' && (
                  <button
                    type="button"
                    onClick={() => {
                      if (onLogout) onLogout();
                      setShowLoginModal(false);
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      background: '#fee2e2',
                      border: '1px solid #fca5a5',
                      color: '#b91c1c',
                      padding: '5px 9px',
                      borderRadius: 8,
                      fontSize: 11.5,
                      fontWeight: 700,
                      cursor: 'pointer',
                      flexShrink: 0
                    }}
                  >
                    <LogOut size={13} />
                    <span>ចាកចេញ</span>
                  </button>
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!onLoginSubmit) return;
                  const res = onLoginSubmit(loginUsername, loginPin);
                  if (res && res.ok) {
                    setLoginError('');
                    setLoginUsername('');
                    setLoginPin('');
                    setShowLoginModal(false);
                  } else {
                    setLoginError(res?.error || 'ឈ្មោះគណនី ឬលេខសម្ងាត់មិនត្រឹមត្រូវទេ!');
                  }
                }}
                style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
              >
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 5 }}>
                    ឈ្មោះគណនី (Username)
                  </label>
                  <input
                    type="text"
                    autoFocus
                    autoComplete="username"
                    placeholder="វាយឈ្មោះគណនី..."
                    value={loginUsername}
                    onChange={(e) => {
                      setLoginUsername(e.target.value);
                      if (loginError) setLoginError('');
                    }}
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      borderRadius: 10,
                      border: '1.5px solid #cbd5e1',
                      fontSize: 14,
                      fontWeight: 600,
                      boxSizing: 'border-box'
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 5 }}>
                    លេខសម្ងាត់ (PIN)
                  </label>
                  <input
                    type="password"
                    autoComplete="current-password"
                    placeholder="••••••"
                    value={loginPin}
                    onChange={(e) => {
                      setLoginPin(e.target.value);
                      if (loginError) setLoginError('');
                    }}
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      borderRadius: 10,
                      border: '1.5px solid #cbd5e1',
                      fontSize: 14,
                      fontWeight: 600,
                      boxSizing: 'border-box'
                    }}
                  />
                </div>

                {loginError && (
                  <div style={{
                    background: '#fef2f2',
                    border: '1px solid #fecaca',
                    color: '#dc2626',
                    borderRadius: 8,
                    padding: '8px 10px',
                    fontSize: 12,
                    fontWeight: 700
                  }}>
                    {loginError}
                  </div>
                )}

                <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                  <button
                    type="submit"
                    style={{
                      flex: 1,
                      padding: '10px 14px',
                      borderRadius: 10,
                      border: 'none',
                      background: 'linear-gradient(135deg, #b45309 0%, #d97706 100%)',
                      color: '#ffffff',
                      fontSize: 13.5,
                      fontWeight: 800,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6,
                      boxShadow: '0 4px 10px rgba(180, 83, 9, 0.25)'
                    }}
                  >
                    <Lock size={15} />
                    <span>ចូលប្រើប្រាស់ (Login)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowLoginModal(false)}
                    style={{
                      padding: '10px 14px',
                      borderRadius: 10,
                      border: '1px solid #cbd5e1',
                      background: '#f8fafc',
                      color: '#475569',
                      fontSize: 13,
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    បិទ
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* INSTALL APP (PWA) GUIDE MODAL FOR ANDROID / iOS / PC               */}
      {/* ================================================================== */}
      {showInstallGuideModal && (
        <div
          className="no-print"
          onClick={() => setShowInstallGuideModal(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.6)',
            backdropFilter: 'blur(3px)',
            zIndex: 1100,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: 420,
              background: '#ffffff',
              borderRadius: 18,
              overflow: 'hidden',
              boxShadow: '0 20px 45px rgba(15, 23, 42, 0.3)',
              border: '1px solid #fde68a'
            }}
          >
            {/* Modal Header */}
            <div style={{
              background: 'linear-gradient(135deg, #78350f 0%, #b45309 65%, #d97706 100%)',
              color: '#ffffff',
              padding: '16px 18px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <img
                  src="/logo-header.png"
                  alt="App Icon"
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 12,
                    background: '#ffffff',
                    padding: 3,
                    objectFit: 'contain',
                    boxShadow: '0 3px 8px rgba(0,0,0,0.2)'
                  }}
                />
                <div>
                  <div className="font-moul" style={{ fontSize: 13.5 }}>
                    ដំឡើងកម្មវិធីលើទូរសព្ទ / កុំព្យូទ័រ
                  </div>
                  <div style={{ fontSize: 11.5, opacity: 0.92, marginTop: 2 }}>
                    ហ៊ុន ណេង App • បើកពេញអេក្រង់ដូច Play Store / App Store
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowInstallGuideModal(false)}
                style={{
                  background: 'rgba(255,255,255,0.2)',
                  border: 'none',
                  color: '#ffffff',
                  width: 30,
                  height: 30,
                  borderRadius: 8,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  flexShrink: 0
                }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 12 }}>
              {/* Android Guide */}
              <div style={{
                background: '#fffbeb',
                border: '1.5px solid #fcd34d',
                borderRadius: 12,
                padding: '12px 14px'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: 13.5, color: '#92400e', marginBottom: 6 }}>
                  <Smartphone size={17} color="#d97706" />
                  <span>១. សម្រាប់ទូរសព្ទ Android (Chrome)៖</span>
                </div>
                <div style={{ fontSize: 12.5, color: '#334155', lineHeight: 1.6 }}>
                  • ចុចសញ្ញាចុច ៣ គ្រាប់ <strong>(⋮)</strong> នៅជ្រុងខាងលើស្ដាំដៃ<br />
                  • ជ្រើសរើសពាក្យ <strong>&ldquo;Install app&rdquo; (ដំឡើងកម្មវិធី)</strong> ឬ <strong>&ldquo;Add to Home screen&rdquo;</strong> រួចចុច <strong>Install</strong> ជាការស្រេច។
                </div>
              </div>

              {/* iPhone / iPad Guide */}
              <div style={{
                background: '#f0f9ff',
                border: '1.5px solid #93c5fd',
                borderRadius: 12,
                padding: '12px 14px'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: 13.5, color: '#0369a1', marginBottom: 6 }}>
                  <Share size={17} color="#0284c7" />
                  <span>២. សម្រាប់ iPhone / iPad (Safari)៖</span>
                </div>
                <div style={{ fontSize: 12.5, color: '#334155', lineHeight: 1.6 }}>
                  • ចុចប៊ូតុង <strong>Share [↑]</strong> នៅរបារខាងក្រោមនៃ Safari<br />
                  • អូសចុះក្រោម រួចចុច <strong>&ldquo;Add to Home Screen&rdquo; [+]</strong><br />
                  • ចុចពាក្យ <strong>&ldquo;Add&rdquo;</strong> នៅជ្រុងខាងលើស្ដាំ ជាការស្រេច។
                </div>
              </div>

              {/* PC Chrome / Edge Guide */}
              <div style={{
                background: '#f8fafc',
                border: '1.5px solid #cbd5e1',
                borderRadius: 12,
                padding: '10px 14px',
                fontSize: 12,
                color: '#475569',
                lineHeight: 1.55
              }}>
                💻 <strong>សម្រាប់កុំព្យូទ័រ (Chrome / Edge)៖</strong> ចុចរូបសញ្ញាទាញយក <strong>(📲 / ⊕)</strong> នៅចុងរបារអាសយដ្ឋាន (Address Bar ខាងលើ) រួចចុច <strong>Install</strong>។
              </div>

              <button
                type="button"
                onClick={() => setShowInstallGuideModal(false)}
                style={{
                  width: '100%',
                  marginTop: 2,
                  padding: '10px 14px',
                  borderRadius: 10,
                  border: 'none',
                  background: 'linear-gradient(135deg, #b45309 0%, #d97706 100%)',
                  color: '#ffffff',
                  fontSize: 13.5,
                  fontWeight: 800,
                  cursor: 'pointer',
                  boxShadow: '0 4px 10px rgba(180, 83, 9, 0.25)'
                }}
              >
                យល់ព្រម (បិទផ្ទាំងនេះ)
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default React.memo(Header);
